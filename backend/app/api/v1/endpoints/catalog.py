from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from typing import Optional
from uuid import UUID
from decimal import Decimal

from app.api.deps import get_db, get_current_user, require_provider
from app.models.user import User
from app.models.catalog import ItemStatus
from app.repositories import catalog_repo
from app.schemas.catalog import (
    CategoryCreate, CategoryResponse,
    CatalogItemCreate, CatalogItemUpdate, CatalogItemResponse, CatalogListResponse,
)

router = APIRouter(prefix="/catalog", tags=["Catalog"])


# ── Categories ────────────────────────────────────────────────────────────────
@router.get("/categories", response_model=list[CategoryResponse])
def list_categories(db: Session = Depends(get_db)):
    """LEFT JOIN — returns all categories including those with 0 active items."""
    rows = catalog_repo.get_all_categories(db)
    return [
        CategoryResponse(
            id=r.id, name=r.name, slug=r.slug,
            description=r.description,
            parent_category_id=r.parent_category_id,
            active_items=r.active_items,
        )
        for r in rows
    ]


@router.post("/categories", response_model=CategoryResponse, status_code=status.HTTP_201_CREATED)
def create_category(
    payload: CategoryCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_provider),
):
    cat = catalog_repo.create_category(
        db, payload.name, payload.slug, payload.description, payload.parent_category_id
    )
    return CategoryResponse(id=cat.id, name=cat.name, slug=cat.slug, description=cat.description)


# ── Catalog Items ─────────────────────────────────────────────────────────────
@router.get("", response_model=CatalogListResponse)
def list_items(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    q: Optional[str] = Query(None),
    category_id: Optional[UUID] = Query(None),
    min_price: Optional[Decimal] = Query(None),
    max_price: Optional[Decimal] = Query(None),
    db: Session = Depends(get_db),
):
    """INNER JOIN — catalog_items × users × categories with optional filters."""
    rows, total = catalog_repo.get_catalog_items(
        db, page=page, page_size=page_size,
        q=q, category_id=category_id,
        min_price=min_price, max_price=max_price,
    )
    items = [
        CatalogItemResponse(
            id=r.id, provider_id=r.provider_id, category_id=r.category_id,
            title=r.title, description=r.description, unit_price=r.unit_price,
            status=r.status.value if hasattr(r.status, "value") else r.status,
            duration_minutes=r.duration_minutes,
            provider_name=r.provider_name, category_name=r.category_name,
        )
        for r in rows
    ]
    return CatalogListResponse(items=items, total=total, page=page, page_size=page_size)


@router.post("", response_model=CatalogItemResponse, status_code=status.HTTP_201_CREATED)
def create_item(
    payload: CatalogItemCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_provider),
):
    """Only verified providers/admins can create catalog items (RBAC)."""
    data = payload.model_dump(exclude_none=True)
    item = catalog_repo.create_catalog_item(db, current_user.id, data)
    return CatalogItemResponse(
        id=item.id, provider_id=item.provider_id, category_id=item.category_id,
        title=item.title, description=item.description, unit_price=item.unit_price,
        status=item.status.value, duration_minutes=item.duration_minutes,
    )


@router.get("/{item_id}", response_model=CatalogItemResponse)
def get_item(item_id: UUID, db: Session = Depends(get_db)):
    item = catalog_repo.get_item_by_id(db, item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    return CatalogItemResponse(
        id=item.id, provider_id=item.provider_id, category_id=item.category_id,
        title=item.title, description=item.description, unit_price=item.unit_price,
        status=item.status.value, duration_minutes=item.duration_minutes,
    )


@router.patch("/{item_id}", response_model=CatalogItemResponse)
def update_item(
    item_id: UUID,
    payload: CatalogItemUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    item = catalog_repo.get_item_by_id(db, item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    if str(item.provider_id) != str(current_user.id) and current_user.role.value != "SUPER_ADMIN":
        raise HTTPException(status_code=403, detail="Not your item")
    data = payload.model_dump(exclude_none=True)
    item = catalog_repo.update_catalog_item(db, item, data)
    return CatalogItemResponse(
        id=item.id, provider_id=item.provider_id, category_id=item.category_id,
        title=item.title, description=item.description, unit_price=item.unit_price,
        status=item.status.value, duration_minutes=item.duration_minutes,
    )
