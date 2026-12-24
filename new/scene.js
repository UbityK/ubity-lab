'use strict';
/* =====================================================================
   АСТРО-ПРИИСК — визуальная сцена станции (canvas, без сети и файлов).
   layout(S, t) — чистая функция: вычисляет всё, что рисуем (тестируемо в Node).
   draw(canvas, S, t) — рендер по layout; безопасен при отсутствии canvas-контекста.
   ===================================================================== */

(function () {
  /* Детерминированный PRNG (mulberry32) — звёздное поле не мигает при перезапуске */
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* Публичный расчёт сцены: без Canvas API, только числа */
  function layout(S, t, tGameArg) {
    const W = 960, H = 200;
    const rnd = mulberry32(42);
    const stars = [];
    for (let i = 0; i < 110; i++) {
      stars.push({
        x: rnd() * W,
        y: rnd() * (H - 20),
        r: 0.4 + rnd() * 1.3,
        layer: i % 3, // слой параллакса 0..2
        ph: rnd() * Math.PI * 2,
        sp: 0.4 + rnd() * 1.2,
      });
    }
    // Орбита станции вокруг центра сцены
    const cx = W / 2, cy = H * 0.42;
    const R = Math.min(W, H) * 0.40;
    const station = {
      cx, cy, R,
      angle: (t || 0) * 0.10,
      spin: (t || 0) * 1.2,
    };
    // Буи шахт: 4 слота по дуге астероида
    const oreIds = ['iron', 'copper', 'silicon', 'crystal'];
    const mines = oreIds.map((id, i) => {
      const ang = Math.PI * (0.10 + 0.27 * i); // от левого края к правому
      const lvl = (S && S.mines && S.mines[id]) || 0;
      return {
        id, ang, lvl,
        x: cx + Math.cos(ang) * (W * 0.30),
        y: (H + 34) - Math.abs(Math.sin(ang)) * H * 0.52,
        glow: lvl > 0 ? 0.5 + 0.5 * Math.sin((t || 0) * (1.5 + lvl * 0.4) + i) : 0,
      };
    });
    // Дроны на орбите (до 4) — заполняется при развитии флота
    const drones = [];
    const tGame = (tGameArg != null) ? tGameArg : (t || 0);
    if (S && S.fleet) {
      for (let i = 0; i < (S.fleet.drones || 0); i++) {
        const e = S.fleet.exp && S.fleet.exp[i];
        if (e) {
          const prog = clamp(1 - Math.max(0, e.until - tGame) / Math.max(1, e.dur), 0, 1);
          drones.push({ out: true, prog, dir: e.dir || 1 });
        } else {
          drones.push({ out: false, a: (t || 0) * (0.5 + i * 0.17) + i * Math.PI / 2 });
        }
      }
    }
    // Челнок автопродажи (v3.3): маркер, летящий наружу после рейса
    let shuttle = null;
    if (S && S.logistics && S.logistics.enabled && S.logistics.lastShuttle > 0) {
      const prog = clamp((tGame - S.logistics.lastShuttle) / 6, 0, 1);
      if (prog > 0 && prog < 1) shuttle = { prog };
    }
    return { W, H, stars, station, mines, drones, shuttle, shipyard: (S && S.builds && S.builds.shipyard) || 0 };
  }

  function drawEllipseArc(ctx, cx, cy, rx, ry, from, to) {
    ctx.beginPath();
    for (let a = from; a <= to + 0.01; a += 0.06) {
      const x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry;
      if (a === from) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
  }

  /* Рендер. Всё рисование — 2D-контекст; отсутствие ctx — тихий выход. */
  function draw(canvas, S, t, tGameArg) {
    if (!canvas) return;
    const ctx = canvas.getContext ? canvas.getContext('2d') : null;
    if (!ctx) return;
    const L = layout(S, t, tGameArg);
    const W = canvas.width, H = canvas.height;
    const k = Math.min(W / L.W, H / L.H); // масштаб к фактическому размеру
    ctx.clearRect(0, 0, W, H);

    // Небо
    const sky = ctx.createLinearGradient ? ctx.createLinearGradient(0, 0, 0, H) : null;
    if (sky) {
      sky.addColorStop(0, '#05070f');
      sky.addColorStop(0.7, '#0a1026');
      sky.addColorStop(1, '#111a3a');
      ctx.fillStyle = sky;
    } else ctx.fillStyle = '#0a1026';
    ctx.fillRect(0, 0, W, H);

    // Звёзды (3 слоя параллакса)
    for (const s of L.stars) {
      const drift = (t * (4 + s.layer * 3)) % (W + 20);
      const x = (s.x - drift * (0.4 + s.layer * 0.3) + W + 20) % (W + 10);
      ctx.globalAlpha = 0.25 + 0.65 * Math.abs(Math.sin(t * s.sp + s.ph));
      ctx.fillStyle = s.layer === 2 ? '#cfe0ff' : '#8fa3c8';
      ctx.beginPath();
      ctx.arc(x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    const px = v => v * k;
    // Астероид
    const ax = px(W / 2), aTop = H - px(L.H * 0.40);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(ax, H + px(30), px(W * 0.30), H - aTop + px(30), 0, Math.PI, 0);
    const rock = ctx.createLinearGradient ? ctx.createLinearGradient(0, aTop, 0, H) : null;
    if (rock) {
      rock.addColorStop(0, '#6b6258');
      rock.addColorStop(1, '#2c2823');
      ctx.fillStyle = rock;
    } else ctx.fillStyle = '#4a443c';
    ctx.fill();
    ctx.strokeStyle = 'rgba(190,200,230,.25)';
    ctx.stroke();
    ctx.restore();

    // Буи шахт
    for (const m of L.mines) {
      const x = px(m.x), y = H - px(L.H) + px(m.y);
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#2b2f3a';
      ctx.fill();
      ctx.strokeStyle = m.lvl > 0 ? '#7ce38b' : 'rgba(150,160,190,.5)';
      ctx.stroke();
      if (m.lvl > 0) {
        ctx.globalAlpha = 0.35 + 0.65 * Math.abs(m.glow);
        ctx.fillStyle = '#7ce38b';
        ctx.beginPath();
        ctx.arc(x, y - 6, 2.2 + Math.min(3, m.lvl * 0.4), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        // грузопоток к станции
        const sx = px(L.station.cx + Math.cos(L.station.angle) * L.station.R);
        const sy = px(L.station.cy - Math.sin(L.station.angle) * L.station.R * 0.55);
        ctx.strokeStyle = 'rgba(124,227,139,.28)';
        ctx.setLineDash([4, 6]);
        ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(sx, sy + 10); ctx.stroke();
        ctx.setLineDash([]);
      } else {
        ctx.fillStyle = 'rgba(150,160,190,.5)';
        ctx.font = '8px sans-serif';
        ctx.fillText('·', x, y + 12);
      }
    }

    // Станция
    const sx = px(L.station.cx + Math.cos(L.station.angle) * L.station.R);
    const sy = px(L.station.cy) - Math.abs(Math.sin(L.station.angle)) * px(L.station.R) * 0.55;
    const upg = (S && S.upg) || {};
    const reactor = (upg.reactor || 0);
    // кольцо
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(L.station.spin * 0.2);
    ctx.strokeStyle = '#4dd0e1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
    // стержень
    ctx.fillStyle = '#dfe7ff';
    ctx.fillRect(-3.5, -16, 7, 32);
    // панели (по уровню реактора, до 6)
    const panels = Math.min(6, reactor);
    for (let i = 0; i < panels; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const row = Math.floor(i / 2);
      ctx.fillStyle = '#2f7bd9';
      ctx.fillRect(side * (10 + row * 5), -12 + row * 8, side * 8, 4);
    }
    // маяк
    ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 2.2));
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(0, -19, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.restore();

    // Верфь: пристройка у орбиты, растёт с уровнем
    if (L.shipyard > 0) {
      ctx.save();
      const bx = px(st.cx + st.R * 0.62), by = px(st.cy) + 6;
      for (let i = 0; i < L.shipyard; i++) {
        ctx.fillStyle = 'rgba(124, 227, 139, .75)';
        ctx.fillRect(bx - i * 10, by - 2, 7, 3);
      }
      ctx.strokeStyle = 'rgba(124, 227, 139, .5)';
      ctx.beginPath();
      ctx.moveTo(px(st.cx + st.R * 0.5), px(st.cy));
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.restore();
    }

    // События мира: бури, залежи, торговцы
    const w = S && S.world;
    if (w && w.kind && tGame < w.until) {
      if (w.kind === 'storm') {
        // редкие молнии: случайные вспышки, детерминированные по времени
        const seed = Math.floor(t * 3);
        for (let i = 0; i < 2; i++) {
          const h = mulberry32(seed * 7 + i)();
          if (h > 0.6) {
            const lx = px(80 + h * (W - 160));
            ctx.save();
            ctx.strokeStyle = 'rgba(255, 236, 160, .75)';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(lx, 0); ctx.lineTo(lx + 6, px(50)); ctx.lineTo(lx - 4, px(95));
            ctx.stroke();
            ctx.restore();
          }
        }
        ctx.save();
        ctx.fillStyle = 'rgba(120, 140, 200, .10)';
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }
      if (w.kind === 'vein') {
        const mi = L.mines.find(m => m && m.id === w.id);
        if (mi) {
          ctx.save();
          ctx.strokeStyle = 'rgba(124, 227, 139, .85)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(px(mi.x), px(mi.y), px(9) + 5 + Math.sin(t * 6) * 2, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }
      if (w.kind === 'trader') {
        const tx = W - 60 - (t % 4) * 12;
        const ty = 36 + Math.sin(t * 2) * 5;
        ctx.save();
        ctx.fillStyle = '#ffb74d';
        ctx.beginPath();
        ctx.moveTo(tx, ty); ctx.lineTo(tx - 12, ty + 4); ctx.lineTo(tx, ty + 8); ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // Челнок: маркер, летящий наружу после рейса автопродажи
    if (L.shuttle) {
      const sp = L.shuttle.prog;
      const ang = sp * Math.PI;
      const sx = st.cx + Math.cos(-ang) * (st.R + 60 + sp * 240);
      const sy = st.cy + Math.sin(-ang) * (st.R + 40 + sp * 90);
      ctx.save();
      ctx.globalAlpha = 1 - Math.min(1, Math.max(0, sp * sp));
      ctx.fillStyle = '#ffd54f';
      ctx.beginPath(); ctx.arc(sx, sy, 2.4, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Дроны
    for (const d of L.drones) {
      let dx, dy;
      if (d.out) {
        const target = d.dir > 0 ? W + 30 : -30;
        dx = px(L.station.cx) + (target - px(L.station.cx)) * d.prog;
        dy = px(30) + Math.sin(t * 3) * 6;
        if (d.prog >= 1) continue;
      } else {
        const r = px(60) + 14;
        dx = px(L.station.cx) + Math.cos(d.a) * r;
        dy = px(L.station.cy) - Math.sin(d.a) * r * 0.5;
      }
      ctx.fillStyle = '#4dd0e1';
      ctx.beginPath();
      ctx.arc(dx, dy, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(77,208,225,.35)';
      ctx.beginPath();
      ctx.arc(dx, dy, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { layout, draw };
  if (typeof window !== 'undefined') window.Scene = { layout, draw };
})();
