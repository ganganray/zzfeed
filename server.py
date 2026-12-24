#!/usr/bin/env python3
"""zzfeed · 家庭辅食计划与喂养记录服务器。

仅依赖 Python 3 标准库：
- 提供 static/ 下的网页文件（也可直接将 static/ 部署到 GitHub Pages 使用纯浏览器本地模式）；
- 通过 /api/bootstrap、/api/data、/api/patch、/api/import 读写本地 JSON 文件（默认 data/feeding.json）；
- 可选 ZZFEED_ACCESS_PASSWORD（至少 8 位）开启家庭口令登录保护（scrypt + 服务端 Session + CSRF + 限流）；
- 可选 ZZFEED_PLAN_FILE 挂载外置自定义食材库与食谱模板 JSON。

所有环境变量优先读取 ZZFEED_*，向后兼容旧前缀 ZAIZAI_*。
默认只监听 127.0.0.1；若无访问口令，仅限可信局域网使用，切勿直接暴露公网。
"""

from __future__ import annotations

import argparse
import copy
import hashlib
import hmac
import json
import mimetypes
import os
import re
import secrets
import sys
import tempfile
import threading
import time
from collections import deque
from http import HTTPStatus
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

ROOT = os.path.dirname(os.path.abspath(__file__))
STATIC_DIR = os.path.realpath(os.path.join(ROOT, "static"))

MAX_BODY = 256 * 1024  # 单次 patch 写入上限
MAX_IMPORT_BODY = 2 * 1024 * 1024  # JSON 导入请求上限
MAX_PLAN_FILE = 1 * 1024 * 1024  # 外置模板文件上限
MAX_FILE = 5 * 1024 * 1024  # 数据文件上限
MAX_STR = 1000
MAX_DEPTH = 6
MAX_ITEMS = 60
MAX_BATCH = 120

SESSION_TTL_SECONDS = 7 * 24 * 3600
MAX_SESSIONS = 256
PRELOGIN_CSRF_TTL_SECONDS = 3600
MAX_PRELOGIN_CSRF = 512

ALLOWED_EXT = {".html", ".js", ".css", ".svg", ".png", ".ico", ".json", ".webmanifest"}
EXPLICIT_MIME = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".svg": "image/svg+xml",
    ".json": "application/json; charset=utf-8",
    ".webmanifest": "application/manifest+json; charset=utf-8",
    ".png": "image/png",
    ".ico": "image/x-icon",
}

DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
TIME_RE = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")
MEAL_RE = re.compile(r"^(main|second|fruit)$")
FOOD_RE = re.compile(r"^[a-z][a-z0-9_]{1,24}$")
TEMPLATE_ID_RE = re.compile(r"^[a-z][a-z0-9_-]{1,39}$")
KEY_RE = re.compile(r"^[A-Za-z0-9_:\-]{1,40}$")

ALLOWED_REQUEST_WITH = {"zzfeed", "ZaizaiFeed"}
FEEDING_MODES = {"formula", "breast", "mixed"}
SETTINGS_KEYS = {
    "startDate",
    "babyName",
    "ageMonths",
    "weightKg",
    "milkNote",
    "extraConcerns",
    "mealTimes",
    "planTemplate",
    "toleratedFoods",
    "feedingMode",
    "milkSlots",
    "milkRange",
}
CUSTOM_FOOD_CATEGORIES = {"谷物", "红肉", "禽肉", "鱼虾", "高敏原", "蔬菜", "水果", "脂肪", "其他"}
CUSTOM_FOOD_KEYS = {
    "name",
    "category",
    "allergen",
    "freezable",
    "batchDays",
    "minMonths",
    "nutrients",
    "raw",
    "quick",
    "prep",
    "storage",
    "pairing",
    "tip",
    "defaultDose",
}

EMPTY_DATA = {
    "version": 1,
    "settings": {},
    "plans": {},
    "records": {},
    "foodOverrides": {},
    "customFoods": {},
}

SECURITY_HEADERS = {
    "Content-Security-Policy": (
        "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; "
        "connect-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'none'; "
        "form-action 'self'; frame-ancestors 'none'"
    ),
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
}


def env_get(key: str, legacy_key: str | None = None, default: str | None = None) -> str | None:
    """优先读取新前缀环境变量（ZZFEED_*），回退兼容旧前缀（ZAIZAI_*）。"""
    val = os.environ.get(key)
    if val is not None and val != "":
        return val
    if legacy_key:
        legacy = os.environ.get(legacy_key)
        if legacy is not None and legacy != "":
            return legacy
    return default


def load_dotenv(path: str) -> None:
    """读取简单的 KEY=VALUE 形式 .env（不覆盖已有环境变量）。"""
    if not os.path.isfile(path):
        return
    with open(path, encoding="utf-8") as fh:
        for line in fh:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            key, value = key.strip(), value.strip().strip('"').strip("'")
            if key and key not in os.environ:
                os.environ[key] = value


