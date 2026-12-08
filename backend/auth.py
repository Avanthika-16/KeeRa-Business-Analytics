import os
from datetime import datetime, timedelta, timezone
from typing import Optional

import bcrypt
from fastapi import APIRouter, Depends, HTTPException, Request
from jose import JWTError, jwt
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.orm import Session

from database import engine, get_db

JWT_SECRET = os.getenv("JWT_SECRET", "")
JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_MINUTES = int(os.getenv("ACCESS_TOKEN_MINUTES", "60"))

if len(JWT_SECRET) < 32:
    raise RuntimeError(
        "JWT_SECRET is missing or too short. Set a random secret of at least 32 characters in .env."
    )

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


class LoginInput(BaseModel):
    email: str
    password: str


class UserCreateInput(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=5, max_length=255)
    password: str = Field(min_length=12, max_length=72)
    role: str


class UserStatusInput(BaseModel):
    is_active: bool


def _hash_password(password: str) -> str:
    raw = password.encode("utf-8")
    if len(raw) > 72:
        raise HTTPException(status_code=400, detail="Password must be 72 UTF-8 bytes or fewer.")
    return bcrypt.hashpw(raw, bcrypt.gensalt(rounds=12)).decode("utf-8")


def _verify_password(password: str, stored_hash: str) -> bool:
    try:
        raw = password.encode("utf-8")
        if len(raw) > 72:
            return False
        return bcrypt.checkpw(raw, stored_hash.encode("utf-8"))
    except (ValueError, TypeError):
        return False


def _public_user(row) -> dict:
    return {
        "id": row["id"],
        "name": row["name"],
        "email": row["email"],
        "role": row["role"],
        "is_active": row["is_active"],
        "created_at": row["created_at"].isoformat() if row["created_at"] else None,
    }


def _create_access_token(user_id: int) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user_id),
        "iat": now,
        "exp": now + timedelta(minutes=ACCESS_TOKEN_MINUTES),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def initialize_auth_database() -> None:
    """Add the users table without altering existing business tables or records."""
    with engine.begin() as connection:
        connection.execute(text("""
            CREATE TABLE IF NOT EXISTS users (
                id SERIAL PRIMARY KEY,
                name VARCHAR(120) NOT NULL,
                email VARCHAR(255) NOT NULL,
                password_hash VARCHAR(255) NOT NULL,
                role VARCHAR(30) NOT NULL
                    CHECK (role IN ('Admin', 'Management', 'Sales', 'Finance')),
                is_active BOOLEAN NOT NULL DEFAULT TRUE,
                created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
        """))
        connection.execute(text("""
            CREATE UNIQUE INDEX IF NOT EXISTS uq_users_email_lower
            ON users (LOWER(email))
        """))

        # Create the first administrator only when no users exist.
        admin_email = os.getenv("INITIAL_ADMIN_EMAIL", "").strip().lower()
        admin_password = os.getenv("INITIAL_ADMIN_PASSWORD", "")
        admin_name = os.getenv("INITIAL_ADMIN_NAME", "KeeRa Administrator").strip()

        user_count = connection.execute(text("SELECT COUNT(*) FROM users")).scalar_one()
        if user_count == 0 and admin_email and admin_password:
            if len(admin_password) < 12:
                raise RuntimeError("INITIAL_ADMIN_PASSWORD must contain at least 12 characters.")
            hashed = _hash_password(admin_password)
            connection.execute(
                text("""
                    INSERT INTO users (name, email, password_hash, role, is_active)
                    VALUES (:name, :email, :password_hash, 'Admin', TRUE)
                """),
                {
                    "name": admin_name,
                    "email": admin_email,
                    "password_hash": hashed,
                },
            )


