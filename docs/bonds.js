const Bonds=(()=>{
 const reverse=(rel,target)=>({...rel,target,v1:rel.v2||'',v2:rel.v1||''})
 function incoming(r){
  return Catalog.all(r.worldId).filter(x=>x.kind==='character'&&x.id!==r.id).flatMap(owner=>(owner.relations||[]).flatMap((rel,index)=>
   rel.target===r.id&&rel.direction==='both'?[{owner,index,value:reverse(rel,owner.id)}]:[]))
 }
 const view=r=>[...(r.relations||[]),...incoming(r).map(x=>x.value)]
 function begin(r){
  const inbound=incoming(r)
  for(const [i,x] of inbound.entries())r.relations.push({...x.value,mirror:i})
  return async connections=>{
   const own=[],others=new Map()
   const seen=new Set()
   const mirrors=new Map()
   for(const row of r.relations){
    const {mirror,...value}=row
    if(!value.direction&&value.direction!==undefined)throw Error('请为新增或修改的关系选择单向或双向。')
    if(value.direction==='both'){
     const key=JSON.stringify([value.target,(value.name||'').trim()])
     if(seen.has(key))throw Error('已有同名双向关系，请直接编辑原关系。')
     seen.add(key)
    }
    if(mirror!=null)mirrors.set(mirror,value)
    if(mirror==null||value.direction!=='both'||value.target!==inbound[mirror].owner.id)own.push(value)
   }
   for(const [i,x] of inbound.entries()){
    const value=mirrors.get(i)
    if(JSON.stringify(x.value)===JSON.stringify(value))continue
    if(!others.has(x.owner.id))others.set(x.owner.id,{...x.owner,relations:x.owner.relations.slice(),updatedAt:new Date().toISOString()})
    others.get(x.owner.id).relations[x.index]=value?.direction==='both'&&value.target===x.owner.id?reverse(value,r.id):null
   }
   const updates=Array.from(others.values()).map(x=>({...x,relations:x.relations.filter(Boolean)}))
   await connections.save({...r,relations:own},updates)
  }
 }
 function graph(w,root,rows,state={}){
  const svg=root.querySelector('#network'),g=svg.firstElementChild,pick=root.querySelector('select'),slider=root.querySelector('[type=range]')
  if(!rows.length){svg.parentElement.innerHTML='<div class="vacant"><p>暂无人物关系</p><button onclick="Desk.create(\'character\')">新建角色</button></div>';return}
  const key='constellation.'+(w||'all')
  let config={}
  try{config=JSON.parse(localStorage.getItem(key))||{}}catch{}
  const coords=config.coords||{},cache=new Map()
  slider.value=config.spacing||100
  const ids=new Set(rows.map(r=>r.id))
  const edges=rows.flatMap(a=>(a.relations||[]).filter(b=>ids.has(b.target)).map(b=>({a:a.id,b:b.target,both:b.direction==='both',name:b.name||'关联'})))
  const pairs=new Map()
  for(const e of edges){
   const k=[e.a,e.b].sort().join('/')
   if(!pairs.has(k))pairs.set(k,[])
   pairs.get(k).push(e)
  }
  let pos,shown,visible,nodes,lines,drag,hold,transition,lastTap,hover='',selected=state.selected||''
  let dx=0,dy=0,zoom=1,panorama=state.panorama,temporary=state.temporary||{},current=ids.has(state.id)?state.id:''
  pick.value=current
  const camera=()=>({dx,dy,zoom})
  const save=()=>localStorage.setItem(key,JSON.stringify({coords,spacing:slider.value}))
  const move=()=>g.setAttribute('transform',`translate(${550+dx} ${280+dy}) scale(${zoom}) translate(-550 -280)`)
  function fit(view){
   dx=dy=0;zoom=Math.min(1,...Object.values(pos).flatMap(p=>[520/(Math.abs(p.x-550)+76),265/(Math.abs(p.y-280)+74)]))
   if(view)({dx,dy,zoom}=view)
   move()
  }
  // Keep stored positions independent of the few pixels of visual drift.
  const gap=142
  function clearAt(x,y,id){
   return Object.entries(pos).every(([k,p])=>k===id||(x-p.x)**2+(y-p.y)**2>=gap*gap)
  }
  function layout(){
   visible=edges.filter(e=>!current||e.a===current||e.b===current)
   const group=new Set(visible.flatMap(e=>[e.a,e.b]))
   shown=current?[rows.find(r=>r.id===current),...rows.filter(r=>r.id!==current&&group.has(r.id))]:rows
   pos={}
   const anchors=current?temporary:coords,d=slider.value/100
   const order=shown.map((r,i)=>({id:r.id,i,priority:r.id===current?0:anchors[r.id]?1:2})).sort((a,b)=>a.priority-b.priority)
   for(const {id,i} of order){
    if(id===current){pos[id]={x:550,y:280};continue}
    const j=current?i-1:i,ring=Math.floor(j/8),total=Math.min(8,shown.length-(current?1:0)-ring*8)
    const angle=(j%8)*2*Math.PI/total+.32+ring*.4
    const point=anchors[id]||{x:shown.length===1?0:(360+ring*184)*Math.cos(angle),y:shown.length===1?0:(185+ring*153)*Math.sin(angle)}
    const a=550+d*point.x,b=280+d*point.y
    let x=a,y=b
    for(let n=1;!clearAt(x,y,id);n++){
     x=a+32*Math.sqrt(n)*Math.cos(n*2.4);y=b+32*Math.sqrt(n)*Math.sin(n*2.4)
    }
    pos[id]={x,y}
   }
  }
  const skyLayer=document.createElementNS(svg.namespaceURI,'g')
  svg.prepend(skyLayer)
  skyLayer.setAttribute('class','starField')
  skyLayer.innerHTML='<g class="dust">'+Array.from({length:125},(_,i)=>`<circle cx="${(i*7919)%1100}" cy="${Math.abs(Math.sin(i*13.3))*550}" r="${i%7===0?1.45:.7}" opacity="${.2+i%5*.15}"/>`).join('')+'</g>'+
   '<g class="track"><ellipse rx="462" ry="184" transform="rotate(-16)"/><ellipse rx="397" ry="242" stroke-dasharray="2 6"/><circle r="232" stroke-dasharray="1 5"/>'+
   Array.from({length:120},(_,i)=>`<path transform="rotate(${i*3})" d="M0 -250v${i%10?4:14}"/>`).join('')+'</g><path d="M30 280H1070M550 12V548" stroke="#fff" opacity=".12" stroke-dasharray="2 6"/>'
  function build(){
   g.innerHTML='<defs><marker id="arrow140" viewBox="0 0 10 10" markerWidth="10" markerHeight="10" refX="10" refY="5" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0 10 5 0 10Z" fill="white" stroke="none"/></marker></defs>'+
    visible.map(e=>`<g class="orbitEdge"><path stroke="#ccc" fill="none" ${e.both?'':'marker-end="url(#arrow140)"'}/><text y="4">${esc(e.name)}</text><circle r="2"/>${e.both?'<circle r="2"/>':''}</g>`).join('')+
    shown.map((r,i)=>{
     const p=Studio.main(r)
     if(p&&!cache.has(r.id)){cache.set(r.id,URL.createObjectURL(p.blob));urls.push(cache.get(r.id))}
     return `<g data-person="${r.id}" tabindex="0" role="button" aria-label="${esc(r.name)}"><circle r="${r.id===current?48:40}" fill="#090909" stroke="#aaa"/><clipPath id="crop${i}"><circle r="33"/></clipPath>${p?`<image href="${cache.get(r.id)}" clip-path="url(#crop${i})" x="-34" y="-34" width="68" height="68" preserveAspectRatio="xMidYMin slice"/>`:`<circle r="31" stroke-dasharray="1 4"/><text y="6">${esc(r.name.slice(0,1))}</text>`}<g class="halo" style="--halo-delay:-${i*3}s;--halo-duration:${12+i%5}s"><circle r="${r.id===current?55:47}" stroke-dasharray="58 10 2 6 16 7 2 9"/><circle r="${r.id===current?55:47}" stroke-dasharray="39 400" stroke-width="1.7" stroke="#fff"/><circle cx="${r.id===current?55:47}" r="3.6" fill="#fff" stroke="none"/></g><path class="reticle" d="M-57 0h13M44 0h13M0 -57v13"/><text y="65">${esc(r.name)}</text></g>`
    }).join('')
   nodes=[...g.querySelectorAll('[data-person]')]
   lines=[...g.querySelectorAll('.orbitEdge')].map((el,i)=>{
    const e=visible[i],set=pairs.get([e.a,e.b].sort().join('/'))
    return {el,e,offset:(set.indexOf(e)-(set.length-1)/2)*25*(e.a<e.b?1:-1)}
   })
   root.querySelector('#edgeList').innerHTML=visible.map(e=>`<button class="item" data-open-person="${e.a}">${esc(Catalog.get(e.a).name)} ${e.both?'—':'→'} ${esc(Catalog.get(e.b).name)}　<small>${esc(e.name)}</small></button>`).join('')||'<p>暂无直接关系</p>'
   root.querySelector('#panorama').setAttribute('aria-pressed',!current)
   highlight()
  }
  function highlight(){
   const id=hover||selected
   for(const {el,e} of lines)el.style.opacity=!id?'.74':id===e.a||id===e.b?'1':'.15'
   nodes.forEach(n=>n.classList.toggle('marked',n.dataset.person===id||n.dataset.person===current))
  }
  const mix=(a,b,t)=>a+(b-a)*t
  // Animation time is local to this chart. Freeze the last painted frame,
  // rather than replacing it with the layout anchors or wall-clock time.
  let graphPaused=false,last=0,animationTime=0,realFrame=null
  function paint(now=animationTime){
   const t=transition?Math.max(0,Math.min(1,(now-transition.start)/500)):1
   const f=t*t*(3-2*t),points={}
   if(t===1)transition=null
   nodes.forEach((node,i)=>{
    const id=shown[i].id,p=pos[id],old=transition?.[id],float=id!==current
    const offsetTime=drag?.id===id?drag.time:now
    const x=(old?mix(old.x,p.x,f):p.x)+(float?6*Math.sin(offsetTime/(1180+i%8*47)+i):0)
    const y=(old?mix(old.y,p.y,f):p.y)+(float?8*Math.cos(offsetTime/(980+i%7*53)+3*i):0)
    points[id]={x,y}
    node.setAttribute('transform',`translate(${x} ${y})`)
    node.style.opacity=old?'1':String(f)
   })
   lines.forEach(({el,e,offset},i)=>{
    const a=points[e.a],b=points[e.b],len=Math.hypot(b.x-a.x,b.y-a.y)||1
    const ux=(b.x-a.x)/len,uy=(b.y-a.y)/len,sx=-uy*offset,sy=ux*offset
    const start=current===e.a?51:43,end=current===e.b?51:43
    const x=a.x+ux*start+sx,y=a.y+uy*start+sy,u=b.x-ux*end+sx,v=b.y-uy*end+sy
    const angle=Math.atan2(uy,ux)*180/Math.PI+(ux<0?180:0)
    const [path,label,dot,reverse]=el.children
    path.setAttribute('d',`M${x} ${y}L${u} ${v}`)
    label.setAttribute('transform',`translate(${(x+u)/2} ${(y+v)/2}) rotate(${angle})`)
    el.style.visibility=len<110?'hidden':''
    {
     const k=(now/7600+i*.37)%1
     dot.setAttribute('transform',`translate(${mix(x,u,k)} ${mix(y,v,k)})`)
     reverse?.setAttribute('transform',`translate(${mix(u,x,k)} ${mix(v,y,k)})`)
    }
   })
  }
  const motionSwitch=root.querySelector('#starMotion')
  const caption=()=>{const label=graphPaused?'开启动效':'暂停动效';motionSwitch.innerHTML=UIIcons.svg(graphPaused?'play':'pause');motionSwitch.title=label;motionSwitch.setAttribute('aria-label',label);motionSwitch.setAttribute('aria-pressed',String(!graphPaused))}
  caption()
  let frame,skyTransitions=[]
  motionSwitch.onclick=()=>{
   cancelAnimationFrame(frame)
   if(!graphPaused){
    // Preserve the interpolated parallax offset as well as CSS rotations.
    skyTransitions=[...skyLayer.getAnimations(),...[...svg.querySelectorAll(':scope > g[aria-hidden=true]')].flatMap(n=>n.getAnimations())].filter(a=>a.playState==='running')
    for(const animation of skyTransitions)animation.pause()
    graphPaused=true;svg.classList.add("graphPaused")
   }else{
    graphPaused=false;svg.classList.remove("graphPaused")
    for(const animation of skyTransitions)if(animation.playState==='paused')animation.play()
    skyTransitions=[]
    realFrame=null
    frame=requestAnimationFrame(tick)
   }
   caption()
  }
  function tick(now){
   if(!svg.isConnected||!panel.open||graphPaused)return
   if(realFrame===null){realFrame=now;last=now}
   else if(now-last>(transition?12:24)){
    animationTime+=Math.min(now-realFrame,100)
    paint(animationTime);realFrame=now;last=now
   }
   frame=requestAnimationFrame(tick)
  }
  function change(id){
   if(id===current)return
   const old=camera(),before=pos
   if(!current)panorama=old
   if(!graphPaused){
    const ghost=g.cloneNode(true)
    ghost.querySelectorAll('[data-person]').forEach(n=>{
     const key=n.dataset.person
     if(!id||key===id||edges.some(e=>e.a===id&&e.b===key||e.b===id&&e.a===key))n.remove()
     else{n.removeAttribute('data-person');n.removeAttribute('tabindex')}
    })
    ghost.querySelectorAll('[id],.orbitEdge').forEach(n=>{n.removeAttribute('id');n.classList.remove('orbitEdge')})
    ghost.setAttribute('aria-hidden','true')
    ghost.style.pointerEvents='none';ghost.inert=true
    svg.insertBefore(ghost,g)
    ghost.animate([{opacity:.65},{opacity:0}],{duration:310,fill:'forwards'}).onfinish=()=>ghost.remove()
   }
   current=pick.value=id;temporary={};selected=hover=''
   layout();fit(current?null:panorama)
   transition=graphPaused?null:{start:animationTime}
   for(const [key,p] of Object.entries(before)){
    if(transition)transition[key]={x:550+((p.x-550)*old.zoom+old.dx-dx)/zoom,y:280+((p.y-280)*old.zoom+old.dy-dy)/zoom}
   }
   build();paint()
  }
  function open(id){
   const snapshot={id:current,selected,panorama,temporary,view:camera()}
   Desk.follow(id,()=>Charts.relations(w,snapshot),'人物关系')
  }
  root.querySelector('#edgeList').onclick=e=>{
   const id=e.target.closest('[data-open-person]')?.dataset.openPerson
   if(id)open(id)
  }
  function menu(id,x,y,touch=false){
   if(!id||!svg.isConnected)return
   clearTimeout(hold);drag=lastTap=null;selected=id;hover='';highlight()
   const box=document.createElement('dialog')
   box.className='orbitMenu'+(touch||innerWidth<600?' sheet':'')
   box.setAttribute('aria-label',Catalog.get(id).name+' · 人物关系快捷操作')
   box.innerHTML=`<div class="contextHead"><small>人物关系</small><strong>${esc(Catalog.get(id).name)}</strong></div><button class="contextAction" data-menu="view">${ContextMenuUI.label('查看人物档案')}</button><button class="contextAction" data-menu="focus">${ContextMenuUI.label(current===id?'返回全景':'设为焦点')}</button><button class="contextAction" data-menu="cancel">${ContextMenuUI.label('取消')}</button>`
   panel.append(box);box.onclose=()=>box.remove()
   // The release of a long press may synthesize a click on the new dialog.
   let pressed=!touch
   box.onpointerdown=()=>{pressed=true}
   box.onclick=e=>{
    if(!pressed&&e.detail)return
    const action=e.target.closest('[data-menu]')?.dataset.menu
    if(!action){
     const r=box.getBoundingClientRect()
     if(e.target===box&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))box.close()
     return
    }
    box.close()
    if(action==='view')open(id)
    if(action==='focus')change(current===id?'':id)
   }
   box.showModal()
   if(!box.classList.contains('sheet'))ContextMenuUI.place(box,x,y)
  }
  pick.onchange=()=>change(pick.value)
  root.querySelector('#panorama').onclick=()=>change('')
  slider.oninput=()=>{transition=null;layout();paint();save()}
  root.querySelector('#bond').onclick=()=>{const r=Catalog.get(selected||current)||rows[0];const snapshot={id:current,selected,panorama,temporary,view:camera()};Editor.open(r,r.worldId,false,null,()=>Charts.relations(w,snapshot));panel.querySelectorAll('#tabs button')[4].click()}
  const scale=n=>{zoom=Math.max(.03,Math.min(6,zoom*Math.pow(1.22,n)));move()}
  root.querySelectorAll('[data-z]').forEach(b=>b.onclick=()=>+b.dataset.z?scale(+b.dataset.z):fit())
  svg.onwheel=e=>{e.preventDefault();scale(-Math.sign(e.deltaY))}
  const target=e=>e.target.closest('[data-person]')?.dataset.person
  svg.oncontextmenu=e=>{e.preventDefault();if(!panel.querySelector('.orbitMenu'))menu(target(e),e.clientX,e.clientY,e.pointerType==='touch')}
  svg.onkeydown=e=>{
   const id=target(e)
   if(!id)return
   if(e.key==='Enter')change(current===id?'':id)
   if(e.key==='ContextMenu'||e.key===' '||(e.shiftKey&&e.key==='F10')){e.preventDefault();const b=e.target.getBoundingClientRect();menu(id,b.left,b.bottom)}
  }
  svg.onpointerdown=e=>{
   if(e.button||!e.isPrimary)return
   const id=target(e)
   drag={id,x:e.clientX,y:e.clientY,p:{...pos[id]},dx,dy,time:animationTime}
   svg.setPointerCapture(e.pointerId)
   if(id&&e.pointerType!=='mouse')hold=setTimeout(()=>menu(id,e.clientX,e.clientY,true),520)
  }
  svg.onpointerleave=()=>{hover='';highlight();if(!graphPaused)skyLayer.style.translate=''}
  svg.onpointermove=e=>{
   if(!e.isPrimary)return
   if(!drag){
    const id=target(e)||''
    if(hover!==id){hover=id;highlight()}
    if(!graphPaused){
     const rect=svg.getBoundingClientRect()
     skyLayer.style.translate=((e.clientX-rect.left)/rect.width-.5)*12+'px '+((e.clientY-rect.top)/rect.height-.5)*8+'px'
    }
    return
   }
   if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5)return
   clearTimeout(hold);lastTap=null;drag.moved=true;transition=null
   const k=1/svg.getScreenCTM().a,x=(e.clientX-drag.x)*k,y=(e.clientY-drag.y)*k
   if(!drag.id){dx=drag.dx+x;dy=drag.dy+y;move();return}
   if(drag.id===current)return
   const id=drag.id
   let a=drag.p.x+x/zoom,b=drag.p.y+y/zoom
   for(const [other,p] of Object.entries(pos)){
    if(other===id)continue
    const dist=Math.hypot(a-p.x,b-p.y)
    if(dist>=gap)continue
    const theta=dist?Math.atan2(b-p.y,a-p.x):Math.atan2(pos[id].y-p.y,pos[id].x-p.x)
    a=p.x+(gap+.01)*Math.cos(theta);b=p.y+(gap+.01)*Math.sin(theta)
   }
   if(clearAt(a,b,id))pos[id]={x:a,y:b}
   paint()
  }
  svg.onpointerup=e=>{
   if(!drag||!e.isPrimary)return
   clearTimeout(hold)
   const {id,moved}=drag;drag=null
   if(!moved){
    selected=id||'';highlight()
    if(id&&lastTap?.id===id&&performance.now()-lastTap.time<360){
     lastTap=null;change(current===id?'':id)
    }else lastTap={id,time:performance.now()}
    return
   }
   if(!id||current===id)return
   const p=pos[id],d=slider.value/100
   ;(current?temporary:coords)[id]={x:(p.x-550)/d,y:(p.y-280)/d}
   if(!current)save()
  }
  svg.onpointercancel=()=>{clearTimeout(hold);drag=null;layout();paint()}
  layout();fit(state.view);build();paint();if(!graphPaused)frame=requestAnimationFrame(tick)
 }
 return {view,begin,graph}
})()
