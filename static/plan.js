// zzfeed · 多模板辅食计划引擎与辅食信息库（系统建议数据）。
// 循证来源：AAP / CDC / NIAID / FDA / EFSA / NHS / USDA 公开指南。
// 这里只描述“系统建议”与内置“辅食信息库”；家长计划、自定义食材与实际记录保存在本地存储或服务器端 JSON 中。

export const PLAN_DAYS = 37;
export const DEFAULT_TEMPLATE = 'beginner_6m';
export const LEGACY_TEMPLATE = 'classic_37d';
export const LEGACY_TOLERATED = ['rice', 'carrot'];
export const DEFAULT_FEEDING_MODE = 'formula';

export const MILK_SLOTS = ['02:00', '07:30', '11:30', '15:30', '19:00'];
export const MILK_RANGE = { low: 700, high: 900 };

export const MEALS = {
  main: { label: '10:00 主餐', short: '主餐', time: '10:00', desc: '排敏 + 营养，新食材优先放在这一顿' },
  fruit: { label: '14:30 水果', short: '水果', time: '14:30', desc: '低甜水果加餐，新水果错开上午高敏原引入' },
  second: { label: '17:30 第二餐', short: '第二餐', time: '17:30', desc: '仅用已排敏通过的咸口食材' },
};

export const FOOD_CATEGORIES = ['谷物', '红肉', '禽肉', '鱼虾', '高敏原', '蔬菜', '水果', '脂肪'];

export const LEGACY_FOOD_NAMES = {};

