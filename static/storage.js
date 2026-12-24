// zzfeed · 双模式存储适配器（自托管服务端 API / 纯浏览器本地模式 / GitHub Pages Demo 模式）。
// 所有网络请求使用相对路径（./api/...），确保托管在子路径（如 /zzfeed/）时同样正常工作。
// 注意：本模块绝不将任何口令、Session ID 或 CSRF Token 写入 localStorage。

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const MEAL_RE = /^(main|second|fruit)$/;
const FOOD_RE = /^[a-z][a-z0-9_]{1,24}$/;
const TEMPLATE_ID_RE = /^[a-z][a-z0-9_-]{1,39}$/;
const FEEDING_MODES = new Set(['formula', 'breast', 'mixed']);
const OVERRIDE_VALUES = new Set(['passed', 'testing', 'untested', 'watch', 'paused']);
const CUSTOM_FOOD_CATEGORIES = new Set(['谷物', '红肉', '禽肉', '鱼虾', '高敏原', '蔬菜', '水果', '脂肪', '其他']);
const SETTINGS_KEYS = new Set([
  'startDate', 'babyName', 'ageMonths', 'weightKg', 'milkNote', 'extraConcerns',
  'mealTimes', 'planTemplate', 'toleratedFoods', 'feedingMode', 'milkSlots', 'milkRange',
]);

const DEMO_STORAGE_KEY = 'zzfeed_demo_v1';
const LOCAL_STORAGE_KEY = 'zzfeed_data_v1';

export function emptyData() {
  return {
    version: 1,
    settings: {},
    plans: {},
    records: {},
    foodOverrides: {},
    customFoods: {},
  };
}

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function optStr(v, maxLen) {
  return v === undefined || v === null || (typeof v === 'string' && v.length <= maxLen);
}

function validateSettings(s) {
  if (!isPlainObject(s)) throw new Error('settings 必须是对象');
  for (const k of Object.keys(s)) {
    if (!SETTINGS_KEYS.has(k)) throw new Error(`settings 包含不支持字段：${k}`);
  }
  if (s.startDate !== undefined && s.startDate !== null && !(typeof s.startDate === 'string' && DATE_RE.test(s.startDate))) {
    throw new Error('settings.startDate 日期格式不正确');
  }
  if (s.babyName !== undefined && !(typeof s.babyName === 'string' && s.babyName.length <= 20)) {
    throw new Error('settings.babyName 格式不正确');
  }
  if (s.planTemplate !== undefined && s.planTemplate !== null && !(typeof s.planTemplate === 'string' && TEMPLATE_ID_RE.test(s.planTemplate))) {
    throw new Error('settings.planTemplate 格式不正确');
  }
  if (s.feedingMode !== undefined && s.feedingMode !== null && !FEEDING_MODES.has(s.feedingMode)) {
    throw new Error('settings.feedingMode 不受支持');
  }
  if (s.toleratedFoods !== undefined && s.toleratedFoods !== null) {
    if (!Array.isArray(s.toleratedFoods) || s.toleratedFoods.length > 120 || !s.toleratedFoods.every((id) => typeof id === 'string' && FOOD_RE.test(id))) {
      throw new Error('settings.toleratedFoods 格式不正确');
    }
  }
  if (s.milkSlots !== undefined && s.milkSlots !== null) {
    if (!Array.isArray(s.milkSlots) || s.milkSlots.length > 12 || !s.milkSlots.every((t) => typeof t === 'string' && TIME_RE.test(t))) {
      throw new Error('settings.milkSlots 格式不正确');
    }
  }
  if (s.milkRange !== undefined && s.milkRange !== null) {
    if (!isPlainObject(s.milkRange) || typeof s.milkRange.low !== 'number' || typeof s.milkRange.high !== 'number'
      || s.milkRange.low < 0 || s.milkRange.high > 3000 || s.milkRange.low > s.milkRange.high) {
      throw new Error('settings.milkRange 范围不正确');
    }
  }
  if (s.mealTimes !== undefined && s.mealTimes !== null) {
    if (!isPlainObject(s.mealTimes)) throw new Error('settings.mealTimes 格式不正确');
    for (const [k, v] of Object.entries(s.mealTimes)) {
      if (!MEAL_RE.test(k) || (v !== null && !(typeof v === 'string' && TIME_RE.test(v)))) {
        throw new Error('settings.mealTimes 时间格式不正确');
      }
    }
  }
  if (!optStr(s.milkNote, 120) || !optStr(s.extraConcerns, 300)) {
    throw new Error('settings 备注长度超限');
  }
}

