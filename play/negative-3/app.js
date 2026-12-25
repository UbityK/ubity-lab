/* Сцепление интерфейса и четырёх авторских модулей. Без сети, хранилища и таймера игры. */
(() => {
  'use strict';
  const world = window.MarshWorld, eng = window.MarshEngine, art = window.MarshArt;
  const $ = id => document.getElementById(id);
  const esc = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const ids = ['heron','king','wader'];
  const two = n => String(n).padStart(2,'0');
  const label = id => world.names[id];
  const pose = id => world.poses[id];
  const inPlural = (n,one,few,many) => n%10===1 && n%100!==11?one:n%10>=2&&n%10<=4&&!(n%100>=12&&n%100<=14)?few:many;
  let idx=0, s, kind='calm', last='', viewKey='', rollKey='';
  const tell=(text)=>{ $('announce').textContent=text; };
  const mk=(text)=>{last=text;};
  const frameText=f=>'сваи '+(f+1)+'–'+(f+3);
  const nowText=birds=>ids.map(id=>label(id)+': свая '+(birds[id].post+1)+', '+pose(birds[id].pose)).join('; ');
  const cap=()=>s.photos.filter(p=>p.ok).length;
  function showDialog(id) {
    const d=$(id); if(!d.open)d.showModal();
  }
  function statusHint(){return 'Рамка и выбор прогноза бесплатны. Затвор снимает то, что видно сейчас.';}
  function start(next,scroll=true) {
    idx=next; s=eng.start(world.scenes[idx]);kind='calm'; viewKey='';rollKey='';$('album-grid').replaceChildren();$('photo-body').replaceChildren();
    mk(statusHint());
    $('play').hidden=false;$('result').hidden=true;$('subhead').hidden=false;
    render();
    if(scroll){window.scrollTo(0,0);$('camera-title').focus({preventScroll:true});tell('Новый рассвет: '+s.scene.title+'. Двенадцать мигов, три пластины.');}
  }
  function prints(p,cls){
    return '<div class="'+cls+'" role="img" aria-label="'+esc('Снимок: '+frameText(p.frame)+'. '+ids.filter(id=>p.birds[id].post>=p.frame&&p.birds[id].post<p.frame+3).map(id=>label(id)+', '+pose(p.birds[id].pose)).join('; '))+'">'+art.print({birds:p.birds,frame:p.frame,palette:s.scene.palette,t:p.t})+'</div>';
  }
  function reasons(p) {
    return '<ul class="checks">'+p.checks.map(c=>'<li class="'+(c.ok?'ok':'miss')+'"><span aria-hidden="true">'+(c.ok?'✓':'×')+'</span> '+esc(c.label)+'</li>').join('')+'</ul>';
  }
  function openPrint(i){
    const p=s.photos[i]; if(!p)return;
    $('photo-kicker').textContent='ОТПЕЧАТОК '+two(i+1)+' / МИГ '+two(p.t+1);
    $('photo-body').innerHTML='<h2>'+esc(p.job.title)+'</h2>'+prints(p,'print-image')+'<p class="tag '+(p.ok?'ok':'miss')+'">'+(p.ok?'Принято редакцией':'Не по заданию')+'</p>'+reasons(p);
    showDialog('photo-dialog');
  }
  function render(){
    const scene=s.scene, pos=s.photos.length;
    $('footer-place').textContent=scene.location+' · Фотопост '+two(idx+1);
    if(s.done){end();return;}
    const next=eng.forecast(s,kind), current=scene.jobs[pos];
    $('scene-number').textContent='РАССВЕТ '+two(idx+1)+' / '+two(world.scenes.length);
    $('camera-title').textContent=scene.title;
    $('remaining').textContent=12-s.t; $('plates').textContent=3-pos;
    $('remaining').nextElementSibling.textContent=inPlural(12-s.t,'миг','мига','мигов');
    $('plates').nextElementSibling.textContent=inPlural(3-pos,'пластина','пластины','пластин');
    $('camera-title').parentElement.parentElement.title=scene.location+' · осталось '+(12-s.t)+' мгновений';
    const vk=scene.id+'/'+s.t+'/'+s.frame+'/'+ids.map(id=>s.birds[id].post+s.birds[id].pose).join('|');
    if(vk!==viewKey){$('viewfinder').innerHTML=art.panorama({birds:s.birds,frame:s.frame,palette:scene.palette,t:s.t,forecast:next});viewKey=vk;}
    $('viewfinder').setAttribute('aria-label',scene.title+'. В рамке '+frameText(s.frame)+'. Сейчас '+nowText(s.birds));
    $('frame-range').textContent=frameText(s.frame);
    $('left').disabled=s.frame===0;$('right').disabled=s.frame===2;
    $('target-kicker').textContent='ЗАДАНИЕ '+two(pos+1);
    $('target-title').textContent=current.title;$('target-brief').textContent=current.brief;
    $('scene-caption').textContent=scene.caption;
    $('calm').setAttribute('aria-pressed',String(kind==='calm'));$('stirred').setAttribute('aria-pressed',String(kind==='stirred'));
    $('predict-label').textContent='Прогноз следующего мига';
    $('advance-text').textContent='Прожить миг';
    $('advance').setAttribute('aria-label','Прожить миг: '+(kind==='calm'?'переждать':'качнуть камыш'));
    $('forecast-list').innerHTML=ids.map(id=>{
      const a=s.birds[id],b=next[id];
      return '<div class="prediction"><span class="bird-emblem" aria-hidden="true">'+art.stamp(id,a.pose)+'</span><div class="bird-readout"><strong>'+esc(label(id))+'</strong><span><small>Сейчас</small> '+(a.post+1)+' · '+esc(pose(a.pose))+'</span><span class="then"><small>Потом</small> '+(b.post+1)+' · '+esc(pose(b.pose))+'</span></div></div>';
    }).join('');
    $('job-list').innerHTML=scene.jobs.map((j,i)=>{
      const p=s.photos[i],state=p?(p.ok?'ok':'miss'):(i===pos?'active':'waiting');
      const status=p?(p.ok?'Принято':'Промах'):i===pos?'Сейчас':'Дальше';
      return '<li class="job-line '+state+'" data-state="'+({active:'current',ok:'done',miss:'miss',waiting:'waiting'}[state])+'"'+(i===pos?' aria-current="step"':'')+'><span class="chip">'+two(i+1)+'</span><div class="job-copy"><div><strong>'+esc(j.title)+'</strong><span class="job-state">'+status+'</span></div><p>'+esc(j.brief)+'</p></div></li>';
    }).join('');
    const rk=scene.id+'/'+s.photos.map(p=>p.t+':'+p.frame+':'+p.ok).join('|');
    if(rk!==rollKey){rollKey=rk;$('mini-roll').innerHTML=scene.jobs.map((j,i)=>{
      const p=s.photos[i];
      return p?'<button type="button" class="mini-frame exposed" data-print="'+i+'" aria-label="Открыть отпечаток '+(i+1)+'">'+prints(p,'mini-image')+'<span class="mini-caption">'+two(i+1)+' · '+(p.ok?'Принято':'Промах')+'</span></button>':'<div class="mini-frame empty is-empty" aria-label="Пластина '+(i+1)+' пока пуста"><div class="mini-image blank-negative"><span>'+two(i+1)+'</span></div><span class="mini-caption">Не снято</span></div>';
    }).join('');}
    $('roll-note').textContent=pos?'Нажми на проявленный кадр, чтобы рассмотреть его.':'Здесь проявятся твои кадры. Даже промах останется снимком.';
    $('notice').textContent=last;
  }
  function end(){
    $('play').hidden=true;$('subhead').hidden=true;$('result').hidden=false;
    const points=cap();
    const why=s.reason==='both'?'Последняя пластина проявилась на двенадцатом мгновении.':s.reason==='time'?'Двенадцать мгновений прошли. Свет ушёл с воды.':'Третья стеклянная пластина проявлена.';
    const tone=s.photos.length===0?'Ты наблюдал за птицами, но ни разу не спустил затвор. Все три пластины остались пустыми.':['Редакция ждала другие сюжеты. На отпечатках отмечено, какого условия не хватило.','Один твой снимок редактор взял в номер.','Два кадра идут в номер. Остался ровно один повод вернуться на болото.','Полоса готова к печати. Все три задания закрыты твоими снимками.'][points];
    $('score').textContent=points+'/3';
    $('result-story').textContent=s.scene.title+'. '+why+' '+tone;
    $('album-grid').innerHTML=s.scene.jobs.map((j,i)=>{
      const p=s.photos[i], tag=p?(p.ok?'Принято редакцией':'Не по заданию'):'Не снято';
      const image=p?'<button type="button" class="large-print" data-print="'+i+'" aria-label="Открыть снимок '+(i+1)+'">'+prints(p,'print-image')+'</button>':'<div class="print-image blank-negative"><span>Пустая пластина</span></div>';
      return '<article class="print-card '+(p?(p.ok?'ok':'miss'):'unused')+'" data-state="'+(p?(p.ok?'hit':'miss'):'empty')+'">'+image+'<div class="print-body"><div class="print-no">'+two(i+1)+' / '+(p?('МИГ '+two(p.t+1)+' · '+esc(frameText(p.frame)).toUpperCase()):'БЕЗ ЭКСПОЗИЦИИ')+'</div><h3>'+esc(j.title)+'</h3><span class="tag '+(p?(p.ok?'ok':'miss'):'unused')+'">'+tag+'</span>'+(p?reasons(p):'<p>'+esc(j.brief)+'</p>')+'</div></article>';
    }).join('');
    window.scrollTo(0,0);$('result-title').focus({preventScroll:true});tell('Рассвет окончен. Результат: '+points+' из трёх. Контактный лист готов.');
  }
  function frame(n){
    if(s.done || n<0 || n>2 || n===s.frame)return;
    s=eng.setFrame(s,n);mk('Рамка: '+frameText(n)+'. Пластины и время не потрачены.');render();tell(last);
  }
  function forecast(k){
    if(s.done || (k!== 'calm' && k!=='stirred'))return;
    kind=k;mk('Это только прогноз. Сейчас птицы не двигаются.');render();tell('Прогноз: '+nowText(eng.forecast(s,kind)));
  }
  function advance(){
    if(s.done)return;
    s=eng.advance(s,kind);mk(kind==='calm'?'Тихий миг прошёл. В видоискателе новый расклад.':'Камыш качнулся. Птицы сменили свои места или позы.');
    render();if(!s.done)tell(last+' Осталось мгновений: '+(12-s.t)+'.');
  }
  function shoot(){
    if(s.done)return;
    const old=s.photos.length; s=eng.shoot(s);
    const p=s.photos[old],miss=p.checks.filter(c=>!c.ok).map(c=>c.label).join('; ');
    mk(p.ok?'Кадр '+two(old+1)+' принят редакцией.':'Кадр '+two(old+1)+' остался в альбоме. Не выполнено: '+miss+'.');
    render();
    if(!s.done){
      tell(last+' Новое задание: '+s.scene.jobs[old+1].title);
      if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches&&$('viewfinder').animate)
        $('viewfinder').animate([{opacity:.55},{opacity:1}],{duration:280,easing:'ease-out'});
    }
  }
  $('left').addEventListener('click',()=>frame(s.frame-1));$('right').addEventListener('click',()=>frame(s.frame+1));
  $('calm').addEventListener('click',()=>forecast('calm'));$('stirred').addEventListener('click',()=>forecast('stirred'));
  $('advance').addEventListener('click',advance);$('shutter').addEventListener('click',shoot);
  $('replay').addEventListener('click',()=>start(idx));$('different').addEventListener('click',()=>start((idx+1)%world.scenes.length));
  $('help-open').addEventListener('click',()=>showDialog('help'));
  document.addEventListener('click',e=>{
    const close=e.target.closest('[data-close]');if(close){$(close.dataset.close).close();return;}
    const open=e.target.closest('[data-print]');if(open){openPrint(Number(open.dataset.print));return;}
    if(e.target instanceof HTMLDialogElement){const box=e.target.getBoundingClientRect();if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)e.target.close();}
  });
  document.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.defaultPrevented||!s||s.done||document.querySelector('dialog[open]'))return;
    const fn={ArrowLeft:()=>frame(s.frame-1),ArrowRight:()=>frame(s.frame+1),Digit1:()=>forecast('calm'),Digit2:()=>forecast('stirred'),ArrowDown:advance,ArrowUp:shoot}[e.code];
    if(fn){e.preventDefault();if(!e.repeat)fn();}
  });
  $('photo-dialog').addEventListener('close',()=>{$('photo-body').replaceChildren();});
  start(0,false);
})();
