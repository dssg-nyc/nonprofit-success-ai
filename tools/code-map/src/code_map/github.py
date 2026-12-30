"""The four GitHub REST calls the inventory needs. Nothing else is read from GitHub.

Repository list, languages, the default branch's head commit and that commit's file listing.
No commit authors, no issues, no pull requests, no file contents.
"""

from __future__ import annotations

import json
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Protocol

API = "https://api.github.com"
TIMEOUT_S = 30


class Source(Protocol):
    def list_repos(self) -> list[dict[str, Any]]: ...
    def languages(self, name: str) -> dict[str, int]: ...
    def head(self, name: str, branch: str) -> str | None: ...
    def tree(self, name: str, sha: str) -> tuple[list[dict[str, Any]], bool]: ...


class GitHubError(RuntimeError):
    pass


class GitHub:
    def __init__(self, org: str, token: str | None) -> None:
        self.org = org
        self._token = token

    def _get(self, path: str, **params: str | int) -> tuple[int, Any]:
        url = f"{API}{path}"
        if params:
            url += "?" + urllib.parse.urlencode(params)
        request = urllib.request.Request(url)  # noqa: S310 - fixed https host
        request.add_header("Accept", "application/vnd.github+json")
        request.add_header("X-GitHub-Api-Version", "2022-11-28")
        request.add_header("User-Agent", "code-map")
        if self._token:
            request.add_header("Authorization", f"Bearer {self._token}")
        try:
            with urllib.request.urlopen(request, timeout=TIMEOUT_S) as response:  # noqa: S310
                return response.status, json.load(response)
        except urllib.error.HTTPError as err:
            return err.code, None

    def list_repos(self) -> list[dict[str, Any]]:
        repos: list[dict[str, Any]] = []
        page = 1
        while True:
            status, body = self._get(f"/orgs/{self.org}/repos", type="all", per_page=100, page=page)
            if status != 200:
                raise GitHubError(f"listing {self.org} repositories returned {status}")
            repos.extend(body)
            if len(body) < 100:
                return repos
            page += 1

    def languages(self, name: str) -> dict[str, int]:
        status, body = self._get(f"/repos/{self.org}/{name}/languages")
        if status != 200:
            raise GitHubError(f"languages of {name} returned {status}")
        return body

    def head(self, name: str, branch: str) -> str | None:
        """The default branch's commit, or None for a repository with no commits."""
        # The ref endpoint answers with the commit id alone. The commits endpoint would also
        # work, but its answer carries the author's name and email, which this tool never reads.
        status, body = self._get(f"/repos/{self.org}/{name}/git/ref/heads/{urllib.parse.quote(branch, safe='/')}")
        if status in (404, 409):
            return None
        if status != 200:
            raise GitHubError(f"head of {name} returned {status}")
        return body["object"]["sha"]

    def tree(self, name: str, sha: str) -> tuple[list[dict[str, Any]], bool]:
        """(files, truncated). Each file is {'path', 'size'}; directories are left out."""
        status, body = self._get(f"/repos/{self.org}/{name}/git/trees/{sha}", recursive=1)
        if status != 200:
            raise GitHubError(f"file listing of {name} returned {status}")
        files = [
            {"path": item["path"], "size": item.get("size")}
            for item in body["tree"]
            if item["type"] == "blob"
        ]
        return files, bool(body.get("truncated"))
