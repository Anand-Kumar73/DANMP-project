from sqlalchemy.orm import Session
from sqlalchemy import text
from typing import Optional
from uuid import UUID

from app.models.user import User, UserProfile, VerificationStatus


def get_profile_by_user_id(db: Session, user_id: UUID) -> UserProfile | None:
    return db.query(UserProfile).filter(UserProfile.user_id == user_id).first()


def update_profile(db: Session, profile: UserProfile, data: dict) -> UserProfile:
    for key, value in data.items():
        if value is not None:
            setattr(profile, key, value)
    db.commit()
    db.refresh(profile)
    return profile


def submit_verification(db: Session, profile: UserProfile) -> UserProfile:
    profile.verification_status = VerificationStatus.PENDING
    db.commit()
    db.refresh(profile)
    return profile


def get_network(db: Session) -> list:
    """
    SELF JOIN on user_profiles:
    u1 = member,  u2 = their sponsor/referrer
    LEFT JOIN so members without a sponsor are still included.
    """
    result = db.execute(
        text("""
            SELECT
                u1.id            AS profile_id,
                usr.id           AS user_id,
                usr.name         AS user_name,
                usr.email        AS user_email,
                u1.verification_status,
                u1.department,
                u1.graduation_year,
                spn.name         AS sponsor_name
            FROM user_profiles u1
            JOIN users usr ON usr.id = u1.user_id
            LEFT JOIN user_profiles u2 ON u2.user_id = u1.referred_by_user_id
            LEFT JOIN users spn ON spn.id = u2.user_id
            ORDER BY usr.name
        """)
    )
    return result.mappings().all()
