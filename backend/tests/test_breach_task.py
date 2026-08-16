from app.tasks.breach import run_breach_search


def test_breach_search_is_explicitly_disabled():
    result = run_breach_search.run(
        investigation_id="00000000-0000-0000-0000-000000000001",
        target="example.invalid",
        depth=1,
    )

    assert result["module"] == "breach"
    assert result["status"] == "disabled"
    assert result["results"] == []
    assert result["raw_count"] == 0