// freezable：支持分装冷冻；batchDays：推荐一次制作的天数（肉/鱼按 6 天，蔬果按 3 天）
export const FOODS = {
  // ---------------- 计划内食材 ----------------
  rice: {
    name: '高铁大米粉', category: '谷物', inPlan: true, minMonths: 6,
    nutrients: ['强化铁', '易消化'],
    raw: '8–10g 干粉', defaultDose: '8–10g 干粉 + 45–50ml 温开水',
    quick: '40–50℃ 温开水按约 1:5 冲调成酸奶般浓稠',
    prep: '粉水比约 1:5（8g 粉配 40–45ml 水；10g 粉配 45–50ml 水），40–50℃ 温开水冲调成酸奶般浓稠、勺子倾斜缓慢滑落。',
    storage: '干粉密封阴凉避光保存，开封后建议 1 个月内吃完；冲调后当顿吃完，剩余不留存。',
    pairing: '搭配红肉泥与富含维 C 的西兰花/番茄泥可提升铁吸收；建议与燕麦粉、细面条、小米等低砷主食轮换。',
    tip: '选强化铁（Iron Fortified）单一谷物，不加糖盐。后续加入婴儿细面条轮换，长期建议搭配燕麦、小米、红薯等低无机砷主食，减少单一米制品摄入（FDA Closer to Zero / AAP）。',
  },
  carrot: {
    name: '胡萝卜泥', category: '蔬菜', inPlan: true, freezable: true, batchDays: 3, minMonths: 6,
    nutrients: ['β-胡萝卜素', '温和微甜'],
    raw: '15–20g', defaultDose: '10–15g（约 2–3 婴儿平勺）',
    quick: '取 1 格冰格泥彻底蒸热',
    prep: '去皮切薄片蒸 15 分钟，加 10ml 温水打泥。',
    storage: '冷藏最多 24–48 小时；分装冰格冷冻可存 1 个月，建议按 3 天份现做现冻，蒸透后晾温食用。',
    pairing: 'β-胡萝卜素为脂溶性，与牛肉、鱼泥或几滴橄榄油/牛油果同餐更易吸收。',
    tip: '富含 β-胡萝卜素，过量连吃可能引起暂时性皮肤发黄（胡萝卜素血症），注意与其他蔬菜轮换。',
  },
  beef: {
    name: '牛肉泥', category: '红肉', inPlan: true, freezable: true, batchDays: 6, minMonths: 6,
    nutrients: ['血红素铁', '补锌', '优质蛋白'],
    raw: '15–20g（约 1 麻将块牛里脊）', defaultDose: '10–15g',
    quick: '取 1 格冷冻肉泥冷藏解冻或直接彻底蒸透至中心滚烫（≥74℃）后晾温',
    prep: '逆纹切小丁冷水泡 15 分钟去血水，加 1 片姜蒸/煮 20 分钟；去姜片加 15–20ml 温水打极细泥，分装冰格速冻（全蛋后按 6 天份备餐）。',
    storage: 'USDA/FoodSafety.gov 指出自制肉泥 -18℃ 冷冻可安全保存 1–2 个月（冷藏仅 1–2 天）；每次取 1 格彻底蒸透至 ≥74℃，接触口水的剩餐丢弃不复冻。',
    pairing: '配西兰花、番茄、蓝莓等维 C 食材与高铁米粉，铁吸收率更佳；配胡萝卜/南瓜口感更顺滑。',
    tip: '6 月龄补铁补锌核心食材，优先选瘦牛里脊去筋膜。',
  },
  broccoli: {
    name: '西兰花泥', category: '蔬菜', inPlan: true, freezable: true, batchDays: 3, minMonths: 6,
    nutrients: ['维C', '促铁吸收', '膳食纤维'],
    raw: '15–20g（约 2 小朵嫩蕾）', defaultDose: '10–15g（约 2–3 婴儿平勺）',
    quick: '取 1 格冰格泥彻底蒸热',
    prep: '沸水焯 1 分钟，再蒸 8 分钟，加 10–15ml 温水打泥。',
    storage: '按 3 天份打泥分装冰格速冻（可存 1 个月），取用时彻底蒸热；注意勿过度久煮以免维 C 流失。',
    pairing: '与牛肉、猪里脊、高铁米粉同餐，能显著促进非血红素铁吸收。',
    tip: '尽量只取嫩花蕾部分更易打细；少量宝宝吃十字花科易轻微产气，注意观察即可。',
  },
  spinach: {
    name: '菠菜泥', category: '蔬菜', inPlan: true, freezable: true, batchDays: 3, minMonths: 6,
    nutrients: ['叶酸', '植物铁', '钾'],
    raw: '15–20g（去梗嫩叶）', defaultDose: '10–15g（约 2–3 婴儿平勺）',
    quick: '取 1 格速冻菠菜泥彻底蒸热（或现焯现打，做完立刻吃或立刻速冻）',
    prep: '选新鲜嫩叶洗净去粗梗，沸水焯烫 1–2 分钟后务必倒掉焯菜水（去除大部分水溶性草酸及部分硝酸盐），加 10–15ml 温水打细泥。',
    storage: '做完立即食用或放凉后立刻分装速冻（EFSA/NHS 要求），严禁室温放置或冷藏过夜，不可二次复热。',
    pairing: '搭配牛肉、三文鱼或大米粉，每周吃 2–3 次并与西兰花、胡萝卜、小油菜轮换。',
    tip: '焯水倒掉菜水可大幅减少草酸干扰铁钙吸收；宝宝腹泻或肠胃炎期间暂停食用高硝酸盐叶菜。',
  },
  egg: {
    name: '全蛋泥', category: '高敏原', inPlan: true, allergen: '敏1 · 鸡蛋', minMonths: 6,
    nutrients: ['优质蛋白', '胆碱', '卵磷脂'],
    raw: '1 枚鸡蛋', defaultDose: '1/3–1/2 个全蛋',
    quick: '鸡蛋冷水下锅，沸腾后煮满 10 分钟至全熟，蛋黄 + 蛋白一起压极细，加温水/米糊调匀',
    prep: '冷水下锅沸腾后煮满 10 分钟至彻底全熟；同时取蛋黄 + 蛋白压极细，加少量温水 / 米糊调匀防噎。',
    storage: '建议每顿现煮现压，不冷冻水煮蛋泥（冷冻后蛋白会变硬发橡影响吞咽）；未剥壳熟蛋冷藏不超过 2 天。',
    pairing: '拌入大米粉或燕麦粉中防干噎，也可配胡萝卜泥、番茄泥改善口感。',
    tip: 'AAP 建议不必单吃蛋黄，全蛋一起引入更利于排敏；排敏通过后每周至少维持 2–3 次。',
  },
  peanut: {
    name: '稀释花生酱', category: '高敏原', inPlan: true, allergen: '敏2 · 花生', minMonths: 6,
    nutrients: ['植物蛋白', '不饱和脂肪'],
    raw: '无糖无盐顺滑原味花生酱', defaultDose: '1/2–1 茶匙（温水泄开）',
    quick: '无糖无盐顺滑花生酱用 10–15ml 温水彻底泄开成稀液，再拌入米糊',
    prep: '取纯配料（仅花生、无糖无盐无颗粒）顺滑花生酱，用 10–15ml 温水或配方奶彻底泄开成稀液体，再拌入米糊或果泥。',
    storage: '原罐按包装说明阴凉密封或冷藏保存；泄开后的花生液当顿用完，不留存。',
    pairing: '拌入大米粉、燕麦粉、香蕉泥或酸奶中食用，口味温和易接受。',
    tip: '严禁直接喂粘稠原酱或整颗花生，以防窒息。有严重湿疹或已确诊鸡蛋过敏的宝宝，引入前请先咨询儿科医生（NIAID）。',
  },
  tofu: {
    name: '嫩豆腐泥', category: '高敏原', inPlan: true, allergen: '敏3 · 大豆', minMonths: 6,
    nutrients: ['高钙', '植物蛋白'],
    raw: '15–20g', defaultDose: '15–20g',
    quick: '嫩豆腐 15–20g 沸水焯煮 2–3 分钟，压成细泥',
    prep: '选无添加内酯/南豆腐，沸水焯煮 2–3 分钟杀菌去豆腥，捞出压成细泥。',
    storage: '建议每天现做现吃，不推荐冷冻（冷冻后变成冻豆腐海绵状，宝宝难咀嚼）；盒装未煮豆腐冷藏 1–2 天内用完。',
    pairing: '配西兰花、胡萝卜、鱼泥或细面条口感顺滑，还能同时补钙。',
    tip: '东亚饮食高频大豆过敏原，排敏通过后每周保持 2–3 次巩固耐受。',
  },
  fish: {
    name: '三文鱼泥', category: '高敏原', inPlan: true, allergen: '敏4 · 鱼类', freezable: true, batchDays: 6, minMonths: 6,
    nutrients: ['DHA', 'Omega-3', '优质蛋白'],
    raw: '15–20g（去皮去刺）', defaultDose: '10–15g',
    quick: '取 1 格冷冻三文鱼泥彻底蒸透至中心滚烫（≥74℃）（或现蒸现压）',
    prep: '选新鲜三文鱼去皮去暗红脂肪，仔细摸查拔净细刺，铺姜片蒸 10 分钟至全熟，去姜片用勺背压成极细泥，可按 6 天份速冻分装。',
    storage: '熟鱼泥 -18℃ 冷冻可安全存 1–2 个月（冷藏不超过 24 小时），取用时彻底蒸透 ≥74℃，剩餐丢弃不复冻。',
    pairing: '配西兰花、土豆泥、胡萝卜或米糊；本身富含优质油脂，无需额外滴核桃油。',
    tip: '低汞富脂深海鱼，补充优质蛋白与 DHA / Omega-3（FDA/EPA）；首次引入观察 3 天，通过后每周维持 2–3 次。',
  },
  sesame: {
    name: '稀释白芝麻酱', category: '高敏原', inPlan: true, allergen: '敏5 · 芝麻', minMonths: 6,
    nutrients: ['高钙', '优质脂肪', '铁'],
    raw: '无糖无盐纯白芝麻酱', defaultDose: '1/2 茶匙（温水泄开）',
    quick: '无糖无盐纯芝麻酱用 10ml 温水彻底泄开成稀糊，拌入米糊',
    prep: '取配料仅为白芝麻的无糖无盐纯芝麻酱，用 10ml 温水或配方奶彻底泄开成稀糊，拌入米糊或面糊。',
    storage: '原瓶开封后冷藏或阴凉避光密封保存，防止油脂氧化哈喇；稀释后当顿吃完。',
    pairing: '拌入大米粉、燕麦粉、嫩豆腐泥或面条中，香气浓郁同时高效补钙。',
    tip: '美国 FDA 列为第九大主要食物过敏原，粘稠原酱有呛噎风险，务必泄稀后再喂。',
  },
  noodle: {
    name: '婴儿无盐细面条', category: '高敏原', inPlan: true, allergen: '敏6 · 小麦', minMonths: 6,
    nutrients: ['小麦麸质', '碳水', '低无机砷'],
    raw: '10g 干面条（无盐）', defaultDose: '10g 干面（煮后约 30–40g 面糊）',
    quick: '10g 干面加 150ml 清水煮 8–10 分钟至极软烂，剪极碎或压成稠糊',
    prep: '加 150ml 清水煮 8–10 分钟至极软烂（看配料表确认含铁更佳、钠含量接近 0），捞出用辅食剪剪极碎或压成稠糊。',
    storage: '面条煮熟放久易坨，建议现煮现吃；可提前配好冷冻肉菜泥砖，煮好面条直接拌入融化。',
    pairing: '拌牛肉泥、鱼泥、番茄泥或嫩豆腐泥，提供铁与维 C 同时练习咀嚼吞咽。',
    tip: '引入小麦麸质并有效分担单一米制品的无机砷暴露，同时帮助过渡到“带微小软颗粒”的 7 月龄质地。',
  },
  avocado: {
    name: '牛油果泥', category: '水果', inPlan: true, minMonths: 6,
    nutrients: ['优质脂肪', '极低糖', '膳食纤维'],
    raw: '15–20g 果肉（约 1/6 个）', defaultDose: '15–20g（约 1/6 个）',
    quick: '选熟软果肉勺背压成细腻糊状，现压现吃无需加热',
    prep: '选捏起来微软、蒂部偏绿的熟果肉，直接用勺背压成细腻糊状，可加少量温水或配方奶调顺滑。',
    storage: '现压现吃防氧化变黑；切开未吃完的半个保留果核，表面滴几滴柠檬汁或紧贴保鲜膜冷藏，24 小时内用完。',
    pairing: '单独作为下午水果餐，或拌入香蕉泥、土豆泥、大米粉中，无需额外再加核桃油。',
    tip: '每 100g 含糖不足 1g，不诱发嗜甜且富含单不饱和脂肪，帮助预防辅食期便秘。',
  },
  pear: {
    name: '蒸梨泥', category: '水果', inPlan: true, freezable: true, batchDays: 3, minMonths: 6,
    nutrients: ['膳食纤维', '天然润燥', '低敏'],
    raw: '20–25g（去皮去核）', defaultDose: '15–20g（约 2–3 勺）',
    quick: '去皮去核切薄片蒸 10 分钟打成细泥（或取冷冻格蒸热）',
    prep: '选清润不齁甜的梨（如鸭梨、雪梨），去皮去核切薄片，隔水蒸 10 分钟至软烂，用勺压泥或打成细泥。',
    storage: '现吃最清爽，也可按 3 天份蒸熟打泥冷冻（可存 1 个月），吃前彻底蒸热晾温。',
    pairing: '可单吃，或拌入燕麦粉、大米粉、熟苹果泥中。',
    tip: '口感清润不嗜甜，含天然山梨糖醇与水溶性纤维，有助缓解便秘；首次引入单独观察 2–3 天。',
  },
  blueberry: {
    name: '蓝莓泥', category: '水果', inPlan: true, minMonths: 6,
    nutrients: ['花青素', '维C', '低甜'],
    raw: '15–20g（约 8–10 颗）', defaultDose: '10–15g（约 1–2 勺）',
    quick: '蓝莓洗净加少许水蒸/煮 5 分钟至爆开软烂，打细泥（必要时过筛去皮）',
    prep: '彻底洗净，加少许清水蒸或小火煮 5 分钟至软烂爆开，打成极细泥，果皮较明显时可过筛。',
    storage: '建议现蒸现压，当天冷藏吃完或少量速冻 2 周内用完。',
    pairing: '微酸低甜，拌入原味酸奶、燕麦粉、苹果泥中既提味又能借维 C 促铁吸收。',
    tip: '严禁整颗或半颗喂食，圆滑浆果存在严重窒息风险（AAP）；首次引入观察 2–3 天。',
  },

  // ---------------- 辅食信息库扩展食材（供家长自由选配） ----------------
  oat: {
    name: '高铁燕麦粉', category: '谷物', inPlan: false, freezable: false, minMonths: 6,
    nutrients: ['强化铁', '低无机砷', '膳食纤维'],
    raw: '8–10g 干粉', defaultDose: '8–10g 干粉 + 40–50ml 温开水',
    quick: '40–50℃ 温开水按约 1:5 冲调成酸奶般浓稠糊状',
    prep: '取强化铁单一婴儿燕麦粉，按粉水比约 1:5（8g 粉配 40ml 水，10g 粉配 45–50ml 水）用 40–50℃ 温开水或奶液拌匀静置 30 秒成糊。',
    storage: '干粉密封阴凉干燥处保存，开封后 1 个月内吃完；冲调好的燕麦糊当顿吃完，剩余丢弃。',
    pairing: '与大米粉、细面条轮换作为主食；搭配牛肉、西兰花或蓝莓/蒸梨泥口感顺滑且助通便。',
    tip: 'FDA（Closer to Zero）与 AAP 推荐的低无机砷优选谷物，可溶性 β-葡聚糖纤维多，比大米粉更不易引起便秘；如尚未正式吃过，首次引入仍观察 3 天（极少数包装可能含微量麸质交叉接触，留意配料表）。',
  },
  barley: {
    name: '高铁大麦粉', category: '谷物', inPlan: false, minMonths: 6,
    nutrients: ['强化铁', '低无机砷', '膳食纤维'],
    raw: '8–10g 干粉', defaultDose: '8–10g 干粉 + 40–50ml 温开水',
    quick: '40–50℃ 温开水按 1:5 冲调成顺滑糊状',
    prep: '选购强化铁单一婴儿大麦粉，按粉水比 1:5 用 40–50℃ 温开水冲调成酸奶般浓稠。',
    storage: '干粉密封防潮保存，开封 1 个月内用完；冲调后当顿食用，剩余丢弃。',
    pairing: '可替代大米粉，与红肉泥、绿叶菜泥同餐补铁，并与燕麦粉、小米轮换。',
    tip: 'FDA（Closer to Zero）推荐的低无机砷谷物之一。大麦含麸质，建议在确认小麦麸质耐受后作为常规谷物轮换，或首次按 3 天观察。',
  },
  multigrain: {
    name: '多谷物米粉', category: '谷物', inPlan: false, minMonths: 7,
    nutrients: ['强化铁', '谷物多样', '多种B族维生素'],
    raw: '10g 干粉', defaultDose: '10g 干粉 + 45–50ml 温开水',
    quick: '40–50℃ 温开水按 1:5 冲调成顺滑糊状',
    prep: '查看配料表确认含强化铁且不含糖盐、主要以燕麦/大麦/小麦等低砷谷物为主，用 40–50℃ 温开水冲调。',
    storage: '干粉密封避光防潮保存，开封后 1 个月内用完；冲调后当顿吃完。',
    pairing: '适合配牛肉泥、鱼泥或果泥，一餐兼顾多种谷物营养。',
    tip: '务必确认配料表中的所有谷物均已耐受后再引入（尤其是小麦/大麦麸质）。',
  },
  quinoa: {
    name: '白藜麦糊', category: '谷物', inPlan: false, freezable: true, batchDays: 3, minMonths: 7,
    nutrients: ['全蛋白', '低无机砷', '易咀嚼'],
    raw: '10g 干白藜麦', defaultDose: '30–40g 细糊',
    quick: '清水浸泡搓洗去皂苷后煮 15–20 分钟开花，打细糊（或取冷冻格蒸热）',
    prep: '白藜麦外壳最薄嫩，流动水反复搓洗并浸泡 30 分钟去除表面苦涩皂苷，加 6–8 倍水煮 15–20 分钟至胚芽完全弹出软烂，打细糊。',
    storage: '煮熟打糊后分装冷冻可存 1 个月，冷藏不超过 24 小时。',
    pairing: '可混入大米粉、小米或直接拌猪里脊泥、南瓜泥，营养密度高。',
    tip: '不含麸质与无机砷极低；早期颗粒有小胚芽尾，建议打细避免卡喉。',
  },
  tricolor_quinoa: {
    name: '三色藜麦糊', category: '谷物', inPlan: false, freezable: true, batchDays: 3, minMonths: 8,
    nutrients: ['全蛋白', '高膳食纤维', '花青素'],
    raw: '10g 干三色藜麦', defaultDose: '30–40g 细糊或软饭',
    quick: '浸泡 1 小时搓洗去皂苷后煮 20–25 分钟至软烂，打细糊或压碎',
    prep: '三色藜麦含黑、红、白三种，黑红谷皮较有嚼劲，需充分浸泡并延长煮制时间至 20–25 分钟彻底软烂，再打细糊或保留微颗粒练习咀嚼。',
    storage: '煮熟打糊后分装冷冻可存 1 个月，冷藏不超过 24 小时。',
    pairing: '配牛肉泥、番茄泥或土豆泥，锻炼 7–8 月龄咀嚼能力。',
    tip: '红黑藜麦外皮偏韧，6–7 月龄早期建议先吃白藜麦，8 月龄前后再逐步过渡到三色藜麦。',
  },
  potato: {
    name: '土豆泥', category: '谷物', inPlan: false, freezable: true, batchDays: 3, minMonths: 6,
    nutrients: ['碳水', '钾', '维C'],
    raw: '25–30g（去皮）', defaultDose: '15–25g',
    quick: '去皮切块蒸 15 分钟压成细泥，加温水或配方奶调稀',
    prep: '选新鲜无发芽、表皮无发绿的黄心土豆，厚削去皮切薄片蒸 15 分钟至筷子一戳即碎，趁热压细并用温水或奶液调成顺滑泥糊。',
    storage: '现蒸现压口感最佳，分装冷冻 2 周内吃完（冷冻后口感略沙，可多加点温水蒸透搅匀）。',
    pairing: '搭配三文鱼泥、牛肉泥、番茄泥或橄榄油非常经典，可部分替代米粉做主食轮换。',
    tip: '严禁使用发芽或表皮发绿的土豆（含龙葵素）。不含铁，注意与肉类或铁强化食品同餐。',
  },
  yam: {
    name: '铁棍山药泥', category: '谷物', inPlan: false, freezable: true, batchDays: 3, minMonths: 6,
    nutrients: ['温和养胃', '粘液蛋白', '低敏'],
    raw: '20–25g（去皮）', defaultDose: '15–20g',
    quick: '戴手套去皮蒸 15 分钟，加温水压打成细腻泥糊',
    prep: '戴一次性手套削皮（生山药黏液易刺激皮肤发痒），切段隔水蒸 15 分钟至软糯，加 15ml 温水打细泥。',
    storage: '蒸熟打泥分装冷冻可存 2–4 周，取 1 格蒸热搅拌即可。',
    pairing: '配红枣碎（8m+）/苹果泥/小米糊或配猪肉泥、青菜泥皆可。',
    tip: '必须完全蒸熟破坏植物皂角素与黏液刺激物后再喂；部分皮肤敏感宝宝接触生山药汁液会起口周红疹，注意擦净嘴角。',
  },
  corn: {
    name: '甜玉米泥（过筛去皮）', category: '谷物', inPlan: false, freezable: true, batchDays: 3, minMonths: 7,
    nutrients: ['叶黄素', '碳水', '微甜'],
    raw: '25g 新鲜甜玉米粒', defaultDose: '15–20g',
    quick: '煮熟打泥后务必用细网筛过滤玉米皮（或取冷冻格蒸热）',
    prep: '选新鲜水果玉米切粒，加少量水煮 10 分钟至软熟，料理棒打极细后务必过细网筛滤除无法消化的玉米皮，只留细腻玉米浆糊。',
    storage: '过筛后的玉米泥分装冰格速冻可存 1 个月。',
    pairing: '配牛肉泥、鸡腿肉泥、鸡蛋羹（全蛋）可提供自然清甜风味。',
    tip: '整粒玉米和未去皮的玉米碎极难消化且有呛咳风险，8 月龄前务必去皮过筛；注意玉米本身不含铁。',
  },
  bokchoy: {
    name: '小油菜泥', category: '蔬菜', inPlan: false, freezable: true, batchDays: 3, minMonths: 6,
    nutrients: ['高钙', '低草酸', '维C'],
    raw: '20g（嫩叶）', defaultDose: '10–15g',
    quick: '嫩叶沸水焯 1 分钟去梗打细泥（或取 1 格速冻泥蒸热）',
    prep: '选上海青/小油菜只取嫩叶洗净，沸水焯烫 1 分钟捞出，加 10–15ml 温水打细泥；立即食用或放凉速冻。',
    storage: '属绿叶菜类，做完立刻吃或放凉立刻冷冻（1 个月内用完），避免室温久放或冷藏过夜。',
    pairing: '可随时替换菠菜泥与牛肉、猪里脊、嫩豆腐同餐，钙吸收率高。',
    tip: '草酸含量远低于菠菜，钙生物利用率高，是 6 月龄以上极佳的常规深绿叶菜。',
  },
  xiaobaicai: {
    name: '小白菜泥', category: '蔬菜', inPlan: false, freezable: true, batchDays: 3, minMonths: 6,
    nutrients: ['维C', 'β-胡萝卜素', '钙'],
    raw: '20g（鸡毛菜/嫩小白菜叶）', defaultDose: '10–15g',
    quick: '嫩叶沸水焯 1 分钟后挤干部分水分打细泥（或取冷冻格蒸热）',
    prep: '选鸡毛菜或嫩小白菜去掉粗老叶柄，只取嫩叶洗净焯水 1 分钟捞出，加少量温水打细泥（叶质较嫩极易打细）。',
    storage: '属绿叶菜类，做完立刻吃或放凉后立刻分装冷冻（1 个月内吃完），勿冷藏过夜。',
    pairing: '配牛肉泥、猪里脊泥、三文鱼泥或大米粉，口感比小油菜更清嫩微甜。',
    tip: '草酸含量较低、纤维细软，同样注意叶菜随吃随做或立刻速冻，宝宝腹泻时暂停。',
  },
  pork: {
    name: '猪里脊泥', category: '红肉', inPlan: false, freezable: true, batchDays: 6, minMonths: 6,
    nutrients: ['血红素铁', '补锌', '维B1'],
    raw: '15–20g', defaultDose: '10–15g',
    quick: '取 1 格冷冻猪里脊泥彻底蒸透至 ≥74℃',
    prep: '去筋膜切小块冷水浸泡去血水，加姜片煮/蒸 20 分钟至熟透，去姜片加温水打极细泥，分装 6 天份速冻。',
    storage: 'USDA 标准冷冻（-18℃）可安全存 1–2 个月；冷藏不超过 24–48 小时，复热蒸透 ≥74℃，剩餐不复冻。',
    pairing: '与牛肉轮换，搭配西兰花、番茄、苹果泥或大米粉，补铁且肉质比牛肉更嫩。',
    tip: '优质瘦红肉，适合作为第二种肉类按连续 6 天备餐方案引入（前 3 天重点观察）。',
  },
  chicken: {
    name: '鸡腿肉泥', category: '禽肉', inPlan: false, freezable: true, batchDays: 6, minMonths: 6,
    nutrients: ['易消化蛋白', '补锌', '含铁'],
    raw: '15–20g（去皮去骨）', defaultDose: '10–15g',
    quick: '取 1 格冷冻鸡肉泥彻底蒸透至 ≥74℃',
    prep: '鸡腿肉比鸡胸更嫩且含铁更高，去皮去筋切小块蒸熟 15–20 分钟，加少量温水打细泥，分装 6 天份速冻。',
    storage: '冷冻（-18℃）可存 1–2 个月；彻底蒸透至中心滚烫（≥74℃）防沙门氏菌，剩餐不复冻。',
    pairing: '配玉米泥、胡萝卜泥、西葫芦泥或细面条都非常顺口。',
    tip: '蛋白细腻、致敏性低，首次引入仍单独观察 3 天。',
  },
  duck: {
    name: '鸭腿肉泥', category: '禽肉', inPlan: false, freezable: true, batchDays: 6, minMonths: 7,
    nutrients: ['含铁', '烟酸', '优质蛋白'],
    raw: '15–20g（纯瘦鸭腿肉）', defaultDose: '10–15g',
    quick: '取 1 格冷冻鸭肉泥彻底蒸透至 ≥74℃',
    prep: '选纯瘦鸭腿肉彻底剔除鸭皮与肥油，冷水泡去血水，加姜片蒸/炖 25 分钟至软烂，去姜片打极细泥，分装 6 天份速冻。',
    storage: '冷冻（-18℃）可存 1–2 个月；取用彻底蒸透 ≥74℃，剩餐丢弃。',
    pairing: '配冬瓜泥、山药泥或苹果泥可中和鸭肉轻微腥味，口感清爽。',
    tip: '鸭肉铁含量高于鸡肉，但务必彻底去皮去油以防宝宝肠胃不适。首次引入按 3 天观察。',
  },
  lamb: {
    name: '羊里脊泥', category: '红肉', inPlan: false, freezable: true, batchDays: 6, minMonths: 7,
    nutrients: ['血红素铁', '补锌', '维B12'],
    raw: '15–20g（羊里脊）', defaultDose: '10–15g',
    quick: '取 1 格冷冻羊肉泥彻底蒸透至 ≥74℃',
    prep: '选鲜嫩羊里脊去筋膜，冷水泡 15 分钟去血水，加姜片或少许白萝卜同蒸 20 分钟去膻，只取羊肉加温水打细泥，分装 6 天份速冻。',
    storage: '冷冻（-18℃）可存 1–2 个月；冷藏不超过 24 小时，彻底蒸透 ≥74℃ 后食用。',
    pairing: '配胡萝卜泥、土豆泥、山药泥或白花菜泥，冬日温润好消化。',
    tip: '与牛肉、猪肉轮换的优质红肉，富含血红素铁和锌；首次引入观察 3 天。',
  },
  liver: {
    name: '猪肝泥', category: '红肉', inPlan: false, freezable: true, batchDays: 3, minMonths: 7,
    nutrients: ['极高补铁', '维A', '补锌'],
    raw: '10–15g', defaultDose: '5–10g（每周最多 1 次）',
    quick: '取少量冷冻猪肝泥彻底蒸透，拌入米糊或肉菜泥',
    prep: '新鲜猪肝去筋膜泡水 30 分钟换水去血污，加姜片煮透（至少 15 分钟全熟无血丝），加温水打细泥速冻（可用少量小格每次 5g）。',
    storage: '冷冻 1 个月内用完，现做当天剩余不冷藏过夜，彻底蒸透至 ≥74℃。',
    pairing: '只需少量（5–10g）拌入大米粉、面条或蔬菜泥中调味提鲜，配番茄/西兰花更助铁吸收。',
    tip: '补铁极强但维生素 A 极高，每周最多 1 次、每次 5–10g 即可，切勿天天吃以免维 A 蓄积过量。',
  },
  chicken_liver: {
    name: '鸡肝泥', category: '红肉', inPlan: false, freezable: true, batchDays: 3, minMonths: 7,
    nutrients: ['血红素铁', '叶酸', '维A'],
    raw: '10–15g', defaultDose: '5–10g（每周最多 1 次）',
    quick: '取少量冷冻鸡肝泥彻底蒸透，拌入谷物或菜泥',
    prep: '鸡肝质地比猪肝更粉嫩细腻，去胆囊绿斑及筋膜后冷水浸泡 20 分钟，加姜片煮满 15 分钟至全熟无粉红，压极细泥速冻。',
    storage: '分装小格速冻保存 1 个月内用完，与猪肝合计每周动物肝脏不超过 1 次。',
    pairing: '拌入苹果泥、红薯泥或大米粉中可大幅减少内脏腥味，宝宝接受度通常高于猪肝。',
    tip: '同样需控制频次与用量（每周 1 次、每次 5–10g）以防维生素 A 过量；务必煮至中心全熟。',
  },
  cod: {
    name: '鳕鱼泥', category: '鱼虾', inPlan: false, allergen: '鱼类', freezable: true, batchDays: 6, minMonths: 6,
    nutrients: ['优质蛋白', '低汞', '肉质细嫩'],
    raw: '15–20g（真鳕鱼/银鳕鱼肉）', defaultDose: '10–15g',
    quick: '取 1 格冷冻鳕鱼泥彻底蒸透至 ≥74℃（或现蒸现压）',
    prep: '选真鳕鱼或银鳕鱼（勿与油鱼混淆）去皮并仔细摸查挑净鱼刺，铺姜片蒸 8–10 分钟至熟，去姜片勺背压成雪白细泥，可按 6 天份速冻。',
    storage: '熟鱼泥 -18℃ 冷冻可存 1–2 个月；冷藏不超过 24 小时，彻底蒸透 ≥74℃ 后晾温喂食。',
    pairing: '配番茄泥、土豆泥、西兰花或细面条，清淡无腥味极易接受。',
    tip: '注意区分真鳕鱼/银鳕鱼与高脂难消化的“油鱼（异鳞蛇鲭）”。如未通过鱼类排敏，首次引入按 3 天观察。',
  },
  sole: {
    name: '龙利鱼泥', category: '鱼虾', inPlan: false, allergen: '鱼类', freezable: true, batchDays: 6, minMonths: 7,
    nutrients: ['优质蛋白', '极低汞', '无小刺'],
    raw: '15–20g（纯龙利鱼柳）', defaultDose: '10–15g',
    quick: '取 1 格冷冻龙利鱼泥彻底蒸透至 ≥74℃',
    prep: '选海捕龙利鱼（舌鳎鱼）纯鱼柳，手摸排查确认无刺后加姜片蒸 8–10 分钟，去姜片直接压成细泥，可按 6 天份速冻。',
    storage: '冷冻（-18℃）可存 1–2 个月；冷藏不超过 24 小时，复热蒸透。',
    pairing: '配番茄泥、土豆泥、嫩豆腐或西葫芦泥，口感极嫩无腥味。',
    tip: '海产龙利鱼营养密度与鲜度通常优于冷冻巴沙鱼，注意避开添加磷酸盐保水剂的鱼柳；未测过鱼类者首次观察 3 天。',
  },
  basa: {
    name: '巴沙鱼泥', category: '鱼虾', inPlan: false, allergen: '鱼类', freezable: true, batchDays: 6, minMonths: 7,
    nutrients: ['无刺鱼柳', '优质蛋白', '低脂'],
    raw: '15–20g（纯巴沙鱼柳）', defaultDose: '10–15g',
    quick: '取 1 格冷冻巴沙鱼泥彻底蒸透至 ≥74℃',
    prep: '选购配料表仅有巴沙鱼（无水分保持剂/柠檬酸钠/盐）的纯鱼柳，解冻后摸查无刺，加姜片蒸 8–10 分钟压细泥，可按 6 天份速冻。',
    storage: '冷冻（-18℃）可存 1–2 个月；冷藏不超过 24 小时，彻底蒸透后食用。',
    pairing: '配玉米泥、番茄泥、青豌豆泥或细面条，适合做细腻鱼蓉。',
    tip: '巴沙鱼为淡水养殖鲶鱼，脂肪与 DHA 低于三文鱼，适合偶尔轮换练口感；购买时务必看配料表确认无添加盐和保水剂。',
  },
  bass: {
    name: '鲈鱼泥', category: '鱼虾', inPlan: false, allergen: '鱼类', freezable: true, batchDays: 6, minMonths: 7,
    nutrients: ['优质蛋白', 'DHA', '低汞'],
    raw: '15–20g（鱼腹/鱼背肉）', defaultDose: '10–15g',
    quick: '取 1 格冷冻鲈鱼泥彻底蒸透至 ≥74℃',
    prep: '取肉厚刺少部位，铺姜片蒸 10 分钟至熟，用手仔细反复摸查挑净每一根细刺后加少许温水压成细泥。',
    storage: '冷冻（-18℃）可存 1–2 个月，彻底蒸透后晾温喂食。',
    pairing: '配青菜泥、南瓜泥、豆腐或细面条，清淡鲜美。',
    tip: '属于鱼类高敏原且淡水/海鲈鱼仍有细刺，压泥前务必双手反复捻查鱼肉确保零刺。',
  },
  shrimp: {
    name: '鲜虾泥', category: '高敏原', inPlan: false, allergen: '甲壳类 · 虾', minMonths: 7,
    nutrients: ['高蛋白', '锌', '钙'],
    raw: '15–20g（去壳虾仁）', defaultDose: '5–10g',
    quick: '鲜虾仁去虾线蒸 8 分钟熟透，剁极细或打泥',
    prep: '新鲜海虾或河虾去壳挑净虾线，加 1 片姜蒸 8 分钟全熟，去姜片加少量温水打极细泥。',
    storage: '海鲜类建议现做现吃，如需冷冻控制在 2 周内吃完；冷藏不超过 24 小时。',
    pairing: '配冬瓜泥、西葫芦泥、细面条或蒸蛋羹味道鲜甜，宝宝普遍喜欢。',
    tip: '属于常见甲壳类高敏原，建议放在主餐单独引入并观察 3 天，通过后每周维持 2–3 次。',
  },
  scallop: {
    name: '鲜扇贝柱泥', category: '鱼虾', inPlan: false, allergen: '贝类 · 软体动物', minMonths: 8,
    nutrients: ['高锌', '优质蛋白', '低脂'],
    raw: '15g（纯瑶柱/贝柱）', defaultDose: '5–10g',
    quick: '去内脏仅留白色贝柱，蒸 8 分钟全熟后撕碎打极细泥',
    prep: '取鲜活扇贝仅保留白色闭壳肌（贝柱），去除全部黑褐色内脏与裙边洗净，加姜片蒸 8–10 分钟至全熟，顺纤维撕碎再打成极细泥。',
    storage: '贝类易变质，务必现买现蒸现吃，不建议长时间保存。',
    pairing: '配白花菜泥、西葫芦泥、小米糊或细面条，天然提鲜无盐替代品。',
    tip: '软体贝类也是常见过敏原之一（AAP/FDA），建议 8 月龄左右作为新敏原在主餐单独观察 3 天，务必彻底蒸熟杀灭微生物。',
  },
  yogurt: {
    name: '无糖全脂原味酸奶', category: '高敏原', inPlan: false, allergen: '牛奶蛋白（配方奶已耐受）', minMonths: 6,
    nutrients: ['高钙', '益生菌', '优质蛋白'],
    raw: '纯生牛乳+发酵菌', defaultDose: '15–30g（约 2–4 勺）',
    quick: '直接挖取室温回温几分钟后喂食，勿高温加热以免水乳分离',
    prep: '严格查看配料表：配料仅有“生牛乳 + 发酵菌种”，无糖、无蜂蜜、无增稠香精、全脂、巴氏杀菌。冰箱取出静置 10 分钟略回温后直接喂食。',
    storage: '原盒 2–6℃ 冷藏保存并在保质期内（开盖后 2–3 天内）吃完，不冷冻。',
    pairing: '搭配蒸梨泥、蓝莓泥、香蕉泥或燕麦糊，作为下午加餐非常合适。',
    tip: 'AAP 与 CDC 明确指出：满 6 月龄可引入巴氏杀菌无糖全脂酸奶，但鲜牛奶作为主饮品需满 12 月龄后再喝。对普通牛奶蛋白配方奶已耐受的宝宝通常天然耐受。',
  },
  cashew: {
    name: '稀释腰果酱', category: '高敏原', inPlan: false, allergen: '树坚果 · 腰果', minMonths: 7,
    nutrients: ['不饱和脂肪', '镁', '锌'],
    raw: '100% 纯腰果顺滑原酱', defaultDose: '1/4–1/2 茶匙（温水泄开）',
    quick: '纯腰果酱用 10–15ml 温水彻底泄开成稀液，拌入米糊或果泥',
    prep: '选配料仅有 100% 腰果、无糖无盐的顺滑原酱，用 10–15ml 温水或配方奶彻底泄稀成奶昔状，再拌入米糊。',
    storage: '原瓶阴凉密封或冷藏；泄开后的坚果液当顿用完，不留存。',
    pairing: '拌入燕麦粉、大米粉、酸奶或蒸苹果泥，味道清甜顺滑。',
    tip: '腰果属于树坚果主要过敏原，建议在花生和芝麻测完后在主餐单独引入并观察 3 天；严禁喂整颗坚果、干坚果碎或粘稠原酱防窒息。',
  },
  almond: {
    name: '稀释巴旦木酱', category: '高敏原', inPlan: false, allergen: '树坚果 · 巴旦木', minMonths: 7,
    nutrients: ['维E', '高钙', '不饱和脂肪'],
    raw: '100% 纯巴旦木顺滑原酱', defaultDose: '1/4–1/2 茶匙（温水泄开）',
    quick: '纯巴旦木酱用 10–15ml 温水彻底泄开成稀液，拌入米糊或果泥',
    prep: '选配料仅有 100% 巴旦木（扁桃仁）、无糖无盐无氢化油的顺滑酱，用 10–15ml 温水或配方奶彻底泄开成稀液体再拌入辅食。',
    storage: '原瓶阴凉密封或冷藏保存；泄开后当顿用完不留存。',
    pairing: '拌入燕麦粉、大米粉、香蕉泥或原味酸奶中，富含维 E 与钙。',
    tip: '巴旦木也是常见树坚果过敏原，需与腰果分开按每 3 天 1 种单独观察引入；严禁整颗或粘稠原酱喂食防窒息。',
  },
  pumpkin: {
    name: '南瓜泥', category: '蔬菜', inPlan: false, freezable: true, batchDays: 3, minMonths: 6,
    nutrients: ['β-胡萝卜素', '膳食纤维', '温和微甜'],
    raw: '20g（去皮去籽）', defaultDose: '15–20g',
    quick: '取 1 格速冻南瓜泥蒸热（或切块蒸 15 分钟压泥）',
    prep: '贝贝南瓜或普通老南瓜去皮去籽切块蒸 15 分钟至软烂，压成细腻泥状。',
    storage: '分装冰格速冻可存 1 个月，冷藏不超过 24–48 小时。',
    pairing: '配牛肉、羊里脊、鸡肉、小米或藜麦，口感天然甘甜顺滑。',
    tip: '不宜过量连续多日大量食用以免出现胡萝卜素血症（手心鼻尖发黄）。',
  },
  pea: {
    name: '青豌豆泥', category: '蔬菜', inPlan: false, freezable: true, batchDays: 3, minMonths: 6,
    nutrients: ['植物蛋白', '膳食纤维', '维C'],
    raw: '20g（嫩豌豆粒）', defaultDose: '10–15g',
    quick: '煮软打泥并过筛去外皮',
    prep: '嫩豌豆粒煮 10 分钟至软烂，加温水打泥后务必用细网筛过滤豆皮，防呛噎与消化不良。',
    storage: '去皮过筛后的豌豆泥可分装冷冻 1 个月。',
    pairing: '配鱼泥、鸡腿肉泥、土豆泥味道清香；也可与米糊拌食。',
    tip: '豆类外皮较韧且部分宝宝易胀气，早期务必去皮过筛并从少量开始。',
  },
  cauliflower: {
    name: '白花菜泥', category: '蔬菜', inPlan: false, freezable: true, batchDays: 3, minMonths: 6,
    nutrients: ['低草酸', '维C', '温和清淡'],
    raw: '20g（嫩花蕾）', defaultDose: '10–15g',
    quick: '蒸 10 分钟至软烂打细泥（或取冷冻格蒸热）',
    prep: '仅取白色嫩花蕾部分洗净，沸水快速焯 30 秒后蒸 8–10 分钟至软烂，加 10ml 温水打成雪白细泥。',
    storage: '分装冰格速冻可存 1 个月，取用蒸透晾温。',
    pairing: '配三文鱼、牛肉、土豆或无糖酸奶，温和清淡不嗜甜，适合训练宝宝接受原味蔬菜。',
    tip: '草酸和硝酸盐均较低，营养温和，是英国 NHS 极力推荐的早期起始蔬菜之一。',
  },
  zucchini: {
    name: '西葫芦泥', category: '蔬菜', inPlan: false, freezable: true, batchDays: 3, minMonths: 6,
    nutrients: ['水分足', '低敏', '清淡助消化'],
    raw: '20–25g（嫩瓜肉）', defaultDose: '10–15g',
    quick: '去皮去粗籽蒸 8 分钟压泥（水分多可少加水）',
    prep: '选嫩绿西葫芦削皮、中间籽老时挖去，切薄片蒸 8 分钟即可，本身出水量大，只需极少温水或直接压成细泥。',
    storage: '现蒸最爽口，也可冷冻 2–3 周（解冻后如水分析出较多可拌入米粉吸汁）。',
    pairing: '配大米粉、牛肉泥、虾泥、番茄泥都很清爽。',
    tip: '极少致敏、口味清淡不甜，适合用来平衡口感较浓郁的肉泥或果泥。',
  },
  tomato: {
    name: '去皮去籽番茄泥', category: '蔬菜', inPlan: false, freezable: true, batchDays: 3, minMonths: 7,
    nutrients: ['维C', '番茄红素', '促铁吸收'],
    raw: '25g（熟透大番茄）', defaultDose: '10–15g',
    quick: '顶部划十字烫剥皮、挖去籽后蒸熟打泥拌肉面',
    prep: '选自然熟透的红番茄，顶部划十字沸水烫 30 秒剥去外皮，对半切挖掉中间带籽酸水部分（减少酸性刺激），仅取厚实果肉蒸 8 分钟压泥。',
    storage: '分装冰格速冻可存 1 个月，取用时彻底蒸热拌入主食。',
    pairing: '经典搭配牛肉泥、龙利鱼泥、嫩豆腐和婴儿细面条，酸甜开胃同时用维 C 大幅提高铁吸收。',
    tip: '番茄属微酸性食物，部分宝宝口周沾到汁液可能出现接触性泛红（通常非真过敏），喂前可在嘴周薄涂凡士林/润肤霜隔离，7 月龄后引入更稳妥。',
  },
  wintermelon: {
    name: '冬瓜泥', category: '蔬菜', inPlan: false, freezable: true, batchDays: 3, minMonths: 6,
    nutrients: ['高水分', '低热量', '清爽'],
    raw: '25g（去皮去瓤）', defaultDose: '10–15g',
    quick: '去皮去瓤切薄片蒸 10 分钟压碎或打泥',
    prep: '削去硬皮、挖净内瓤，切薄片蒸 10 分钟至半透明软烂，直接压成细泥（几乎不需额外加水）。',
    storage: '现蒸现吃为佳，也可冷冻 2–3 周，解冻后与米糊或面糊拌匀。',
    pairing: '配虾泥、鸭腿肉泥、猪里脊泥，清淡不腻。',
    tip: '水分含量高、营养密度相对偏低，适合搭配高营养肉/鱼/谷物做风味和水分补充，不宜单独当主食。',
  },
  mushroom: {
    name: '香菇泥', category: '蔬菜', inPlan: false, freezable: true, batchDays: 3, minMonths: 7,
    nutrients: ['香菇多糖', '天然鲜味', '膳食纤维'],
    raw: '10–15g（鲜香菇伞盖）', defaultDose: '5–10g（调味提鲜）',
    quick: '去硬柄彻底煮熟 10 分钟后剁极细或加温水打泥',
    prep: '选新鲜香菇切掉较韧的菌柄只留嫩伞盖，洗净切片彻底煮/蒸 10 分钟至全熟软烂，用辅食机打成极细泥（香菇纤维较韧务必打细）。',
    storage: '熟香菇泥分装冷冻可存 1 个月，不可生食或半生食用。',
    pairing: '少量（5–10g）拌入鸡肉泥、猪肝泥、面条或粥糊中作为“天然无盐味精”。',
    tip: '香味浓郁但菌菇纤维较韧，务必彻底煮熟且打极细防卡喉，首次从小半勺开始观察大便。',
  },
  button_mushroom: {
    name: '口蘑泥', category: '蔬菜', inPlan: false, freezable: true, batchDays: 3, minMonths: 7,
    nutrients: ['天然鲜味', '钾', '低脂温和'],
    raw: '15g（鲜白口蘑）', defaultDose: '5–10g',
    quick: '洗净去蒂彻底煮/蒸 10 分钟后打成细泥',
    prep: '选洁白紧实的新鲜口蘑，洗净去掉底端硬蒂，切片沸水煮或隔水蒸 10 分钟至熟透，加少量温水打成细腻奶白色菌泥。',
    storage: '熟口蘑泥分装冷冻可存 1 个月，不可生吃。',
    pairing: '味道比香菇更鲜甜清淡，极适合拌牛肉泥、土豆泥、鳕鱼泥或面条。',
    tip: '口蘑肉质细嫩、更容易打细，但同样要彻底煮熟并观察消化情况。',
  },
  apple: {
    name: '蒸苹果泥', category: '水果', inPlan: false, freezable: true, batchDays: 3, minMonths: 6,
    nutrients: ['果胶', '温和', '维C'],
    raw: '20–25g（去皮去核）', defaultDose: '15–20g',
    quick: '去皮去核切薄片蒸 10 分钟压成细泥',
    prep: '优先选微酸不齁甜的脆苹果，去皮去核切薄片蒸 10 分钟至软烂压细泥。',
    storage: '现蒸最鲜，也可分装冰格冷冻 1 个月，蒸热晾温吃。',
    pairing: '拌入燕麦粉、山药泥、酸奶或猪肝泥/鸭肉泥。',
    tip: '蒸熟苹果泥富含温和果胶，比生苹果刮泥更适合 6–7 月龄肠胃；如宝宝大便偏干硬，注意控制用量。',
  },
  dragonfruit: {
    name: '白心火龙果泥', category: '水果', inPlan: false, minMonths: 6,
    nutrients: ['低甜度', '助排便', '水溶性纤维'],
    raw: '20g 果肉', defaultDose: '15–20g',
    quick: '取白心火龙果肉压成细泥（小月龄可先过筛部分粗籽）',
    prep: '取新鲜熟白心火龙果肉用勺背压细；6–7 月龄若觉得黑籽偏多可过筛后喂食。',
    storage: '现切现压现吃，剩余果肉密封冷藏不超过 24 小时，不冷冻。',
    pairing: '单吃或拌酸奶，可有效调节辅食期偏干的大便。',
    tip: '白心火龙果甜度明显低于红心，更不容易诱发嗜甜；首次观察 2–3 天。',
  },
  prune: {
    name: '西梅泥', category: '水果', inPlan: false, freezable: true, batchDays: 3, minMonths: 6,
    nutrients: ['强效通便', '山梨糖醇', '铁'],
    raw: '15–20g（去皮去核）', defaultDose: '5–15g（1–2 勺）',
    quick: '去皮去核蒸软压成细泥',
    prep: '选新鲜西梅去皮去核蒸 8 分钟打泥，或选配料只有“西梅+水”的无添加婴儿西梅泥。',
    storage: '自制可冷冻 1 个月；市售成品开盖后按说明冷藏并在 48 小时内吃完。',
    pairing: '拌入燕麦粉或温水中，在宝宝排便干结时救急搭配。',
    tip: '通便效果显著但天然糖分偏高，建议仅在便秘时少量使用（1–2 勺），不作为日常甜食天天喂。',
  },
  banana: {
    name: '熟香蕉泥', category: '水果', inPlan: false, minMonths: 6,
    nutrients: ['钾', '维B6', '能量'],
    raw: '15–20g（约 1/4 根）', defaultDose: '10–15g（少量搭配）',
    quick: '选带少量芝麻点的熟透香蕉，勺背压成细腻糊状直接喂',
    prep: '剥皮取少量熟透软香的香蕉肉，直接用勺背压成顺滑泥糊，无须加热（发青未熟香蕉含鞣酸易加重便秘，勿用）。',
    storage: '现压现吃，极易氧化变褐且无法冷冻保存。',
    pairing: '少量拌入原味酸奶、燕麦粉或花生米糊中调和风味，减少单独猛吃甜食的倾向。',
    tip: '香蕉糖分相对较高，建议每次仅吃 1/4 根以内并搭配谷物或酸奶，避免掩盖对清淡蔬菜的接受度。',
  },
  peach: {
    name: '蒸水蜜桃泥', category: '水果', inPlan: false, freezable: true, batchDays: 3, minMonths: 7,
    nutrients: ['维C', 'β-胡萝卜素', '膳食纤维'],
    raw: '20–25g（去皮去核）', defaultDose: '15–20g',
    quick: '洗净桃毛、削皮去核切薄片蒸 6–8 分钟打细泥',
    prep: '选成熟度适中的水蜜桃，流动水刷洗干净表皮绒毛后彻底削皮去核，切薄片隔水蒸 6–8 分钟至软烂，压打成细泥。',
    storage: '现吃或分装冰格冷冻 1 个月，不冷藏久放。',
    pairing: '可单吃或拌入酸奶、燕麦粉、鸡肉泥中。',
    tip: '水蜜桃表皮绒毛与生果肉偶有刺激或轻敏风险，早期务必去皮蒸熟后引入，首次观察 2–3 天。',
  },
  nectarine: {
    name: '蒸油桃泥', category: '水果', inPlan: false, freezable: true, batchDays: 3, minMonths: 7,
    nutrients: ['维C', '酸甜适口', '膳食纤维'],
    raw: '20–25g（去皮去核）', defaultDose: '15–20g',
    quick: '削皮去核切薄片蒸 8 分钟打成细泥',
    prep: '油桃无毛更好清洗，削去外皮并去核切薄片，隔水蒸 8 分钟至软烂后压泥或打成细泥。',
    storage: '现吃或分装冰格冷冻 1 个月，吃前蒸热晾温。',
    pairing: '微酸不过甜，单吃或拌入原味酸奶、大米粉中风味清爽。',
    tip: '虽表面无毛，早期依然建议去皮蒸熟引入，首次观察 2–3 天。',
  },
  sweetpotato: {
    name: '红薯泥', category: '谷物', inPlan: false, freezable: true, batchDays: 3, minMonths: 6,
    nutrients: ['低无机砷', 'β-胡萝卜素', '膳食纤维'],
    raw: '20g（去皮红/黄心红薯）', defaultDose: '15–20g',
    quick: '去皮切薄片蒸 15–20 分钟压成细泥，可加少量温水调稀',
    prep: '去皮切块隔水蒸 15–20 分钟至完全熟透软绵，加少量温开水或配方奶压成细泥。',
    storage: '分装冰格速冻可存 1 个月，取用彻底蒸热。',
    pairing: '搭配牛肉泥、猪里脊泥、全蛋泥或青菜泥，天然香甜易吞咽。',
    tip: '不含砷的优质根茎类主食，质地软绵好吞咽；一次勿过量（≤25g）以防胀气或甜味过重。',
  },
  purple_sweetpotato: {
    name: '紫薯泥', category: '谷物', inPlan: false, freezable: true, batchDays: 3, minMonths: 6,
    nutrients: ['花青素', '低无机砷', '高纤维'],
    raw: '20g（去皮紫薯）', defaultDose: '15–20g',
    quick: '去皮切薄片蒸 20 分钟后多加些温水或奶液打细泥',
    prep: '紫薯淀粉密度比红薯更高、质地偏干，去皮切薄片蒸 20 分钟至熟透后，加入 20–25ml 温水或配方奶碾压搅拌至顺滑不噎人。',
    storage: '分装冰格速冻可存 1 个月，复热时可再补几滴温水调顺滑。',
    pairing: '甜度通常比红心红薯更低，拌入苹果泥、梨泥、酸奶或蛋黄泥都很适合。',
    tip: '质地偏干易卡喉，务必调稀成酸奶状后再喂；排便后大便偏紫黑属花青素正常染色。',
  },
  millet: {
    name: '小米粥糊', category: '谷物', inPlan: false, freezable: true, batchDays: 3, minMonths: 6,
    nutrients: ['低无机砷', '维B1', '温和易消化'],
    raw: '10g 小米', defaultDose: '30–40g 浓稠米糊',
    quick: '小米加 8–10 倍水煮至极软烂，打细糊或压烂',
    prep: '优质黄小米淘洗后加 8–10 倍清水煮 30 分钟至米油丰富、极软烂，料理棒打成细糊。',
    storage: '现煮现吃最香，也可分装冰格冷冻 2 周内蒸透食用。',
    pairing: '因不含强化铁，同餐务必搭配牛肉、猪里脊、猪肝或高铁米粉。',
    tip: '小米无机砷含量极低，适合用来部分替代大米粉轮换主食。',
  },
  walnut_oil: {
    name: '核桃油', category: '脂肪', inPlan: false, minMonths: 6,
    nutrients: ['亚油酸', '亚麻酸(ALA)', '防便秘'],
    raw: '冷榨纯核桃油', defaultDose: '2–3ml（约半小茶匙，每日最多 1 次）',
    quick: '直接滴入已煮熟晾温的菜泥、米糊中拌匀，勿高温煎炒',
    prep: '选深色玻璃小瓶装冷榨核桃油，辅食盛出稍微降温后直接滴入 2–3ml 拌匀即可，避免高温烹炒破坏营养。',
    storage: '避光阴凉密封保存，开封后建议 1–2 个月内用完防氧化。',
    pairing: '最适合搭配无脂肪的蔬菜泥（胡萝卜、南瓜、土豆）或小米糊；如当天已吃牛油果、三文鱼或芝麻酱，通常无需重复加油。',
    tip: '核桃油是常见的坚果来源油脂（精炼/冷榨纯油致敏蛋白极少，但初次滴加仍可稍微留意）；6–7 月龄奶量充足时无需每日强行补油。',
  },
  flaxseed_oil: {
    name: '亚麻籽油', category: '脂肪', inPlan: false, minMonths: 6,
    nutrients: ['高ALA(Omega-3)', '优质脂肪', '润肠'],
    raw: '冷榨初榨亚麻籽油', defaultDose: '2–3ml（约半小茶匙，每日最多 1 次）',
    quick: '只能凉拌或滴入温热（≤60℃）辅食泥中，严禁加热',
    prep: '选深色小瓶冷榨亚麻籽油，辅食晾至微温可直接喂食的温度后再滴入 2–3ml 拌匀，不可上锅加热。',
    storage: '亚麻籽油极易氧化，开封后务必拧紧瓶盖放冰箱冷藏并在 1 个月内用完。',
    pairing: '非坚果来源的植物 Omega-3 油脂，配纯蔬菜泥、红薯泥或大米粉非常合适。',
    tip: '与核桃油、橄榄油轮换；不耐高温且易哈喇，闻到明显油漆味/苦涩味即丢弃。',
  },
  olive_oil: {
    name: '特级初榨橄榄油', category: '脂肪', inPlan: false, minMonths: 6,
    nutrients: ['单不饱和脂肪', '助脂溶维生素吸收'],
    raw: '特级初榨橄榄油', defaultDose: '2–3ml（约半小茶匙）',
    quick: '滴入温热的菜泥、肉泥或面条中拌匀防粘连',
    prep: '选酸度低、深色瓶装特级初榨橄榄油，盛出辅食后直接拌入几滴（如拌番茄泥、土豆泥或细面条）。',
    storage: '常温避光阴凉密封保存，远离灶台高温处。',
    pairing: '地中海饮食常用婴儿辅食油脂，配胡萝卜泥、南瓜泥、番茄泥能明显促进 β-胡萝卜素和番茄红素吸收。',
    tip: '与核桃油轮换使用，注意控制总量不过多，以免影响宝宝正餐食欲。',
  },
  chia: {
    name: '奇亚籽凝胶糊', category: '脂肪', inPlan: false, minMonths: 7,
    nutrients: ['ALA(Omega-3)', '高膳食纤维', '高钙'],
    raw: '2g 奇亚籽 + 25ml 温水', defaultDose: '1–2 茶匙泡发好的凝胶糊',
    quick: '必须提前用 ≥10 倍温水或配方奶浸泡 15 分钟以上至完全成凝胶后再拌食',
    prep: '取 2g（约半茶匙）奇亚籽加入至少 25ml 温水或配方奶中搅拌，静置 15–20 分钟直至吸饱水分膨胀成透明果冻状凝胶（或直接用料理机打碎后泡发），再拌入酸奶或果泥。',
    storage: '泡发好的凝胶糊密封冷藏最多 2 天，使用前搅拌均匀。',
    pairing: '拌入无糖酸奶、香蕉泥、燕麦粉或蒸梨泥，对改善便秘效果极佳。',
    tip: '安全红线：奇亚籽遇水会迅速膨胀十余倍，严禁干喂或未泡发直接喂食，以防卡喉窒息！首次给 1 小茶匙观察大便。',
  },
};

