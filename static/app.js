import {
  MILK_SLOTS, MILK_RANGE, MEALS, FOOD_CATEGORIES, LEGACY_FOOD_NAMES,
  ALLERGENS, DEFAULT_TEMPLATE, DEFAULT_FEEDING_MODE,
  getBuiltinFoods, getTemplates, getTemplate, registerExternalPlan,
  resolveTemplateId, resolveInitialTolerated,
  blocksFor, planDaysFor, mealUnlockDay, blockNewFood, introDayMap,
  doseFor, blockForDay, suggestion, buildDemoData,
  SOURCES, APPLICABILITY, RED_LINES, REACTION_HELP,
} from './plan.js';
import {
  initStorage, validateAndNormalizeData, applyPatchToData, summarizeData,
} from './storage.js';

// ---------------- 常量 ----------------
const MEAL_KEYS = ['main', 'second', 'fruit'];
const FEEDING_MODE_OPTIONS = [
  ['formula', '瓶喂 / 配方奶（按 ml）'],
  ['breast', '母乳亲喂（按次 / 时长）'],
  ['mixed', '混合喂养（亲喂 + 瓶喂）'],
];
const AMOUNTS = [
  ['all', '全部吃完'], ['most', '大部分'], ['half', '一半'], ['little', '几口'], ['none', '拒绝'],
];
const ACCEPT = [['like', '😋 喜欢'], ['ok', '🙂 一般'], ['reluctant', '😣 抗拒']];
const REACTIONS = [
  ['none', '无异常'], ['rash', '皮疹/红斑'], ['vomit', '呕吐'], ['diarrhea', '腹泻'],
  ['constipation', '便秘'], ['fussy', '哭闹不适'], ['other', '其他'],
];
const STATUS_LABEL = {
  passed: '已通过', testing: '观察中', untested: '未尝试', watch: '需关注', paused: '暂停',
};
const MAINTAIN_DOSE = {
  egg: '1/3–1/2 个全蛋', peanut: '1/2–1 茶匙（温水稀释）', fish: '10–15g',
  tofu: '15–20g', sesame: '1/2 茶匙（温水稀释）', noodle: '10g 干面',
};
const MAX_IMPORT_FILE_BYTES = 2 * 1024 * 1024;
const PROJECT_URL = 'https://github.com/ganganray/zzfeed';

let store = null;

const state = {
  data: null,
  date: todayStr(),
  tab: 'today',
  meal: 'main',
  calOpen: false,
  calMonth: todayStr().slice(0, 7),
  planMode: 'sync', // 'sync' 随调整同步 | 'manual' 手动调整
  editingGroupIdx: null,
  rowDraft: null,
  editingPlan: false,
  editCat: '全部',
  editFoods: null, // Map<foodId, amount>（编辑中临时保留勾选，避免筛选切换丢失）
  editNote: '',
  editBatchDays: 1,
  libCat: '全部',
  libQuery: '',
  showAddFood: false,
  promptRange: '7',
  importPreview: null, // { data, summary }
  setupTpl: DEFAULT_TEMPLATE,
  setupTolerated: new Set(),
  setupFeedingMode: DEFAULT_FEEDING_MODE,
  loginError: '',
  drafts: {},
};

// ---------------- 工具 ----------------
function pad(n) { return String(n).padStart(2, '0'); }
function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function nowTime() {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function parseDate(s) { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); }
function diffDays(a, b) { return Math.round((parseDate(a) - parseDate(b)) / 86400000); }
function addDays(s, n) {
  const d = new Date(parseDate(s) + n * 86400000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}
function fmtDate(s) {
  const d = new Date(parseDate(s));
  const w = '日一二三四五六'[d.getUTCDay()];
  return `${d.getUTCMonth() + 1}月${d.getUTCDate()}日 周${w}`;
}
function labelOf(list, key) { return (list.find(([k]) => k === key) || [, key])[1]; }

function allFoods() {
  return { ...getBuiltinFoods(), ...(state.data?.customFoods || {}) };
}
function getFood(id) {
  return allFoods()[id] || null;
}
function foodName(id) {
  return getFood(id)?.name || LEGACY_FOOD_NAMES[id] || id;
}
function isCustomFood(id) {
  return !!(state.data?.customFoods && state.data.customFoods[id]);
}
function activeTemplateId() {
  return resolveTemplateId(settings());
}
function activePlanDays() {
  return planDaysFor(activeTemplateId());
}
function activeBlocks() {
  return blocksFor(activeTemplateId());
}
function activeToleratedSet() {
  return resolveInitialTolerated(settings());
}
function activeFeedingMode() {
  const m = settings().feedingMode;
  return m === 'breast' || m === 'mixed' || m === 'formula' ? m : DEFAULT_FEEDING_MODE;
}
function activeMilkSlots() {
  const slots = settings().milkSlots;
  return Array.isArray(slots) && slots.length ? [...slots].sort() : MILK_SLOTS;
}
function activeMilkRange() {
  const r = settings().milkRange;
  return r && typeof r.low === 'number' && typeof r.high === 'number' ? r : MILK_RANGE;
}
function sugFor(day, mealKey) {
  return suggestion(day, mealKey, activeTemplateId());
}
function blkFor(day) {
  return blockForDay(day, activeTemplateId());
}
function doseForActive(id, day) {
  return doseFor(id, day, state.data?.customFoods || {}, activeTemplateId());
}

/** 安全地构建 DOM：只使用 textContent / setAttribute，不拼接 HTML。 */
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k === 'on') for (const [ev, fn] of Object.entries(v)) node.addEventListener(ev, fn);
    else if (k === 'value') node.value = v;
    else if (k === 'checked') node.checked = !!v;
    else if (k === 'selected') node.selected = !!v;
    else node.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    node.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  }
  return node;
}

function toast(msg, kind = 'ok') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = `toast show ${kind}`;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { t.className = 'toast'; }, 2400);
}

/** 二次点击确认（不使用原生 confirm 弹窗） */
function confirmButton(btn, action) {
  if (btn.dataset.armed === '1') { action(); return; }
  btn.dataset.armed = '1';
  const old = btn.textContent;
  btn.textContent = '再点一次确认';
  setTimeout(() => { if (btn.isConnected) { btn.dataset.armed = ''; btn.textContent = old; } }, 3000);
}

// ---------------- API ----------------
async function loadData() {
  state.data = await store.loadData();
}

function applyLocal(path, value) {
  applyPatchToData(state.data, path, value);
}

async function patchMany(patches) {
  try {
    await store.patchMany(patches);
  } catch (err) {
    if (err?.code === 'AUTH_REQUIRED') {
      state.data = null;
      toast(err.message || '请先登录', 'err');
      render();
      throw err;
    }
    toast(err?.message || '保存失败', 'err');
    throw err;
  }
  for (const p of patches) applyLocal(p.path, p.value);
}

async function patch(path, value) {
  return patchMany([{ path, value }]);
}

async function loadDemoDataset() {
  const demo = buildDemoData(todayStr());
  await store.importData(demo);
  state.data = demo;
  state.date = todayStr();
  state.meal = defaultMealForDate(state.date);
  state.drafts = {};
  state.importPreview = null;
  toast('已加载虚构演示数据（小豆包）');
  render();
}

// ---------------- 数据推导 ----------------
function settings() { return state.data?.settings || {}; }
function dayNum(date) {
  const s = settings().startDate;
  return s ? diffDays(date, s) + 1 : null;
}
function dayRecord(date) { return state.data?.records?.[date] || {}; }
function mealRecord(date, meal) { return dayRecord(date).meals?.[meal] || null; }

function hasReaction(rec) {
  return Array.isArray(rec?.reactions) && rec.reactions.some((r) => r !== 'none');
}

function mealTime(mk) {
  return settings().mealTimes?.[mk] || MEALS[mk].time;
}

function mealLabel(mk) {
  return `${mealTime(mk)} ${MEALS[mk].short}`;
}

function orderedMealKeys() {
  const rank = { main: 0, fruit: 1, second: 2 };
  return [...MEAL_KEYS].sort((a, b) => mealTime(a).localeCompare(mealTime(b)) || rank[a] - rank[b]);
}

function toMinutes(hhmm) {
  const [h, m] = String(hhmm || '00:00').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function defaultMealForDate(date) {
  const nowMin = toMinutes(nowTime());
  const n = dayNum(date) ?? 0;
  const active = orderedMealKeys().filter((k) => k === 'main' || sugFor(n, k) || parentPlan(date, k) || mealRecord(date, k));
  for (let i = active.length - 1; i >= 0; i -= 1) {
    const k = active[i];
    if (k !== 'main' && nowMin >= toMinutes(mealTime(k)) - 60) return k;
  }
  return 'main';
}

function hasAnyMealRecord(date) {
  const meals = dayRecord(date).meals || {};
  return MEAL_KEYS.some((mk) => !!meals[mk]);
}

function weekDatesOf(date) {
  const d = new Date(parseDate(date));
  const dow = (d.getUTCDay() + 6) % 7; // 周一 = 0 .. 周日 = 6
  const mon = addDays(date, -dow);
  return Array.from({ length: 7 }, (_, i) => addDays(mon, i));
}

function createCalendarIcon() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '18');
  svg.setAttribute('height', '18');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  const rect = document.createElementNS(ns, 'rect');
  rect.setAttribute('x', '3'); rect.setAttribute('y', '4');
  rect.setAttribute('width', '18'); rect.setAttribute('height', '18'); rect.setAttribute('rx', '2');
  const l1 = document.createElementNS(ns, 'line');
  l1.setAttribute('x1', '16'); l1.setAttribute('y1', '2'); l1.setAttribute('x2', '16'); l1.setAttribute('y2', '6');
  const l2 = document.createElementNS(ns, 'line');
  l2.setAttribute('x1', '8'); l2.setAttribute('y1', '2'); l2.setAttribute('x2', '8'); l2.setAttribute('y2', '6');
  const l3 = document.createElementNS(ns, 'line');
  l3.setAttribute('x1', '3'); l3.setAttribute('y1', '10'); l3.setAttribute('x2', '21'); l3.setAttribute('y2', '10');
  svg.append(rect, l1, l2, l3);
  return svg;
}

/** 根据实际记录推导每种食材的排敏状态（家长手动标记优先）。 */
function foodStatuses(uptoDate = null) {
  const foods = allFoods();
  const initialTol = activeToleratedSet();
  const res = {};
  for (const id of Object.keys(foods)) {
    res[id] = { ok: new Set(), all: new Set(), watch: false, tolerated: initialTol.has(id) };
  }
  const dates = Object.keys(state.data?.records || {}).sort();
  for (const date of dates) {
    if (uptoDate && date > uptoDate) break;
    const meals = state.data.records[date].meals || {};
    for (const mk of MEAL_KEYS) {
      const rec = meals[mk];
      if (!rec || !Array.isArray(rec.eaten)) continue;
      const reacted = hasReaction(rec);
      for (const id of rec.eaten) {
        if (!res[id]) res[id] = { ok: new Set(), all: new Set(), watch: false, tolerated: false };
        const s = res[id];
        s.all.add(date);
        const passedNow = s.tolerated || s.ok.size >= 3;
        if (reacted && !passedNow) s.watch = true;
        else s.ok.add(date);
      }
    }
  }
  const overrides = state.data?.foodOverrides || {};
  const out = {};
  for (const [id, s] of Object.entries(res)) {
    let status;
    if (s.tolerated) status = 'passed';
    else if (s.watch) status = 'watch';
    else if (s.ok.size >= 3) status = 'passed';
    else if (s.ok.size > 0) status = 'testing';
    else status = 'untested';
    out[id] = {
      status: overrides[id] || status,
      auto: status,
      okDays: s.ok.size,
      dates: s.all,
      overridden: !!overrides[id],
    };
  }
  return out;
}

function parentPlan(date, meal) {
  return state.data?.plans?.[date]?.[meal] || null;
}

function hasParentPlanOnDate(date) {
  return Object.keys(state.data?.plans?.[date] || {}).length > 0;
}

/** 当前生效的计划：家长计划优先，否则沿用系统建议 */
function effectiveItems(date, meal) {
  const pp = parentPlan(date, meal);
  if (pp && Array.isArray(pp.items)) return pp.items;
  const sug = sugFor(dayNum(date) ?? 0, meal);
  return sug ? sug.items.map(({ food, amount }) => ({ food, amount })) : [];
}

/** 找出某天生效计划中尚未通过排敏（untested/testing）的新食材 */
function effectiveDayNewFoods(date) {
  const before = foodStatuses(addDays(date, -1));
  const seen = new Set();
  const out = [];
  for (const mk of MEAL_KEYS) {
    for (const it of effectiveItems(date, mk)) {
      if (seen.has(it.food)) continue;
      const st = before[it.food];
      if (!st || ['untested', 'testing'].includes(st.status)) {
        seen.add(it.food);
        out.push({ food: it.food, mealKey: mk, obsDay: (st?.okDays || 0) + 1 });
      }
    }
  }
  return out;
}

function eatenCountInWeek(food, date) {
  let n = 0;
  for (let i = 0; i < 7; i += 1) {
    const d = addDays(date, -i);
    const meals = dayRecord(d).meals || {};
    if (Object.values(meals).some((m) => Array.isArray(m.eaten) && m.eaten.includes(food))) n += 1;
  }
  return n;
}

// ---------------- 渲染入口 ----------------
function renderDateBar() {
  const strip = document.getElementById('weekStrip');
  const today = todayStr();
  strip.replaceChildren(...weekDatesOf(state.date).map((d) => {
    const hasRec = hasAnyMealRecord(d);
    const isToday = d === today;
    const isSel = d === state.date;
    return el('button', {
      type: 'button',
      class: `day-cell${isToday ? ' is-today' : ''}${isSel ? ' is-selected' : ''}`,
      title: `${fmtDate(d)}${hasRec ? ' · 已记录辅食' : ''}`,
      'aria-label': `${fmtDate(d)}${hasRec ? '，已记录辅食' : ''}`,
      'aria-pressed': isSel ? 'true' : 'false',
      on: { click: () => {
        state.date = d;
        state.calOpen = false;
        state.editingPlan = false;
        state.editFoods = null;
        render();
      } },
    },
    el('span', { class: 'day-num', text: String(Number(d.slice(8, 10))) }),
    el('span', { class: `day-dot${hasRec ? ' on' : ''}`, text: '·', 'aria-hidden': 'true' }));
  }));

  const calBtn = document.getElementById('calToggle');
  if (calBtn) calBtn.setAttribute('aria-expanded', state.calOpen ? 'true' : 'false');
}

function renderCalendarPopover() {
  const overlay = document.getElementById('calOverlay');
  const calBtn = document.getElementById('calToggle');
  if (calBtn) calBtn.setAttribute('aria-expanded', state.calOpen ? 'true' : 'false');
  if (!state.calOpen) {
    overlay.classList.add('hidden');
    overlay.replaceChildren();
    return;
  }
  overlay.classList.remove('hidden');

  const [y, m] = state.calMonth.split('-').map(Number);
  const shiftMonth = (delta) => {
    const d = new Date(Date.UTC(y, m - 1 + delta, 1));
    state.calMonth = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
    renderCalendarPopover();
  };

  const firstDow = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const today = todayStr();

  const cells = [];
  for (let i = 0; i < firstDow; i += 1) cells.push(el('span', { class: 'cal-empty' }));
  for (let day = 1; day <= daysInMonth; day += 1) {
    const d = `${y}-${pad(m)}-${pad(day)}`;
    const hasRec = hasAnyMealRecord(d);
    const isToday = d === today;
    const isSel = d === state.date;
    cells.push(el('button', {
      type: 'button',
      class: `day-cell cal-day${isToday ? ' is-today' : ''}${isSel ? ' is-selected' : ''}`,
      'aria-label': `${fmtDate(d)}${hasRec ? '，已记录辅食' : ''}`,
      on: { click: () => {
        state.date = d;
        state.calOpen = false;
        state.editingPlan = false;
        state.editFoods = null;
        render();
      } },
    },
    el('span', { class: 'day-num', text: String(day) }),
    el('span', { class: `day-dot${hasRec ? ' on' : ''}`, text: '·', 'aria-hidden': 'true' })));
  }

  overlay.replaceChildren(el('div', { class: 'cal-dialog' },
    el('div', { class: 'cal-head' },
      el('button', { type: 'button', class: 'icon-btn small', 'aria-label': '上个月', text: '‹', on: { click: () => shiftMonth(-1) } }),
      el('strong', { class: 'cal-title', text: `${y}年 ${m}月` }),
      el('button', { type: 'button', class: 'icon-btn small', 'aria-label': '下个月', text: '›', on: { click: () => shiftMonth(1) } }),
      el('button', {
        type: 'button', class: 'chip small', text: '本月',
        on: { click: () => { state.calMonth = todayStr().slice(0, 7); renderCalendarPopover(); } },
      }),
      el('button', {
        type: 'button', class: 'icon-btn small', 'aria-label': '关闭月历', text: '×',
        on: { click: () => { state.calOpen = false; renderCalendarPopover(); } },
      })),
    el('div', { class: 'cal-weekdays' }, ['一', '二', '三', '四', '五', '六', '日'].map((w) => el('span', { text: w }))),
    el('div', { class: 'cal-grid' }, cells)));
}