class RateLimiter:
    """按客户端 IP 的线程安全滑动窗口限流器。"""

    def __init__(self, max_requests: int, window_seconds: int):
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._lock = threading.Lock()
        self._buckets: dict[str, deque[float]] = {}

    def allow(self, key: str) -> bool:
        now = time.monotonic()
        cutoff = now - self.window_seconds
        with self._lock:
            bucket = self._buckets.get(key)
            if bucket is None:
                if len(self._buckets) > 4096:
                    stale = [k for k, v in self._buckets.items() if not v or v[-1] < cutoff]
                    for k in stale:
                        self._buckets.pop(k, None)
                bucket = deque()
                self._buckets[key] = bucket
            while bucket and bucket[0] < cutoff:
                bucket.popleft()
            if len(bucket) >= self.max_requests:
                return False
            bucket.append(now)
            return True


class AuthManager:
    """可选的家庭访问口令鉴权（scrypt 派生 + 内存随机 Session + CSRF Token）。

    TODO(security): 当前面向单家庭自托管、零第三方依赖场景，未实现 OAuth/MFA/泄露密码库检测；
    且局域网纯 HTTP 时无法强制 Secure Cookie（使用普通 Cookie 名 zzfeed_session），
    通过 HTTPS 反向代理或设置 ZZFEED_COOKIE_SECURE=1 时会自动升级为 __Host-zzfeed_session + Secure。
    如需企业级多用户鉴权，请在反向代理层接入 SSO / Authelia / Cloudflare Access。
    """

    COOKIE_HTTP = "zzfeed_session"
    COOKIE_HTTPS = "__Host-zzfeed_session"

    def __init__(self, password: str | None = None, force_secure: bool = False):
        self.enabled = bool(password)
        self.force_secure = force_secure
        self._lock = threading.Lock()
        self._salt = b""
        self._digest = b""
        self._sessions: dict[str, tuple[str, float]] = {}
        self._prelogin_csrf: dict[str, float] = {}
        if self.enabled:
            assert password is not None
            if len(password) < 8:
                raise ValueError("ZZFEED_ACCESS_PASSWORD 长度至少需要 8 个字符")
            self._salt = os.urandom(16)
            self._digest = hashlib.scrypt(
                password.encode("utf-8"), salt=self._salt, n=16384, r=8, p=1, dklen=32
            )

    def verify_password(self, candidate: str) -> bool:
        if not self.enabled:
            return True
        if not isinstance(candidate, str) or not candidate or len(candidate) > 256:
            return False
        derived = hashlib.scrypt(
            candidate.encode("utf-8"), salt=self._salt, n=16384, r=8, p=1, dklen=32
        )
        return hmac.compare_digest(derived, self._digest)

    def issue_prelogin_csrf(self) -> str:
        now = time.monotonic()
        with self._lock:
            expired = [t for t, exp in self._prelogin_csrf.items() if exp <= now]
            for t in expired:
                self._prelogin_csrf.pop(t, None)
            if len(self._prelogin_csrf) >= MAX_PRELOGIN_CSRF:
                oldest = min(self._prelogin_csrf, key=self._prelogin_csrf.get)  # type: ignore[arg-type]
                self._prelogin_csrf.pop(oldest, None)
            token = secrets.token_urlsafe(24)
            self._prelogin_csrf[token] = now + PRELOGIN_CSRF_TTL_SECONDS
            return token

    def verify_prelogin_csrf(self, token: str | None) -> bool:
        if not token or not isinstance(token, str):
            return False
        now = time.monotonic()
        with self._lock:
            matched = False
            expired = []
            for stored, exp in self._prelogin_csrf.items():
                if exp <= now:
                    expired.append(stored)
                elif hmac.compare_digest(stored, token):
                    matched = True
            for t in expired:
                self._prelogin_csrf.pop(t, None)
            return matched

    def create_session(self) -> tuple[str, str]:
        now = time.monotonic()
        with self._lock:
            expired = [sid for sid, (_, exp) in self._sessions.items() if exp <= now]
            for sid in expired:
                self._sessions.pop(sid, None)
            if len(self._sessions) >= MAX_SESSIONS:
                oldest = min(self._sessions, key=lambda k: self._sessions[k][1])
                self._sessions.pop(oldest, None)
            sid = secrets.token_urlsafe(32)
            csrf = secrets.token_urlsafe(24)
            self._sessions[sid] = (csrf, now + SESSION_TTL_SECONDS)
            return sid, csrf

    def validate_session(self, sid: str | None) -> str | None:
        if not sid or not isinstance(sid, str):
            return None
        now = time.monotonic()
        with self._lock:
            info = self._sessions.get(sid)
            if not info:
                return None
            csrf, exp = info
            if exp <= now:
                self._sessions.pop(sid, None)
                return None
            return csrf

    def verify_session_csrf(self, session_csrf: str | None, header_token: str | None) -> bool:
        if not session_csrf or not header_token or not isinstance(header_token, str):
            return False
        return hmac.compare_digest(session_csrf, header_token)

    def invalidate_all(self) -> None:
        with self._lock:
            self._sessions.clear()

    def cookie_name(self, is_https: bool) -> str:
        return self.COOKIE_HTTPS if (self.force_secure or is_https) else self.COOKIE_HTTP

    def format_set_cookie(self, sid: str, is_https: bool, clear: bool = False) -> str:
        secure = self.force_secure or is_https
        name = self.COOKIE_HTTPS if secure else self.COOKIE_HTTP
        parts = [f"{name}={'' if clear else sid}", "Path=/", "HttpOnly", "SameSite=Lax"]
        if secure:
            parts.append("Secure")
        parts.append("Max-Age=0" if clear else f"Max-Age={SESSION_TTL_SECONDS}")
        return "; ".join(parts)


