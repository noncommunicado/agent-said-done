#!/usr/bin/env python3
"""Looks for private data in everything that would be published with this repository.

    python3 tools/check_privacy.py                              built-in patterns
    python3 tools/check_privacy.py --words ../private-words.txt  and your own words

Scanned: tracked files and the archives among them; every commit reachable from HEAD, a branch,
a tag or a remote branch (messages, authors, committers and all versions of all files); the names
of those refs and the annotated tags. Not scanned: untracked files, the stash and notes.

The words file has one word or phrase per line, lines starting with # are comments. Keep it
outside the repository. Case and the difference between ё and е do not matter.

Output: where | rule | text. Keys and passwords are shown only in part.
Exit code: 0 nothing found, 1 something found, 2 the check could not be done, in whole or in part
(what could not be read is listed on the error stream).
"""

import argparse
import hashlib
import io
import os
import re
import subprocess
import sys
import unicodedata
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# Addresses in these domains and their subdomains belong to nobody (runo.example is one of them).
FREE_DOMAINS = ("example", "example.com", "invalid", "users.noreply.github.com")
FREE_ADDRESSES = ("noreply@anthropic.com", "noreply@github.com")  # the second one signs merge commits of GitHub
# Names in a home folder path that are not a person.
PLACEHOLDERS = {"name", "username", "user", "you", "имя", "пользователь", "shared", "public", "default"}
# Words after /users/ that are pages of a web service (/users/list), like numbers (/users/42). Only for small letters:
# macOS writes its home folders with a capital one.
ROUTES = {"all", "edit", "id", "list", "login", "me", "new", "profile", "search", "settings"}
# Pictures, fonts and other binary files: nobody can search them for words, so a person looks at each one, also at what
# is written inside (author, place, camera). sha256 of the content: what it is, who looked at it and when.
# A changed file has another sum and has to be looked at again. Its readable strings are searched anyway.
SEEN_BINARIES = {}
# Invented examples of the course that look like private data: (rule, value): why it is allowed.
ALLOWED = {
    ("token", "8f1c27"): "chapter 3: the made-up token in the command line of a training log",
    ("private-ip", "10.20.4.31"): "chapter 3: the made-up address of a computer in the same training log",
    ("home-path", r"C:\\Users\\PC-999"): "test of the pasted output: a prompt on an invented computer of the course",
}

EMAIL = re.compile(r"(?<![\w.+%-])[\w.+%-]+@(?:[\w-]+\.)+[^\W\d_]{2,}")
# Home folders of macOS (also behind a drive or a mount: /c, /mnt/c, /Volumes/Disk), Windows and Linux.
HOME = re.compile(
    r"(?:(?:(?<![\w.])|(?<=localhost))(?:(?:/mnt|/cygdrive)?/[A-Za-z]|(?:/System)?/Volumes/[^/\r\n\"'<>|]+)?/(?i:users)/"
    r"|(?<![\w.])/home/"
    r"|(?<![A-Za-z])[A-Za-z]:(?:\\{1,2}|/)(?i:users)(?:\\{1,2}|/))"
    r"([^\\/\s\"'`<>|:*?,;()\[\]{}$%]+)"
)
PRIVATE_IP = re.compile(
    r"(?<![\d.])(?:10\.\d{1,3}|192\.168|172\.(?:1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}(?!\d|\.\d)"
)
# The first group, or the whole match without groups, is the secret.
TOKENS = tuple(re.compile(pattern) for pattern in (
    r"(?<![\w-])(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_\w{30,}|sk-[\w-]{20,}|AKIA[0-9A-Z]{16}"
    r"|xox[abprs]-[A-Za-z0-9-]{10,}|AIza[\w-]{35}|eyJ[\w-]{10,}\.eyJ[\w-]{10,}\.[\w-]{5,})",
    r"-----BEGIN [A-Z ]*PRIVATE KEY-----",
    r"--(?:token|password|secret|api-key)(?:\s+|=)[\"']?([A-Za-z0-9_+/=.-]{4,})",
    r"(?i)(?<![a-z])(?:password|passwd|secret|token|api[_-]?key)[\"']?[ \t]*[:=][ \t]*[\"']?"
    r"((?=[a-z_+/-]*\d)[a-z0-9_+/-]{6,})",
))


