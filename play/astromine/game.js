'use strict';
/* =====================================================================
   АСТРО-ПРИИСК v2.0 — игровая логика («Наука»).
   Модуль не зависит от DOM: вся логика тестируема в Node.js.
   В браузере предоставляет глобальный объект Game.
   ===================================================================== */

const SAVE_KEY = 'astromine-save-v1';
const OFFLINE_CAP_SECONDS = 4 * 3600; // оффлайн-прогресс не больше 4 часов

/* ---------- Справочники ---------- */

const RANKS = [
  { name: 'Автономный прииск',   mult: 1.0,
    cost: null,
    perk: 'Начало пути.' },
  { name: 'Рабочая станция',     mult: 1.15,
    cost: { credits: 500, ingot: 20, wire: 10 },
    perk: 'Добыча и переработка +15%. Разблокированы силикат, пластины и сплавы.' },
  { name: 'Индустриальный узел', mult: 1.4,
    cost: { credits: 3000, ingot: 100, alloy: 40 },
    perk: 'Добыча и переработка +40%. Разблокированы кристаллы, электроника, ядра и лаборатория.' },
  { name: 'Орбитальный мегаполис', mult: 2.0,
    cost: { credits: 12000, plate: 150, electronics: 80 },
    perk: 'Добыча и переработка удвоены.' },
  { name: 'Ядро Галактики',      mult: 3.0,
    cost: { credits: 50000, core: 40, alloy: 300 },
    perk: 'ПОБЕДА! Станция стала легендой сектора. Можно играть дальше.' },
];

const RESOURCES = {
  iron:        { name: 'Железная руда',       icon: '⛏️', kind: 'ore',      basePrice: 1,   mineCost: 50,   rank: 1 },
  copper:      { name: 'Медная руда',         icon: '🟠', kind: 'ore',      basePrice: 3,   mineCost: 220,  rank: 1 },
  silicon:     { name: 'Силикат',             icon: '🔷', kind: 'ore',      basePrice: 8,   mineCost: 900,  rank: 2 },
  crystal:     { name: 'Кристалл',            icon: '💎', kind: 'ore',      basePrice: 25,  mineCost: 4000, rank: 3 },
  ingot:       { name: 'Железный слиток',     icon: '🧱', kind: 'material', basePrice: 6 },
  wire:        { name: 'Медная катушка',      icon: '🧵', kind: 'material', basePrice: 15 },
  plate:       { name: 'Кремниевая пластина', icon: '🪟', kind: 'material', basePrice: 40 },
  alloy:       { name: 'Сплав «Астериум»',    icon: '🔗', kind: 'material', basePrice: 45 },
  electronics: { name: 'Модуль электроники',  icon: '🔌', kind: 'material', basePrice: 160 },
  core:        { name: 'Кристаллическое ядро', icon: '🌟', kind: 'material', basePrice: 400 },
  data:        { name: 'Данные исследований', icon: '🧬', kind: 'science',  basePrice: 0 },
};

const ORE_IDS = ['iron', 'copper', 'silicon', 'crystal'];
const MATERIAL_IDS = ['ingot', 'wire', 'plate', 'alloy', 'electronics', 'core'];
const SCIENCE_IDS = ['data'];

const RECIPES = {
  ingot:       { name: 'Плавильня',              output: 'ingot', input: { iron: 2 },           energy: 2,  outRate: 0.15, cost: 120,   rank: 1 },
  wire:        { name: 'Катушечный цех',         output: 'wire',  input: { copper: 2 },         energy: 3,  outRate: 0.12, cost: 400,   rank: 1 },
  plate:       { name: 'Резочная установка',     output: 'plate', input: { silicon: 2 },        energy: 4,  outRate: 0.10, cost: 1400,  rank: 2 },
  alloy:       { name: 'Легировочный цех',       output: 'alloy', input: { ingot: 1, wire: 1 }, energy: 6,  outRate: 0.08, cost: 2600,  rank: 2 },
  electronics: { name: 'Сборочная линия',        output: 'electronics', input: { plate: 1, wire: 2 }, energy: 10, outRate: 0.06, cost: 6000, rank: 3 },
  core:        { name: 'Кристальный синтезатор', output: 'core',  input: { crystal: 1, plate: 1 }, energy: 20, outRate: 0.04, cost: 15000, rank: 3 },
  lab:         { name: 'Лаборатория',            output: 'data',  input: { electronics: 1, plate: 1 }, energy: 15, outRate: 0.03, cost: 9000, rank: 3 },
};

const MINE_RATE = 0.15;   // единиц руды в секунду на уровень шахты
const MANUAL_BASE = 1;    // базовая сила ручного клика

/* ---------- Технологии ---------- */
/* mult — множители (перемножаются), bonus — прибавки (суммируются). */

const TECH_BRANCHES = {
  mining:  { name: '⛏ Добыча' },
  factory: { name: '🏭 Переработка' },
  energy:  { name: '⚡ Энергетика' },
  market:  { name: '🛰 Торговля' },
  fleet:   { name: '🚀 Флот' },
  storage: { name: '📦 Логистика' },
  science: { name: '🧬 Наука' },
};

