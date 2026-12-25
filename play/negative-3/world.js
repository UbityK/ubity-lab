/* «Негатив № 3». Полевой репертуар: три вручную поставленных рассвета.
   В партитуре слева направо цапля, зимородок и кулик. Цифра — номер сваи
   для человека (1–5); r = покой, l = наклон, w = раскрытые крылья. */
(function (root) {
  'use strict';

  const ids = ['heron', 'king', 'wader'];
  const posture = {r: 'rest', l: 'lean', w: 'wing'};
  const names = {heron: 'Цапля', king: 'Зимородок', wader: 'Кулик'};
  const poses = {rest: 'покой', wing: 'крылья раскрыты', lean: 'наклон'};

  function flock(line) {
    const marks = line.split(' ');
    const result = {};
    for (let i = 0; i < ids.length; i++) {
      result[ids[i]] = {post: Number(marks[i][0]) - 1, pose: posture[marks[i][1]]};
    }
    return result;
  }
  function beat(calm, stirred) { return {calm: flock(calm), stirred: flock(stirred)}; }
  function bird(id, label, pose) { return pose ? {kind: 'bird', id, pose, label} : {kind: 'bird', id, label}; }
  function alone(id, label) { return {kind: 'alone', id, label}; }
  function right(id, other, label) { return {kind: 'rightOf', id, other, label}; }
  function order(title, brief, checks) { return {title, brief, checks}; }

  const scenes = [
    {
      id: 'ferry', title: 'Старая переправа', location: 'Паромная коса', palette: 'amber',
      caption: 'Паром давно сняли с троса. Теперь рейсы между сваями делает зимородок.',
      jobs: [
        order('Синяя вспышка', 'В кадре нужен зимородок с раскрытыми крыльями. Остальные не помешают.', [
          bird('king', 'Зимородок в кадре, крылья раскрыты', 'wing')
        ]),
        order('Наедине с водой', 'Сними цаплю в покое. Ни одна другая птица не должна попасть на пластину.', [
          bird('heron', 'Цапля в кадре, в покое', 'rest'),
          alone('heron', 'В кадре только цапля')
        ]),
        order('Мелкий сосед', 'Нужны оба: цапля и справа от неё кулик, наклонившийся к воде.', [
          right('wader', 'heron', 'Обе птицы в кадре, кулик правее цапли'),
          bird('wader', 'Кулик в кадре, в наклоне', 'lean')
        ])
      ],
      beats: [
        beat('2r 3r 5l', '2l 4w 5w'),
        beat('2l 4l 5r', '2l 3w 5r'),
        beat('1l 4r 5l', '2w 5w 4l'),
        beat('1r 4l 5r', '1l 3w 4w'),
        beat('2l 5r 4r', '2w 5w 3l'),
        beat('3r 5r 4l', '3l 4w 5l'),
        beat('3l 4l 2r', '2l 3w 1w')
      ]
    },
    {
      id: 'mistwalk', title: 'Молочная протока', location: 'Мостки за ольшаником', palette: 'mist',
      caption: 'Другой берег стёрся. От мостков остались пять чёрных чёрточек: удобно считать птиц.',
      jobs: [
        order('Стежок в тумане', 'Кулик наклонился, будто ставит точку клювом. Оставь его в кадре одного.', [
          alone('wader', 'В кадре только кулик'),
          bird('wader', 'Кулик в кадре, в наклоне', 'lean')
        ]),
        order('Большое крыло', 'Зимородок слева, цапля справа. Поймай в этой паре раскрытые крылья цапли.', [
          right('heron', 'king', 'Обе птицы в кадре, цапля правее зимородка'),
          bird('heron', 'Цапля в кадре, крылья раскрыты', 'wing')
        ]),
        order('Ни одной складки', 'Вмести в один снимок зимородка и кулика. Пусть оба будут в покое.', [
          bird('king', 'Зимородок в кадре, в покое', 'rest'),
          bird('wader', 'Кулик в кадре, в покое', 'rest')
        ])
      ],
      beats: [
        beat('3l 2r 4l', '3w 1w 4r'),
        beat('3l 4r 5r', '2w 1w 5l'),
        beat('2l 1r 5l', '2w 3w 5r'),
        beat('3l 1l 5r', '3w 1r 5w'),
        beat('4r 2w 5l', '4w 2l 5w'),
        beat('3r 1r 5l', '4w 2w 5r'),
        beat('3l 2r 4r', '1l 2w 5l'),
        beat('2l 4r 5r', '3w 1w 5w')
      ]
    },
    {
      id: 'claybank', title: 'Розовая отмель', location: 'Обрыв красной глины', palette: 'rose',
      caption: 'Глина красит воду даже в тени. Дежурный редактор просит оставить место под общий портрет.',
      jobs: [
        order('Поменялись местами', 'Поставь рамку так, чтобы зимородок был правее кулика. В кадре нужны оба.', [
          right('king', 'wader', 'Обе птицы в кадре, зимородок правее кулика')
        ]),
        order('Крылышко на полях', 'Для поля газеты нужен маленький силуэт: один кулик с раскрытыми крыльями.', [
          alone('wader', 'В кадре только кулик'),
          bird('wader', 'Кулик в кадре, крылья раскрыты', 'wing')
        ]),
        order('Весь разворот', 'Собери всех троих в одной рамке. Снимай, когда цапля наклонится к воде.', [
          bird('heron', 'Цапля в кадре, в наклоне', 'lean'),
          bird('king', 'Зимородок в кадре'),
          bird('wader', 'Кулик в кадре')
        ])
      ],
      beats: [
        beat('1l 5r 3l', '2l 4w 5w'),
        beat('2r 3l 4r', '2l 5w 4l'),
        beat('2r 5l 3l', '3l 4w 2w'),
        beat('2l 4r 1l', '4l 5w 1w'),
        beat('4r 5r 2r', '3w 4w 2w'),
        beat('4r 3r 2l', '4w 5w 3w'),
        beat('3l 4r 2l', '3l 5w 4w'),
        beat('3l 1r 4r', '1w 2w 5w'),
        beat('2l 4r 3r', '2l 4w 3l')
      ]
    }
  ];

  function freezeTree(value) {
    if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
      Object.keys(value).forEach(function (key) { freezeTree(value[key]); });
      Object.freeze(value);
    }
    return value;
  }
  root.MarshWorld = freezeTree({scenes, names, poses});
})(window);