export function validateAndNormalizeData(raw) {
  if (!isPlainObject(raw)) throw new Error('备份文件内容必须是 JSON 对象');
  const allowedTop = new Set(['version', 'settings', 'plans', 'records', 'foodOverrides', 'customFoods']);
  for (const k of Object.keys(raw)) {
    if (!allowedTop.has(k)) throw new Error(`包含不支持的顶层字段：${k}`);
  }
  if (raw.version !== undefined && raw.version !== 1) {
    throw new Error('不支持的数据版本号');
  }
  const out = emptyData();

  if (raw.settings !== undefined) {
    validateSettings(raw.settings);
    out.settings = { ...raw.settings };
  }

  if (raw.plans !== undefined) {
    if (!isPlainObject(raw.plans)) throw new Error('plans 必须是对象');
    for (const [d, meals] of Object.entries(raw.plans)) {
      if (!DATE_RE.test(d) || !isPlainObject(meals)) throw new Error('plans 日期项格式不正确');
      for (const [mk, val] of Object.entries(meals)) {
        if (!MEAL_RE.test(mk)) throw new Error('plans 餐次键不正确');
        if (val !== null) {
          if (!isPlainObject(val)) throw new Error('plans 餐次内容不正确');
          if (!out.plans[d]) out.plans[d] = {};
          out.plans[d][mk] = val;
        }
      }
    }
  }

  if (raw.records !== undefined) {
    if (!isPlainObject(raw.records)) throw new Error('records 必须是对象');
    for (const [d, day] of Object.entries(raw.records)) {
      if (!DATE_RE.test(d) || !isPlainObject(day)) throw new Error('records 日期项格式不正确');
      for (const k of Object.keys(day)) {
        if (k !== 'meals' && k !== 'daily') throw new Error('records 包含不支持的字段');
      }
      const dayOut = {};
      if (day.meals !== undefined && day.meals !== null) {
        if (!isPlainObject(day.meals)) throw new Error('records.meals 格式不正确');
        const mealsOut = {};
        for (const [mk, rec] of Object.entries(day.meals)) {
          if (!MEAL_RE.test(mk)) throw new Error('records.meals 餐次键不正确');
          if (rec !== null) {
            if (!isPlainObject(rec)) throw new Error('records.meals 记录格式不正确');
            mealsOut[mk] = rec;
          }
        }
        if (Object.keys(mealsOut).length) dayOut.meals = mealsOut;
      }
      if (day.daily !== undefined && day.daily !== null) {
        if (!isPlainObject(day.daily)) throw new Error('records.daily 格式不正确');
        if (day.daily.breastFeeds !== undefined && day.daily.breastFeeds !== null) {
          if (!Array.isArray(day.daily.breastFeeds) || day.daily.breastFeeds.length > 24) {
            throw new Error('records.daily.breastFeeds 格式不正确');
          }
          for (const bf of day.daily.breastFeeds) {
            if (!isPlainObject(bf) || typeof bf.time !== 'string' || !TIME_RE.test(bf.time)) {
              throw new Error('亲喂时间格式不正确');
            }
          }
        }
        dayOut.daily = day.daily;
      }
      if (Object.keys(dayOut).length) out.records[d] = dayOut;
    }
  }

  if (raw.foodOverrides !== undefined) {
    if (!isPlainObject(raw.foodOverrides)) throw new Error('foodOverrides 必须是对象');
    for (const [fid, st] of Object.entries(raw.foodOverrides)) {
      if (!FOOD_RE.test(fid)) throw new Error('foodOverrides 食材 ID 不合法');
      if (st !== null) {
        if (!OVERRIDE_VALUES.has(st)) throw new Error('foodOverrides 状态值不支持');
        out.foodOverrides[fid] = st;
      }
    }
  }

  if (raw.customFoods !== undefined) {
    if (!isPlainObject(raw.customFoods)) throw new Error('customFoods 必须是对象');
    for (const [fid, fdef] of Object.entries(raw.customFoods)) {
      if (!FOOD_RE.test(fid)) throw new Error('customFoods 食材 ID 不合法');
      if (fdef !== null) {
        if (!isPlainObject(fdef) || typeof fdef.name !== 'string' || !fdef.name.trim() || fdef.name.length > 30) {
          throw new Error('customFoods 食材名称不正确');
        }
        if (!CUSTOM_FOOD_CATEGORIES.has(fdef.category)) throw new Error('customFoods 分类不受支持');
        out.customFoods[fid] = fdef;
      }
    }
  }

  return out;
}