class Store:
    """线程安全的 JSON 文件存储，写入采用临时文件 + 原子替换。"""

    def __init__(self, path: str):
        self.path = path
        self.lock = threading.Lock()
        os.makedirs(os.path.dirname(path), exist_ok=True)
        self.data = self._load()

    def _load(self) -> dict:
        if not os.path.exists(self.path):
            return copy.deepcopy(EMPTY_DATA)
        with open(self.path, encoding="utf-8") as fh:
            data = json.load(fh)
        if not isinstance(data, dict):
            raise ValueError("数据文件格式不正确")
        for key, default in EMPTY_DATA.items():
            if key not in data or not isinstance(data[key], type(default)):
                data[key] = copy.deepcopy(default)
        return data

    def snapshot(self) -> str:
        with self.lock:
            return json.dumps(self.data, ensure_ascii=False)

    def _write_atomic(self, new_data: dict) -> None:
        text = json.dumps(new_data, ensure_ascii=False, indent=1)
        if len(text.encode("utf-8")) > MAX_FILE:
            raise ValueError("数据文件过大")
        fd, tmp = tempfile.mkstemp(dir=os.path.dirname(self.path), prefix=".feeding-", suffix=".tmp")
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as fh:
                fh.write(text)
                fh.flush()
                os.fsync(fh.fileno())
            os.replace(tmp, self.path)
        except BaseException:
            if os.path.exists(tmp):
                os.unlink(tmp)
            raise

    def _apply(self, new: dict, path: list, value) -> None:
        node = new
        for key in path[:-1]:
            child = node.get(key)
            if not isinstance(child, dict):
                child = {}
                node[key] = child
            node = child
        if value is None:
            node.pop(path[-1], None)
        else:
            node[path[-1]] = value
        # 清理空的日期容器
        if path[0] == "records" and len(path) >= 3:
            day = new["records"].get(path[1])
            if isinstance(day, dict):
                if not day.get("meals"):
                    day.pop("meals", None)
                if not day:
                    new["records"].pop(path[1], None)
        if path[0] == "plans" and len(path) == 3:
            if not new["plans"].get(path[1]):
                new["plans"].pop(path[1], None)

    def patch_many(self, patches: list[tuple[list, object]]) -> None:
        with self.lock:
            new = copy.deepcopy(self.data)
            for path, value in patches:
                self._apply(new, path, value)
            self._write_atomic(new)
            self.data = new

    def patch(self, path: list, value) -> None:
        self.patch_many([(path, value)])

    def replace_all(self, new_data: dict) -> None:
        with self.lock:
            self._write_atomic(new_data)
            self.data = new_data


def check_value(value, depth: int = 0) -> bool:
    """只允许普通 JSON 类型，并限制深度、长度。"""
    if depth > MAX_DEPTH:
        return False
    if value is None or isinstance(value, bool):
        return True
    if isinstance(value, (int, float)):
        return abs(value) < 1e7
    if isinstance(value, str):
        return len(value) <= MAX_STR
    if isinstance(value, list):
        return len(value) <= MAX_ITEMS and all(check_value(v, depth + 1) for v in value)
    if isinstance(value, dict):
        return len(value) <= MAX_ITEMS and all(
            isinstance(k, str) and KEY_RE.match(k) and check_value(v, depth + 1) for k, v in value.items()
        )
    return False


def _opt_str(val, max_len: int) -> bool:
    return val is None or (isinstance(val, str) and len(val) <= max_len)


def _opt_str_or_num(val, max_len: int, lo: float, hi: float) -> bool:
    if val is None:
        return True
    if isinstance(val, bool):
        return False
    if isinstance(val, (int, float)):
        return lo <= val <= hi
    return isinstance(val, str) and len(val) <= max_len


def _check_meal_times(val) -> bool:
    if val is None:
        return True
    if not isinstance(val, dict) or not set(val.keys()).issubset({"main", "second", "fruit"}):
        return False
    return all(v is None or (isinstance(v, str) and bool(TIME_RE.match(v))) for v in val.values())


def _check_milk_slots(val) -> bool:
    if val is None:
        return True
    if not isinstance(val, list) or len(val) > 12:
        return False
    return all(isinstance(t, str) and bool(TIME_RE.match(t)) for t in val)


def _check_milk_range(val) -> bool:
    if val is None:
        return True
    if not isinstance(val, dict) or set(val.keys()) != {"low", "high"}:
        return False
    low, high = val.get("low"), val.get("high")
    if isinstance(low, bool) or isinstance(high, bool):
        return False
    if not isinstance(low, (int, float)) or not isinstance(high, (int, float)):
        return False
    return 0 <= low <= high <= 3000


def _check_tolerated_foods(val) -> bool:
    if val is None:
        return True
    if not isinstance(val, list) or len(val) > 120:
        return False
    return all(isinstance(fid, str) and bool(FOOD_RE.match(fid)) for fid in val)


