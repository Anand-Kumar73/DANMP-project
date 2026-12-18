from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect, Query
from sqlalchemy.orm import Session
from uuid import UUID
import asyncio
import json
import logging

from app.api.deps import get_db, get_current_user
from app.core.security import decode_access_token
from app.infrastructure.cache.pubsub import get_chat_channel, publish_message, subscribe_channel
from app.models.user import User
from app.repositories import chat_repo, notification_repo
from app.models.notification import NotificationType
from app.schemas.chat import ConversationCreate, ConversationResponse, MessageResponse, MessageListResponse

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/conversations", tags=["Chat"])


class ConnectionManager:
    """Tracks live WebSocket connections per conversation and fans out messages."""

    def __init__(self) -> None:
        self._rooms: dict[str, dict[WebSocket, str]] = {}
        self._pubsub_tasks: dict[str, asyncio.Task] = {}

    async def connect(self, conversation_id: str, websocket: WebSocket, user_id: str) -> None:
        await websocket.accept()
        room = self._rooms.setdefault(conversation_id, {})
        room[websocket] = user_id
        if conversation_id not in self._pubsub_tasks:
            channel = get_chat_channel(conversation_id)
            self._pubsub_tasks[conversation_id] = asyncio.create_task(
                subscribe_channel(channel, lambda payload: self.broadcast(conversation_id, payload))
            )

    def disconnect(self, conversation_id: str, websocket: WebSocket) -> None:
        room = self._rooms.get(conversation_id)
        if not room:
            return
        room.pop(websocket, None)
        if not room:
            self._rooms.pop(conversation_id, None)
            task = self._pubsub_tasks.pop(conversation_id, None)
            if task and not task.done():
                task.cancel()

    def get_online_user_ids(self, conversation_id: str) -> set[str]:
        return set(self._rooms.get(conversation_id, {}).values())

    async def broadcast(self, conversation_id: str, payload: dict) -> None:
        room = self._rooms.get(conversation_id, {})
        if not room:
            return
        encoded = json.dumps(payload)
        stale: list[WebSocket] = []
        for ws in list(room.keys()):
            try:
                await ws.send_text(encoded)
            except Exception:
                stale.append(ws)
        for ws in stale:
            self.disconnect(conversation_id, ws)


manager = ConnectionManager()


# ── REST endpoints ────────────────────────────────────────────────────────────
@router.post("", response_model=ConversationResponse, status_code=201)
def create_conversation(
    payload: ConversationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    convo = chat_repo.create_conversation(
        db, payload.type.value, payload.title, current_user.id, payload.member_ids
    )
    return ConversationResponse(
        id=convo.id, type=convo.type.value, title=convo.title, created_at=convo.created_at
    )


@router.get("", response_model=list[ConversationResponse])
def list_conversations(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rows = chat_repo.get_conversations_for_user(db, current_user.id)
    return [
        ConversationResponse(
            id=r.id, type=r.type.value if hasattr(r.type, "value") else r.type,
            title=r.title, created_at=r.created_at, unread_count=r.unread_count or 0,
        )
        for r in rows
    ]


@router.get("/{conversation_id}/messages", response_model=MessageListResponse)
def get_messages(
    conversation_id: UUID,
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not chat_repo.is_member(db, conversation_id, current_user.id):
        raise HTTPException(status_code=403, detail="Not a member of this conversation")
    rows, total = chat_repo.get_messages(db, conversation_id, page=page, page_size=page_size)
    messages = [
        MessageResponse(
            id=r.id, conversation_id=r.conversation_id, sender_id=r.sender_id,
            sender_name=r.sender_name, content=r.content,
            is_read=r.is_read, created_at=r.created_at,
        )
        for r in rows
    ]
    return MessageListResponse(items=messages, total=total, has_more=(page * page_size) < total)


# ── WebSocket ─────────────────────────────────────────────────────────────────
@router.websocket("/ws/{conversation_id}")
async def websocket_chat(
    websocket: WebSocket,
    conversation_id: UUID,
    token: str = Query(...),
):
    """
    WebSocket endpoint for live chat.
    1. Validates JWT from query param during handshake.
    2. Checks conversation membership before accepting.
    3. Saves each message to PostgreSQL first, then broadcasts.
    4. Creates FCM notification record for offline members.
    """
    # Auth during handshake
    try:
        payload = decode_access_token(token)
        user_id = payload.get("sub")
        if not user_id:
            await websocket.close(code=1008)
            return
    except Exception:
        await websocket.close(code=1008)
        return

    # Import here to avoid circular dep at module load
    from app.infrastructure.database import SessionLocal

    db: Session = SessionLocal()
    convo_key = str(conversation_id)
    try:
        if not chat_repo.is_member(db, conversation_id, UUID(user_id)):
            await websocket.close(code=1008)
            return

        sender = db.query(User).filter(User.id == UUID(user_id)).first()
        sender_name = sender.name if sender else "Member"

        await manager.connect(convo_key, websocket, user_id)

        while True:
            try:
                raw = await websocket.receive_text()
                data = json.loads(raw)
                content = data.get("content", "").strip()
                if not content:
                    continue

                # Persist message first
                msg = chat_repo.save_message(db, conversation_id, UUID(user_id), content)

                payload = {
                    "id": str(msg.id),
                    "conversation_id": convo_key,
                    "sender_id": user_id,
                    "sender_name": sender_name,
                    "content": content,
                    "created_at": msg.created_at.isoformat(),
                }

                # Publish via Redis Pub/Sub for multi-worker fan-out; fallback to local broadcast
                published = publish_message(get_chat_channel(convo_key), payload)
                if not published:
                    await manager.broadcast(convo_key, payload)

                # Create in-app notification only for members who are currently offline
                online_ids = manager.get_online_user_ids(convo_key)
                other_members = chat_repo.get_offline_members(db, conversation_id, UUID(user_id))
                for member_id in other_members:
                    if str(member_id) not in online_ids:
                        notification_repo.create_notification(
                            db, member_id,
                            NotificationType.NEW_MESSAGE,
                            "New message",
                            content[:100],
                            route=f"/chat/{conversation_id}",
                        )

            except WebSocketDisconnect:
                break
            except Exception as e:
                logger.warning("WebSocket loop error in %s: %s", convo_key, e)
                break
    finally:
        manager.disconnect(convo_key, websocket)
        db.close()
