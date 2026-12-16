from fastapi import APIRouter, Depends, HTTPException, Response, Request, status
from sqlalchemy.orm import Session
from datetime import datetime, timedelta, timezone
import hashlib

from app.infrastructure.cache.rate_limiter import (
    check_rate_limit, record_failed_attempt,
    clear_rate_limit, get_ttl,
)

from app.api.deps import get_db, get_current_user
from app.core.security import (
    hash_password,
    verify_password,
    create_access_token,
    create_refresh_token,
)
from app.core.config import settings
from app.models.user import User, UserProfile, RefreshSession, PasswordResetToken
from app.schemas.auth import (
    RegisterRequest,
    LoginRequest,
    ForgotPasswordRequest,
    ResetPasswordRequest,
    TokenResponse,
    UserResponse,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])

REFRESH_COOKIE = "refresh_token"


def _set_refresh_cookie(response: Response, raw_token: str) -> None:
    response.set_cookie(
        key=REFRESH_COOKIE,
        value=raw_token,
        httponly=True,
        secure=False,       # set True in production (HTTPS)
        samesite="strict",
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 3600,
        path="/api/v1/auth",
    )


# ── Register ──────────────────────────────────────────────────────────────────
@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    if db.query(User).filter(User.email == payload.email).first():
        raise HTTPException(status_code=400, detail="Email already registered")

    user = User(
        name=payload.name,
        email=payload.email,
        hashed_password=hash_password(payload.password),
    )
    db.add(user)
    db.flush()   # get user.id before creating profile

    profile = UserProfile(user_id=user.id)
    db.add(profile)
    db.commit()
    db.refresh(user)
    return user


# ── Login ─────────────────────────────────────────────────────────────────────
@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, response: Response, request: Request, db: Session = Depends(get_db)):
    # Rate limiting — block after 5 failed attempts per IP + email
    client_ip = request.client.host if request.client else "unknown"
    identifier = f"{client_ip}:{payload.email}"

    blocked, attempts = check_rate_limit(identifier)
    if blocked:
        ttl = get_ttl(identifier)
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Too many failed attempts. Try again in {ttl} seconds.",
            headers={"Retry-After": str(ttl)},
        )

    user = db.query(User).filter(User.email == payload.email, User.is_active == True).first()
    if not user or not verify_password(payload.password, user.hashed_password):
        record_failed_attempt(identifier)
        raise HTTPException(status_code=401, detail="Invalid email or password")

    # Successful login — clear rate limit
    clear_rate_limit(identifier)

    access_token = create_access_token({"sub": str(user.id), "role": user.role.value})
    raw_refresh, hashed_refresh = create_refresh_token()

    session = RefreshSession(
        user_id=user.id,
        token_hash=hashed_refresh,
        expires_at=datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
    )
    db.add(session)
    db.commit()

    _set_refresh_cookie(response, raw_refresh)
    return TokenResponse(access_token=access_token)


# ── Refresh ───────────────────────────────────────────────────────────────────
@router.post("/refresh", response_model=TokenResponse)
def refresh(request: Request, response: Response, db: Session = Depends(get_db)):
    raw_token = request.cookies.get(REFRESH_COOKIE)
    if not raw_token:
        raise HTTPException(status_code=401, detail="Refresh token missing")

    token_hash = hashlib.sha256(raw_token.encode()).hexdigest()
    session = db.query(RefreshSession).filter(
        RefreshSession.token_hash == token_hash,
        RefreshSession.is_revoked == False,
    ).first()

    if not session or session.expires_at.replace(tzinfo=timezone.utc) < datetime.now(timezone.utc):
        # Revoke all sessions for this user (token reuse attack)
        if session:
            db.query(RefreshSession).filter(RefreshSession.user_id == session.user_id).update({"is_revoked": True})
            db.commit()
        raise HTTPException(status_code=401, detail="Invalid or expired refresh token")

    # Rotate: revoke old, issue new
    session.is_revoked = True
    db.flush()

    user = db.query(User).filter(User.id == session.user_id).first()
    access_token = create_access_token({"sub": str(user.id), "role": user.role.value})
    raw_new, hashed_new = create_refresh_token()

    new_session = RefreshSession(
        user_id=user.id,
        token_hash=hashed_new,
        expires_at=datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
    )
    db.add(new_session)
    db.commit()

    _set_refresh_cookie(response, raw_new)
    return TokenResponse(access_token=access_token)


# ── Logout ────────────────────────────────────────────────────────────────────
@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(request: Request, response: Response, db: Session = Depends(get_db)):
    raw_token = request.cookies.get(REFRESH_COOKIE)
    if raw_token:
        token_hash = hashlib.sha256(raw_token.encode()).hexdigest()
        db.query(RefreshSession).filter(RefreshSession.token_hash == token_hash).update({"is_revoked": True})
        db.commit()
    response.delete_cookie(key=REFRESH_COOKIE, path="/api/v1/auth")


# ── Forgot Password ───────────────────────────────────────────────────────────
@router.post("/forgot-password", status_code=status.HTTP_202_ACCEPTED)
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email).first()
    # Always return 202 — don't leak whether email exists
    if not user:
        return {"message": "If that email exists, a reset link has been sent"}

    raw_token, token_hash = create_refresh_token()   # reuse same 64-byte generator
    reset = PasswordResetToken(
        user_id=user.id,
        token_hash=token_hash,
        expires_at=datetime.now(timezone.utc) + timedelta(hours=1),
    )
    db.add(reset)
    db.commit()
    # TODO: send email with raw_token (integrate SendGrid/SMTP)
    return {"message": "If that email exists, a reset link has been sent"}


# ── Reset Password ────────────────────────────────────────────────────────────
@router.post("/reset-password", status_code=status.HTTP_200_OK)
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    token_hash = hashlib.sha256(payload.token.encode()).hexdigest()
    reset = db.query(PasswordResetToken).filter(
        PasswordResetToken.token_hash == token_hash,
        PasswordResetToken.is_used == False,
    ).first()

    if not reset or reset.expires_at.replace(tzinfo=timezone.utc) < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="Invalid or expired reset token")

    user = db.query(User).filter(User.id == reset.user_id).first()
    user.hashed_password = hash_password(payload.new_password)
    reset.is_used = True

    # Revoke all refresh sessions after password change
    db.query(RefreshSession).filter(RefreshSession.user_id == user.id).update({"is_revoked": True})
    db.commit()
    return {"message": "Password updated successfully"}


# ── Me ────────────────────────────────────────────────────────────────────────
@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    return current_user
