from pydantic import BaseModel, field_validator
from typing import Optional
from uuid import UUID
from decimal import Decimal
import enum


class ItemStatusEnum(str, enum.Enum):
    ACTIVE = "ACTIVE"
    INACTIVE = "INACTIVE"
    DRAFT = "DRAFT"


# ── Category ──────────────────────────────────────────────────────────────────
class CategoryCreate(BaseModel):
    name: str
    slug: str
    description: Optional[str] = None
    parent_category_id: Optional[UUID] = None


class CategoryResponse(BaseModel):
    id: UUID
    name: str
    slug: str
    description: Optional[str] = None
    parent_category_id: Optional[UUID] = None
    active_items: Optional[int] = None   # populated by LEFT JOIN query

    model_config = {"from_attributes": True}


# ── Catalog Item ──────────────────────────────────────────────────────────────
class CatalogItemCreate(BaseModel):
    category_id: Optional[UUID] = None
    title: str
    description: Optional[str] = None
    unit_price: Decimal
    duration_minutes: Optional[int] = None

    @field_validator("unit_price")
    @classmethod
    def price_positive(cls, v: Decimal) -> Decimal:
        if v <= 0:
            raise ValueError("unit_price must be greater than 0")
        return v


class CatalogItemUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    unit_price: Optional[Decimal] = None
    status: Optional[ItemStatusEnum] = None
    duration_minutes: Optional[int] = None


class CatalogItemResponse(BaseModel):
    id: UUID
    provider_id: UUID
    category_id: Optional[UUID] = None
    title: str
    description: Optional[str] = None
    unit_price: Decimal
    status: str
    duration_minutes: Optional[int] = None
    provider_name: Optional[str] = None      # joined from users
    category_name: Optional[str] = None      # joined from categories

    model_config = {"from_attributes": True}


class CatalogListResponse(BaseModel):
    items: list[CatalogItemResponse]
    total: int
    page: int
    page_size: int