export const ALLERGENS = ['egg', 'peanut', 'tofu', 'fish', 'sesame', 'noodle'];

export const BLOCKS = [
  {
    from: 1, to: 3, title: '巩固牛肉与胡萝卜（补血红素铁）',
    main: { cereal: { food: 'rice', g: 8, water: 45 }, items: ['carrot', 'beef'], newFood: 'beef' },
  },
  {
    from: 4, to: 7, title: '引入西兰花（维 C 促铁吸收 · 4 天）',
    main: { cereal: { food: 'rice', g: 8, water: 45 }, items: ['beef', 'broccoli'], newFood: 'broccoli' },
  },
  {
    from: 8, to: 10, title: '引入菠菜（绿叶菜轮换）',
    main: { cereal: { food: 'rice', g: 8, water: 45 }, items: ['beef', 'spinach'], newFood: 'spinach' },
  },
  {
    from: 11, to: 13, title: '高敏原 1：全蛋',
    main: { cereal: { food: 'rice', g: 8, water: 45 }, items: ['carrot', 'egg'], newFood: 'egg' },
  },
  {
    from: 14, to: 16, title: '高敏原 2：花生 · 牛肉 6 天批（1–3）',
    main: { cereal: { food: 'rice', g: 10, water: 50 }, items: ['beef', 'broccoli', 'peanut'], newFood: 'peanut' },
  },
  {
    from: 17, to: 19, title: '高敏原 3：大豆（嫩豆腐）· 牛肉 6 天批（4–6）',
    main: { cereal: { food: 'rice', g: 10, water: 50 }, items: ['beef', 'carrot', 'tofu'], newFood: 'tofu' },
  },
  {
    from: 20, to: 22, title: '高敏原 4：鱼类 6 天批（1–3）· 开启第二餐',
    main: { cereal: { food: 'rice', g: 10, water: 50 }, items: ['broccoli', 'fish'], newFood: 'fish' },
    second: { cereal: { food: 'rice', g: 6, water: 30 }, items: ['carrot', 'egg'] },
  },
  {
    from: 23, to: 25, title: '开启下午水果（牛油果）· 鱼类 6 天批（4–6）',
    main: { cereal: { food: 'rice', g: 10, water: 50 }, items: ['spinach', 'fish'] },
    second: { cereal: { food: 'rice', g: 8, water: 40 }, items: ['tofu', 'carrot'] },
    fruit: { cereal: null, items: ['avocado'], newFood: 'avocado' },
  },
  {
    from: 26, to: 28, title: '高敏原 5：芝麻 · 牛肉 6 天批（1–3）',
    main: { cereal: { food: 'rice', g: 10, water: 50 }, items: ['beef', 'broccoli', 'sesame'], newFood: 'sesame' },
    second: { cereal: { food: 'rice', g: 8, water: 40 }, items: ['egg', 'carrot'] },
    fruit: { cereal: null, items: ['avocado'] },
  },
  {
    from: 29, to: 31, title: '高敏原 6：小麦（细面）· 牛肉 6 天批（4–6）',
    main: { cereal: null, items: ['noodle', 'beef', 'carrot'], newFood: 'noodle' },
    second: { cereal: { food: 'rice', g: 8, water: 40 }, items: ['tofu', 'peanut'] },
    fruit: { cereal: null, items: ['avocado'] },
  },
  {
    from: 32, to: 34, title: '下午水果：蒸梨泥 · 牛肉 6 天批（1–3）',
    main: { cereal: null, items: ['noodle', 'beef', 'spinach'] },
    second: { cereal: { food: 'rice', g: 8, water: 40 }, items: ['egg', 'sesame'] },
    fruit: { cereal: null, items: ['pear'], newFood: 'pear' },
  },
  {
    from: 35, to: 37, title: '下午水果：蓝莓泥 · 牛肉 6 天批（4–6）',
    main: { cereal: null, items: ['noodle', 'beef', 'broccoli'] },
    second: { cereal: { food: 'rice', g: 8, water: 40 }, items: ['fish', 'carrot'] },
    fruit: { cereal: null, items: ['blueberry'], newFood: 'blueberry' },
  },
];

