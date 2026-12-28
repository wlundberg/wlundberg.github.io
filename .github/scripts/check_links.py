"""Check the static site locally, plus outbound HTTP links unless --offline."""

import argparse
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from http.client import HTTPException
from pathlib import Path
import re
import time
from urllib.error import HTTPError
from urllib.parse import unquote, urljoin, urlsplit
from urllib.request import Request, urlopen
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[2]
SITE = "https://wlundberg.github.io/"


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.anchors = set()
        self.links = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if "id" in attrs:
            self.anchors.add(attrs["id"])
        if tag == "a" and "name" in attrs:
            self.anchors.add(attrs["name"])
        keys = ["href", "src", "poster"]
        if tag == "meta" and (attrs.get("property") in {"og:url", "og:image"}
                              or attrs.get("name") in {"citation_pdf_url", "citation_abstract_html_url"}):
            keys.append("content")
        for key in keys:
            if key in attrs:
                self.links.append((self.getpos()[0], attrs[key] or ""))


def collect(files):
    anchors = {}
    links = []
    for name in sorted(files):
        path = ROOT / name
        if path.suffix == ".html":
            page = Page()
            page.feed(path.read_text(encoding="utf-8"))
            page.close()
            anchors[name] = page.anchors
            links.extend((f"{name}:{line}", name, url) for line, url in page.links)
        elif name == "sitemap.xml":
            for loc in ET.parse(path).iterfind(".//{*}loc"):
                links.append((name, name, loc.text or ""))
        elif path.suffix in {".css", ".md", ".bib"} or name == "robots.txt":
            for line, text in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
                if path.suffix == ".css":
                    # Fragment-only CSS URLs refer to gradients in the host HTML.
                    urls = re.findall(r"""url\(\s*['"]?([^#'")\s][^'")\s]*)""", text)
                elif path.suffix == ".md":
                    urls = re.findall(r"\]\(([^)\s]+)", text)
                elif path.suffix == ".bib":
                    urls = re.findall(r"\burl\s*=\s*\{([^}]+)\}", text, re.I)
                else:
                    urls = re.findall(r"^Sitemap:\s*(\S+)", text, re.I)
                links.extend((f"{name}:{line}", name, url) for url in urls)
    return anchors, links


def check_http(url):
    headers = {"User-Agent": "wlundberg.github.io link checker (+https://github.com/wlundberg/wlundberg.github.io)"}
    if urlsplit(url).hostname == "orcid.org":
        # Ask for the public record instead of the interactive profile UI.
        headers["Accept"] = "application/vnd.orcid+json"
    for attempt in range(3):
        try:
            # Some publishers reject HEAD. Follow redirects and close before downloading the body.
            with urlopen(Request(url, headers=headers), timeout=15):
                return None
        except HTTPError as exc:
            exc.close()
            if exc.code < 500 and exc.code not in {408, 429}:
                return str(exc)
            error = str(exc)
        except (OSError, HTTPException, ValueError) as exc:
            error = str(exc)
        if attempt < 2:
            time.sleep(2 ** (attempt + 1))
    return error


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--offline", action="store_true", help="Check only the local site.")
    mode.add_argument("--live", action="store_true", help="Also request the published site URLs.")
    args = parser.parse_args()
    files = {p.relative_to(ROOT).as_posix() for p in ROOT.rglob("*")
             if not any(part.startswith(".") for part in p.relative_to(ROOT).parts) and p.is_file()}
    anchors, links = collect(files)
    if "index.html" not in anchors:
        raise SystemExit("Missing homepage: index.html")

    requests = defaultdict(set)
    errors = []
    local = 0
    for source, name, raw in links:
        try:
            url = urlsplit(urljoin(urljoin(SITE, name), raw.strip()))
        except ValueError as exc:
            errors.append(f"{source}: {raw} ({exc})")
            continue
        if url.scheme in {"mailto", "tel", "data"}:
            continue
        if not raw.strip() or url.scheme not in {"http", "https"} or not url.hostname:
            errors.append(f"{source}: invalid link {raw!r}")
            continue
        if url.netloc == urlsplit(SITE).netloc:
            local += 1
            target = unquote(url.path).lstrip("/")
            if not target or target.endswith("/"):
                target += "index.html"
            elif target + "/index.html" in files:
                target += "/index.html"
            if target not in files:
                errors.append(f"{source}: {raw} (missing {target})")
            # A PDF fragment such as #page=17 is a viewer command, not an HTML ID.
            elif target in anchors and url.fragment and unquote(url.fragment) not in anchors[target]:
                errors.append(f"{source}: {raw} (missing anchor in {target})")
            if not args.live:
                continue
        if not args.offline:
            requests[url._replace(fragment="").geturl()].add(source)

    with ThreadPoolExecutor(max_workers=4) as pool:
        for url, problem in zip(requests, pool.map(check_http, requests)):
            if problem:
                errors.append(f"{', '.join(sorted(requests[url]))}: {url} ({problem})")
    print(f"Checked {len(anchors)} HTML pages, {local} local references and {len(requests)} HTTP URLs.")
    if errors:
        raise SystemExit("\n".join(errors))


if __name__ == "__main__":
    main()
