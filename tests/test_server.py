import json
import os
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from http.cookiejar import CookieJar

import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import server  # noqa: E402


class ServerTestBase(unittest.TestCase):
    def start_test_server(self, password=None, cookie_secure=False, plan_file=None, initial_data=None):
        self.tmpdir = tempfile.TemporaryDirectory()
        self.data_path = os.path.join(self.tmpdir.name, "feeding.json")
        if initial_data is not None:
            with open(self.data_path, "w", encoding="utf-8") as fh:
                json.dump(initial_data, fh, ensure_ascii=False)
        self.httpd = server.create_server(
            host="127.0.0.1",
            port=0,
            data_path=self.data_path,
            password=password,
            cookie_secure=cookie_secure,
            plan_file=plan_file,
        )
        self.port = self.httpd.server_address[1]
        self.base = f"http://127.0.0.1:{self.port}"
        self.thread = threading.Thread(target=self.httpd.serve_forever, daemon=True)
        self.thread.start()
        self.addCleanup(self._stop_server)

    def _stop_server(self):
        self.httpd.shutdown()
        self.httpd.server_close()
        self.thread.join(timeout=3)
        self.tmpdir.cleanup()

    def request(self, path, method="GET", body=None, headers=None, opener=None):
        hdrs = dict(headers or {})
        data = None
        if body is not None:
            if isinstance(body, (dict, list)):
                data = json.dumps(body, ensure_ascii=False).encode("utf-8")
                hdrs.setdefault("Content-Type", "application/json")
            else:
                data = body
        req = urllib.request.Request(f"{self.base}{path}", data=data, headers=hdrs, method=method)
        client = opener or urllib.request.build_opener()
        try:
            with client.open(req, timeout=5) as resp:
                return resp.status, dict(resp.headers.items()), resp.read()
        except urllib.error.HTTPError as err:
            return err.code, dict(err.headers.items()), err.read()


class TestEnvCompat(unittest.TestCase):
    def test_env_precedence_and_legacy_fallback(self):
        orig_new = os.environ.pop("ZZFEED_HOST", None)
        orig_old = os.environ.pop("ZAIZAI_HOST", None)
        try:
            self.assertEqual(server.env_get("ZZFEED_HOST", "ZAIZAI_HOST", "127.0.0.1"), "127.0.0.1")
            os.environ["ZAIZAI_HOST"] = "127.0.0.2"
            self.assertEqual(server.env_get("ZZFEED_HOST", "ZAIZAI_HOST", "127.0.0.1"), "127.0.0.2")
            os.environ["ZZFEED_HOST"] = "127.0.0.3"
            self.assertEqual(server.env_get("ZZFEED_HOST", "ZAIZAI_HOST", "127.0.0.1"), "127.0.0.3")
        finally:
            os.environ.pop("ZZFEED_HOST", None)
            os.environ.pop("ZAIZAI_HOST", None)
            if orig_new is not None:
                os.environ["ZZFEED_HOST"] = orig_new
            if orig_old is not None:
                os.environ["ZAIZAI_HOST"] = orig_old


