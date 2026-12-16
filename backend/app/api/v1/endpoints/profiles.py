from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from uuid import UUID

from app.api.deps import get_db, get_current_user
from app.models.user import User
from app.repositories import profile_repo
from app.schemas.profile import ProfileUpdate, VerificationRequest, ProfileResponse, NetworkMemberResponse

router = APIRouter(prefix="/profiles", tags=["Profiles"])


@router.get("/me", response_model=ProfileResponse)
def get_my_profile(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    profile = profile_repo.get_profile_by_user_id(db, current_user.id)
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")
    return ProfileResponse(
        id=profile.id, user_id=profile.user_id, bio=profile.bio,
        avatar_url=profile.avatar_url, phone=profile.phone,
        verification_status=profile.verification_status.value,
        verification_tier=profile.verification_tier,
        graduation_year=profile.graduation_year, department=profile.department,
        name=current_user.name, email=current_user.email, role=current_user.role.value,
    )


@router.patch("/me", response_model=ProfileResponse)
def update_my_profile(
    payload: ProfileUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    profile = profile_repo.get_profile_by_user_id(db, current_user.id)
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")
    data = payload.model_dump(exclude_none=True)
    profile = profile_repo.update_profile(db, profile, data)
    return ProfileResponse(
        id=profile.id, user_id=profile.user_id, bio=profile.bio,
        avatar_url=profile.avatar_url, phone=profile.phone,
        verification_status=profile.verification_status.value,
        verification_tier=profile.verification_tier,
        graduation_year=profile.graduation_year, department=profile.department,
        name=current_user.name, email=current_user.email, role=current_user.role.value,
    )


@router.post("/verify", status_code=202)
def submit_verification(
    payload: VerificationRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    profile = profile_repo.get_profile_by_user_id(db, current_user.id)
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")
    profile_repo.submit_verification(db, profile)
    return {"message": "Verification request submitted"}


@router.get("/{user_id}", response_model=ProfileResponse)
def get_profile(
    user_id: UUID,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    profile = profile_repo.get_profile_by_user_id(db, user_id)
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")
    user = profile.user
    return ProfileResponse(
        id=profile.id, user_id=profile.user_id, bio=profile.bio,
        avatar_url=profile.avatar_url, phone=profile.phone,
        verification_status=profile.verification_status.value,
        verification_tier=profile.verification_tier,
        graduation_year=profile.graduation_year, department=profile.department,
        name=user.name if user else None,
        email=user.email if user else None,
        role=user.role.value if user else None,
    )


@router.get("/network/all", response_model=list[NetworkMemberResponse])
def get_network(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    """SELF JOIN — users alongside their referring sponsor/mentor."""
    rows = profile_repo.get_network(db)
    return [
        NetworkMemberResponse(
            user_id=r["user_id"],
            user_name=r["user_name"],
            user_email=r["user_email"],
            sponsor_name=r["sponsor_name"],
            verification_status=r["verification_status"].value
                if hasattr(r["verification_status"], "value") else r["verification_status"],
            department=r["department"],
            graduation_year=r["graduation_year"],
        )
        for r in rows
    ]
