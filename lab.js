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
 $('details').open=false
 for(let j=0;j<2;j++)result(j,i?'Меню':'2 дрона',i?'До нажатия':'Награда закрыта')
}
$$('.tabs button').forEach((b,i)=>b.onclick=()=>reset(i))
reset(0)
function finish(){clearRun();$('#run').textContent='Повторить проверку ↻'}
function fail(){for(let i=0;i<2;i++)result(i,'Нет данных','Проверьте распаковку сайта');finish()}
window.addEventListener('message',e=>{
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
const dialog=$('dialog')
$$('[data-show]').forEach(b=>b.onclick=()=>{$('#body').replaceChildren($('#'+b.dataset.show).content.cloneNode(true));dialog.showModal();dialog.scrollTop=0})
dialog.onclick=e=>{if(e.target.hasAttribute('data-answer'))$('#body [role=status]').textContent=(e.target.dataset.answer==='1'?'Верно. ':'Доступ всё ещё открыт. ')+'После отзыва новый запрос по прямому адресу тоже должен отклоняться. Уже полученную копию отозвать нельзя.'}