export function applyPatchToData(data, path, value) {
  let node = data;
  for (const k of path.slice(0, -1)) {
    if (typeof node[k] !== 'object' || node[k] === null) node[k] = {};
    node = node[k];
  }
  if (value === null) delete node[path[path.length - 1]];
  else node[path[path.length - 1]] = value;

  if (path[0] === 'plans' && path.length === 3 && !Object.keys(data.plans?.[path[1]] || {}).length) {
    delete data.plans[path[1]];
  }
  if (path[0] === 'records' && path.length >= 3) {
    const day = data.records?.[path[1]];
    if (day && typeof day === 'object') {
      if (day.meals && !Object.keys(day.meals).length) delete day.meals;
      if (!Object.keys(day).length) delete data.records[path[1]];
    }
  }
}

export function summarizeData(data) {
  const recDays = Object.keys(data?.records || {}).length;
  const planCount = Object.values(data?.plans || {}).reduce((sum, meals) => sum + Object.keys(meals || {}).length, 0);
  const customFoodCount = Object.keys(data?.customFoods || {}).length;
  const babyName = data?.settings?.babyName || '宝宝';
  return { babyName, recDays, planCount, customFoodCount };
}

class LocalStorageAdapter {
  constructor(mode) {
    this.mode = mode; // 'demo' | 'local'
    this.key = mode === 'demo' ? DEMO_STORAGE_KEY : LOCAL_STORAGE_KEY;
    this.memoryData = null;
  }

  getMode() { return this.mode; }
  isAuthRequired() { return false; }
  isAuthenticated() { return true; }
  getExternalPlan() { return null; }

  _read() {
    try {
      const raw = globalThis.localStorage?.getItem(this.key);
      if (!raw) return emptyData();
      return validateAndNormalizeData(JSON.parse(raw));
    } catch {
      return emptyData();
    }
  }

  _write(data) {
    this.memoryData = data;
    try {
      globalThis.localStorage?.setItem(this.key, JSON.stringify(data));
    } catch {
      throw new Error('浏览器本地存储空间不足或被禁用');
    }
  }

  async loadData() {
    const data = this._read();
    this.memoryData = data;
    return data;
  }

  async patchMany(patches) {
    const current = this.memoryData ? JSON.parse(JSON.stringify(this.memoryData)) : this._read();
    for (const p of patches) applyPatchToData(current, p.path, p.value);
    this._write(current);
  }

  async importData(obj) {
    const normalized = validateAndNormalizeData(obj);
    this._write(normalized);
    return normalized;
  }

  async clearLocalData() {
    this.memoryData = emptyData();
    try {
      globalThis.localStorage?.removeItem(this.key);
    } catch {
      /* ignore */
    }
  }

  async login() { return { ok: true }; }
  async logout() { return { ok: true }; }
}

class ApiAdapter {
  constructor(bootstrap) {
    this.mode = 'server';
    this.authRequired = !!bootstrap.authRequired;
    this.authenticated = !!bootstrap.authenticated;
    this.csrfToken = bootstrap.csrfToken || null;
    this.externalPlan = bootstrap.externalPlan || null;
  }