function renderModeBanner() {
  const banner = document.getElementById('modeBanner');
  if (!banner || !store) return;
  const mode = store.getMode();
  if (mode === 'server') {
    banner.className = 'mode-banner hidden';
    banner.replaceChildren();
    return;
  }
  if (mode === 'demo') {
    banner.className = 'mode-banner demo';
    const hasRecords = state.data && Object.keys(state.data.records || {}).length > 0;
    banner.replaceChildren(
      el('span', { text: '在线 Demo（纯浏览器本地存储）· 数据仅保存在当前浏览器，与私有部署独立' }),
      el('span', { class: 'mode-banner-actions' },
        state.data ? el('button', {
          type: 'button', class: 'btn ghost small',
          text: hasRecords ? '重置演示数据' : '加载演示数据',
          on: { click: async () => { await loadDemoDataset(); } },
        }) : null,
        el('a', { href: PROJECT_URL, target: '_blank', rel: 'noopener noreferrer', class: 'small', text: '了解自托管部署' })));
    return;
  }
  banner.className = 'mode-banner';
  banner.replaceChildren(
    el('span', { text: '浏览器本地模式 · 数据仅保存在本机浏览器，建议定期在「设置」中导出 JSON 备份' }));
}

function renderLogin() {
  const pwInput = el('input', {
    type: 'password', autocomplete: 'current-password', placeholder: '请输入家庭访问口令',
    required: true,
  });
  const submitBtn = el('button', { type: 'submit', class: 'btn primary', text: '登录' });
  const form = el('form', {
    on: { submit: async (e) => {
      e.preventDefault();
      state.loginError = '';
      submitBtn.disabled = true;
      try {
        await store.login(pwInput.value);
        pwInput.value = '';
        registerExternalPlan(store.getExternalPlan());
        await loadData();
        state.meal = defaultMealForDate(state.date);
        render();
      } catch (err) {
        state.loginError = err?.message || '口令验证失败';
        render();
      } finally {
        submitBtn.disabled = false;
      }
    } },
  },
  el('label', { class: 'field' }, el('span', { text: '家庭访问口令' }), pwInput),
  state.loginError ? el('div', { class: 'alert danger', text: state.loginError }) : null,
  el('div', { class: 'row-btns' }, submitBtn));

  return card('zzfeed · 请输入访问口令', { class: 'login-card' },
    el('p', { class: 'muted small', text: '当前服务已开启口令保护。登录后即可查看与记录宝宝辅食。' }),
    form);
}

function render() {
  const app = document.getElementById('app');
  const datebar = document.getElementById('datebar');
  const navTabs = document.getElementById('navTabs');
  renderModeBanner();

  if (store?.getMode() === 'server' && store.isAuthRequired() && !store.isAuthenticated()) {
    document.getElementById('title').textContent = 'zzfeed';
    document.title = 'zzfeed · 登录';
    document.getElementById('subtitle').textContent = '家庭辅食计划与喂养记录';
    datebar?.classList.add('hidden');
    navTabs?.classList.add('hidden');
    app.replaceChildren(renderLogin());
    return;
  }

  datebar?.classList.remove('hidden');
  navTabs?.classList.remove('hidden');

  const name = settings().babyName || '宝宝';
  const appTitle = `${name}辅食`;
  document.getElementById('title').textContent = appTitle;
  document.title = appTitle;

  const n = dayNum(state.date);
  const totalDays = activePlanDays();
  document.getElementById('subtitle').textContent = n === null
    ? '家庭辅食计划与记录'
    : totalDays === 0
      ? `${fmtDate(state.date)} · ${n >= 1 ? `自定义第 ${n} 天` : '计划未开始'}`
      : `${fmtDate(state.date)} · ${n >= 1 && n <= totalDays ? `第 ${n} 天 / ${totalDays}` : n < 1 ? '计划未开始' : `计划后第 ${n - totalDays} 天`}`;

  renderDateBar();
  renderCalendarPopover();

  for (const t of document.querySelectorAll('.tab')) {
    t.classList.toggle('active', t.dataset.tab === state.tab);
    t.setAttribute('aria-selected', t.dataset.tab === state.tab ? 'true' : 'false');
  }
  const views = {
    today: renderToday,
    history: renderHistory,
    progress: renderProgress,
    library: renderLibrary,
    settings: renderSettings,
  };
  app.replaceChildren(...[views[state.tab]()].flat());
}

function card(title, opts = {}, ...children) {
  return el('section', { class: `card ${opts.class || ''}` },
    title ? el('div', { class: 'card-head' },
      el('h2', { text: title }),
      opts.badgeNode || (opts.badge ? el('span', { class: `badge ${opts.badgeClass || ''}`, text: opts.badge }) : null),
      opts.action || null) : null,
    ...children);
}

function chip(label, pressed, onClick, extra = '') {
  return el('button', {
    type: 'button', class: `chip ${pressed ? 'on' : ''} ${extra}`, 'aria-pressed': pressed ? 'true' : 'false',
    text: label, on: { click: onClick },
  });
}

// ---------------- 今日 ----------------
function renderToday() {
  if (!settings().startDate) return [renderSetup()];
  const n = dayNum(state.date);
  const out = [renderDayHeader(n)];
  if (n < 1) {
    out.push(card('准备工作', {}, el('ul', { class: 'list' },
      el('li', { text: '准备：高铁大米粉、胡萝卜、牛里脊、辅食冰格、婴儿软勺。' }),
      el('li', { text: '第 1 天起可把肉泥和根茎菜泥分装冷冻，按阶段备餐。' }),
    )));
    out.push(renderRedLines());
    return out;
  }

  out.push(el('div', { class: 'segmented', role: 'tablist' },
    ...orderedMealKeys().map((k) => {
      const m = MEALS[k];
      const active = !!sugFor(n, k) || !!parentPlan(state.date, k) || !!mealRecord(state.date, k);
      const rec = mealRecord(state.date, k);
      const unlockDay = mealUnlockDay(k, activeTemplateId());
      const statusText = rec
        ? (hasReaction(rec) ? '⚠ 有反应' : '✓ 已记录')
        : active ? '未记录' : (unlockDay ? `第 ${unlockDay} 天起` : '手动编排');
      return el('button', {
        type: 'button',
        class: `seg ${state.meal === k ? 'on' : ''} ${!active ? 'locked' : ''}`,
        on: { click: () => { state.meal = k; state.editingPlan = false; state.editFoods = null; render(); } },
      },
      el('strong', { text: m.short }),
      el('small', { text: `${mealTime(k)} · ${statusText}` }));
    })));

  out.push(...renderAlerts());
  out.push(renderMealPlanCard(n));
  out.push(renderRecordForm());
  out.push(renderDaily());
  const maint = renderMaintenance(n);
  if (maint) out.push(maint);
  const prep = renderPrep(n);
  if (prep) out.push(prep);
  out.push(renderTomorrow(n));
  out.push(renderRedLines());
  return out;
}

function renderSetup() {
  const isLocalLike = store && (store.getMode() === 'demo' || store.getMode() === 'local');
  const templates = getTemplates();
  const tpl = getTemplate(state.setupTpl);
  const nameInput = el('input', { type: 'text', maxlength: '20', value: '宝宝', placeholder: '宝宝昵称（建议用小名）' });
  const dateInput = el('input', { type: 'date', value: state.date });
  const quickFoods = ['rice', 'oat', 'carrot', 'pumpkin', 'beef', 'broccoli', 'apple', 'pear', 'avocado'];
  const allBuiltin = getBuiltinFoods();

  return card('开始使用 zzfeed', { class: 'hero' },
    isLocalLike ? el('div', { class: 'demo-cta' },
      el('strong', { text: '想先逛逛？一键加载虚构演示数据' }),
      el('p', { class: 'muted small', text: '包含虚构宝宝“小豆包”的 12 天示例记录、家长调整与自定义食材，所有数据仅保存在你的浏览器本地。' }),
      el('button', {
        type: 'button', class: 'btn primary', text: '加载虚构演示数据',
        on: { click: async () => { await loadDemoDataset(); } },
      })) : null,
    el('p', { text: '或直接开始你家的辅食计划：选择宝宝昵称、计划第 1 天、起始模板与喂养方式。所有系统建议随时可在「今日」或「计划」页手动调整。' }),
    el('div', { class: 'grid-2' },
      el('label', { class: 'field' }, el('span', { text: '宝宝昵称（建议用小名）' }), nameInput),
      el('label', { class: 'field' }, el('span', { text: '计划第 1 天' }), dateInput)),
    el('div', { class: 'field-label', text: '选择起始模板' }),
    el('div', { class: 'tpl-grid' }, Object.values(templates).map((t) => el('button', {
      type: 'button',
      class: `tpl-card ${state.setupTpl === t.id ? 'on' : ''}`,
      on: { click: () => {
        state.setupTpl = t.id;
        state.setupTolerated = new Set(t.initialTolerated || []);
        render();
      } },
    },
    el('strong', { text: `${t.name}${t.id === DEFAULT_TEMPLATE ? '（推荐）' : ''}${t.isExternal ? '（外置）' : ''}` }),
    el('span', { text: t.desc || '' })))),
    el('div', { class: 'field-label', text: '主要喂养方式' }),
    el('div', { class: 'chips' }, FEEDING_MODE_OPTIONS.map(([k, l]) => chip(l, state.setupFeedingMode === k, () => { state.setupFeedingMode = k; render(); }, 'small'))),
    tpl.id !== 'blank' ? el('div', {},
      el('div', { class: 'field-label', text: '开始前已吃过且无反应的食材（可多选，没有可不选）' }),
      el('div', { class: 'chips' }, quickFoods.filter((id) => allBuiltin[id]).map((id) => (
        chip(allBuiltin[id].name, state.setupTolerated.has(id), () => {
          if (state.setupTolerated.has(id)) state.setupTolerated.delete(id);
          else state.setupTolerated.add(id);
          render();
        }, 'small')
      )))) : null,
    el('p', { class: 'muted small', text: APPLICABILITY }),
    el('div', { class: 'row-btns' },
      el('button', {
        type: 'button', class: 'btn primary', text: '开始计划',
        on: { click: async () => {
          if (!dateInput.value) { toast('请选择日期', 'err'); return; }
          await patch(['settings'], {
            ...settings(),
            babyName: nameInput.value.trim().slice(0, 20) || '宝宝',
            startDate: dateInput.value,
            planTemplate: state.setupTpl,
            toleratedFoods: [...state.setupTolerated],
            feedingMode: state.setupFeedingMode,
          });
          toast('已设置'); render();
        } },
      })));
}

function renderDayHeader(n) {
  const totalDays = activePlanDays();
  const initialTol = [...activeToleratedSet()];
  if (n < 1) {
    const tolText = initialTol.length ? `（已标注耐受：${initialTol.map(foodName).join('、')}）` : '（尚未标注预先耐受食材）';
    return card(`计划将于 ${fmtDate(settings().startDate)} 开始`, { class: 'hero' },
      el('p', { text: `还有 ${1 - n} 天。今天按原有习惯喂养即可${tolText}。` }));
  }
  const block = blkFor(n);
  const anyCustom = hasParentPlanOnDate(state.date);
  const dayNew = effectiveDayNewFoods(state.date);
  const allDayItems = MEAL_KEYS.flatMap((mk) => effectiveItems(state.date, mk));

  if (totalDays === 0 || !block) {
    const mainNames = effectiveItems(state.date, 'main').map((i) => foodName(i.food)).slice(0, 3);
    const title = mainNames.length ? `第 ${n} 天 · ${mainNames.join(' + ')}` : `第 ${n} 天 · 自定义空白计划`;
    return card(title, { class: 'hero' },
      el('p', { class: 'hero-line' },
        el('span', { class: 'badge parent', text: '自定义模式' }),
        ...dayNew.map((d) => el('span', { class: 'badge new', text: `新食材：${foodName(d.food)}（第 ${d.obsDay}/3 天）` }))),
      el('p', { class: 'muted small', text: '当前使用空白自定义模板，点击下方「调整」或在「计划」页自由编排每日餐次。' }));
  }

  if (n > totalDays) {
    const bar = el('div', { class: 'bar' });
    bar.style.width = '100%';
    return card(`🎉 ${totalDays} 天计划已完成`, { class: 'hero' },
      el('div', { class: 'progress', 'aria-label': '计划已完成' }, bar),
      anyCustom && dayNew.length
        ? el('p', { class: 'hero-line' },
          el('span', { class: 'badge parent', text: '家长计划' }),
          ...dayNew.map((d) => el('span', { class: 'badge new', text: `新食材：${foodName(d.food)}（第 ${d.obsDay}/3 天）` })))
        : null,
      el('p', { text: '可在当顿计划中自由批量轮换食材库中的猪里脊、鸡肉、小油菜等。新食材仍按每 3 天 1 种的规则。' }));
  }

  const bar = el('div', { class: 'bar' });
  bar.style.width = `${Math.round((n / totalDays) * 100)}%`;

  if (anyCustom) {
    const mainPlan = parentPlan(state.date, 'main');
    const manualStage = mainPlan?.stageStatus || '';
    const focusFood = mainPlan?.focusFood || '';
    const mainNames = effectiveItems(state.date, 'main').map((i) => foodName(i.food)).slice(0, 3);
    let title;
    const badges = [el('span', { class: 'badge parent', text: '家长计划' })];

    if (!allDayItems.length) {
      title = `第 ${n} 天 · 暂停辅食（家长调整）`;
    } else if (manualStage === 'rotation') {
      title = `第 ${n} 天 · ${mainNames.length ? mainNames.join(' + ') : '已耐受轮换'}（巩固轮换）`;
      badges.push(el('span', { class: 'badge done', text: '巩固轮换' }));
    } else if (manualStage && ['untested', 'testing', 'passed'].includes(manualStage)) {
      const targetId = focusFood || dayNew[0]?.food || allDayItems[0]?.food;
      const tf = targetId ? getFood(targetId) : null;
      const prefix = tf?.allergen ? `${tf.allergen.split(' · ')[0]}：` : tf?.category === '水果' ? '水果：' : '引入';
      title = manualStage === 'passed'
        ? `第 ${n} 天 · ${foodName(targetId)}已通过（巩固轮换）`
        : `第 ${n} 天 · ${prefix}${foodName(targetId)}`;
      badges.push(el('span', {
        class: `badge ${manualStage === 'passed' ? 'done' : 'new'}`,
        text: `${foodName(targetId)} · ${STATUS_LABEL[manualStage]}`,
      }));
      if (tf?.allergen) badges.push(el('span', { class: 'badge allergen', text: tf.allergen }));
    } else if (dayNew.length) {
      const primary = dayNew[0];
      const f = getFood(primary.food);
      const prefix = f?.allergen ? `${f.allergen.split(' · ')[0]}：` : primary.mealKey === 'fruit' ? '新水果：' : '引入';
      title = `第 ${n} 天 · ${prefix}${foodName(primary.food)}${dayNew.length > 1 ? ` 等 ${dayNew.length} 种` : ''}`;
      for (const nfObj of dayNew) {
        const nfFood = getFood(nfObj.food);
        badges.push(el('span', { class: 'badge new', text: `${nfObj.mealKey === 'fruit' ? '新水果' : '新食材'}：${foodName(nfObj.food)}` }));
        if (nfFood?.allergen) badges.push(el('span', { class: 'badge allergen', text: nfFood.allergen }));
        badges.push(el('span', { class: 'badge', text: `观察期第 ${nfObj.obsDay}/3 天` }));
      }
    } else {
      title = `第 ${n} 天 · ${mainNames.length ? mainNames.join(' + ') : '已耐受轮换'}（巩固轮换）`;
      badges.push(el('span', { class: 'badge done', text: '今日全为已通过食材' }));
    }
    return card(title, { class: 'hero' },
      el('div', { class: 'progress', 'aria-label': `进度 ${n}/${totalDays}` }, bar),
      el('p', { class: 'hero-line' }, badges),
      el('p', { class: 'muted small', text: `原系统建议：${block.title}` }));
  }

  const dib = n - block.from + 1;
  const len = block.to - block.from + 1;
  const nfObj = blockNewFood(block);
  const nf = nfObj?.food;
  const f = nf ? getFood(nf) : null;
  const before = foodStatuses(addDays(state.date, -1));
  const nfPassedEarlier = nf && before[nf]?.status === 'passed';
  const title = nfPassedEarlier ? `第 ${n} 天 · ${foodName(nf)}已通过（巩固轮换）` : `第 ${n} 天 · ${block.title}`;

  return card(title, { class: 'hero' },
    el('div', { class: 'progress', 'aria-label': `进度 ${n}/${totalDays}` }, bar),
    el('p', { class: 'hero-line' },
      nf ? el('span', { class: `badge ${nfPassedEarlier ? 'done' : 'new'}`, text: `${nfObj.mealKey === 'fruit' ? '新水果' : '新食材'}：${foodName(nf)}${nfPassedEarlier ? '（已通过）' : ''}` }) : null,
      f?.allergen ? el('span', { class: 'badge allergen', text: f.allergen }) : null,
      el('span', { class: 'badge', text: `本阶段第 ${dib}/${len} 天` })),
    nfPassedEarlier ? el('p', { class: 'muted small', text: `原系统阶段：${block.title}` }) : null);
}