export const BEGINNER_BLOCKS = [
  {
    from: 1, to: 3, title: '引入高铁大米粉（从少量稀糊起步）',
    main: { cereal: { food: 'rice', g: 8, water: 45 }, items: [], newFood: 'rice' },
  },
  {
    from: 4, to: 6, title: '引入胡萝卜泥（温和根茎菜）',
    main: { cereal: { food: 'rice', g: 8, water: 45 }, items: ['carrot'], newFood: 'carrot' },
  },
  {
    from: 7, to: 9, title: '引入牛肉泥（补血红素铁）',
    main: { cereal: { food: 'rice', g: 8, water: 45 }, items: ['carrot', 'beef'], newFood: 'beef' },
  },
  {
    from: 10, to: 13, title: '引入西兰花（维 C 促铁吸收 · 4 天）',
    main: { cereal: { food: 'rice', g: 8, water: 45 }, items: ['beef', 'broccoli'], newFood: 'broccoli' },
  },
  {
    from: 14, to: 16, title: '引入菠菜（绿叶菜轮换）',
    main: { cereal: { food: 'rice', g: 8, water: 45 }, items: ['beef', 'spinach'], newFood: 'spinach' },
  },
  {
    from: 17, to: 19, title: '高敏原 1：全蛋',
    main: { cereal: { food: 'rice', g: 8, water: 45 }, items: ['carrot', 'egg'], newFood: 'egg' },
  },
  {
    from: 20, to: 22, title: '高敏原 2：花生 · 牛肉 6 天批（1–3）',
    main: { cereal: { food: 'rice', g: 10, water: 50 }, items: ['beef', 'broccoli', 'peanut'], newFood: 'peanut' },
  },
  {
    from: 23, to: 25, title: '高敏原 3：大豆（嫩豆腐）· 牛肉 6 天批（4–6）',
    main: { cereal: { food: 'rice', g: 10, water: 50 }, items: ['beef', 'carrot', 'tofu'], newFood: 'tofu' },
  },
  {
    from: 26, to: 28, title: '高敏原 4：鱼类 6 天批（1–3）· 开启第二餐',
    main: { cereal: { food: 'rice', g: 10, water: 50 }, items: ['broccoli', 'fish'], newFood: 'fish' },
    second: { cereal: { food: 'rice', g: 6, water: 30 }, items: ['carrot', 'egg'] },
  },
  {
    from: 29, to: 31, title: '开启下午水果（牛油果）· 鱼类 6 天批（4–6）',
    main: { cereal: { food: 'rice', g: 10, water: 50 }, items: ['spinach', 'fish'] },
    second: { cereal: { food: 'rice', g: 8, water: 40 }, items: ['tofu', 'carrot'] },
    fruit: { cereal: null, items: ['avocado'], newFood: 'avocado' },
  },
  {
    from: 32, to: 34, title: '高敏原 5：芝麻 · 牛肉 6 天批（1–3）',
    main: { cereal: { food: 'rice', g: 10, water: 50 }, items: ['beef', 'broccoli', 'sesame'], newFood: 'sesame' },
    second: { cereal: { food: 'rice', g: 8, water: 40 }, items: ['egg', 'carrot'] },
    fruit: { cereal: null, items: ['avocado'] },
  },
  {
    from: 35, to: 37, title: '高敏原 6：小麦（细面）· 牛肉 6 天批（4–6）',
    main: { cereal: null, items: ['noodle', 'beef', 'carrot'], newFood: 'noodle' },
    second: { cereal: { food: 'rice', g: 8, water: 40 }, items: ['tofu', 'peanut'] },
    fruit: { cereal: null, items: ['avocado'] },
  },
  {
    from: 38, to: 40, title: '下午水果：蒸梨泥 · 牛肉 6 天批（1–3）',
    main: { cereal: null, items: ['noodle', 'beef', 'spinach'] },
    second: { cereal: { food: 'rice', g: 8, water: 40 }, items: ['egg', 'sesame'] },
    fruit: { cereal: null, items: ['pear'], newFood: 'pear' },
  },
  {
    from: 41, to: 43, title: '下午水果：蓝莓泥 · 牛肉 6 天批（4–6）',
    main: { cereal: null, items: ['noodle', 'beef', 'broccoli'] },
    second: { cereal: { food: 'rice', g: 8, water: 40 }, items: ['fish', 'carrot'] },
    fruit: { cereal: null, items: ['blueberry'], newFood: 'blueberry' },
  },
];

