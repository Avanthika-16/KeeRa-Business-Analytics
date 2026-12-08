import os
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from sqlalchemy.engine import URL

# Load local environment files from the repository root and backend folder.
# Existing platform environment variables take precedence over files.
BACKEND_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = BACKEND_DIR.parent
for env_file in (
    PROJECT_ROOT / ".env.local",
    PROJECT_ROOT / ".env",
    BACKEND_DIR / ".env.local",
    BACKEND_DIR / ".env",
):
    load_dotenv(env_file, override=False)

DATABASE_URL = os.getenv("DATABASE_URL")

if DATABASE_URL:
    # Neon provides a postgresql:// URL. SQLAlchemy's psycopg2 driver is
    # installed in requirements.txt, so explicitly select it.
    if DATABASE_URL.startswith("postgres://"):
        DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql+psycopg2://", 1)
    elif DATABASE_URL.startswith("postgresql://"):
        DATABASE_URL = DATABASE_URL.replace("postgresql://", "postgresql+psycopg2://", 1)
else:
    # Local PostgreSQL fallback for developers who do not configure DATABASE_URL.
    DATABASE_URL = URL.create(
        drivername="postgresql+psycopg2",
        username=os.getenv("DB_USER", "postgres"),
        password=os.getenv("DB_PASSWORD", ""),
        host=os.getenv("DB_HOST", "localhost"),
        port=int(os.getenv("DB_PORT", "5432")),
        database=os.getenv("DB_NAME", "profitability_db"),
    )

engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,
)

SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
)

Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