class Problem(Exception):
    """The check cannot be done."""


def visible(text):
    """The text without soft hyphens, zero-width spaces and other format characters."""
    return "".join(c for c in text if unicodedata.category(c) != "Cf")


def plain(text):
    """Text in the form in which words are compared, and for each of its characters the place in the source."""
    characters, places = [], []
    for place, character in enumerate(text):
        if unicodedata.category(character) != "Cf":
            for part in character.casefold().replace("ё", "е"):
                characters.append(part)
                places.append(place)
    return "".join(characters), places


def read_words(path, root):
    """The pattern for the words of the file. Its content never gets into messages."""
    path = Path(path).resolve()
    try:
        content = path.read_text(encoding="utf-8-sig")
    except UnicodeError:
        raise Problem("the words file is not in UTF-8") from None
    except OSError as error:
        raise Problem(f"cannot read the words file: {error.strerror}") from None
    # The folders are compared as files: one folder can be spelled in several ways.
    if any(os.path.samefile(parent, root) for parent in path.parents):
        raise Problem("the words file must be kept outside the repository")
    words = set()
    for line in unicodedata.normalize("NFC", content).splitlines():
        parts = plain(re.split(r"(?:^|\s)#", line)[0])[0].split()
        if parts:
            words.add(r"[\s_.-]*".join(map(re.escape, parts)))  # a phrase may be written together
    if not words:
        raise Problem("the words file has no words")
    return re.compile("|".join(sorted(words, key=len, reverse=True)))


def matches(text, words):
    """Yields (position, rule, matched text) for everything private in the text."""
    for match in EMAIL.finditer(text) if "@" in text else ():
        address = match.group().lower()
        domain = address.rpartition("@")[2]
        if address not in FREE_ADDRESSES and not any(domain == d or domain.endswith("." + d) for d in FREE_DOMAINS):
            yield match.start(), "email", match.group()
    for match in HOME.finditer(text):
        name = match.group(1).rstrip(".…")
        if match.group().startswith("/users/") and (name.isdigit() or name in ROUTES):
            continue
        if name and name.lower() not in PLACEHOLDERS:
            yield match.start(), "home-path", match.group().rstrip(".…")
    for match in PRIVATE_IP.finditer(text):
        yield match.start(), "private-ip", match.group()
    for pattern in TOKENS:
        for match in pattern.finditer(text):
            yield match.start(), "token", match.group(pattern.groups)
    if words:
        compared, places = plain(text)
        for match in words.finditer(compared):
            start, end = places[match.start()], places[match.end() - 1] + 1
            yield start, "word", " ".join(visible(text[start:end]).split())


def private(text, words):
    """(line number, rule, matched text) without the allowed examples and repetitions."""
    text = unicodedata.normalize("NFC", text).replace("\r\n", "\n")
    found = {}
    for position, rule, value in sorted(matches(text, words)):
        if (rule, value) not in ALLOWED:
            found[text.count("\n", 0, position) + 1, rule, value] = None
    return list(found)


def is_text(text):
    """Whether a decoding gave text and not noise: Latin, Cyrillic and punctuation."""
    usual = sum(c in "\t\n\r" or " " <= c <= "~" or "\xa0" <= c <= "\u024f" or "\u0400" <= c <= "\u04ff"
                or "\u2000" <= c <= "\u206f" or c == "\ufeff" for c in text)
    return "\0" not in text and usual >= 0.9 * len(text)


def decoded(data):
    """(readings of a file, whether it is text). There are two readings if it may be in the old Windows encoding."""
    for marks, encoding in (((b"\xff\xfe\0\0", b"\0\0\xfe\xff"), "utf-32"), ((b"\xff\xfe", b"\xfe\xff"), "utf-16")):
        if data.startswith(marks):
            return [data.decode(encoding, errors="replace")], True
    if b"\0" in data:
        for encoding in ("utf-32-le", "utf-32-be", "utf-16-le", "utf-16-be"):
            try:
                text = data.decode(encoding)
            except UnicodeError:
                continue
            if is_text(text):
                return [text], True
        return [data.decode("utf-8", errors="replace")], False  # searched, but not counted as checked
    try:
        return [data.decode("utf-8-sig")], True
    except UnicodeError:
        return [data.decode("utf-8-sig", errors="replace"), data.decode("cp1251", errors="replace")], True


