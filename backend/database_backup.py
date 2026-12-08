"""
Legacy local PostgreSQL connection example.

This module is intentionally not used by the application. The active connection
is configured in database.py through DATABASE_URL (Neon in deployment) or the
DB_USER/DB_PASSWORD/DB_HOST/DB_PORT/DB_NAME local-development variables.
Never store real passwords in source control.
"""

import os

from sqlalchemy import create_engine
from sqlalchemy.engine import URL

DATABASE_URL = os.getenv("DATABASE_URL")
if not DATABASE_URL:
    DATABASE_URL = URL.create(
        drivername="postgresql+psycopg2",
        username=os.getenv("DB_USER", "postgres"),
        password=os.getenv("DB_PASSWORD", ""),
        host=os.getenv("DB_HOST", "localhost"),
        port=int(os.getenv("DB_PORT", "5432")),
        database=os.getenv("DB_NAME", "profitability_db"),
    )

engine = create_engine(DATABASE_URL, pool_pre_ping=True)