def _check_breast_feeds(val) -> bool:
    if val is None:
        return True
    if not isinstance(val, list) or len(val) > 24:
        return False
    for item in val:
        if not isinstance(item, dict) or not set(item.keys()).issubset({"time", "durationMin", "note"}):
            return False
        t = item.get("time")
        if not isinstance(t, str) or not TIME_RE.match(t):
            return False
        dur = item.get("durationMin")
        if dur is not None and dur != "":
            if isinstance(dur, bool) or not isinstance(dur, (int, float)) or not (0 <= dur <= 180):
                return False
        if not _opt_str(item.get("note"), 120):
            return False
    return True


def _check_food_def(value: object) -> bool:
    if not isinstance(value, dict) or not set(value.keys()).issubset(CUSTOM_FOOD_KEYS):
        return False
    name = value.get("name")
    cat = value.get("category")
    if not isinstance(name, str) or not name.strip() or len(name) > 30:
        return False
    if cat not in CUSTOM_FOOD_CATEGORIES:
        return False
    freezable = value.get("freezable", False)
    if not isinstance(freezable, bool):
        return False
    batch_days = value.get("batchDays")
    if batch_days is not None and (isinstance(batch_days, bool) or not isinstance(batch_days, int) or not (1 <= batch_days <= 14)):
        return False
    min_months = value.get("minMonths")
    if min_months is not None and (isinstance(min_months, bool) or not isinstance(min_months, (int, float)) or not (4 <= min_months <= 36)):
        return False
    nutrients = value.get("nutrients")
    if nutrients is not None:
        if not isinstance(nutrients, list) or len(nutrients) > 10 or not all(isinstance(n, str) and len(n) <= 20 for n in nutrients):
            return False
    return (
        _opt_str(value.get("allergen"), 30)
        and _opt_str(value.get("raw"), 40)
        and _opt_str(value.get("quick"), 200)
        and _opt_str(value.get("prep"), 400)
        and _opt_str(value.get("storage"), 400)
        and _opt_str(value.get("pairing"), 400)
        and _opt_str(value.get("tip"), 400)
        and _opt_str(value.get("defaultDose"), 60)
    )


def check_path(path, value) -> bool:
    """只允许写入白名单路径。"""
    if not isinstance(path, list) or not path or not all(isinstance(p, str) for p in path):
        return False
    head = path[0]
    if head == "settings" and len(path) == 1:
        if not isinstance(value, dict) or not set(value.keys()).issubset(SETTINGS_KEYS):
            return False
        start = value.get("startDate")
        name = value.get("babyName", "")
        tpl = value.get("planTemplate")
        mode = value.get("feedingMode")
        return (
            (start is None or (isinstance(start, str) and bool(DATE_RE.match(start))))
            and isinstance(name, str) and len(name) <= 20
            and _opt_str_or_num(value.get("ageMonths"), 20, 0, 36)
            and _opt_str_or_num(value.get("weightKg"), 20, 0, 30)
            and _opt_str(value.get("milkNote"), 120)
            and _opt_str(value.get("extraConcerns"), 300)
            and _check_meal_times(value.get("mealTimes"))
            and (tpl is None or (isinstance(tpl, str) and bool(TEMPLATE_ID_RE.match(tpl))))
            and _check_tolerated_foods(value.get("toleratedFoods"))
            and (mode is None or mode in FEEDING_MODES)
            and _check_milk_slots(value.get("milkSlots"))
            and _check_milk_range(value.get("milkRange"))
        )
    if head == "plans" and len(path) == 3:
        return bool(DATE_RE.match(path[1]) and MEAL_RE.match(path[2])) and (value is None or isinstance(value, dict))
    if head == "records" and len(path) == 4 and path[2] == "meals":
        return bool(DATE_RE.match(path[1]) and MEAL_RE.match(path[3])) and (value is None or isinstance(value, dict))
    if head == "records" and len(path) == 3 and path[2] == "daily":
        if not DATE_RE.match(path[1]):
            return False
        if value is None:
            return True
        if not isinstance(value, dict):
            return False
        return _check_breast_feeds(value.get("breastFeeds"))
    if head == "foodOverrides" and len(path) == 2:
        return bool(FOOD_RE.match(path[1])) and value in (None, "passed", "testing", "untested", "watch", "paused")
    if head == "customFoods" and len(path) == 2:
        if not FOOD_RE.match(path[1]):
            return False
        if value is None:
            return True
        return _check_food_def(value)
    return False