export const BUILTIN_TEMPLATES = {
  beginner_6m: {
    id: 'beginner_6m',
    name: '6 月龄零基础排敏版（43 天）',
    desc: '推荐首次添加辅食的家庭：从高铁大米粉、胡萝卜泥、牛肉泥零基础起步，逐步覆盖 6 大高敏原与低甜水果。',
    days: 43,
    blocks: BEGINNER_BLOCKS,
    initialTolerated: [],
  },
  classic_37d: {
    id: 'classic_37d',
    name: '经典 37 天进阶版（已吃过米粉与胡萝卜）',
    desc: '适合已经尝过高铁大米粉与胡萝卜泥且无反应的宝宝，从牛肉泥巩固直接衔接蔬菜、高敏原与水果。',
    days: PLAN_DAYS,
    blocks: BLOCKS,
    initialTolerated: [...LEGACY_TOLERATED],
  },
  blank: {
    id: 'blank',
    name: '空白自定义模式',
    desc: '不预设系统食谱，完全从 60 种内置食材库与自定义食材中手动编排你的家庭计划。',
    days: 0,
    blocks: [],
    initialTolerated: [],
  },
};

let externalFoods = {};
let externalTemplates = {};

export function registerExternalPlan(ext) {
  externalFoods = {};
  externalTemplates = {};
  if (!ext || typeof ext !== 'object') return;
  if (ext.foods && typeof ext.foods === 'object') {
    for (const [id, fdef] of Object.entries(ext.foods)) {
      if (fdef && typeof fdef === 'object') externalFoods[id] = { ...fdef, inPlan: !!fdef.inPlan };
    }
  }
  if (ext.templates && typeof ext.templates === 'object') {
    for (const [tid, tpl] of Object.entries(ext.templates)) {
      if (tpl && typeof tpl === 'object' && Array.isArray(tpl.blocks)) {
        externalTemplates[tid] = { ...tpl, id: tid, isExternal: true };
      }
    }
  }
}