  getMode() { return this.mode; }
  isAuthRequired() { return this.authRequired; }
  isAuthenticated() { return this.authenticated; }
  getExternalPlan() { return this.externalPlan; }

  _headers(includeJson = true) {
    const h = { 'X-Requested-With': 'zzfeed' };
    if (includeJson) h['Content-Type'] = 'application/json';
    if (this.csrfToken) h['X-CSRF-Token'] = this.csrfToken;
    return h;
  }

  async refreshBootstrap() {
    const res = await fetch('./api/bootstrap', { cache: 'no-store' });
    if (!res.ok) throw new Error('无法连接服务器');
    const info = await res.json();
    this.authRequired = !!info.authRequired;
    this.authenticated = !!info.authenticated;
    this.csrfToken = info.csrfToken || null;
    this.externalPlan = info.externalPlan || null;
    return info;
  }

  async loadData() {
    const res = await fetch('./api/data', { cache: 'no-store' });
    if (res.status === 401) {
      this.authenticated = false;
      const err = new Error('AUTH_REQUIRED');
      err.code = 'AUTH_REQUIRED';
      throw err;
    }
    if (!res.ok) throw new Error('无法读取数据');
    return res.json();
  }

  async patchMany(patches) {
    const body = patches.length === 1
      ? { path: patches[0].path, value: patches[0].value }
      : { patches };
    const res = await fetch('./api/patch', {
      method: 'POST',
      headers: this._headers(true),
      body: JSON.stringify(body),
    });
    if (res.status === 401) {
      this.authenticated = false;
      const err = new Error('登录已过期，请重新输入口令');
      err.code = 'AUTH_REQUIRED';
      throw err;
    }
    if (!res.ok) {
      let msg = '保存失败';
      try { msg = (await res.json()).error || msg; } catch { /* ignore */ }
      throw new Error(msg);
    }
  }

  async importData(obj) {
    const normalized = validateAndNormalizeData(obj);
    const res = await fetch('./api/import', {
      method: 'POST',
      headers: this._headers(true),
      body: JSON.stringify(normalized),
    });
    if (res.status === 401) {
      this.authenticated = false;
      const err = new Error('登录已过期，请重新输入口令');
      err.code = 'AUTH_REQUIRED';
      throw err;
    }
    if (!res.ok) {
      let msg = '导入失败';
      try { msg = (await res.json()).error || msg; } catch { /* ignore */ }
      throw new Error(msg);
    }
    return normalized;
  }

  async login(password) {
    const res = await fetch('./api/auth/login', {
      method: 'POST',
      headers: this._headers(true),
      body: JSON.stringify({ password }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(body.error || '口令验证失败');
    }
    this.authenticated = true;
    this.csrfToken = body.csrfToken || null;
    await this.refreshBootstrap();
    return body;
  }

  async logout() {
    try {
      await fetch('./api/auth/logout', {
        method: 'POST',
        headers: this._headers(true),
        body: JSON.stringify({}),
      });
    } catch {
      /* proceed to clear client state */
    }
    this.authenticated = false;
    this.csrfToken = null;
    this.externalPlan = null;
  }

  async clearLocalData() {
    throw new Error('服务端模式请使用导入功能管理备份');
  }
}

export async function initStorage() {
  const modeMeta = globalThis.document?.querySelector('meta[name="zzfeed-mode"]')?.getAttribute('content');
  if (modeMeta === 'demo') {
    return new LocalStorageAdapter('demo');
  }
  const res = await fetch('./api/bootstrap', { cache: 'no-store' });
  if (res.status === 404 || res.status === 405) {
    return new LocalStorageAdapter('local');
  }
  if (!res.ok) {
    throw new Error('无法连接服务器，请检查服务是否正常运行');
  }
  let info;
  try {
    info = await res.json();
  } catch {
    return new LocalStorageAdapter('local');
  }
  if (info && info.mode === 'server') {
    return new ApiAdapter(info);
  }
  return new LocalStorageAdapter('local');
}
