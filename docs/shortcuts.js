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
  menu.innerHTML='<small>＋　'+esc(kind)+'　/　ARCHIVE</small><strong>'+esc(title)+'</strong>'
  for(const [label,run] of actions){
   const button=document.createElement('button')
   button.textContent=label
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
   menu.style.left=Math.max(8,Math.min(x,innerWidth-menu.offsetWidth-8))+'px'
   menu.style.top=Math.max(8,Math.min(y,innerHeight-menu.offsetHeight-8))+'px'
  }
 }
 container.oncontextmenu=e=>{
  const el=item(e)
  if(!el)return
  e.preventDefault();stop()
  showItem(el,e.clientX,e.clientY,e.pointerType==='touch')
 }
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