const TECHS = [
  { id: 'drill1', branch: 'mining',  name: 'Усиленные буры',       cost: 5,  req: [],            mult: { mine: 1.25 } },
  { id: 'click1', branch: 'mining',  name: 'Кибер-руки добытчика', cost: 3,  req: [],            bonus: { click: 2 } },
  { id: 'drill2', branch: 'mining',  name: 'Глубокое бурение',     cost: 20, req: ['drill1'],    mult: { mine: 1.5 } },
  { id: 'ref1',   branch: 'factory', name: 'Параллельные линии',   cost: 8,  req: [],            mult: { factory: 1.3 } },
  { id: 'ref2',   branch: 'factory', name: 'Катализаторы',         cost: 25, req: ['ref1'],      mult: { factory: 1.4 } },
  { id: 'eng1',   branch: 'energy',  name: 'Мини-кольцо Дайсона',  cost: 6,  req: [],            bonus: { gen: 2 } },
  { id: 'eng2',   branch: 'energy',  name: 'Супераккумулятор',     cost: 15, req: ['eng1'],      bonus: { cap: 150 } },
  { id: 'mkt1',   branch: 'market',  name: 'Аналитика рынка',      cost: 4,  req: [],            mult: { price: 1.1 } },
  { id: 'mkt2',   branch: 'market',  name: 'Торговый ИИ',          cost: 18, req: ['mkt1'],      mult: { price: 1.2 } },
  { id: 'stor1',  branch: 'storage', name: 'Компрессия склада',    cost: 6,  req: [],            mult: { cap: 2 } },
  { id: 'stor2',  branch: 'storage', name: 'Гиперсклад',           cost: 30, req: ['stor1'],     mult: { cap: 2 } },
  { id: 'lab1',   branch: 'science', name: 'Квантовая лаборатория', cost: 12, req: ['ref1'],     mult: { science: 1.5 } },
  /* --- Ступень 2 (v3.2) --- */
  { id: 'drill3',  branch: 'mining',  name: 'Плазменные резаки',    cost: 60, req: ['drill2'],   mult: { mine: 1.8 } },
  { id: 'eng3',    branch: 'energy',  name: 'Плазменный реактор',   cost: 55, req: ['eng2'],     bonus: { gen: 8 } },
  { id: 'fleet1',  branch: 'fleet',   name: 'Автопилот',            cost: 10, req: [],           bonus: { risk: 0.3 } },
  { id: 'fleet2',  branch: 'fleet',   name: 'Лёгкие корпуса',       cost: 30, req: ['fleet1'],   bonus: { speed: 0.25 } },
  { id: 'fleet3',  branch: 'fleet',   name: 'Тяжёлые тралы',        cost: 50, req: ['fleet1'],   mult: { yield: 1.5 } },
  { id: 'log1',    branch: 'storage', name: 'Авто-конвейер',        cost: 45, req: ['stor1'],    bonus: { pressure: 0.5 } },
  { id: 'mkt3',    branch: 'market',  name: 'Монополия сектора',    cost: 70, req: ['mkt2'],     mult: { price: 1.25 } },
  { id: 'sci2',    branch: 'science', name: 'ИИ-исследователь',     cost: 50, req: ['lab1'],     mult: { science: 1.6 } },
];

function techMult(s, kind) {
  let m = 1;
  for (const t of TECHS) {
    if (s.tech[t.id] && t.mult && t.mult[kind]) m *= t.mult[kind];
  }
  return m;
}

function techBonus(s, kind) {
  let b = 0;
  for (const t of TECHS) {
    if (s.tech[t.id] && t.bonus && t.bonus[kind]) b += t.bonus[kind];
  }
  return b;
}

/* Флотские и торговые агрегаты второй ступени (v3.2) */
function fleetYieldMult(s) { return techMult(s, 'yield'); }
function fleetRiskFactor(s) { return Math.max(0.25, 1 - techBonus(s, 'risk')); }
function fleetSpeedFactor(s) { return Math.max(0.5, 1 - techBonus(s, 'speed')); }
function pressureMult(s) { return Math.max(0.4, 1 - techBonus(s, 'pressure')); }

/* ---------- Формулы цен ---------- */

function mineCost(id, lvl)      { return Math.round(RESOURCES[id].mineCost * Math.pow(1.55, lvl)); }
function shopCost(id, lvl)      { return Math.round(RECIPES[id].cost * Math.pow(1.6, lvl)); }
function reactorCost(lvl)       { return Math.round(180 * Math.pow(1.85, lvl - 1)); }
function storageCost(lvl)       { return Math.round(300 * Math.pow(2.1, lvl - 1)); }
function manualCost(lvl)        { return Math.round(120 * Math.pow(2.4, lvl)); }
function reactorGen(lvl)        { return 1 + 2 * lvl; }             // энергия/сек, база
function reactorCap(lvl)        { return 40 + 60 * lvl; }           // ёмкость, база
function storageCap(lvl)        { return Math.round(300 * Math.pow(1.9, lvl - 1)); }
function clickPower(lvl)        { return MANUAL_BASE + lvl; }
function rankMult(rank)         { return RANKS[Math.max(0, Math.min(RANKS.length, rank) - 1)].mult; }

/* Строения и найм (v3.5) */
const SHIPYARD_MAX = 3;
function shipyardCost(lvl) { return Math.round(9000 * Math.pow(2.2, lvl)); }
function buyShipyard(s) {
  if (s.builds.shipyard >= SHIPYARD_MAX) return false;
  const cost = shipyardCost(s.builds.shipyard);
  if (s.credits < cost) return false;
  s.credits -= cost;
  s.builds.shipyard += 1;
  pushLog(s, `🏗 Верфь расширена до уровня ${s.builds.shipyard}: грузы дронов тяжелее, рейсы короче, дроны дешевле.`);
  return true;
}
function shipyardYieldMult(s) { return 1 + 0.2 * s.builds.shipyard; }
function shipyardSpeedFactor(s) { return Math.max(0.5, 1 - 0.08 * s.builds.shipyard); }

const CREW_DEFS = {
  mechanic:  { name: 'Инженер-механик', icon: '🔧', perk: 'переработка ×1.1',  mult: { factory: 1.1 },  cost: 4000 },
  geologist: { name: 'Штатный геолог',  icon: '⛏', perk: 'добыча ×1.1',       mult: { mine: 1.1 },     cost: 6000 },
  trader:    { name: 'Торговый атташе', icon: '💰', perk: 'цены ×1.08',       mult: { price: 1.08 },   cost: 9000 },
  scientist: { name: 'Главный учёный',  icon: '🧬', perk: 'наука ×1.2',        mult: { science: 1.2 },  cost: 14000 },
};
function hireCrew(s, id) {
  const def = CREW_DEFS[id];
  if (!def || s.crew[id]) return false;
  if (s.credits < def.cost) return false;
  s.credits -= def.cost;
  s.crew[id] = 1;
  pushLog(s, `👤 В экипаж принят ${def.name}: ${def.perk}.`);
  return true;
}
function crewMult(s, kind) {
  let m = 1;
  for (const [id, def] of Object.entries(CREW_DEFS)) {
    if (s.crew[id] && def.mult[kind]) m *= def.mult[kind];
  }
  return m;
}

