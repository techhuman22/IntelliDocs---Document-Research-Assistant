"""
Pytest configuration and shared fixtures.

Test database strategy:
  - A separate test database is used (POSTGRES_DB=agentflow_test).
  - Each test runs inside a transaction that is rolled back at the end —
    no data leaks between tests and no need to truncate tables.
  - The tables are created once per test session from the ORM models.

Fixture hierarchy:
  engine         (session scope)  — one engine for the test session
  db_session     (function scope) — per-test transaction, always rolled back
  client         (function scope) — ASGI test client with overridden db dep
"""

import uuid
from typing import AsyncGenerator
from unittest.mock import AsyncMock

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from sqlalchemy.engine import make_url
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool

from app.api.dependencies import get_redis
from app.config.settings import settings
from app.core.security import create_access_token
from app.db.base import Base, get_db
from app.db.models import Document, DocumentChunk, User
from app.main import create_application

# ── Test Database URL ─────────────────────────────────────────────────────────
# Use a separate test database to avoid polluting development data.
# Only the database name changes: a text replace would also hit the username
# when it starts with the database name (agentflow / agentflow_user).
_DEV_URL = make_url(settings.DATABASE_URL)
TEST_DATABASE_URL = _DEV_URL.set(database=f"{_DEV_URL.database}_test")


async def _create_test_database() -> None:
    """Create the empty test database if it does not exist yet."""
    engine = create_async_engine(_DEV_URL, isolation_level="AUTOCOMMIT")
    try:
        async with engine.connect() as conn:
            exists = await conn.scalar(
                text("SELECT 1 FROM pg_database WHERE datname = :name"),
                {"name": TEST_DATABASE_URL.database},
            )
            if not exists:
                await conn.execute(text(f'CREATE DATABASE "{TEST_DATABASE_URL.database}"'))
    finally:
        await engine.dispose()


# ── Test Engine ───────────────────────────────────────────────────────────────

@pytest_asyncio.fixture(scope="session")
async def test_engine():
    """Create the test database and its tables once per test session."""
    await _create_test_database()
    # NullPool: each test runs on its own event loop, so connections can't be shared
    engine = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool)

    async with engine.begin() as conn:
        await conn.execute(text("CREATE EXTENSION IF NOT EXISTS vector"))
        await conn.run_sync(Base.metadata.create_all)

    yield engine

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)

    await engine.dispose()


# ── Per-test Database Session (with rollback) ─────────────────────────────────

@pytest_asyncio.fixture
async def db_session(test_engine) -> AsyncGenerator[AsyncSession, None]:
    """
    Provide a per-test database session that rolls back after each test.

    Uses nested transactions (SAVEPOINTs) so that code under test can
    call session.commit() without actually persisting data.
    """
    async with test_engine.connect() as connection:
        await connection.begin()

        session_factory = async_sessionmaker(
            bind=connection,
            class_=AsyncSession,
            expire_on_commit=False,
            autocommit=False,
            autoflush=False,
            join_transaction_mode="create_savepoint",
        )

        async with session_factory() as session:
            yield session

        await connection.rollback()        # roll back the outer transaction


# ── ASGI Test Client ──────────────────────────────────────────────────────────

@pytest_asyncio.fixture
async def client(db_session: AsyncSession) -> AsyncGenerator[AsyncClient, None]:
    """
    Provide an async test client with the database dependency overridden
    to use the per-test rolled-back session. Redis is mocked.
    """
    app = create_application()

    async def override_get_db():
        yield db_session

    async def override_get_redis():
        redis = AsyncMock()
        redis.get.return_value = None
        yield redis

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_redis] = override_get_redis

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://testserver",
    ) as ac:
        yield ac

    app.dependency_overrides.clear()


@pytest_asyncio.fixture
async def app_client() -> AsyncGenerator[AsyncClient, None]:
    """Test client with no database, for endpoints whose dependencies are mocked."""
    async with AsyncClient(
        transport=ASGITransport(app=create_application()),
        base_url="http://testserver",
    ) as ac:
        yield ac


# ── Ready-made data ───────────────────────────────────────────────────────────

@pytest_asyncio.fixture
async def test_user(db_session: AsyncSession) -> User:
    user = User(email=f"{uuid.uuid4()}@example.com", password_hash="unused", full_name="Test")
    db_session.add(user)
    await db_session.flush()
    return user


@pytest.fixture
def auth_headers(test_user: User) -> dict[str, str]:
    return {"Authorization": f"Bearer {create_access_token(str(test_user.id))}"}


async def _add_document(session: AsyncSession, user: User, status: str) -> Document:
    document = Document(
        user_id=user.id,
        original_filename="notes.txt",
        stored_filename=f"{uuid.uuid4()}-notes.txt",
        file_name="notes.txt",
        file_type="txt",
        mime_type="text/plain",
        file_size_bytes=100,
        storage_path="/nonexistent/notes.txt",
        status=status,
    )
    session.add(document)
    await session.flush()
    return document


@pytest_asyncio.fixture
async def uploaded_document_id(db_session: AsyncSession, test_user: User) -> str:
    """A document that has been uploaded but not processed."""
    return str((await _add_document(db_session, test_user, "pending")).id)


@pytest_asyncio.fixture
async def ready_document_id(db_session: AsyncSession, test_user: User) -> str:
    """A processed document with 40 chunks, too long for one LLM call."""
    document = await _add_document(db_session, test_user, "ready")
    document.chunk_count = 40
    for i in range(40):
        content = f"Section {i}. " + "Some document text. " * 60
        db_session.add(
            DocumentChunk(
                document_id=document.id,
                user_id=test_user.id,
                chunk_index=i,
                content=content,
                content_hash=f"{i:064d}",
                token_count=250,
                page_number=i + 1,
                embedding=[0.1] * settings.EMBEDDING_DIMENSION,
            )
        )
    await db_session.flush()
    return str(document.id)
