from collections.abc import Generator
from urllib.parse import quote, unquote

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import get_settings


class Base(DeclarativeBase):
    pass


def normalize_database_url(url: str) -> str:
    if url.startswith("postgresql://"):
        url = url.replace("postgresql://", "postgresql+psycopg://", 1)

    marker = "://"
    if marker not in url:
        return url

    scheme, rest = url.split(marker, 1)
    authority, separator, path = rest.partition("/")
    if "@" not in authority or ":" not in authority.rsplit("@", 1)[0]:
        return url

    userinfo, hostinfo = authority.rsplit("@", 1)
    username, password = userinfo.split(":", 1)
    encoded_user = quote(unquote(username), safe="")
    encoded_password = quote(unquote(password), safe="")
    normalized_authority = f"{encoded_user}:{encoded_password}@{hostinfo}"
    return f"{scheme}{marker}{normalized_authority}{separator}{path}"


engine = create_engine(normalize_database_url(get_settings().database_url), pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
