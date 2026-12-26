(()=>{
 const by=id=>document.getElementById(id),d=by('light'),img=d.querySelector('img'),wrap=img.parentNode;
 let scale=1,x=0,y=0,show,points=new Map(),gesture=null;
 function paint(){
  const limit=(v,m)=>Math.min(Math.max(0,m),Math.max(-Math.max(0,m),v));
  let f=Math.min(wrap.clientWidth/(img.naturalWidth||1),wrap.clientHeight/(img.naturalHeight||1));
  x=limit(x,(img.naturalWidth*f*scale-wrap.clientWidth)/2);
  y=limit(y,(img.naturalHeight*f*scale-wrap.clientHeight)/2);
  img.style.transform='translate('+x+'px,'+y+'px) scale('+scale+')';
  d.classList.toggle('magnified',scale>1);
  by('fullPic').textContent=Math.round(scale*100)+'%';
  by('minus').disabled=scale<=1;by('plus').disabled=scale>=8;
 }
 function fit(){scale=1;x=y=0;paint()}
 function zoom(f,cx=innerWidth/2,cy=innerHeight/2){
  const n=Math.max(1,Math.min(8,scale*f)),ratio=n/scale;
  x=x*ratio+(cx-innerWidth/2)*(1-ratio);y=y*ratio+(cy-innerHeight/2)*(1-ratio);
  scale=n;paint()
 }
 function open(items,index,callback=()=>{}){
  show=step=>{
   index=(index+step+items.length)%items.length;
   let a=items[index];img.src=a.src;img.alt=a.alt;
   by('picLabel').textContent=a.alt+'　'+(index+1)+' / '+items.length;
   callback(index);fit()
  };
  d.classList.toggle('single',items.length===1);d.showModal();show(0);by('exitPic').focus({preventScroll:true})
 }
 window.openShots=open;
 document.querySelectorAll('.gallery').forEach(g=>{
  const items=[...g.querySelectorAll('[data-src]')],pic=g.querySelector('img'),btn=g.querySelector('.zoom'),[prev,next]=g.querySelectorAll('.galleryRow button');
  let i=0,start;
  function select(n){
   i=(n+items.length)%items.length;
   items.forEach((a,j)=>a.setAttribute('aria-pressed',String(j===i)));
   pic.src=items[i].dataset.src;pic.alt=items[i].textContent;
   g.querySelector('output').textContent=(i+1)+' / '+items.length
  }
  items.forEach((a,j)=>a.onclick=()=>select(j));prev.onclick=()=>select(i-1);next.onclick=()=>select(i+1);
  btn.onclick=()=>open(items.map(a=>({src:a.dataset.src,alt:a.textContent})),i,select);
  g.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();select(i+(e.key==='ArrowLeft'?-1:1))}};
  btn.ontouchstart=e=>start=e.touches.length===1?e.touches[0]:null;
  btn.ontouchend=e=>{if(!start)return;let t=e.changedTouches[0],dx=t.clientX-start.clientX;if(Math.abs(dx)>50&&Math.abs(dx)>1.5*Math.abs(t.clientY-start.clientY)){e.preventDefault();select(i-Math.sign(dx))}start=null};select(0)
 });
 const owl=by('owl');
 if(owl){
  owl.onclick=()=>open([{src:'assets/day.webp',alt:'Сова днём'},{src:'assets/night.webp',alt:'Сова ночью'}],+owl.src.endsWith('night.webp'),i=>{if(i!==+owl.src.endsWith('night.webp'))by('night').click()});
  owl.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();owl.click()}}
 }
 by('exitPic').onclick=()=>d.close();by('plus').onclick=()=>zoom(1.35);by('minus').onclick=()=>zoom(1/1.35);by('fullPic').onclick=fit;
 by('fullPic').setAttribute('aria-label','Вписать изображение');
 const direction=t=>t===by('backPic')?-1:t===by('nextPic')?1:0;
 for(let b of [by('backPic'),by('nextPic')])b.onclick=e=>{if(!e.detail)show(direction(b))};
 d.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-Math.max(-200,Math.min(200,e.deltaY*(e.deltaMode?18:1)))*.002),e.clientX,e.clientY)},{passive:false});
 d.onkeydown=e=>{
  if(e.key==='ArrowLeft'||e.key==='ArrowRight')show(e.key==='ArrowLeft'?-1:1);
  else if(['+','='].includes(e.key))zoom(1.35);else if(e.key==='-')zoom(1/1.35);else if(e.key==='0')fit();else return;
  e.preventDefault()
 };
 function pinch(){let [a,b]=points.values();return {size:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)||1,x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2}}
 d.onpointerdown=e=>{
  if(e.button!==0||e.target.closest('button')&&!direction(e.target)||e.target===by('picLabel'))return;
  d.setPointerCapture(e.pointerId);points.set(e.pointerId,e);
  if(points.size===1)gesture={sx:e.clientX,sy:e.clientY,x,y,dir:direction(e.target)};
  else gesture={pair:pinch()}
 };
 d.onpointermove=e=>{
  if(!points.has(e.pointerId)||!gesture)return;
  points.set(e.pointerId,e);
  if(gesture.pair){
   if(points.size!==2)return;let a=gesture.pair,b=pinch();zoom(b.size/a.size,a.x,a.y);x+=b.x-a.x;y+=b.y-a.y;paint();gesture.pair=b
  }else if(scale>1){x=gesture.x+e.clientX-gesture.sx;y=gesture.y+e.clientY-gesture.sy;paint()}
 };
 d.onpointerup=e=>{
  if(!points.delete(e.pointerId)||!gesture)return;
  let a=gesture;gesture=null;
  if(a.pair)return;
  let dx=e.clientX-a.sx,dy=e.clientY-a.sy;
  if(Math.hypot(dx,dy)<6&&a.dir)show(a.dir);
  else if(scale===1&&Math.abs(dx)>50&&Math.abs(dx)>1.5*Math.abs(dy))show(-Math.sign(dx))
 };
 d.onpointercancel=()=>{points.clear();gesture=null};
 d.onclose=()=>{points.clear();gesture=null;img.removeAttribute('src');show=null};
 img.onload=paint;window.addEventListener('resize',()=>{if(d.open)fit()})
})();