function renderAlerts() {
  const out = [];
  const statuses = foodStatuses(addDays(state.date, -1));
  const items = effectiveItems(state.date, state.meal);
  const watch = items.filter((i) => ['watch', 'paused'].includes(statuses[i.food]?.status));
  if (watch.length) {
    out.push(el('div', { class: 'alert warn' },
      el('strong', { text: `⚠ ${watch.map((i) => foodName(i.food)).join('、')} 之前记录过反应或已暂停。` }),
      el('p', { text: '建议先不喂这些食材，并暂缓引入新食材；可在“家长计划”中调整本顿，或咨询儿科医生后在“计划”页手动标记。' })));
  }
  if (state.meal === 'second') {
    const notPassed = items.filter((i) => !['passed', 'watch', 'paused'].includes(statuses[i.food]?.status));
    if (notPassed.length) {
      out.push(el('div', { class: 'alert info' },
        el('strong', { text: `ℹ ${notPassed.map((i) => foodName(i.food)).join('、')} 尚未记满 3 天无反应。` }),
        el('p', { text: '第二餐原则上只用已排敏通过的食材。如已实际吃过但未在本页记录，可在“计划”页手动标记为已通过。' })));
    }
  }
  const yMain = mealRecord(addDays(state.date, -1), 'main');
  const yFruit = mealRecord(addDays(state.date, -1), 'fruit');
  if ((yMain && hasReaction(yMain)) || (yFruit && hasReaction(yFruit))) {
    out.push(el('div', { class: 'alert danger' },
      el('strong', { text: '昨天辅食记录了异常反应' }),
      el('p', { text: REACTION_HELP.mild }),
      el('p', { text: REACTION_HELP.severe })));
  }
  return out;
}

function itemRow(item, opts = {}) {
  const f = getFood(item.food);
  const name = foodName(item.food);
  return el('li', { class: 'food-row' },
    el('div', { class: 'food-main' },
      el('span', { class: 'food-name', text: name }),
      item.isNew ? el('span', { class: 'badge new', text: '新' }) : null,
      f?.allergen ? el('span', { class: 'badge allergen', text: f.allergen.split(' · ')[0] }) : null,
      opts.extra ? el('span', { class: 'badge parent', text: '家长添加' }) : null),
    el('div', { class: 'food-amount', text: item.amount || '' }),
    opts.showQuick && f?.quick ? el('div', { class: 'food-quick muted small', text: f.quick }) : null);
}

function isCerealPrepItem(item) {
  const f = getFood(item.food);
  return ['rice', 'oat', 'barley', 'multigrain'].includes(item.food) || (f?.category === '谷物' && /粉|水/.test(item.amount || ''));
}

function buildMealSteps(items, mealKey, statusesBefore) {
  const steps = [];
  const newList = [];
  for (const it of items) {
    const f = getFood(it.food);
    const st = statusesBefore[it.food]?.status;
    if (!st || ['untested', 'testing'].includes(st)) newList.push(it.food);
    if (isCerealPrepItem(it)) {
      const amt = it.amount || f?.defaultDose || '按 1:5 温水冲调';
      steps.push(`冲调谷物：${foodName(it.food)}（${amt}），用 40–50℃ 温开水调成酸奶般浓稠、勺子倾斜缓慢滑落（水量可微调 ±5ml）。`);
    } else {
      steps.push(`${foodName(it.food)}${it.amount ? ` ${it.amount}` : ''}：${f?.quick || f?.prep || '彻底做熟压细泥'}。`);
    }
  }
  if (newList.length) {
    steps.push(`先喂几勺已耐受的食物，再喂新食材 ${newList.map(foodName).join('、')}；喂完后注意观察 2 小时内及当天有无皮疹、呕吐、腹泻。`);
  }
  if (mealKey === 'main') {
    const fm = activeFeedingMode();
    const milkHint = fm === 'breast'
      ? '主餐吃完辅食后，按平时节奏照常母乳亲喂，宝宝少吃一些顺其自然，不强迫。'
      : '主餐吃完辅食后，按平时节奏照常提供奶（母乳或配方奶），宝宝少喝一些顺其自然，不强迫清瓶。';
    steps.push(milkHint);
  }
  if (mealKey === 'fruit') steps.push('水果餐作为独立小加餐，不加糖盐，1 岁以内不喂果汁。');
  return steps;
}

function renderMealPlanCard(n) {
  const pp = parentPlan(state.date, state.meal);
  const sug = sugFor(n, state.meal);
  if (state.editingPlan) return renderPlanEditor(n, pp, sug);

  const items = effectiveItems(state.date, state.meal);
  const isAdjusted = !!pp;
  const statusesBefore = foodStatuses(addDays(state.date, -1));
  const sugFoods = new Set((sug?.items || []).map((i) => i.food));

  const adjustBtn = el('button', {
    type: 'button', class: 'btn ghost small', text: '调整',
    on: { click: () => {
      state.editingPlan = true;
      state.editCat = '全部';
      state.editBatchDays = 1;
      state.editNote = pp?.note || '';
      const base = pp?.items || effectiveItems(state.date, state.meal);
      state.editFoods = new Map(base.map((i) => [i.food, i.amount || '']));
      render();
    } },
  });

  const body = [];
  if (!items.length) {
    const unlock = mealUnlockDay(state.meal, activeTemplateId());
    const emptyMsg = isAdjusted
      ? '本顿家长计划为空（暂停辅食）。'
      : unlock
        ? (state.meal === 'second'
          ? `系统建议第 ${unlock} 天起开启 ${mealTime('second')} 第二餐。如希望提前安排，可点右上角「调整」自选食材。`
          : `系统建议第 ${unlock} 天起开启 ${mealTime('fruit')} 水果餐（错开上午高敏原窗口）。如希望提前安排，可点右上角「调整」。`)
        : '当前本顿暂无安排，可点右上角「调整」从食材库自由编排。';
    body.push(el('p', { class: 'muted', text: emptyMsg }));
  } else {
    const displayItems = items.map((it) => {
      const isNew = !['passed', 'paused'].includes(statusesBefore[it.food]?.status);
      return { ...it, isNew };
    });
    const steps = buildMealSteps(displayItems, state.meal, statusesBefore);
    body.push(el('ul', { class: 'food-list' }, displayItems.map((i) => itemRow(i, { extra: isAdjusted && !sugFoods.has(i.food) }))));
    body.push(el('h3', { text: '操作步骤' }));
    body.push(el('ol', { class: 'steps' }, steps.map((s) => el('li', { text: s }))));
    body.push(el('details', { class: 'more' },
      el('summary', { text: '查看详细做法与要点' }),
      el('ul', { class: 'list' }, displayItems.map((i) => {
        const f = getFood(i.food);
        return el('li', {},
          el('strong', { text: foodName(i.food) }),
          f?.raw ? el('span', { class: 'muted', text: ` · 单日生重 ${f.raw}` }) : null,
          f?.prep ? el('div', { text: `做法：${f.prep}` }) : null,
          f?.storage ? el('div', { text: `保存与复热：${f.storage}` }) : null,
          f?.pairing ? el('div', { text: `搭配建议：${f.pairing}` }) : null,
          f?.tip ? el('div', { class: 'muted', text: `要点：${f.tip}` }) : null);
      }))));
  }

  if (pp?.note) body.push(el('p', { class: 'note', text: `备注：${pp.note}` }));
  if (isAdjusted) {
    body.push(el('div', { class: 'plan-footer' },
      el('button', {
        type: 'button', class: 'btn link small', text: '恢复为系统建议',
        on: { click: async () => {
          await patch(['plans', state.date, state.meal], null);
          delete state.drafts[`${state.date}|${state.meal}`];
          toast('已恢复系统建议'); render();
        } },
      }),
      el('details', { class: 'more orig-sys' },
        el('summary', { text: '查看原系统建议' }),
        sug
          ? el('ul', { class: 'list small muted' }, sug.items.map((i) => el('li', { text: `${foodName(i.food)} · ${i.amount}` })))
          : el('p', { class: 'muted small', text: '原系统建议本顿暂无安排。' }))));
  }

  return card(mealLabel(state.meal), {
    badge: isAdjusted ? '家长计划 · 已调整' : (sug ? '系统建议' : '未安排'),
    badgeClass: isAdjusted ? 'parent' : 'sys',
    action: adjustBtn,
  }, ...body);
}

/** 检查编辑中的选中食材是否在当天或前后 2 天内与其它未通过食材重叠 */
function findPlanConflicts(selectedIds, startDate, spanDays, statuses) {
  const newOnes = selectedIds.filter((id) => !['passed', 'paused'].includes(statuses[id]?.status));
  if (!newOnes.length) return [];
  const warnings = [];
  if (newOnes.length > 1) {
    warnings.push(`本顿同时包含 ${newOnes.length} 种尚未通过排敏的食材（${newOnes.map(foodName).join('、')}），一旦出现反应较难区分来源。`);
  }
  const nearby = new Set();
  for (let offset = -2; offset < spanDays + 2; offset += 1) {
    const d = addDays(startDate, offset);
    for (const mk of MEAL_KEYS) {
      if (offset >= 0 && offset < spanDays && mk === state.meal) continue;
      for (const it of effectiveItems(d, mk)) {
        if (!newOnes.includes(it.food) && !['passed', 'paused'].includes(statuses[it.food]?.status)) {
          nearby.add(`${fmtDate(d).split(' ')[0]} ${foodName(it.food)}`);
        }
      }
    }
  }
  if (nearby.size) {
    warnings.push(`前后 2 天内计划还包含其他未通过食材（${[...nearby].slice(0, 4).join('、')}），注意观察期尽量错开 3 天。`);
  }
  const watchOnes = selectedIds.filter((id) => ['watch', 'paused'].includes(statuses[id]?.status));
  if (watchOnes.length) {
    warnings.push(`包含“需关注/暂停”食材：${watchOnes.map(foodName).join('、')}，请确认后再喂。`);
  }
  return warnings;
}

function renderPlanEditor(n, pp, sug) {
  const statuses = foodStatuses();
  const foods = allFoods();
  const customFoods = state.data?.customFoods || {};
  const selected = state.editFoods || new Map();
  const sugMap = new Map((sug?.items || []).map((i) => [i.food, i.amount]));

  const cats = ['全部', ...FOOD_CATEGORIES, ...(Object.keys(customFoods).length ? ['自定义'] : [])];

  // 排序：已勾选置顶 -> 系统建议置顶 -> 其余按信息库顺序
  const allIds = Object.keys(foods).sort((a, b) => {
    const sa = selected.has(a) ? 0 : sugMap.has(a) ? 1 : 2;
    const sb = selected.has(b) ? 0 : sugMap.has(b) ? 1 : 2;
    return sa - sb;
  });

  const visibleIds = allIds.filter((id) => {
    if (selected.has(id)) return true;
    if (state.editCat === '全部') return true;
    if (state.editCat === '自定义') return isCustomFood(id);
    return foods[id].category === state.editCat;
  });

  const rows = visibleIds.map((id) => {
    const f = foods[id];
    const st = statuses[id]?.status || 'untested';
    const isChecked = selected.has(id);
    const defaultAmt = selected.get(id) ?? sugMap.get(id) ?? doseForActive(id, n);
    const cb = el('input', {
      type: 'checkbox', checked: isChecked,
      on: { change: (e) => {
        if (e.target.checked) selected.set(id, amt.value.trim() || defaultAmt);
        else selected.delete(id);
        render();
      } },
    });
    const amt = el('input', {
      type: 'text', maxlength: '60', value: defaultAmt, 'aria-label': `${f.name} 份量`,
      on: { input: (e) => { if (selected.has(id)) selected.set(id, e.target.value); } },
    });
    return el('div', { class: 'edit-row' },
      cb,
      el('div', { class: 'edit-title' },
        el('span', { class: 'food-name', text: f.name }),
        el('span', { class: `badge ${st === 'passed' ? 'done' : st === 'watch' ? 'watch' : ''}`, text: STATUS_LABEL[st] }),
        f.allergen ? el('span', { class: 'badge allergen', text: f.allergen.split(' · ')[0] }) : null),
      amt);
  });

  const conflicts = findPlanConflicts([...selected.keys()], state.date, state.editBatchDays, statuses);
  const note = el('textarea', {
    rows: '2', maxlength: '300', placeholder: '例如：换猪里脊连续吃 6 天 / 宝宝腹泻暂停菠菜',
    value: state.editNote,
    on: { input: (e) => { state.editNote = e.target.value; } },
  });

  return card('调整家长计划（可从食材库自选）', { badge: '编辑中', badgeClass: 'parent' },
    el('p', { class: 'muted small', text: '调整只影响家长计划，不会改动已填写的实际记录。已勾选食材始终置顶，可按分类筛选下方食材库。' }),
    el('div', { class: 'cat-filter' }, cats.map((c) => chip(c, state.editCat === c, () => { state.editCat = c; render(); }, 'small'))),
    el('div', { class: 'edit-list' }, rows),
    el('div', { class: 'batch-bar' },
      el('span', { class: 'small', text: '应用范围（不覆盖已有实际记录）：' }),
      el('div', { class: 'chips' },
        [1, 3, 6].map((d) => chip(d === 1 ? '仅今天' : `今天起连续 ${d} 天`, state.editBatchDays === d, () => { state.editBatchDays = d; render(); }, 'small')))),
    conflicts.length ? el('div', { class: 'alert warn' }, conflicts.map((w) => el('p', { text: `⚠ ${w}` }))) : null,
    el('label', { class: 'field' }, el('span', { text: '备注' }), note),
    el('div', { class: 'row-btns' },
      el('button', {
        type: 'button', class: 'btn ghost', text: '取消',
        on: { click: () => { state.editingPlan = false; state.editFoods = null; render(); } },
      }),
      el('button', {
        type: 'button', class: 'btn primary', text: state.editBatchDays === 1 ? '保存计划' : `保存并应用 ${state.editBatchDays} 天`,
        on: { click: async () => {
          const items = [...selected.entries()].map(([food, amount]) => ({ food, amount: String(amount || '').trim().slice(0, 60) }));
          const planObj = { items, note: state.editNote.trim().slice(0, 300), updatedAt: new Date().toISOString() };
          const patches = [];
          for (let i = 0; i < state.editBatchDays; i += 1) {
            const d = addDays(state.date, i);
            patches.push({ path: ['plans', d, state.meal], value: planObj });
            delete state.drafts[`${d}|${state.meal}`];
          }
          await patchMany(patches);
          state.editingPlan = false;
          state.editFoods = null;
          toast(state.editBatchDays === 1 ? '家长计划已保存' : `已应用到今天起连续 ${state.editBatchDays} 天`);
          render();
        } },
      })));
}