/* Итоговые величины с учётом технологий */
function reactorGenOf(s) { return reactorGen(s.upg.reactor) + techBonus(s, 'gen'); }
function reactorCapOf(s) { return reactorCap(s.upg.reactor) + techBonus(s, 'cap'); }
function clickPowerOf(s) { return clickPower(s.upg.manual) + techBonus(s, 'click'); }
function mineMultWithCrew(s) { return rankMult(s.rank) * techMult(s, 'mine') * crewMult(s, 'mine'); }
function factoryMult(s)  { return rankMult(s.rank) * techMult(s, 'factory') * crewMult(s, 'factory'); }
function scienceMult(s)  { return rankMult(s.rank) * techMult(s, 'science') * crewMult(s, 'science'); }
function priceMult(s)    { return techMult(s, 'price') * crewMult(s, 'price'); }
function capacity(s)     { return Math.round(storageCap(s.upg.storage) * techMult(s, 'cap')); }
/* Совместимость: mineMult без экипажа (для миграции и сцен) */
function mineMult(s)     { return mineMultWithCrew(s); }

/* ---------- Состояние ---------- */

function blankResources() {
  const r = {};
  for (const id of Object.keys(RESOURCES)) r[id] = 0;
  return r;
}

function blankLogisticsItems() {
  const it = {};
  for (const id of ORE_IDS.concat(MATERIAL_IDS)) it[id] = false;
  return it;
}

function newGame(name) {
  return {
    version: 1,
    commander: name || 'Командир',
    createdAt: Date.now(),
    lastSeen: Date.now(),
    playTime: 0,
    credits: 100,
    energy: 0,
    rank: 1,
    won: false,
    resources: blankResources(),
    mines: { iron: 0, copper: 0, silicon: 0, crystal: 0 },
    shops: { ingot: 0, wire: 0, plate: 0, alloy: 0, electronics: 0, core: 0, lab: 0 },
    recipesOn: { ingot: false, wire: false, plate: false, alloy: false, electronics: false, core: false, lab: false },
    upg: { reactor: 1, storage: 1, manual: 0 },
    tech: {},
    market: { event: null, nextEventAt: 120, contract: null, nextContractAt: 60, contractCooldown: 0, press: {}, history: {}, histT: 0 },
    stats: { totalMined: 0, totalCrafted: 0, totalSold: 0, totalEarned: 0, clicks: 0, manualMined: 0, rankUps: 0, techs: 0, expeditions: 0, contracts: 0, worldEvents: 0 },
    achieved: {},
    sound: true,
    tour: false,
    statsHistory: [],
    statsHistoryT: 0,
    fleet: { drones: 0, exp: [] },
    logistics: { enabled: false, threshold: 0.75, items: blankLogisticsItems(), nextRun: 0, lastShuttle: -999 },
    world: { kind: null, id: null, until: 0, nextAt: 180 },
    builds: { shipyard: 0 },
    crew: { mechanic: 0, geologist: 0, trader: 0, scientist: 0 },
    log: [],
  };
}

function migrate(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const base = newGame(raw.commander);
  for (const key of Object.keys(base)) {
    if (raw[key] !== undefined) base[key] = raw[key];
  }
  base.resources = Object.assign(blankResources(), raw.resources || {});
  base.mines = Object.assign({ iron: 0, copper: 0, silicon: 0, crystal: 0 }, raw.mines || {});
  base.shops = Object.assign({ ingot: 0, wire: 0, plate: 0, alloy: 0, electronics: 0, core: 0, lab: 0 }, raw.shops || {});
  base.recipesOn = Object.assign(
    { ingot: false, wire: false, plate: false, alloy: false, electronics: false, core: false, lab: false },
    raw.recipesOn || {});
  base.upg = Object.assign({ reactor: 1, storage: 1, manual: 0 }, raw.upg || {});
  base.fleet = Object.assign({ drones: 0, exp: [] }, raw.fleet || {});
  if (!Array.isArray(base.fleet.exp)) base.fleet.exp = [];
  base.logistics = Object.assign(
    { enabled: false, threshold: 0.75, items: blankLogisticsItems(), nextRun: 0, lastShuttle: -999 },
    raw.logistics || {});
  base.logistics.items = Object.assign(blankLogisticsItems(), (raw.logistics && raw.logistics.items) || {});
  base.world = Object.assign({ kind: null, id: null, until: 0, nextAt: 180 }, raw.world || {});
  base.builds = Object.assign({ shipyard: 0 }, raw.builds || {});
  base.crew = Object.assign({ mechanic: 0, geologist: 0, trader: 0, scientist: 0 }, raw.crew || {});
  base.tech = Object.assign({}, raw.tech || {});
  base.achieved = Object.assign({}, raw.achieved || {});
  base.sound = raw.sound === undefined ? true : !!raw.sound;
  base.tour = raw.tour === undefined ? true : !!raw.tour;
  base.market = Object.assign(
    { event: null, nextEventAt: 120, contract: null, nextContractAt: 60, contractCooldown: 0, press: {}, history: {}, histT: 0 },
    raw.market || {});
  if (!base.market.press) base.market.press = {};
  if (!base.market.history) base.market.history = {};
  base.stats = Object.assign(
    { totalMined: 0, totalCrafted: 0, totalSold: 0, totalEarned: 0, clicks: 0, manualMined: 0, rankUps: 0, techs: 0 },
    raw.stats || {});
  if (!Array.isArray(base.log)) base.log = [];
  base.statsHistory = Array.isArray(raw.statsHistory) ? raw.statsHistory : [];
  base.statsHistoryT = typeof raw.statsHistoryT === 'number' ? raw.statsHistoryT : 0;
  base.rank = Math.max(1, Math.min(RANKS.length, Math.floor(base.rank) || 1));
  return base;
}

/* ---------- Лог ---------- */

function pushLog(s, text) {
  s.log.unshift({ t: Date.now(), text: text });
  if (s.log.length > 60) s.log.length = 60;
}

/* ---------- Ресурсы и склад ---------- */

function addRes(s, id, amount) {
  const cap = capacity(s);
  const free = Math.max(0, cap - s.resources[id]);
  const add = Math.min(amount, free);
  s.resources[id] += add;
  return add; // сколько фактически поместилось
}

function canAfford(s, cost) {
  if (!cost) return true;
  if ((cost.credits || 0) > s.credits) return false;
  for (const [id, n] of Object.entries(cost)) {
    if (id === 'credits') continue;
    if ((s.resources[id] || 0) < n) return false;
  }
  return true;
}