@router.post("/login")
def login(payload: LoginInput, db: Session = Depends(get_db)):
    row = db.execute(
        text("""
            SELECT id, name, email, password_hash, role, is_active, created_at
            FROM users
            WHERE LOWER(email) = LOWER(:email)
            LIMIT 1
        """),
        {"email": payload.email.strip()},
    ).mappings().first()

    if not row or not row["is_active"] or not _verify_password(payload.password, row["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    return {
        "access_token": _create_access_token(row["id"]),
        "token_type": "bearer",
        "expires_in": ACCESS_TOKEN_MINUTES * 60,
        "user": _public_user(row),
    }


@router.get("/me")
def get_current_user(request: Request):
    user = getattr(request.state, "user", None)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required.")
    return user


@router.get("/users")
def list_users(db: Session = Depends(get_db)):
    rows = db.execute(text("""
        SELECT id, name, email, role, is_active, created_at
        FROM users
        ORDER BY created_at DESC, id DESC
    """)).mappings().all()
    return [_public_user(row) for row in rows]


@router.post("/users", status_code=201)
def create_user(payload: UserCreateInput, db: Session = Depends(get_db)):
    allowed_roles = {"Admin", "Management", "Sales", "Finance"}
    if payload.role not in allowed_roles:
        raise HTTPException(status_code=400, detail="Choose a valid user role.")

    email = payload.email.strip().lower()
    try:
        result = db.execute(
            text("""
                INSERT INTO users (name, email, password_hash, role, is_active)
                VALUES (:name, :email, :password_hash, :role, TRUE)
                RETURNING id, name, email, role, is_active, created_at
            """),
            {
                "name": payload.name.strip(),
                "email": email,
                "password_hash": _hash_password(payload.password),
                "role": payload.role,
            },
        )
        db.commit()
        return _public_user(result.mappings().one())
    except Exception as exc:
        db.rollback()
        # PostgreSQL unique violation; avoid returning database details.
        if "unique" in str(exc).lower() or "duplicate" in str(exc).lower():
            raise HTTPException(status_code=409, detail="An account with this email already exists.")
        raise


@router.patch("/users/{user_id}/status")
def update_user_status(
    user_id: int,
    payload: UserStatusInput,
    request: Request,
    db: Session = Depends(get_db),
):
    current_user = getattr(request.state, "user", {})
    if current_user.get("id") == user_id and not payload.is_active:
        raise HTTPException(status_code=400, detail="You cannot deactivate your own account.")

    result = db.execute(
        text("""
            UPDATE users
            SET is_active = :is_active
            WHERE id = :user_id
            RETURNING id, name, email, role, is_active, created_at
        """),
        {"is_active": payload.is_active, "user_id": user_id},
    )
    row = result.mappings().first()
    if not row:
        db.rollback()
        raise HTTPException(status_code=404, detail="User account not found.")
    db.commit()
    return _public_user(row)


def _role_allows(role: str, method: str, path: str) -> bool:
    if role == "Admin":
        return True

    if path.startswith("/api/auth/users"):
        return False
    if path == "/api/auth/me":
        return True

    sales_prefixes = (
        "/api/clients",
        "/api/enquiries",
        "/api/sales-pipeline",
        "/api/negotiations",
        "/api/quotations",
        "/api/deals",
        "/api/business-forecast",
    )
    finance_paths = (
        "/api/profitability",
        "/api/project-profitability",
        "/api/client-profitability",
        "/api/service-profitability",
        "/api/regional-profitability",
        "/api/cost-breakdown",
        "/api/sales-trends",
        "/api/dashboard-summary",
        "/api/management-report",
        "/api/business-forecast",
    )

    if role == "Sales":
        return any(path.startswith(prefix) for prefix in sales_prefixes)

    if role == "Finance":
        return method == "GET" and any(path.startswith(prefix) for prefix in finance_paths)

    if role == "Management":
        # Management has read-only access to analytics and reports, not sales operations.
        return method == "GET" and not any(path.startswith(prefix) for prefix in sales_prefixes[:-1])

    return False


async def authentication_middleware(request: Request, call_next):
    path = request.url.path

    # Public health/docs and the login endpoint remain accessible.
    if request.method == "OPTIONS" or not path.startswith("/api/") or path == "/api/auth/login":
        return await call_next(request)

    auth_header: Optional[str] = request.headers.get("Authorization")
    if not auth_header or not auth_header.lower().startswith("bearer "):
        from fastapi.responses import JSONResponse
        return JSONResponse(status_code=401, content={"detail": "Authentication required."})

    token = auth_header.split(" ", 1)[1].strip()
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id = int(payload.get("sub", ""))
    except (JWTError, ValueError, TypeError):
        from fastapi.responses import JSONResponse
        return JSONResponse(status_code=401, content={"detail": "Invalid or expired session."})

    with engine.connect() as connection:
        row = connection.execute(
            text("""
                SELECT id, name, email, role, is_active, created_at
                FROM users
                WHERE id = :user_id
            """),
            {"user_id": user_id},
        ).mappings().first()

    if not row or not row["is_active"]:
        from fastapi.responses import JSONResponse
        return JSONResponse(status_code=401, content={"detail": "Account is inactive or no longer exists."})

    user = _public_user(row)
    if not _role_allows(user["role"], request.method, path):
        from fastapi.responses import JSONResponse
        return JSONResponse(status_code=403, content={"detail": "Your role does not have permission to access this resource."})

    request.state.user = user
    return await call_next(request)


def install_auth(app) -> None:
    """Install auth routes and middleware; database setup runs in app lifespan."""
    app.include_router(router)
    app.middleware("http")(authentication_middleware)