function getDraft() {
  const key = `${state.date}|${state.meal}`;
  if (!state.drafts[key]) {
    const rec = mealRecord(state.date, state.meal);
    state.drafts[key] = rec
      ? { ...rec, eaten: [...(rec.eaten || [])], reactions: [...(rec.reactions || [])] }
      : {
        time: state.date === todayStr() ? nowTime() : mealTime(state.meal),
        eaten: effectiveItems(state.date, state.meal).map((i) => i.food),
        amount: '', acceptance: '', reactions: [], note: '',
      };
  }
  return state.drafts[key];
}

function renderRecordForm() {
  const draft = getDraft();
  const saved = mealRecord(state.date, state.meal);
  const planned = effectiveItems(state.date, state.meal).map((i) => i.food);
  const foods = allFoods();
  const others = Object.keys(foods).filter((id) => !planned.includes(id));
  const toggle = (arr, v) => { const i = arr.indexOf(v); if (i >= 0) arr.splice(i, 1); else arr.push(v); };

  const timeInput = el('input', { type: 'time', value: draft.time || '', on: { change: (e) => { draft.time = e.target.value; } } });
  const noteInput = el('textarea', {
    rows: '2', maxlength: '500', placeholder: '大便情况、皮肤、情绪等', value: draft.note || '',
    on: { input: (e) => { draft.note = e.target.value; } },
  });

  const reacted = draft.reactions.some((r) => r !== 'none');
  return card('实际记录', {
    badge: saved ? `已保存 ${saved.updatedAt ? new Date(saved.updatedAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) : ''}` : '未记录',
    badgeClass: saved ? 'done' : '',
  },
  el('div', { class: 'field-row' }, el('span', { class: 'field-label', text: '喂食时间' }), timeInput),
  el('div', { class: 'field-label', text: '实际吃了（点按切换）' }),
  planned.length
    ? el('div', { class: 'chips' }, planned.map((id) => chip(foodName(id), draft.eaten.includes(id), () => { toggle(draft.eaten, id); render(); })))
    : el('p', { class: 'muted small', text: '本顿暂无计划食材，可在下方勾选实际吃过的食材。' }),
  others.length ? el('details', { class: 'more', open: !planned.length || others.some((id) => draft.eaten.includes(id)) },
    el('summary', { text: '计划外的食材（从食材库勾选）' }),
    el('div', { class: 'chips' }, others.map((id) => chip(foodName(id), draft.eaten.includes(id), () => { toggle(draft.eaten, id); render(); }, 'small')))) : null,
  el('div', { class: 'field-label', text: '吃了多少' }),
  el('div', { class: 'chips' }, AMOUNTS.map(([k, l]) => chip(l, draft.amount === k, () => { draft.amount = draft.amount === k ? '' : k; render(); }))),
  el('div', { class: 'field-label', text: '接受程度' }),
  el('div', { class: 'chips' }, ACCEPT.map(([k, l]) => chip(l, draft.acceptance === k, () => { draft.acceptance = draft.acceptance === k ? '' : k; render(); }))),
  el('div', { class: 'field-label', text: '观察到的反应' }),
  el('div', { class: 'chips' }, REACTIONS.map(([k, l]) => chip(l, draft.reactions.includes(k), () => {
    if (k === 'none') draft.reactions = draft.reactions.includes('none') ? [] : ['none'];
    else { draft.reactions = draft.reactions.filter((r) => r !== 'none'); toggle(draft.reactions, k); }
    render();
  }, k === 'none' ? 'good' : 'bad'))),
  reacted ? el('div', { class: 'alert danger' }, el('p', { text: REACTION_HELP.mild }), el('p', { text: REACTION_HELP.severe })) : null,
  el('label', { class: 'field' }, el('span', { text: '备注' }), noteInput),
  el('div', { class: 'row-btns' },
    saved ? el('button', {
      type: 'button', class: 'btn ghost danger-text', text: '删除记录',
      on: { click: (e) => confirmButton(e.currentTarget, async () => {
        await patch(['records', state.date, 'meals', state.meal], null);
        delete state.drafts[`${state.date}|${state.meal}`];
        toast('记录已删除'); render();
      }) },
    }) : null,
    el('button', {
      type: 'button', class: 'btn primary', text: saved ? '更新记录' : '保存记录',
      on: { click: async () => {
        if (!draft.reactions.length) { toast('请选择观察到的反应（无异常也请点选）', 'err'); return; }
        const rec = {
          time: draft.time || '', eaten: [...draft.eaten], amount: draft.amount, acceptance: draft.acceptance,
          reactions: [...draft.reactions], note: (draft.note || '').trim().slice(0, 500),
          planned: effectiveItems(state.date, state.meal),
          updatedAt: new Date().toISOString(),
        };
        await patch(['records', state.date, 'meals', state.meal], rec);
        delete state.drafts[`${state.date}|${state.meal}`];
        toast('记录已保存'); render();
      } },
    })));
}

function renderDaily() {
  const mode = activeFeedingMode();
  const baseSlots = activeMilkSlots();
  const range = activeMilkRange();
  const daily = { milk: {}, breastFeeds: [], vitaminD: false, waterMl: '', ...(dayRecord(state.date).daily || {}) };
  const milk = { ...(daily.milk || {}) };
  const breastFeeds = Array.isArray(daily.breastFeeds) ? [...daily.breastFeeds] : [];
  const slots = [...new Set([...baseSlots, ...Object.keys(milk)])].sort();
  const total = Object.values(milk).reduce((a, b) => a + (Number(b) || 0), 0);
  const totalBfMin = breastFeeds.reduce((a, bf) => a + (Number(bf.durationMin) || 0), 0);
  const save = async (next) => {
    try { await patch(['records', state.date, 'daily'], next); toast('已保存'); render(); } catch { /* toast shown */ }
  };
  const totalClass = total === 0 ? '' : total < range.low ? 'low' : total > range.high ? 'high' : 'good';

  const parts = [];
  let badgeText = '今日记录';
  let badgeCls = '';

  if (mode === 'formula') {
    badgeText = total ? `${total} ml` : '今日奶量';
    badgeCls = totalClass;
  } else if (mode === 'breast') {
    badgeText = breastFeeds.length ? `亲喂 ${breastFeeds.length} 次` : '今日亲喂';
    badgeCls = breastFeeds.length ? 'good' : '';
  } else {
    const bits = [];
    if (breastFeeds.length) bits.push(`亲喂${breastFeeds.length}次`);
    if (total) bits.push(`${total}ml`);
    badgeText = bits.length ? bits.join(' · ') : '今日奶量';
    badgeCls = total ? totalClass : (breastFeeds.length ? 'good' : '');
  }

  if (mode === 'breast' || mode === 'mixed') {
    const bfTime = el('input', { type: 'time', value: state.date === todayStr() ? nowTime() : '08:00', 'aria-label': '亲喂时间' });
    const bfDur = el('input', { type: 'number', inputmode: 'numeric', min: '0', max: '180', step: '1', placeholder: '时长(分)', 'aria-label': '亲喂时长（分钟，可选）' });
    parts.push(el('h3', { text: mode === 'mixed' ? '母乳亲喂（按次记录）' : '母乳亲喂记录' }));
    if (breastFeeds.length) {
      parts.push(el('ul', { class: 'bf-list' }, breastFeeds.map((bf, idx) => el('li', { class: 'bf-row' },
        el('span', { class: 'bf-info', text: `${bf.time}${bf.durationMin ? ` · ${bf.durationMin} 分钟` : ''}${bf.note ? ` · ${bf.note}` : ''}` }),
        el('button', {
          type: 'button', class: 'btn link small danger-text', text: '删除',
          on: { click: () => {
            const next = breastFeeds.filter((_, i) => i !== idx);
            save({ ...daily, breastFeeds: next });
          } },
        })))));
      parts.push(el('p', { class: 'muted small', text: `今日亲喂 ${breastFeeds.length} 次${totalBfMin ? `，累计 ${totalBfMin} 分钟` : ''}（以宝宝满足度、尿量与生长曲线为准）。` }));
    } else {
      parts.push(el('p', { class: 'muted small', text: '尚未记录亲喂。点击下方即可按时间记录（时长可选填）。' }));
    }
    parts.push(el('div', { class: 'field-row' },
      bfTime,
      bfDur,
      el('button', {
        type: 'button', class: 'btn ghost small', text: '+ 记一次亲喂',
        on: { click: () => {
          if (!bfTime.value) { toast('请先选择时间', 'err'); return; }
          if (breastFeeds.length >= 24) { toast('单日最多记录 24 次', 'err'); return; }
          const item = { time: bfTime.value };
          if (bfDur.value !== '') item.durationMin = Math.max(0, Math.min(180, Math.round(Number(bfDur.value))));
          const next = [...breastFeeds, item].sort((a, b) => a.time.localeCompare(b.time));
          save({ ...daily, breastFeeds: next });
        } },
      })));
  }

  if (mode === 'formula' || mode === 'mixed') {
    const rows = slots.map((t) => el('label', { class: 'milk-row' },
      el('span', { class: 'milk-time', text: t }),
      el('input', {
        type: 'number', inputmode: 'numeric', min: '0', max: '400', step: '10', placeholder: 'ml',
        value: milk[t] ?? '', 'aria-label': `${t} 奶量 ml`,
        on: { change: (e) => {
          const v = e.target.value === '' ? null : Math.max(0, Math.min(400, Math.round(Number(e.target.value))));
          const m = { ...milk }; if (v === null || Number.isNaN(v)) delete m[t]; else m[t] = v;
          save({ ...daily, milk: m });
        } },
      }),
      el('span', { class: 'muted small', text: 'ml' })));
    const extraTime = el('input', { type: 'time', 'aria-label': '额外一顿奶的时间' });
    if (mode === 'mixed') parts.push(el('h3', { text: '瓶喂奶量（配方奶 / 瓶喂母乳）' }));
    parts.push(el('div', { class: 'milk-grid' }, rows));
    parts.push(el('div', { class: 'field-row' },
      extraTime,
      el('button', {
        type: 'button', class: 'btn ghost small', text: '+ 加一顿',
        on: { click: () => { if (!extraTime.value) { toast('先选时间', 'err'); return; } save({ ...daily, milk: { ...milk, [extraTime.value]: 0 } }); } },
      })));
    parts.push(el('p', { class: `muted small total ${totalClass}`, text: `瓶喂合计 ${total} ml（参考区间 ${range.low}–${range.high} ml，可在「设置」调整）` }));
  }

  return card('奶量 · 维 D · 饮水', { badge: badgeText, badgeClass: badgeCls },
    ...parts,
    el('div', { class: 'chips' },
      chip(daily.vitaminD ? '✓ 已补维 D3 400 IU' : '维 D3 400 IU 未补', !!daily.vitaminD, () => save({ ...daily, vitaminD: !daily.vitaminD }), 'good')),
    el('label', { class: 'field-row' },
      el('span', { class: 'field-label', text: '白开水' }),
      el('input', {
        type: 'number', inputmode: 'numeric', min: '0', max: '300', step: '10', value: daily.waterMl ?? '', placeholder: '60–120',
        on: { change: (e) => save({ ...daily, waterMl: e.target.value === '' ? '' : Math.max(0, Math.min(300, Math.round(Number(e.target.value)))) }) },
      }),
      el('span', { class: 'muted small', text: 'ml（全天约 60–120ml）' })),
    el('label', { class: 'field' },
      el('span', { text: '当日备注' }),
      el('textarea', {
        rows: '2', maxlength: '500', value: daily.note || '', placeholder: '睡眠、大便、精神状态等',
        on: { change: (e) => save({ ...daily, note: e.target.value.trim().slice(0, 500) }) },
      })));
}

function renderMaintenance(n) {
  const statuses = foodStatuses(state.date);
  const passed = ALLERGENS.filter((id) => statuses[id]?.status === 'passed');
  if (!passed.length) return null;
  const targetMeal = sugFor(n, 'second') ? 'second' : 'main';
  return card('高敏原维持（每周 ≥2–3 次）', { badge: '测完必须常吃', badgeClass: 'allergen' },
    el('ul', { class: 'maint-list' }, passed.map((id) => {
      const cnt = eatenCountInWeek(id, state.date);
      const ok = cnt >= 2;
      const inPlan = effectiveItems(state.date, targetMeal).some((i) => i.food === id);
      return el('li', { class: ok ? 'ok' : 'need' },
        el('span', { class: 'food-name', text: foodName(id) }),
        el('span', { class: 'muted small', text: `近 7 天 ${cnt} 天` }),
        ok ? el('span', { class: 'badge done', text: '达标' })
          : inPlan ? el('span', { class: 'badge', text: `已在${MEALS[targetMeal].short}计划中` })
            : el('button', {
              type: 'button', class: 'btn ghost small', text: `加到${MEALS[targetMeal].short}`,
              on: { click: async () => {
                const items = [...effectiveItems(state.date, targetMeal), { food: id, amount: MAINTAIN_DOSE[id] || '适量' }];
                const pp = parentPlan(state.date, targetMeal);
                await patch(['plans', state.date, targetMeal], { items, note: pp?.note || '', updatedAt: new Date().toISOString() });
                delete state.drafts[`${state.date}|${targetMeal}`];
                toast(`已加入${MEALS[targetMeal].short}的家长计划`); render();
              } },
            }));
    })),
    el('p', { class: 'muted small', text: '只统计页面中的实际记录；不需要额外新食材，从已通过的食材中加一小勺即可。' }));
}

function effectiveBatchPrep(date) {
  const yesterday = addDays(date, -1);
  const yesterdayFoods = new Set(MEAL_KEYS.flatMap((mk) => effectiveItems(yesterday, mk).map((i) => i.food)));
  const todayCounts = {};
  for (const mk of MEAL_KEYS) {
    for (const it of effectiveItems(date, mk)) {
      const f = getFood(it.food);
      if (f?.freezable && !yesterdayFoods.has(it.food)) {
        todayCounts[it.food] = (todayCounts[it.food] || 0) + 1;
      }
    }
  }
  const out = [];
  for (const id of Object.keys(todayCounts)) {
    const f = getFood(id);
    let days = 0;
    let portions = 0;
    for (let i = 0; i < 10; i += 1) {
      const d = addDays(date, i);
      const cnt = MEAL_KEYS.reduce((sum, mk) => sum + effectiveItems(d, mk).filter((x) => x.food === id).length, 0);
      if (cnt > 0) {
        days += 1;
        portions += cnt;
      } else {
        break;
      }
    }
    const isMeatBatch = ['红肉', '禽肉', '鱼虾'].includes(f?.category) || f?.batchDays === 6;
    out.push({ food: id, portions, days, isMeatBatch });
  }
  return out;
}

function renderPrep() {
  const list = effectiveBatchPrep(state.date);
  if (!list.length) return null;
  const hasSpinach = list.some((x) => x.food === 'spinach');
  return card('新开食材 · 批量备餐建议', { badge: '冷冻分装', badgeClass: 'sys' },
    el('ul', { class: 'list' }, list.map(({ food, portions, days, isMeatBatch }) => {
      const f = getFood(food);
      const note = isMeatBatch
        ? ` · 连续 ${days} 天批：${f.raw ? `生重约 ${f.raw} × ${portions}，` : ''}一次打泥分装 ${portions} 格立刻速冻（USDA 标准冷冻可存 1–2 月），每次取 1 格蒸透至 ≥74℃。`
        : ` · ${f.raw ? `生重约 ${f.raw} × ${portions}，` : ''}可一次打泥分装 ${portions} 格立刻冷冻，每次取 1 格彻底蒸热。`;
      return el('li', {},
        el('strong', { text: f.name }),
        isMeatBatch ? el('span', { class: 'badge new', text: `${days} 天肉类批` }) : el('span', { class: 'badge', text: `${days} 天份` }),
        note);
    })),
    hasSpinach ? el('p', { class: 'note', text: '菠菜泥务必先沸水焯 1–2 分钟并倒掉焯菜水，打泥后立刻速冻，不可室温放置或冷藏过夜，不可二次复热。' }) : null,
    el('p', { class: 'muted small', text: '鸡蛋、豆腐、牛油果、花生酱、芝麻酱、蓝莓建议当顿或当天现做。' }));
}

