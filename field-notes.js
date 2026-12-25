/* Public field notes: one native dialog, no external resources or stored state. */
(() => {
  'use strict';
  const dialog = document.querySelector('dialog');
  let opener = null;
  document.addEventListener('click', event => {
    const button = event.target.closest('[data-show]');
    if (button && !dialog.open) opener = button;
  }, true);
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    if (opener?.isConnected) opener.focus({preventScroll: true});
    opener = null;
  });
  const visibleFrame = gallery => gallery.querySelector('.evidence-frame:not([hidden])');
  function setZoom(gallery, value) {
    gallery.classList.toggle('is-zoomed', value);
    const toggle = gallery.querySelector('[data-zoom]');
    toggle.setAttribute('aria-pressed', String(value));
    toggle.textContent = value ? 'Уместить целиком' : 'Увеличить 1:1';
    const windowEl = visibleFrame(gallery).querySelector('.evidence-window');
    windowEl.scrollTo(0, 0);
  }
  function showFrame(gallery,index) {
    const frames = Array.from(gallery.querySelectorAll('.evidence-frame'));
    const next = ((index % frames.length) + frames.length) % frames.length;
    frames.forEach((f,i) => { f.hidden = i !== next; });
    setZoom(gallery,false);
    gallery.querySelector('.evidence-count').textContent = 'Кадр '+(next+1)+' из '+frames.length+': '+frames[next].querySelector('figcaption strong').textContent.replace(/\.$/,'');
  }
  dialog.addEventListener('click', event => {
    if (event.target === dialog) {
      const r=dialog.getBoundingClientRect();
      if (event.clientX<r.left || event.clientX>r.right || event.clientY<r.top || event.clientY>r.bottom) dialog.close();
      return;
    }
    const gallery=event.target.closest('[data-gallery]');
    if (!gallery) return;
    const slide=event.target.closest('[data-slide]'), zoom=event.target.closest('[data-zoom]');
    if (slide) showFrame(gallery,Number(visibleFrame(gallery).dataset.frame)+Number(slide.dataset.slide));
    else if (zoom) setZoom(gallery,!gallery.classList.contains('is-zoomed'));
  });
  dialog.addEventListener('keydown', event => {
    const gallery=event.target.closest('[data-gallery]');
    if (!gallery || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key!=='ArrowLeft' && event.key!=='ArrowRight') return;
    if (event.target.closest('.evidence-window') && gallery.classList.contains('is-zoomed')) return; // Pan via normal keyboard scrolling.
    const delta=event.key==='ArrowRight' ? 1 : -1;
    const directionButton=gallery.querySelector('[data-slide="'+delta+'"]');
    event.preventDefault();
    // A figure can become hidden underneath focus. Keep focus in this gallery.
    if(event.target.closest('figure')) directionButton.focus({preventScroll:true});
    showFrame(gallery, Number(visibleFrame(gallery).dataset.frame)+delta);
  });
})();
