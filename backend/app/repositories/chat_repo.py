from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import Optional
from uuid import UUID

from app.models.chat import Conversation, ConversationMember, Message
from app.models.user import User


def create_conversation(db: Session, type: str, title: Optional[str], creator_id: UUID, member_ids: list[UUID]) -> Conversation:
    convo = Conversation(type=type, title=title)
    db.add(convo)
    db.flush()   # get convo.id

    all_member_ids = list(set([creator_id] + list(member_ids)))
    for uid in all_member_ids:
        db.add(ConversationMember(conversation_id=convo.id, user_id=uid))

    db.commit()
    db.refresh(convo)
    return convo


def get_conversations_for_user(db: Session, user_id: UUID) -> list:
    """Returns conversations the user is a member of with unread count."""
    rows = (
        db.query(
            Conversation.id,
            Conversation.type,
            Conversation.title,
            Conversation.created_at,
            func.count(Message.id).filter(
                Message.is_read == False,
                Message.sender_id != user_id
            ).label("unread_count"),
        )
        .join(ConversationMember, ConversationMember.conversation_id == Conversation.id)
        .outerjoin(Message, Message.conversation_id == Conversation.id)
        .filter(ConversationMember.user_id == user_id)
        .group_by(Conversation.id)
        .order_by(Conversation.created_at.desc())
        .all()
    )
    return rows


def is_member(db: Session, conversation_id: UUID, user_id: UUID) -> bool:
    return db.query(ConversationMember).filter(
        ConversationMember.conversation_id == conversation_id,
        ConversationMember.user_id == user_id,
    ).first() is not None


def get_messages(
    db: Session,
    conversation_id: UUID,
    page: int = 1,
    page_size: int = 50,
) -> tuple[list, int]:
    query = (
        db.query(
            Message.id,
            Message.conversation_id,
            Message.sender_id,
            Message.content,
            Message.is_read,
            Message.created_at,
            User.name.label("sender_name"),
        )
        .join(User, User.id == Message.sender_id)
        .filter(Message.conversation_id == conversation_id)
        .order_by(Message.created_at.desc())
    )
    total = query.count()
    rows = query.offset((page - 1) * page_size).limit(page_size).all()
    return rows, total


def save_message(db: Session, conversation_id: UUID, sender_id: UUID, content: str) -> Message:
    msg = Message(conversation_id=conversation_id, sender_id=sender_id, content=content)
    db.add(msg)
    db.commit()
    db.refresh(msg)
    return msg


def get_offline_members(db: Session, conversation_id: UUID, sender_id: UUID) -> list[UUID]:
    """Returns user IDs of conversation members who are NOT the sender."""
    rows = db.query(ConversationMember.user_id).filter(
        ConversationMember.conversation_id == conversation_id,
        ConversationMember.user_id != sender_id,
    ).all()
    return [r.user_id for r in rows]
