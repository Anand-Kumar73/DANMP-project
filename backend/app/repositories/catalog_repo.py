from sqlalchemy.orm import Session
from sqlalchemy import func, and_
from typing import Optional
from uuid import UUID
from decimal import Decimal

from app.models.catalog import Category, CatalogItem, ItemStatus
from app.models.user import User


# ── Categories ────────────────────────────────────────────────────────────────
def get_all_categories(db: Session) -> list:
    """
    LEFT JOIN: returns every category even if it has 0 active items.
    """
    rows = (
        db.query(
            Category.id,
            Category.name,
            Category.slug,
            Category.description,
            Category.parent_category_id,
            func.count(CatalogItem.id).label("active_items"),
        )
        .outerjoin(
            CatalogItem,
            and_(CatalogItem.category_id == Category.id, CatalogItem.status == ItemStatus.ACTIVE),
        )
        .group_by(Category.id)
        .order_by(Category.name)
        .all()
    )
    return rows


def create_category(db: Session, name: str, slug: str, description: Optional[str], parent_id: Optional[UUID]) -> Category:
    cat = Category(name=name, slug=slug, description=description, parent_category_id=parent_id)
    db.add(cat)
    db.commit()
    db.refresh(cat)
    return cat


# ── Catalog Items ─────────────────────────────────────────────────────────────
def get_catalog_items(
    db: Session,
    page: int = 1,
    page_size: int = 20,
    q: Optional[str] = None,
    category_id: Optional[UUID] = None,
    min_price: Optional[Decimal] = None,
    max_price: Optional[Decimal] = None,
    status: Optional[str] = None,
) -> tuple[list, int]:
    """
    INNER JOIN across catalog_items + users + categories with optional filters.
    Returns (rows, total_count).
    """
    query = (
        db.query(
            CatalogItem.id,
            CatalogItem.provider_id,
            CatalogItem.category_id,
            CatalogItem.title,
            CatalogItem.description,
            CatalogItem.unit_price,
            CatalogItem.status,
            CatalogItem.duration_minutes,
            User.name.label("provider_name"),
            Category.name.label("category_name"),
        )
        .join(User, User.id == CatalogItem.provider_id)
        .outerjoin(Category, Category.id == CatalogItem.category_id)
    )

    if q:
        query = query.filter(CatalogItem.title.ilike(f"%{q}%"))
    if category_id:
        query = query.filter(CatalogItem.category_id == category_id)
    if min_price is not None:
        query = query.filter(CatalogItem.unit_price >= min_price)
    if max_price is not None:
        query = query.filter(CatalogItem.unit_price <= max_price)
    if status:
        query = query.filter(CatalogItem.status == status)
    else:
        query = query.filter(CatalogItem.status == ItemStatus.ACTIVE)

    total = query.count()
    rows = query.offset((page - 1) * page_size).limit(page_size).all()
    return rows, total


def get_item_by_id(db: Session, item_id: UUID) -> CatalogItem | None:
    return db.query(CatalogItem).filter(CatalogItem.id == item_id).first()


def create_catalog_item(db: Session, provider_id: UUID, data: dict) -> CatalogItem:
    item = CatalogItem(provider_id=provider_id, **data)
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


def update_catalog_item(db: Session, item: CatalogItem, data: dict) -> CatalogItem:
    for key, value in data.items():
        if value is not None:
            setattr(item, key, value)
    db.commit()
    db.refresh(item)
    return item
