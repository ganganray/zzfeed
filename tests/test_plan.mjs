import test from 'node:test';
import assert from 'node:assert/strict';

import {
  FOODS,
  DEFAULT_TEMPLATE,
  LEGACY_TEMPLATE,
  blocksFor,
  planDaysFor,
  blockNewFood,
  suggestion,
  resolveTemplateId,
  resolveInitialTolerated,
  registerExternalPlan,
  getBuiltinFoods,
  getTemplates,
  buildDemoData,
} from '../static/plan.js';
import {
  validateAndNormalizeData,
  applyPatchToData,
} from '../static/storage.js';

test('FOODS has no hardcoded tolerated flags', () => {
  assert.equal(FOODS.rice.tolerated, undefined);
  assert.equal(FOODS.carrot.tolerated, undefined);
  assert.ok(Object.keys(FOODS).length >= 55);
});

test('beginner_6m starts from scratch with no 3-day new-food conflict', () => {
  assert.equal(DEFAULT_TEMPLATE, 'beginner_6m');
  assert.equal(planDaysFor('beginner_6m'), 43);
  const blocks = blocksFor('beginner_6m');
  assert.equal(blocks[0].main.newFood, 'rice');
  const day1 = suggestion(1, 'main', 'beginner_6m');
  assert.equal(day1.items[0].food, 'rice');
  assert.match(day1.items[0].amount, /5g/);

  // 确认每个阶段的 newFood 间隔 >= 3 天
  const introDays = [];
  for (const b of blocks) {
    const nf = blockNewFood(b);
    if (nf) introDays.push({ from: b.from, food: nf.food });
  }
  for (let i = 1; i < introDays.length; i += 1) {
    assert.ok(
      introDays[i].from - introDays[i - 1].from >= 3,
      `Conflict between ${introDays[i - 1].food} and ${introDays[i].food}`,
    );
  }
});

test('legacy data compatibility defaults to classic_37d and rice/carrot', () => {
  const legacySettings = { babyName: '小宝', startDate: '2026-11-01' };
  assert.equal(resolveTemplateId(legacySettings), LEGACY_TEMPLATE);
  const tol = resolveInitialTolerated(legacySettings);
  assert.ok(tol.has('rice'));
  assert.ok(tol.has('carrot'));
  assert.equal(planDaysFor('classic_37d'), 37);

  const newSettings = { babyName: '小宝', startDate: '2026-12-01', planTemplate: 'beginner_6m', toleratedFoods: [] };
  assert.equal(resolveTemplateId(newSettings), 'beginner_6m');
  assert.equal(resolveInitialTolerated(newSettings).size, 0);
});

test('blank template returns null suggestions cleanly', () => {
  assert.equal(planDaysFor('blank'), 0);
  assert.equal(blocksFor('blank').length, 0);
  assert.equal(suggestion(1, 'main', 'blank'), null);
});

test('registerExternalPlan merges foods and templates', () => {
  registerExternalPlan({
    foods: { ext_test: { name: '测试外置食材', category: '蔬菜', defaultDose: '10g' } },
    templates: {
      ext_tpl: {
        name: '外置示例模板',
        desc: '仅用于单元测试',
        days: 3,
        blocks: [{ from: 1, to: 3, title: '测试', main: { cereal: null, items: ['ext_test'], newFood: 'ext_test' } }],
      },
    },
  });
  assert.ok(getBuiltinFoods().ext_test);
  assert.ok(getTemplates().ext_tpl);
  assert.equal(suggestion(1, 'main', 'ext_tpl').items[0].food, 'ext_test');
  registerExternalPlan(null);
  assert.equal(getBuiltinFoods().ext_test, undefined);
});

test('buildDemoData generates valid fictional dataset', () => {
  const demo = buildDemoData('2026-12-24');
  const normalized = validateAndNormalizeData(demo);
  assert.equal(normalized.settings.babyName, '小豆包');
  assert.equal(Object.keys(normalized.records).length, 12);
  assert.equal(Object.keys(normalized.plans).length, 1);
  assert.ok(normalized.customFoods.c_demo_millet);
});

test('applyPatchToData cleans empty containers', () => {
  const data = { version: 1, settings: {}, plans: { '2026-12-01': { main: { items: [] } } }, records: {}, foodOverrides: {}, customFoods: {} };
  applyPatchToData(data, ['plans', '2026-12-01', 'main'], null);
  assert.equal(data.plans['2026-12-01'], undefined);

  applyPatchToData(data, ['records', '2026-12-01', 'meals', 'main'], { eaten: ['rice'] });
  assert.ok(data.records['2026-12-01'].meals.main);
  applyPatchToData(data, ['records', '2026-12-01', 'meals', 'main'], null);
  assert.equal(data.records['2026-12-01'], undefined);
});
