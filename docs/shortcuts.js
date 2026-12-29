// Uniform compact context menu visuals shared by archive, constellation and atlas.
const ContextMenuUI=(()=>{
 const shapes={
  view:'<path d="M2 12s3.6-6.8 10-6.8S22 12 22 12s-3.6 6.8-10 6.8S2 12 2 12Z"/><circle cx="12" cy="12" r="2.8"/>',
  edit:'<path d="m4 15 12-12 5 5L9 20l-6 1 1-6Zm9-9 5 5"/>',
  star:'<path d="m12 3 2.8 5.8 6.4.9-4.6 4.5 1.1 6.3-5.7-3-5.7 3 1.1-6.3-4.6-4.5 6.4-.9L12 3Z"/>',
  unstar:'<path d="m12 3 2.8 5.8 6.4.9-4.6 4.5 1.1 6.3-5.7-3-5.7 3 1.1-6.3-4.6-4.5 6.4-.9L12 3Z" fill="currentColor"/>',
  copy:'<rect x="8" y="8" width="12" height="12" rx="1"/><path d="M16 8V4H4v12h4"/>',
  trash:'<path d="M3 6h18m-16 0 1 15h12l1-15M9 6V3h6v3M10 10v7m4-7v7"/>',
  map:'<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Zm6-3v15m6-12v15"/>',
  focus:'<circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/>',
  expand:'<path d="M9 3H3v6m12-6h6v6m-6 12h6v-6M3 15v6h6"/>',
  add:'<path d="M12 4v16M4 12h16"/>',
  picture:'<rect x="3" y="4" width="18" height="16" rx="1"/><circle cx="16" cy="8" r="1.5"/><path d="m3 17 6-6 5 5 3-3 4 4"/>',
  pin:'<path d="M12 22c-4-5.3-7-9.3-7-13a7 7 0 0 1 14 0c0 3.7-3 7.7-7 13Z"/><circle cx="12" cy="9" r="2.5"/>',
  link:'<path d="M9 15 15 9m-6 2-3 3a3.5 3.5 0 0 0 5 5l3-3m-1-8 3-3a3.5 3.5 0 0 1 5 5l-3 3"/>',
  close:'<path d="m5 5 14 14M19 5 5 19"/>'
 }
 const svg=kind=>'<svg class="contextGlyph" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+(shapes[kind]||shapes.view)+'</svg>'
 const icon=label=>/删除/.test(label)?'trash':/取消收藏/.test(label)?'unstar':/收藏/.test(label)?'star':/复制/.test(label)?'copy':/底图/.test(label)?'picture':/颜色|所属地点/.test(label)?'pin':/关联/.test(label)?'link':/添加|新建/.test(label)?'add':/查看/.test(label)?'view':/编辑|重命名/.test(label)?'edit':/进入/.test(label)?'map':/设为/.test(label)?'focus':/全景/.test(label)?'expand':'close'
 const label=(name,key)=>svg(key||icon(name))+'<span>'+esc(name)+'</span>'
 const place=(box,x,y)=>{
  const v=window.visualViewport,left=v?.offsetLeft||0,top=v?.offsetTop||0,width=v?.width||innerWidth,height=v?.height||innerHeight
  box.style.left=Math.max(left+6,Math.min(x,left+width-box.offsetWidth-6))+'px'
  box.style.top=Math.max(top+6,Math.min(y,top+height-box.offsetHeight-6))+'px'
 }
 return {svg,label,place}
})()
// Attach to a list, so filtering and sorting can replace its children.
function archiveShortcuts(container,redraw){
 const selector='[data-open],[data-record],[data-atlas],.registerRow[data-id],#shelf article'
 container.classList.add('archiveShortcuts')
 let timer,origin,active
 function stop(){clearTimeout(timer);origin=null}
 function item(e){return e.target.closest(selector)}
 function showItem(el,x,y,touch){
  if(!el?.isConnected||active?.open)return
  const d=el.dataset
  let title,kind,actions
  if(d.atlas){
   const key=d.atlas==='root'?null:d.atlas
   const map=MapFiles.pages(Archive.byId(d.owner)).find(t=>t.id===key)
   if(!map)return
   title=map.name;kind='地图档案'
   actions=[
    ['进入地图',()=>Atlas.open(d.owner,null,key)],
    ['编辑地图档案',()=>MapFiles.edit(d.owner,key,target=>target===undefined?redraw():Atlas.open(d.owner,null,target))],
    ['更换底图',()=>Atlas.open(d.owner,null,key,'更换底图')],
    ['删除地图',()=>MapFiles.remove(d.owner,key,()=>redraw())]
   ]
  }else{
   const r=Archive.byId(d.record||d.open||d.id||el.querySelector('[data-open]')?.dataset.open)
   if(!r)return
   const character=r.kind==='character'
   title=r.name;kind=Model.kinds[r.kind]
   actions=[
    ['查看档案',()=>character?Characters.read(r):Wiki.read(r,redraw)],
    ['编辑档案',()=>character?Editor.open(r,r.worldId):Compose.edit(r,r.worldId,'',r.kind,redraw)],
    [r.favorite?'取消收藏':'加入收藏',async()=>{await Archive.save({...r,favorite:!r.favorite});refresh();redraw()}]
   ]
   if(character)actions.push(['复制角色',()=>Characters.copyRecord(r)])
   actions.push(['删除档案',()=>character?Characters.removeRecord(r,redraw):Wiki.removeRecord(r,redraw)])
  }
  const menu=document.createElement('dialog')
  active=menu
  menu.className='recordMenu'+(touch||innerWidth<600?' sheet':'')
  menu.setAttribute('aria-label',title+' · 快捷操作')
  menu.innerHTML='<div class="contextHead"><small>'+esc(kind)+'</small><strong title="'+esc(title)+'">'+esc(title)+'</strong></div>'
  for(const [label,run] of actions){
   const button=document.createElement('button')
   button.type='button';button.className='contextAction'+(label.startsWith('删除')?' contextDanger':'')
   button.innerHTML=ContextMenuUI.label(label);button.title=label
   button.onclick=async()=>{menu.close();try{await run()}catch(err){failure(err)}}
   menu.append(button)
  }
  menu.onclose=()=>{menu.remove();active=null}
  menu.onkeydown=e=>e.stopPropagation()
  menu.onpointerdown=e=>{if(e.target===menu&&!menu.matches(':hover'))menu.close()}
  menu.onclick=e=>{
   if(e.target!==menu)return
   const rect=menu.getBoundingClientRect()
   if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)menu.close()
  }
  document.body.append(menu);menu.showModal()
  if(!menu.classList.contains('sheet')){
   ContextMenuUI.place(menu,x,y)
  }
 }
 container.oncontextmenu=e=>{
  const el=item(e)
  if(!el)return
  e.preventDefault();stop()
  showItem(el,e.clientX,e.clientY,e.pointerType==='touch')
 }
 container.addEventListener('keydown',e=>{
  if(e.key!=='ContextMenu'&&!(e.shiftKey&&e.key==='F10'))return
  const el=item(e)
  if(!el)return
  e.preventDefault();e.stopPropagation();stop()
  const r=el.getBoundingClientRect();showItem(el,r.left,r.bottom,false)
 })
 container.onpointerdown=e=>{
  stop()
  const el=item(e)
  if(!el||!e.isPrimary||e.pointerType!=='touch')return
  origin=[e.clientX,e.clientY]
  timer=setTimeout(()=>{
   el.addEventListener('touchend',ev=>ev.preventDefault(),{once:true,passive:false})
   showItem(el,e.clientX,e.clientY,true)
  },520)
 }
 container.onpointermove=e=>{if(origin&&Math.hypot(e.clientX-origin[0],e.clientY-origin[1])>8)stop()}
 container.onpointerup=container.onpointercancel=container.onpointerleave=stop
}