function renderTomorrow(n) {
  const t = n + 1;
  const tomorrow = addDays(state.date, 1);
  const statusesBeforeTomorrow = foodStatuses(state.date);
  const todayFoods = new Set(MEAL_KEYS.flatMap((mk) => effectiveItems(state.date, mk).map((i) => i.food)));
  const tomorrowNewSet = new Set();

  const parts = orderedMealKeys().map((mk) => {
    const items = effectiveItems(tomorrow, mk);
    if (!items.length) return null;
    const isAdj = !!parentPlan(tomorrow, mk);
    const newItems = items.filter((i) => !['passed', 'paused'].includes(statusesBeforeTomorrow[i.food]?.status));
    for (const ni of newItems) if (!todayFoods.has(ni.food)) tomorrowNewSet.add(ni.food);
    return el('li', {},
      el('strong', { text: `${mealLabel(mk)}：` }),
      items.map((i) => foodName(i.food)).join(' + '),
      isAdj ? el('span', { class: 'badge parent', text: '家长调整' }) : null,
      ...newItems.map((ni) => el('span', { class: 'badge new', text: `${todayFoods.has(ni.food) ? '观察' : '新'}：${foodName(ni.food)}` })));
  }).filter(Boolean);

  const extra = [];
  if (tomorrowNewSet.size) {
    extra.push(el('p', {
      class: 'note',
      text: `明天计划引入新食材：${[...tomorrowNewSet].map(foodName).join('、')}，记得提前备好食材；如今天或近 3 天内出现过反应，请先暂缓。`,
    }));
  }
  return card(`明天预告（第 ${t} 天）`, {}, parts.length ? el('ul', { class: 'list' }, parts) : el('p', { class: 'muted', text: '暂无安排' }), extra);
}

function renderRedLines() {
  return card('实操红线与来源', {},
    el('ul', { class: 'list' }, RED_LINES.map((t) => el('li', { text: t }))),
    el('div', { class: 'alert danger' }, el('p', { text: REACTION_HELP.severe })),
    el('details', { class: 'more' }, el('summary', { text: '权威来源与适用条件' }), renderSources()));
}

function renderSources() {
  return el('div', {},
    el('p', { class: 'muted small', text: APPLICABILITY }),
    el('ul', { class: 'list small' }, SOURCES.map((s) => el('li', {},
      el('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer', text: s.label })))));
}

// ---------------- 记录（历史） ----------------
function createImportTrigger(label = '导入 JSON') {
  const fileIn = el('input', {
    type: 'file', class: 'file-input-hidden', accept: '.json,application/json',
    on: { change: async (e) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      if (file.size > MAX_IMPORT_FILE_BYTES) {
        toast('备份文件过大（上限 2MB）', 'err');
        return;
      }
      try {
        const text = await file.text();
        const raw = JSON.parse(text);
        const normalized = validateAndNormalizeData(raw);
        state.importPreview = { data: normalized, summary: summarizeData(normalized) };
        toast('已解析备份文件，请确认覆盖导入');
        render();
      } catch (err) {
        toast(`备份格式校验失败：${err?.message || '请确认是有效的 zzfeed JSON 备份'}`, 'err');
      }
    } },
  });
  return el('span', {},
    fileIn,
    el('button', { type: 'button', class: 'btn ghost small', text: label, on: { click: () => fileIn.click() } }));
}

function renderImportPreview() {
  if (!state.importPreview) return null;
  const { data, summary } = state.importPreview;
  return el('div', { class: 'import-preview' },
    el('strong', { text: '准备覆盖导入备份' }),
    el('p', { class: 'small', text: `宝宝昵称：${summary.babyName} · 喂养记录 ${summary.recDays} 天 · 家长计划 ${summary.planCount} 条 · 自定义食材 ${summary.customFoodCount} 种` }),
    el('p', { class: 'muted small', text: '导入将替换当前所有记录与设置。建议先导出当前数据作为备份。' }),
    el('div', { class: 'row-btns' },
      el('button', { type: 'button', class: 'btn ghost small', text: '取消', on: { click: () => { state.importPreview = null; render(); } } }),
      el('button', {
        type: 'button', class: 'btn primary small', text: '确认覆盖导入',
        on: { click: (e) => confirmButton(e.currentTarget, async () => {
          try {
            const saved = await store.importData(data);
            state.data = saved;
            state.importPreview = null;
            state.drafts = {};
            state.meal = defaultMealForDate(state.date);
            toast('备份导入成功');
            render();
          } catch (err) {
            if (err?.code === 'AUTH_REQUIRED') state.data = null;
            toast(err?.message || '导入失败', 'err');
            render();
          }
        }) },
      })));
}

function renderHistory() {
  const dates = Object.keys(state.data.records || {}).sort().reverse();
  const actions = el('span', { class: 'row-actions' },
    createImportTrigger('导入 JSON'),
    el('button', { type: 'button', class: 'btn ghost small', text: '导出 JSON', on: { click: exportData } }));
  const preview = renderImportPreview();
  if (!dates.length) {
    return [card('喂养记录', { action: actions }, preview, el('p', { class: 'muted', text: '还没有记录。在“今日”页保存第一条记录，或导入已有 JSON 备份。' }))];
  }
  return [
    card('喂养记录', { action: actions }, preview, el('p', { class: 'muted small', text: `共 ${dates.length} 天有记录。点击日期可跳转查看/修改。` })),
    ...dates.map((d) => {
      const r = state.data.records[d];
      const n = dayNum(d);
      const milk = Object.values(r.daily?.milk || {}).reduce((a, b) => a + (Number(b) || 0), 0);
      const bfCount = Array.isArray(r.daily?.breastFeeds) ? r.daily.breastFeeds.length : 0;
      return el('section', { class: 'card history' },
        el('button', {
          type: 'button', class: 'history-head',
          on: { click: () => { state.date = d; state.tab = 'today'; state.editingPlan = false; state.editFoods = null; render(); } },
        }, el('strong', { text: fmtDate(d) }), n ? el('span', { class: 'muted small', text: `第 ${n} 天` }) : null),
        orderedMealKeys().map((mk) => {
          const m = r.meals?.[mk];
          if (!m) return null;
          return el('div', { class: `history-meal ${hasReaction(m) ? 'bad' : ''}` },
            el('div', {}, el('strong', { text: `${MEALS[mk].short} ${m.time || ''}` }), ' ',
              (m.eaten || []).map(foodName).join('、') || '（未选择食材）'),
            el('div', { class: 'muted small' },
              [m.amount && labelOf(AMOUNTS, m.amount), m.acceptance && labelOf(ACCEPT, m.acceptance),
                (m.reactions || []).map((x) => labelOf(REACTIONS, x)).join('、')].filter(Boolean).join(' · ')),
            m.note ? el('div', { class: 'note', text: m.note }) : null);
        }),
        r.daily ? el('div', { class: 'muted small' },
          [bfCount ? `亲喂 ${bfCount} 次` : null, milk ? `瓶喂 ${milk} ml` : null, r.daily.vitaminD ? '维 D ✓' : '维 D 未记录',
            r.daily.waterMl ? `水 ${r.daily.waterMl} ml` : null].filter(Boolean).join(' · ')) : null,
        r.daily?.note ? el('div', { class: 'note', text: r.daily.note }) : null);
    }),
  ];
}

async function exportData() {
  try {
    const data = store.getMode() === 'server' ? await store.loadData() : state.data;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = el('a', { href: url, download: `zzfeed-${todayStr()}.json` });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (err) {
    toast(err?.message || '导出失败', 'err');
  }
}

// ---------------- 计划自检与 AI Prompt 生成器 ----------------
function runSevenDayCheck(startDate) {
  const statuses = foodStatuses(addDays(startDate, -1));
  const findings = [];
  const foods = allFoods();

  // 1. 排敏 3 天窗口冲突检测
  const dayNewFoods = [];
  for (let i = 0; i < 7; i += 1) {
    const d = addDays(startDate, i);
    const set = new Set();
    for (const mk of MEAL_KEYS) {
      for (const it of effectiveItems(d, mk)) {
        if (!['passed', 'paused'].includes(statuses[it.food]?.status)) set.add(it.food);
      }
    }
    dayNewFoods.push({ date: d, set });
  }
  const conflicts = [];
  for (let i = 0; i < dayNewFoods.length; i += 1) {
    const win = new Set();
    for (let j = i; j < Math.min(i + 3, dayNewFoods.length); j += 1) {
      for (const f of dayNewFoods[j].set) win.add(f);
    }
    if (win.size > 1) conflicts.push(`${fmtDate(dayNewFoods[i].date).split(' ')[0]} 起 3 天内含：${[...win].map(foodName).join('、')}`);
  }
  if (conflicts.length) {
    findings.push({ ok: false, text: `排敏窗口注意：${conflicts[0]}（建议每 3 天仅引入 1 种未通过食材）。` });
  } else {
    findings.push({ ok: true, text: '排敏间隔：未来 7 天内未见多种新食材在同一 3 天窗口内重叠。' });
  }

  // 2. 菠菜频次检测（不连续天天吃）
  let spinachDays = 0;
  for (let i = 0; i < 7; i += 1) {
    const d = addDays(startDate, i);
    const has = MEAL_KEYS.some((mk) => effectiveItems(d, mk).some((it) => it.food === 'spinach'));
    if (has) spinachDays += 1;
  }
  if (spinachDays > 3) {
    findings.push({ ok: false, text: `绿叶菜轮换：未来 7 天安排了 ${spinachDays} 天菠菜，建议每周 ≤3 天，其余天数轮换西兰花、胡萝卜或小油菜。` });
  }

  // 3. 高敏原周维持检查（已通过的高敏原）
  const passedAllergens = ALLERGENS.filter((id) => statuses[id]?.status === 'passed');
  const lowMaint = [];
  for (const id of passedAllergens) {
    let cnt = 0;
    for (let i = 0; i < 7; i += 1) {
      const d = addDays(startDate, i);
      if (MEAL_KEYS.some((mk) => effectiveItems(d, mk).some((it) => it.food === id))) cnt += 1;
    }
    if (cnt < 2) lowMaint.push(`${foodName(id)}(${cnt}次)`);
  }
  if (lowMaint.length) {
    findings.push({ ok: false, text: `高敏原维持：未来 7 天计划中已通过高敏原安排偏少：${lowMaint.join('、')}（建议每周 ≥2–3 次）。` });
  } else if (passedAllergens.length) {
    findings.push({ ok: true, text: '高敏原维持：已通过的高敏原在未来 7 天均达到每周 ≥2 次。' });
  }

  // 4. 铁源 + 维 C 搭配检查
  let noIronDays = 0;
  for (let i = 0; i < 7; i += 1) {
    const d = addDays(startDate, i);
    const allItems = MEAL_KEYS.flatMap((mk) => effectiveItems(d, mk));
    const hasIron = allItems.some((it) => (
      ['rice', 'beef', 'pork', 'chicken', 'liver', 'spinach'].includes(it.food)
      || foods[it.food]?.category === '红肉'
      || foods[it.food]?.nutrients?.some((t) => t.includes('铁'))
    ));
    if (!hasIron) noIronDays += 1;
  }
  if (noIronDays > 0) {
    findings.push({ ok: false, text: `补铁提醒：未来 7 天中有 ${noIronDays} 天未安排明确高铁食材（强化铁米粉 / 红肉），请确认当顿营养。` });
  } else {
    findings.push({ ok: true, text: '补铁底座：未来 7 天每日均包含铁来源食材。' });
  }
  return findings;
}

function buildReviewPrompt() {
  const s = settings();
  const statuses = foodStatuses();
  const start = state.date;
  const n = dayNum(start);
  const totalDays = activePlanDays();
  const mode = activeFeedingMode();
  const range = activeMilkRange();
  let days = 7;
  if (state.promptRange === '14') days = 14;
  else if (state.promptRange === 'all') {
    days = totalDays > 0 && n && n >= 1 && n <= totalDays ? Math.max(7, totalDays - n + 1) : 14;
  }

  const defaultMilkNote = mode === 'breast'
    ? '母乳亲喂（按需哺喂），遵循医生建议日常补充维生素 D3'
    : mode === 'mixed'
      ? `混合喂养（亲喂 + 瓶喂），瓶喂参考区间 ${range.low}–${range.high}ml，遵循医生建议日常补充维生素 D3`
      : `瓶喂（配方奶或瓶喂母乳），参考每日总奶量 ${range.low}–${range.high}ml，遵循医生建议日常补充维生素 D3`;

  const passed = [];
  const testing = [];
  const watch = [];
  for (const [id, info] of Object.entries(statuses)) {
    if (info.status === 'passed') passed.push(foodName(id));
    else if (info.status === 'testing') testing.push(`${foodName(id)}(已安全吃${info.okDays}天)`);
    else if (info.status === 'watch' || info.status === 'paused') watch.push(`${foodName(id)}(${STATUS_LABEL[info.status]})`);
  }

  const reactionNotes = [];
  for (const d of Object.keys(state.data?.records || {}).sort()) {
    for (const mk of MEAL_KEYS) {
      const rec = state.data.records[d].meals?.[mk];
      if (rec && hasReaction(rec)) {
        reactionNotes.push(`- ${d} ${MEALS[mk].short}（${(rec.eaten || []).map(foodName).join('、')}）：${rec.reactions.map((r) => labelOf(REACTIONS, r)).join('、')}${rec.note ? `；备注：${rec.note}` : ''}`);
      }
    }
  }

  const planLines = [];
  for (let i = 0; i < days; i += 1) {
    const d = addDays(start, i);
    const dn = dayNum(d);
    const dayTag = dn && dn >= 1 ? `第${dn}天` : d;
    const mealParts = [];
    for (const mk of orderedMealKeys()) {
      const items = effectiveItems(d, mk);
      if (!items.length) continue;
      const pp = parentPlan(d, mk);
      const txt = items.map((it) => {
        const st = statuses[it.food]?.status;
        const flag = !['passed', 'paused'].includes(st) ? '[新/未满3天]' : '';
        return `${foodName(it.food)}(${it.amount || '适量'})${flag}`;
      }).join(' + ');
      mealParts.push(`${mealLabel(mk)}${pp ? '[家长调整]' : ''}: ${txt}`);
    }
    planLines.push(`- ${d}（${dayTag}）：${mealParts.length ? mealParts.join(' ｜ ') : '暂无安排'}`);
  }

  return [
    '请作为精通 AAP（美国儿科学会）、CDC、NIAID、FDA、EFSA、NHS 与 USDA 循证婴幼儿喂养指南的儿科营养助手，帮我审查以下宝宝辅食自定义计划的科学性与安全性（仅作家庭喂养参考，请给出清晰可执行的改进建议）：',
    '',
    '### 1. 宝宝脱敏基线信息',
    `- 月龄：${s.ageMonths || '约 6–7 月龄（按需补充）'}`,
    `- 体重：${s.weightKg ? `${s.weightKg} kg` : '未填写'}`,
    `- 奶量与日常习惯：${s.milkNote || defaultMilkNote}`,
    `- 计划基准：${s.startDate ? `已从第 1 天起按计划推进（当前基准日 ${start}${n && n >= 1 ? `，计划第 ${n} 天` : ''}）` : `基准日 ${start}`}`,
    s.extraConcerns ? `- 本次调整原因 / 重点关注：${s.extraConcerns}` : '- 本次调整原因 / 重点关注：常规科学性复核',
    '',
    '### 2. 当前排敏与喂养状态（基于实际记录）',
    `- 已通过/耐受食材：${passed.length ? passed.join('、') : '暂无'}`,
    `- 观察中食材：${testing.length ? testing.join('、') : '无'}`,
    `- 需关注或暂停食材：${watch.length ? watch.join('、') : '无'}`,
    ...(reactionNotes.length ? ['- 历史异常反应记录：', ...reactionNotes] : ['- 历史异常反应记录：无']),
    '',
    `### 3. 未来 ${days} 天生效食谱（含家长自定义调整）`,
    ...planLines,
    '',
    '### 4. 请重点核查以下 8 个方面并给出具体修改方案',
    '1. **排敏冲突**：是否存在同一个 3 天窗口内同时引入 ≥2 种未排敏食材（含上午高敏原与下午新水果撞期）？',
    '2. **补铁与维 C 促吸收**：每日铁来源是否充足，红肉/高铁米粉是否搭配维 C 蔬果？',
    '3. **高敏原引入与维持**：鸡蛋、花生、大豆、鱼类、芝麻、小麦顺序是否合理；已通过高敏原是否保持每周 ≥2–3 次？',
    '4. **谷物多样性与重金属风险**：主食轮换是否充分，是否存在长期单一依赖大米粉（无机砷暴露）的问题？',
    '5. **叶菜硝酸盐与草酸安全**：菠菜等叶菜频次是否过多（建议每周 ≤2–3 次），处理（焯水去水/速冻）是否合规？',
    '6. **肉类备餐与冷冻安全**：连续 6 天冷冻备餐及复热安排是否符合 USDA（-18℃ 冷冻 1–2 月、蒸透 ≥74℃、剩餐不复冻）？',
    '7. **水果与质地安全**：水果甜度是否可控、是否避开嗜甜及窒息风险（如蓝莓蒸软压泥、禁果汁）？',
    '8. **总体评价**：列出「可直接按此执行」「建议微调的日期与具体替换」两张简明清单。',
  ].join('\n');
}

function renderPromptBuilder() {
  const s = settings();
  let saveTimer = null;
  const patchBaseline = (field, val) => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      patch(['settings'], { ...settings(), [field]: val }).catch(() => {});
    }, 450);
  };

  const ageIn = el('input', {
    type: 'text', maxlength: '20', placeholder: '例如：6 个半月', value: s.ageMonths || '',
    on: { input: (e) => patchBaseline('ageMonths', e.target.value.slice(0, 20)) },
  });
  const wtIn = el('input', {
    type: 'text', maxlength: '20', placeholder: '例如：7.8', value: s.weightKg || '',
    on: { input: (e) => patchBaseline('weightKg', e.target.value.slice(0, 20)) },
  });
  const milkIn = el('input', {
    type: 'text', maxlength: '120', placeholder: '例如：瓶喂约 750ml 或母乳亲喂为主，每日维 D 400 IU', value: s.milkNote || '',
    on: { input: (e) => patchBaseline('milkNote', e.target.value.slice(0, 120)) },
  });
  const concernIn = el('input', {
    type: 'text', maxlength: '300', placeholder: '例如：想把第 32 天牛肉换成猪里脊，确认水果安排是否合理', value: s.extraConcerns || '',
    on: { input: (e) => patchBaseline('extraConcerns', e.target.value.slice(0, 300)) },
  });

  const promptText = buildReviewPrompt();
  const preview = el('textarea', { class: 'prompt-output', rows: '9', readonly: true, value: promptText });

  const copyBtn = el('button', {
    type: 'button', class: 'btn primary', text: '一键复制审查 Prompt',
    on: { click: async () => {
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(preview.value);
          toast('已复制 Prompt，可粘贴发给 AI Agent');
          return;
        }
      } catch { /* fallback below */ }
      preview.focus();
      preview.select();
      const ok = document.execCommand('copy');
      toast(ok ? '已复制 Prompt，可粘贴发给 AI Agent' : '请手动全选下方文本框复制', ok ? 'ok' : 'err');
    } },
  });

  return card('生成 AI 科学性审查 Prompt', { badge: '脱敏自查', badgeClass: 'sys' },
    el('p', { class: 'muted small', text: '修改计划后，可一键生成脱敏后的喂养基线与未来食谱，发给 AI 助手复核科学性。请勿填写宝宝真实姓名、出生日期或具体医院信息。' }),
    el('div', { class: 'grid-2' },
      el('label', { class: 'field' }, el('span', { text: '月龄（可选）' }), ageIn),
      el('label', { class: 'field' }, el('span', { text: '体重 kg（可选）' }), wtIn)),
    el('label', { class: 'field' }, el('span', { text: '奶量与补充剂情况（可选）' }), milkIn),
    el('label', { class: 'field' }, el('span', { text: '本次调整原因 / 关注问题（可选）' }), concernIn),
    el('div', { class: 'field-row' },
      el('span', { class: 'field-label', text: '包含范围：' }),
      el('div', { class: 'chips' },
        [['7', '未来 7 天'], ['14', '未来 14 天'], ['all', '剩余完整计划']].map(([k, l]) => chip(l, state.promptRange === k, () => { state.promptRange = k; render(); }, 'small')))),
    preview,
    el('div', { class: 'row-btns' }, copyBtn));
}

