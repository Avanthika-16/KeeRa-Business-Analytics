from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from sqlalchemy.engine import URL

# PostgreSQL database connection
DATABASE_URL = URL.create(
    drivername="postgresql+psycopg2",
    username="postgres",
    password="avanthika",
    host="localhost",
    port=5432,
    database="profitability_db"
)

# Create database engine
engine = create_engine(DATABASE_URL)

# Create database session
SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine
)

# Base class for database models
Base = declarative_base()


# Database connection dependency
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
