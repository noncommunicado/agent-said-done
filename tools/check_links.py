#!/usr/bin/env python3
"""Opens every outside address of the course and reports what does not answer.

    python3 tools/check_links.py [FILE ...]

Without files: all data files in assets/js/content. Every line has the result, the status, the address and the title of the page:
compare the title with the one on the page «Ссылки». Exit code: 0 everything answers, 1 something does not.
A page that refuses automatic visitors (403, 429) is only a warning: open it in a browser.
Needs Python 3.9 or newer and nothing else. The date of the last check is Course.linksCheckedOn in content/links.js.
"""
import html
import re
import ssl
import sys
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import unquote, urldefrag

DATA = Path(__file__).resolve().parent.parent / "assets" / "js" / "content"
HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; link-check)", "Accept": "text/html,*/*;q=0.8", "Accept-Language": "ru,en;q=0.8"}
TIMEOUT = 30
LIMIT = 5_000_000  # bytes of a page
CLOSED = (403, 429)
SYSTEM_ROOTS = Path("/etc/ssl/cert.pem")  # of macOS

CONSTANT = re.compile(r"""const\s+(\w+)\s*=\s*['"](https?://[^'"\s]+)['"]""")
LITERAL = re.compile(r"""['"](https?://[^'"\s<>]+)['"]""")
TEMPLATE = re.compile(r"`\$\{(\w+)\}([^`$\s]*)`")


def addresses(text):
    """Addresses in quotes, and those built as `${CONSTANT}rest`. A constant that only begins others is not a page."""
    constants = dict(CONSTANT.findall(text))
    built = {(name, rest) for name, rest in TEMPLATE.findall(text) if name in constants}
    prefixes = {constants[name] for name, _ in built}
    found = {url for url in LITERAL.findall(text) if url not in prefixes}
    return sorted(found | {constants[name] + rest for name, rest in built})


def collect(files):
    return sorted({url for file in files for url in addresses(Path(file).read_text(encoding="utf-8"))})


def secure():
    """Certificates are always verified. Python from python.org has no root certificates on a Mac, so it takes those of the system."""
    context = ssl.create_default_context()
    if not context.cert_store_stats()["x509_ca"] and SYSTEM_ROOTS.exists():
        context.load_verify_locations(SYSTEM_ROOTS)
    return context


def fetch(page):
    """Returns (status, final address, text of the page); the status is a text when there was no answer."""
    try:
        with urllib.request.urlopen(urllib.request.Request(page, headers=HEADERS), timeout=TIMEOUT, context=secure()) as answer:
            charset = answer.headers.get_content_charset() or "utf-8"
            return answer.status, answer.geturl(), answer.read(LIMIT).decode(charset, "replace")
    except urllib.error.HTTPError as error:
        with error:
            return error.code, error.geturl() or page, ""
    except (OSError, ValueError, LookupError) as error:
        return type(error).__name__, page, str(error)


def judge(url, answer):
    """Returns (word, line) for one address."""
    page, section = urldefrag(url)
    status, final, text = answer
    if status in CLOSED:
        return "WARN", f"{status} {url}  the page refuses automatic visitors, open it in a browser"
    if status != 200:
        return "FAIL", f"{status} {url}  {text}".rstrip()
    title = re.search(r"<title[^>]*>(.*?)</title>", text, re.I | re.S)
    name = " ".join(html.unescape(title.group(1)).split()) if title else "no title"
    remarks = []
    if unquote(urldefrag(final)[0]) != unquote(page):
        remarks.append(f"moved to {final}")
    if section and not re.search(rf"""\bid=["']?{re.escape(html.escape(unquote(section)))}["'\s>]""", text):
        remarks.append(f"no section #{section} in the text, look in a browser")
    return "WARN" if remarks else "OK", "  ".join([f"{status} {url}", *remarks, f"«{name}»"])


def main(arguments):
    urls = collect(arguments or DATA.rglob("*.js"))
    if not urls:
        print("no addresses found")
        return 1
    pages = sorted({urldefrag(url)[0] for url in urls})
    with ThreadPoolExecutor(max_workers=6) as pool:
        answers = dict(zip(pages, pool.map(fetch, pages)))
    results = [judge(url, answers[urldefrag(url)[0]]) for url in urls]
    for word, line in results:
        print(f"{word:4} {line}")
    words = [word for word, _ in results]
    print(f"{len(urls)} addresses: {words.count('OK')} good, {words.count('WARN')} to look at, {words.count('FAIL')} failed")
    return 1 if "FAIL" in words else 0


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(errors="replace")  # an old console of Windows does not know every letter
    sys.exit(main(sys.argv[1:]))