class TestServerBasic(ServerTestBase):
    def setUp(self):
        self.start_test_server()

    def test_health_and_bootstrap_and_security_headers(self):
        status, hdrs, body = self.request("/api/health")
        self.assertEqual(status, 200)
        self.assertEqual(json.loads(body), {"ok": True})
        self.assertEqual(hdrs.get("X-Content-Type-Options"), "nosniff")
        self.assertEqual(hdrs.get("X-Frame-Options"), "DENY")
        csp = hdrs.get("Content-Security-Policy", "")
        self.assertIn("default-src 'self'", csp)
        self.assertNotIn("unsafe-inline", csp)
        self.assertNotIn("unsafe-eval", csp)
        self.assertEqual(hdrs.get("Cache-Control"), "no-store")

        status, _, body = self.request("/api/bootstrap")
        self.assertEqual(status, 200)
        info = json.loads(body)
        self.assertEqual(info["mode"], "server")
        self.assertFalse(info["authRequired"])
        self.assertTrue(info["authenticated"])

    def test_static_assets_mime_and_traversal_blocked(self):
        status, hdrs, _ = self.request("/icon.svg")
        self.assertEqual(status, 200)
        self.assertIn("image/svg+xml", hdrs.get("Content-Type", ""))

        status, hdrs, _ = self.request("/manifest.webmanifest")
        self.assertEqual(status, 200)
        self.assertIn("application/manifest+json", hdrs.get("Content-Type", ""))

        for bad in ("/../server.py", "/%2e%2e/server.py", "/..%5cserver.py"):
            status, _, _ = self.request(bad)
            self.assertEqual(status, 404, f"Expected 404 for {bad}")

    def test_patch_settings_new_fields_and_legacy_header(self):
        payload = {
            "path": ["settings"],
            "value": {
                "babyName": "小豆包",
                "startDate": "2026-12-01",
                "planTemplate": "beginner_6m",
                "toleratedFoods": ["rice", "carrot"],
                "feedingMode": "mixed",
                "milkSlots": ["07:30", "11:30", "15:30"],
                "milkRange": {"low": 650, "high": 850},
            },
        }
        status, _, _ = self.request("/api/patch", method="POST", body=payload, headers={"X-Requested-With": "zzfeed"})
        self.assertEqual(status, 200)

        # 旧自定义头兼容
        status, _, _ = self.request(
            "/api/patch",
            method="POST",
            body={
                "path": ["records", "2026-12-01", "daily"],
                "value": {"breastFeeds": [{"time": "08:00", "durationMin": 12}], "vitaminD": True},
            },
            headers={"X-Requested-With": "ZaizaiFeed"},
        )
        self.assertEqual(status, 200)

        status, _, body = self.request("/api/data")
        self.assertEqual(status, 200)
        data = json.loads(body)
        self.assertEqual(data["settings"]["feedingMode"], "mixed")
        self.assertEqual(data["records"]["2026-12-01"]["daily"]["breastFeeds"][0]["durationMin"], 12)

    def test_patch_rejects_invalid_and_cross_origin(self):
        # 缺少自定义头
        status, _, _ = self.request(
            "/api/patch",
            method="POST",
            body={"path": ["settings"], "value": {"babyName": "A"}},
        )
        self.assertEqual(status, 403)

        # 伪造跨站 Origin
        status, _, _ = self.request(
            "/api/patch",
            method="POST",
            body={"path": ["settings"], "value": {"babyName": "A"}},
            headers={"X-Requested-With": "zzfeed", "Origin": "https://evil.example"},
        )
        self.assertEqual(status, 403)

        # 非法 feedingMode 与奶量范围
        for bad_settings in (
            {"feedingMode": "invalid"},
            {"milkRange": {"low": 900, "high": 500}},
            {"milkSlots": ["25:99"]},
            {"toleratedFoods": ["../evil"]},
        ):
            status, _, _ = self.request(
                "/api/patch",
                method="POST",
                body={"path": ["settings"], "value": bad_settings},
                headers={"X-Requested-With": "zzfeed"},
            )
            self.assertEqual(status, 400, f"Should reject {bad_settings}")

    def test_import_valid_and_invalid(self):
        valid = {
            "version": 1,
            "settings": {"babyName": "小米粒", "startDate": "2026-11-01", "planTemplate": "blank"},
            "plans": {"2026-11-01": {"main": {"items": [{"food": "rice", "amount": "5g"}]}}},
            "records": {
                "2026-11-01": {
                    "meals": {"main": {"time": "10:00", "eaten": ["rice"], "reactions": ["none"]}},
                    "daily": {"vitaminD": True, "breastFeeds": [{"time": "07:00", "durationMin": 15}]},
                }
            },
            "foodOverrides": {"rice": "testing"},
            "customFoods": {"c_demo": {"name": "山药糊", "category": "谷物"}},
        }
        status, _, _ = self.request("/api/import", method="POST", body=valid, headers={"X-Requested-With": "zzfeed"})
        self.assertEqual(status, 200)

        status, _, body = self.request("/api/data")
        loaded = json.loads(body)
        self.assertEqual(loaded["settings"]["babyName"], "小米粒")

        # 非法导入整体拒绝，且原数据不被破坏
        bad = {"version": 1, "unknown": 123}
        status, _, _ = self.request("/api/import", method="POST", body=bad, headers={"X-Requested-With": "zzfeed"})
        self.assertEqual(status, 400)

        bad_nested = {"version": 1, "plans": {"not-a-date": {"main": {}}}}
        status, _, _ = self.request("/api/import", method="POST", body=bad_nested, headers={"X-Requested-With": "zzfeed"})
        self.assertEqual(status, 400)

        status, _, body = self.request("/api/data")
        still = json.loads(body)
        self.assertEqual(still["settings"]["babyName"], "小米粒")