/** 结合家长计划与实际记录，生成生效计划动态分段与所有涉及食材的首现日期 */
function buildEffectiveSchedule(startDate, liveStatuses) {
  const foods = allFoods();
  const blocks = activeBlocks();
  const tplDays = activePlanDays();
  const initialTol = activeToleratedSet();
  const seenFoods = new Set(Object.keys(foods).filter((id) => initialTol.has(id)));
  const firstEffectiveDay = {};
  for (const id of seenFoods) firstEffectiveDay[id] = 0;

  if (!startDate) {
    return {
      totalDays: tplDays,
      groups: blocks.map((b) => ({
        from: b.from,
        to: b.to,
        meals: { main: sugFor(b.from, 'main')?.items || [], second: sugFor(b.from, 'second')?.items || [], fruit: sugFor(b.from, 'fruit')?.items || [] },
        newFoods: blockNewFood(b) ? [blockNewFood(b).food] : [],
        manualStatus: '',
        focusFood: '',
        primaryStatus: 'untested',
        hasAdjusted: false,
        allAdjusted: false,
      })),
      plannedFoods: new Set(Object.keys(foods).filter((id) => foods[id].inPlan)),
      firstEffectiveDay: { ...introDayMap(activeTemplateId()) },
    };
  }

  let totalDays = tplDays;
  for (const ds of Object.keys(state.data?.plans || {})) {
    const dn = diffDays(ds, startDate) + 1;
    if (dn > totalDays && dn <= 60) totalDays = dn;
  }

  if (totalDays === 0) {
    return {
      totalDays: 0,
      groups: [],
      plannedFoods: new Set(),
      firstEffectiveDay,
    };
  }

  const days = [];
  const plannedFoods = new Set();
  for (let d = 1; d <= totalDays; d += 1) {
    const ds = addDays(startDate, d - 1);
    const meals = {};
    const sigParts = [];
    for (const mk of MEAL_KEYS) {
      const items = effectiveItems(ds, mk);
      meals[mk] = items;
      for (const it of items) {
        plannedFoods.add(it.food);
        if (!(it.food in firstEffectiveDay)) firstEffectiveDay[it.food] = d;
      }
      sigParts.push(items.map((i) => i.food).join(','));
    }
    const mainPlan = parentPlan(ds, 'main');
    const manualStatus = mainPlan?.stageStatus || '';
    const focusFood = mainPlan?.focusFood || '';
    sigParts.push(manualStatus, focusFood);
    days.push({
      day: d,
      date: ds,
      meals,
      manualStatus,
      focusFood,
      sig: sigParts.join('|'),
      anyAdjusted: hasParentPlanOnDate(ds),
    });
  }

  // 把更远日期中家长主动调整涉及的食材也纳入 plannedFoods
  for (const ds of Object.keys(state.data?.plans || {})) {
    for (const mk of MEAL_KEYS) {
      for (const it of state.data.plans[ds]?.[mk]?.items || []) {
        plannedFoods.add(it.food);
      }
    }
  }

  // 合并连续且三餐食材组合与手动标记相同的日期为同一阶段
  const groups = [];
  for (const item of days) {
    const prev = groups[groups.length - 1];
    if (prev && prev.sig === item.sig) {
      prev.to = item.day;
      if (item.anyAdjusted) prev.hasAdjusted = true;
      else prev.allAdjusted = false;
    } else {
      groups.push({
        from: item.day,
        to: item.day,
        meals: item.meals,
        manualStatus: item.manualStatus,
        focusFood: item.focusFood,
        sig: item.sig,
        hasAdjusted: item.anyAdjusted,
        allAdjusted: item.anyAdjusted,
      });
    }
  }

  // 按时间线推导每个阶段新引入的食材及阶段实时状态
  for (const g of groups) {
    const beforeDate = addDays(startDate, g.from - 2);
    const statusesBefore = foodStatuses(beforeDate);
    const autoNew = [];
    for (const mk of ['main', 'fruit', 'second']) {
      for (const it of g.meals[mk]) {
        const id = it.food;
        if (seenFoods.has(id) || autoNew.includes(id)) continue;
        if (statusesBefore[id]?.status === 'passed') {
          seenFoods.add(id);
          continue;
        }
        autoNew.push(id);
      }
    }

    if (g.manualStatus === 'rotation') {
      g.newFoods = [];
      g.primaryStatus = 'rotation';
    } else if (['untested', 'testing', 'passed'].includes(g.manualStatus)) {
      const allGroupFoods = ['main', 'fruit', 'second'].flatMap((mk) => g.meals[mk].map((i) => i.food));
      const initialTol = activeToleratedSet();
      const nf = g.focusFood && allGroupFoods.includes(g.focusFood)
        ? g.focusFood
        : (autoNew[0] || allGroupFoods.find((id) => !initialTol.has(id)) || allGroupFoods[0] || '');
      g.newFoods = nf ? [nf] : [];
      g.primaryStatus = g.manualStatus;
      if (nf) seenFoods.add(nf);
    } else {
      for (const id of autoNew) seenFoods.add(id);
      g.newFoods = autoNew;
      const endDate = addDays(startDate, g.to - 1);
      const statusesAtEnd = foodStatuses(endDate);
      g.primaryStatus = autoNew.length
        ? (statusesAtEnd[autoNew[0]]?.status || liveStatuses[autoNew[0]]?.status || 'untested')
        : 'passed';
    }
  }

  return { totalDays, groups, plannedFoods, firstEffectiveDay };
}

function startRowEdit(group, idx, start) {
  const fromDate = group ? addDays(start, group.from - 1) : state.date;
  const toDate = group ? addDays(start, group.to - 1) : addDays(state.date, 2);
  const meals = {};
  for (const mk of MEAL_KEYS) {
    const list = group ? group.meals[mk] : effectiveItems(fromDate, mk);
    meals[mk] = new Map(list.map((i) => [i.food, i.amount || '']));
  }
  state.editingGroupIdx = idx;
  state.rowDraft = {
    isNew: !group,
    oldFromDate: group ? fromDate : null,
    oldToDate: group ? toDate : null,
    fromDate,
    toDate,
    stageStatus: group?.manualStatus || '',
    focusFood: group?.focusFood || group?.newFoods?.[0] || '',
    mealTab: 'main',
    meals,
    cat: '全部',
    note: parentPlan(fromDate, 'main')?.note || '',
  };
}

function renderRowEditor(start, statuses) {
  const draft = state.rowDraft;
  const foods = allFoods();
  const customFoods = state.data?.customFoods || {};
  const spanDays = draft.fromDate && draft.toDate ? diffDays(draft.toDate, draft.fromDate) + 1 : 0;

  const fromIn = el('input', {
    type: 'date', value: draft.fromDate, 'aria-label': '开始日期',
    on: { change: (e) => { draft.fromDate = e.target.value; render(); } },
  });
  const toIn = el('input', {
    type: 'date', value: draft.toDate, 'aria-label': '结束日期',
    on: { change: (e) => { draft.toDate = e.target.value; render(); } },
  });

  const checkedAll = [...new Set(MEAL_KEYS.flatMap((mk) => [...draft.meals[mk].keys()]))];
  const initialTol = activeToleratedSet();
  if (['untested', 'testing', 'passed'].includes(draft.stageStatus) && (!draft.focusFood || !checkedAll.includes(draft.focusFood))) {
    draft.focusFood = checkedAll.find((id) => !initialTol.has(id) && statuses[id]?.status !== 'passed') || checkedAll[0] || '';
  }

  const focusSel = el('select', {
    'aria-label': '标记对应的重点食材',
    on: { change: (e) => { draft.focusFood = e.target.value; } },
  }, checkedAll.length
    ? checkedAll.map((id) => el('option', { value: id, text: foodName(id) }))
    : el('option', { value: '', text: '请先在下方选择食材' }));
  focusSel.value = draft.focusFood || '';

  const curMap = draft.meals[draft.mealTab];
  const cats = ['全部', ...FOOD_CATEGORIES, ...(Object.keys(customFoods).length ? ['自定义'] : [])];
  const sortedIds = Object.keys(foods).sort((a, b) => Number(curMap.has(b)) - Number(curMap.has(a)));
  const visibleIds = sortedIds.filter((id) => {
    if (curMap.has(id)) return true;
    if (draft.cat === '全部') return true;
    if (draft.cat === '自定义') return isCustomFood(id);
    return foods[id].category === draft.cat;
  });

  const dayRef = start && draft.fromDate ? diffDays(draft.fromDate, start) + 1 : 1;
  const foodRows = visibleIds.map((id) => {
    const f = foods[id];
    const st = statuses[id]?.status || 'untested';
    const isChecked = curMap.has(id);
    const defaultAmt = curMap.get(id) ?? doseForActive(id, dayRef);
    const cb = el('input', {
      type: 'checkbox', checked: isChecked,
      on: { change: (e) => {
        if (e.target.checked) curMap.set(id, amt.value.trim() || defaultAmt);
        else curMap.delete(id);
        render();
      } },
    });
    const amt = el('input', {
      type: 'text', maxlength: '60', value: defaultAmt, 'aria-label': `${f.name} 份量`,
      on: { input: (e) => { if (curMap.has(id)) curMap.set(id, e.target.value); } },
    });
    return el('div', { class: 'edit-row' },
      cb,
      el('div', { class: 'edit-title' },
        el('span', { class: 'food-name', text: f.name }),
        el('span', { class: `badge ${st === 'passed' ? 'done' : st === 'watch' ? 'watch' : ''}`, text: STATUS_LABEL[st] }),
        f.allergen ? el('span', { class: 'badge allergen', text: f.allergen.split(' · ')[0] }) : null),
      amt);
  });

  const noteIn = el('input', {
    type: 'text', maxlength: '300', value: draft.note || '', placeholder: '可选备注（如：手动安排新食材）',
    on: { input: (e) => { draft.note = e.target.value; } },
  });

  return el('div', { class: 'row-editor' },
    el('div', { class: 'row-editor-head' },
      el('strong', { text: draft.isNew ? '新增日期段安排' : '编辑该栏计划' }),
      el('span', { class: 'badge parent', text: spanDays > 0 ? `共 ${spanDays} 天` : '日期无效' })),
    el('div', { class: 'grid-2' },
      el('label', { class: 'field' }, el('span', { text: 'c. 开始日期' }), fromIn),
      el('label', { class: 'field' }, el('span', { text: '结束日期' }), toIn)),
    el('div', { class: 'field-label', text: 'b. 状态标记' }),
    el('div', { class: 'chips' },
      [['', '自动判断'], ['rotation', '巩固轮换'], ['untested', '未尝试'], ['testing', '观察中'], ['passed', '已通过']].map(([k, l]) => (
        chip(l, draft.stageStatus === k, () => { draft.stageStatus = k; render(); }, 'small')
      ))),
    ['untested', 'testing', 'passed'].includes(draft.stageStatus)
      ? el('label', { class: 'field-row' }, el('span', { class: 'field-label', text: '对应食材' }), focusSel)
      : null,
    el('div', { class: 'field-label', text: 'a. 食材（分餐选择，保存后与“今日”页实时同步）' }),
    el('div', { class: 'chips' }, orderedMealKeys().map((mk) => (
      chip(`${mealLabel(mk)} (${draft.meals[mk].size})`, draft.mealTab === mk, () => { draft.mealTab = mk; render(); }, 'small')
    ))),
    el('div', { class: 'cat-filter' }, cats.map((c) => chip(c, draft.cat === c, () => { draft.cat = c; render(); }, 'small'))),
    el('div', { class: 'edit-list row-edit-list' }, foodRows),
    el('label', { class: 'field' }, el('span', { text: '备注' }), noteIn),
    el('div', { class: 'row-btns' },
      el('button', {
        type: 'button', class: 'btn ghost small', text: '取消',
        on: { click: () => { state.editingGroupIdx = null; state.rowDraft = null; render(); } },
      }),
      el('button', {
        type: 'button', class: 'btn primary small', text: '保存并同步',
        on: { click: async () => {
          if (!draft.fromDate || !draft.toDate || spanDays < 1) { toast('结束日期不能早于开始日期', 'err'); return; }
          if (spanDays > 30) { toast('单次最多连续编辑 30 天', 'err'); return; }
          const nowIso = new Date().toISOString();
          const note = (draft.note || '').trim().slice(0, 300);
          const patches = [];
          const newDates = new Set();
          for (let i = 0; i < spanDays; i += 1) {
            const d = addDays(draft.fromDate, i);
            newDates.add(d);
            const dn = start ? diffDays(d, start) + 1 : 0;
            for (const mk of MEAL_KEYS) {
              const items = [...draft.meals[mk].entries()].map(([food, amount]) => ({ food, amount: String(amount || '').trim().slice(0, 60) }));
              if (mk === 'main') {
                const val = { items, note, updatedAt: nowIso };
                if (draft.stageStatus) val.stageStatus = draft.stageStatus;
                if (['untested', 'testing', 'passed'].includes(draft.stageStatus) && draft.focusFood) val.focusFood = draft.focusFood;
                patches.push({ path: ['plans', d, 'main'], value: val });
              } else if (items.length || sugFor(dn, mk) || parentPlan(d, mk)) {
                patches.push({ path: ['plans', d, mk], value: { items, note, updatedAt: nowIso } });
              }
              delete state.drafts[`${d}|${mk}`];
            }
          }
          // 若原范围被缩小或移动，恢复移出范围且原已有调整的日期
          if (draft.oldFromDate && draft.oldToDate) {
            const oldSpan = diffDays(draft.oldToDate, draft.oldFromDate) + 1;
            for (let i = 0; i < Math.min(oldSpan, 40); i += 1) {
              const od = addDays(draft.oldFromDate, i);
              if (newDates.has(od)) continue;
              for (const mk of MEAL_KEYS) {
                if (parentPlan(od, mk)) {
                  patches.push({ path: ['plans', od, mk], value: null });
                  delete state.drafts[`${od}|${mk}`];
                }
              }
            }
          }
          // 同步手动状态到排敏状态表（如选择未尝试/观察中/已通过且指定了重点食材）
          if (['untested', 'testing', 'passed'].includes(draft.stageStatus) && draft.focusFood) {
            const auto = statuses[draft.focusFood]?.auto;
            const overrideVal = auto === draft.stageStatus ? null : draft.stageStatus;
            patches.push({ path: ['foodOverrides', draft.focusFood], value: overrideVal });
          }
          await patchMany(patches);
          state.editingGroupIdx = null;
          state.rowDraft = null;
          toast('已保存并同步到今日与计划页');
          render();
        } },
      })));
}