def scan_file(name, data, words, prefix=""):
    """Yields (place, line or mark, rule, text) for a file and what is packed in it.

    The prefix names the archives around the file. The rule "unchecked" tells what could not be read.
    """
    label = prefix + name
    for _, rule, value in private(name, words):
        yield label, "name", rule, value
    if name.lower().endswith(".zip") or data.startswith(b"PK\x03\x04"):
        try:
            with zipfile.ZipFile(io.BytesIO(data)) as archive:
                members = [(item, archive.read(item)) for item in archive.infolist()]
                comments = [archive.comment] + [item.comment for item, _ in members]
        except Exception as error:  # damaged data ends in many kinds of errors, none may pass as checked
            yield label, None, "unchecked", f"the archive cannot be read ({type(error).__name__})"
            return
        for item, content in members:
            yield from scan_file(item.filename, content, words, f"{label}!")
        for _, rule, value in private(decoded(b"\n".join(comments))[0][0], words):
            yield label, "comment", rule, value
        return
    readings, readable = decoded(data)
    for text in readings:
        for line, rule, value in private(text, words):
            yield label, line, rule, value
    digest = hashlib.sha256(data).hexdigest()
    if not readable and digest not in SEEN_BINARIES:
        yield label, None, "unchecked", f"not a text; look at it and add its sha256 to SEEN_BINARIES: {digest}"


def finding(place, line, rule, value):
    return place if line is None else f"{place}:{line}", rule, value


