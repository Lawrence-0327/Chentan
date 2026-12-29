/* Keeps the editor selection and all existing formatting commands intact. */
customElements.define('tool-strip',class extends HTMLElement{
 connectedCallback(){
  // Editors can be moved into the writing layout before queued setup runs.
  // Only the latest connection may create the controls or observers.
  const generation=(this.generation||0)+1;
  this.generation=generation;
  queueMicrotask(()=>{
   if(!this.isConnected||this.generation!==generation)return;
   this.observer?.disconnect();
   this.listeners?.abort();
   this.querySelectorAll(':scope > .stripEdge').forEach(b=>b.remove());
   const viewport=this.querySelector('.stripViewport'),content=this.querySelector('.stripContent');
   if(!viewport||!content)return;
   const arrow=(dir,label)=>{
    const b=document.createElement('button');b.type='button';b.className='stripEdge';
    b.setAttribute('aria-label',label);b.title=label;
    b.dataset.dir=dir<0?'left':'right';
    b.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+(dir<0?'M14 6l-6 6 6 6':'M10 6l6 6-6 6')+'"/></svg>';
    b.onmousedown=e=>e.preventDefault();
    b.onclick=()=>viewport.scrollBy({left:dir*Math.max(90,viewport.clientWidth*.75),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    return b;
   };
   const left=arrow(-1,'向左滚动工具栏'),right=arrow(1,'向右滚动工具栏');
   this.prepend(left);this.append(right);
   const update=()=>{
    const overflowing=content.scrollWidth>this.clientWidth+1;
    this.classList.toggle('overflowing',overflowing);
    left.hidden=right.hidden=!overflowing;
    left.disabled=!overflowing||viewport.scrollLeft<1;
    right.disabled=!overflowing||viewport.scrollWidth-viewport.clientWidth-viewport.scrollLeft<1;
   };
   const listeners=new AbortController();this.listeners=listeners;
   viewport.addEventListener('scroll',update,{passive:true,signal:listeners.signal});
   viewport.addEventListener('keydown',e=>{
    if(e.target!==viewport||!['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();viewport.scrollBy({left:e.key==='ArrowLeft'?-100:100});
   },{signal:listeners.signal});
   this.observer=new ResizeObserver(update);
   this.observer.observe(this);this.observer.observe(content);this.observer.observe(viewport);
   update();
  });
 }
 disconnectedCallback(){
  this.generation=(this.generation||0)+1;
  this.observer?.disconnect();this.listeners?.abort();
  this.querySelectorAll(':scope > .stripEdge').forEach(b=>b.remove());
 }
});