// ---------------- 计划页（原进度页升级） ----------------
function renderProgress() {
  const statuses = foodStatuses();
  const n = dayNum(state.date);
  const start = settings().startDate;
  const itemsText = (items) => (items && items.length ? items.map((i) => foodName(i.food)).join(' + ') : '—');
  const checks = runSevenDayCheck(state.date);
  const { totalDays, groups, plannedFoods, firstEffectiveDay } = buildEffectiveSchedule(start, statuses);
  const isManual = state.planMode === 'manual';

  const modeSwitch = el('div', { class: 'mode-switch' },
    chip('随调整同步', !isManual, () => { state.planMode = 'sync'; state.editingGroupIdx = null; state.rowDraft = null; render(); }, 'small'),
    chip('手动调整', isManual, () => {
      if (!start) { toast('请先在“设置”页设置计划第 1 天', 'err'); return; }
      state.planMode = 'manual';
      render();
    }, 'small'));

  const tableRows = [];
  groups.forEach((g, idx) => {
    const nf = g.newFoods[0];
    const isRotation = g.primaryStatus === 'rotation' || !g.newFoods.length;
    const rowEl = el('div', {
      class: `plan-row ${n >= g.from && n <= g.to ? 'current' : ''} ${isManual ? 'manual' : ''}`,
      on: isManual ? {} : { click: () => {
        if (start) state.date = addDays(start, g.from - 1);
        state.tab = 'today';
        state.editingPlan = false;
        state.editFoods = null;
        render();
      } },
    },
    el('div', { class: 'plan-days' },
      el('strong', { text: g.from === g.to ? `第 ${g.from} 日` : `${g.from}–${g.to} 日` }),
      start ? el('span', { class: 'muted small', text: g.from === g.to ? addDays(start, g.from - 1).slice(5) : `${addDays(start, g.from - 1).slice(5)}~${addDays(start, g.to - 1).slice(5)}` }) : null,
      g.hasAdjusted ? el('span', { class: 'badge parent', text: g.allAdjusted ? '家长调整' : '含家长调整' }) : null),
    el('div', { class: 'plan-body' },
      el('div', { class: 'hero-line' },
        !isRotation
          ? g.newFoods.map((id) => el('span', { class: 'badge new', text: foodName(id) }))
          : el('span', { class: 'badge', text: '巩固轮换' }),
        !isRotation && nf ? el('span', { class: `status ${g.primaryStatus}`, text: STATUS_LABEL[g.primaryStatus] }) : null,
        isManual ? el('span', { class: 'row-actions' },
          el('button', {
            type: 'button', class: 'btn ghost small', text: '编辑',
            on: { click: () => { startRowEdit(g, idx, start); render(); } },
          }),
          g.hasAdjusted ? el('button', {
            type: 'button', class: 'btn link small danger-text', text: '恢复默认',
            on: { click: (e) => confirmButton(e.currentTarget, async () => {
              const patches = [];
              for (let d = g.from; d <= g.to; d += 1) {
                const ds = addDays(start, d - 1);
                for (const mk of MEAL_KEYS) {
                  if (parentPlan(ds, mk)) {
                    patches.push({ path: ['plans', ds, mk], value: null });
                    delete state.drafts[`${ds}|${mk}`];
                  }
                }
              }
              if (patches.length) await patchMany(patches);
              state.editingGroupIdx = null;
              state.rowDraft = null;
              toast('已恢复该阶段系统建议'); render();
            }) },
          }) : null) : null),
      ...orderedMealKeys().map((mk) => {
        if (mk !== 'main' && !g.meals[mk].length) return null;
        return el('div', { class: `small ${mk === 'main' ? '' : 'muted'}` , text: `${MEALS[mk].short}（${mealTime(mk)}）：${itemsText(g.meals[mk])}` });
      })));
    tableRows.push(rowEl);
    if (isManual && state.editingGroupIdx === idx && state.rowDraft) {
      tableRows.push(renderRowEditor(start, statuses));
    }
  });

  const blocks = activeBlocks();
  const tpl = getTemplate(activeTemplateId());
  const initialTol = activeToleratedSet();
  const table = groups.length
    ? el('div', { class: 'plan-table' }, tableRows)
    : el('p', { class: 'muted small', text: '当前还没有排期。切换到右上角「手动调整」，点击「+ 新增日期段安排」即可自由编排。' });

  const mealText = (m) => (m ? [m.cereal ? `${m.cereal.g}g ${foodName(m.cereal.food)}` : null, ...(m.items || []).map(foodName)].filter(Boolean).join(' + ') : '—');
  const origTable = blocks.length ? el('details', { class: 'more orig-sys' },
    el('summary', { text: `查看原始模板（${tpl.name}，未调整前对照）` }),
    el('div', { class: 'plan-table' }, blocks.map((b) => {
      const nfObj = blockNewFood(b);
      return el('div', { class: 'plan-row' },
        el('div', { class: 'plan-days' }, el('strong', { text: `${b.from}–${b.to} 日` })),
        el('div', { class: 'plan-body' },
          nfObj ? el('span', { class: 'badge', text: foodName(nfObj.food) }) : null,
          el('div', { class: 'small', text: `主餐：${mealText(b.main)}` }),
          b.second ? el('div', { class: 'small muted', text: `第二餐：${mealText(b.second)}` }) : null,
          b.fruit ? el('div', { class: 'small muted', text: `水果：${mealText(b.fruit)}` }) : null));
    }))) : null;

  // 食材排敏状态展示：系统计划内 + 初始耐受 + 家长计划涉及 + 自定义食材 + 已有实际记录的食材
  const foods = allFoods();
  const statusIds = Object.keys(foods).filter((id) => (
    (blocks.length > 0 && foods[id].inPlan) || initialTol.has(id) || plannedFoods.has(id) || isCustomFood(id) || (statuses[id]?.dates?.size > 0)
  ));
  const grid = statusIds.length ? el('div', { class: 'status-grid' }, statusIds.map((id) => {
    const f = foods[id];
    const s = statuses[id] || { status: 'untested', okDays: 0 };
    const select = el('select', {
      'aria-label': `${f.name} 手动标记`,
      on: { change: async (e) => { await patch(['foodOverrides', id], e.target.value || null); toast('已更新'); render(); } },
    },
    el('option', { value: '', text: '自动判断' }),
    el('option', { value: 'passed', text: '标记已通过' }),
    el('option', { value: 'testing', text: '标记观察中' }),
    el('option', { value: 'untested', text: '标记未尝试' }),
    el('option', { value: 'watch', text: '标记需关注' }),
    el('option', { value: 'paused', text: '标记暂停' }));
    select.value = (state.data.foodOverrides || {})[id] || '';
    const subText = initialTol.has(id)
      ? '计划前已标注耐受'
      : s.dates?.size > 0
        ? `已记录 ${s.dates.size} 天`
        : firstEffectiveDay[id]
          ? `计划第 ${firstEffectiveDay[id]} 天引入`
          : '家长计划添加';
    return el('div', { class: `status-card ${s.status}` },
      el('div', { class: 'food-name', text: f.name }),
      f.allergen ? el('div', { class: 'badge allergen', text: f.allergen }) : null,
      el('div', { class: `status ${s.status}`, text: s.status === 'testing' ? `观察中 ${s.okDays}/3 天` : STATUS_LABEL[s.status] }),
      el('div', { class: 'muted small', text: subText }),
      select);
  })) : el('p', { class: 'muted small', text: '暂无待跟踪食材。添加计划或记录后会自动显示在这里。' });

  const overviewTitle = totalDays > 0 ? `${totalDays} 天生效计划总览` : '自定义计划总览';
  return [
    card('未来 7 天计划自检', { badge: `基准 ${fmtDate(state.date).split(' ')[0]}`, badgeClass: 'sys' },
      el('ul', { class: 'check-list' }, checks.map((c) => el('li', { class: `check-item ${c.ok ? 'ok' : 'warn'}`, text: c.text })))),
    renderPromptBuilder(),
    card(overviewTitle, { action: modeSwitch },
      el('p', { class: 'muted small', text: isManual ? '手动调整模式：可编辑每栏的食材、状态标记和日期范围，保存后与“今日”页实时同步。' : '随调整同步模式：点击任意阶段可跳转查看或修改；切到右上角「手动调整」可直接编排各阶段。' }),
      isManual ? el('div', { class: 'manual-toolbar' },
        el('button', {
          type: 'button', class: 'btn primary small', text: '+ 新增日期段安排',
          on: { click: () => { startRowEdit(null, 'new', start); render(); } },
        })) : null,
      isManual && state.editingGroupIdx === 'new' && state.rowDraft ? renderRowEditor(start, statuses) : null,
      table,
      origTable),
    card('食材排敏状态', {},
      el('p', { class: 'muted small', text: '包含当前生效计划与已记录的全部食材。记满 3 天无反应自动标为“已通过”，也可手动标记。' }),
      grid),
  ];
}