export function getBuiltinFoods() {
  return { ...FOODS, ...externalFoods };
}

export function getTemplates() {
  return { ...BUILTIN_TEMPLATES, ...externalTemplates };
}

export function getTemplate(templateId) {
  const all = getTemplates();
  if (templateId && all[templateId]) return all[templateId];
  return BUILTIN_TEMPLATES[DEFAULT_TEMPLATE];
}

export function resolveTemplateId(settings = {}) {
  const all = getTemplates();
  if (settings?.planTemplate && all[settings.planTemplate]) return settings.planTemplate;
  if (settings?.startDate) return LEGACY_TEMPLATE;
  return DEFAULT_TEMPLATE;
}

export function resolveInitialTolerated(settings = {}) {
  if (Array.isArray(settings?.toleratedFoods)) {
    return new Set(settings.toleratedFoods);
  }
  if (settings?.startDate && !settings?.planTemplate) {
    return new Set(LEGACY_TOLERATED);
  }
  return new Set();
}

export function blocksFor(templateId = LEGACY_TEMPLATE) {
  return getTemplate(templateId).blocks || [];
}

export function planDaysFor(templateId = LEGACY_TEMPLATE) {
  const tpl = getTemplate(templateId);
  if (typeof tpl.days === 'number') return tpl.days;
  return tpl.blocks.reduce((m, b) => Math.max(m, b.to || 0), 0);
}

