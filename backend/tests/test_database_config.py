from app.config import settings
from app.database import _database_connection_kwargs


def test_database_dsn_normalizes_asyncpg_scheme(monkeypatch):
    monkeypatch.setattr(
        settings,
        "DATABASE_URL",
        "postgresql+asyncpg://user:secret@db:5432/argus",
    )

    assert _database_connection_kwargs() == {
        "dsn": "postgresql://user:secret@db:5432/argus",
    }


def test_database_connection_falls_back_to_component_settings(monkeypatch):
    monkeypatch.setattr(settings, "DATABASE_URL", None)
    monkeypatch.setattr(settings, "POSTGRES_HOST", "db")
    monkeypatch.setattr(settings, "POSTGRES_PORT", 5432)
    monkeypatch.setattr(settings, "POSTGRES_DB", "argus")
    monkeypatch.setattr(settings, "POSTGRES_USER", "user")
    monkeypatch.setattr(settings, "POSTGRES_PASSWORD", "secret")

    assert _database_connection_kwargs() == {
        "host": "db",
        "port": 5432,
        "database": "argus",
        "user": "user",
        "password": "secret",
    }