// ---------------- 食材库页 ----------------
function renderLibrary() {
  const foods = allFoods();
  const statuses = foodStatuses();
  const cats = ['全部', ...FOOD_CATEGORIES, '自定义'];
  const total = Object.keys(foods).length;

  const countBadge = el('span', { class: 'badge sys', text: `共 ${total} 种` });
  const listBox = el('div', { class: 'lib-grid' });

  const buildCards = () => {
    const q = state.libQuery.trim().toLowerCase();
    const list = Object.entries(foods).filter(([id, f]) => {
      if (state.libCat === '自定义' && !isCustomFood(id)) return false;
      if (state.libCat !== '全部' && state.libCat !== '自定义' && f.category !== state.libCat) return false;
      if (q) {
        const hay = [
          f.name, f.category, f.allergen || '',
          Array.isArray(f.nutrients) ? f.nutrients.join(' ') : '',
          f.prep || '', f.storage || '', f.pairing || '', f.tip || '',
        ].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (q) {
      list.sort(([, a], [, b]) => Number(b.name.toLowerCase().includes(q)) - Number(a.name.toLowerCase().includes(q)));
    }

    countBadge.textContent = list.length === total && state.libCat === '全部' && !q
      ? `共 ${total} 种`
      : `显示 ${list.length} / 共 ${total} 种`;

    if (!list.length) {
      listBox.replaceChildren(el('div', { class: 'card' }, el('p', { class: 'muted center', text: '没有匹配的食材。' })));
      return;
    }

    listBox.replaceChildren(...list.map(([id, f]) => {
      const st = statuses[id]?.status || 'untested';
      return el('div', { class: 'lib-card' },
        el('div', { class: 'lib-head' },
          el('span', { class: 'food-name', text: f.name }),
          el('span', { class: 'badge', text: f.category }),
          f.minMonths ? el('span', { class: 'badge age', text: `${f.minMonths}m+` }) : null,
          f.allergen ? el('span', { class: 'badge allergen', text: f.allergen }) : null,
          f.freezable ? el('span', { class: 'badge sys', text: f.batchDays === 6 ? '可冻 6 天' : '可冻 3 天' }) : null,
          isCustomFood(id) ? el('span', { class: 'badge parent', text: '自定义' }) : null,
          el('span', { class: `badge ${st === 'passed' ? 'done' : st === 'watch' ? 'watch' : ''}`, text: STATUS_LABEL[st] })),
        Array.isArray(f.nutrients) && f.nutrients.length
          ? el('div', { class: 'tag-row' }, f.nutrients.map((t) => el('span', { class: 'tag', text: t })))
          : null,
        (f.raw || f.defaultDose)
          ? el('div', { class: 'lib-meta', text: [f.raw ? `生重参考：${f.raw}` : null, f.defaultDose ? `当顿份量：${f.defaultDose}` : null].filter(Boolean).join(' · ') })
          : null,
        f.quick ? el('div', { class: 'small', text: `快手备餐：${f.quick}` }) : null,
        f.prep ? el('div', { class: 'small', text: `详细做法：${f.prep}` }) : null,
        f.storage ? el('div', { class: 'small', text: `保存与复热：${f.storage}` }) : null,
        f.pairing ? el('div', { class: 'small', text: `搭配建议：${f.pairing}` }) : null,
        f.tip ? el('div', { class: 'muted small', text: `安全要点：${f.tip}` }) : null,
        isCustomFood(id) ? el('div', { class: 'row-btns' },
          el('button', {
            type: 'button', class: 'btn ghost small danger-text', text: '删除自定义食材',
            on: { click: (e) => confirmButton(e.currentTarget, async () => {
              await patch(['customFoods', id], null);
              toast('已删除自定义食材'); render();
            }) },
          })) : null);
    }));
  };

  buildCards();

  const searchInput = el('input', {
    type: 'text', class: 'search-input', maxlength: '30', placeholder: '搜索食材、营养或关键字（如：燕麦、补铁、低砷、高钙、通便）',
    value: state.libQuery,
    on: { input: (e) => { state.libQuery = e.target.value; buildCards(); } },
  });

  return [
    card('辅食信息库', {
      badgeNode: countBadge,
      action: el('button', {
        type: 'button', class: 'btn primary small', text: state.showAddFood ? '收起表单' : '+ 添加食材',
        on: { click: () => { state.showAddFood = !state.showAddFood; render(); } },
      }),
    },
    el('p', { class: 'muted small', text: '内置常见 6–8 月龄独立食材的月龄建议、核心营养、做法、保存/复热规范与搭配；自定义食材可直接用于“家长计划”和“实际记录”。' }),
    searchInput,
    el('div', { class: 'cat-filter' }, cats.map((c) => chip(c, state.libCat === c, () => { state.libCat = c; render(); }, 'small')))),
    state.showAddFood ? renderAddFoodForm() : null,
    listBox,
  ].filter(Boolean);
}

function renderAddFoodForm() {
  const nameIn = el('input', { type: 'text', maxlength: '30', placeholder: '例如：鳕鱼豆腐羹 / 南瓜小米糊' });
  const catSel = el('select', {}, FOOD_CATEGORIES.map((c) => el('option', { value: c, text: c })));
  const doseIn = el('input', { type: 'text', maxlength: '60', placeholder: '例如：10–15g（约 2 勺）' });
  const rawIn = el('input', { type: 'text', maxlength: '40', placeholder: '例如：15–20g' });
  const allergenIn = el('input', { type: 'text', maxlength: '30', placeholder: '可选，如：甲壳类 / 坚果' });
  const freezeCb = el('input', { type: 'checkbox' });
  const quickIn = el('input', { type: 'text', maxlength: '200', placeholder: '简短操作步骤（在“今日”页直接显示）' });
  const prepIn = el('textarea', { rows: '2', maxlength: '400', placeholder: '详细处理与蒸煮方法' });
  const tipIn = el('textarea', { rows: '2', maxlength: '400', placeholder: '营养价值、高敏或窒息安全要点' });

  return card('添加自定义食材', { badge: '保存到本地', badgeClass: 'parent' },
    el('div', { class: 'grid-2' },
      el('label', { class: 'field' }, el('span', { text: '食材名称 *' }), nameIn),
      el('label', { class: 'field' }, el('span', { text: '所属分类 *' }), catSel)),
    el('div', { class: 'grid-2' },
      el('label', { class: 'field' }, el('span', { text: '默认当顿份量' }), doseIn),
      el('label', { class: 'field' }, el('span', { text: '单日生重参考' }), rawIn)),
    el('label', { class: 'field' }, el('span', { text: '过敏原标注（可选）' }), allergenIn),
    el('label', { class: 'check-inline' }, freezeCb, el('span', { text: '支持做多天份分装冷冻' })),
    el('label', { class: 'field' }, el('span', { text: '快手步骤' }), quickIn),
    el('label', { class: 'field' }, el('span', { text: '详细做法' }), prepIn),
    el('label', { class: 'field' }, el('span', { text: '安全与营养要点' }), tipIn),
    el('div', { class: 'row-btns' },
      el('button', { type: 'button', class: 'btn ghost', text: '取消', on: { click: () => { state.showAddFood = false; render(); } } }),
      el('button', {
        type: 'button', class: 'btn primary', text: '保存到食材库',
        on: { click: async () => {
          const name = nameIn.value.trim();
          if (!name) { toast('请填写食材名称', 'err'); return; }
          const id = `c_${Date.now().toString(36)}`;
          const obj = {
            name: name.slice(0, 30),
            category: catSel.value,
            freezable: freezeCb.checked,
            defaultDose: doseIn.value.trim().slice(0, 60) || '10–15g',
            raw: rawIn.value.trim().slice(0, 40),
            allergen: allergenIn.value.trim().slice(0, 30),
            quick: quickIn.value.trim().slice(0, 200),
            prep: prepIn.value.trim().slice(0, 400),
            tip: tipIn.value.trim().slice(0, 400),
          };
          await patch(['customFoods', id], obj);
          state.showAddFood = false;
          toast(`已添加「${obj.name}」到食材库`);
          render();
        } },
      })));
}

// ---------------- 设置 ----------------
function renderSettings() {
  const s = settings();
  const tplId = activeTemplateId();
  const templates = getTemplates();
  const initialTol = activeToleratedSet();
  const allBuiltin = getBuiltinFoods();
  const mode = activeFeedingMode();
  const slots = activeMilkSlots();
  const range = activeMilkRange();
  const isLocalLike = store && (store.getMode() === 'demo' || store.getMode() === 'local');

  const nameInput = el('input', { type: 'text', maxlength: '20', value: s.babyName || '宝宝' });
  const dateInput = el('input', { type: 'date', value: s.startDate || state.date });
  const mainTimeIn = el('input', { type: 'time', value: mealTime('main'), 'aria-label': '主餐默认时间' });
  const fruitTimeIn = el('input', { type: 'time', value: mealTime('fruit'), 'aria-label': '水果默认时间' });
  const secondTimeIn = el('input', { type: 'time', value: mealTime('second'), 'aria-label': '第二餐默认时间' });
  const lowIn = el('input', { type: 'number', inputmode: 'numeric', min: '0', max: '3000', step: '50', value: range.low, 'aria-label': '参考奶量下限 ml' });
  const highIn = el('input', { type: 'number', inputmode: 'numeric', min: '0', max: '3000', step: '50', value: range.high, 'aria-label': '参考奶量上限 ml' });
  const newSlotIn = el('input', { type: 'time', 'aria-label': '新增默认奶点时间' });

  const quickFoods = ['rice', 'oat', 'carrot', 'pumpkin', 'beef', 'broccoli', 'spinach', 'egg', 'peanut', 'tofu', 'fish', 'sesame', 'noodle', 'avocado', 'apple', 'pear'];
  const tolIds = [...new Set([...quickFoods.filter((id) => allBuiltin[id]), ...initialTol])];

  const shift = async (d) => {
    if (!s.startDate) return;
    await patch(['settings'], { ...s, startDate: addDays(s.startDate, d) });
    toast(d > 0 ? '计划已整体顺延 1 天' : '计划已提前 1 天'); render();
  };

  const dataCardNote = isLocalLike
    ? '当前数据保存在你的浏览器本地存储（不上传服务器）。建议定期导出 JSON 备份，以便换机或导入自托管服务。'
    : '所有数据保存在服务器本地数据文件（如 data/feeding.json，不纳入 Git）。可定期导出 JSON 备份。';

  return [
    card('基本设置', {},
      el('label', { class: 'field' }, el('span', { text: '宝宝昵称（显示为“<昵称>辅食”，建议用小名）' }), nameInput),
      el('label', { class: 'field' }, el('span', { text: '计划第 1 天' }), dateInput),
      el('div', { class: 'row-btns' },
        el('button', {
          type: 'button', class: 'btn primary', text: '保存',
          on: { click: async () => {
            if (!dateInput.value) { toast('请选择日期', 'err'); return; }
            await patch(['settings'], { ...settings(), babyName: nameInput.value.trim().slice(0, 20) || '宝宝', startDate: dateInput.value });
            toast('设置已保存'); render();
          } },
        }))),
    card('计划模板与初始已耐受食材', { badge: getTemplate(tplId).name, badgeClass: 'sys' },
      el('p', { class: 'muted small', text: '切换模板仅改变未手动调整日期的系统建议，不会改动任何已保存的家长计划与实际记录。' }),
      el('div', { class: 'tpl-grid' }, Object.values(templates).map((t) => el('button', {
        type: 'button',
        class: `tpl-card ${tplId === t.id ? 'on' : ''}`,
        on: { click: async () => {
          await patch(['settings'], { ...settings(), planTemplate: t.id });
          toast(`已切换至「${t.name}」`); render();
        } },
      },
      el('strong', { text: `${t.name}${t.isExternal ? '（外置）' : ''}` }),
      el('span', { text: t.desc || '' })))),
      el('div', { class: 'field-label', text: '开始前已耐受的食材（点击切换，不覆盖已有异常记录）' }),
      el('div', { class: 'chips' }, tolIds.map((id) => chip(foodName(id), initialTol.has(id), async () => {
        const nextSet = new Set(initialTol);
        if (nextSet.has(id)) nextSet.delete(id); else nextSet.add(id);
        await patch(['settings'], { ...settings(), toleratedFoods: [...nextSet] });
        toast('已更新初始耐受食材'); render();
      }, 'small')))),
    card('喂养方式与奶量配置', { badge: '可自定义', badgeClass: 'sys' },
      el('div', { class: 'chips' }, FEEDING_MODE_OPTIONS.map(([k, l]) => chip(l, mode === k, async () => {
        await patch(['settings'], { ...settings(), feedingMode: k });
        toast('喂养方式已更新'); render();
      }, 'small'))),
      (mode === 'formula' || mode === 'mixed') ? el('div', {},
        el('div', { class: 'field-label', text: '默认瓶喂奶点' }),
        el('div', { class: 'slot-chips' }, slots.map((t) => el('span', { class: 'slot-chip' },
          t,
          el('button', {
            type: 'button', 'aria-label': `删除 ${t}`, text: '×',
            on: { click: async () => {
              const next = slots.filter((x) => x !== t);
              await patch(['settings'], { ...settings(), milkSlots: next.length ? next : undefined });
              render();
            } },
          })))),
        el('div', { class: 'field-row' },
          newSlotIn,
          el('button', {
            type: 'button', class: 'btn ghost small', text: '+ 添加奶点',
            on: { click: async () => {
              if (!newSlotIn.value) { toast('请先选择时间', 'err'); return; }
              const next = [...new Set([...slots, newSlotIn.value])].sort();
              if (next.length > 12) { toast('最多 12 个默认奶点', 'err'); return; }
              await patch(['settings'], { ...settings(), milkSlots: next });
              toast('已添加奶点'); render();
            } },
          })),
        el('div', { class: 'grid-2' },
          el('label', { class: 'field' }, el('span', { text: '每日参考下限（ml）' }), lowIn),
          el('label', { class: 'field' }, el('span', { text: '每日参考上限（ml）' }), highIn)),
        el('div', { class: 'row-btns' },
          el('button', {
            type: 'button', class: 'btn ghost small', text: '恢复默认奶量配置',
            on: { click: async () => {
              const next = { ...settings() };
              delete next.milkSlots;
              delete next.milkRange;
              await patch(['settings'], next);
              toast('已恢复默认奶量配置'); render();
            } },
          }),
          el('button', {
            type: 'button', class: 'btn primary small', text: '保存奶量区间',
            on: { click: async () => {
              const low = Math.max(0, Math.min(3000, Math.round(Number(lowIn.value) || 0)));
              const high = Math.max(low, Math.min(3000, Math.round(Number(highIn.value) || low)));
              await patch(['settings'], { ...settings(), milkRange: { low, high } });
              toast('参考区间已保存'); render();
            } },
          }))) : el('p', { class: 'muted small', text: '母乳亲喂模式下，「今日」页将按次数和可选时长记录，不强求输入毫升数。' })),
    card('餐次时间', { badge: '可自定义', badgeClass: 'sys' },
      el('p', { class: 'muted small', text: '默认时间：主餐 10:00、水果 14:30、第二餐 17:30。修改后“今日”与“计划”页按时间先后排序显示。' }),
      el('div', { class: 'time-grid' },
        el('label', { class: 'field' }, el('span', { text: '主餐' }), mainTimeIn),
        el('label', { class: 'field' }, el('span', { text: '水果' }), fruitTimeIn),
        el('label', { class: 'field' }, el('span', { text: '第二餐' }), secondTimeIn)),
      el('div', { class: 'row-btns' },
        el('button', {
          type: 'button', class: 'btn ghost small', text: '恢复默认 (10:00 / 14:30 / 17:30)',
          on: { click: async () => {
            const next = { ...settings() };
            delete next.mealTimes;
            await patch(['settings'], next);
            toast('已恢复默认餐次时间'); render();
          } },
        }),
        el('button', {
          type: 'button', class: 'btn primary', text: '保存时间',
          on: { click: async () => {
            const mealTimes = {
              main: mainTimeIn.value || MEALS.main.time,
              fruit: fruitTimeIn.value || MEALS.fruit.time,
              second: secondTimeIn.value || MEALS.second.time,
            };
            await patch(['settings'], { ...settings(), mealTimes });
            toast('餐次时间已保存'); render();
          } },
        }))),
    card('计划顺延', {},
      el('p', { class: 'muted small', text: '宝宝生病、出现反应需暂停或外出时，可把整个计划往后挪。已填写的实际记录按日期保存，不受影响。' }),
      el('div', { class: 'row-btns' },
        el('button', { type: 'button', class: 'btn ghost', text: '提前 1 天', on: { click: () => shift(-1) } }),
        el('button', { type: 'button', class: 'btn primary', text: '整体顺延 1 天', on: { click: () => shift(1) } }))),
    renderPromptBuilder(),
    card('数据备份与恢复', {},
      el('p', { class: 'muted small', text: dataCardNote }),
      el('div', { class: 'row-btns' },
        createImportTrigger('导入 JSON 备份'),
        el('button', { type: 'button', class: 'btn ghost', text: '导出 JSON 备份', on: { click: exportData } }),
        isLocalLike ? el('button', {
          type: 'button', class: 'btn ghost small', text: '加载虚构演示数据',
          on: { click: (e) => confirmButton(e.currentTarget, async () => { await loadDemoDataset(); }) },
        }) : null,
        isLocalLike ? el('button', {
          type: 'button', class: 'btn ghost small danger-text', text: '清空本地数据',
          on: { click: (e) => confirmButton(e.currentTarget, async () => {
            await store.clearLocalData();
            state.data = await store.loadData();
            state.drafts = {};
            state.importPreview = null;
            toast('已清空浏览器本地数据');
            render();
          }) },
        }) : null),
      renderImportPreview()),
    store?.isAuthRequired() ? card('访问安全', {},
      el('p', { class: 'muted small', text: '当前服务已开启家庭访问口令保护。退出后将清空所有活跃会话。' }),
      el('div', { class: 'row-btns' },
        el('button', {
          type: 'button', class: 'btn ghost danger-text', text: '退出登录',
          on: { click: async () => {
            await store.logout();
            state.data = null;
            window.location.reload();
          } },
        }))) : null,
    card('权威来源与适用条件', {}, renderSources()),
  ].filter(Boolean);
}

// ---------------- 启动 ----------------
function bindChrome() {
  const go = (d) => {
    state.date = d;
    state.calOpen = false;
    state.editingPlan = false;
    state.editFoods = null;
    state.editingGroupIdx = null;
    state.rowDraft = null;
    render();
  };
  document.getElementById('prevWeek').addEventListener('click', () => go(addDays(state.date, -7)));
  document.getElementById('nextWeek').addEventListener('click', () => go(addDays(state.date, 7)));
  const calBtn = document.getElementById('calToggle');
  calBtn.replaceChildren(createCalendarIcon());
  calBtn.addEventListener('click', () => {
    state.calOpen = !state.calOpen;
    if (state.calOpen) state.calMonth = state.date.slice(0, 7);
    renderCalendarPopover();
  });
  document.getElementById('calOverlay').addEventListener('click', (e) => {
    if (e.target.id === 'calOverlay') { state.calOpen = false; renderCalendarPopover(); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.calOpen) { state.calOpen = false; renderCalendarPopover(); }
  });
  document.getElementById('todayBtn').addEventListener('click', () => {
    state.date = todayStr();
    state.meal = defaultMealForDate(state.date);
    state.calOpen = false;
    state.editingPlan = false;
    state.editFoods = null;
    render();
  });
  for (const t of document.querySelectorAll('.tab')) {
    t.addEventListener('click', () => {
      state.tab = t.dataset.tab;
      state.calOpen = false;
      state.editingPlan = false;
      state.editFoods = null;
      state.editingGroupIdx = null;
      state.rowDraft = null;
      render();
      window.scrollTo(0, 0);
    });
  }
}

(async function init() {
  bindChrome();
  try {
    store = await initStorage();
    registerExternalPlan(store.getExternalPlan());
    if (store.getMode() === 'server' && store.isAuthRequired() && !store.isAuthenticated()) {
      render();
      return;
    }
    await loadData();
    state.meal = defaultMealForDate(state.date);
    render();
  } catch (err) {
    if (err?.code === 'AUTH_REQUIRED') {
      state.data = null;
      render();
      return;
    }
    document.getElementById('app').replaceChildren(
      el('p', { class: 'alert danger', text: err?.message || '无法读取数据，请确认服务已启动（python3 server.py）。' }),
    );
  }
})();
