// Local copies are always usable, including a file:// or offline launch.
// Publication order is a manual gate: deploy both games and verify them first, then LAB.
// On the exact production Pages origin/path, offer independent game sites as primary links.
// The visible "Копия в LAB" links and self-contained game copies remain as fallback.
(() => {
 if(location.origin!=='https://ubityk.github.io'||!location.pathname.startsWith('/ubity-lab/'))return;
 const destinations={astromine:'/astromine/',orbitfoundry:'/orbitfoundry/'};
 function refresh(){
  for(const a of document.querySelectorAll('a[data-launch]')){
   if(Object.hasOwn(destinations,a.dataset.launch))a.href=new URL(destinations[a.dataset.launch],location.origin).href;
  }
 }
 refresh();
 // Case modals clone inert template content when opened.
 document.addEventListener('click',event=>{if(event.target.closest('[data-show]'))queueMicrotask(refresh)});
})();
