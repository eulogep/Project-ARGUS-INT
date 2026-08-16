"""Integration tests for versioned PostgreSQL data models.

These tests execute the repository's SQL migrations against the configured test
PostgreSQL database and validate the constraints relied upon by the services.
"""

from __future__ import annotations

import asyncio
import os
from pathlib import Path
from uuid import uuid4

import asyncpg
import pytest


REPOSITORY_ROOT = Path(__file__).resolve().parents[2]
MIGRATIONS = (
    REPOSITORY_ROOT / "db" / "migrations" / "002_finops.sql",
    REPOSITORY_ROOT / "db" / "migrations" / "003_ai_engine.sql",
    REPOSITORY_ROOT / "db" / "migrations" / "003_elite.sql",
)


def _database_dsn() -> str:
    dsn = os.environ.get("DATABASE_URL", "postgresql://test:test@127.0.0.1:5432/argus_test")
    return dsn.replace("postgresql+asyncpg://", "postgresql://", 1)


async def _prepare_schema(connection: asyncpg.Connection) -> None:
    await connection.execute('CREATE EXTENSION IF NOT EXISTS "uuid-ossp";')
    await connection.execute(
        """
        CREATE TABLE IF NOT EXISTS investigations (
            id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
            target TEXT NOT NULL,
            target_type VARCHAR(50) NOT NULL,
            depth INTEGER DEFAULT 1,
            status VARCHAR(20) DEFAULT 'PENDING',
            result_count INTEGER DEFAULT 0,
            pivot_suggestions TEXT,
            llm_summary TEXT,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            completed_at TIMESTAMPTZ,
            created_by UUID
        );
        """
    )
    for migration in MIGRATIONS:
        await connection.execute(migration.read_text(encoding="utf-8"))


async def _connect_prepared() -> tuple[asyncpg.Connection, str]:
    connection = await asyncpg.connect(_database_dsn())
    schema = f"argus_model_{uuid4().hex}"
    await connection.execute(f'CREATE SCHEMA "{schema}"')
    await connection.execute(f'SET search_path TO "{schema}", public')
    await _prepare_schema(connection)
    return connection, schema


async def _close_prepared(connection: asyncpg.Connection, schema: str) -> None:
    try:
        await connection.execute(f'DROP SCHEMA IF EXISTS "{schema}" CASCADE')
    finally:
        await connection.close()


def test_versioned_models_are_created_and_enforce_state_domains():
    async def scenario() -> None:
        connection, schema = await _connect_prepared()
        try:
            table_names = await connection.fetch(
                """
                SELECT table_name
                FROM information_schema.tables
                WHERE table_schema = $2
                  AND table_name = ANY($1::text[])
                ORDER BY table_name
                """,
                [
                    "agent_memory",
                    "agent_states",
                    "ai_security_events",
                    "chronobiology_profiles",
                    "crypto_traces",
                    "finops_expenses",
                    "finops_stealth_addresses",
                    "finops_wallets",
                    "humint_approvals",
                ],
                schema,
            )
            assert {row["table_name"] for row in table_names} == {
                "agent_memory",
                "agent_states",
                "ai_security_events",
                "chronobiology_profiles",
                "crypto_traces",
                "finops_expenses",
                "finops_stealth_addresses",
                "finops_wallets",
                "humint_approvals",
            }

            suffix = uuid4().hex
            agent_id = f"schema-agent-{suffix}"
            state = await connection.fetchrow(
                """
                INSERT INTO agent_states (agent_id, agent_role, current_state, context)
                VALUES ($1, 'collector', 'IDLE', '{"source":"test"}'::jsonb)
                RETURNING current_state, transition_count
                """,
                agent_id,
            )
            assert state["current_state"] == "IDLE"
            assert state["transition_count"] == 0

            with pytest.raises(asyncpg.CheckViolationError):
                await connection.execute(
                    """
                    INSERT INTO agent_states (agent_id, agent_role, current_state)
                    VALUES ($1, 'collector', 'UNSUPPORTED_STATE')
                    """,
                    f"invalid-agent-{suffix}",
                )

            approval = await connection.fetchrow(
                """
                INSERT INTO humint_approvals (agent_id, generated_message, status)
                VALUES ($1, 'Test message requiring approval.', 'PENDING')
                RETURNING status
                """,
                agent_id,
            )
            assert approval["status"] == "PENDING"

            with pytest.raises(asyncpg.CheckViolationError):
                await connection.execute(
                    """
                    INSERT INTO humint_approvals (agent_id, generated_message, status)
                    VALUES ($1, 'Invalid status test.', 'UNSUPPORTED_STATUS')
                    """,
                    f"invalid-approval-{suffix}",
                )
        finally:
            await _close_prepared(connection, schema)

    asyncio.run(scenario())


def test_versioned_models_preserve_relationships_defaults_and_uniqueness():
    async def scenario() -> None:
        connection, schema = await _connect_prepared()
        try:
            suffix = uuid4().hex
            investigation_id = await connection.fetchval(
                """
                INSERT INTO investigations (target, target_type)
                VALUES ($1, 'email')
                RETURNING id
                """,
                f"model-test-{suffix}@example.invalid",
            )

            wallet_id = await connection.fetchval(
                """
                INSERT INTO finops_wallets (wallet_type, address_enc)
                VALUES ('monero', 'encrypted-test-address')
                RETURNING id
                """
            )
            stealth = await connection.fetchrow(
                """
                INSERT INTO finops_stealth_addresses (wallet_id, address_enc)
                VALUES ($1, 'encrypted-subaddress')
                RETURNING received_amount, is_used
                """,
                wallet_id,
            )
            assert float(stealth["received_amount"]) == 0.0
            assert stealth["is_used"] is False

            expense = await connection.fetchrow(
                """
                INSERT INTO finops_expenses (investigation_id, provider, method, amount, currency)
                VALUES ($1, 'test-provider', 'lightning', 42.5, 'sats')
                RETURNING result_count
                """,
                investigation_id,
            )
            assert expense["result_count"] == 0

            trace = await connection.fetchrow(
                """
                INSERT INTO crypto_traces (investigation_id, chain, address)
                VALUES ($1, 'bitcoin', 'test-address')
                RETURNING risk_score, raw_tx_count
                """,
                investigation_id,
            )
            assert float(trace["risk_score"]) == 0.0
            assert trace["raw_tx_count"] == 0

            profile_uid = f"entity-{suffix}"
            await connection.execute(
                """
                INSERT INTO chronobiology_profiles (entity_uid, active_hours, confidence)
                VALUES ($1, ARRAY[9, 10], 0.5)
                """,
                profile_uid,
            )
            with pytest.raises(asyncpg.UniqueViolationError):
                await connection.execute(
                    "INSERT INTO chronobiology_profiles (entity_uid) VALUES ($1)",
                    profile_uid,
                )
        finally:
            await _close_prepared(connection, schema)

    asyncio.run(scenario())
