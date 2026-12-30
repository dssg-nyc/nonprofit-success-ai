from code_map.status import resolve


def _resolve(entry, *, has_commits=True, has_code=True, readme_only=False):
    return resolve("repo", entry, has_commits=has_commits, has_code=has_code, readme_only=readme_only)


def test_active_with_kind():
    got = _resolve({"status": "active", "kind": "service"})
    assert (got.status, got.kind, got.status_source, got.problems) == ("active", "service", "repos.yaml", [])


def test_hackathon_carries_no_kind():
    got = _resolve({"status": "hackathon"})
    assert (got.status, got.kind, got.problems) == ("hackathon", None, [])
    assert _resolve({"status": "hackathon", "kind": "service"}).problems


def test_no_code_is_inactive_by_rule_with_a_reason():
    assert _resolve(None, has_commits=False, has_code=False).inactive_reason == "no commits"
    assert _resolve(None, has_code=False, readme_only=True).inactive_reason == "README only"
    got = _resolve({"replaced_by": "other"}, has_code=False)
    assert (got.status, got.status_source, got.inactive_reason, got.problems) == ("inactive", "rule", "no code", [])


def test_code_without_a_status_is_never_guessed():
    got = _resolve(None)
    assert got.status is None
    assert got.problems == ["repo: has code but no status in repos.yaml"]


def test_active_or_hackathon_without_code_is_a_problem():
    assert _resolve({"status": "active", "kind": "service"}, has_code=False).problems
    assert _resolve({"status": "hackathon"}, has_code=False).problems


def test_active_needs_a_valid_kind():
    assert _resolve({"status": "active"}).problems
    assert _resolve({"status": "active", "kind": "hackathon_project"}).problems


def test_inactive_by_hand_needs_a_reason():
    assert _resolve({"status": "inactive"}).problems
    assert not _resolve({"status": "inactive", "inactive_reason": "superseded"}).problems
    assert not _resolve({"status": "inactive", "replaced_by": "other"}).problems


def test_invalid_status_and_unknown_keys():
    assert _resolve({"status": "empty"}).status is None
    assert _resolve({"status": "hackathon", "owner": "someone"}).problems