export function mealUnlockDay(mealKey, templateId = LEGACY_TEMPLATE) {
  if (mealKey === 'main') return 1;
  const hit = blocksFor(templateId).find((b) => !!b[mealKey]);
  return hit ? hit.from : null;
}

// 返回该阶段要引入的新食材及所在餐次
export function blockNewFood(block) {
  if (!block) return null;
  if (block.main?.newFood) return { food: block.main.newFood, mealKey: 'main' };
  if (block.fruit?.newFood) return { food: block.fruit.newFood, mealKey: 'fruit' };
  if (block.second?.newFood) return { food: block.second.newFood, mealKey: 'second' };
  return null;
}

const introCache = new Map();
export function introDayMap(templateId = LEGACY_TEMPLATE) {
  const blocks = blocksFor(templateId);
  const key = `${templateId}:${blocks.length}`;
  if (introCache.has(key) && !externalTemplates[templateId]) return introCache.get(key);
  const map = {};
  for (const b of blocks) {
    for (const meal of [b.main, b.second, b.fruit]) {
      if (!meal) continue;
      const ids = [...(meal.items || []), ...(meal.cereal ? [meal.cereal.food] : [])];
      for (const id of ids) if (!(id in map)) map[id] = b.from;
    }
  }
  if (templateId === LEGACY_TEMPLATE) {
    map.rice = 0;
    map.carrot = 0;
  }
  if (!externalTemplates[templateId]) introCache.set(key, map);
  return map;
}

// 每种食材在经典 37 天计划中首次出现的日子（兼容旧导出）
export const INTRO_DAY = introDayMap(LEGACY_TEMPLATE);

// 根据“距首次引入的天数”给出当顿份量
export function doseFor(food, day, customFoods = {}, templateId = LEGACY_TEMPLATE) {
  const map = introDayMap(templateId);
  const intro = map[food] ?? day;
  const since = day - intro; // 0 = 引入首日
  const allBuiltin = getBuiltinFoods();
  switch (food) {
    case 'carrot':
    case 'broccoli':
    case 'spinach':
      return since <= 0 && templateId !== LEGACY_TEMPLATE ? '5–10g（1–2 勺，首日少量）' : '10–15g（约 2–3 婴儿平勺）';
    case 'beef':
      return since <= 0 ? '5g（1 勺，首日少量）' : '10–15g';
    case 'egg':
      if (since <= 0) return '1/4 个（约 12g）';
      if (since === 1) return '1/3 个';
      return '1/2 个';
    case 'peanut':
      if (since <= 0) return '1/4 茶匙（约 1.2g）';
      if (since === 1) return '1/2 茶匙';
      return '1 茶匙（约 5g）';
    case 'tofu':
      return since <= 0 ? '10g' : '15–20g';
    case 'fish':
      return since <= 0 ? '5g（1 勺，首日少量）' : '10–15g';
    case 'sesame':
      return since <= 0 ? '1/4 茶匙（约 1.2g）' : '1/2 茶匙（约 2.5g）';
    case 'noodle':
      return '10g 干面（煮后约 30–40g 面糊）';
    case 'avocado':
      return '15–20g（约 1/6 个）';
    case 'pear':
      return since <= 0 ? '10–15g（首日少量）' : '15–20g（约 2–3 勺）';
    case 'blueberry':
      return since <= 0 ? '10g（约 1 勺，首日少量）' : '15g（约 2 勺）';
    default:
      return customFoods[food]?.defaultDose || allBuiltin[food]?.defaultDose || '适量';
  }
}

export function blockForDay(day, templateId = LEGACY_TEMPLATE) {
  const blocks = blocksFor(templateId);
  if (day < 1 || !blocks.length) return null;
  const total = planDaysFor(templateId);
  if (total > 0 && day > total) return blocks[blocks.length - 1];
  return blocks.find((b) => day >= b.from && day <= b.to) || null;
}

// 生成某天某顿的系统建议
export function suggestion(day, mealKey, templateId = LEGACY_TEMPLATE) {
  if (day < 1) return null;
  const block = blockForDay(day, templateId);
  const meal = block && block[mealKey];
  if (!meal) return null;
  const total = planDaysFor(templateId);
  const after = total > 0 && day > total;
  const items = [];
  if (meal.cereal) {
    let g = meal.cereal.g;
    let water = meal.cereal.water;
    // 零基础模板第 1 天谷物更柔和起步
    if (templateId === 'beginner_6m' && day === 1 && meal.newFood === meal.cereal.food) {
      g = 5;
      water = 30;
    }
    items.push({
      food: meal.cereal.food,
      amount: `${g}g 干粉 + ${water}ml 温开水`,
      isNew: !after && meal.newFood === meal.cereal.food,
    });
  }
  for (const id of meal.items || []) {
    items.push({ food: id, amount: doseFor(id, day, {}, templateId), isNew: !after && meal.newFood === id });
  }
  return {
    day, mealKey, block, after,
    dayInBlock: after ? null : day - block.from + 1,
    blockLen: block.to - block.from + 1,
    cereal: meal.cereal,
    items,
    newFood: after ? null : (meal.newFood || null),
  };
}

