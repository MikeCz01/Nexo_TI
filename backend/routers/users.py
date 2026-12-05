
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from database import SessionLocal
from models import Client, Role, User
from permissions import require_roles
from schemas import (
    UserAdminCreate,
    UserAdminUpdate,
    UserCreate,
    UserPasswordReset,
    UserResponse,
)
from security import hash_password

router = APIRouter(prefix="/users", tags=["Users"])


def get_db():
    with SessionLocal() as session:
        yield session


def validate_role_and_client(
    db: Session,
    role_id: int,
    client_id: int | None,
):
    role = db.get(Role, role_id)

    if role is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El rol seleccionado no existe",
        )

    if role.name == "client":
        if client_id is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Los usuarios cliente deben tener una empresa asignada",
            )

        client = db.get(Client, client_id)

        if client is None or not client.is_active:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="La empresa no existe o está inactiva",
            )

    elif client_id is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Solo los usuarios cliente pueden tener una empresa asignada",
        )

    return role


def validate_last_admin(
    db: Session,
    user: User,
    new_role: Role | None = None,
    new_status: bool | None = None,
):
    currently_admin = user.role and user.role.name == "admin"

    will_remain_admin = (
        new_role.name == "admin"
        if new_role is not None
        else currently_admin
    )

    will_remain_active = (
        new_status
        if new_status is not None
        else user.is_active
    )

    if currently_admin and user.is_active and (
        not will_remain_admin or not will_remain_active
    ):
        active_admins = db.scalar(
            select(func.count(User.id))
            .join(Role, User.role_id == Role.id)
            .where(
                Role.name == "admin",
                User.is_active.is_(True),
            )
        )

        if active_admins <= 1:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="No puedes desactivar o cambiar el rol del último administrador activo",
            )


def validate_supervisor_permissions(
    current_user: User,
    target_user: User | None = None,
    new_role: Role | None = None,
):
    if current_user.role.name != "supervisor":
        return

    if target_user is not None and target_user.role.name in (
        "admin",
        "supervisor",
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permisos para modificar esta cuenta",
        )

    if new_role is not None and new_role.name in (
        "admin",
        "supervisor",
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permisos para asignar este rol",
        )


@router.get(
    "/technicians",
    response_model=list[UserResponse],
)
def list_technicians(
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_roles("admin", "supervisor")
    ),
):
    return db.scalars(
        select(User)
        .join(Role, User.role_id == Role.id)
        .where(
            Role.name == "technician",
            User.is_active.is_(True),
        )
        .order_by(User.full_name)
    ).all()


@router.get(
    "/",
    response_model=list[UserResponse],
)
def list_users(
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_roles("admin", "supervisor")
    ),
):
    return db.scalars(
        select(User).order_by(User.id)
    ).all()


@router.post(
    "/",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_user(
    data: UserAdminCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_roles("admin", "supervisor")
    ),
):
    role = validate_role_and_client(
        db,
        data.role_id,
        data.client_id,
    )

    validate_supervisor_permissions(
        current_user,
        new_role=role,
    )

    existing_user = db.scalar(
        select(User).where(User.email == data.email)
    )

    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ya existe un usuario con ese correo",
        )

    user = User(
        full_name=data.full_name.strip(),
        email=data.email,
        password_hash=hash_password(data.password),
        role_id=role.id,
        client_id=data.client_id,
    )

    db.add(user)

    try:
        db.commit()
        db.refresh(user)
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="No se pudo crear el usuario",
        )

    return user


@router.patch(
    "/{user_id}",
    response_model=UserResponse,
)
def update_user(
    user_id: int,
    data: UserAdminUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_roles("admin", "supervisor")
    ),
):
    user = db.get(User, user_id)

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Usuario no encontrado",
        )

    validate_supervisor_permissions(
        current_user,
        target_user=user,
    )

    changes = data.model_dump(exclude_unset=True)

    if not changes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No se proporcionaron cambios",
        )

    if "email" in changes:
        existing_user = db.scalar(
            select(User).where(
                User.email == changes["email"],
                User.id != user_id,
            )
        )

        if existing_user:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Ya existe un usuario con ese correo",
            )

    new_role_id = changes.get("role_id", user.role_id)

    if new_role_id != user.role_id and "client_id" not in changes:
        selected_role = db.get(Role, new_role_id)

        if selected_role is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="El rol seleccionado no existe",
            )

        if selected_role.name != "client":
            changes["client_id"] = None

    new_client_id = changes.get("client_id", user.client_id)

    new_role = validate_role_and_client(
        db,
        new_role_id,
        new_client_id,
    )

    validate_supervisor_permissions(
        current_user,
        target_user=user,
        new_role=new_role,
    )

    if user.id == current_user.id and "role_id" in changes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No puedes cambiar tu propio rol",
        )

    validate_last_admin(
        db,
        user,
        new_role=new_role,
    )

    for field, value in changes.items():
        setattr(user, field, value)

    try:
        db.commit()
        db.refresh(user)
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="No se pudo actualizar el usuario",
        )

    return user


@router.patch(
    "/{user_id}/status",
    response_model=UserResponse,
)
def update_user_status(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_roles("admin", "supervisor")
    ),
):
    user = db.get(User, user_id)

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Usuario no encontrado",
        )

    validate_supervisor_permissions(
        current_user,
        target_user=user,
    )

    if user.id == current_user.id and user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No puedes desactivar tu propia cuenta",
        )

    new_status = not user.is_active

    validate_last_admin(
        db,
        user,
        new_status=new_status,
    )

    user.is_active = new_status

    try:
        db.commit()
        db.refresh(user)
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="No se pudo cambiar el estado del usuario",
        )

    return user
@router.patch("/{user_id}/password")
def reset_user_password(
    user_id: int,
    data: UserPasswordReset,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_roles("admin", "supervisor")
    ),
):
    user = db.get(User, user_id)

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Usuario no encontrado",
        )

    if current_user.role.name == "supervisor":
        validate_supervisor_permissions(current_user, user)

    user.password_hash = hash_password(data.new_password)

    try:
        db.commit()
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="No se pudo restablecer la contraseña",
        )

    return {
        "message": "Contraseña restablecida correctamente",
        "user_id": user.id,
    }

@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
)
def register_user(
    data: UserCreate,
    db: Session = Depends(get_db),
):
    client = db.get(Client, data.client_id)

    if client is None or not client.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El cliente no existe o está inactivo",
        )

    existing_user = db.scalar(
        select(User).where(User.email == data.email)
    )

    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ya existe un usuario con ese correo",
        )

    client_role = db.scalar(
        select(Role).where(Role.name == "client")
    )

    if client_role is None:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="No existe el rol client. Ejecuta seed_roles.py",
        )

    user = User(
        full_name=data.full_name.strip(),
        email=data.email,
        password_hash=hash_password(data.password),
        client_id=client.id,
        role_id=client_role.id,
    )

    db.add(user)

    try:
        db.commit()
        db.refresh(user)
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="No se pudo crear el usuario",
        )

    return user