function pay(s, cost) {
  if (!canAfford(s, cost)) return false;
  s.credits -= (cost.credits || 0);
  for (const [id, n] of Object.entries(cost)) {
    if (id === 'credits') continue;
    s.resources[id] -= n;
  }
  return true;
}

function costText(cost) {
  if (!cost) return 'бесплатно';
  const parts = [];
  if (cost.credits) parts.push(fmt(cost.credits) + ' 💰');
  for (const [id, n] of Object.entries(cost)) {
    if (id === 'credits') continue;
    parts.push(n + '× ' + (RESOURCES[id] ? RESOURCES[id].name : id));
  }
  return parts.join(', ');
}

/* ---------- Рынок ---------- */

// Базовая волна цен: ×0.8 … ×1.2 (умножается на множитель технологий)
function marketFactor(id, t) {
  const phases = { iron: 0.0, copper: 1.7, silicon: 3.1, crystal: 4.6,
                   ingot: 0.9, wire: 2.3, plate: 3.8, alloy: 5.2, electronics: 1.2, core: 6.0 };
  const ph = phases[id] || 0;
  const x = 0.5 + 0.5 * Math.sin(t / 90 + ph);
  return 0.8 + 0.4 * x;
}

// Давление от продаж: крупная продажа временно снижает цену до −40%, рынок восстанавливается ~2 минуты
function marketPressureFactor(s, id) {
  const p = s.market && s.market.press && s.market.press[id];
  if (!p) return 1;
  return Math.max(0.6, 1 - p);
}

// События рынка: спрос (×1.4–1.8) или перепроизводство (×0.55–0.7) на ограниченное время
function marketEventFactor(s, id) {
  const e = s.market && s.market.event;
  if (!e || e.id !== id || s.playTime >= e.until) return 1;
  return e.mult;
}

function marketPrice(s, id) {
  if (RESOURCES[id].kind === 'science') return 0;
  return RESOURCES[id].basePrice * marketFactor(id, s.playTime) * priceMult(s)
       * marketPressureFactor(s, id) * marketEventFactor(s, id);
}

function addPressure(s, id, count) {
  const bp = RESOURCES[id].basePrice || 1;
  const add = Math.min(0.3, (count / (150 + 40 * bp)) * pressureMult(s));
  s.market.press[id] = Math.min(0.4, (s.market.press[id] || 0) + add);
}

function sell(s, id, count) {
  count = Math.floor(count);
  if (count <= 0 || RESOURCES[id].kind === 'science') return 0;
  if ((s.resources[id] || 0) < count) return 0;
  const price = marketPrice(s, id);
  const total = price * count;
  s.resources[id] -= count;
  s.credits += total;
  s.stats.totalSold += count;
  s.stats.totalEarned += total;
  addPressure(s, id, count);
  return total;
}

/* ---------- События и контракты ---------- */

function makeMarketEvent(s) {
  const pool = ORE_IDS.concat(MATERIAL_IDS).filter(id =>
    RESOURCES[id].rank <= s.rank && ((s.mines[id] > 0) || (s.shops[id] > 0)));
  if (!pool.length) return false;
  const id = pool[Math.floor(Math.random() * pool.length)];
  const boom = Math.random() < 0.65;
  const mult = boom ? 1.4 + Math.random() * 0.4 : 0.55 + Math.random() * 0.15;
  const until = s.playTime + 120 + Math.random() * 120;
  s.market.event = { id, mult, until, boom };
  pushLog(s, boom
    ? `📈 Спрос на ${RESOURCES[id].name}: цены ×${mult.toFixed(2)} на ${fmtTime(until - s.playTime)}.`
    : `📉 Избыток ${RESOURCES[id].name}: цены ×${mult.toFixed(2)} на ${fmtTime(until - s.playTime)}.`);
  return true;
}

function makeContract(s) {
  const pool = ORE_IDS.concat(MATERIAL_IDS).filter(id => RESOURCES[id].rank <= s.rank);
  const id = pool[Math.floor(Math.random() * pool.length)];
  const need = Math.round((10 + s.rank * 8) * (0.8 + Math.random() * 0.6));
  const reward = Math.round(need * RESOURCES[id].basePrice * (1.3 + Math.random() * 0.4)) + 40;
  const duration = 180 + Math.random() * 120;
  return { id, need, reward, duration, deadline: s.playTime + duration, accepted: false };
}

function acceptContract(s) {
  const c = s.market && s.market.contract;
  if (!c || c.accepted) return false;
  c.accepted = true;
  c.deadline = s.playTime + c.duration;
  pushLog(s, `📋 Контракт принят: ${c.need}× ${RESOURCES[c.id].name} за ${fmt(c.reward)} 💰 до ${fmtTime(c.duration)} на часах станции.`);
  return true;
}

function declineContract(s) {
  const c = s.market && s.market.contract;
  if (!c || c.accepted) return false;
  s.market.contract = null;
  s.market.contractCooldown = 45;
  pushLog(s, '📋 Контракт отклонён.');
  return true;
}

function contractDeliverable(s) {
  const c = s.market && s.market.contract;
  return !!(c && c.accepted && s.resources[c.id] >= c.need);
}

function deliverContract(s) {
  if (!contractDeliverable(s)) return 0;
  const c = s.market.contract;
  s.resources[c.id] -= c.need;
  s.credits += c.reward;
  s.stats.contracts = (s.stats.contracts || 0) + 1;
  s.market.contract = null;
  s.market.contractCooldown = 45;
  s.stats.totalEarned += c.reward;
  pushLog(s, `✅ Контракт выполнен: +${fmt(c.reward)} 💰.`);
  return c.reward;
}

/* ---------- Рыночный тик ---------- */

