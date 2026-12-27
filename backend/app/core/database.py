from collections.abc import Generator
import ssl
from typing import Any
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker
from app.core.config import settings


def get_db_connect_args() -> dict[str, Any]:
    if not settings.DB_SSL_ENABLED:
        return {}

    ca_file = (
        settings.DB_SSL_CA.strip()
        if settings.DB_SSL_CA and settings.DB_SSL_CA.strip()
        else None
    )
    ssl_context = ssl.create_default_context(cafile=ca_file)
    ssl_context.verify_mode = ssl.CERT_REQUIRED
    ssl_context.check_hostname = True

    return {"ssl": ssl_context}


engine = create_engine(
    settings.DATABASE_URL,
    connect_args=get_db_connect_args(),
    pool_pre_ping=True,
    pool_recycle=3600,
    pool_size=10,
    max_overflow=20,
    echo=False,
)

SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
)


class Base(DeclarativeBase):
    pass


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
