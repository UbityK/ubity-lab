/* Негатив № 3. Модель камеры: ход существует только после advance или shoot. */
(function () {
  'use strict';

  const PLATES = 3;
  const MOMENTS = 12;
  const BIRDS = ['heron', 'king', 'wader'];

  function validFrame(left) {
    return Number.isInteger(left) && left >= 0 && left <= 2;
  }

  function validKind(kind) {
    return kind === 'calm' || kind === 'stirred';
  }

  // Расстановка в руках интерфейса или на пластине никогда не является
  // объектом из партитуры рассвета. Сохраняем именно наблюдавшиеся значения.
  function copyBirds(layout) {
    const copy = {};
    for (const id of BIRDS) {
      copy[id] = {post: layout[id].post, pose: layout[id].pose};
    }
    return copy;
  }

  function start(scene) {
    return {
      scene: scene, t: 0, frame: 0, birds: copyBirds(scene.beats[0].calm),
      photos: [], done: false, reason: null
    };
  }

  function setFrame(s, left) {
    if (s.done || !validFrame(left) || s.frame === left) return s;
    return Object.assign({}, s, {frame: left});
  }

  function forecast(s, kind) {
    if (s.done || !validKind(kind)) return s.birds;
    const beats = s.scene.beats;
    return copyBirds(beats[(s.t + 1) % beats.length][kind]);
  }

  function inFrame(bird, left) {
    return !!bird && validFrame(left) && Number.isInteger(bird.post) &&
      bird.post >= left && bird.post < left + 3;
  }

  function evaluate(job, birds, left) {
    const visible = BIRDS.filter(id => inFrame(birds[id], left));
    const checks = job.checks.map(check => {
      let ok = false;
      if (visible.includes(check.id)) {
        if (check.kind === 'bird') {
          ok = check.pose === undefined || birds[check.id].pose === check.pose;
        } else if (check.kind === 'rightOf') {
          ok = visible.includes(check.other) && birds[check.id].post > birds[check.other].post;
        } else if (check.kind === 'alone') {
          ok = visible.length === 1;
        }
      }
      return {label: check.label, ok: ok};
    });
    return {ok: checks.length > 0 && checks.every(check => check.ok), checks: checks};
  }

  // И спуск, и прожитый миг идут через одну границу. На последнем миге
  // учитываются уже отпечатанные пластины, в том числе только что снятая.
  function spendMoment(s, kind, photos) {
    const t = s.t + 1;
    const film = photos.length >= PLATES;
    const time = t >= MOMENTS;
    const reason = film ? (time ? 'both' : 'film') : (time ? 'time' : null);
    return {
      scene: s.scene, t: t, frame: s.frame, birds: forecast(s, kind),
      photos: photos, done: reason !== null, reason: reason
    };
  }

  function advance(s, kind) {
    if (s.done || !validKind(kind)) return s;
    return spendMoment(s, kind, s.photos);
  }

  function shoot(s) {
    if (s.done) return s;
    const index = s.photos.length;
    const job = s.scene.jobs[index];
    const grade = evaluate(job, s.birds, s.frame);
    const photo = {
      index: index, t: s.t, frame: s.frame, birds: copyBirds(s.birds),
      job: job, ok: grade.ok, checks: grade.checks
    };
    return spendMoment(s, 'calm', s.photos.concat([photo]));
  }

  window.MarshEngine = Object.freeze({start, setFrame, forecast, advance, shoot, evaluate});
}());
