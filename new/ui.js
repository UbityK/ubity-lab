'use strict';
/* =====================================================================
   АСТРО-ПРИИСК — интерфейс. Работает поверх Game (game.js) и Scene (scene.js).
   Обработчики — через делегирование событий. Рендер двухслойный:
   • полный перерендер вкладки — только при смене вкладки или структуры состояния
     (кнопки не пересоздаются каждые 250 мс — клики больше не теряются);
   • живые значения — точечные обновления по data-bind без замены DOM.
   ===================================================================== */

(function () {
  const G = window.Game;

  /* ---------- Звук: синтез WebAudio, без файлов ---------- */

  const Synth = (() => {
    let ctx = null;
    function ensure() {
      if (ctx) return ctx;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
      } catch (e) { ctx = null; }
      return ctx;
    }
    function tone(freq, dur, type, vol, delay) {
      const c = ensure();
      if (!c) return;
      try {
        const t0 = c.currentTime + (delay || 0);
        const osc = c.createOscillator();
        const g = c.createGain();
        osc.type = type || 'sine';
        osc.frequency.setValueAtTime(freq, t0);
        g.gain.setValueAtTime(vol || 0.08, t0);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(g); g.connect(c.destination);
        osc.start(t0); osc.stop(t0 + dur + 0.02);
      } catch (e) { /* звук не критичен */ }
    }
    const SOUNDS = {
      click:    () => tone(660, 0.07, 'square', 0.05),
      buy:      () => { tone(440, 0.09, 'sine', 0.07); tone(660, 0.12, 'sine', 0.07, 0.09); },
      sell:     () => { tone(660, 0.09, 'sine', 0.06); tone(440, 0.12, 'sine', 0.06, 0.09); },
      rank:     () => { tone(523, 0.14, 'sine', 0.09); tone(659, 0.14, 'sine', 0.09, 0.12); tone(784, 0.22, 'sine', 0.1, 0.24); },
      dispatch: () => tone(330, 0.25, 'sawtooth', 0.05),
      back:     () => { tone(523, 0.12, 'sine', 0.07); tone(392, 0.18, 'sine', 0.07, 0.1); },
      tech:     () => { tone(880, 0.1, 'triangle', 0.07); tone(1175, 0.16, 'triangle', 0.07, 0.1); },
      error:    () => tone(180, 0.2, 'square', 0.06),
      win:      () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, 'sine', 0.1, i * 0.16)); },
    };
    return {
      play(name) {
        if (!S || !S.sound) return;
        const fn = SOUNDS[name];
        if (fn) fn();
      },
      available: () => !!(window.AudioContext || window.webkitAudioContext),
    };
  })();

  let S = null;          // состояние игры
  let currentTab = 'overview';
  let selectedChart = 'iron';
  let renderTimer = null;
  let autosaveTimer = null;
  let sceneRAF = null;
  let lastSig = '';

  const $ = id => document.getElementById(id);
  const esc = t => String(t).replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- Модальные окна ---------- */

  function showModal(title, bodyHTML, actions) {
    $('modal-title').textContent = title;
    $('modal-body').innerHTML = bodyHTML;
    const box = $('modal-actions');
    box.innerHTML = '';
    for (const a of actions) {
      const b = document.createElement('button');
      b.className = 'btn ' + (a.cls || '');
      b.textContent = a.label;
      b.addEventListener('click', () => { if (!a.keep) hideModal(); if (a.fn) a.fn(); });
      box.appendChild(b);
    }
    $('modal-overlay').classList.remove('hidden');
  }

  function hideModal() { $('modal-overlay').classList.add('hidden'); }

  function toast(text) {
    const t = $('toast');
    t.textContent = text;
    t.classList.remove('hidden');
    clearTimeout(toast._tm);
    toast._tm = setTimeout(() => t.classList.add('hidden'), 2600);
  }

  /* ---------- Навигация ---------- */

  function showMenu() {
    $('game-screen').classList.add('hidden');
    $('menu-screen').classList.remove('hidden');
    const has = G.hasSave();
    $('btn-continue').style.display = has ? '' : 'none';
    $('menu-saveinfo').textContent = has
      ? 'Найдено сохранение. Прогресс хранится локально в браузере.'
      : 'Сохранений пока нет — начните новую игру.';
  }

  function showGame() {
    $('menu-screen').classList.add('hidden');
    $('game-screen').classList.remove('hidden');
    startLoops();
    renderAll();
  }

  function newGameFlow() {
    if (G.hasSave()) {
      showModal('Новая игра',
        '<p>Старое сохранение будет удалено без возможности восстановления. Начать заново?</p>',
        [
          { label: 'Отмена' },
          { label: 'Начать заново', cls: 'btn-danger', fn: () => { G.deleteSave(); startNew(); } },
        ]);
    } else {
      startNew();
    }
  }

  function startNew() {
    S = G.newGame('Командир');
    G.pushLog(S, 'Станция развёрнута на орбите астероида. Добро пожаловать, командир!');
    G.saveGame(S);
    showGame();
    toast('Новая игра начата. Добро пожаловать на борт!');
    if (!S.tour) showTour();
  }

  function showTour() {
    showModal('⛏ Добро пожаловать на АСТРО-ПРИИСК!', `
      <p>Вы — командир шахтёрской станции на орбите астероида. Короткий курс молодого бойца:</p>
      <p><b>1. Добывайте.</b> Вкладка «Добыча» (клавиша <b>1</b>): кликайте по руде или покупайте шахты — они работают сами.</p>
      <p><b>2. Перерабатывайте.</b> Вкладка «Переработка» (<b>2</b>): стройте цеха — руда превращается в слитки, катушки и модули. Включайте рецепты, следите за энергией.</p>
      <p><b>3. Продавайте умно.</b> Вкладка «Рынок» (<b>3</b>): цены ходят вверх и вниз. Продавайте на подъёме, крупные партии роняют цену.</p>
      <p><b>4. Развивайтесь.</b> Вкладка «Станция» (<b>8</b>): реактор, склад, повышение ранга, верфь и экипаж. Ранги открывают новые ресурсы и цеха.</p>
      <p><b>5. Исследуйте.</b> Вкладка «Наука» (<b>6</b>): лаборатория генерирует данные, технологии дают постоянные бонусы.</p>
      <p><b>6. Летайте.</b> Вкладка «Флот» (<b>7</b>): дроны добывают вдали от станции — осторожно, есть риск потерять груз.</p>
      <p class="dim">Сверху — живая сцена вашей станции. Прогресс сохраняется автоматически.</p>`,
      [{ label: 'Понятно, к работе!', cls: 'btn-primary', fn: () => { if (S) S.tour = true; G.saveGame(S); } }]);
  }

  /* ---------- Экспорт / импорт ---------- */

  function exportSave() {
    if (!S) return;
    const blob = new Blob([G.encodeSave(S)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'astromine-save.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('Файл сохранения скачан.');
  }

  function importSaveFlow() {
    $('import-file').value = '';
    $('import-file').click();
  }

  function onImportFile(ev) {
    const f = ev.target.files && ev.target.files[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      const s = G.decodeSave(String(reader.result));
      if (!s) { toast('Файл повреждён или это не сохранение игры.'); return; }
      showModal('Загрузить сохранение?',
        `<p>Командир: <b>${esc(s.commander)}</b>, ранг ${s.rank} — «${esc(G.RANKS[s.rank - 1].name)}», кредитов: ${G.fmt(s.credits)}.</p><p>Текущая игра будет заменена.</p>`,
        [
          { label: 'Отмена' },
          { label: 'Загрузить', cls: 'btn-primary', fn: () => { S = s; G.saveGame(S); showGame(); toast('Сохранение загружено.'); } },
        ]);
    };
    reader.readAsText(f);
  }

  /* ---------- Сигнатура структуры состояния ----------
     Меняется только тогда, когда разметке вкладки нужен полный перерендер:
     уровни шахт/цехов, улучшения, технологии, события/контракты, переключение рецептов. */
  function stateSig() {
    const m = S.market;
    const on = Object.entries(S.recipesOn).filter(([, v]) => v).map(([k]) => k).sort().join('');
    return [
      currentTab,
      S.rank,
      JSON.stringify(S.mines),
      JSON.stringify(S.shops),
      JSON.stringify(S.upg),
      Object.keys(S.tech).sort().join(','),
      S.market.event ? S.market.event.id + (S.market.event.boom ? 'b' : 'c') : '-',
      m.contract ? m.contract.id + ':' + (m.contract.accepted ? 'a' : 'n') : '-',
      on,
      S.won ? 'w' : '',
      S.world && S.world.kind ? S.world.kind + ':' + (S.world.id || '-') : '-',
      Object.keys(S.achieved || {}).filter(k => S.achieved[k]).length,
    ].join('|');
  }

  /* ---------- Действия ---------- */

  const STRUCTURAL = new Set([
    'buy-mine', 'toggle-recipe', 'buy-shop', 'buy-upg', 'rank-up',
    'buy-tech', 'deliver-contract', 'select-chart',
    'buy-drone', 'dispatch-fleet', 'recall-fleet',
    'log-enable', 'log-item', 'log-thr',
    'build-shipyard', 'hire-crew',
  ]);

  const ACTIONS = {
    'click-mine': id => { const got = G.manualMine(S, id); if (got > 0) pulseMine(id); },
    'buy-mine': id => {
      const cost = G.mineCost(id, S.mines[id]);
      if (G.buyMine(S, id)) { toast(`Шахта «${G.RESOURCES[id].name}» → уровень ${S.mines[id]}`); }
      else toast(`Не хватает кредитов: нужно ${G.fmt(cost)} 💰`);
    },
    'toggle-recipe': id => { if (G.toggleRecipe(S, id)) toast(`Цех «${G.RECIPES[id].name}»: ${S.recipesOn[id] ? 'работает' : 'остановлен'}`); },
    'buy-shop': id => {
      const cost = G.shopCost(id, S.shops[id]);
      if (G.buyShop(S, id)) toast(`Цех «${G.RECIPES[id].name}» → уровень ${S.shops[id]}`);
      else toast(`Не хватает кредитов: нужно ${G.fmt(cost)} 💰`);
    },
    'craft': id => {
      let n = 0;
      for (let i = 0; i < 10; i++) if (G.craftOne(S, id)) n++;
      if (!n) toast('Не хватает ресурсов, энергии или места на складе.');
    },
    'sell': data => { const [id, n] = data.split(':'); const got = G.sell(S, id, n === 'all' ? S.resources[id] : Number(n)); if (got > 0) toast(`Продано за ${G.fmt(got)} 💰`); else toast('Нечего продавать.'); },
    'buy-upg': kind => {
      if (G.buyUpgrade(S, kind)) toast(`Улучшено: ${G.UPGRADE_DEFS[kind].name} → уровень ${S.upg[kind]}`);
      else toast('Не хватает кредитов.');
    },
    'rank-up': () => {
      if (!G.rankUpAvailable(S)) { toast('Не хватает кредитов или ресурсов для повышения ранга.'); return; }
      const next = G.RANKS[S.rank];
      G.rankUp(S);
      if (S.won) showVictory();
      else toast(`Ранг повышен: «${G.RANKS[S.rank - 1].name}»!`);
    },
    'buy-tech': id => {
      if (G.buyTech(S, id)) {
        const t = G.TECHS.find(x => x.id === id);
        toast(`🔬 Изучено: ${t.name}`);
      } else toast('Нужны данные исследований или неизучены зависимости.');
    },
    'accept-contract': () => { if (G.acceptContract(S)) renderTab(); else toast('Контракт уже принят.'); },
    'decline-contract': () => { if (G.declineContract(S)) renderTab(); },
    'deliver-contract': () => {
      const got = G.deliverContract(S);
      if (got > 0) toast(`Контракт выполнен: +${G.fmt(got)} 💰`);
      else toast('Нужно собрать и привезти весь объём на склад.');
    },
    'select-chart': id => { selectedChart = id; renderTab(); },
    'buy-drone': () => {
      const cost = G.droneCost(S.fleet.drones);
      if (G.buyDrone(S)) toast(`🤖 Дрон в строю! Всего: ${S.fleet.drones}`);
      else toast(`Не хватает кредитов: нужно ${G.fmt(cost)} 💰`);
    },
    'dispatch-fleet': locId => {
      if (G.dispatchFleet(S, locId)) renderTab();
      else toast(S.fleet.exp.length >= S.fleet.drones ? 'Все дроны заняты — купите ещё.' : 'Локация пока недоступна.');
    },
    'recall-fleet': idx => {
      if (G.recallFleet(S, Number(idx))) renderTab();
    },
    'log-enable': () => { if (G.toggleLogistics(S)) renderTab(); },
    'log-item': id => { S.logistics.items[id] = !S.logistics.items[id]; renderTab(); },
    'log-thr': v => { S.logistics.threshold = Number(v); renderTab(); },
    'build-shipyard': () => { if (G.buyShipyard(S)) { Synth.play('buy'); renderTab(); } else { Synth.play('error'); toast(G.builds.shipyard >= G.SHIPYARD_MAX ? 'Верфь максимального уровня.' : `Нужно ${G.fmt(G.shipyardCost(S.builds.shipyard))} 💰`); } },
    'hire-crew': id => { if (G.hireCrew(S, id)) { Synth.play('buy'); renderTab(); } else { Synth.play('error'); toast(S.crew[id] ? 'Эта должность уже занята.' : `Нужно ${G.fmt(G.CREW_DEFS[id].cost)} 💰`); } },
    'toggle-sound': () => { S.sound = !S.sound; renderTop(); if (S.sound) Synth.play('click'); },
  };

  function soundFor(act) {
    if (/^sell-|^sell$/.test(act)) return 'sell';
    if (/^(buy-mine|buy-shop|buy-upg|rank-up|hire-crew|build-shipyard|accept-contract)$/.test(act)) return 'buy';
    if (/^buy-tech$/.test(act)) return 'tech';
    if (/^dispatch-/.test(act)) return 'dispatch';
    if (/^recall-/.test(act)) return 'back';
    if (/^deliver-contract$/.test(act)) return 'rank';
    if (/^click-mine$|^toggle-recipe$/.test(act)) return 'click';
    return null;
  }

  document.getElementById('tab-content').addEventListener('click', ev => {
    const el = ev.target.closest('[data-action]');
    if (!el || !S) return;
    const act = el.dataset.action;
    if (act === 'sell') ACTIONS.sell(el.dataset.arg || '');
    else if (ACTIONS[act]) ACTIONS[act](el.dataset.arg || '');
    const snd = soundFor(act);
    if (snd) Synth.play(snd);
    if (STRUCTURAL.has(act)) renderTab();
  });

  function pulseMine(id) {
    const el = document.querySelector(`[data-action="click-mine"][data-arg="${id}"]`);
    if (!el) return;
    el.classList.remove('pulse');
    void el.offsetWidth;
    el.classList.add('pulse');
  }

  /* ---------- Рендер ---------- */

  function renderAll() {
    renderTop();
    renderTab();
  }

  function renderTop() {
    $('hud-station-name').textContent = `⛏ АСТРО-ПРИИСК · ${S.commander}`;
    $('hud-rank').textContent = `Ранг ${S.rank}: ${G.RANKS[S.rank - 1].name}`;
    const cap = G.reactorCapOf(S);
    $('hud-energy-fill').style.width = Math.min(100, 100 * S.energy / cap) + '%';
    const sb = document.getElementById('btn-sound');
    if (sb) sb.textContent = S.sound ? '🔊' : '🔇';
  }

  function card(inner, cls) { return `<div class="card ${cls || ''}">${inner}</div>`; }

  function resLine(id, extra) {
    const r = G.RESOURCES[id];
    const cap = G.capacity(S);
    const amount = S.resources[id];
    const pct = Math.min(100, 100 * amount / cap);
    return `<div class="res-line">
      <span class="res-name">${r.icon} ${r.name}</span>
      <span class="res-amount" data-bind="res:${id}">${G.fmt(amount)} <span class="dim">/ ${G.fmt(cap)}</span></span>
      <div class="res-bar"><div class="res-fill ${pct > 95 ? 'warn' : ''}" data-bind="bar:${id}" style="width:${pct}%"></div></div>
      ${extra || ''}
    </div>`;
  }

  function techEffectText(t) {
    const parts = [];
    const multNames = { mine: 'добыча', factory: 'переработка', price: 'цены продажи', cap: 'вместимость склада', science: 'выработка данных', yield: 'груз дронов' };
    const pctNames = { risk: 'риск рейсов', speed: 'длительность рейсов', pressure: 'давление рынка' };
    const bonusNames = { click: 'сила клика', gen: 'генерация энергии', cap: 'ёмкость энергии' };
    if (t.mult) for (const [k, v] of Object.entries(t.mult)) {
      parts.push(`${multNames[k] || k} ×${G.fmt(v)}`);
    }
    if (t.bonus) for (const [k, v] of Object.entries(t.bonus)) {
      if (pctNames[k]) parts.push(`${pctNames[k]} ${v > 0 ? '−' : '+'}${Math.round(Math.abs(v) * 100)}%`);
      else parts.push(`${bonusNames[k] || k} +${G.fmt(v)}`);
    }
    return parts.join(' · ');
  }

  const TAB_RENDER = {
    overview() {
      const cap = G.capacity(S);
      const next = G.RANKS[S.rank];
      const w = S.world;
      const worldCard = w.kind
        ? card(`<div class="card-title world-active">${G.WORLD_EVENT_DEFS[w.kind].icon} ${G.WORLD_EVENT_DEFS[w.kind].name}${w.id ? `: ${G.RESOURCES[w.id].name}` : ''}</div>
            <p>${w.kind === 'storm' ? 'Бури глушат шахты: добыча −50% до конца бури.' : w.kind === 'vein' ? `Жила открыта: ${G.RESOURCES[w.id].name} ×2 до конца события.` : `Торговец платит за ${G.RESOURCES[w.id].name} ×1.5 — продавайте!`}</p>
            <p class="dim" data-bind="world-left">Закончится через ${G.fmtTime(Math.max(0, w.until - S.playTime))}.</p>`)
        : '';
      const rankBlock = next
        ? card(`<div class="card-title">📈 Развитие станции</div>
            <p>Следующий ранг: <b>${next.name}</b>. ${next.perk}</p>
            <p class="dim">Требуется: ${G.costText(next.cost)}</p>
            <button class="btn btn-primary" data-action="rank-up" data-req="rankup" ${G.rankUpAvailable(S) ? '' : 'disabled'}>Повысить ранг</button>`)
        : card(`<div class="card-title">🏆 Максимум достигнут</div><p>Станция — «${G.RANKS[G.RANKS.length - 1].name}». Дальше — только ваша гордость и рекорды.</p>`);

      return `<div class="grid-2">
        ${card(`<div class="card-title">🚀 Станция</div>
          <div class="kv"><span>Ранг</span><b>${S.rank} — ${G.RANKS[S.rank - 1].name}</b></div>
          <div class="kv"><span>Множитель производства</span><b>×${G.rankMult(S.rank)}</b></div>
          <div class="kv"><span>Кредиты</span><b data-bind="credits">${G.fmt(Math.floor(S.credits))}</b></div>
          <div class="kv"><span>Энергия</span><b data-bind="energy-full">${G.fmt(S.energy)} / ${G.fmt(cap)} (+${G.fmt(G.reactorGenOf(S))}/с)</b></div>
          <div class="kv"><span>Вместимость склада</span><b>${G.fmt(cap)} на ресурс</b></div>
          <div class="kv"><span>Время в игре</span><b>${G.fmtTime(S.playTime)}</b></div>`)}
        ${worldCard}${rankBlock}
      </div>
      ${card(`<div class="card-title">🗃 Склад</div>` + G.ORE_IDS.concat(G.MATERIAL_IDS, G.SCIENCE_IDS).map(id => resLine(id)).join(''))}
      ${card(`<div class="card-title">📈 Аналитика за последние 12 минут</div>
        <canvas id="stats-chart" width="640" height="180" class="stats-chart"></canvas>
        <p class="dim small">Синяя — заработано 💰, зелёная — добыто ресурсов ⛏. Каждая линия в своём масштабе.</p>`)}
      ${card(`<div class="card-title">📜 Журнал станции</div><div class="log">${S.log.length ? S.log.slice(0, 12).map(e => `<div class="log-line"><span class="log-time">${new Date(e.t).toLocaleTimeString()}</span> ${esc(e.text)}</div>`).join('') : '<span class="dim">Пока тихо…</span>'}</div>`)}`;
    },

    mines() {
      return G.ORE_IDS.map(id => {
        const r = G.RESOURCES[id];
        const unlocked = S.rank >= r.rank;
        const lvl = S.mines[id];
        const rate = lvl * G.MINE_RATE * G.mineMult(S);
        const cost = G.mineCost(id, lvl);
        if (!unlocked) {
          return card(`<div class="card-title dim">${r.icon} ${r.name}</div>
            <p class="dim">🔒 Откроется на ранге ${r.rank} (сейчас ${S.rank}).</p>`);
        }
        return card(`<div class="card-title">${r.icon} ${r.name}</div>
          <div class="kv"><span>Уровень шахты</span><b>${lvl || 'нет'}</b></div>
          <div class="kv"><span>Добыча</span><b>${lvl ? G.fmt(rate) + '/с' : '—'}</b></div>
          <div class="kv"><span>На складе</span><b data-bind="res:${id}">${G.fmt(S.resources[id])}</b></div>
          <div class="mine-actions">
            <button class="btn btn-mine" data-action="click-mine" data-arg="${id}">Добыть вручную (+${G.fmt(G.clickPowerOf(S))})</button>
            <button class="btn btn-primary" data-action="buy-mine" data-arg="${id}">${lvl ? `Улучшить (${G.fmt(cost)} 💰)` : `Построить (${G.fmt(cost)} 💰)`}</button>
          </div>`);
      }).join('') + card(`<div class="card-title">🦾 Ручная добыча</div>
        <div class="kv"><span>Сила клика</span><b data-bind="click-power">${G.fmt(G.clickPowerOf(S))} ед.</b></div>
        <p class="dim">Кликните «Добыть вручную» — руда попадёт на склад мгновенно. Экзоскелет усиливает каждый клик.</p>`);
    },

    factory() {
      const shopCards = Object.entries(G.RECIPES).map(([id, r]) => {
        const lvl = S.shops[id];
        const unlocked = S.rank >= r.rank;
        const cost = G.shopCost(id, lvl);
        const inputs = Object.entries(r.input).map(([k, n]) => `${G.RESOURCES[k].name} ×${n}`).join(' + ');
        if (!unlocked) {
          return card(`<div class="card-title dim">🔒 ${r.name}</div><p class="dim">Откроется на ранге ${r.rank}.</p>`);
        }
        const on = S.recipesOn[id];
        return card(`<div class="card-title">${r.name}</div>
          <div class="kv"><span>Рецепт</span><b>${inputs} → 1× ${G.RESOURCES[r.output].name} ${G.RESOURCES[r.output].icon}</b></div>
          <div class="kv"><span>Энергия</span><b>${r.energy} ⚡ за единицу</b></div>
          <div class="kv"><span>Уровень цеха</span><b>${lvl || 'не построен'}</b></div>
          ${lvl ? `<div class="kv"><span>Скорость</span><b>${G.fmt(r.outRate * lvl * (r.output === 'data' ? G.scienceMult(S) : G.factoryMult(S)))} ед./с</b></div>` : ''}
          <div class="mine-actions">
            ${lvl ? `<button class="btn ${on ? 'btn-stop' : 'btn-primary'}" data-action="toggle-recipe" data-arg="${id}">${on ? '⏸ Остановить' : '▶ Запустить'}</button>
                     <button class="btn" data-action="craft" data-arg="${id}">Собрать вручную ×10</button>`
                   : `<button class="btn btn-primary" data-action="buy-shop" data-arg="${id}">Построить (${G.fmt(cost)} 💰)</button>`}
            ${lvl ? `<button class="btn" data-action="buy-shop" data-arg="${id}">Улучшить (${G.fmt(cost)} 💰)</button>` : ''}
          </div>
          ${lvl ? `<p class="dim small" data-bind="shop-note:${id}">На складе: ${G.fmt(S.resources[r.output])} · свободно энергии: ${G.fmt(S.energy)} ⚡</p>` : ''}`);
      }).join('');
      return shopCards + card(`<div class="card-title">⚙ Как работает переработка</div>
        <p class="dim">Активные цеха работают сами, пока хватает сырья, энергии и места на складе. Остановленный цех не тратит энергию — вручную можно собрать до 10 единиц за клик.</p>`);
    },

    market() {
      const m = S.market;
      // событие рынка
      let eventHtml = '';
      if (m.event) {
        const er = G.RESOURCES[m.event.id];
        const left = Math.max(0, m.event.until - S.playTime);
        eventHtml = `<div class="event-card ${m.event.boom ? 'boom' : 'crash'}">
          ${m.event.boom ? '📈' : '📉'} <b>${m.event.boom ? 'Спрос' : 'Избыток'}: ${er.name}</b> — цены ×${m.event.mult.toFixed(2)} ещё <span data-bind="event-left">${G.fmtTime(left)}</span>
        </div>`;
      }
      // контракт
      let contractHtml = '';
      const c = m.contract;
      if (c) {
        const cr = G.RESOURCES[c.id];
        if (!c.accepted) {
          contractHtml = card(`<div class="card-title">📋 Новый контракт</div>
            <div class="kv"><span>Поставить</span><b>${c.need}× ${cr.icon} ${cr.name}</b></div>
            <div class="kv"><span>Оплата</span><b>${G.fmt(c.reward)} 💰</b></div>
            <div class="kv"><span>Срок после принятия</span><b>${G.fmtTime(c.duration)}</b></div>
            <div class="mine-actions">
              <button class="btn btn-primary" data-action="accept-contract">Принять</button>
              <button class="btn" data-action="decline-contract">Отклонить</button>
            </div>`);
        } else {
          const left = Math.max(0, c.deadline - S.playTime);
          contractHtml = card(`<div class="card-title">📋 Активный контракт</div>
            <div class="kv"><span>Поставить</span><b data-bind="contract-need">${c.need}× ${cr.icon} ${cr.name} (на складе: ${G.fmt(S.resources[c.id])})</b></div>
            <div class="kv"><span>Оплата</span><b>${G.fmt(c.reward)} 💰</b></div>
            <div class="kv"><span>Осталось времени</span><b data-bind="contract-left">${G.fmtTime(left)}</b></div>
            <button class="btn btn-primary" data-action="deliver-contract" data-req="deliver" ${G.contractDeliverable(S) ? '' : 'disabled'}>Сдать контракт</button>`);
        }
      } else if (m.contractCooldown > 0) {
        contractHtml = card(`<div class="card-title">📋 Контракты</div><p class="dim" data-bind="contract-cd">Следующее предложение примерно через ${G.fmtTime(m.contractCooldown)}.</p>`);
      }
      // график цен
      const chartBtns = G.ORE_IDS.concat(G.MATERIAL_IDS).map(id =>
        `<button class="btn btn-sm ${selectedChart === id ? 'btn-primary' : ''}" data-action="select-chart" data-arg="${id}">${G.RESOURCES[id].icon}</button>`).join(' ');
      const chartHtml = card(`<div class="card-title">📊 История цен</div>
        <div class="chart-picker">${chartBtns}</div>
        <canvas id="market-chart" width="640" height="200" class="market-chart"></canvas>`);
      // таблица продаж
      const rows = G.ORE_IDS.concat(G.MATERIAL_IDS).map(id => {
        const r = G.RESOURCES[id];
        const price = G.marketPrice(S, id);
        const factor = G.marketFactor(id, S.playTime) * G.marketEventFactor(S, id) * G.marketPressureFactor(S, id) * G.worldPriceFactor(S, id);
        const trend = factor > 1.06 ? '▲' : factor < 0.94 ? '▼' : '▬';
        const avail = S.resources[id];
        return `<tr>
          <td>${r.icon} ${r.name}</td>
          <td data-bind="res:${id}">${G.fmt(avail)}</td>
          <td class="num" data-trend="${id}"><span data-bind="price:${id}">${trend} ${price.toFixed(2)} 💰</span></td>
          <td class="num" data-bind="value:${id}">${G.fmt(price * avail)}</td>
          <td class="sell-btns">
            <button class="btn btn-sm" data-action="sell" data-arg="${id}:1" data-sell-btn="${id}" data-sell-n="1" ${avail < 1 ? 'disabled' : ''}>×1</button>
            <button class="btn btn-sm" data-action="sell" data-arg="${id}:10" data-sell-btn="${id}" data-sell-n="10" ${avail < 10 ? 'disabled' : ''}>×10</button>
            <button class="btn btn-sm" data-action="sell" data-arg="${id}:100" data-sell-btn="${id}" data-sell-n="100" ${avail < 100 ? 'disabled' : ''}>×100</button>
            <button class="btn btn-sm btn-primary" data-action="sell" data-arg="${id}:all" data-sell-btn="${id}" data-sell-n="all" ${avail < 1 ? 'disabled' : ''}>Всё</button>
          </td>
        </tr>`;
      }).join('');
      const table = card(`<div class="card-title">🛰 Орбитальный рынок</div>
        <p class="dim">Цены колеблются сами, а крупная продажа временно их роняет — продавайте частями и на событиях ▲.</p>
        <table class="market-table">
          <thead><tr><th>Ресурс</th><th>На складе</th><th>Цена</th><th>Стоит всего</th><th>Продать</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>`);
      const L = S.logistics;
      const logCard = card(`<div class="card-title">📦 Челнок автопродажи</div>
        <div class="kv"><span>Режим</span><b>${L.enabled ? 'работает' : 'выключен'}</b></div>
        <p class="dim">Раз в ${G.fmtTime(G.LOGISTICS_INTERVAL)} продаёт отмеченные ресурсы выше порога — но только при факторе цены ≥ 1, чтобы не давить рынок. Офлайн челнок ждёт.</p>
        <div class="mine-actions">
          <button class="btn ${L.enabled ? 'btn-stop' : 'btn-primary'}" data-action="log-enable">${L.enabled ? '⏸ Выключить' : '▶ Включить'}</button>
          ${['0.5', '0.75', '0.9'].map(v => `<button class="btn btn-sm ${Math.abs(L.threshold - Number(v)) < 1e-9 ? 'btn-primary' : ''}" data-action="log-thr" data-arg="${v}">порог ${Math.round(v * 100)}%</button>`).join(' ')}
        </div>
        <div class="log-items">${G.ORE_IDS.concat(G.MATERIAL_IDS).map(id => `
          <label class="log-row"><input type="checkbox" data-action="log-item" data-arg="${id}" ${L.items[id] ? 'checked' : ''}>
          ${G.RESOURCES[id].icon} ${G.RESOURCES[id].name}</label>`).join('')}
        </div>`);
      return eventHtml + table + chartHtml + contractHtml + logCard;
    },

    science() {
      const data = S.resources.data;
      const learned = Object.keys(S.tech).length;
      const branches = {};
      for (const t of G.TECHS) (branches[t.branch] = branches[t.branch] || []).push(t);
      const header = card(`<div class="card-title">🧬 Научный отдел</div>
        <div class="kv"><span>Данные исследований</span><b data-bind="data">${G.fmt(data)} 🧬</b></div>
        <div class="kv"><span>Изучено технологий</span><b>${learned} из ${G.TECHS.length}</b></div>
        <div class="kv"><span>Множитель лаборатории</span><b>×${G.fmt(G.scienceMult(S))}</b></div>
        <p class="dim">Данные вырабатывает Лаборатория (вкладка «Переработка») из модулей электроники и пластин. Технологии действуют постоянно.</p>`);
      const cards = Object.entries(G.TECH_BRANCHES).map(([branch, b]) => {
        const items = branches[branch] || [];
        if (!items.length) return '';
        const rows = items.map(t => {
          const effect = techEffectText(t);
          if (S.tech[t.id]) {
            return `<div class="tech-item done"><div class="tech-line"><b>${t.name}</b></div><div class="tech-desc">${effect}</div></div>`;
          }
          const avail = G.techAvailable(S, t.id);
          const reqText = t.req.length
            ? 'требует: ' + t.req.map(r => (G.TECHS.find(x => x.id === r) || { name: r }).name).join(', ')
            : 'нет зависимостей';
          return `<div class="tech-item">
            <div class="tech-line"><b>${t.name}</b> <span class="tech-cost">${t.cost} 🧬</span></div>
            <div class="tech-desc">${effect}</div>
            <div class="mine-actions">
              <button class="btn ${avail && data >= t.cost ? 'btn-primary' : ''}" data-action="buy-tech" data-arg="${t.id}" ${avail ? '' : 'disabled'}>Изучить</button>
              <span class="dim small">${reqText}</span>
            </div>
          </div>`;
        }).join('');
        return card(`<div class="card-title">${b.name}</div>${rows}`);
      }).join('');
      return header + cards;
    },

    fleet() {
      const f = S.fleet;
      const free = f.drones - f.exp.length;
      const cost = G.droneCost(f.drones);
      const droneCard = card(`<div class="card-title">🤖 Дроновый флот</div>
        <div class="kv"><span>Дронов в ангаре</span><b>${f.drones}</b></div>
        <div class="kv"><span>Свободных сейчас</span><b>${free}</b></div>
        <div class="kv"><span>В рейсе</span><b>${f.exp.length}</b></div>
        <p class="dim">Дрон выполняет одну экспедицию за раз и не тратит энергию. Офлайн флот ждёт вас: рейсы идут только при открытой игре.</p>
        <button class="btn btn-primary" data-action="buy-drone">Купить дрон (${G.fmt(cost)} 💰)</button>`);
      const locCards = Object.entries(G.FLEET_LOCS).map(([id, loc]) => {
        const locked = S.rank < loc.req;
        const riskF = G.fleetRiskFactor(S), speedF = G.fleetSpeedFactor(S), yieldF = G.fleetYieldMult(S);
        const loot = Object.entries(loc.loot).map(([rid, [lo, hi]]) => {
          const m = (1 + (S.rank - 1) * 0.4) * yieldF;
          return `${G.RESOURCES[rid].icon} ${G.RESOURCES[rid].name} ~${Math.round(lo * m)}–${Math.round(hi * m)}`;
        }).join(', ');
        const mods = [];
        if (riskF < 1) mods.push(`риск ×${riskF.toFixed(2)}`);
        if (speedF < 1) mods.push(`время ×${speedF.toFixed(2)}`);
        if (yieldF > 1) mods.push(`груз ×${G.fmt(yieldF)}`);
        if (locked) {
          return card(`<div class="card-title dim">🔒 ${loc.icon} ${loc.name}</div><p class="dim">Откроется на ранге ${loc.req}.</p>`);
        }
        return card(`<div class="card-title">${loc.icon} ${loc.name}</div>
          <div class="kv"><span>Длительность</span><b>${G.fmtTime(Math.round(loc.dur * speedF))}${speedF < 1 ? ` (базово ${G.fmtTime(loc.dur)})` : ''}</b></div>
          <div class="kv"><span>Риск провала</span><b>${Math.round(loc.risk * riskF * 100)}%${riskF < 1 ? ` (базово ${Math.round(loc.risk * 100)}%)` : ''}</b></div>
          <div class="kv"><span>Возможный груз</span><b>${loot}</b></div>
          ${mods.length ? `<p class="dim small">Технологии: ${mods.join(', ')}.</p>` : `<p class="dim small">${loc.note}</p>`}
          <button class="btn btn-primary" data-action="dispatch-fleet" data-arg="${id}" ${free > 0 ? '' : 'disabled'}>Отправить дрона</button>`);
      }).join('');
      const expRows = f.exp.map((e, i) => {
        const loc = G.FLEET_LOCS[e.loc];
        return `<div class="exp-row">
          <span>${loc.icon} ${loc.name}</span>
          <span class="dim" data-bind="exp-left:${i}">${G.fmtTime(Math.max(0, e.until - S.playTime))}</span>
          <button class="btn btn-sm" data-action="recall-fleet" data-arg="${i}">↩ Отозвать</button>
        </div>`;
      }).join('');
      const expCard = card(`<div class="card-title">📡 Активные рейсы</div>
        ${expRows || '<p class="dim">Все дроны в ангаре. Выберите локацию выше.</p>'}`);
      return droneCard + locCards + expCard;
    },

    station() {
      const upgCards = Object.entries(G.UPGRADE_DEFS).map(([kind, def]) => {
        const cost = def.cost(S);
        return card(`<div class="card-title">${def.icon} ${def.name}</div>
          <div class="kv"><span>Уровень</span><b>${S.upg[kind]}</b></div>
          <p>${def.desc(S)}</p>
          <button class="btn btn-primary" data-action="buy-upg" data-arg="${kind}">Улучшить (${G.fmt(cost.credits)} 💰)</button>`);
      }).join('');
      const next = G.RANKS[S.rank];
      const costRows = next && next.cost ? Object.entries(next.cost).map(([id, n]) => {
        const have = id === 'credits' ? S.credits : S.resources[id];
        const ok = have >= n;
        return `<div class="kv"><span>${id === 'credits' ? '💰 Кредиты' : G.RESOURCES[id].icon + ' ' + G.RESOURCES[id].name}</span>
          <b class="${ok ? 'ok' : 'lack'}" data-bind="${id === 'credits' ? 'credits' : 'res:' + id}">${G.fmt(have)} / ${G.fmt(n)}</b></div>`;
      }).join('') : '';
      const yard = S.builds.shipyard;
      const yardCard = card(`<div class="card-title">🏗 Верфь</div>
        <div class="kv"><span>Уровень</span><b>${yard} / ${G.SHIPYARD_MAX}</b></div>
        ${yard < G.SHIPYARD_MAX
          ? `<p>Следующий уровень: груз дронов ×${G.fmt(G.shipyardYieldMult({ builds: { shipyard: yard + 1 } }))}, рейсы ×${G.shipyardSpeedFactor({ builds: { shipyard: yard + 1 } }).toFixed(2)}, дроны дешевле на ${12 * (yard + 1)}%.</p>
             <button class="btn btn-primary" data-action="build-shipyard">Расширить (${G.fmt(G.shipyardCost(yard))} 💰)</button>`
          : '<p class="dim">Верфь полностью построена.</p>'}`);
      const crewRows = Object.entries(G.CREW_DEFS).map(([id, def]) => {
        const hired = S.crew[id];
        return `<div class="kv"><span>${def.icon} ${def.name}</span>
          ${hired ? '<b class="ok">в экипаже</b>' : `<button class="btn btn-sm btn-primary" data-action="hire-crew" data-arg="${id}">Нанять (${G.fmt(def.cost)} 💰)</button>`}
        </div>
        <p class="dim small">${def.perk}</p>`;
      }).join('');
      const crewCard = card(`<div class="card-title">👥 Терминал найма</div>
        <p class="dim">Постоянные сотрудники усиливают станцию. Каждая должность — один человек.</p>
        ${crewRows}`);
      const achRows = G.ACHIEVEMENTS.map(a => {
        const got = S.achieved[a.id];
        return `<div class="ach-row">
          <span>${got ? '✅' : '🔒'} <b>${a.name}</b></span>
          <span class="dim">${a.desc}</span>
          <b>${got ? 'получено' : G.fmt(a.reward) + ' 💰'}</b>
        </div>`;
      }).join('');
      const achCard = card(`<div class="card-title">🏅 Достижения (${Object.keys(S.achieved).length} / ${G.ACHIEVEMENTS.length})</div>${achRows}`);
      return upgCards + yardCard + crewCard + achCard + card(`<div class="card-title">📈 Повышение ранга</div>>>
        ${next ? `<p>Следующий ранг: <b>${next.name}</b></p><p class="dim">${next.perk}</p>${costRows}
          <button class="btn btn-primary" data-action="rank-up" data-req="rankup" ${G.rankUpAvailable(S) ? '' : 'disabled'}>Повысить ранг</button>`
               : '<p>🏆 Высший ранг достигнут. Станция — легенда сектора!</p>'}`);
    },
  };

  /* ---------- Точечное обновление живых значений (без замены DOM) ---------- */

  function updateLive() {
    renderTop();
    // Кредиты и энергия
    document.querySelectorAll('[data-bind="credits"]').forEach(el => { el.textContent = G.fmt(Math.floor(S.credits)); });
    document.querySelectorAll('[data-bind="data"]').forEach(el => { el.textContent = `${G.fmt(S.resources.data)} 🧬`; });
    document.querySelectorAll('[data-bind="energy-full"]').forEach(el => {
      el.textContent = `${G.fmt(S.energy)} / ${G.fmt(G.reactorCapOf(S))} (+${G.fmt(G.reactorGenOf(S))}/с)`;
    });
    document.querySelectorAll('[data-bind="energy"]').forEach(el => { el.textContent = `${G.fmt(S.energy)} ⚡`; });
    document.querySelectorAll('[data-bind="click-power"]').forEach(el => { el.textContent = `${G.fmt(G.clickPowerOf(S))} ед.`; });
    // Ресурсы
    document.querySelectorAll('[data-bind^="res:"]').forEach(el => {
      const id = el.dataset.bind.slice(4);
      const amount = S.resources[id];
      if (id === 'data') { el.textContent = `${G.fmt(amount)} 🧬`; return; }
      if (el.classList.contains('res-amount')) {
        el.innerHTML = `${G.fmt(amount)} <span class="dim">/ ${G.fmt(G.capacity(S))}</span>`;
      } else el.textContent = G.fmt(amount);
    });
    document.querySelectorAll('[data-bind^="bar:"]').forEach(el => {
      const id = el.dataset.bind.slice(4);
      const pct = Math.min(100, 100 * S.resources[id] / G.capacity(S));
      el.style.width = pct + '%';
      el.classList.toggle('warn', pct > 95);
    });
    // Заметки цехов
    document.querySelectorAll('[data-bind^="shop-note:"]').forEach(el => {
      const id = el.dataset.bind.slice(10);
      el.textContent = `На складе: ${G.fmt(S.resources[id])} · свободно энергии: ${G.fmt(S.energy)} ⚡`;
    });
    // Рынок: цены, объёмы, тренды, кнопки продажи
    document.querySelectorAll('[data-bind^="price:"]').forEach(el => {
      const id = el.dataset.bind.slice(6);
      const price = G.marketPrice(S, id);
      const factor = G.marketFactor(id, S.playTime) * G.marketEventFactor(S, id) * G.marketPressureFactor(S, id) * G.worldPriceFactor(S, id);
      const trend = factor > 1.06 ? '▲' : factor < 0.94 ? '▼' : '▬';
      el.textContent = `${trend} ${price.toFixed(2)} 💰`;
    });
    document.querySelectorAll('[data-trend]').forEach(el => {
      const id = el.dataset.trend;
      const factor = G.marketFactor(id, S.playTime) * G.marketEventFactor(S, id) * G.marketPressureFactor(S, id) * G.worldPriceFactor(S, id);
      el.className = 'num ' + (factor > 1.06 ? 'up' : factor < 0.94 ? 'down' : '');
    });
    document.querySelectorAll('[data-bind^="value:"]').forEach(el => {
      const id = el.dataset.bind.slice(6);
      el.textContent = G.fmt(G.marketPrice(S, id) * S.resources[id]);
    });
    document.querySelectorAll('[data-sell-btn]').forEach(el => {
      const id = el.dataset.sellBtn;
      const n = el.dataset.sellN;
      const avail = S.resources[id];
      el.disabled = avail < (n === 'all' ? 1 : Number(n));
    });
    // Событие и контракт: оставшееся время
    const evEl = document.querySelector('[data-bind="event-left"]');
    if (evEl && S.market.event) evEl.textContent = G.fmtTime(Math.max(0, S.market.event.until - S.playTime));
    const cLeft = document.querySelector('[data-bind="contract-left"]');
    if (cLeft && S.market.contract) cLeft.textContent = G.fmtTime(Math.max(0, S.market.contract.deadline - S.playTime));
    const cNeed = document.querySelector('[data-bind="contract-need"]');
    if (cNeed && S.market.contract) cNeed.textContent = `${S.market.contract.need}× ${G.RESOURCES[S.market.contract.id].icon} ${G.RESOURCES[S.market.contract.id].name} (на складе: ${G.fmt(S.resources[S.market.contract.id])})`;
    const cCd = document.querySelector('[data-bind="contract-cd"]');
    if (cCd) cCd.textContent = `Следующее предложение примерно через ${G.fmtTime(S.market.contractCooldown)}.`;
    document.querySelectorAll('[data-bind^="exp-left:"]').forEach(el => {
      const i = Number(el.dataset.bind.slice(9));
      const e = S.fleet.exp[i];
      if (e) el.textContent = G.fmtTime(Math.max(0, e.until - S.playTime));
    });
    document.querySelectorAll('[data-bind="world-left"]').forEach(el => {
      const w = S.world;
      if (w && w.kind) el.textContent = `Закончится через ${G.fmtTime(Math.max(0, w.until - S.playTime))}.`;
    });
    // Доступность действий
    document.querySelectorAll('[data-req="rankup"]').forEach(el => { el.disabled = !G.rankUpAvailable(S); });
    document.querySelectorAll('[data-req="deliver"]').forEach(el => { el.disabled = !G.contractDeliverable(S); });
    // Графики
    if (currentTab === 'market') drawMarketChart();
    if (currentTab === 'overview') drawStatsChart();
  }

  function renderTab() {
    $('tab-content').innerHTML = (TAB_RENDER[currentTab] || TAB_RENDER.overview)();
    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === currentTab));
    lastSig = stateSig();
    updateLive();
  }

  function drawStatsChart() {
    const canvas = $('stats-chart');
    if (!canvas) return;
    const ctx = canvas.getContext ? canvas.getContext('2d') : null;
    if (!ctx) return;
    const hist = S.statsHistory || [];
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#101830';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(74,96,150,.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const y = H * i / 4;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    const series = [
      { col: 1, color: '#4dd0e1', label: '💰 заработано' },
      { col: 2, color: '#7ce38b', label: '⛏ добыто' },
    ];
    if (hist.length < 2) {
      ctx.fillStyle = '#8fa3c8';
      ctx.font = '14px sans-serif';
      ctx.fillText('Статистика накапливается — играйте, и график появится', 16, H / 2);
      return;
    }
    let legendX = 14;
    for (const ser of series) {
      let min = Infinity, max = -Infinity;
      for (const row of hist) { const v = row[ser.col]; if (v < min) min = v; if (v > max) max = v; }
      if (max - min < 1e-9) { min -= 1; max += 1; }
      const x0 = hist[0][0], x1 = hist[hist.length - 1][0];
      const span = Math.max(1, x1 - x0);
      const px = t => (t - x0) / span * (W - 24) + 12;
      const py = v => H - 12 - (v - min) / (max - min) * (H - 24);
      ctx.strokeStyle = ser.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      hist.forEach((row, i) => { if (i) ctx.lineTo(px(row[0]), py(row[ser.col])); else ctx.moveTo(px(row[0]), py(row[ser.col])); });
      ctx.stroke();
      ctx.fillStyle = ser.color;
      ctx.font = '12px sans-serif';
      ctx.fillText(ser.label, legendX, 14);
      legendX += ctx.measureText(ser.label).width + 18;
    }
  }

  function drawMarketChart() {
    const canvas = $('market-chart');
    if (!canvas) return;
    const ctx = canvas.getContext ? canvas.getContext('2d') : null;
    if (!ctx) return;
    const hist = (S.market.history[selectedChart] || []);
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#101830';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(74,96,150,.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const y = H * i / 4;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    if (hist.length < 2) {
      ctx.fillStyle = '#8fa3c8';
      ctx.font = '14px sans-serif';
      ctx.fillText('История накапливается — играйте, и график появится', 16, H / 2);
      return;
    }
    let min = Infinity, max = -Infinity;
    for (const [, v] of hist) { if (v < min) min = v; if (v > max) max = v; }
    if (max - min < 1e-9) { min -= 1; max += 1; }
    const pad = (max - min) * 0.1;
    min -= pad; max += pad;
    const x0 = hist[0][0], x1 = hist[hist.length - 1][0];
    const span = Math.max(1, x1 - x0);
    const px = t => (t - x0) / span * (W - 24) + 12;
    const py = v => H - 12 - (v - min) / (max - min) * (H - 24);
    ctx.strokeStyle = '#4dd0e1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    hist.forEach(([t, v], i) => { if (i) ctx.lineTo(px(t), py(v)); else ctx.moveTo(px(t), py(v)); });
    ctx.stroke();
    ctx.fillStyle = '#8fa3c8';
    ctx.font = '11px sans-serif';
    ctx.fillText(max.toFixed(2), 4, 14);
    ctx.fillText(min.toFixed(2), 4, H - 4);
    const r = G.RESOURCES[selectedChart];
    ctx.fillStyle = '#dfe7ff';
    ctx.font = '12px sans-serif';
    ctx.fillText(`${r.icon} ${r.name} · сейчас ${G.marketPrice(S, selectedChart).toFixed(2)} 💰`, 16, 16);
  }

  function showVictory() {
    showModal('🏆 ПОБЕДА!',
      `<p>Станция «${esc(S.commander)}» достигла высшего ранга — <b>${G.RANKS[G.RANKS.length - 1].name}</b>!</p>
       <p>Добыто ресурсов: ${G.fmt(S.stats.totalMined)}. Заработано: ${G.fmt(S.stats.totalEarned)} 💰.</p>
       <p class="dim">Игру можно не заканчивать: рынок открыт, станция продолжает расти.</p>`,
      [{ label: 'Продолжить игру', cls: 'btn-primary' }]);
  }

  /* ---------- Сцена станции ---------- */

  function sceneLoop() {
    sceneRAF = null;
    if (S && !$('game-screen').classList.contains('hidden') && window.Scene) {
      window.Scene.draw($('station-scene'), S, performance.now() / 1000, S.playTime);
    }
    sceneRAF = requestAnimationFrame(sceneLoop);
  }

  /* ---------- Циклы ---------- */

  function startLoops() {
    stopLoops();
    let last = Date.now();
    renderTimer = setInterval(() => {
      const now = Date.now();
      const dt = Math.min(1, (now - last) / 1000);
      last = now;
      G.tick(S, dt);
      // Живые значения — точечно; полный перерендер — только при смене структуры.
      if (stateSig() !== lastSig) renderTab();
      else updateLive();
    }, 250);
    autosaveTimer = setInterval(() => {
      if (G.saveGame(S)) $('status-autosave').textContent = 'Автосохранение: ' + new Date().toLocaleTimeString();
    }, 10000);
    if (!sceneRAF) sceneLoop();
  }

  function stopLoops() {
    if (renderTimer) { clearInterval(renderTimer); renderTimer = null; }
    if (autosaveTimer) { clearInterval(autosaveTimer); autosaveTimer = null; }
    if (sceneRAF) { cancelAnimationFrame(sceneRAF); sceneRAF = null; }
  }

  /* ---------- События ---------- */

  $('tabs').addEventListener('click', ev => {
    const t = ev.target.closest('.tab');
    if (!t || t.dataset.tab === currentTab) return;
    currentTab = t.dataset.tab;
    renderTab();
  });

  $('btn-continue').addEventListener('click', () => {
    const s = G.loadGame();
    if (!s) { toast('Сохранение не найдено или повреждено.'); return; }
    S = s;
    const note = G.offlineProgress(S);
    showGame();
    if (!S.tour) showTour();
    else if (note) showModal('С возвращением!', `<p>${esc(note)}</p>`, [{ label: 'К работе', cls: 'btn-primary' }]);
  });

  $('btn-new-game').addEventListener('click', newGameFlow);
  $('btn-import-menu').addEventListener('click', importSaveFlow);
  $('import-file').addEventListener('change', onImportFile);

  $('btn-about').addEventListener('click', () => {
    showModal('Как играть', `
      <ol class="howto">
        <li><b>Шахты.</b> Постройте железную шахту за стартовые кредиты и кликайте «Добыть вручную», пока автоматика набирает обороты.</li>
        <li><b>Переработка.</b> Постройте плавильню: 2 руды + энергия = слиток. Слитки стоят дороже руды.</li>
        <li><b>Рынок.</b> Продавайте ресурсы и изделия. Цены колеблются — продавайте на подъёме ▲.</li>
        <li><b>Станция.</b> Улучшайте реактор (энергия), склад (вместимость) и экзоскелет (сила клика).</li>
        <li><b>Ранг.</b> Соберите достаточно кредитов и изделий — ранг открывает новые руды и рецепты. Высший ранг — победа.</li>
        <li>Прогресс сохраняется автоматически каждые 10 секунд и при уходе со страницы. Оффлайн шахты продолжают работать (до 4 часов).</li>
      </ol>`, [{ label: 'Понятно', cls: 'btn-primary' }]);
  });

  $('btn-sound').addEventListener('click', () => {
    if (!S) return;
    S.sound = !S.sound;
    renderTop();
    if (S.sound) Synth.play('click');
  });

  $('btn-save').addEventListener('click', () => {
    if (G.saveGame(S)) { toast('Игра сохранена.'); renderAll(); }
    else toast('Сохранение недоступно в этом браузере. Используйте экспорт в файл.');
  });

  $('btn-menu').addEventListener('click', () => {
    showModal('В главное меню', '<p>Игра сохраняется автоматически. Перейти в меню?</p>', [
      { label: 'Остаться' },
      { label: 'В меню', cls: 'btn-primary', fn: () => { G.saveGame(S); stopLoops(); showMenu(); } },
    ]);
  });

  $('modal-overlay').addEventListener('click', ev => {
    if (ev.target === $('modal-overlay')) hideModal();
  });

  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape') { hideModal(); return; }
    if (!S || $('game-screen').classList.contains('hidden')) return;
    const idx = ['1', '2', '3', '4', '5', '6', '7'].indexOf(ev.key);
    if (idx < 0 || $('modal-overlay').classList.contains('hidden') === false) return;
    currentTab = ['overview', 'mines', 'factory', 'market', 'fleet', 'science', 'station'][idx];
    renderTab();
  });

  window.addEventListener('beforeunload', () => { if (S) G.saveGame(S); });

  /* ---------- Старт ---------- */
  showMenu();
})();
