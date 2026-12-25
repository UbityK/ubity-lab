/* Почта отлива · чистая пошаговая модель. Такт и направление задаёт игрок, не часы. */
(function (host) {
  'use strict';

  function tile(level, index) {
    var width = level.rows[0].length;
    if (!Number.isInteger(index) || index < 0 || index >= width * level.rows.length) return '';
    return level.rows[Math.floor(index / width)][index % width];
  }

  function neighbour(level, index, dx, dy) {
    var width = level.rows[0].length;
    var x = (index % width) + dx;
    var y = Math.floor(index / width) + dy;
    if (x < 0 || x >= width || y < 0 || y >= level.rows.length || level.rows[y][x] === '#') return -1;
    return y * width + x;
  }

  function getBuoys(level) {
    var found = [];
    var width = level.rows[0].length;
    for (var y = 0; y < level.rows.length; y++) {
      for (var x = 0; x < width; x++) {
        if (level.rows[y][x] === 'B') found.push(y * width + x);
      }
    }
    return found;
  }

  function vectorAt(level, state, index) {
    var ebb = state.phase === 1;
    switch (tile(level, index)) {
      case '^': return [0, ebb ? 1 : -1];
      case '>': return [ebb ? -1 : 1, 0];
      case 'v': return [0, ebb ? -1 : 1];
      case '<': return [ebb ? 1 : -1, 0];
      default: return [0, 0];
    }
  }

  function create(level) {
    var width = level.rows[0].length;
    for (var y = 0; y < level.rows.length; y++) {
      var x = level.rows[y].indexOf('S');
      if (x >= 0) {
        var start = y * width + x;
        return { pos: start, mask: 0, turn: 0, phase: level.phase, status: 'active', cause: '', trace: [start] };
      }
    }
    throw new RangeError('На карте нет отправной точки S.');
  }

  function step(level, state, cmd) {
    if (state.status !== 'active') return state;
    var dx = 0;
    var dy = 0;
    switch (cmd) {
      case 'U': dy = -1; break;
      case 'R': dx = 1; break;
      case 'D': dy = 1; break;
      case 'L': dx = -1; break;
      case 'W': break;
      default: return state;
    }

    var first = neighbour(level, state.pos, dx, dy);
    if (first < 0) return state; // Неудавшийся ручной шаг не меняет ни ход, ни фазу.
    var pos = first;
    var trace = state.pos === first ? [state.pos] : [state.pos, first];
    var flow = vectorAt(level, state, first);
    var impact = false;
    if (flow[0] !== 0 || flow[1] !== 0) {
      var drift = neighbour(level, first, flow[0], flow[1]);
      if (drift < 0) impact = true;
      else {
        pos = drift;
        trace.push(pos); // Не применяем вторую стрелку; возврат на исходную клетку виден.
      }
    }

    var mask = state.mask;
    var buoys = getBuoys(level);
    for (var b = 0; b < buoys.length; b++) {
      if (buoys[b] === first || buoys[b] === pos) mask |= 1 << b;
    }
    var turn = state.turn + 1;
    var status = 'active';
    var cause = '';
    if (impact) {
      status = 'lost';
      cause = 'impact';
    } else if (tile(level, pos) === 'H' && mask === (1 << buoys.length) - 1) {
      status = 'won';
    } else if (turn >= level.limit) {
      status = 'lost';
      cause = 'dusk';
    }
    return { pos: pos, mask: mask, turn: turn, phase: 1 - state.phase, status: status, cause: cause, trace: trace };
  }

  host.TideEngine = Object.freeze({ create: create, step: step, vectorAt: vectorAt, getBuoys: getBuoys });
})(globalThis);
