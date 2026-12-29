"""tools/check_privacy.py on a scratch Git repository.

Addresses, paths and keys are assembled from parts here: otherwise the check would find
them in this very file.
"""

import hashlib
import importlib.util
import io
import os
import subprocess
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TOOL = ROOT / "tools" / "check_privacy.py"

AT = "@"
MAIL = "ivan.petrov" + AT + "corp.test"
NOREPLY = "1+someone" + AT + "users.noreply.github.com"
MAC_HOME = "/" + "Users/ivanpetrov/notes.txt"
WINDOWS_HOME = "C:\\" + "Users\\IvanPetrov\\notes.txt"
ADDRESS = "10." + "20.30.40"
KEY = "ghp_" + "a1B2" * 9


class Repository(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.folder = Path(temporary.name) / "Проверка приватности"
        self.repo = self.folder / "repo"
        self.repo.mkdir(parents=True)
        self.environment = {
            **os.environ,
            "GIT_CONFIG_GLOBAL": os.devnull,
            "GIT_CONFIG_NOSYSTEM": "1",
            "GIT_AUTHOR_NAME": "someone",
            "GIT_AUTHOR_EMAIL": NOREPLY,
            "GIT_COMMITTER_NAME": "someone",
            "GIT_COMMITTER_EMAIL": NOREPLY,
        }
        self.git("init", "-q", "-b", "main")
        self.git("config", "core.autocrlf", "false")
        self.commit("first", {"readme.txt": "Ничего личного.\n"})

    def git(self, *arguments, cwd=None, **environment):
        result = subprocess.run(
            ["git", *arguments], cwd=str(cwd or self.repo), env={**self.environment, **environment},
            stdout=subprocess.PIPE, stderr=subprocess.PIPE, encoding="utf-8", errors="replace",
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        return result.stdout.strip()

    def commit(self, message, files=(), remove=(), **environment):
        for name, content in dict(files).items():
            path = self.repo / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(content if isinstance(content, bytes) else content.encode("utf-8"))
        for name in remove:
            (self.repo / name).unlink()
        self.git("add", "-A")
        self.git("commit", "-q", "--allow-empty", "-m", message, **environment)
        return self.git("rev-parse", "HEAD")[:10]

    def words(self, content):
        path = self.folder / "private-words.txt"
        path.write_bytes(content if isinstance(content, bytes) else content.encode("utf-8"))
        return path

    def check(self, *arguments, repo=None):
        result = subprocess.run(
            [sys.executable, "-B", str(TOOL), "--repo", str(repo or self.repo), *map(str, arguments)],
            env=self.environment, stdout=subprocess.PIPE, stderr=subprocess.PIPE, encoding="utf-8",
        )
        return result.returncode, result.stdout.splitlines(), result.stderr

    def found(self, *arguments):
        code, lines, errors = self.check(*arguments)
        self.assertEqual(code, 1, errors or lines)
        return lines

    def clean(self, *arguments):
        code, lines, errors = self.check(*arguments)
        self.assertEqual((code, lines), (0, []), errors)


def archive(files):
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as target:
        for name, text in files.items():
            target.writestr(name, text)
    return buffer.getvalue()


class Patterns(Repository):
    def test_clean_repository(self):
        self.clean()

    def test_every_rule_in_a_file(self):
        self.commit("add", {"a/notes.md": f"one\n{MAIL}\n{MAC_HOME}\n{WINDOWS_HOME}\n{ADDRESS}\nkey {KEY}\n"})
        lines = self.found()
        for line in (
            f"a/notes.md:2 | email | {MAIL}",
            "a/notes.md:3 | home-path | /" + "Users/ivanpetrov",
            "a/notes.md:4 | home-path | C:\\" + "Users\\IvanPetrov",
            f"a/notes.md:5 | private-ip | {ADDRESS}",
            f"a/notes.md:6 | token | {KEY[:4]}…",
        ):
            self.assertIn(line, lines)

    def test_secrets_given_as_values(self):
        samples = ("--token " + "9a8b7c6d", '"api_key": "' + 'q1w2e3r4t5"', "PASSWORD=" + "hunter2x",
                   "-----BEGIN " + "RSA PRIVATE KEY-----")
        self.commit("add", {"notes.txt": "\n".join(samples)})
        lines = self.found()
        for number in range(1, len(samples) + 1):
            self.assertTrue(any(line.startswith(f"notes.txt:{number} | token | ") for line in lines), (number, lines))

    def test_allowed_addresses_paths_and_examples(self):
        allowed = [
            "a" + AT + domain for domain in
            ("example", "mail.example", "example.com", "example.invalid", "host.invalid", "runo.example")
        ] + [
            NOREPLY, "noreply" + AT + "anthropic.com", "noreply" + AT + "github.com",
            "/" + "Users/<name>/x", "/" + "Users/username/x", "C:\\" + "Users\\<имя>\\x",
            "https://site.example/home/page", "--token " + "8f1c27", "netpult --token ***", "10." + "20.4.31", "C:\\\\" + "Users\\\\PC-999",
            "version 10.0.19045.1234", "const token = readToken(); password: hidden",
        ]
        self.commit("add", {"notes.txt": "\n".join(allowed)})
        self.clean()

    def test_address_that_only_ends_like_an_allowed_one(self):
        samples = ["a" + AT + "badexample.com", "noreply" + AT + "corp.ru", "petrov" + AT + "почта.рф"]
        self.commit("add", {"notes.txt": "\n".join(samples)})
        self.assertEqual(len([line for line in self.found() if line.startswith("notes.txt:")]), 3)

    def test_file_name(self):
        self.commit("add", {f"{MAIL}.txt": "x\n"})
        self.assertIn(f"{MAIL}.txt:name | email | {MAIL}.txt", self.found())

    def test_utf16_file(self):
        self.commit("add", {"log.txt": f"x\n{MAIL}\n".encode("utf-16")})
        self.assertIn(f"log.txt:2 | email | {MAIL}", self.found())

    @unittest.skipIf(os.name == "nt", "links need special rights in Windows")
    def test_target_of_a_link(self):
        os.symlink("/" + "Users/ivanpetrov/notes.txt", self.repo / "link")
        self.commit("add")
        self.assertIn("link:1 | home-path | /" + "Users/ivanpetrov", self.found())

    def test_untracked_files_are_not_scanned(self):
        (self.repo / "draft.txt").write_text(MAIL, encoding="utf-8")
        self.clean()

    def test_archive(self):
        self.commit("add", {"downloads/practice.zip": archive({"practice/README.md": f"x\n{MAIL}\n"})})
        self.assertIn(f"downloads/practice.zip!practice/README.md:2 | email | {MAIL}", self.found())

    def not_checked(self, place):
        code, lines, errors = self.check()
        self.assertEqual(code, 2, lines or errors)
        self.assertIn(f"not checked: {place}", errors)
        self.assertNotIn("Traceback", errors)
        return lines

    def test_broken_archive(self):
        self.commit("add", {"downloads/practice.zip": b"not an archive", "a.txt": MAIL})
        self.assertIn(f"a.txt:1 | email | {MAIL}", self.not_checked("downloads/practice.zip"))

    def test_damaged_compressed_data(self):
        data = bytearray(archive({"a.txt": "text " * 100}))
        start = 30 + len("a.txt")
        data[start:start + 4] = b"\xff" * 4
        self.commit("add", {"old.zip": bytes(data)})
        self.not_checked("old.zip")

    @unittest.skipIf(os.name == "nt" or os.geteuid() == 0, "needs a file that cannot be read")
    def test_file_without_read_permission(self):
        self.commit("add", {"closed.txt": "x\n"})
        (self.repo / "closed.txt").chmod(0)
        self.not_checked("closed.txt")

    def test_utf16_and_utf32_without_bom(self):
        text = f"Обычный текст\n{MAIL}\n"
        names = ("utf-16-le", "utf-16-be", "utf-32-le", "utf-32-be", "utf-32")
        self.commit("add", {f"{name}.txt": text.encode(name) for name in names})
        lines = self.found()
        for name in names:
            self.assertIn(f"{name}.txt:2 | email | {MAIL}", lines)

    def test_binary_file_is_not_called_clean(self):
        self.commit("add", {"picture.bin": bytes(range(256)) * 4 + b"\0 " + MAIL.encode() + b" "})
        lines = self.not_checked("picture.bin")
        self.assertTrue(any(line.endswith(f"| email | {MAIL}") for line in lines), lines)

    def test_binary_file_that_somebody_has_seen(self):
        picture = bytes(range(256)) * 4
        spec = importlib.util.spec_from_file_location("check_privacy", TOOL)
        tool = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(tool)
        self.assertTrue(all(len(digest) == 64 and why for digest, why in tool.SEEN_BINARIES.items()))
        tool.SEEN_BINARIES[hashlib.sha256(picture).hexdigest()] = "a test picture"
        self.commit("add", {"picture.bin": picture})
        self.assertEqual(tool.check(self.repo, None), ([], []))
        self.commit("change", {"picture.bin": picture + b"\0 " + MAIL.encode()})
        findings, unchecked = tool.check(self.repo, None)
        self.assertTrue(findings and all(value == MAIL for _, _, value in findings))
        self.assertTrue(unchecked and all(where.endswith("picture.bin") for where, _, _ in unchecked))

    def test_web_routes_are_not_home_folders(self):
        routes = ["GET /" + "users/42", "/" + "users/list?page=2", "https://site.example/api/" + "users/7/orders", "/" + "users/{id}"]
        self.commit("add", {"notes.txt": "\n".join(routes)})
        self.clean()
        self.commit("add", {"notes.txt": "/" + "Users/list/x\n/" + "users/listov\n"})
        self.assertEqual(len([line for line in self.found() if line.startswith("notes.txt:")]), 2)

    def test_exclamation_mark_in_a_path(self):
        self.commit("add", {f"{MAIL}!/notes.txt": "x\n"})
        self.assertIn(f"{MAIL}!/notes.txt:name | email | {MAIL}", self.found())

    def test_home_folders_behind_drives_and_mounts(self):
        user = "ivanpetrov"
        samples = [
            "/c/" + "Users/" + user, "/mnt/c/" + "Users/" + user, "/cygdrive/c/" + "Users/" + user,
            "/Volumes/Macintosh HD/" + "Users/" + user, "/System/Volumes/Data/" + "Users/" + user,
            "/" + "users/" + user, "c:\\" + "users\\" + user, "C:/" + "USERS/" + user,
            "file://localhost/" + "Users/" + user,
        ]
        self.commit("add", {"notes.txt": "".join(f"cd {sample}/x\n" for sample in samples)})
        lines = self.found()
        for number, sample in enumerate(samples, 1):
            sample = sample.replace("file://localhost", "")
            self.assertIn(f"notes.txt:{number} | home-path | {sample}", lines)

    def test_addresses_of_pages_are_not_home_folders(self):
        self.commit("add", {"notes.txt": "https://site.example/home/page\nhttps://site.example/" + "users/42\n"
                                         "docs/" + "users/guide.md\n"})
        self.clean()


class History(Repository):
    def test_removed_text_stays_in_history(self):
        added = self.commit("add", {"notes.txt": f"x\n{MAIL}\n"})
        self.commit("remove", remove=["notes.txt"])
        self.assertEqual(self.found(), [f"commit {added} notes.txt:2 | email | {MAIL}"])

    def test_history_names_the_first_commit(self):
        added = self.commit("add", {"notes.txt": f"{MAIL}\n"})
        self.commit("more", {"notes.txt": f"{MAIL}\nmore\n"})
        self.assertEqual(self.found(), [
            f"notes.txt:1 | email | {MAIL}",
            f"commit {added} notes.txt:1 | email | {MAIL}",
        ])

    def test_archive_in_history(self):
        added = self.commit("add", {"old.zip": archive({"a.txt": MAIL})})
        self.commit("remove", remove=["old.zip"])
        self.assertEqual(self.found(), [f"commit {added} old.zip!a.txt:1 | email | {MAIL}"])

    def test_message(self):
        added = self.commit(f"subject\n\nwrite to {MAIL}")
        self.assertEqual(self.found(), [f"commit {added} message:3 | email | {MAIL}"])

    def test_author_and_committer(self):
        author = self.commit("a", GIT_AUTHOR_EMAIL=MAIL)
        committer = self.commit("c", GIT_COMMITTER_EMAIL=MAIL)
        self.assertEqual(self.found(), [
            f"commit {author} author | email | {MAIL}",
            f"commit {committer} committer | email | {MAIL}",
        ])

    def test_line_added_while_merging(self):
        self.git("checkout", "-q", "-b", "side")
        self.commit("side", {"side.txt": "side\n"})
        self.git("checkout", "-q", "main")
        self.commit("main", {"main.txt": "main\n"})
        self.git("merge", "-q", "--no-ff", "--no-commit", "side")
        merge = self.commit("merge", {"merged.txt": MAIL})
        self.commit("remove", remove=["merged.txt"])
        self.assertEqual(self.found(), [f"commit {merge} merged.txt:1 | email | {MAIL}"])

    def side_commit(self):
        self.git("checkout", "-q", "-b", "side")
        added = self.commit("side", {"side.txt": MAIL})
        self.git("checkout", "-q", "main")
        return added

    def test_other_branches_are_scanned(self):
        added = self.side_commit()
        self.assertEqual(self.found(), [f"commit {added} side.txt:1 | email | {MAIL}"])

    def test_tags_and_remote_branches_are_scanned(self):
        added = self.side_commit()
        for ref in ("refs/tags/v0", "refs/remotes/origin/side"):
            with self.subTest(ref=ref):
                self.git("update-ref", ref, "side")
                self.git("update-ref", "-d", "refs/heads/side")
                self.assertEqual(self.found(), [f"commit {added} side.txt:1 | email | {MAIL}"])
                self.git("update-ref", "refs/heads/side", ref)
                self.git("update-ref", "-d", ref)

    def test_annotated_tag(self):
        self.git("tag", "-a", "v1", "-m", f"release\n\nwrite to {MAIL}", GIT_COMMITTER_EMAIL=MAIL)
        self.git("tag", "-a", "v2", "-m", f"again {MAIL}", "v1")
        self.git("tag", "-d", "v1")
        self.assertEqual(self.found(), [
            f"tag v2 message:1 | email | {MAIL}",
            f"tag v2 > v1 tagger | email | {MAIL}",
            f"tag v2 > v1 message:3 | email | {MAIL}",
        ])

    def test_tag_of_a_file(self):
        (self.folder / "loose.txt").write_text(MAIL, encoding="utf-8")
        self.git("tag", "loose", self.git("hash-object", "-w", str(self.folder / "loose.txt")))
        self.assertEqual(self.found(), [f"tag loose:1 | email | {MAIL}"])

    def test_names_of_refs(self):
        words = self.folder / "w.txt"
        words.write_text("Acme\n", encoding="utf-8")
        self.git("branch", "for-acme")
        self.git("tag", "acme-1")
        self.assertEqual(self.found("--words", words), [
            "ref refs/heads/for-acme | word | acme",
            "ref refs/tags/acme-1 | word | acme",
        ])

    def test_stash_and_notes_are_not_scanned(self):
        (self.repo / "readme.txt").write_text(MAIL, encoding="utf-8")
        self.git("stash")
        self.git("notes", "add", "-m", MAIL)
        self.clean()

    def test_shallow_clone_is_refused(self):
        self.commit("second")
        copy = self.folder / "copy"
        self.git("clone", "-q", "--no-local", "--depth", "1", str(self.repo), str(copy))
        code, lines, errors = self.check(repo=copy)
        self.assertEqual((code, lines), (2, []))
        self.assertIn("shallow", errors)


class Words(Repository):
    def test_case_and_yo(self):
        words = self.words("# список\n\nЗелёный Берёг\n  acme  # компания\n")
        self.commit("add", {"notes.txt": "ЗЕЛЕНЫЙ берегу\nAcme-corp\n"})
        self.assertEqual(self.found("--words", words)[:2], [
            "notes.txt:1 | word | ЗЕЛЕНЫЙ берег",
            "notes.txt:2 | word | Acme",
        ])

    def test_decomposed_letters_and_notepad_list(self):
        words = self.words(b"\xef\xbb\xbf" + "Семён\r\n".encode("utf-8"))
        self.commit("add", {"notes.txt": "Семе\u0308н\n"})
        self.assertIn("notes.txt:1 | word | Семён", self.found("--words", words))

    def test_phrase_written_in_other_ways(self):
        words = self.words("Зелёный берег\nac\u00adme\n")
        forms = ["зеленыйберег", "Зелёный_Берег", "зеленый-берег", "зеленый.берег", "Зелё\u00adный берег", "Ac\u00adm\u200be"]
        self.commit("add", {"notes.txt": "".join(f"{form}\n" for form in forms)})
        lines = self.found("--words", words)
        for number in range(1, len(forms) + 1):
            self.assertTrue(any(line.startswith(f"notes.txt:{number} | word | ") for line in lines), (number, lines))

    def test_words_file_inside_reached_by_another_spelling(self):
        (self.repo / "w.txt").write_text("Secretword\n", encoding="utf-8")
        other = self.repo.with_name("REPO")
        if not other.exists():
            self.skipTest("this file system tells the case of letters apart")
        code, lines, errors = self.check("--words", other / "w.txt")
        self.assertEqual((code, lines), (2, []), errors)

    def test_history_message_and_names(self):
        words = self.words("Acme\n")
        added = self.commit("call Acme", {"a.txt": "acme\n"}, GIT_AUTHOR_NAME="Acme Admin")
        self.commit("remove", remove=["a.txt"])
        self.assertEqual(sorted(self.found("--words", words)), sorted([
            f"commit {added} a.txt:1 | word | acme",
            f"commit {added} author | word | Acme",
            f"commit {added} message:1 | word | Acme",
        ]))

    def test_only_the_matched_word_is_shown(self):
        words = self.words("alpha\nbravo\n")
        self.commit("add", {"notes.txt": "it is Alpha here\n"})
        code, lines, errors = self.check("--words", words)
        self.assertEqual(code, 1)
        output = "\n".join(lines) + errors
        self.assertIn("notes.txt:1 | word | Alpha", lines)
        self.assertNotIn("bravo", output.lower())
        self.assertNotIn("it is", output)

    def test_clean_with_words(self):
        self.clean("--words", self.words("Acme\n"))

    def test_bad_usage(self):
        inside = self.repo / "private-words.txt"
        inside.write_text("Secretword\n", encoding="utf-8")
        cases = {
            "missing": ["--words", self.folder / "no-such-file"],
            "inside the repository": ["--words", inside],
            "unknown option": ["--word", "x"],
        }
        for name, arguments in cases.items():
            with self.subTest(name):
                code, lines, errors = self.check(*arguments)
                self.assertEqual((code, lines), (2, []), errors)
                self.assertNotIn("Secretword", errors)
        for name, content in {"empty": "# only a comment\n\n", "cp1251": "Секрет\n".encode("cp1251")}.items():
            with self.subTest(name):
                code, lines, errors = self.check("--words", self.words(content))
                self.assertEqual((code, lines), (2, []), errors)

    def test_not_a_repository(self):
        code, lines, errors = self.check(repo=self.folder)
        self.assertEqual((code, lines), (2, []), errors)


if __name__ == "__main__":
    unittest.main()
