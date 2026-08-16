from datetime import datetime, timezone

from app.models import InvestigationResponse, InvestigationStatus


def test_investigation_response_exposes_frontend_context_fields():
    response = InvestigationResponse(
        investigation_id="f8b9e1d3-0b7b-4d4d-b933-56ec50d8fba7",
        status=InvestigationStatus.COLLECTING,
        result_count=2,
        created_at=datetime(2026, 8, 16, 10, 0, tzinfo=timezone.utc),
        target="target@example.invalid",
        target_type="email",
        depth=2,
    )

    assert response.model_dump(mode="json") == {
        "investigation_id": "f8b9e1d3-0b7b-4d4d-b933-56ec50d8fba7",
        "status": "COLLECTING",
        "message": None,
        "result_count": 2,
        "created_at": "2026-08-16T10:00:00Z",
        "target": "target@example.invalid",
        "target_type": "email",
        "depth": 2,
    }