def validate_full_data(obj: object) -> dict:
    """全量校验导入的 JSON 备份文件，任何非法字段均整体拒绝。"""
    if not isinstance(obj, dict):
        raise ValueError("导入内容必须是 JSON 对象")
    allowed_top = {"version", "settings", "plans", "records", "foodOverrides", "customFoods"}
    if not set(obj.keys()).issubset(allowed_top):
        raise ValueError("包含不支持的顶层字段")
    version = obj.get("version", 1)
    if version != 1:
        raise ValueError("不支持的数据版本")

    normalized = copy.deepcopy(EMPTY_DATA)

    settings = obj.get("settings", {})
    if not isinstance(settings, dict) or not check_path(["settings"], settings) or not check_value(settings):
        raise ValueError("settings 字段格式不正确")
    normalized["settings"] = settings

    plans = obj.get("plans", {})
    if not isinstance(plans, dict):
        raise ValueError("plans 字段格式不正确")
    for date_key, meals in plans.items():
        if not isinstance(date_key, str) or not DATE_RE.match(date_key) or not isinstance(meals, dict):
            raise ValueError("plans 日期项格式不正确")
        for meal_key, plan_val in meals.items():
            if not check_path(["plans", date_key, meal_key], plan_val) or not check_value(plan_val):
                raise ValueError("plans 餐次项格式不正确")
            if plan_val is not None:
                normalized["plans"].setdefault(date_key, {})[meal_key] = plan_val

    records = obj.get("records", {})
    if not isinstance(records, dict):
        raise ValueError("records 字段格式不正确")
    for date_key, day_obj in records.items():
        if not isinstance(date_key, str) or not DATE_RE.match(date_key) or not isinstance(day_obj, dict):
            raise ValueError("records 日期项格式不正确")
        if not set(day_obj.keys()).issubset({"meals", "daily"}):
            raise ValueError("records 包含不支持的字段")
        day_out: dict = {}
        meals = day_obj.get("meals")
        if meals is not None:
            if not isinstance(meals, dict):
                raise ValueError("records.meals 格式不正确")
            meals_out: dict = {}
            for meal_key, rec_val in meals.items():
                if not check_path(["records", date_key, "meals", meal_key], rec_val) or not check_value(rec_val):
                    raise ValueError("records 餐次记录格式不正确")
                if rec_val is not None:
                    meals_out[meal_key] = rec_val
            if meals_out:
                day_out["meals"] = meals_out
        daily = day_obj.get("daily")
        if daily is not None:
            if not check_path(["records", date_key, "daily"], daily) or not check_value(daily):
                raise ValueError("records.daily 格式不正确")
            day_out["daily"] = daily
        if day_out:
            normalized["records"][date_key] = day_out

    overrides = obj.get("foodOverrides", {})
    if not isinstance(overrides, dict):
        raise ValueError("foodOverrides 字段格式不正确")
    for fid, status in overrides.items():
        if not check_path(["foodOverrides", fid], status):
            raise ValueError("foodOverrides 项格式不正确")
        if status is not None:
            normalized["foodOverrides"][fid] = status

    custom_foods = obj.get("customFoods", {})
    if not isinstance(custom_foods, dict):
        raise ValueError("customFoods 字段格式不正确")
    for fid, fdef in custom_foods.items():
        if not check_path(["customFoods", fid], fdef) or not check_value(fdef):
            raise ValueError("customFoods 项格式不正确")
        if fdef is not None:
            normalized["customFoods"][fid] = fdef

    return normalized


def _validate_template_meal(meal: object) -> bool:
    if not isinstance(meal, dict) or not set(meal.keys()).issubset({"cereal", "items", "newFood"}):
        return False
    cereal = meal.get("cereal")
    if cereal is not None:
        if not isinstance(cereal, dict) or not set(cereal.keys()).issubset({"food", "g", "water"}):
            return False
        if not isinstance(cereal.get("food"), str) or not FOOD_RE.match(cereal["food"]):
            return False
        for num_k in ("g", "water"):
            v = cereal.get(num_k)
            if isinstance(v, bool) or not isinstance(v, (int, float)) or not (0 <= v <= 500):
                return False
    items = meal.get("items", [])
    if not isinstance(items, list) or len(items) > 12 or not all(isinstance(x, str) and bool(FOOD_RE.match(x)) for x in items):
        return False
    nf = meal.get("newFood")
    if nf is not None and (not isinstance(nf, str) or not FOOD_RE.match(nf)):
        return False
    return True


