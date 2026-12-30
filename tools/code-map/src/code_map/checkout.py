"""A checkout of one commit, without history, in a cache directory outside this repository.

Only the tree of that commit is fetched (depth 1), so no author or commit message of the
repository's past reaches this machine through the tool.
"""

from __future__ import annotations

import base64
import os
import shutil
import subprocess
from pathlib import Path


class CheckoutError(RuntimeError):
    pass


def _git(cwd: Path, *args: str, env: dict[str, str]) -> None:
    proc = subprocess.run(["git", *args], cwd=cwd, env=env, capture_output=True, text=True, timeout=600, check=False)  # noqa: S603, S607
    if proc.returncode != 0:
        # stderr can carry a URL; the token is never in it (it travels in the environment).
        raise CheckoutError(f"git {args[0]} failed in {cwd.name}: {proc.stderr.strip().splitlines()[-1:]}")


def checkout(org: str, name: str, commit: str, cache: Path, token: str | None) -> Path:
    """The directory holding `commit` of org/name. Reused when it is already there."""
    target = cache / f"{name}@{commit[:12]}"
    if (target / ".code-map-ready").exists():
        return target
    if target.exists():
        shutil.rmtree(target)
    target.mkdir(parents=True)

    env = {**os.environ, "GIT_TERMINAL_PROMPT": "0", "GIT_LFS_SKIP_SMUDGE": "1"}
    if token:
        # In the environment, not in the URL or the arguments, so it is in no file and no process list.
        basic = base64.b64encode(f"x-access-token:{token}".encode()).decode()
        env |= {
            "GIT_CONFIG_COUNT": "1",
            "GIT_CONFIG_KEY_0": "http.https://github.com/.extraheader",
            "GIT_CONFIG_VALUE_0": f"Authorization: Basic {basic}",
        }
    try:
        _git(target, "init", "-q", env=env)
        _git(target, "remote", "add", "origin", f"https://github.com/{org}/{name}.git", env=env)
        _git(target, "fetch", "-q", "--depth", "1", "origin", commit, env=env)
        _git(target, "checkout", "-q", "FETCH_HEAD", env=env)
    except CheckoutError:
        shutil.rmtree(target, ignore_errors=True)
        raise
    (target / ".code-map-ready").write_text("", encoding="utf-8")
    return target


def list_files(root: Path) -> list[tuple[str, int]]:
    """(path, size) of every tracked regular file, or of every file when `root` is not a checkout."""
    if (root / ".git").exists():
        proc = subprocess.run(["git", "ls-files", "-z"], cwd=root, capture_output=True, timeout=120, check=True)  # noqa: S603, S607
        paths = [p for p in proc.stdout.decode("utf-8", errors="replace").split("\0") if p]
    else:
        paths = [p.relative_to(root).as_posix() for p in root.rglob("*")]
    files = []
    for path in sorted(paths):
        full = root / path
        if full.is_file() and not full.is_symlink():
            files.append((path, full.stat().st_size))
    return files
