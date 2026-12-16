from pydantic import BaseModel
from typing import Optional
from uuid import UUID
from datetime import datetime
import enum


class ConversationTypeEnum(str, enum.Enum):
    DIRECT = "DIRECT"
    SUPPORT = "SUPPORT"
    GROUP = "GROUP"


class ConversationCreate(BaseModel):
    type: ConversationTypeEnum = ConversationTypeEnum.DIRECT
    title: Optional[str] = None
    member_ids: list[UUID]   # user IDs to add (besides creator)


class MessageResponse(BaseModel):
    id: UUID
    conversation_id: UUID
    sender_id: UUID
    sender_name: Optional[str] = None
    content: str
    is_read: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class ConversationResponse(BaseModel):
    id: UUID
    type: str
    title: Optional[str] = None
    created_at: datetime
    last_message: Optional[str] = None
    unread_count: int = 0

    model_config = {"from_attributes": True}


class MessageListResponse(BaseModel):
    items: list[MessageResponse]
    total: int
    has_more: bool
