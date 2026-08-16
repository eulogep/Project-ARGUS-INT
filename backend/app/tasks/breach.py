"""Breach collection task boundary.

The external breach-search capability is intentionally disabled until an
approved provider adapter, consent model, and evidence contract exist.
"""

from __future__ import annotations

import logging

from app.celery_app import celery_app

logger = logging.getLogger(__name__)


@celery_app.task(
    bind=True,
    name="app.tasks.breach.run_breach_search",
    queue="breach",
    soft_time_limit=60,
    time_limit=90,
)
def run_breach_search(
    self,
    investigation_id: str,
    target: str,
    depth: int = 1,
) -> dict:
    """Return an explicit disabled result; never contact an external source."""
    logger.warning(
        "breach_search.disabled",
        extra={
            "investigation_id": investigation_id,
            "target_type": type(target).__name__,
            "depth": depth,
        },
    )
    return {
        "module": "breach",
        "status": "disabled",
        "investigation_id": investigation_id,
        "results": [],
        "raw_count": 0,
        "reason": "No approved breach provider adapter is configured.",
    }