def git(root, *arguments, stdin=None):
    command = ["git", "-C", str(root), "--no-replace-objects", "-c", "core.quotePath=false", *arguments]
    try:
        result = subprocess.run(command, input=stdin, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    except OSError as error:
        raise Problem(f"cannot run git: {error.strerror}") from None
    if result.returncode:
        raise Problem("git failed: " + result.stderr.decode("utf-8", errors="replace").strip())
    return result.stdout


def text_of(data):
    return data.decode("utf-8", errors="replace")


def scan_tree(root, words):
    """Tracked files as they are in the working folder."""
    for name in filter(None, text_of(git(root, "ls-files", "-z")).split("\0")):
        path = root / name
        try:
            if path.is_symlink():
                data = os.fsencode(os.readlink(path))
            elif path.is_file():
                data = path.read_bytes()
            else:
                continue  # deleted but not committed, or a submodule
        except OSError as error:
            yield name, "unchecked", f"cannot read the file ({error.strerror})"
            continue
        for item in scan_file(name, data, words):
            yield finding(*item)


# Where the history is looked for. The stash and notes are personal and are not published.
REVISIONS = ("HEAD", "--branches", "--tags", "--remotes")


def scan_refs(root, words):
    """Names of branches and tags, annotated tags, and tags of something that is not a commit."""
    listed = git(root, "for-each-ref", "--format=%(refname)%00%(objectname)%00%(objecttype)",
                 "refs/heads", "refs/tags", "refs/remotes")
    for entry in text_of(listed).splitlines():
        ref, target, kind = entry.split("\0")
        for _, rule, value in private(ref, words):
            yield f"ref {ref}", rule, value
        where = "tag " + ref.split("/", 2)[2]
        while kind == "tag":
            headers, _, message = text_of(git(root, "cat-file", "tag", target)).partition("\n\n")
            fields = dict(line.split(" ", 1) for line in headers.splitlines() if " " in line)
            tagger = fields.get("tagger", "").rpartition(">")
            for _, rule, value in private("".join(tagger[:2]), words):
                yield f"{where} tagger", rule, value
            for line, rule, value in private(message, words):
                yield f"{where} message:{line}", rule, value
            target, kind = fields["object"], fields["type"]
            if kind == "tag":
                where += " > " + text_of(git(root, "cat-file", "tag", target)).split("\ntag ", 1)[1].split("\n")[0]
        if kind in ("blob", "tree"):  # no commit leads to it
            files = [(where, target)]
            if kind == "tree":
                entries = filter(None, text_of(git(root, "ls-tree", "-r", "-z", target)).split("\0"))
                files = [(f"{where} {path}", state.split()[2])
                         for state, path in (entry.split("\t", 1) for entry in entries) if state.split()[1] == "blob"]
            for path, blob in files:
                for _, *rest in scan_file(ref.split("/", 2)[2], git(root, "cat-file", "blob", blob), words):
                    yield finding(path, *rest)


def versions(root):
    """[(commit, path, blob)] for every version of every file, oldest commit first."""
    log = git(root, "log", "--reverse", "--topo-order", "--raw", "--no-abbrev", "--no-renames",
              "--diff-merges=first-parent", "--format=commit %H", *REVISIONS, "--")
    result, commit = [], None
    for line in text_of(log).split("\n"):
        if line.startswith("commit "):
            commit = line.split()[1]
        elif line.startswith(":"):
            state, path = line.split("\t", 1)
            _, mode, _, blob, _ = state.split()
            if mode not in ("000000", "160000"):  # a deletion, a submodule
                result.append((commit, path.strip('"'), blob))
    return result


def read_blobs(root, ids):
    output = io.BytesIO(git(root, "cat-file", "--batch", stdin="".join(f"{i}\n" for i in ids).encode()))
    blobs = {}
    for blob in ids:
        size = int(output.readline().split()[2])
        blobs[blob] = output.read(size)
        output.read(1)
    return blobs


def scan_history(root, words):
    """Messages, people and file versions of the commits; a repeated line of a file is named once."""
    changes = {}
    listed = versions(root)
    blobs = read_blobs(root, list(dict.fromkeys(blob for _, _, blob in listed)))
    for commit, path, blob in listed:
        changes.setdefault(commit, []).append((path, blob))

    log = git(root, "log", "--reverse", "--topo-order", "-z", "--format=%H%x00%an <%ae>%x00%cn <%ce>%x00%B", *REVISIONS, "--")
    fields = text_of(log).split("\0")
    scanned, reported = set(), set()
    for start in range(0, len(fields) - 3, 4):
        commit, author, committer, message = fields[start:start + 4]
        where = f"commit {commit[:10]}"
        for role, person in (("author", author), ("committer", committer)):
            for _, rule, value in private(person, words):
                yield f"{where} {role}", rule, value
        for line, rule, value in private(message, words):
            yield f"{where} message:{line}", rule, value
        for path, blob in changes.get(commit, ()):
            if (path, blob) in scanned:
                continue
            scanned.add((path, blob))
            for found, line, rule, value in scan_file(path, blobs[blob], words):
                if (found, rule, value) not in reported:
                    reported.add((found, rule, value))
                    yield finding(f"{where} {found}", line, rule, value)


def check(repository, words_file):
    """(findings, what could not be checked), each as (where, rule, text)."""
    root = Path(text_of(git(repository, "rev-parse", "--show-toplevel")).rstrip("\r\n")).resolve()
    if text_of(git(root, "rev-parse", "--is-shallow-repository")).strip() != "false":
        raise Problem("this is a shallow clone, a part of the history is missing: git fetch --unshallow")
    words = read_words(words_file, root) if words_file else None
    findings, unchecked = [], []
    for where, rule, value in (*scan_tree(root, words), *scan_refs(root, words), *scan_history(root, words)):
        if rule == "token" and not value.startswith("-----"):
            value = value[:4] + "…"  # a secret must not be repeated in the log of the check
        (unchecked if rule == "unchecked" else findings).append((where, rule, value))
    return findings, unchecked


def main():
    parser = argparse.ArgumentParser(description="Look for private data in the repository and its history.")
    parser.add_argument("--words", metavar="FILE", help="words that must not appear, one per line")
    parser.add_argument("--repo", metavar="DIR", default=ROOT, help="repository to check (default: this one)")
    arguments = parser.parse_args()  # exits with 2 on a mistake
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(encoding="utf-8", errors="replace")

    try:
        findings, unchecked = check(arguments.repo, arguments.words)
    except Problem as problem:
        print(f"check_privacy: {problem}", file=sys.stderr)
        return 2
    for finding in findings:
        print(" | ".join(finding))
    for where, _, reason in unchecked:
        print(f"check_privacy: not checked: {where}: {reason}", file=sys.stderr)
    note = "" if arguments.words else " No words file was given: names are not checked."
    print(f"Found: {len(findings)}.{note}", file=sys.stderr)
    return 2 if unchecked else 1 if findings else 0


if __name__ == "__main__":
    sys.exit(main())
