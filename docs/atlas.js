const Atlas=(()=>{
const kinds={event:'历史事件',location:'地点',character:'人物',organization:'势力'}
// Names use screen-space bounds, so zooming/panning never changes saved map points.
// Keep all marker symbols; cull only competing name labels. Selected labels win.
function atlasNameLayout(items,bounds,zoom,showNames){
 const gap=zoom<1.3?8:zoom<2.5?5:2,cell=64,bins=new Map(),result=new Map()
 const inside=(a,b)=>a.right>b.left&&a.left<b.right&&a.bottom>b.top&&a.top<b.bottom
 const keys=r=>{
  const cells=[]
  for(let x=Math.floor((r.left-gap)/cell);x<=Math.floor((r.right+gap)/cell);x++)
   for(let y=Math.floor((r.top-gap)/cell);y<=Math.floor((r.bottom+gap)/cell);y++)cells.push(x+','+y)
  return cells
 }
 const occupy=(rect,id)=>{for(const key of keys(rect)){if(!bins.has(key))bins.set(key,[]);bins.get(key).push({rect,id})}}
 const clash=(rect,id)=>keys(rect).some(key=>(bins.get(key)||[]).some(o=>o.id!==id&&rect.left<o.rect.right+gap&&rect.right>o.rect.left-gap&&rect.top<o.rect.bottom+gap&&rect.bottom>o.rect.top-gap))
 const visible=items.filter(i=>inside(i.marker,bounds))
 for(const i of visible)occupy(i.marker,i.id)
 const order=visible.slice().sort((a,b)=>Number(b.selected)-Number(a.selected)||Number(b.kind==='location')-Number(a.kind==='location')||a.marker.top-b.marker.top||a.marker.left-b.marker.left)
 const clamp=(x,lo,hi)=>Math.max(lo,Math.min(Math.max(lo,hi),x))
 for(const item of order){
  if(!showNames&&!item.selected)continue
  const {marker:m,width:w,height:h}=item
  if(!w||!h||(!item.selected&&(w>bounds.right-bounds.left-4||h>bounds.bottom-bounds.top-4)))continue
  const width=Math.min(w,Math.max(1,bounds.right-bounds.left-4))
  const x=clamp(m.left+(m.right-m.left)*(item.kind==='organization'?.11:.5)-width/2,bounds.left+2,bounds.right-width-2)
  const candidate=y=>({left:x,top:y,right:x+width,bottom:y+h})
  const choices=[candidate(m.bottom+4),candidate(m.top-h-4)].filter(r=>r.top>=bounds.top+2&&r.bottom<=bounds.bottom-2)
  let rect=choices.find(r=>!clash(r,item.id))
  if(!rect&&item.selected)rect=choices[0]||candidate(clamp(m.bottom+4,bounds.top+2,bounds.bottom-h-2))
  if(!rect)continue
  result.set(item.id,rect);occupy(rect,item.id)
 }
 return result
}
function imageSource(input,worldId){
 let picked=null
 if(worldId){
  const button=document.createElement('button')
  button.type='button';button.className='fromAssets';button.textContent='从素材档案选择'
  const name=document.createElement('small')
  input.after(button,name)
  const required=input.required
  input.onchange=()=>{if(input.files.length){picked=null;input.required=required;name.textContent=''}}
  button.onclick=()=>MediaPool.pick(a=>{
   input.value='';input.required=false;picked=a;name.textContent='已选素材 · '+a.name
  })
 }
 return ()=>({mapImage:picked?.cover||input.files[0],mapAssetId:picked?.worldId===worldId?picked.id:null})
}
function startMap(w,current){
 const box=document.createElement('dialog')
 box.className='decision newAtlas'
 const pages=w?.maps||[]
 box.innerHTML=`<form><small>WORLD　/　ATLAS</small><h3>新建地图</h3>
 ${w?`<label>所属世界<select id="atlasOwner">${worlds.map(t=>`<option value="${t.id}" ${w.id===t.id?'selected':''}>${esc(t.name)}</option>`).join('')}</select></label>`:'<label>新世界名称<input id="freshWorld" required maxlength="100" placeholder="创建地图时一并建立世界"></label>'}
 <label>地图名称<input id="firstName" maxlength="64" required value="${esc(current?.name||MapFiles.name(w||{}))}"></label>
 ${w?MapFiles.selectPlace(w,current||{id:null},'firstOwner'):''}
 <input type="file" required id="atlasImage"  accept="image/png,image/jpeg,image/webp,image/gif">
 <p id="atlasInfo">支持 PNG、JPG、GIF 和 WebP</p>
 <div class="bar"><button type="button" id="cancelAtlas">取消</button><button class="solid" id="makeAtlas">创建地图</button></div></form>
 ${pages.length?'<hr><small>已有地图</small>'+pages.map(m=>`<button class="item" data-existing="${m.id}">${m.unassigned?'未归属 · ':''}${esc(m.name)}　${m.mapImage?'进入':'补充底图'}</button>`).join(''):''}
 ${current?'<button id="unbound">删除此空地图</button><button id="upAtlas">返回上级</button>':''}`
 document.body.append(box)
 const q=s=>box.querySelector(s)
 box.onclose=()=>box.remove()
 const go=(id,key=null)=>{box.close();open(id,null,key)}
 q('#cancelAtlas').onclick=()=>box.close()
 if(w)q('#atlasOwner').onchange=e=>go(e.target.value)
 box.querySelectorAll('[data-existing]').forEach(b=>b.onclick=()=>go(w.id,b.dataset.existing))
 if(current){
  q('#upAtlas').onclick=()=>go(w.id,current.parent)
  q('#unbound').onclick=()=>MapFiles.remove(w.id,current.id,()=>go(w.id))
 }
 const source=imageSource(q('#atlasImage'),w?.id)
 q('form').onsubmit=async e=>{
  e.preventDefault()
  const {mapImage:image,mapAssetId}=source(),name=q('#freshWorld')?.value.trim()
  if(!w&&!name)return q('#freshWorld').focus()
  q('#makeAtlas').disabled=true
  try{
   if(!image||!/^image\/(png|jpeg|webp|gif)$/.test(image.type))throw Error('请选择 PNG、JPG、GIF 或 WebP 图片')
   await checkImage(image)
   if(!box.open)return
   const owner=w||Model.assign(Model.create('world',name),Model.code(worlds))
   const title=q('#firstName').value.trim()
   if(!title)throw Error('请填写地图名称')
   const place=q('#firstOwner')?.value||null
   const next=current?{...owner,maps:pages.map(m=>m===current?{...MapFiles.assign(m,place),name:title,mapImage:image,mapAssetId}:m)}:{...owner,mapName:title,mapImage:image,mapAssetId,mapInfo:{refs:[],...owner.mapInfo,placeId:place}}
   await Archive.save(MapFiles.layout(next))
   refresh(owner.id);go(owner.id,current?.id||null)
  }catch(err){q('#atlasInfo').textContent=err.message;q('#makeAtlas').disabled=false}
 }
 box.showModal()
}
function open(id,focus,mapKey,action,view,previous){
 let w=worlds.find(v=>v.id===id)||worlds[selected]||worlds[0]
 if(!w)return startMap()
 id=w.id
 // Legacy position-only records are materialized in memory, only persisted if the user saves a map change.
 if(w.mapImage&&!w.atlas){
  const atlas=Catalog.all(id).filter(r=>r.kind==='location'&&Number.isFinite(r.position?.x)&&Number.isFinite(r.position?.y)&&!MapFiles.primaryPin(w,r.id)).map(r=>({id:crypto.randomUUID(),target:r.id,points:[[r.position.x,r.position.y]]}))
  w={...w,atlas}
 }
 w=MapFiles.layout(w)
 if(focus&&mapKey===undefined){
  const primary=MapFiles.primaryPin(w,focus)
  mapKey=primary?primary.sheet.id:MapFiles.pages(w).find(m=>m.atlas?.some(a=>a.target===focus&&a.points.length===1))?.id
 }
 mapKey??=null
 const current=w.maps?.find(m=>m.id===mapKey),sheet=current||w
 if(!sheet.mapImage&&!current&&action!=='create'){
  const first=w.maps.find(m=>m.mapImage&&!m.location&&!m.unassigned)||w.maps.find(m=>m.mapImage)
  if(first)return open(id,focus,first.id,null,view,previous)
 }
 if(!sheet.mapImage)return startMap(w,current)
 mapKey=current?.id||null
 const records=Catalog.all(id)




























 let pending=null,lastTap=null
 const list=records.filter(r=>Object.hasOwn(kinds,r.kind)),get=k=>pending&&pending.id===k?pending:list.find(r=>r.id===k)
 const host=document.createElement('dialog')
 host.style.cssText='padding:0;border:0;margin:0;width:100%;height:100%;max-width:none;max-height:none;animation:none'
 const mount=document.createElement('div');host.append(mount);const root=mount.attachShadow({mode:'open'}),q=s=>root.querySelector(s),all=s=>[...root.querySelectorAll(s)]
 document.body.append(host)
 root.innerHTML=`<link rel="stylesheet" href="atlas.css?v=150titleAudit"><main>
 <header><button id="home" title="返回首页"><svg width="46" height="36" viewBox="0 0 46 36" fill="none" stroke="currentColor"><circle cx="22" cy="18" r="12"/><ellipse cx="22" cy="18" rx="23" ry="4" transform="rotate(-28 22 18)"/><circle cx="39" cy="8" r="3" fill="currentColor"/></svg><span class="atlasTitleFixed">沉檀录</span></button>
 <select id="world" aria-label="选择世界">${worlds.map(v=>`<option value="${v.id}">${esc(v.name)}</option>`).join('')}</select>
 <strong><span class="atlasTitleFixed">世界舆图</span>　<i>/　ATLAS</i></strong><div class="tools"><button id="mapBack">← 返回</button><button id="exit" aria-label="关闭舆图">×</button></div></header>
 <nav><button id="library">☰ 地图目录</button><div id="crumbs"></div><div id="mapOptions"><input hidden id="grayMap" type="checkbox"><button id="mark">＋ 添加标记</button><button id="layers">显示设置</button><button id="currentFile">地图档案</button><button id="manageMap">更多</button><button id="help">ⓘ 说明</button></div></nav><section><div id="tree" hidden></div><div id="board"><div id="frame"><div id="plane"><img draggable="false" id="terrain"><div id="ink"></div></div><div id="grid"></div></div>
 <div id="north">N<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="32" fill="none" stroke="black"/><path d="M50 0L55 45L100 50L55 55L50 100L45 55L0 50L45 45Z" fill="white" stroke="black"/><path d="M50 0V100L45 55L50 50H0L45 45L50 50H100L55 55L50 50Z"/></svg></div>
 <div id="zoom"><button id="plus">＋</button><button id="minus">−</button><button id="reset" title="复位">⌖</button></div>

 <div id="coords"></div><div id="drawing" hidden></div></div><button id="upload" hidden>更换底图</button><div class="dock" hidden><aside></aside></div></section>
 <dialog id="box"></dialog><input id="file" hidden type="file" accept="image/png,image/jpeg,image/webp,image/gif"></main>`
 const frame=q('#frame'),plane=q('#plane'),box=q('#box'),mode=q('#mode'),cal=q('#cal'),terrain=q('#terrain'),side=q('aside')


 let labelFrame=0
 let marks=structuredClone(sheet.atlas||[]),chosen=focus||marks.find(m=>get(m.target))?.target,zoom=1,x=0,y=0,drag,draft,timer,pic,mapURL,step=0,years=[],busy=false
 function resize(){
 const ratio=terrain.naturalWidth/terrain.naturalHeight||1.5,W=frame.clientWidth,H=frame.clientHeight
 const width=Math.min(W,H*ratio)*zoom,h=width/ratio
 x=Math.max(-width/2,Math.min(width/2,x));y=Math.max(-h/2,Math.min(h/2,y))
 Object.assign(plane.style,{width:width+'px',height:h+'px',left:((W-width)/2+x)+'px',top:((H-h)/2+y)+'px'})
 q('#coords').textContent=Math.round(zoom*100)+'%'
 scheduleNames()
 }
 const ro=new ResizeObserver(resize);ro.observe(frame)
 terrain.onload=resize;terrain.src=mapURL=URL.createObjectURL(sheet.mapImage)
 const pos=([a,b])=>`left:${a}%;top:${b}%`
 function close(){clearHold();cancelAnimationFrame(labelFrame);ro.disconnect();host.close();host.remove();for(const u of [pic,mapURL])if(u)URL.revokeObjectURL(u)}
 function go(r){const back=resume();close();if(Catalog.isPage(r))Wiki.read(r,back,'返回舆图');else if(r.kind==='character')Characters.read(r,back);else Desk.visit(r.id)}
 function modal(body){box.className="";box.removeAttribute("style");box.innerHTML='<button class="close" aria-label="关闭弹窗">×</button>'+body;box.querySelector('.close').onclick=()=>box.close();if(!box.open)box.showModal()}
 function compactMenu(kind,name,body,x,y,touch){
  modal('<div class="contextHead"><small>'+esc(kind)+'</small><b title="'+esc(name)+'">'+esc(name)+'</b></div>'+body)
  box.className='placeMenu'+(touch||innerWidth<=700?' lift':'')
  if(!box.classList.contains('lift'))ContextMenuUI.place(box,x,y)
 }
 function error(e){modal('<h2>操作未完成</h2>'+esc(e.message))}
 async function save(next,change={},maps=w.maps||[],pin=null,created=null){
 if(busy)return;busy=true
 try{
 const data={...change,atlas:next}
 const patch=current?{maps:maps.map(m=>m.id===mapKey?{...m,...data}:m)}:{...data,maps}
 patch.maps=MapFiles.layout({...w,...patch}).maps
 {await Archive.batch([...(created?[created]:[]),{...w,...patch,updatedAt:new Date().toISOString()}]);refresh(w.id)}
 if(created){list.push(created);records.push(created)}
 Object.assign(w,patch);if(current)Object.assign(current,data)
 marks=next;box.close();render();if(!q("#tree").hidden){q("#tree").hidden=true;directory()}return true
 }catch(e){error(e)}finally{busy=false}
 }





 function scale(f,dx=0,dy=0){const n=Math.min(8,Math.max(.5,zoom*f));x=dx+(x-dx)*n/zoom;y=dy+(y-dy)*n/zoom;zoom=n;resize()}
 frame.onwheel=e=>{e.preventDefault();const b=frame.getBoundingClientRect();scale(e.deltaY>0?.83:1.2,e.clientX-b.left-b.width/2,e.clientY-b.top-b.height/2)}
 q('#plus').onclick=()=>scale(1.3);q('#minus').onclick=()=>scale(.77);q('#reset').onclick=()=>{x=y=0;zoom=1;resize()}
 let hold
 function clearHold(){clearTimeout(hold)}
 function markerAt(el){
  const key=el.closest('[data-target]')?.dataset.target
  const m=points().find(m=>m.id===key)
  return m&&['location','organization'].includes(get(m.target)?.kind)?m:null
 }
 function removePin(m){
  const primary=MapFiles.isPrimary(m),r=get(m.target)
  const refs=primary?MapFiles.pages(w).filter(t=>t.id!==mapKey&&t.atlas?.some(p=>p.target===m.target&&p.points.length===1&&p.role==='reference')):[]
  if(refs.length){
   modal('<h2>暂不能移除主定位</h2><p>「'+esc(r.name)+'」在 '+refs.map(t=>'「'+esc(t.name)+'」').join('、')+' 仍有引用定位。请先到这些地图移除引用，再删除主定位。不会自动改动地图归属。</p><button class="solid" id="gotIt">知道了</button>')
   q('#gotIt').onclick=()=>box.close();return
  }
  const label=primary?'主定位':'引用定位'
  modal('<h2>删除这个'+label+'？</h2><p>'+(primary?'仅移除「'+esc(r.name)+'」的主定位，档案保留。'+(r.kind==='location'&&children(r).length?'该地点所属地图保留为尚未定位。':''):'仅移除当前地图中「'+esc(r.name)+'」的引用定位，主定位、原始档案及子地图归属不受影响。')+'</p><button class="solid" id="yes">确认删除'+label+'</button>')
  q('#yes').onclick=()=>save(marks.filter(a=>a.id!==m.id))
 }
 function placeMenu(m,x,y,touch){
  if(draft||busy||box.open||!host.open)return
  drag=null;clearHold()
  const r=get(m.target),primary=MapFiles.isPrimary(m),maps=primary?children(r):[]
  const org=r.kind==='organization'
  const color=org?flagColor(m):maps.length?tint(maps[0]):null
  const recolor=color?`<button class="entry contextAction" id="changeFlag">${ContextMenuUI.label(org?'旗帜颜色':'定位针颜色','pin')}<span class="colorSwatch" style="background:${color}"></span></button><input type="color" hidden id="flag" value="${color}">`:''
  const actions=!primary?`<button class="entry contextAction" id="readOriginal">${ContextMenuUI.label('查看原始档案')}</button>`:org?'':`<button class="entry contextAction" id="enterMaps" ${maps.length?'':'disabled'}>${ContextMenuUI.label('进入地图')}<small>${maps.length||'无'}</small></button><button class="entry contextAction" id="newChild">${ContextMenuUI.label('添加地图')}</button>`
  compactMenu((org?'阵营':'地点')+' · '+(primary?'主定位':'引用定位'),r.name,`${actions}${recolor}<button class="entry contextAction contextDanger" id="deletePin">${ContextMenuUI.label(primary?'删除主定位':'删除引用定位')}</button>`,x,y,touch)
  q('#deletePin').onclick=()=>removePin(m)
  if(!primary)q('#readOriginal').onclick=()=>go(r)
  if(color){
   const picker=q('#flag')
   q('#changeFlag').onclick=()=>picker.click()
   picker.onchange=()=>save(marks.map(a=>a.id===m.id?{...a,color:picker.value}:a))
  }
  if(org||!primary)return
  q('#newChild').onclick=()=>createMap(r)
  q('#enterMaps').onclick=()=>{
   modal(`<h2>${esc(r.name)} · 选择地图</h2><div class="mapChoices">${maps.map((t,i)=>`<button class="entry" data-open-map="${t.id}"><small>${pad(i+1)}</small>${esc(t.name)}<small>进入 →</small></button>`).join('')}</div>`)
   box.className='lift'
   all('[data-open-map]').forEach(b=>b.onclick=()=>navigate(b.dataset.openMap))
  }
 }
 function mapPoint(e){
  const b=plane.getBoundingClientRect()
  const p=[(e.clientX-b.left)/b.width*100,(e.clientY-b.top)/b.height*100]
  return p.every(n=>n>=0&&n<=100)?p:null
 }
 function shortcut(e,m,touch){
  clearHold()
  if(draft||busy||box.open||!host.open)return
  if(m)return placeMenu(m,e.clientX,e.clientY,touch)
  if(e.target.closest('button,#drawing,#zoom,.spot'))return
  const point=mapPoint(e)
  if(!point)return
  drag=null
  if(touch)frame.addEventListener("touchend",ev=>ev.preventDefault(),{once:true,passive:false})
  chooseMarker(point)
 }
 frame.oncontextmenu=e=>{
  const m=markerAt(e.target)
  e.preventDefault()
  shortcut(e,m,e.pointerType==='touch')
 }
 box.onpointerdown=e=>{
  if(e.target!==box)return
  const b=box.getBoundingClientRect()
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)box.close()
 }
 frame.onpointerdown=e=>{
  clearHold()
  if(!e.isPrimary||e.button!==0)return
  drag={x,y,a:e.clientX,b:e.clientY,key:e.target.closest('[data-target]')?.dataset.target}
  const m=markerAt(e.target)
  if(!draft&&e.pointerType==='touch')hold=setTimeout(()=>shortcut(e,m,true),500)
  frame.setPointerCapture(e.pointerId)
 }
 frame.onpointermove=e=>{
  if(!drag||!e.isPrimary)return
  if(Math.hypot(e.clientX-drag.a,e.clientY-drag.b)>5)clearHold()
  x=drag.x+e.clientX-drag.a;y=drag.y+e.clientY-drag.b;resize()
 }
 frame.onpointercancel=()=>{clearHold();drag=null}
 frame.onpointerup=e=>{
 clearHold()
 if(!drag||!e.isPrimary)return
 const d=drag;drag=null;if(Math.hypot(e.clientX-d.a,e.clientY-d.b)>5)return

 if(d.key&&!draft){
  const m=points().find(a=>a.id===d.key)
  if(!m)return
  const maps=MapFiles.isPrimary(m)?children(get(m.target)):[],now=performance.now()
  if(maps.length&&lastTap?.key===d.key&&now-lastTap.time<400){
   lastTap=null
   if(maps.length===1)return navigate(maps[0].id)
   placeMenu(m,0,0,true);q('#enterMaps').click();return
  }
  lastTap={key:d.key,time:now};pick(d.key);return
 }
 if(!draft)return
 setPosition(mapPoint(e))
 }
 function setPosition(p){
 if(!draft||!p)return
 draft.points=[p];draw();q('#done').disabled=false;q('#hint').textContent="位置已选，可再次点击调整"
 }
  const pages=()=>w.maps||[]
 const page=k=>pages().find(m=>m.id===k)
 const visibleName=m=>m.name||MapFiles.name(w)
 function snapshot(){
  return {zoom,x,y,chosen,filters:{...filters}}
 }
 function resume(){
  const state=snapshot()
  return ()=>open(id,null,mapKey,null,state,previous)
 }
 function article(key){
  if(draft||busy)return
  const restore=resume()
  const fromWorld=panel.open&&panel.querySelector('.atlasGate')
  const fromHome=!panel.open
  close()
  MapFiles.read(id,key,()=>{
   if(fromWorld)Desk.visit(id)
   else if(fromHome)Desk.home()
   else MapFiles.read(id,key)
   restore()
  })
 }
 function navigate(key=null,ref){
   if(busy)return
   const back=key===mapKey?previous:resume();close();open(id,ref,key,null,null,back)
 }
 const trail=[]
 for(let m=current;m;m=page(m.parent))trail.unshift(m)
 const crumbs=q('#crumbs')
 const path=trail.length&&(!trail[0].location||trail[0].unplaced)?trail:[{id:'',name:MapFiles.name(w),location:w.mapInfo?.placeId},...trail]
 crumbs.innerHTML=path.flatMap(m=>{
  const place=get(m.location)
  return [...(place?['<span>'+esc(place.name)+'</span>']:[]),`<button data-map="${m.id}">${esc(visibleName(m))}</button>`]
 }).join(' <span> / </span> ')
 all('[data-map]').forEach(b=>b.onclick=()=>navigate(b.dataset.map||null))
 crumbs.lastElementChild.disabled=true
 requestAnimationFrame(()=>crumbs.scrollLeft=crumbs.scrollWidth)
 const filters={location:true,organization:true,names:false}
 const layerEnabled=m=>!!filters[get(m.target)?.kind]
 const shown=m=>m.id===chosen||layerEnabled(m)
 const flagColor=m=>/^#[a-f0-9]{6}$/i.test(m.color)?m.color:['#d75a44','#327bc1','#33956d','#d69922','#8056a6'][parseInt(m.target.slice(0,6),16)%5]
 function file(key,rename=false){
  if(box.open)box.close()
  MapFiles.edit(id,key,()=>navigate(mapKey),rename,true)
 }
 function discard(key){
  if(box.open)box.close()
  MapFiles.remove(id,key,ids=>{
   const owner=Archive.byId(id)
   close()
   if(panel.open&&panel.querySelector('.atlasGate'))Desk.visit(id)
   const next=MapFiles.pages(owner)
   if(next.length)open(id,null,ids.has(mapKey)?next[0].id:mapKey)
  })
 }
 function menu(key,x,y,touch){
  if(draft||busy)return
  const m=MapFiles.pages(w).find(t=>t.id===key)
  if(!m)return
  compactMenu('地图档案',m.name,['进入地图','查看地图档案','重命名','更换底图','更改所属地点','删除地图'].map(label=>`<button class="entry contextAction${label.startsWith('删除')?' contextDanger':''}" data-command="${label}">${ContextMenuUI.label(label)}</button>`).join(''),x,y,touch)
  all('[data-command]').forEach(b=>b.onclick=()=>{
   const action=b.dataset.command
   if(action==='删除地图')return discard(key)
   if(action==='查看地图档案')return article(key)
   if(action==='重命名')return file(key,true)
   const back=key===mapKey?previous:resume();close();open(id,null,key,action,null,back)
  })
 }
 const layerButton=q('#layers'),layerPanel=document.createElement('div')
 layerButton.textContent='图层';layerButton.title='图层显示设置';layerButton.setAttribute('aria-expanded','false');layerButton.setAttribute('aria-controls','atlasLayers')
 layerPanel.id='atlasLayers';layerPanel.className='layerPopup';layerPanel.hidden=true
 layerPanel.setAttribute('role','group');layerPanel.setAttribute('aria-label','地图图层')
 layerPanel.innerHTML='<div class="layerPopupHead"><b>图层显示</b><button type="button" class="layerClose" aria-label="关闭图层设置">×</button></div>'+
  Object.entries({location:'地点',organization:'阵营',names:'地名',gray:'灰度'}).map(([key,label])=>`<label><span>${label}</span><input type="checkbox" data-display-layer="${key}" aria-label="${label}"></label>`).join('')
 q('main').append(layerPanel)
 function placeLayers(){
  if(layerPanel.hidden)return
  const b=layerButton.getBoundingClientRect(),p=layerPanel.getBoundingClientRect()
  layerPanel.style.left=Math.max(6,Math.min(b.right-p.width,innerWidth-p.width-6))+'px'
  layerPanel.style.top=Math.max(6,Math.min(b.bottom+7,innerHeight-p.height-6))+'px'
 }
 function hideLayers(focus=false){
  layerPanel.hidden=true;layerButton.setAttribute('aria-expanded','false')
  if(focus)layerButton.focus()
 }
 layerButton.onclick=()=>{
  if(!layerPanel.hidden)return hideLayers()
  layerPanel.querySelectorAll('[data-display-layer]').forEach(input=>input.checked=input.dataset.displayLayer==='gray'?gray.checked:!!filters[input.dataset.displayLayer])
  layerPanel.hidden=false;layerButton.setAttribute('aria-expanded','true');placeLayers()
 }
 layerPanel.querySelector('.layerClose').onclick=()=>hideLayers(true)
 layerPanel.querySelectorAll('[data-display-layer]').forEach(input=>input.onchange=()=>{
  const key=input.dataset.displayLayer
  if(key==='gray'){gray.checked=input.checked;gray.onchange();return}
  filters[key]=input.checked
  // Display-only changes retain the selected detail and its scroll position.
  if(key==='names')scheduleNames();else draw()
 })
 root.addEventListener('pointerdown',e=>{if(!layerPanel.hidden&&!layerPanel.contains(e.target)&&!layerButton.contains(e.target))hideLayers()},true)
 root.addEventListener('keydown',e=>{if(e.key==='Escape'&&!layerPanel.hidden){e.preventDefault();e.stopPropagation();hideLayers(true)}},true)

 function tools(){
  modal(`<small>ATLAS　/　${esc(current?.name||MapFiles.name(w))}</small><h2>更多操作</h2>
  <button class="entry" id="fileEdit">编辑地图档案 · 名称与所属地点</button>
  <button class="entry" id="replaceMap">更换底图</button><button class="entry" id="exportPins">导出带标记 PNG</button><button class="entry" id="exportPlain">仅导出底图</button><button class="entry" id="removePage">删除地图</button>`)
  q('#fileEdit').onclick=()=>file(mapKey)
  q('#replaceMap').onclick=()=>{box.close();q('#upload').click()}
  q('#exportPins').onclick=()=>exportMap(true).catch(error)
  q('#exportPlain').onclick=()=>exportMap(false).catch(error)
  q('#removePage').onclick=()=>discard(mapKey)
 }
 async function exportMap(withPins){
  await terrain.decode()
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
  canvas.width=terrain.naturalWidth;canvas.height=terrain.naturalHeight
  ctx.filter=terrain.style.filter||'none';ctx.drawImage(terrain,0,0);ctx.filter='none'
  const size=Math.max(16,canvas.width/30)
  if(withPins)for(const m of points().filter(layerEnabled)){
    const r=get(m.target),a=m.points[0][0]*canvas.width/100,b=m.points[0][1]*canvas.height/100
    const im=new Image(),svg=markerIcon(m).replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" width="176" height="220" ').replace('style="--pin:', 'fill="')
    im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)
    await im.decode()
    ctx.drawImage(im,a-size*(r.kind==='location'?.4:.1),b-size,size*.8,size)
    if(filters.names){ctx.font='bold '+Math.round(size*.43)+'px sans-serif';ctx.textAlign='center';ctx.lineWidth=size*.1;ctx.strokeStyle='white';ctx.strokeText(r.name,a,b+size*.5);ctx.fillText(r.name,a,b+size*.5)}
  }
  const blob=await new Promise(res=>canvas.toBlob(res))
  if(!blob)throw Error('图片过大，无法导出。')
  const a=document.createElement('a')
  a.download=(current?.name||w.name)+(withPins?'·标记':'·底图')+'.png';a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }
 async function quick(kind,label,point){
  modal(`<h2>新建${label}</h2><label>名称<input id="quickName" maxlength="100"></label><label>简介<input id="quickSummary"></label><button class="solid" id="quickDone">创建并标记</button>`)
  q('#quickName').focus()
  q('#quickDone').onclick=async e=>{
   const name=q('#quickName').value.trim()
   if(!name)return q('#quickName').focus()
   e.target.disabled=true
   try{
    const r={...Model.create(kind,name,id),summary:q('#quickSummary').value.trim(),links:[],extra:Catalog.fields[kind].map(name=>({name,value:"",preset:true}))}
    begin(r);pending=r;if(point)setPosition(point)
   }catch(err){error(err)}
  }
 }
 const fingers=new Map()
 let pinch
 frame.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='touch')return
  fingers.set(e.pointerId,e)
  if(fingers.size===2){
   drag=null;clearHold();frame.setPointerCapture(e.pointerId)
   const [a,b]=[...fingers.values()],rect=frame.getBoundingClientRect()
   pinch={d:Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)),z:zoom,x,y,u:(a.clientX+b.clientX)/2-rect.left-rect.width/2,v:(a.clientY+b.clientY)/2-rect.top-rect.height/2}
  }
 },true)
 frame.addEventListener('pointermove',e=>{
  if(!fingers.has(e.pointerId))return
  fingers.set(e.pointerId,e)
  if(!pinch||fingers.size!==2)return
  const [a,b]=[...fingers.values()]
  zoom=pinch.z;x=pinch.x;y=pinch.y;scale(Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)/pinch.d,pinch.u,pinch.v)
 },true)
 for(const type of ['pointerup','pointercancel','lostpointercapture'])frame.addEventListener(type,e=>{fingers.delete(e.pointerId);if(fingers.size<2)pinch=null},true)
 q('#currentFile').onclick=()=>article(mapKey)
 q('#manageMap').onclick=()=>{if(!draft)tools()}

 const palette=['#e78455','#16635d','#405997','#855080','#875614','#345766']
 function tint(m){
  if(m.location){
   const parent=m.parent===mapKey?marks:m.parent===null?w.atlas:pages().find(t=>t.id===m.parent)?.atlas
   const color=parent?.find(a=>a.target===m.location&&MapFiles.isPrimary(a))?.color
   if(/^#[a-f0-9]{6}$/i.test(color))return color
  }
  const keys=[...new Set(pages().map(t=>t.location||t.id))]
  return palette[keys.indexOf(m.location||m.id)%palette.length]
 }
 function markerIcon(m,owned){
  const r=get(m.target)
  if(r.kind==='organization'){
  
   const color=flagColor(m)
   return `<svg viewBox="0 0 36 44" aria-hidden="true" style="--flag:${color}"><path d="M4 3V42" stroke="white" stroke-width="5" stroke-linecap="round"/><path d="M4 3L34 7L25 16L33 27L4 23Z" fill="${color}" stroke="white" stroke-width="1.7" stroke-linejoin="round"/><path d="M4 3V42" stroke="#171717" stroke-width="2.5" stroke-linecap="round"/></svg>`
  }
  const child=MapFiles.isPrimary(m)?owned||children(r)[0]:null
  return `<svg aria-hidden="true" viewBox="0 0 32 44" style="--pin:${child?tint(child):'#191919'}"><path d="M16 43L4 24A14.5 14.5 0 1 1 28 24Z" stroke="white" stroke-width="1.5"/><circle cx="16" cy="16" r="6.5" fill="white"/></svg>`
 }
 function directory(){
  const tree=q('#tree')
  const sheetMode=matchMedia('(max-width:1050px)').matches
  if(!sheetMode&&!tree.hidden){tree.hidden=true;return}
  const sheets=MapFiles.pages(w)
  const owners=new Map(),markers=new Map(),seen=new Set()
  for(const m of sheets){
   if(m.location){
    if(!owners.has(m.location))owners.set(m.location,[])
    owners.get(m.location).push(m)
   }
   for(const a of m.id===mapKey?marks:m.atlas||[]){
    if(MapFiles.isPrimary(a)&&get(a.target)?.kind==='location'&&!markers.has(a.target))markers.set(a.target,{pin:a,sheet:m.id})
   }
  }
  function row(button,children,current=false){
   return `<div class="twig"><div class="leaf" ${current?'aria-current="page"':''}>
    ${children?'<button class="fold" aria-expanded="true" aria-label="展开或折叠">▾</button>':'<i></i>'}${button}</div>
    ${children?'<div class="branches">'+children+'</div>':''}</div>`
  }
  function placeNode(key){
   const place=get(key)
   if(!place)return ''
   const children=(owners.get(key)||[]).map(branch).join('')
   const pin=markers.get(key)?.pin
   const color=pin&&children?markerIcon(pin,owners.get(key)[0]):''
   return row(`<button class="treePlace" data-place="${key}" ${pin?'data-locate="'+pin.id+'"':''} title="${pin?'定位到标记':'查看地点档案'}">
    ${color||'<span aria-hidden="true">⌖</span>'}<span>${esc(place.name)}</span></button>`,children)
  }
  function branch(m){
   if(seen.has(m.id))return ''
   seen.add(m.id)
   const label=esc(m.name)
   const places=[...markers].filter(([,a])=>a.sheet===m.id).map(([key])=>placeNode(key)).join('')
   return row(`<button data-page="${esc(m.id||'')}" title="${label}"><span aria-hidden="true">▧</span><span>${label}</span></button>`,places,mapKey===m.id)
  }
  const top=sheets.filter(m=>!m.location&&!m.unassigned).map(branch).join('')
  const loose=sheets.filter(m=>m.unassigned).map(branch).join('')
  const unplaced=[...owners.keys()].filter(key=>!markers.has(key)).map(placeNode).join('')
  // A legacy main map may own a place pinned on one of its descendants.
  const rest=sheets.filter(m=>!seen.has(m.id)).map(m=>seen.has(m.id)?'':m.location&&get(m.location)?placeNode(m.location):branch(m)).join('')
  const html=`<div class="treeHead">地图目录 <small>ATLAS / ${pad(sheets.length)}</small></div><div class="treeRows">${top}${rest}${unplaced?'<div class="treeHead">地点 · 尚未定位</div>'+unplaced:''}${loose?'<div class="treeHead">未归属地图</div>'+loose:''}</div>${!w.mapImage?'<button id="addRoot">＋ 新建主图</button>':''}<button class="addAtlas">＋ 新建地图</button>`
  if(sheetMode)modal(html)
  else{tree.hidden=false;tree.innerHTML=html}
  const pane=sheetMode?box:tree
  pane.querySelectorAll('.fold').forEach(b=>b.onclick=()=>{
   const g=b.parentNode.nextElementSibling
   g.hidden=!g.hidden;b.textContent=g.hidden?'▸':'▾';b.setAttribute('aria-expanded',String(!g.hidden))
  })
  function locationMenu(key,x,y,touch){
   if(busy||draft)return
   const place=get(key)
   compactMenu('地点',place.name,`<button class="entry contextAction" id="readPlace">${ContextMenuUI.label('查看地点档案')}</button><button class="entry contextAction" id="linkPlace">${ContextMenuUI.label('添加关联档案')}</button>`,x,y,touch)
   q('#readPlace').onclick=()=>{
    const restore=resume()
    close()
    Wiki.read(place,restore,'返回舆图')
   }
   q('#linkPlace').onclick=()=>{box.close();addLinks(place)}
  }
  pane.querySelectorAll('[data-page],[data-place]').forEach(b=>{
   const key=b.dataset.page||null
   const context=(x,y,touch=false)=>b.dataset.place?locationMenu(b.dataset.place,x,y,touch):menu(key,x,y,touch)
   let timer,held=false
   const cancel=()=>clearTimeout(timer)
   b.onclick=()=>{if(!held&&!draft)navigate(key)}
   b.oncontextmenu=e=>{e.preventDefault();cancel();if(!held)context(e.clientX,e.clientY,e.pointerType==='touch')}
   b.onkeydown=e=>{if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')){e.preventDefault();cancel();const brect=b.getBoundingClientRect();context(brect.left,brect.bottom)}}
   b.onpointerdown=e=>{
    held=false
    if(e.pointerType==='touch')timer=setTimeout(()=>{held=true;b.addEventListener("touchend",ev=>ev.preventDefault(),{capture:true,once:true,passive:false});context(e.clientX,e.clientY,true)},520)
   }
   b.onpointerup=b.onpointercancel=b.onpointerleave=cancel
  })
  pane.querySelectorAll('[data-place]').forEach(b=>b.onclick=()=>{
    if(draft)return
    if(box.open)box.close()
    const entry=markers.get(b.dataset.place)
    if(!entry)return go(get(b.dataset.place))
    if(entry.sheet!==mapKey)return navigate(entry.sheet,b.dataset.place)
    filters.location=true;zoom=Math.max(zoom,1.6);resize();pick(b.dataset.locate,true)
  })
  if(!w.mapImage)pane.querySelector('#addRoot').onclick=()=>{close();open(id,null,null,'create')}
  pane.querySelector('.addAtlas').onclick=()=>createMap()
  requestAnimationFrame(()=>pane.querySelector('[aria-current]')?.scrollIntoView({block:'nearest'}))
 }
 if(!matchMedia('(max-width:1050px)').matches)directory()
 q('#library').onclick=()=>{if(!draft)directory()}
 function createMap(place){
  modal(`<h2>${place?'为「'+esc(place.name)+'」添加地图':'新建地图'}</h2>
   <label>地图名称<input id="title" maxlength="64" placeholder="例如：港区街道图" value="${place?esc(place.name)+'地图':''}"></label>
   ${MapFiles.selectPlace(w,place?{location:place.id}:{})}<div>选择底图<input type="file" id="newImage" accept="image/png,image/jpeg,image/webp,image/gif"></div>
   <p id="tip">${place?'将绑定到当前地点。':'选择所属地点后，地图会显示在该地点的档案中。'}</p><button class="solid" id="make">创建并进入</button>`)
  const source=imageSource(q('#newImage'),id)
  q('#title').select()
  q('#make').onclick=async()=>{
   const name=q('#title').value.trim(),{mapImage,mapAssetId}=source()
   if(!name||!mapImage){q('#tip').textContent='请填写地图名称并选择底图。';return}
   const button=q('#make')
   button.disabled=true
   try{
    await checkImage(mapImage)
    if(!button.isConnected||!box.open||busy)return
    const m=MapFiles.assign({id:crypto.randomUUID(),name,mapImage,mapAssetId,atlas:[]},q('#parentPlace').value)
    if(await save(marks,{},[...pages(),m]))navigate(m.id)
   }catch(e){error(e)}finally{button.disabled=false}
  }
 }
 function children(r){
  return pages().filter(m=>!m.unplaced&&m.parent===mapKey&&m.location===r.id)
 }

 const points=()=>marks.filter(m=>m.points.length===1&&["organization","location"].includes(get(m.target)?.kind))
 const gray=q("#grayMap");gray.checked=localStorage.getItem("atlas.display.grayMap")==="true";gray.onchange=()=>{terrain.style.filter=gray.checked?"grayscale(1)":"none";localStorage.setItem("atlas.display.grayMap",String(gray.checked))};gray.onchange()
 q("#help").onclick=()=>modal("<small>ATLAS　/　GUIDE</small><h2>地图标记说明</h2><p>彩色定位针表示地点有子地图，颜色与目录一致，右键或长按可替换定位针颜色。黑白定位针表示暂无子地图。</p><p>燕尾旗代表阵营，旗杆底端指向标记位置。</p><p>右键或长按地图空白处，选择添加阵营或地点。选择已有档案后可选择主定位或引用定位；主定位唯一并决定地点所属地图，引用定位以「引」徽标显示同一原始档案而不改变归属。新建档案默认建立主定位。删除主定位前请先移除其他地图的引用定位。</p><p>单击查看档案，双击主定位地点进入子地图；引用定位仅查看原始档案。右键或长按阵营旗帜可替换旗帜颜色或删除标志。删除标记后档案保留。右键或长按地点可进入地图、添加地图或删除标记。在更多 → 编辑地图档案中选择所属地点，地图会显示在地点档案里。删除定位针不影响归属，重新标记后目录会自动更新。</p>")
 const pinKind=r=>r.kind==="organization"?"阵营":"地点"
 chosen=points().find(m=>m.target===focus)?.id
 const bar=q('#drawing')
 const segmenter=Intl.Segmenter?new Intl.Segmenter('zh',{granularity:'grapheme'}):null
 function initial(m){
  const name=get(m.target).name.trim()
  return esc(segmenter?segmenter.segment(name).containing(0).segment:Array.from(name)[0])
 }
 const hint=document.createElement('div')
 hint.className='pinHint';hint.hidden=true;q('main').append(hint)
 // Batch measurements once per animation frame; labels remain measurable when culled.
 function scheduleNames(){
  if(labelFrame)return
  labelFrame=requestAnimationFrame(()=>{
   labelFrame=0
   if(!host.isConnected||!host.open)return
   placeLayers()
   layoutNames()
  })
 }
 function layoutNames(){
  const bounds=frame.getBoundingClientRect()
  const entries=all('#ink .spot[data-target]').flatMap(el=>{
   const name=el.querySelector('.pinName')
   if(!name)return []
   const marker=el.getBoundingClientRect(),size=name.getBoundingClientRect()
   return [{id:el.dataset.target,el,name,marker,width:size.width,height:size.height,selected:el.dataset.target===chosen,kind:el.classList.contains('organization-pin')?'organization':'location'}]
  })
  const placed=atlasNameLayout(entries,bounds,zoom,filters.names)
  for(const entry of entries){
   const rect=placed.get(entry.id)
   entry.name.dataset.visible=String(!!rect)
   if(rect){
    entry.name.style.left=(rect.left-entry.marker.left+(rect.right-rect.left)/2)+'px'
    entry.name.style.top=(rect.top-entry.marker.top)+'px'
   }
  }
 }
 function draw(){
 hint.hidden=true
 q('#ink').innerHTML=points().filter(shown).map((m,i)=>{const r=get(m.target),ref=!MapFiles.isPrimary(m),role=ref?'引用定位':'主定位';return `<button class="spot ${r.kind}-pin ${ref?'reference-pin':''} ${chosen===m.id?'current':''}" style="${pos(m.points[0])}" data-target="${m.id}" data-role="${ref?'reference':'primary'}" aria-label="${esc(r.name+' · '+role)}" title="${esc([r.name,role,(r.summary||r.body||"").slice(0,80)].filter(Boolean).join(" · "))}">${markerIcon(m)}${ref?'<span class="referenceBadge" aria-hidden="true">引</span>':''}<b class="pinName">${esc(r.name)}</b></button>`}).join('')+(draft?.points.length?`<span class="spot current ${get(draft.target).kind}-pin ${draft.role==='reference'?'reference-pin':''}" style="${pos(draft.points[0])}">${markerIcon(draft)}${draft.role==='reference'?'<span class="referenceBadge" aria-hidden="true">引</span>':''}</span>`:'')
 all('.spot[data-target]').forEach(el=>{
  const summary=el.title
  el.removeAttribute('title')
  el.onclick=e=>{if(!draft&&!e.detail)pick(el.dataset.target)}
  el.onpointerenter=e=>{
    if(draft||drag||e.pointerType==='touch')return
    const b=el.getBoundingClientRect()
    hint.textContent=summary;hint.hidden=false
    hint.style.left=Math.max(6,Math.min(b.left,innerWidth-hint.offsetWidth-8))+'px'
    hint.style.top=(b.top>hint.offsetHeight+14?b.top-hint.offsetHeight-8:b.bottom+8)+'px'
  }
  el.onpointerleave=el.onpointerdown=()=>hint.hidden=true
 })
 scheduleNames()
 }
 function pick(key,center=false){
 chosen=key;render()
 if(center){const [a,b]=points().find(m=>m.id===key).points[0];x=(.5-a/100)*plane.offsetWidth;y=(.5-b/100)*plane.offsetHeight;resize()}
 }
 function addLinks(place){
  Connections.addForPlace(place,next=>{
   records[records.indexOf(place)]=next
   list[list.indexOf(place)]=next
   const scroll=side.scrollTop
   render();side.scrollTop=scroll
  })
 }
 function render(){
 draw();side.scrollTop=0
 const rows=points().filter(shown),m=rows.find(m=>m.id===chosen)
 if(pic)URL.revokeObjectURL(pic)
 side.parentElement.hidden=!m||!!draft
 if(!m){side.innerHTML='';return}
 const r=get(m.target),primary=MapFiles.isPrimary(m),primarySheet=MapFiles.primaryPin(w,r.id)?.sheet,photo=Studio.cover(r)||Studio.photos(r)[0]?.blob
 const refs=records.filter(o=>o.id!==r.id&&(Catalog.isPage(o)||o.kind==='character')&&(Characters.refs(r,o.id)||Characters.refs(o,r.id)))
 const url=photo?(pic=URL.createObjectURL(photo)):''
 side.innerHTML=`<div class="pinTools"><button id="backToPins">收起详情 ×</button><details><summary>标记操作 ▾</summary><div class="spread"><button id="move">移动标记</button><button id="remove">移除${primary?'主定位':'引用定位'}</button></div></details></div><h1 class="atlasTitleDynamic">${esc(r.name)}</h1>
 ${url?`<img src="${url}" alt="">`:''}<small>${pinKind(r)} · ${primary?'主定位':'引用定位'}　${esc(r.extra?.find(f=>f.name==='发生时间')?.value||Collections.describe(r))}</small>
 <p>${esc(r.summary||r.body||(r.doc?Catalog.text(r.doc):'')||'暂无简介')}</p>
 ${!primary?`<p>引用自原始档案${primarySheet?' · 主定位在「'+esc(primarySheet.name)+'」':' · 主定位暂未设置'}。此引用不会改变地图归属。</p>`:''}
 ${primary&&r.kind==='location'?`<div id="children">${children(r).map(t=>`<button class="child" data-child="${t.id}">进入${esc(t.name)}　→</button>`).join('')}<button id="addChild">＋ 添加地点地图</button></div>`:''}
 ${r.kind==='location'||refs.length?`<div class="related"><h3><span>关联档案　<small>${String(refs.length).padStart(2,'0')}</small></span>${r.kind==='location'?'<button id="addLinks">＋ 添加关联</button>':''}</h3>${refs.map(o=>`<button class="entry" data-related="${o.id}"><small>${Model.kinds[o.kind]}</small>${esc(o.name)}<span>›</span></button>`).join('')||'<p>尚未关联档案</p>'}</div>`:''}
 <div class="bottom">
 <button class="solid" id="full">${primary?'查看完整档案':'查看原始档案'}</button></div>`
 all('[data-related]').forEach(b=>b.onclick=()=>{
  const other=refs.find(o=>o.id===b.dataset.related)
  modal(`<small>${Model.kinds[other.kind]}　/　关联档案</small><h2>${esc(other.name)}</h2><p>${esc(other.summary||other.body||(other.doc?Catalog.text(other.doc):'')||'暂无简介')}</p><button class="solid" id="readLink">查看完整档案</button>`)
  q('#readLink').onclick=()=>go(other)
 })

 q('#backToPins').onclick=()=>{chosen=null;render()}
 q('#full').onclick=()=>go(r)
 if(r.kind==='location'){
 all('[data-child]').forEach(b=>b.onclick=()=>navigate(b.dataset.child))
 q('#addLinks').onclick=()=>addLinks(r)
 if(primary)q('#addChild').onclick=()=>createMap(r)
 }
 q('#move').onclick=()=>begin(r,m.id)
 q('#remove').onclick=()=>removePin(m)
 }
 function cancel(){pending=null;q("#tree").inert=false;draft=null;bar.hidden=true;frame.style.cursor='grab';side.inert=false;render()}
 function blocked(target,role='primary'){
  if(marks.some(m=>m.target===target&&m.points.length===1))return '本图已标记'
  const primary=MapFiles.primaryPin(w,target)
  if(role==='reference'){
   if(!primary)return '请先建立主定位'
   if(MapFiles.pages(w).flatMap(s=>s.id===mapKey?marks:s.atlas||[]).filter(m=>m.target===target&&MapFiles.isPrimary(m)).length>1)return '存在多个旧版主定位，请先保留唯一主定位'
   return ''
  }
  if((!current&&target===w.mapInfo?.placeId)||trail.some(m=>m.location===target))return '当前或上级地点，不能作为主定位'
  return primary?'主定位已在「'+primary.sheet.name+'」':''
 }
 function begin(r,key,role='primary'){
 if(busy)return
 if(!key&&blocked(r.id,role))return error(new Error(blocked(r.id,role)))
 const previous=marks.find(a=>a.id===key)
 box.close();cancel();q("#tree").inert=true;filters[r.kind]=true;draft={...previous,target:r.id,id:key||crypto.randomUUID(),points:[],...(previous?{}:{role})}
 bar.hidden=false;side.parentElement.hidden=true;side.inert=true;frame.style.cursor='crosshair'
 bar.innerHTML='<span id="hint">点击地图选择'+(draft.role==='reference'?'引用':'主')+'定位位置</span><button id="cancel">取消</button><button id="done" disabled>保存</button>'
 q('#cancel').onclick=cancel
 q('#done').onclick=()=>{if(busy||!draft)return
 const m=draft
 const reason=blocked(m.target,m.role==='reference'?'reference':'primary')
 if(!marks.some(a=>a.id===m.id)&&reason){cancel();return error(new Error(reason))}
 const created=pending;cancel();chosen=m.id;save([...marks.filter(a=>a.id!==m.id),m],{},w.maps||[],m,created)}
 }
 q('#mark').onclick=()=>chooseMarker()
 function chooseMarker(point){
 cancel()
 selectRecord('location','地点')
 function selectRecord(kind,label){
 modal(`<small>ATLAS　/　添加标记</small><div class="spread tabs"><button id="place" aria-pressed="${kind==='location'}">◎ 地点</button><button id="faction" aria-pressed="${kind==='organization'}">⚑ 阵营</button></div><input id="search" placeholder="搜索${label}"><div id="entries"></div><button id="createPin">＋ 新建${label}档案</button>`)
 q("#faction").onclick=()=>selectRecord("organization","阵营");q("#place").onclick=()=>selectRecord("location","地点")
 function filter(){
 const items=list.filter(r=>r.kind===kind&&r.name.toLowerCase().includes(q('#search').value.trim().toLowerCase()))
 q('#entries').innerHTML=items.map(r=>{const primary=blocked(r.id,'primary'),reference=blocked(r.id,'reference');return {r,reason:primary&&reference?primary:'',note:primary&&!reference?'已有主定位 · 可引用':''}}).sort((a,b)=>Number(!!a.reason)-Number(!!b.reason)).map(({r,reason,note})=>`<button class="entry" data-i="${r.id}" ${reason?'disabled':''}><small>${label}</small>${esc(r.name)}${reason||note?'<small>'+esc(reason||note)+'</small>':''}</button>`).join('')||'<p>没有匹配的地点或阵营。</p>'
 all('[data-i]').forEach(b=>b.onclick=()=>chooseRole(get(b.dataset.i)))
 }
 q("#createPin").onclick=()=>quick(kind,label,point)
 q('#search').oninput=filter;filter()
 function chooseRole(r){
  const mainReason=blocked(r.id,'primary'),refReason=blocked(r.id,'reference')
  modal(`<small>ATLAS　/　${esc(r.name)}</small><h2>选择定位方式</h2>
   <p>主定位决定地点的地图层级，每份档案仅一个。引用定位可在其他地图显示同一档案，不改变原有归属与主定位。</p>
   <button class="entry" id="primaryPin" ${mainReason?'disabled':''}>主定位 <small>${esc(mainReason||'创建唯一主定位')}</small></button>
   <button class="entry" id="referencePin" ${refReason?'disabled':''}>引用定位 <small>${esc(refReason||'引用已有主定位')}</small></button>
   <button class="entry" id="backToRecords">← 返回选择档案</button>`)
  const add=role=>{begin(r,null,role);if(point&&draft){setPosition(point);q("#done").click()}}
  q('#primaryPin').onclick=()=>add('primary');q('#referencePin').onclick=()=>add('reference')
  q('#backToRecords').onclick=()=>selectRecord(kind,label)
 }
 }
 }
 q('#upload').onclick=()=>{
  cancel()
  modal('<h2>更换底图</h2><input type="file" id="replaceImage" accept="image/png,image/jpeg,image/webp,image/gif"><p id="changeHint">替换后，标记按原有比例保留。</p><button class="solid" id="apply">确认使用</button>')
  const source=imageSource(q('#replaceImage'),id)
  q('#apply').onclick=async e=>{
   const change=source()
   if(!change.mapImage){q('#changeHint').textContent='请从本地或素材档案选择图片。';return}
   e.target.disabled=true
   try{
    await checkImage(change.mapImage)
    if(!box.open||!e.target.isConnected||!await save(marks,change))return
    if(mapURL)URL.revokeObjectURL(mapURL)
    terrain.src=mapURL=URL.createObjectURL(change.mapImage);zoom=1;x=y=0
   }catch(err){error(err)}
   finally{e.target.disabled=false}
  }
 }
 q('#mapBack').onclick=()=>{
  if(busy)return
  if(draft)return cancel()
  if(previous){close();previous()}else leaveMaps()
 }
 q('#world').value=id||''
 q('#world').onchange=e=>{const back=resume();close();open(e.target.value,null,null,null,null,back)}
 function leaveMaps(){close();if(panel.open&&panel.querySelector('.atlasGate'))Desk.visit(w.id)};q('#exit').onclick=leaveMaps;q('#home').onclick=()=>{close();Desk.home();history.replaceState(null,'',location.pathname)}
 host.oncancel=e=>{e.preventDefault();if(draft)cancel();else if(chosen){chosen=null;render()}else leaveMaps()}
 host.onkeydown=e=>e.stopPropagation()

 const style=q('link')
 function reveal(){
  if(!host.isConnected||host.open)return
  if(view){
   zoom=view.zoom;chosen=view.chosen;Object.assign(filters,view.filters)
   const position=()=>{x=view.x;y=view.y;resize()}
   terrain.addEventListener('load',position,{once:true})
   x=view.x;y=view.y
  }
  host.showModal();resize();q('#home').blur();render()
  if(focus&&chosen&&!view){
   const locate=()=>{if(host.open){zoom=Math.max(1.6,zoom);resize();pick(chosen,true)}}
   if(terrain.naturalWidth)locate()
   else terrain.addEventListener('load',locate,{once:true})
  }
  if(action==='更换底图')q('#upload').click();if(action==='更改所属地点')file(mapKey)
 }
 style.onload=reveal
 style.onerror=()=>{close();Desk.notify('地图样式加载失败，请刷新后重试。')}
 if(style.sheet)reveal()
}
function results(scope,query='',looseOnly=false){
 return scope.flatMap(w=>Archive.mapPages(w).filter(m=>!looseOnly||m.unassigned).map(m=>({m,w}))).filter(({w,m})=>[w.name,m.name,m.info?.tags,m.info?.summary,Catalog.get(m.location)?.name].join(' ').toLowerCase().includes(query.trim().toLowerCase())).map(({w,m})=>
  `<button class="result" data-owner="${w.id}" data-atlas="${m.id||'root'}" onclick="MapFiles.read('${w.id}','${m.id||''}'||null)"><small>地图档案　/　${esc(w.name)}</small><span>查看档案 →</span><strong>${esc(m.name)}</strong><div>${esc(m.unassigned?'未归属地图':Catalog.get(m.location)?.name||'一级地图')}</div></button>`).join('')
}
return {open,results,imageSource}
})()