function marketTick(s, dt) {
  const m = s.market;
  // затухание давления продаж
  for (const id of Object.keys(m.press)) {
    m.press[id] *= Math.exp(-dt / 120);
    if (m.press[id] < 0.01) delete m.press[id];
  }
  // завершение события
  if (m.event && s.playTime >= m.event.until) {
    pushLog(s, `⚖️ Рынок вернулся к обычным ценам: ${RESOURCES[m.event.id].name}.`);
    m.event = null;
  }
  // новое событие
  if (!m.event && s.playTime >= m.nextEventAt) {
    if (makeMarketEvent(s)) m.nextEventAt = s.playTime + 180 + Math.random() * 180;
  }
  // контракты
  if (!m.contract) {
    if (m.contractCooldown > 0) {
      m.contractCooldown -= dt;
    } else if (s.playTime >= m.nextContractAt) {
      m.contract = makeContract(s);
      m.nextContractAt = s.playTime + 240 + Math.random() * 240;
      pushLog(s, `📋 Новый контракт: ${m.contract.need}× ${RESOURCES[m.contract.id].name} за ${fmt(m.contract.reward)} 💰.`);
    }
  } else if (c_expirable(m.contract, s)) {
    pushLog(s, '⌛ Срок контракта истёк. Поставщик улетел без сделки.');
    m.contract = null;
    m.contractCooldown = 60;
  }
  // история цен (точка раз в 5 с игрового времени, не более 60 точек на ресурс)
  m.histT += dt;
  if (m.histT >= 5) {
    m.histT = 0;
    for (const id of ORE_IDS.concat(MATERIAL_IDS)) {
      const arr = m.history[id] || (m.history[id] = []);
      arr.push([Math.round(s.playTime), Math.round(marketPrice(s, id) * 100) / 100]);
      if (arr.length > 60) arr.shift();
    }
  }
}

function c_expirable(c, s) {
  return c.accepted ? s.playTime >= c.deadline : s.playTime >= c.deadline + 120; // непринятый висит дольше
}

/* ---------- Добыча ---------- */

function mineTick(s, dt) {
  for (const id of ORE_IDS) {
    const lvl = s.mines[id] || 0;
    if (!lvl) continue;
    const amount = lvl * MINE_RATE * mineMult(s) * worldMineMult(s, id) * dt;
    addRes(s, id, amount);
    s.stats.totalMined += amount;
  }
}

function manualMine(s, id) {
  if (!ORE_IDS.includes(id)) return 0;
  const lvl = s.mines[id] || 0;
  if (!lvl) return 0;
  const amount = clickPowerOf(s);
  const got = addRes(s, id, amount);
  s.stats.totalMined += got;
  s.stats.manualMined += got;
  s.stats.clicks += 1;
  return got;
}

/* ---------- Переработка ---------- */

function craftOne(s, id) {
  const r = RECIPES[id];
  if (!r || !(s.shops[id] > 0)) return false;
  for (const [k, need] of Object.entries(r.input)) {
    if ((s.resources[k] || 0) < need) return false;
  }
  if (s.energy < r.energy) return false;
  if (capacity(s) - s.resources[r.output] < 1) return false;
  for (const [k, need] of Object.entries(r.input)) s.resources[k] -= need;
  s.energy -= r.energy;
  addRes(s, r.output, 1);
  s.stats.totalCrafted += 1;
  return true;
}

function processTick(s, dt) {
  const mult = factoryMult(s);
  for (const [id, r] of Object.entries(RECIPES)) {
    const lvl = s.shops[id] || 0;
    if (!lvl || !s.recipesOn[id]) continue;
    const rateMult = id === 'lab' ? scienceMult(s) : mult;
    let units = r.outRate * lvl * rateMult * dt;
    for (const [k, need] of Object.entries(r.input)) {
      units = Math.min(units, (s.resources[k] || 0) / need);
    }
    units = Math.min(units, s.energy / r.energy);
    units = Math.min(units, capacity(s) - s.resources[r.output]);
    if (units <= 1e-9) continue;
    for (const [k, need] of Object.entries(r.input)) s.resources[k] -= need * units;
    s.energy -= r.energy * units;
    addRes(s, r.output, units);
    s.stats.totalCrafted += units;
  }
}

/* ---------- Реактор ---------- */

function reactorTick(s, dt) {
  const gen = reactorGenOf(s) * dt;
  s.energy = Math.min(reactorCapOf(s), s.energy + gen);
}

/* ---------- Улучшения ---------- */

const UPGRADE_DEFS = {
  reactor: {
    name: 'Реактор', icon: '⚡',
    desc: s => `Генерация ${fmt(reactorGenOf(s))}/с → ${fmt(reactorGenOf(s) + 2)}/с, ёмкость ${fmt(reactorCapOf(s))} → ${fmt(reactorCapOf(s) + 60)}`,
    cost: s => ({ credits: reactorCost(s.upg.reactor) }),
  },
  storage: {
    name: 'Склад', icon: '📦',
    desc: s => `Вместимость каждого ресурса ${fmt(storageCap(s.upg.storage))} → ${fmt(storageCap(s.upg.storage + 1))} (без учёта технологий)`,
    cost: s => ({ credits: storageCost(s.upg.storage) }),
  },
  manual: {
    name: 'Экзоскелет добытчика', icon: '🦾',
    desc: s => `Сила ручной добычи ${fmt(clickPowerOf(s))} → ${fmt(clickPowerOf(s) + 1)}`,
    cost: s => ({ credits: manualCost(s.upg.manual) }),
  },
};

function buyUpgrade(s, kind) {
  const def = UPGRADE_DEFS[kind];
  if (!def) return false;
  const cost = def.cost(s);
  if (!pay(s, cost)) return false;
  s.upg[kind] += 1;
  pushLog(s, `Модернизация: ${def.name} → уровень ${s.upg[kind]}.`);
  return true;
}

function buyMine(s, id) {
  if (!ORE_IDS.includes(id)) return false;
  const cost = { credits: mineCost(id, s.mines[id]) };
  if (!pay(s, cost)) return false;
  s.mines[id] += 1;
  if (s.mines[id] === 1) pushLog(s, `Построена шахта: ${RESOURCES[id].name}.`);
  return true;
}

function buyShop(s, id) {
  const r = RECIPES[id];
  if (!r) return false;
  const cost = { credits: shopCost(id, s.shops[id]) };
  if (!pay(s, cost)) return false;
  s.shops[id] += 1;
  s.recipesOn[id] = true;
  pushLog(s, `Запущен цех: ${r.name} (уровень ${s.shops[id]}).`);
  return true;
}

function toggleRecipe(s, id) {
  if (!(s.shops[id] > 0)) return false;
  s.recipesOn[id] = !s.recipesOn[id];
  return true;
}

/* ---------- Технологии ---------- */

