(()=>{
const skin=document.documentElement;
document.getElementById('theme').onclick=()=>{skin.dataset.skin=skin.dataset.skin==='dark'?'light':'dark';try{localStorage.setItem('ubity-skin',skin.dataset.skin)}catch{}};
const night=document.getElementById('night'),owl=document.getElementById('owl');
night.onclick=()=>{let on=night.getAttribute('aria-pressed')!=='true';night.setAttribute('aria-pressed',String(on));night.textContent=on?'Показать день':'Показать ночь';owl.src='assets/'+(on?'night':'day')+'.webp';owl.alt=on?'Сова ночью':'Сова при дневном свете'};
const $=q=>document.querySelector(q), $$=q=>[...document.querySelectorAll(q)]
let mode=0,frames=[],timer,ready=false
const modes=[
['Получит ли игрок награду?','На станции два дрона. Купите третьего и проверьте, начислит ли игра 800 кредитов за «Эскадрилью» ровно один раз.','Купить третьего дрона','На вкладке «Флот» купите третьего дрона и откройте «Станцию». В v3.9 тест вызывал функцию выдачи наград напрямую, а сам игровой цикл её пропускал. Здесь обе версии выполняют покупку и два игровых шага. Сравниваем баланс после оплаты, чтобы отделить стоимость дрона от награды. На кадрах ниже — ручная проверка в v3.9.1.','seven','eight'],
['Сколько вкладок выделится?','Откройте «Науку». В меню должно быть семь разных кнопок и ровно одна активная вкладка.','Открыть «Науку»','В обеих сборках запускаем новую игру и программно нажимаем «Наука». Старый тест проверял наличие вкладок. Повторные кнопки с тем же идентификатором проходили проверку. Ниже — кадры навигации до и после исправления.','oldtabs','tabs']]
function result(i,title,desc,cls=''){
 let el=$$('.pair div')[i];el.className=cls;el.querySelector('strong').textContent=title;el.querySelector('small').textContent=desc
}
function clearRun(){clearTimeout(timer);frames.forEach(f=>f.remove());frames=[];$('#run').disabled=false}
function reset(i){
 clearRun();mode=i;ready=false
 $$('.tabs button').forEach((b,j)=>{b.classList.toggle('on',i===j);b.setAttribute('aria-pressed',String(i===j))})
 const [q,s,t,why,a,b]=modes[i]
 $('#question').textContent=q;$('#steps').textContent=s;$('#run').textContent=t
 $('#why').innerHTML='<p>'+why+'</p><img src="media/'+a+'.png" alt="До"><img src="media/'+b+'.png" alt="После">'
 $('#test details').open=false
 for(let j=0;j<2;j++)result(j,i?'Меню':'2 дрона',i?'До нажатия':'Награда закрыта')
}
$$('.tabs button').forEach((b,i)=>b.onclick=()=>reset(i))
reset(0)
function finish(){clearRun();$('#run').textContent='Повторить проверку ↻'}
function fail(){for(let i=0;i<2;i++)result(i,'Нет данных','Проверьте распаковку сайта');finish()}
window.addEventListener('message',e=>{
 if(location.protocol!=='file:' && e.origin!==location.origin)return;
 const i=frames.findIndex(f=>f.contentWindow===e.source)
 if(i<0||e.data?.kind!=='lab-run')return
 const d=e.data
 if(d.err||d.count<1||d.active<1){fail();return}
 frames[i].done=true
 if(mode)result(i,d.active+' выделено','Кнопок в меню: '+d.count,d.count===7&&d.active===1?'good':'bad')
 else result(i,'+'+d.delta+' кредитов',d.reward?'За два шага: +'+d.next:'Награда закрыта',d.reward&&d.delta===800&&d.next===800?'good':'bad')
 if(frames.every(f=>f.done))finish()
})
$('#run').onclick=()=>{
 $('#run').disabled=true;$('#run').textContent='Проверяю…'
 frames=['old','new'].map((name,i)=>{result(i,'Запуск…','Тестовая сессия');let f=document.createElement('iframe');f.hidden=true;f.title='Тест '+name;f.src=name+'/probe.html';document.body.append(f);return f})
 timer=setTimeout(fail,8000)
}
})();
(()=>{"use strict";const root=document.querySelector(".story");if(!root)return;const data=[
{title:"Сборка",text:"Я начинал с мебели: собирал её, устанавливал и проверял комплектность. Здесь точность видна сразу — деталь либо встала на место, либо нет.",proof:"Фото и проверка комплектности",href:"#engineering",link:"К инженерным проверкам",caption:"ПРАКТИКА → ПРОВЕРКА",kind:"sprite",xs:[10,504,1004],y:12,seq:[0,1,2,1],times:[460,95,325,145]},
{title:"САПР",text:"Потом я перенёс сборку в САПР: сначала контур, затем корпус, полки и проверка размеров. Так идею можно повернуть и проверить до мастерской.",proof:"Поворот шкафа и проверка конструкции",href:"#engineering",link:"Смотреть инженерную часть",caption:"ОТ КОНТУРА К МОДЕЛИ",kind:"sprite",xs:[6,505,1005],y:528,seq:[0,1,2],times:[700,750,1450]},
{title:"Документация",text:"Перед раскроем сверяю размеры, количество и обозначения деталей. На трёх картах кухни — сто резов.",proof:"Карты раскроя",href:"docs/Ubity-Cutting-1-3.pdf",link:"К инженерным материалам",caption:"МОДЕЛЬ · ЧЕРТЁЖ · ВЕДОМОСТЬ",kind:"fast",pos:"0 100%"},
{title:"OWNBURROW",text:"В конструкторе OWNBURROW я задал условие для двух галерей. Если изменить первую и заново открыть проект, вторая должна остаться прежней.",proof:"Проверка соседней галереи",href:"materials.html#owner",link:"Как проверял галерею",caption:"СОБСТВЕННЫЕ ПРОЕКТЫ",kind:"scene",pos:"0 0"},
{title:"GERDA KIT",text:"Я стал описывать требования так, чтобы передача работы не теряла смысл. Сверяю две версии задания и проверяю, что именно изменилось.",proof:"Пример передачи требований",href:"materials.html#kit",link:"Пример задания",caption:"ТРЕБОВАНИЕ → ПРОВЕРКА",kind:"scene",pos:"33.333% 0"},
{title:"Агенты и игры",text:"Теперь я проверяю ещё и то, что собирают ИИ-агенты: сохранения, выдачу наград и граничные условия. Иногда эксперимент вырастает в игру — это моя вредная привычка.",proof:"Негатив № 3 или Почта отлива",href:"#projects",link:"Играть и смотреть проекты",caption:"СБОРКА · ИГРА · ПРОВЕРКА",kind:"fast",pos:"0 100%"},
{title:"Neural Colony",text:"В Neural Colony я сравниваю продолжения слова и сохраняю версии эксперимента. Обычно меня можно найти за рабочим столом — рядом с очередной идеей, которая стала проектом.",proof:"Снимки v0011 и v0013",href:"#research",link:"К исследовательским заметкам",caption:"ЭКСПЕРИМЕНТ В ВЕРСИЯХ",kind:"scene",pos:"0 100%"}
];const art=root.querySelector(".story-art"),canvas=root.querySelector(".story-sprite"),ctx=canvas.getContext("2d"),buttons=[...root.querySelectorAll(".story-step")],title=root.querySelector(".story-title"),text=root.querySelector(".story-text"),proof=root.querySelector(".story-proof"),link=root.querySelector(".story-link"),caption=root.querySelector(".story-art-caption"),index=root.querySelector(".story-index"),count=root.querySelector(".story-count"),play=root.querySelector(".story-play"),reduced=matchMedia("(prefers-reduced-motion: reduce)");let current=0,frame=0,timer=null,playing=!reduced.matches,atlas=new Image();atlas.onload=()=>paint();atlas.src="motion/assets/fast.png";function paint(){if(!ctx||!atlas.complete||!atlas.naturalWidth)return;const d=data[current];if(d.kind!=="sprite")return;const x=d.xs[d.seq[frame%d.seq.length]];ctx.clearRect(0,0,496,496);ctx.drawImage(atlas,x,d.y,496,496,0,0,496,496)}function stop(){if(timer){clearTimeout(timer);timer=null}}function tick(){stop();if(!playing||data[current].kind!=="sprite")return;timer=setTimeout(()=>{frame=(frame+1)%data[current].seq.length;paint();tick()},data[current].times[frame])}function show(n){stop();current=(n+data.length)%data.length;frame=0;const d=data[current];title.textContent=d.title;text.textContent=d.text;proof.textContent=d.proof;link.href=d.href;link.firstChild.textContent=d.link+" ";caption.textContent=d.caption;index.textContent=`ЭТАП ${String(current+1).padStart(2,"0")}`;count.textContent=`${String(current+1).padStart(2,"0")} / 07`;art.dataset.scene=String(current);if(d.kind==="fast")art.style.backgroundPosition=d.pos;if(d.kind==="scene")art.style.backgroundPosition=d.pos;buttons.forEach((b,i)=>{b.classList.toggle("is-active",i===current);if(i===current)b.setAttribute("aria-current","step");else b.removeAttribute("aria-current")});canvas.hidden=d.kind!=="sprite";canvas.setAttribute("aria-label",d.title);play.hidden=canvas.hidden;play.textContent=playing?"Пауза":"Играть";play.setAttribute("aria-pressed",String(playing));paint();tick()}buttons.forEach(b=>b.addEventListener("click",()=>show(Number(b.dataset.step))));root.querySelectorAll(".story-nav").forEach(b=>b.addEventListener("click",()=>show(current+Number(b.dataset.dir))));play.addEventListener("click",()=>{playing=!playing;play.textContent=playing?"Пауза":"Играть";play.setAttribute("aria-pressed",String(playing));tick()});reduced.addEventListener?.("change",e=>{if(e.matches){playing=false;play.textContent="Играть";play.setAttribute("aria-pressed","false")}tick()});root.addEventListener("keydown",e=>{if(e.target.matches("button,a"))return;if(e.key==="ArrowLeft")show(current-1);if(e.key==="ArrowRight")show(current+1)});show(0)})();
