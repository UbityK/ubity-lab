(()=>{
const el=id=>document.getElementById(id),box=el('space'),msg=el('loading'), buttons=[...document.querySelectorAll('[data-model]')], cache={};
window.UBModels={};
const load=name=>cache[name]??=new Promise((resolve,reject)=>{let script=document.createElement('script');script.onload=resolve;script.onerror=()=>{delete cache[name];reject(new Error("load:"+name))};script.src='viewer/'+name+'.js';document.head.append(script)});
let T,renderer,scene,cam,controls,model,mix,actions=[],radius,focus,active=false;
let shape='wardrobe',meshes=[],parts=new Map(),edges=[],hover=null,press=null,busy=false;
function prepare(g){
 const raymap=new Map(),solid=[],lines=[];
 const lineMaterial=new T.LineBasicMaterial({color:0x101b23,transparent:true,opacity:.76,depthWrite:false});
 g.animations.forEach((clip,i)=>{for(const t of clip.tracks){
  const node=T.PropertyBinding.findNode(g.scene,T.PropertyBinding.parseTrackName(t.name).nodeName);
  node?.traverse(o=>{if(o.isMesh)raymap.set(o,i)})
 }});
 g.scene.traverse(o=>{if(o.isMesh)solid.push(o)});
 for(const o of solid){
  const edge=new T.LineSegments(new T.EdgesGeometry(o.geometry,22),lineMaterial);
  edge.visible=el('outline3').getAttribute('aria-pressed')==='true';
  edge.renderOrder=2;
  for(const mat of [].concat(o.material)){if(!mat.userData.ubitySource){mat.userData.ubitySource=mat.name;mat.name="UBITY_"+mat.id}mat.polygonOffset=true;mat.polygonOffsetFactor=1;mat.polygonOffsetUnits=1}
  o.add(edge);lines.push(edge)
 }
 meshes=solid;parts=raymap;edges=lines
}
function bindPick(c){
 const ray=new T.Raycaster(),uv=new T.Vector2();
 function pick(e){
  if(!model||busy)return;
  const r=c.getBoundingClientRect();
  uv.set(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height);
  ray.setFromCamera(uv,cam);
  return parts.get(ray.intersectObjects(meshes,false)[0]?.object)
 }
 function highlight(i){hover?.classList.remove('hot');hover=el('clips').children[i];hover?.classList.add('hot');c.style.cursor=hover?'pointer':'grab'}
 c.onpointerdown=e=>{press=e.isPrimary&&e.button===0?{id:e.pointerId,x:e.clientX,y:e.clientY}:null};
 c.onpointermove=e=>{if(press&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>5)press=null;
 if(e.buttons===0&&e.pointerType==='mouse')highlight(pick(e))};
 c.onpointerleave=()=>highlight();
 c.onpointercancel=()=>{press=null};
 c.onpointerup=e=>{const p=press;press=null;if(!p||e.pointerId!==p.id||Math.hypot(e.clientX-p.x,e.clientY-p.y)>5)return;
 const i=pick(e);if(i!==undefined)el('clips').children[i]?.click()}
}
el('outline3').onclick=e=>{let b=e.currentTarget,on=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',String(on));for(let l of edges)l.visible=on;draw()};

function draw(){renderer.render(scene,cam)}
function home(){
 if(!model)return;
 const aspect=box.clientWidth/box.clientHeight;
 cam.aspect=aspect;
 const dist=radius*1.04/Math.sin(Math.atan(Math.tan(Math.PI/10)*Math.min(aspect,1)));
 cam.position.copy(focus).addScaledVector(new T.Vector3(shape==="kitchen"?-.46:.10,shape==="kitchen"?.29:.06,1).normalize(),dist);
 controls.target.copy(focus);cam.updateProjectionMatrix();controls.update();draw()
}
function setup(){
 T=window.U3;renderer=new T.WebGLRenderer({alpha:true,antialias:true});renderer.setPixelRatio(Math.min(2,devicePixelRatio));box.append(renderer.domElement);bindPick(renderer.domElement);
 scene=new T.Scene();cam=new T.PerspectiveCamera(36,1,.01,200);
 controls=new T.OrbitControls(cam,renderer.domElement);controls.addEventListener('change',draw);
 scene.add(new T.HemisphereLight(0xffffff,0x939fa9,2.1));
 for (let [x,y,z,p] of [[4,7,5,2],[-4,3,-4,1.3]]){let light=new T.DirectionalLight(0xffffff,p);light.position.set(x,y,z);scene.add(light)}
 function resize(){renderer.setSize(box.clientWidth,box.clientHeight);home()}
 new ResizeObserver(resize).observe(box);resize()
}
function motion(){
 let prev=performance.now();if(active)return;active=true;
 function tick(now){let dt=Math.min(.05,(now-prev)/1000);prev=now;let more=false;
 for(const a of actions){if(a.time===a.goal)continue;let delta=a.goal-a.time;
 a.time+=Math.sign(delta)*Math.min(Math.abs(delta),dt);more=true}
 mix.update(0);draw();active=more;if(more)requestAnimationFrame(tick)}
 requestAnimationFrame(tick)
}
async function open(key){
 if(busy)return;busy=true;
 buttons.forEach(b=>b.disabled=true);msg.hidden=false;msg.textContent='Подготавливаю сцену…';
 try{
 await Promise.all([load('three'),load(key)]);if(!renderer)setup();
 const bytes=Uint8Array.from(atob(window.UBModels[key]),x=>x.charCodeAt(0));
 const g=await new T.GLTFLoader().parseAsync(bytes.buffer,'');
 prepare(g);shape=key;if(model){scene.remove(model);model.traverse(o=>{if(o.isMesh||o.isLineSegments){o.geometry.dispose();for(let m of [].concat(o.material)){m.map?.dispose();m.dispose()}}})}
 model=g.scene;scene.add(model);mix=new T.AnimationMixer(model);
 const bounds=new T.Box3().setFromObject(model);focus=bounds.getCenter(new T.Vector3());radius=bounds.getSize(new T.Vector3()).length()/2;
 el('clips').replaceChildren();actions=g.animations.map((clip,i)=>{
 const a=mix.clipAction(clip);a.setLoop(T.LoopOnce,1);a.clampWhenFinished=true;a.play();a.paused=true;a.goal=0;
 const b=document.createElement('button');b.textContent=(key==='wardrobe'?'Фасад ':([0,4,5,6].includes(i)?'Ящик ':'Створка '))+(i+1);
 a.set=open=>{a.goal=open?clip.duration:0;b.setAttribute('aria-pressed',String(open));if(matchMedia('(prefers-reduced-motion: reduce)').matches)a.time=a.goal};
 a.set(false);b.onclick=()=>{a.set(!a.goal);motion()};el('clips').append(b);return a});
 el('tools').hidden=false;buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.model===key)));msg.hidden=true;mix.update(0);home();box.classList.add('ready')
 }catch(err){console.error(err);msg.textContent=err.message?.startsWith('load:')?'Не найден файл 3D. Распакуйте архив целиком или скачайте модель ниже.':!renderer?'Для просмотра нужен WebGL 2. Можно скачать GLB ниже.':'Ошибка чтения модели. Скачайте GLB ниже.'}
 finally{busy=false;buttons.forEach(b=>b.disabled=false)}
}
buttons.forEach(b=>b.onclick=()=>open(b.dataset.model));
el('home3').onclick=home;el('close3').onclick=()=>{actions.forEach(a=>a.set(false));motion()};
el('all3').onclick=()=>{actions.forEach(a=>a.set(true));motion()}
if('IntersectionObserver' in window){
 const watch=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){watch.disconnect();if(!model&&!busy)open('wardrobe')}},{rootMargin:'500px'});watch.observe(box)
}else open('wardrobe');
})();
