from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect, Query
from sqlalchemy.orm import Session
from uuid import UUID
import json

from app.api.deps import get_db, get_current_user
from app.core.security import decode_access_token
from app.models.user import User
from app.repositories import chat_repo, notification_repo
from app.models.notification import NotificationType
from app.schemas.chat import ConversationCreate, ConversationResponse, MessageResponse, MessageListResponse

router = APIRouter(prefix="/conversations", tags=["Chat"])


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
    try:
        if not chat_repo.is_member(db, conversation_id, UUID(user_id)):
            await websocket.close(code=1008)
            return

        await websocket.accept()

        while True:
            try:
                raw = await websocket.receive_text()
                data = json.loads(raw)
                content = data.get("content", "").strip()
                if not content:
                    continue

                # Persist message first
                msg = chat_repo.save_message(db, conversation_id, UUID(user_id), content)

                # Broadcast to sender (echo)
                response = {
                    "id": str(msg.id),
                    "conversation_id": str(conversation_id),
                    "sender_id": user_id,
                    "content": content,
                    "created_at": msg.created_at.isoformat(),
                }
                await websocket.send_text(json.dumps(response))

                # Create in-app notification for offline members
                offline_members = chat_repo.get_offline_members(db, conversation_id, UUID(user_id))
                for member_id in offline_members:
                    notification_repo.create_notification(
                        db, member_id,
                        NotificationType.NEW_MESSAGE,
                        "New message",
                        content[:100],
                        route=f"/chat/{conversation_id}",
                    )

            except WebSocketDisconnect:
                break
            except Exception:
                break
    finally:
        db.close()
