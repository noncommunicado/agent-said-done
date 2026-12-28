"""tools/check_links.py on a small local site: no outside page is opened."""
import contextlib
import importlib.util
import io
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("check_links", ROOT / "tools" / "check_links.py")
check_links = importlib.util.module_from_spec(spec)
spec.loader.exec_module(check_links)


class Site(BaseHTTPRequestHandler):
    seen = []

    def do_GET(self):
        Site.seen.append(dict(self.headers))
        path = self.path.split("?")[0]
        code = {"/good": 200, "/closed": 403, "/busy": 429, "/moved": 302}.get(path, 404)
        body = '<html><title>\n Памятка &amp; курс </title><h2 id="part">Раздел</h2></html>'.encode("utf-8")
        self.send_response(code)
        if code == 302:
            self.send_header("Location", "/good")
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass


class CheckLinks(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), Site)
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()
        cls.base = "http://127.0.0.1:%d" % cls.server.server_port

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()

    def run_on(self, *paths):
        with tempfile.TemporaryDirectory() as folder:
            data = Path(folder) / "links.js"
            data.write_text("\n".join("{ url: '%s%s' }," % (self.base, path) for path in paths), encoding="utf-8")
            out = io.StringIO()
            with contextlib.redirect_stdout(out):
                code = check_links.main([str(data)])
            return code, out.getvalue()

    def test_good_page_with_its_title(self):
        code, out = self.run_on("/good", "/good#part")
        self.assertEqual(code, 0)
        self.assertIn("Памятка & курс", out)
        self.assertNotIn("WARN", out)

    def test_missing_page_fails(self):
        code, out = self.run_on("/good", "/gone")
        self.assertEqual(code, 1)
        self.assertRegex(out, r"FAIL +404 .*/gone")

    def test_closed_pages_are_warnings(self):
        code, out = self.run_on("/closed", "/busy")
        self.assertEqual(code, 0)
        self.assertEqual(out.count("open it in a browser"), 2)

    def test_redirect_shows_the_new_address(self):
        code, out = self.run_on("/moved")
        self.assertEqual(code, 0)
        self.assertIn("moved to %s/good" % self.base, out)

    def test_missing_section_is_a_warning(self):
        code, out = self.run_on("/good#no-such-part")
        self.assertEqual(code, 0)
        self.assertIn("no section #no-such-part", out)

    def test_no_answer_fails(self):
        with tempfile.TemporaryDirectory() as folder:
            data = Path(folder) / "links.js"
            data.write_text("url: 'http://127.0.0.1:9/nothing'", encoding="utf-8")
            with contextlib.redirect_stdout(io.StringIO()):
                self.assertEqual(check_links.main([str(data)]), 1)

    def test_no_addresses_is_a_failure(self):
        self.assertEqual(self.run_on()[0], 1)

    def test_header_has_no_contact_data(self):
        self.run_on("/good")
        agent = Site.seen[-1]["User-Agent"]
        self.assertNotIn("@", agent)
        self.assertNotIn("http", agent)

    def test_addresses_from_constants(self):
        text = """
        const DOCS = 'https://docs.example/ru/';
        item({ url: 'https://one.example/a' }, `${DOCS}desktop#mode`, "https://two.example/b", `${UNKNOWN}x`);
        const PAGE = 'https://three.example/c'; // https://comment.example
        """
        self.assertEqual(check_links.addresses(text), [
            "https://docs.example/ru/desktop#mode", "https://one.example/a", "https://three.example/c", "https://two.example/b"
        ])

    def test_the_site_has_addresses(self):
        found = check_links.collect(check_links.DATA.rglob("*.js"))
        self.assertIn("https://git-scm.com/book/ru/v2", found)
        self.assertGreater(len(found), 10)


if __name__ == "__main__":
    unittest.main()