def load_external_plan(path: str) -> dict:
    """从环境变量/CLI 指定的文件加载外置自定义食材库与食谱模板。"""
    resolved = os.path.realpath(path)
    if not os.path.isfile(resolved):
        raise ValueError("外置模板文件不存在")
    if os.path.getsize(resolved) > MAX_PLAN_FILE:
        raise ValueError("外置模板文件过大")
    with open(resolved, encoding="utf-8") as fh:
        raw = json.load(fh)
    if not isinstance(raw, dict) or not set(raw.keys()).issubset({"foods", "templates"}):
        raise ValueError("外置模板 JSON 仅支持 foods 与 templates 顶层字段")

    out: dict = {"foods": {}, "templates": {}}
    foods = raw.get("foods", {})
    if not isinstance(foods, dict) or len(foods) > 200:
        raise ValueError("外置模板 foods 格式不正确")
    for fid, fdef in foods.items():
        if not isinstance(fid, str) or not FOOD_RE.match(fid) or not _check_food_def(fdef) or not check_value(fdef):
            raise ValueError(f"外置模板食材定义无效: {fid}")
        out["foods"][fid] = fdef

    templates = raw.get("templates", {})
    if not isinstance(templates, dict) or len(templates) > 20:
        raise ValueError("外置模板 templates 格式不正确")
    for tid, tpl in templates.items():
        if not isinstance(tid, str) or not TEMPLATE_ID_RE.match(tid) or not isinstance(tpl, dict):
            raise ValueError(f"外置模板 ID 或结构无效: {tid}")
        if not set(tpl.keys()).issubset({"name", "desc", "days", "blocks", "initialTolerated"}):
            raise ValueError(f"外置模板包含不支持字段: {tid}")
        name = tpl.get("name")
        if not isinstance(name, str) or not name.strip() or len(name) > 60:
            raise ValueError(f"外置模板名称无效: {tid}")
        desc = tpl.get("desc", "")
        if not isinstance(desc, str) or len(desc) > 240:
            raise ValueError(f"外置模板描述无效: {tid}")
        init_tol = tpl.get("initialTolerated", [])
        if not _check_tolerated_foods(init_tol):
            raise ValueError(f"外置模板 initialTolerated 无效: {tid}")
        blocks = tpl.get("blocks", [])
        if not isinstance(blocks, list) or len(blocks) > 100:
            raise ValueError(f"外置模板 blocks 无效: {tid}")
        max_to = 0
        for b in blocks:
            if not isinstance(b, dict) or not set(b.keys()).issubset({"from", "to", "title", "main", "second", "fruit"}):
                raise ValueError(f"外置模板阶段项无效: {tid}")
            bf, bt = b.get("from"), b.get("to")
            if isinstance(bf, bool) or isinstance(bt, bool) or not isinstance(bf, int) or not isinstance(bt, int) or bf < 1 or bt < bf or bt > 365:
                raise ValueError(f"外置模板阶段日期范围无效: {tid}")
            if not isinstance(b.get("title", ""), str) or len(b.get("title", "")) > 80:
                raise ValueError(f"外置模板阶段标题无效: {tid}")
            for mk in ("main", "second", "fruit"):
                if mk in b and b[mk] is not None and not _validate_template_meal(b[mk]):
                    raise ValueError(f"外置模板餐次无效: {tid}.{mk}")
            if bt > max_to:
                max_to = bt
        days = tpl.get("days", max_to)
        if isinstance(days, bool) or not isinstance(days, int) or not (0 <= days <= 365):
            raise ValueError(f"外置模板天数无效: {tid}")
        out["templates"][tid] = {
            "name": name.strip(),
            "desc": desc,
            "days": days,
            "blocks": blocks,
            "initialTolerated": init_tol or [],
        }
    return out


