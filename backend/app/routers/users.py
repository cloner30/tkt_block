from fastapi import APIRouter, Depends, HTTPException, status

from app.auth.dependencies import require_admin
from app.auth.security import hash_password
from app.models import User
from app.models.enums import AuditAction, AuditEntityType, UserRole
from app.schemas.user import UserCreate, UserListResponse, UserUpdate
from app.services.audit_service import diff_changes, log_audit, snapshot_dict

router = APIRouter(prefix="/api/users", tags=["users"])


def _normalize_role(role) -> UserRole:
    if isinstance(role, UserRole):
        return role
    if str(role).upper() == UserRole.ADMIN.value:
        return UserRole.ADMIN
    return UserRole.STAFF


def to_user_response(user: User) -> UserListResponse:
    return UserListResponse(
        username=user.username,
        role=_normalize_role(user.role),
        is_active=user.is_active,
        created_date=user.created_date,
    )


def user_to_audit_dict(user: User) -> dict:
    return {
        "username": user.username,
        "role": _normalize_role(user.role).value,
        "is_active": user.is_active,
    }


@router.post("/add", response_model=UserListResponse, status_code=status.HTTP_201_CREATED)
async def add_user(
    body: UserCreate,
    current_user: User = Depends(require_admin),
):
    existing = await User.find_one(User.username == body.username)
    if existing:
        raise HTTPException(status_code=409, detail="Username already exists")
    user = User(
        username=body.username,
        hashed_password=hash_password(body.password),
        role=body.role,
        is_active=True,
    )
    await user.insert()
    await log_audit(
        current_user,
        AuditAction.CREATE,
        AuditEntityType.USER,
        user.username,
        f"Created user {user.username} ({user.role.value})",
        changes={"snapshot": snapshot_dict(user_to_audit_dict(user))},
    )
    return to_user_response(user)


@router.get("/list", response_model=list[UserListResponse])
async def list_users(_: User = Depends(require_admin)):
    users = await User.find_all().sort("+username").to_list()
    return [to_user_response(u) for u in users]


@router.put("/{username}/update", response_model=UserListResponse)
async def update_user(
    username: str,
    body: UserUpdate,
    current_user: User = Depends(require_admin),
):
    user = await User.find_one(User.username == username)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    old_state = user_to_audit_dict(user)
    update_data = body.model_dump(exclude_unset=True)
    if "is_active" in update_data and update_data["is_active"] is False:
        if username == current_user.username:
            raise HTTPException(
                status_code=400,
                detail="Cannot deactivate your own account",
            )

    if "password" in update_data:
        user.hashed_password = hash_password(update_data.pop("password"))
        user.must_change_password = False

    for key, value in update_data.items():
        setattr(user, key, value)

    await user.save()
    changes = diff_changes(old_state, user_to_audit_dict(user))
    if changes:
        await log_audit(
            current_user,
            AuditAction.UPDATE,
            AuditEntityType.USER,
            user.username,
            f"Updated user {user.username}",
            changes=changes,
        )
    return to_user_response(user)


@router.delete("/{username}")
async def deactivate_user(
    username: str,
    current_user: User = Depends(require_admin),
):
    if username == current_user.username:
        raise HTTPException(
            status_code=400,
            detail="Cannot deactivate your own account",
        )
    user = await User.find_one(User.username == username)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.is_active = False
    await user.save()
    await log_audit(
        current_user,
        AuditAction.DELETE,
        AuditEntityType.USER,
        user.username,
        f"Deactivated user {user.username}",
        changes={"snapshot": snapshot_dict(user_to_audit_dict(user))},
    )
    return {"message": "User deactivated", "username": username}
