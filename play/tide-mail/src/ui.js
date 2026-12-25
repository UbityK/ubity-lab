/* Почта отлива. Оболочка знает правила управления, а все расчёты хода делает TideEngine. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const app = $('app'), board = $('board'), grid = $('tile-grid'), previewLayer = $('path-preview');
  const help = $('rules'), engine = globalThis.TideEngine, routes = globalThis.TideRoutes;
  const svgNS = 'http://www.w3.org/2000/svg';
  const marks = Object.freeze({ '#':'rock', S:'start', H:'harbor', B:'buoy' });
  const commands = Object.freeze({ U:[0,-1], R:[1,0], D:[0,1], L:[-1,0], W:[0,0] });
  const keyMap = Object.freeze({ ArrowUp:'U', KeyW:'U', ArrowRight:'R', KeyD:'R', ArrowDown:'D', KeyS:'D', ArrowLeft:'L', KeyA:'L', Space:'W' });
  const az = 'АБВГДЕЖЗИЙКЛМНОП';
  const two = n => String(n).padStart(2,'0');
  let screen = 'home', stage = 0, level, state, history = [], labels = [], slots = [], width, height, lastHelpTarget = null, previewCmd = '';
  const usable = engine && ['create','step','vectorAt','getBuoys'].every(fn => typeof engine[fn] === 'function') && Array.isArray(routes) && routes.length > 0;
  const text = (id, value) => { $(id).textContent = String(value); };
  function icon(id, cssClass) {
    const svg = document.createElementNS(svgNS,'svg'), use = document.createElementNS(svgNS,'use');
    svg.setAttribute('viewBox','0 0 40 40'); svg.setAttribute('aria-hidden','true'); svg.setAttribute('focusable','false');
    if(cssClass) svg.setAttribute('class',cssClass);
    use.setAttribute('href','#i-'+id); svg.append(use); return svg;
  }
  function newElement(tag, cl, value) {
    const node = document.createElement(tag); if(cl) node.className = cl;
    if(value !== undefined) node.textContent = value; return node;
  }
  function safeFocus(node) { if(node) { try { node.focus({preventScroll:true}); } catch (_) {node.focus();} } }
  function show(which) {
    screen = which; app.dataset.screen = which;
    for(const id of ['home','game','finish']) $(id).hidden = id !== which;
  }
  function coord(i) { return az[i % width] + String(Math.floor(i/width) + 1); }
  function commandFrom(idx) {
    const dx = (idx % width) - (state.pos % width), dy = Math.floor(idx/width) - Math.floor(state.pos/width);
    if(dx===0 && dy===0) return 'W';
    if(Math.abs(dx)+Math.abs(dy)!==1) return '';
    return dx>0 ? 'R' : dx<0 ? 'L' : dy>0 ? 'D' : 'U';
  }
  function notify(message, warning) {
    const n = $('notice'); n.classList.toggle('warn',Boolean(warning)); n.textContent = message;
  }
  function clearPreview() {
    previewCmd=''; previewLayer.replaceChildren(); previewLayer.removeAttribute('data-risk');
    text('chart-note','Стрелки показывают снос на этот ход.');
  }
  function preview(cmd) {
    if(screen!=='game' || !state || state.status!=='active' || !commands[cmd]) { clearPreview(); return; }
    if(cmd===previewCmd) return;
    clearPreview(); previewCmd=cmd;
    const future = engine.step(level,state,cmd); if(future===state) { text('chart-note','Здесь берег: такой гребок не тратит ход.');return; }
    const p = i => [i % width+.5, Math.floor(i/width)+.5];
    const raw = Array.isArray(future.trace) ? future.trace : [state.pos,future.pos];
    const trace = raw.filter((v,k) => Number.isInteger(v) && v>=0 && v<width*height && (k===0 || v!==raw[k-1]));
    if(!trace.length) return;
    const end = p(future.pos), poly = document.createElementNS(svgNS,'polyline'), dot = document.createElementNS(svgNS,'circle');
    poly.setAttribute('points',trace.map(i=>p(i).join(',')).join(' '));poly.setAttribute('class','preview-line');
    dot.setAttribute('cx',end[0]);dot.setAttribute('cy',end[1]);dot.setAttribute('r','.11');dot.setAttribute('class','preview-dot');
    previewLayer.append(poly,dot);previewLayer.dataset.risk = future.cause==='impact' ? 'yes' : 'no';
    text('chart-note',future.cause==='impact' ? 'Прогноз: течение вынесет катер на скалы или за край.' : 'Прогноз: '+trace.map(coord).join(' → ')+(trace.length===1 ? ' · остаться на месте.' : '.'));
  }
  function drawAxes() {
    const axisX = $('axis-x'), axisY = $('axis-y');axisX.replaceChildren();axisY.replaceChildren();
    for(let i=0;i<width;i++) axisX.append(newElement('span','',az[i]));
    for(let i=0;i<height;i++) axisY.append(newElement('span','',String(i+1)));
    const holder = board.parentElement;
    holder.style.setProperty('--w',width);holder.style.setProperty('--h',height);
    holder.style.setProperty('--board-width',(16+width*65)+'px');
    previewLayer.setAttribute('viewBox','0 0 '+width+' '+height);
  }
  function drawMap() {
    const frag = document.createDocumentFragment();
    for(let i=0;i<width*height;i++) {
      const row = Math.floor(i/width), col = i%width, terrain = level.rows[row][col], current = '^>v<'.includes(terrain);
      let symbol = marks[terrain]||'', buoyIndex=-1;
      const tile = newElement('div','tile tone-'+((col*7+row*11+row*col)%4)); tile.dataset.index = String(i);
      if(symbol) tile.classList.add(symbol);
      if(terrain==='B') {buoyIndex=slots.indexOf(i);if(buoyIndex>=0 && (state.mask & (1<<buoyIndex))){symbol='spent';tile.classList.add('spent');}}
      if(symbol) tile.append(icon(symbol,'landmark'));
      if(current){
        const [dx,dy] = engine.vectorAt(level,state,i);
        const dir=dx===1?'R':dx===-1?'L':dy===1?'D':dy===-1?'U':'';
        if(dir){const arrow=icon('current','current-icon');arrow.style.transform='rotate('+({R:0,D:90,L:180,U:270}[dir])+'deg)'; tile.dataset.flow=dir;tile.append(arrow);}
      }
      if(state.pos===i){tile.classList.add('occupied');tile.append(icon('boat','boat'));}
      if(state.status==='active' && commandFrom(i)) tile.classList.add('can-point');
      frag.append(tile);
    }
    grid.replaceChildren(frag);
    board.setAttribute('aria-label','Карта '+width+' на '+height+'. Катер: '+coord(state.pos)+'. Для гребка используй стрелки или штурвал.');
  }
  function makeButton(action, caption, glyph) {
    const b = newElement('button','primary',caption);b.type='button';b.dataset.action=action;
    const s = document.createElementNS(svgNS,'svg'), u=document.createElementNS(svgNS,'use');s.setAttribute('aria-hidden','true');u.setAttribute('href','#i-'+glyph);s.append(u);b.append(s);return b;
  }
  function drawEvent() {
    const box = $('event'), buttons = $('event-actions'), won=state.status==='won';
    box.hidden=state.status==='active';box.className='event'+(state.status==='lost'?' fail':'');buttons.replaceChildren();
    if(box.hidden)return;
    text('event-no',(won?'Почтовый штемпель':'Запись об аварии рейса')+' / '+two(stage+1));
    text('event-title',won?'Письмо доставлено':state.cause==='impact'?'Катер сел на мель':'Наступили сумерки');
    text('event-text',won ? level.letter : state.cause==='impact' ? 'Течение вынесло катер на скалы или за край карты. Проверь стрелку перед гребком.' : 'Запас ходов кончился до доставки. Попробуй подобрать буи в другом порядке или поймать попутное течение.');
    buttons.append(won ? makeButton('next',stage===routes.length-1?'Закрыть судовой журнал':'Следующий рейс','arrow') : makeButton('recover','Отменить последний ход','undo'));
  }
  function render() {
    const caught=slots.reduce((sum,idx,n)=>sum+((state.mask>>n)&1),0), left=Math.max(0,level.limit-state.turn);
    Object.assign(app.dataset,{status:state.status,cause:state.cause,pos:String(state.pos),turn:String(state.turn),phase:String(state.phase),mask:String(state.mask),route:level.id,routeIndex:String(stage)});
    text('phase-label',state.phase===0?'Прилив':'Отлив');document.querySelector('.hud').dataset.phase=state.phase;
    text('buoys-collected',caught+' / '+slots.length);text('moves-left',left);$('moves-left').closest('.light').classList.toggle('low',left<=2);
    text('chart-coord','Катер: '+coord(state.pos));
    $('chart-coord').title = 'Столбец и строка катера на карте';
    for(const node of document.querySelectorAll('[data-cmd]'))node.disabled=state.status!=='active';
    for(const node of document.querySelectorAll('[data-action="undo"]'))node.disabled=history.length===0;
    drawMap();drawEvent();clearPreview();
  }
  function stageStart(i,first) {
    if(!usable || i<0 || i>=routes.length)return;
    stage=i;level=routes[stage];width=level.rows[0].length;height=level.rows.length;
    state=engine.create(level);slots=engine.getBuoys(level);history=[];
    show('game');text('route-name',level.name);text('route-area','Маршрут / '+level.area);
    text('route-no',two(stage+1));text('route-total',two(routes.length));text('route-intro',level.intro);
    text('issue','Почта отлива · журнал рейса');drawAxes();render();notify(first?'Сначала собери почту со всех буёв. Потом причаль у домика.':'Рейс начат заново. Почта и запас ходов восстановлены.',false);
    safeFocus($('route-name'));window.scrollTo(0,0);
  }
  function move(cmd) {
    if(screen!=='game'||state.status!=='active'||!commands[cmd])return;
    const old=state, next=engine.step(level,old,cmd);
    if(next===old){notify('Там берег или край карты. Ход не потрачен.',true);return;}
    history.push(old);state=next;render();
    if(state.status!=='active') {
      notify('',false);
      const event=$('event');safeFocus(event.querySelector('button'));
      const r=event.getBoundingClientRect();if(r.top<0||r.bottom>innerHeight)event.scrollIntoView({block:'nearest'});
      return;
    }
    const trace=state.trace || [state.pos];const phrase = next.mask!==old.mask?'Почта с буя на борту. ':level.rows[Math.floor(state.pos/width)][state.pos%width]==='H'?'Пристань здесь, но на карте ещё есть почта. ':'';
    notify(phrase+'Катер: '+coord(state.pos)+'. '+(trace.length>2 ? 'Сработал снос. ' : '')+'Теперь '+(state.phase===0?'прилив.':'отлив.'),false);
  }
  function undo() {
    if(screen!=='game'||!history.length)return; state=history.pop();render();notify('Последний ход отменён. Катер: '+coord(state.pos)+'.',false);safeFocus(board);
  }
  function nextStage() {
    if(screen!=='game'||!state||state.status!=='won')return;
    labels[stage]=String(level.name);
    if(stage+1<routes.length){stageStart(stage+1,true);return;}
    show('finish');text('issue','Почта отлива · архив');text('delivered-count','Писем доставлено: '+labels.length+' / '+routes.length);
    const list=$('ledger');list.replaceChildren();labels.forEach((v,i)=>{const li=newElement('li');li.append(newElement('span','n',two(i+1)),newElement('span','',v),newElement('span','check','Вручено ✓'));list.append(li);});
    safeFocus($('finish-title'));window.scrollTo(0,0);
  }
  function openHelp(trigger) {
    if(help.open)return;lastHelpTarget=trigger || document.activeElement;
    if(typeof help.showModal==='function')help.showModal();else help.setAttribute('open','');
    safeFocus(help.querySelector('[data-action="close-help"]'));
  }
  function hideHelp(){if(!help.open)return;if(typeof help.close==='function')help.close();else{help.removeAttribute('open');safeFocus(lastHelpTarget);}}
  help.addEventListener('close',()=>{if(lastHelpTarget?.isConnected)safeFocus(lastHelpTarget);lastHelpTarget=null;});
  help.addEventListener('click',e=>{if(e.target!==help)return;const b=help.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)hideHelp();});
  function home() {show('home');text('issue','Лоцманская серия · № 06');safeFocus(document.querySelector('[data-action="start"]'));window.scrollTo(0,0);}
  document.addEventListener('click', e=>{
    const ctrl=e.target.closest('button');
    if(ctrl && !ctrl.disabled) {
      const action=ctrl.dataset.action, cmd=ctrl.dataset.cmd;
      if(cmd){if(e.detail>0)safeFocus(board);move(cmd);return;}
      if(action==='help'){openHelp(ctrl);return;}
      if(action==='close-help'){hideHelp();return;}
      if(help.open)return;
      if(action==='start'||action==='replay'){labels=[];stageStart(0,true);}
      else if(action==='undo'||action==='recover')undo();
      else if(action==='restart'&&screen==='game')stageStart(stage,false);
      else if(action==='next')nextStage();
      else if(action==='home')home();
      return;
    }
    const t=e.target.closest('.tile');
    if(!help.open && t && screen==='game' && state.status==='active'){
      const cmd=commandFrom(Number(t.dataset.index));safeFocus(board);
      if(cmd)move(cmd);else notify('Грести можно только на соседнюю клетку по стороне. Нажми на катер, чтобы ждать.',true);
    }
  });
  document.addEventListener('keydown',e=>{
    if(e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return;
    if(help.open)return;
    if(e.key==='?'){e.preventDefault();openHelp(document.activeElement);return;}
    if((e.key==='Enter'||e.code==='NumpadEnter') && screen==='home' && !e.target.closest('button') && usable){e.preventDefault();if(!e.repeat){labels=[];stageStart(0,true);}return;}
    if(screen!=='game'||state.status!=='active')return;
    const cmd=keyMap[e.code];if(!cmd)return;
    // Space is always wait on the helm. Utility buttons keep native Space activation; Enter activates a focused direction.
    if(e.code==='Space'&&e.target.closest('button:not([data-cmd])'))return;
    e.preventDefault();if(!e.repeat)move(cmd);
  });
  for(const ctl of document.querySelectorAll('[data-cmd]')){
    ctl.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&!ctl.disabled)preview(ctl.dataset.cmd);});
    ctl.addEventListener('pointerleave',()=>{if(screen==='game')clearPreview();});
    ctl.addEventListener('focus',()=>{if(!ctl.disabled)preview(ctl.dataset.cmd);});
    ctl.addEventListener('blur',()=>{if(screen==='game')clearPreview();});
  }
  board.addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse'||screen!=='game'||state.status!=='active')return;
    const cell=e.target.closest('.tile');if(cell)preview(commandFrom(Number(cell.dataset.index)));
  });
  board.addEventListener('pointerleave',()=>{if(screen==='game')clearPreview();});
  if(!usable){
    const err=$('load-error');err.hidden=false;err.textContent='Не удалось открыть рейсы. Распакуй весь архив в одну папку: рядом с index.html должна остаться папка src.';
    document.querySelector('[data-action="start"]').disabled=true;
  }
})();