class Handler(BaseHTTPRequestHandler):
    server_version = "zzfeed"
    sys_version = ""
    store: Store
    auth: AuthManager
    external_plan: dict | None = None
    login_limiter: RateLimiter
    api_limiter: RateLimiter

    # ---------- 通用 ----------
    def log_message(self, fmt, *args):  # 不记录请求体、Cookie 或 Token
        sys.stderr.write("%s - %s\n" % (self.address_string(), fmt % args))

    def send_body(self, status: int, body: bytes, ctype: str, extra: dict | None = None):
        self.send_response(status)
        for k, v in SECURITY_HEADERS.items():
            self.send_header(k, v)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def send_json(self, status: int, obj, extra: dict | None = None):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        headers = {"Cache-Control": "no-store"}
        if extra:
            headers.update(extra)
        self.send_body(status, body, "application/json; charset=utf-8", headers)

    def client_ip(self) -> str:
        forwarded = self.headers.get("X-Forwarded-For", "").split(",")[0].strip()
        return forwarded or self.address_string()

    def is_https(self) -> bool:
        proto = self.headers.get("X-Forwarded-Proto", "").split(",")[0].strip().lower()
        return proto == "https"

    def same_origin(self) -> bool:
        """写请求必须同源，且带自定义头（跨站表单无法伪造，可抵御基础 CSRF）。"""
        if self.headers.get("X-Requested-With") not in ALLOWED_REQUEST_WITH:
            return False
        origin = self.headers.get("Origin")
        if origin is None:
            return True
        host = self.headers.get("Host", "")
        return urlsplit(origin).netloc == host

    def session_csrf(self) -> str | None:
        if not self.auth.enabled:
            return None
        raw = self.headers.get("Cookie", "")
        if not raw:
            return None
        jar = SimpleCookie()
        try:
            jar.load(raw)
        except Exception:
            return None
        cname = self.auth.cookie_name(self.is_https())
        morsel = jar.get(cname) or jar.get(self.auth.COOKIE_HTTP) or jar.get(self.auth.COOKIE_HTTPS)
        if not morsel:
            return None
        return self.auth.validate_session(morsel.value)

    def read_json_body(self, max_bytes: int):
        if not self.headers.get("Content-Type", "").startswith("application/json"):
            self.send_json(HTTPStatus.UNSUPPORTED_MEDIA_TYPE, {"error": "仅接受 JSON"})
            return None
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            length = -1
        if length <= 0 or length > max_bytes:
            self.send_json(HTTPStatus.REQUEST_ENTITY_TOO_LARGE, {"error": "请求体大小不正确"})
            return None
        try:
            return json.loads(self.rfile.read(length).decode("utf-8"))
        except (ValueError, UnicodeDecodeError):
            self.send_json(HTTPStatus.BAD_REQUEST, {"error": "JSON 格式错误"})
            return None

    def _require_auth_and_csrf(self) -> bool:
        if not self.auth.enabled:
            return True
        sess_csrf = self.session_csrf()
        if not sess_csrf:
            self.send_json(HTTPStatus.UNAUTHORIZED, {"error": "请先输入家庭访问口令登录"})
            return False
        if self.command == "POST":
            header_csrf = self.headers.get("X-CSRF-Token")
            if not self.auth.verify_session_csrf(sess_csrf, header_csrf):
                self.send_json(HTTPStatus.FORBIDDEN, {"error": "安全令牌无效，请刷新页面后重试"})
                return False
        return True

    # ---------- 方法 ----------
    def do_GET(self):
        path = urlsplit(self.path).path
        if path == "/api/health":
            self.send_json(HTTPStatus.OK, {"ok": True})
            return
        if path.startswith("/api/"):
            if not self.api_limiter.allow(self.client_ip()):
                self.send_json(HTTPStatus.TOO_MANY_REQUESTS, {"error": "请求过于频繁，请稍后再试"})
                return
            if path == "/api/bootstrap":
                if not self.auth.enabled:
                    self.send_json(
                        HTTPStatus.OK,
                        {
                            "mode": "server",
                            "authRequired": False,
                            "authenticated": True,
                            "csrfToken": None,
                            "externalPlan": self.external_plan,
                        },
                    )
                    return
                sess_csrf = self.session_csrf()
                if sess_csrf:
                    self.send_json(
                        HTTPStatus.OK,
                        {
                            "mode": "server",
                            "authRequired": True,
                            "authenticated": True,
                            "csrfToken": sess_csrf,
                            "externalPlan": self.external_plan,
                        },
                    )
                else:
                    self.send_json(
                        HTTPStatus.OK,
                        {
                            "mode": "server",
                            "authRequired": True,
                            "authenticated": False,
                            "csrfToken": self.auth.issue_prelogin_csrf(),
                            "externalPlan": None,
                        },
                    )
                return
            if path == "/api/data":
                if not self._require_auth_and_csrf():
                    return
                body = self.store.snapshot().encode("utf-8")
                self.send_body(
                    HTTPStatus.OK,
                    body,
                    "application/json; charset=utf-8",
                    {"Cache-Control": "no-store"},
                )
                return
            self.send_json(HTTPStatus.NOT_FOUND, {"error": "未找到"})
            return
        self.serve_static(path)

    def do_HEAD(self):
        self.do_GET()

    def do_POST(self):
        path = urlsplit(self.path).path
        if path == "/api/auth/login":
            if not self.login_limiter.allow(self.client_ip()):
                self.send_json(HTTPStatus.TOO_MANY_REQUESTS, {"error": "尝试次数过多，请 5 分钟后再试"})
                return
            if not self.same_origin():
                self.send_json(HTTPStatus.FORBIDDEN, {"error": "请求来源不被允许"})
                return
            if not self.auth.enabled:
                self.send_json(HTTPStatus.OK, {"ok": True, "csrfToken": None})
                return
            if not self.auth.verify_prelogin_csrf(self.headers.get("X-CSRF-Token")):
                self.send_json(HTTPStatus.FORBIDDEN, {"error": "安全令牌已失效，请刷新页面重试"})
                return
            payload = self.read_json_body(4096)
            if payload is None:
                return
            pw = payload.get("password") if isinstance(payload, dict) else None
            if not isinstance(pw, str) or not self.auth.verify_password(pw):
                self.send_json(HTTPStatus.UNAUTHORIZED, {"error": "访问口令不正确"})
                return
            sid, csrf = self.auth.create_session()
            cookie = self.auth.format_set_cookie(sid, self.is_https())
            self.send_json(HTTPStatus.OK, {"ok": True, "csrfToken": csrf}, {"Set-Cookie": cookie})
            return

        if not self.api_limiter.allow(self.client_ip()):
            self.send_json(HTTPStatus.TOO_MANY_REQUESTS, {"error": "请求过于频繁，请稍后再试"})
            return

        if path == "/api/auth/logout":
            if not self.same_origin():
                self.send_json(HTTPStatus.FORBIDDEN, {"error": "请求来源不被允许"})
                return
            if self.auth.enabled:
                if not self._require_auth_and_csrf():
                    return
                self.auth.invalidate_all()
            clear_cookie = self.auth.format_set_cookie("", self.is_https(), clear=True)
            self.send_json(HTTPStatus.OK, {"ok": True}, {"Set-Cookie": clear_cookie})
            return

        if path == "/api/patch":
            if not self.same_origin():
                self.send_json(HTTPStatus.FORBIDDEN, {"error": "请求来源不被允许"})
                return
            if not self._require_auth_and_csrf():
                return
            payload = self.read_json_body(MAX_BODY)
            if payload is None:
                return
            if not isinstance(payload, dict):
                self.send_json(HTTPStatus.BAD_REQUEST, {"error": "请求格式错误"})
                return
            if "patches" in payload:
                raw = payload.get("patches")
                if not isinstance(raw, list) or not (1 <= len(raw) <= MAX_BATCH):
                    self.send_json(HTTPStatus.BAD_REQUEST, {"error": "批量数据不符合要求"})
                    return
                patches: list[tuple[list, object]] = []
                for item in raw:
                    if not isinstance(item, dict):
                        self.send_json(HTTPStatus.BAD_REQUEST, {"error": "批量请求格式错误"})
                        return
                    p, v = item.get("path"), item.get("value")
                    if not check_path(p, v) or not check_value(v):
                        self.send_json(HTTPStatus.BAD_REQUEST, {"error": "数据不符合要求"})
                        return
                    patches.append((p, v))
            else:
                p, v = payload.get("path"), payload.get("value")
                if not check_path(p, v) or not check_value(v):
                    self.send_json(HTTPStatus.BAD_REQUEST, {"error": "数据不符合要求"})
                    return
                patches = [(p, v)]
            try:
                self.store.patch_many(patches)
            except Exception as exc:  # 详细错误只写类型
                sys.stderr.write("写入失败: %s\n" % type(exc).__name__)
                self.send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": "保存失败，请稍后重试"})
                return
            self.send_json(HTTPStatus.OK, {"ok": True})
            return

        if path == "/api/import":
            if not self.same_origin():
                self.send_json(HTTPStatus.FORBIDDEN, {"error": "请求来源不被允许"})
                return
            if not self._require_auth_and_csrf():
                return
            payload = self.read_json_body(MAX_IMPORT_BODY)
            if payload is None:
                return
            try:
                normalized = validate_full_data(payload)
            except ValueError as exc:
                self.send_json(HTTPStatus.BAD_REQUEST, {"error": str(exc)})
                return
            try:
                self.store.replace_all(normalized)
            except Exception as exc:
                sys.stderr.write("导入失败: %s\n" % type(exc).__name__)
                self.send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": "导入失败，请稍后重试"})
                return
            self.send_json(HTTPStatus.OK, {"ok": True})
            return

        self.send_json(HTTPStatus.NOT_FOUND, {"error": "未找到"})

    def _method_not_allowed(self):
        self.send_json(HTTPStatus.METHOD_NOT_ALLOWED, {"error": "不支持的请求方法"})

    do_PUT = do_DELETE = do_PATCH = do_OPTIONS = do_TRACE = _method_not_allowed

    # ---------- 静态文件 ----------
    def serve_static(self, path: str):
        if path in ("", "/"):
            path = "/index.html"
        target = os.path.realpath(os.path.join(STATIC_DIR, path.lstrip("/")))
        ext = os.path.splitext(target)[1].lower()
        if not target.startswith(STATIC_DIR + os.sep) or ext not in ALLOWED_EXT or not os.path.isfile(target):
            self.send_body(HTTPStatus.NOT_FOUND, "未找到".encode("utf-8"), "text/plain; charset=utf-8")
            return
        ctype = EXPLICIT_MIME.get(ext) or mimetypes.guess_type(target)[0] or "application/octet-stream"
        if ctype.startswith("text/") and "charset=" not in ctype:
            ctype += "; charset=utf-8"
        with open(target, "rb") as fh:
            body = fh.read()
        self.send_body(HTTPStatus.OK, body, ctype, {"Cache-Control": "no-cache"})