function buyTech(s, id) {
  const t = TECHS.find(x => x.id === id);
  if (!t || s.tech[id]) return false;
  if (!t.req.every(r => s.tech[r])) return false;
  if ((s.resources.data || 0) < t.cost) return false;
  s.resources.data -= t.cost;
  s.tech[id] = true;
  s.stats.techs += 1;
  pushLog(s, `🔬 Изучена технология: ${t.name}.`);
  return true;
}

function techAvailable(s, id) {
  const t = TECHS.find(x => x.id === id);
  if (!t) return false;
  return !s.tech[id] && t.req.every(r => s.tech[r]);
}

/* ---------- Ранги ---------- */

function rankUpAvailable(s) {
  const next = RANKS[s.rank];
  return !!next && canAfford(s, next.cost);
}

function rankUp(s) {
  const next = RANKS[s.rank];
  if (!next || !pay(s, next.cost)) return false;
  s.rank += 1;
  s.stats.rankUps += 1;
  pushLog(s, `📈 Новый ранг станции: ${next.name}. ${next.perk}`);
  if (s.rank === RANKS.length) s.won = true;
  return true;
}

/* ---------- Главный тик ---------- */

/* ---------- События мира (v3.4) ---------- */

const WORLD_EVENT_DEFS = {
  storm:  { name: 'Ионная буря', icon: '⚡', dur: [120, 180] },
  vein:   { name: 'Залежь',      icon: '💠', dur: [90, 150] },
  trader: { name: 'Торговец',    icon: '🛒', dur: [60, 90] },
};

function makeWorldEvent(s) {
  const roll = Math.random();
  const kind = roll < 0.45 ? 'storm' : roll < 0.75 ? 'vein' : 'trader';
  const def = WORLD_EVENT_DEFS[kind];
  const dur = Math.round(def.dur[0] + Math.random() * (def.dur[1] - def.dur[0]));
  let id = null;
  if (kind === 'vein') id = ORE_IDS[Math.floor(Math.random() * ORE_IDS.length)];
  if (kind === 'trader') {
    const pool = ORE_IDS.concat(MATERIAL_IDS);
    id = pool[Math.floor(Math.random() * pool.length)];
  }
  s.world = { kind, id, until: s.playTime + dur, nextAt: s.playTime + dur + 180 + Math.random() * 120 };
  s.stats.worldEvents = (s.stats.worldEvents || 0) + 1;
  let note = `⚡ ${def.name}!`;
  if (kind === 'storm') note += ' Бури глушат шахты: добыча −50% на время бури.';
  if (kind === 'vein') note += ` Обнаружена жила: ${RESOURCES[id].name} ×2 пока буря не кончится.`;
  if (kind === 'trader') note += ` Торговец платит за ${RESOURCES[id].name} ×1.5 — время продавать.`;
  pushLog(s, note);
  return s.world;
}

function worldMineMult(s, id) {
  const w = s.world;
  if (!w || !w.kind || s.playTime >= w.until) return 1;
  if (w.kind === 'storm') return 0.5;
  if (w.kind === 'vein' && w.id === id) return 2;
  return 1;
}

function worldPriceFactor(s, id) {
  const w = s.world;
  if (!w || w.kind !== 'trader' || w.id !== id || s.playTime >= w.until) return 1;
  return 1.5;
}

function worldTick(s) {
  const w = s.world;
  if (w.kind) {
    if (s.playTime >= w.until) {
      pushLog(s, `✅ ${WORLD_EVENT_DEFS[w.kind].name} закончилась.`);
      s.world = { kind: null, id: null, until: 0, nextAt: w.nextAt };
    }
    return;
  }
  if (s.playTime >= w.nextAt) makeWorldEvent(s);
}

function tick(s, dt) {
  if (dt <= 0) return;
  s.playTime += dt;
  s.lastSeen = Date.now();
  reactorTick(s, dt);
  mineTick(s, dt);
  processTick(s, dt);
  marketTick(s, dt);
  statsTick(s, dt);
  fleetTick(s);
  logisticsTick(s);
  worldTick(s);
  achievementsTick(s);
}

/* История для аналитики: точка раз в 10 с игрового времени, не более 72 точек (12 минут) */
function statsTick(s, dt) {
  s.statsHistoryT += dt;
  if (s.statsHistoryT < 10) return;
  s.statsHistoryT = 0;
  s.statsHistory.push([Math.round(s.playTime), Math.round(s.stats.totalEarned), Math.round(s.stats.totalMined)]);
  if (s.statsHistory.length > 72) s.statsHistory.shift();
}

/* ---------- Флот и экспедиции (v3.1) ---------- */

const FLEET_LOCS = {
  field: {
    name: 'Астероидное поле', icon: '🪨', dur: 120, risk: 0.10, req: 1,
    note: 'Рудные обломки: железо и медь.',
    loot: { iron: [30, 70], copper: [15, 45] },
  },
  wrecks: {
    name: 'Обломки корабля', icon: '🛰', dur: 180, risk: 0.15, req: 2,
    note: 'Затонувшие грузы: готовые изделия.',
    loot: { ingot: [6, 14], wire: [4, 12], plate: [2, 9], electronics: [1, 5] },
  },
  vein: {
    name: 'Кристаллическая жила', icon: '💎', dur: 240, risk: 0.25, req: 3,
    note: 'Кристаллы и данные разведки.',
    loot: { crystal: [10, 28], data: [6, 20] },
  },
};

function droneCost(n, shipyardLvl) { return Math.round(1200 * Math.pow(1.7, n) * (1 - 0.12 * (shipyardLvl || 0))); }

function makeLoot(loc, s, yieldMult) {
  const m = (1 + (s.rank - 1) * 0.4) * (yieldMult || 1) * shipyardYieldMult(s);
  const r = {};
  for (const [id, [lo, hi]] of Object.entries(loc.loot)) {
    r[id] = Math.max(1, Math.round((lo + Math.random() * (hi - lo)) * m));
  }
  return r;
}

function buyDrone(s) {
  const cost = droneCost(s.fleet.drones);
  if (s.credits < cost) return false;
  s.credits -= cost;
  s.fleet.drones += 1;
  pushLog(s, `🤖 В флот добавлен дрон №${s.fleet.drones}. Теперь экипаж занимает экспедициями до ${s.fleet.drones} рейсов одновременно.`);
  return true;
}

