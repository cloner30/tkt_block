from fastapi import APIRouter, Depends, HTTPException, Request, status

from app.auth.dependencies import get_current_active_user
from app.auth.rate_limit import check_rate_limit, record_failed_attempt
from app.auth.security import create_access_token, hash_password, verify_password
from app.models import User
from app.schemas import ChangePasswordRequest, LoginRequest, TokenResponse, UserResponse

router = APIRouter(prefix="/api/auth", tags=["auth"])


def to_user_response(user: User) -> UserResponse:
    role = user.role
    role_value = role.value if hasattr(role, "value") else str(role).upper()
    return UserResponse(
        username=user.username,
        role=role_value,
        is_active=user.is_active,
        must_change_password=user.must_change_password,
    )


@router.post("/login", response_model=TokenResponse)
async def login(body: LoginRequest, request: Request):
    check_rate_limit(request)
    user = await User.find_one(User.username == body.username)
    if not user or not verify_password(body.password, user.hashed_password):
        record_failed_attempt(request)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated",
        )
    token = create_access_token(user.username)
    return TokenResponse(access_token=token)


@router.get("/me", response_model=UserResponse)
async def me(current_user: User = Depends(get_current_active_user)):
    return to_user_response(current_user)


@router.post("/change-password", response_model=UserResponse)
async def change_password(
    body: ChangePasswordRequest,
    current_user: User = Depends(get_current_active_user),
):
    if not verify_password(body.current_password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect",
        )
    if body.current_password == body.new_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must differ from current password",
        )
    current_user.hashed_password = hash_password(body.new_password)
    current_user.must_change_password = False
    await current_user.save()
    return to_user_response(current_user)