def create_server(
    host: str,
    port: int,
    data_path: str,
    password: str | None = None,
    cookie_secure: bool = False,
    plan_file: str | None = None,
) -> ThreadingHTTPServer:
    """构建并返回配置好的 HTTP 服务实例（供 CLI 与自动化测试复用）。"""
    external_plan = load_external_plan(plan_file) if plan_file else None
    auth = AuthManager(password=password, force_secure=cookie_secure)
    store = Store(os.path.abspath(data_path))

    class ConfiguredHandler(Handler):
        pass

    ConfiguredHandler.store = store
    ConfiguredHandler.auth = auth
    ConfiguredHandler.external_plan = external_plan
    ConfiguredHandler.login_limiter = RateLimiter(max_requests=10, window_seconds=300)
    ConfiguredHandler.api_limiter = RateLimiter(max_requests=180, window_seconds=60)
    return ThreadingHTTPServer((host, port), ConfiguredHandler)


def main() -> None:
    load_dotenv(os.path.join(ROOT, ".env"))
    parser = argparse.ArgumentParser(description="zzfeed 辅食计划与喂养记录服务器")
    parser.add_argument("--host", default=env_get("ZZFEED_HOST", "ZAIZAI_HOST", "127.0.0.1"))
    parser.add_argument("--port", type=int, default=int(env_get("ZZFEED_PORT", "ZAIZAI_PORT", "8000")))
    parser.add_argument(
        "--data",
        default=env_get("ZZFEED_DATA", "ZAIZAI_DATA", os.path.join(ROOT, "data", "feeding.json")),
    )
    parser.add_argument(
        "--plan-file",
        default=env_get("ZZFEED_PLAN_FILE", "ZAIZAI_PLAN_FILE", None),
    )
    args = parser.parse_args()

    password = env_get("ZZFEED_ACCESS_PASSWORD", "ZAIZAI_ACCESS_PASSWORD", None)
    cookie_secure = env_get("ZZFEED_COOKIE_SECURE", "ZAIZAI_COOKIE_SECURE", "0") in ("1", "true", "yes")

    try:
        server = create_server(
            host=args.host,
            port=args.port,
            data_path=args.data,
            password=password,
            cookie_secure=cookie_secure,
            plan_file=args.plan_file,
        )
    except ValueError as exc:
        sys.stderr.write(f"启动配置错误: {exc}\n")
        sys.exit(1)

    auth_note = "已开启口令保护" if password else "未开启口令（仅限可信局域网使用）"
    ext_note = "已加载外置模板" if args.plan_file else "使用内置模板"
    print(f"zzfeed 已启动：http://{args.host}:{args.port}/ （{auth_note} · {ext_note} · 数据文件：{os.path.abspath(args.data)}）")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n已停止。")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