function dispatchFleet(s, locId) {
  const loc = FLEET_LOCS[locId];
  if (!loc || s.rank < loc.req) return false;
  if (s.fleet.exp.length >= s.fleet.drones) return false;
  const loot = makeLoot(loc, s, fleetYieldMult(s) * shipyardYieldMult(s));
  const dur = Math.max(15, Math.round(loc.dur * fleetSpeedFactor(s) * shipyardSpeedFactor(s)));
  s.fleet.exp.push({
    loc: locId, start: s.playTime, dur, until: s.playTime + dur,
    risk: loc.risk * fleetRiskFactor(s), loot,
  });
  s.stats.expeditions = (s.stats.expeditions || 0) + 1;
  pushLog(s, `🚀 Дрон отправлен: «${loc.name}» (вернётся через ${fmtTime(loc.dur)}).`);
  return true;
}

function recallFleet(s, idx) {
  const e = s.fleet.exp[idx];
  if (!e) return false;
  s.fleet.exp.splice(idx, 1);
  pushLog(s, `↩️ Дрон отозван с «${FLEET_LOCS[e.loc].name}»; груз потерян.`);
  return true;
}

/* Возврат дронов по сроку. Экспедиции живут только в онлайн-времени: офлайн флот ждёт. */
function fleetTick(s) {
  const f = s.fleet;
  for (let i = f.exp.length - 1; i >= 0; i--) {
    const e = f.exp[i];
    if (s.playTime < e.until) continue;
    const loc = FLEET_LOCS[e.loc];
    if (Math.random() >= e.risk) {
      const got = [];
      for (const [id, n] of Object.entries(e.loot)) {
        const added = addRes(s, id, n);
        if (added > 0.5) got.push(`${RESOURCES[id].name} +${fmt(added)}`);
      }
      pushLog(s, `🚀 Дрон вернулся с «${loc.name}»: ${got.length ? got.join(', ') : 'склад уже был полон'}.`);
    } else {
      const partial = [];
      for (const [id, n] of Object.entries(e.loot)) {
        const added = addRes(s, id, n * 0.3);
        if (added > 0.5) partial.push(`${RESOURCES[id].name} +${fmt(added)}`);
      }
      pushLog(s, `⚠️ Дрон вернулся с «${loc.name}» повреждённым: груз частично потерян${partial.length ? ' (' + partial.join(', ') + ')' : ''}.`);
    }
    f.exp.splice(i, 1);
  }
}

/* ---------- Логистика: челнок автопродажи (v3.3) ---------- */

const LOGISTICS_INTERVAL = 45; // секунд между рейсами челнока

function toggleLogistics(s) {
  const L = s.logistics;
  L.enabled = !L.enabled;
  if (L.enabled) {
    let any = false;
    for (const v of Object.values(L.items)) if (v) { any = true; break; }
    if (!any) for (const id of ORE_IDS.concat(MATERIAL_IDS)) L.items[id] = true;
    L.nextRun = s.playTime + LOGISTICS_INTERVAL;
    pushLog(s, '📦 Челнок автопродажи активирован: продаёт излишки выше порога при благоприятной цене.');
  } else {
    pushLog(s, '📦 Челнок автопродажи выключен.');
  }
  return true;
}

/* Продаёт только излишки выше порога и только при факторе цены ≥ 1 — не давит рынок.
   Работает только в онлайне (офлайн челнок ждёт, как и флот). */
function logisticsTick(s) {
  const L = s.logistics;
  if (!L.enabled || s.playTime < L.nextRun) return;
  L.nextRun = s.playTime + LOGISTICS_INTERVAL;
  L.lastShuttle = s.playTime;
  const keep = capacity(s) * L.threshold;
  let soldTotal = 0;
  for (const id of ORE_IDS.concat(MATERIAL_IDS)) {
    if (!L.items[id]) continue;
    const factor = marketFactor(id, s.playTime) * marketEventFactor(s, id) * marketPressureFactor(s, id) * worldPriceFactor(s, id);
    if (factor < 0.999) continue;
    const surplus = Math.floor(s.resources[id] - keep);
    if (surplus < 1) continue;
    soldTotal += sell(s, id, surplus);
  }
  if (soldTotal > 0) pushLog(s, `📦 Челнок продал излишки за ${fmt(soldTotal)} 💰.`);
}

/* ---------- Достижения (v3.6) ---------- */

const ACHIEVEMENTS = [
  { id: 'ironage',     name: 'Железный век',        desc: 'Добыть 500 железа',            reward: 300,   check: s => s.stats.totalMined >= 500 },
  { id: 'copperflow',  name: 'Медный поток',        desc: 'Продать 100 меди',             reward: 400,   check: s => s.stats.totalSold >= 100 },
  { id: 'firsttech',   name: 'Первая ласточка',     desc: 'Купить первую технологию',     reward: 500,   check: s => s.stats.techs >= 1 },
  { id: 'expedition',  name: 'Разведчик',           desc: 'Отправить первую экспедицию',  reward: 500,   check: s => (s.stats.expeditions || 0) >= 1 },
  { id: 'dronefl',     name: 'Эскадрилья',          desc: 'Три дрона в ангаре',           reward: 800,   check: s => s.fleet.drones >= 3 },
  { id: 'contracts3',  name: 'Надёжный партнёр',    desc: 'Сдать 3 контракта',            reward: 1200,  check: s => (s.stats.contracts || 0) >= 3 },
  { id: 'rich50k',     name: 'Полтинник тысяч',     desc: 'Накопить 50 000 кредитов',     reward: 2000,  check: s => s.credits >= 50000 },
  { id: 'factories6',  name: 'Индустрия',           desc: 'Построить все 6 базовых цехов', reward: 1500, check: s => ['ingot','wire','plate','alloy','electronics','core'].every(k => s.shops[k] > 0) },
  { id: 'shuttle',     name: 'Автопилот сбыта',     desc: 'Включить челнок автопродажи',  reward: 600,   check: s => s.logistics.enabled },
  { id: 'science1',    name: 'Академик',            desc: 'Нанять главного учёного',      reward: 1000,  check: s => !!s.crew.scientist },
  { id: 'storm1',      name: 'Сквозь бурю',         desc: 'Пережить событие мира',        reward: 700,   check: s => (s.stats.worldEvents || 0) >= 1 },
  { id: 'rank3',       name: 'Промышленная база',   desc: 'Достичь ранга 3',              reward: 1500,  check: s => s.rank >= 3 },
  { id: 'rank5',       name: 'Ядро Галактики',      desc: 'Достичь ранга 5',              reward: 5000,  check: s => s.rank >= 5 },
];