class TestExternalPlan(ServerTestBase):
    def test_valid_external_plan_loaded(self):
        with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False, encoding="utf-8") as fh:
            json.dump(
                {
                    "foods": {
                        "ext_yam": {"name": "外置山药泥", "category": "谷物", "defaultDose": "15g"},
                    },
                    "templates": {
                        "family_custom": {
                            "name": "家庭定制测试模板",
                            "desc": "测试用外置模板",
                            "days": 3,
                            "initialTolerated": ["rice"],
                            "blocks": [
                                {
                                    "from": 1,
                                    "to": 3,
                                    "title": "外置阶段",
                                    "main": {"cereal": None, "items": ["ext_yam"], "newFood": "ext_yam"},
                                }
                            ],
                        }
                    },
                },
                fh,
                ensure_ascii=False,
            )
            plan_path = fh.name
        self.addCleanup(lambda: os.path.exists(plan_path) and os.unlink(plan_path))

        self.start_test_server(plan_file=plan_path)
        status, _, body = self.request("/api/bootstrap")
        self.assertEqual(status, 200)
        info = json.loads(body)
        self.assertIn("ext_yam", info["externalPlan"]["foods"])
        self.assertIn("family_custom", info["externalPlan"]["templates"])

    def test_invalid_external_plan_fails_closed(self):
        with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False, encoding="utf-8") as fh:
            json.dump({"badTopKey": {}}, fh)
            bad_path = fh.name
        self.addCleanup(lambda: os.path.exists(bad_path) and os.unlink(bad_path))
        with self.assertRaises(ValueError):
            server.load_external_plan(bad_path)


class TestAuthAndRateLimit(ServerTestBase):
    def test_short_password_rejected(self):
        with self.assertRaises(ValueError):
            server.AuthManager(password="short")

    def test_full_auth_csrf_logout_and_ratelimit_flow(self):
        self.start_test_server(password="TestPassphrase!2026")
        jar = CookieJar()
        opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))

        # 未登录访问 /api/data 返回 401
        status, _, _ = self.request("/api/data", opener=opener)
        self.assertEqual(status, 401)

        # 未登录访问 /api/bootstrap 不泄露 externalPlan，并返回 pre-login csrfToken
        status, _, body = self.request("/api/bootstrap", opener=opener)
        self.assertEqual(status, 200)
        bs = json.loads(body)
        self.assertTrue(bs["authRequired"])
        self.assertFalse(bs["authenticated"])
        self.assertTrue(bs["csrfToken"])
        self.assertIsNone(bs["externalPlan"])
        pre_csrf = bs["csrfToken"]

        # 缺失 CSRF 登录返回 403
        status, _, _ = self.request(
            "/api/auth/login",
            method="POST",
            body={"password": "TestPassphrase!2026"},
            headers={"X-Requested-With": "zzfeed"},
            opener=opener,
        )
        self.assertEqual(status, 403)

        # 正确口令登录成功并签发 HttpOnly Cookie
        status, hdrs, body = self.request(
            "/api/auth/login",
            method="POST",
            body={"password": "TestPassphrase!2026"},
            headers={"X-Requested-With": "zzfeed", "X-CSRF-Token": pre_csrf},
            opener=opener,
        )
        self.assertEqual(status, 200)
        set_cookie = hdrs.get("Set-Cookie", "")
        self.assertIn("HttpOnly", set_cookie)
        self.assertIn("SameSite=Lax", set_cookie)
        sess_csrf = json.loads(body)["csrfToken"]
        self.assertTrue(sess_csrf)

        # 登录后可读取数据
        status, _, _ = self.request("/api/data", opener=opener)
        self.assertEqual(status, 200)

        # 缺失/错误 X-CSRF-Token 写请求返回 403
        status, _, _ = self.request(
            "/api/patch",
            method="POST",
            body={"path": ["settings"], "value": {"babyName": "测试"}},
            headers={"X-Requested-With": "zzfeed", "X-CSRF-Token": "wrong"},
            opener=opener,
        )
        self.assertEqual(status, 403)

        # 带正确 CSRF Token 写入成功
        status, _, _ = self.request(
            "/api/patch",
            method="POST",
            body={"path": ["settings"], "value": {"babyName": "测试"}},
            headers={"X-Requested-With": "zzfeed", "X-CSRF-Token": sess_csrf},
            opener=opener,
        )
        self.assertEqual(status, 200)

        # 退出登录后，旧 Cookie 访问失效
        saved_cookie = f"zzfeed_session={next(iter(jar)).value}"
        status, _, _ = self.request(
            "/api/auth/logout",
            method="POST",
            body={},
            headers={"X-Requested-With": "zzfeed", "X-CSRF-Token": sess_csrf},
            opener=opener,
        )
        self.assertEqual(status, 200)

        status, _, _ = self.request("/api/data", headers={"Cookie": saved_cookie})
        self.assertEqual(status, 401)

    def test_login_rate_limiting(self):
        self.start_test_server(password="StrongEnough#99")
        status, _, body = self.request("/api/bootstrap")
        csrf = json.loads(body)["csrfToken"]
        codes = []
        for _ in range(12):
            code, _, _ = self.request(
                "/api/auth/login",
                method="POST",
                body={"password": "wrong-password"},
                headers={"X-Requested-With": "zzfeed", "X-CSRF-Token": csrf},
            )
            codes.append(code)
        self.assertIn(401, codes)
        self.assertIn(429, codes)


if __name__ == "__main__":
    unittest.main()