// 新阶段首日：肉类合并连续天数做 6 天冷冻批，蔬果按本阶段天数做 3–4 天批
export function batchPrep(day, templateId = LEGACY_TEMPLATE) {
  const blocks = blocksFor(templateId);
  const total = planDaysFor(templateId);
  const idx = blocks.findIndex((b) => b.from === day);
  if (idx < 0 || (total > 0 && day > total)) return [];
  const block = blocks[idx];
  const prev = idx > 0 ? blocks[idx - 1] : null;
  const blockDays = block.to - block.from + 1;
  const allBuiltin = getBuiltinFoods();
  const out = [];
  const seen = new Set();

  if (block.main) {
    for (const id of block.main.items || []) {
      const f = allBuiltin[id];
      if (!f?.freezable || f.batchDays !== 6) continue;
      const inPrevMain = prev?.main?.items?.includes(id);
      if (inPrevMain) continue;
      let days = 0;
      for (let i = idx; i < blocks.length; i += 1) {
        if (blocks[i].main?.items?.includes(id)) days += blocks[i].to - blocks[i].from + 1;
        else break;
      }
      out.push({ food: id, portions: days, days, isMeatBatch: true });
      seen.add(id);
    }
  }

  const counts = {};
  for (const meal of [block.main, block.second, block.fruit]) {
    if (!meal) continue;
    for (const id of meal.items || []) {
      const f = allBuiltin[id];
      if (f?.freezable && !seen.has(id)) counts[id] = (counts[id] || 0) + 1;
    }
  }
  for (const [id, perDay] of Object.entries(counts)) {
    out.push({ food: id, portions: perDay * blockDays, days: blockDays, isMeatBatch: false });
  }
  return out;
}

/** 生成用于在线 Demo 或本地体验的完全虚构示例数据（基于当天日期动态生成）。 */
export function buildDemoData(todayStr) {
  const pad = (n) => String(n).padStart(2, '0');
  const parse = (s) => {
    const [y, m, d] = s.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  const addDays = (s, offset) => {
    const d = new Date(parse(s) + offset * 86400000);
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  };
  const startDate = addDays(todayStr, -12);
  const nowIso = new Date().toISOString();

  const records = {};
  const addDay = (offset, eaten, amount, acceptance, milkTotal, bfCount, note = '') => {
    const d = addDays(startDate, offset);
    const milk = {};
    if (milkTotal > 0) {
      milk['07:30'] = 180;
      milk['11:30'] = 160;
      milk['15:30'] = 180;
      milk['19:30'] = Math.max(120, milkTotal - 520);
    }
    const breastFeeds = [];
    if (bfCount > 0) {
      breastFeeds.push({ time: '06:30', durationMin: 12, note: '晨起亲喂（虚构示例）' });
      if (bfCount > 1) breastFeeds.push({ time: '21:00', durationMin: 15, note: '睡前安抚' });
    }
    records[d] = {
      meals: {
        main: {
          time: '10:05',
          eaten,
          amount,
          acceptance,
          reactions: ['none'],
          note,
          planned: eaten.map((food) => ({ food, amount: '适量' })),
          updatedAt: nowIso,
        },
      },
      daily: {
        milk,
        breastFeeds,
        vitaminD: true,
        waterMl: offset >= 3 ? 60 : 30,
        note: offset === 12 ? '演示数据：点击任意日期可体验修改或新增记录。' : '',
      },
    };
  };

  addDay(0, ['rice'], 'little', 'ok', 740, 1, '第一天尝试高铁大米粉稀糊，吞咽自然。');
  addDay(1, ['rice'], 'half', 'like', 750, 1);
  addDay(2, ['rice'], 'most', 'like', 730, 1, '米粉记满 3 天无异常。');
  addDay(3, ['rice', 'carrot'], 'half', 'like', 760, 1, '首次尝试胡萝卜泥。');
  addDay(4, ['rice', 'carrot'], 'most', 'like', 740, 1);
  addDay(5, ['rice', 'carrot'], 'all', 'like', 720, 1, '胡萝卜泥记满 3 天无异常。');
  addDay(6, ['rice', 'carrot', 'beef'], 'half', 'ok', 750, 1, '首次添加牛肉泥补铁。');
  addDay(7, ['rice', 'carrot', 'beef'], 'most', 'ok', 760, 1);
  addDay(8, ['rice', 'carrot', 'beef'], 'all', 'like', 740, 1, '牛肉泥记满 3 天无异常。');
  addDay(9, ['rice', 'beef', 'broccoli'], 'most', 'ok', 750, 2, '首次加入西兰花泥促铁吸收。');
  addDay(10, ['rice', 'beef', 'broccoli'], 'most', 'like', 720, 2);
  addDay(11, ['rice', 'beef', 'broccoli'], 'all', 'like', 760, 1, '西兰花观察第 3 天，精神和大便都正常。');

  const futureDay = addDays(startDate, 13);
  const plans = {
    [futureDay]: {
      main: {
        items: [
          { food: 'oat', amount: '8g 干粉 + 40ml 温开水' },
          { food: 'beef', amount: '10–15g' },
          { food: 'broccoli', amount: '10–15g（约 2–3 婴儿平勺）' },
        ],
        note: '演示家长调整：尝试把大米粉轮换为高铁燕麦粉（不影响已保存的实际记录）。',
        updatedAt: nowIso,
      },
    },
  };

  return {
    version: 1,
    settings: {
      babyName: '小豆包',
      startDate,
      planTemplate: 'beginner_6m',
      toleratedFoods: [],
      feedingMode: 'mixed',
      milkSlots: ['07:30', '11:30', '15:30', '19:30'],
      milkRange: { low: 700, high: 900 },
      ageMonths: '6 个月 2 周',
      milkNote: '混合喂养（示例数据）',
      extraConcerns: '这是用于演示的虚构数据，可随时清空或覆盖导入。',
    },
    plans,
    records,
    foodOverrides: {},
    customFoods: {
      c_demo_millet: {
        name: '南瓜小米糊（示例）',
        category: '谷物',
        freezable: true,
        defaultDose: '30–40g 细糊',
        raw: '10g 小米 + 15g 南瓜',
        allergen: '',
        quick: '蒸熟南瓜与煮烂小米一起打成细糊',
        prep: '小米煮开花后加入蒸熟的贝贝南瓜泥打细（演示自定义食材）。',
        tip: '非强化铁主食，建议搭配红肉泥同餐。',
      },
    },
  };
}

export const SOURCES = [
  { label: 'AAP HealthyChildren：Starting Solid Foods（开始添加辅食）',
    url: 'https://www.healthychildren.org/English/ages-stages/baby/feeding-nutrition/Pages/Starting-Solid-Foods.aspx' },
  { label: 'AAP Pediatrics 2019 临床报告：早期营养干预与过敏性疾病（鼓励约 4–6 月龄起引入常见过敏原）',
    url: 'https://publications.aap.org/pediatrics/article/143/4/e20190281/37200' },
  { label: 'AAP Pediatrics 2005 临床报告：Infant Methemoglobinemia（膳食硝酸盐与菠菜等蔬菜处理原则）',
    url: 'https://publications.aap.org/pediatrics/article/116/3/784/67984' },
  { label: 'EFSA：婴儿食用菠菜等叶菜中硝酸盐风险评估（避免频繁连吃、勿室温久放/冷藏过夜）',
    url: 'https://www.efsa.europa.eu/en/efsajournal/pub/1935' },
  { label: 'NHS Start for Life：婴儿辅食与蔬菜/水果引入建议',
    url: 'https://www.nhs.uk/start-for-life/baby/weaning/' },
  { label: 'USDA / FoodSafety.gov：自制婴儿肉泥冷冻可安全保存 1–2 个月、复热需达 74℃',
    url: 'https://www.foodsafety.gov/food-safety-charts/cold-food-storage-charts' },
  { label: 'NIAID 2017 预防花生过敏补充指南（湿疹 / 鸡蛋过敏宝宝先咨询医生）',
    url: 'https://www.niaid.nih.gov/diseases-conditions/guidelines-clinicians-and-patients-food-allergy' },
  { label: 'CDC：When, What, and How to Introduce Solid Foods',
    url: 'https://www.cdc.gov/infant-toddler-nutrition/foods-and-drinks/when-what-and-how-to-introduce-solid-foods.html' },
  { label: 'FDA：Closer to Zero（降低婴幼儿食品中砷等污染物暴露）',
    url: 'https://www.fda.gov/food/environmental-contaminants-food/closer-zero-reducing-childhood-exposure-contaminants-foods' },
  { label: 'FDA / EPA：Advice about Eating Fish（选择低汞鱼类）',
    url: 'https://www.fda.gov/food/consumers/advice-about-eating-fish' },
];

export const APPLICABILITY =
  '适用条件：足月、健康、约 6 月龄并已出现进食准备信号（能稳坐、对食物感兴趣、挺舌反射消失）的宝宝。' +
  '早产、有严重湿疹、已确诊食物过敏或其他疾病的宝宝，请在添加高敏原或辅食前咨询儿科医生。' +
  '本页面仅为家庭喂养参考，不构成医疗诊断或治疗建议。';

export const RED_LINES = [
  '辅食与奶衔接：主餐吃完辅食后按平时节奏照常哺喂母乳或配方奶，少喝一些顺其自然，切勿强迫清瓶。6–7 月龄全天总奶量通常参考 700–900ml（亲喂以宝宝满足度和生长曲线为准）。',
  '肉类 6 天冷冻备餐规范：肉泥/鱼泥冰格速冻可存 1–2 个月（USDA），每次取 1 格彻底蒸透至 ≥74℃，吃剩接触过口水的部分直接丢弃不复冻。',
  '叶菜（菠菜）安全要点：沸水焯 1–2 分钟倒掉焯菜水去草酸；现做现吃或立刻速冻，绝不室温久放或二次复热；与其他蔬菜轮换，宝宝腹泻时暂停。',
  '下午水果与饮水：新水果错开上午高敏原窗口、优先选低甜水果并单独观察 2–3 天；两餐间隙可练习少量喝白开水（全天约 60–120ml），1 岁内严禁果汁、盐、糖、蜂蜜。',
  '高敏原“测完必须常吃”：鸡蛋、花生、豆腐、鱼、芝麻、小麦排敏通过后，每周至少继续吃 2–3 次（哪怕一小勺），以维持耐受。',
  '维生素 D：遵循儿科医生建议日常补充（母乳及混合/低奶量宝宝通常每天 400 IU 维生素 D3）；全天每 3 天最多引入 1 种新食材，新食材优先放在主餐。',
];

export const REACTION_HELP = {
  mild: '出现轻微反应（如口周少量红疹、轻度腹泻）：暂停该食材，暂缓引入下一种新食材，记录情况并咨询儿科医生。',
  severe: '如出现呼吸困难/喘鸣、面部或嘴唇舌头肿胀、全身大片荨麻疹、反复呕吐、精神萎靡或面色苍白，请立即拨打当地急救电话（如中国大陆 120）或就近急诊。',
};