function achievementsTick(s) {
  let gained = 0;
  for (const a of ACHIEVEMENTS) {
    if (s.achieved[a.id]) continue;
    if (a.check(s)) {
      s.achieved[a.id] = Math.round(s.playTime) || 1;
      s.credits += a.reward;
      pushLog(s, `🏅 Достижение «${a.name}»! Награда: ${fmt(a.reward)} 💰`);
      gained += 1;
    }
  }
  return gained;
}

function isSoundOn(s) { return !!s.sound; }

/* ---------- Оффлайн-прогресс ---------- */

function offlineProgress(s) {
  const now = Date.now();
  let dt = (now - (s.lastSeen || now)) / 1000;
  if (!(dt > 5)) return null;
  const capped = Math.min(dt, OFFLINE_CAP_SECONDS);
  s.lastSeen = now;
  // Энергия восполняется, добыча идёт (переработка и рынок — только в онлайне)
  s.energy = Math.min(reactorCapOf(s), s.energy + reactorGenOf(s) * capped);
  const mult = mineMult(s);
  const report = [];
  for (const id of ORE_IDS) {
    const lvl = s.mines[id] || 0;
    if (!lvl) continue;
    const amount = lvl * MINE_RATE * mult * capped;
    const got = addRes(s, id, amount);
    s.stats.totalMined += got;
    if (got >= 0.5) report.push(`${RESOURCES[id].name}: +${fmt(got)}`);
  }
  if (report.length) {
    const note = `Пока вас не было (${fmtTime(capped)}): ${report.join(', ')}.`;
    pushLog(s, note);
    return note;
  }
  return null;
}

/* ---------- Сохранение ---------- */

function serialize(s) { return JSON.stringify(s); }

function storageAvailable() {
  try {
    if (typeof localStorage === 'undefined') return false;
    const k = '__astromine_test__';
    localStorage.setItem(k, '1');
    localStorage.removeItem(k);
    return true;
  } catch (e) { return false; }
}

function saveGame(s) {
  s.lastSeen = Date.now();
  if (!storageAvailable()) return false;
  try {
    localStorage.setItem(SAVE_KEY, serialize(s));
    return true;
  } catch (e) { return false; }
}

function loadGame() {
  if (!storageAvailable()) return null;
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    return migrate(JSON.parse(raw));
  } catch (e) { return null; }
}

function hasSave() {
  if (!storageAvailable()) return false;
  return !!localStorage.getItem(SAVE_KEY);
}

function deleteSave() {
  if (!storageAvailable()) return;
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* пусто */ }
}

/* Экспорт / импорт сохранения (работает и без localStorage) */
function encodeSave(s) {
  const json = serialize(s);
  if (typeof btoa === 'function') return btoa(unescape(encodeURIComponent(json)));
  return Buffer.from(json, 'utf8').toString('base64');
}

function decodeSave(str) {
  try {
    const json = typeof atob === 'function'
      ? decodeURIComponent(escape(atob(str.trim())))
      : Buffer.from(str.trim(), 'base64').toString('utf8');
    return migrate(JSON.parse(json));
  } catch (e) { return null; }
}

/* ---------- Форматирование ---------- */

function fmt(n) {
  if (typeof n !== 'number' || !isFinite(n)) return '?';
  if (Math.abs(n) >= 1e9) return (n / 1e9).toFixed(2) + ' млрд';
  if (Math.abs(n) >= 1e6) return (n / 1e6).toFixed(2) + ' млн';
  if (Math.abs(n) >= 1e4) return (n / 1e3).toFixed(1) + ' тыс.';
  if (Number.isInteger(n)) return String(n);
  return (Math.round(n * 100) / 100).toString();
}

function fmtTime(sec) {
  sec = Math.floor(sec);
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), ss = sec % 60;
  if (h) return `${h} ч ${m} мин`;
  if (m) return `${m} мин ${ss} с`;
  return `${ss} с`;
}

/* ---------- Экспорт модуля ---------- */

const Game = {
  SAVE_KEY, OFFLINE_CAP_SECONDS, RANKS, RESOURCES, ORE_IDS, MATERIAL_IDS, SCIENCE_IDS,
  isSoundOn,
  RECIPES, MINE_RATE, UPGRADE_DEFS, TECHS, TECH_BRANCHES,
  mineCost, shopCost, reactorCost, storageCost, manualCost,
  reactorGen, reactorCap, storageCap, clickPower, rankMult,
  reactorGenOf, reactorCapOf, clickPowerOf, mineMult, factoryMult, scienceMult, priceMult, capacity,
  techMult, techBonus, buyTech, techAvailable,
  newGame, migrate, pushLog, addRes, canAfford, pay, costText,
  marketFactor, marketPressureFactor, marketEventFactor, marketPrice, sell, addPressure,
  makeMarketEvent, makeContract, acceptContract, declineContract, contractDeliverable, deliverContract,
  marketTick, statsTick,
  FLEET_LOCS, droneCost, buyDrone, dispatchFleet, recallFleet, fleetTick,
  fleetYieldMult, fleetRiskFactor, fleetSpeedFactor, pressureMult,
  LOGISTICS_INTERVAL, toggleLogistics, logisticsTick,
  WORLD_EVENT_DEFS, makeWorldEvent, worldMineMult, worldPriceFactor, worldTick,
  SHIPYARD_MAX, shipyardCost, buyShipyard, shipyardYieldMult, shipyardSpeedFactor,
  CREW_DEFS, hireCrew, crewMult,
  ACHIEVEMENTS, achievementsTick,
  mineTick, manualMine, craftOne, processTick, reactorTick,
  buyUpgrade, buyMine, buyShop, toggleRecipe, rankUpAvailable, rankUp,
  tick, offlineProgress,
  serialize, storageAvailable, saveGame, loadGame, hasSave, deleteSave,
  encodeSave, decodeSave, fmt, fmtTime,
};

if (typeof module !== 'undefined' && module.exports) module.exports = Game;
if (typeof window !== 'undefined') window.Game = Game;
