const MapFiles=(()=>{
 const loose=m=>({...m,parent:null,location:null,unplaced:false,unassigned:true})
 const name=w=>w.mapName||'世界全图'
 const root=w=>({id:null,parent:null,location:w.mapInfo?.placeId||null,name:name(w),mapImage:w.mapImage,mapAssetId:w.mapAssetId,atlas:w.atlas||[],info:w.mapInfo})
 const pages=w=>[...(w.mapImage?[root(w)]:[]),...(w.maps||[])]
 const find=(w,id)=>pages(w).find(m=>m.id===id)
 // Old point marks have no role and continue to act as the original main pin.
 const isPrimary=m=>m?.points?.length===1&&(m.role===undefined||m.role==='primary')
 const primaryPin=(w,target)=>{
  for(const sheet of pages(w)){const mark=(sheet.atlas||[]).find(a=>a.target===target&&isPrimary(a));if(mark)return {sheet,mark}}
 }
 // Existing untyped duplicate pins may live in old imports. Keep all of those
 // records, use their historical first pin, but don't let typed marks add a
 // duplicate or rely on an ambiguous primary. A deleted primary must never
 // leave an active reference behind.
 function checkPins(world,lookup=Catalog.get){
  const mains=new Map(),references=new Set()
  const sheets=[root(world),...(world.maps||[])]
  for(const sheet of sheets){
   const local=new Map()
   for(const mark of sheet.atlas||[]){
    const record=lookup(mark.target)
    if(mark.points?.length!==1||record&&!['location','organization'].includes(record.kind))continue
    const prior=local.get(mark.target),label=record?.name||'此地点或组织'
    if(prior&&(prior.role!==undefined||mark.role!==undefined))throw Error('「'+label+'」在同一张地图中只能保留一个定位。请先删除重复标记。')
    if(!prior)local.set(mark.target,mark)
    if(mark.role==='reference'){references.add(mark.target);continue}
    if(!isPrimary(mark))continue
    const group=mains.get(mark.target)||[]
    if(group.length&&(group.some(a=>a.role!==undefined)||mark.role!==undefined))throw Error('「'+label+'」只能拥有一个主定位。其他地图请选择引用定位。')
    group.push(mark);mains.set(mark.target,group)
   }
  }
  for(const target of references){
   const group=mains.get(target)||[],label=lookup(target)?.name||'此地点或组织'
   if(!group.length)throw Error('「'+label+'」仍有引用定位。请先移除其引用定位，或保留主定位所在地图。')
   if(group.length>1)throw Error('「'+label+'」存在多个旧版主定位。请先保留唯一主定位，再添加或保留引用定位。')
  }
 }
 // location is the owning record. parent is derived from its pin, never the other way around.
 function layout(world){
  checkPins(world)
  if(world.mapInfo?.placeId&&world.atlas?.some(a=>a.target===world.mapInfo.placeId&&isPrimary(a)))throw Error('主图不能属于自身标记的地点，请选择其他地图。')
  const pins=new Map()
  for(const m of pages(world))for(const a of m.atlas||[]){
   if(isPrimary(a)&&!pins.has(a.target))pins.set(a.target,m.id)
  }
  const maps=(world.maps||[]).map(m=>{
   if(!m.location)return {...m,parent:null,unplaced:false}
   const parent=pins.get(m.location)
   return {...m,parent:parent??null,unassigned:false,unplaced:parent===undefined}
  })
  const ordered=[],children=new Map()
  for(const m of maps){
   if(!children.has(m.parent))children.set(m.parent,[])
   children.get(m.parent).push(m)
  }
  function collect(id){
   for(const m of children.get(id)||[]){ordered.push(m);collect(m.id)}
  }
  collect(null)
  if(ordered.length!==maps.length)throw Error('该归属会让地图包含自身。请改选其他地点，或先移除冲突的定位针。')
  return {...world,maps:ordered}
 }
 function selectPlace(w,m={},control='parentPlace'){
  const choices=Catalog.all(w.id).filter(r=>r.kind==='location').sort((a,b)=>a.name.localeCompare(b.name,'zh'))
  const opts=choices.map(r=>{
   const region=r.extra?.find(x=>x.name==='所属地区')?.value
   const label=r.name+(region?' · '+region:'')+(choices.some(t=>t.name===r.name&&t.id!==r.id)?' / '+r.id.slice(0,5):'')
   return `<option value="${r.id}" ${r.id===m.location?'selected':''}>${esc(label)}</option>`
  }).join('')
  return `<label>所属地点<select name="placeId" id="${control}"><option value="">不指定地点 · 一级地图</option>${opts}${m.id===null?'':'<option value="loose" '+(m.unassigned?'selected':'')+'>暂不归属</option>'}</select></label>`
 }
 function assign(m,value){
  return {...m,location:value&&value!=='loose'?value:null,parent:null,unassigned:value==='loose',unplaced:false}
 }
 function gallery(area,r,back){
  const w=Archive.byId(r.worldId),all=pages(w)
  const owned=all.filter(m=>m.location===r.id)
  const reference=m=>(m.atlas||[]).some(a=>a.target===r.id&&a.role==='reference')
  const related=all.filter(m=>m.location!==r.id&&(m.info?.refs?.includes(r.id)||reference(m)))
  const section=document.createElement('section')
  section.className='placeGallery'
  if(r.kind==='location'){
   section.innerHTML=`<div class="bar"><h3>地点地图　${pad(owned.length)}</h3><button data-attach>＋ 关联地图</button></div>`
   section.querySelector('[data-attach]').onclick=()=>attach(r,back)
  }
  for(const m of [...owned,...related]){
   const row=document.createElement('div')
   row.className='placeSheet'
   const ownedMap=m.location===r.id,linked=m.info?.refs?.includes(r.id),isReference=reference(m)
   const labels=[ownedMap?'所属地图':linked?'关联地图':'',isReference?'引用定位':''].filter(Boolean).join(' · ')
   row.innerHTML=`<button class="sheetName">${m.mapImage?'<img alt="">':''}<span><small>${labels}</small><br>${esc(m.name)}</span></button><button class="enterSheet">${isReference?'查看引用定位':'进入地图'} →</button>`
   if(m.mapImage){const url=URL.createObjectURL(m.mapImage);urls.push(url);row.querySelector('img').src=url}
   row.firstElementChild.onclick=()=>read(w.id,m.id,back,r.kind==='location'?'返回地点':'返回档案')
   row.lastElementChild.onclick=()=>Atlas.open(w.id,isReference?r.id:null,m.id,null,null,back)
   section.append(row)
  }
  area.querySelector('#prose').after(section)
 }
 function attach(r,back){
  const w=Archive.byId(r.worldId)
  const options=pages(w).filter(m=>m.location!==r.id).map(m=>{
   const place=Archive.byId(m.location)
   return `<option value="${m.id||'root'}">${esc(m.name)}${place?' · 当前属于 '+esc(place.name):''}</option>`
  }).join('')
  const box=popup('关联地图',`<form><p>所属地点 · ${esc(r.name)}</p><label>选择地图<select name="sheet"><option value="new">＋ 新建地图</option>${options}</select></label>
   <div id="uploadSheet"><label>地图名称<input name="title" maxlength="64" value="${esc(r.name)}地图"></label><input type="file" accept="image/png,image/jpeg,image/webp,image/gif"></div>
   <p id="changeOwner"></p><div class="bar"><button class="solid">确认关联</button></div></form>`)
  const sel=box.querySelector('select')
  const source=Atlas.imageSource(box.querySelector('[type=file]'),w.id)
  sel.onchange=()=>{
   box.querySelector('#uploadSheet').hidden=sel.value!=='new'
   const prev=Archive.byId(find(w,sel.value==='root'?null:sel.value)?.location)
   box.querySelector('#changeOwner').textContent=prev?'确认后地图将从「'+prev.name+'」转到此地点。':''
  }
  submit(box,w,async f=>{
   if(sel.value==='new'){
    const data=source(),title=f.get('title').trim()
    if(!title||!data.mapImage)throw Error('请填写地图名称并选择底图。')
    await checkImage(data.mapImage)
    return {...w,maps:[...(w.maps||[]),{...data,name:title,id:crypto.randomUUID(),location:r.id,parent:null,atlas:[]}]}
   }
   if(sel.value==='root')return {...w,mapInfo:{refs:[],...w.mapInfo,placeId:r.id}}
   return {...w,maps:w.maps.map(m=>m.id===sel.value?assign(m,r.id):m)}
  },back)
 }
 function detach(w,id){
  const clear=m=>({...m,atlas:(m.atlas||[]).filter(a=>a.target!==id)})
  return {...clear(w),mapInfo:w.mapInfo?.placeId===id?{...w.mapInfo,placeId:null}:w.mapInfo,maps:(w.maps||[]).map(m=>clear(m.location===id?loose(m):m)),updatedAt:new Date().toISOString()}
 }
 function popup(title,body){
  const box=document.createElement('dialog')
  box.className='decision mapFile'
  box.innerHTML='<button class="dismiss" aria-label="关闭">×</button><small>ATLAS　 /　 ARCHIVE</small><h3>'+esc(title)+'</h3>'+body+'<p role="alert"></p>'
  box.querySelector('.dismiss').onclick=()=>box.close()
  box.onclose=()=>box.remove()
  box.onkeydown=e=>e.stopPropagation()
  document.body.append(box);box.showModal()
  return box
 }
 function submit(box,w,action,done){
  box.querySelector('form').onsubmit=async e=>{
   e.preventDefault()
   const form=e.target
   if(form.inert)return
   try{
    if(Archive.byId(w.id)!==w)throw Error('地图已更新，请重新打开。')
    form.inert=true
    const next=layout(await action(new FormData(form)))
    if(!box.open)return
    await Archive.save(next);refresh(w.id);box.close();done?.()
   }catch(err){form.inert=false;box.querySelector('[role=alert]').textContent=err.message}
  }
 }
 function read(wid,id,back,backLabel='返回舆图'){
  const w=Archive.byId(wid),m=w&&find(w,id)
  if(!m)return Desk.route(3,wid)
  const info=m.info||{},place=Archive.byId(m.location)
  const refs=(info.refs||[]).map(Archive.byId).filter(r=>r?.worldId===wid)
  const parent=m.id&&m.location&&!m.unplaced&&find(w,m.parent)
  const link=r=>`<button class="wikiLink" data-related-id="${r.id}">${esc(Model.kinds[r.kind])}　${esc(r.name)} ↗</button>`
  Desk.context(3,wid)
  const area=Wiki.start(`<div class="bar actions mapArticle">
   <button id="articleBack">← ${back?backLabel:'返回百科'}</button>
   ${back&&backLabel==='返回舆图'?'<button id="articleIndex">设定百科</button>':'<button id="visitMap">进入地图</button>'}
   <button class="solid" id="editArticle">编辑档案</button></div>
   <div class="atlas article"><div class="margin"><small>ATLAS　/　${esc(w.displayNumber)}</small><p>${esc(w.name)}</p>
   <strong>地图档案</strong><p>${m.unassigned?'未归属地图':parent?'子地图':m.unplaced?'地点地图 · 尚未定位':'一级地图'}</p>
   ${parent?`<h3 class="rule">上级地图</h3><button class="wikiLink" id="parentArticle">${esc(parent.name)}</button>`:''}
   ${place?'<h3 class="rule">所属地点</h3>'+link(place):''}
   <h3 class="rule">关联档案　${pad(refs.length)}</h3>${refs.map(link).join('')||'—'}</div>
   <div class="paper"><small>设定百科　/　地图档案</small><h2 class="displayTitleDynamic">${esc(m.name)}</h2><small>${esc(info.tags||'')}</small>
   ${m.mapImage?'<img id="mapPlate" alt="地图底图">':''}
   <p class="abstract" style="white-space:pre-wrap">${esc(info.summary||'尚未填写地图设定。')}</p></div></div>`)
  const show=()=>read(wid,id,back,backLabel)
  if(m.mapImage){
   const url=URL.createObjectURL(m.mapImage)
   urls.push(url);area.querySelector('#mapPlate').src=url
  }
  const index=()=>Desk.route(3,wid)
  area.querySelector('#articleBack').onclick=back||index
  panel.querySelector('[data-return]').onclick=back||index
  if(back&&backLabel==='返回舆图')area.querySelector('#articleIndex').onclick=index
  else area.querySelector('#visitMap').onclick=()=>Atlas.open(wid,null,id,null,null,()=>{
   if(Archive.byId(wid)&&find(Archive.byId(wid),id))show()
   else index()
  })
  area.querySelector('#editArticle').onclick=()=>edit(wid,id,show,false,true)
  if(parent)area.querySelector('#parentArticle').onclick=()=>read(wid,parent.id,back)
  area.querySelectorAll('[data-related-id]').forEach(b=>b.onclick=()=>{
   const r=Archive.byId(b.dataset.relatedId)
   if(r.kind==='character')Characters.read(r,show)
   else Wiki.read(r,show)
  })
 }
 function edit(wid,id,done,rename=false,inside=false){
  const w=Archive.byId(wid),m=find(w,id)
  if(!m)return Desk.notify('地图已移入回收站')
  const info=m.info||{},refs=Catalog.all(wid).filter(r=>Catalog.isPage(r)||r.kind==='character')
  const owner=m.unassigned?'未归属地图':m.location?Catalog.get(m.location)?.name:'一级地图'
  const box=popup('地图档案',`<form><p>${esc(w.name)}　/　${esc(owner)}</p>
   <img alt="底图预览"><label>地图名称<input name="title" maxlength="64" required value="${esc(m.name)}"></label>
   ${selectPlace(w,m,"ownerPlace")}<label>地图设定<textarea name="summary" rows="4" placeholder="地理范围、时代与绘制说明">${esc(info.summary||'')}</textarea></label>
   <label>标签<input name="tags" value="${esc(info.tags||'')}"></label>
   <details ${info.refs?.length?'open':''}><summary>关联档案</summary><div class="mapRefs">${refs.map(r=>`<label><input type="checkbox" name="ref" value="${r.id}" ${info.refs?.includes(r.id)?'checked':''}>${Model.kinds[r.kind]} · ${esc(r.name)}</label>`).join('')||'本世界暂无可关联档案'}</div></details>
   <div class="bar">${inside?'<button type="button" id="cancelFile">← 返回</button>':'<button type="button" id="visitMap">进入地图</button>'}<button class="solid">保存档案</button></div></form>`)
  const img=box.querySelector('img')
  if(m.mapImage){img.src=URL.createObjectURL(m.mapImage);box.addEventListener('close',()=>URL.revokeObjectURL(img.src))}else img.remove()
  if(rename)box.querySelector('[name=title]').select()
  if(inside)box.querySelector('#cancelFile').onclick=()=>box.close()
  else box.querySelector('#visitMap').onclick=()=>{box.close();if(done)done(id);else Atlas.open(wid,null,id)}
  submit(box,w,f=>{
   const title=f.get('title').trim()
   if(!title)throw Error('请填写地图名称')
   const data={summary:f.get('summary'),tags:f.get('tags'),refs:[...f.getAll('ref'),...(info.refs||[]).filter(k=>!Archive.byId(k))]}
   return id?{...w,maps:w.maps.map(t=>t.id===id?{...assign(t,f.get('placeId')),name:title,info:data}:t)}:{...w,mapName:title,mapInfo:{...data,placeId:f.get('placeId')||null}}
  },done||(()=>Desk.route(3,wid)))
 }
 function remove(wid,id,done){
  const w=Archive.byId(wid),m=find(w,id)
  if(!m)return
  const ids=new Set([id])
  for(const t of w.maps||[])if(t.location&&!t.unplaced&&ids.has(t.parent))ids.add(t.id)
  const box=popup('删除「'+m.name+'」？',`<form><p>底图和标记将移入回收站。地点、阵营和原素材保留。</p>
  ${ids.size>1?`<label><input type="radio" name="mode" value="all">一并回收 ${ids.size-1} 张子地图</label><label><input type="radio" name="mode" value="keep" checked>保留子地图，保留原所属地点</label>`:''}
  <div class="bar"><button class="solid">移入回收站</button></div></form>`)
  submit(box,w,f=>{
   const keep=f.get('mode')==='keep'
   const group={id:crypto.randomUUID(),items:pages(w).filter(t=>keep?t.id===id:ids.has(t.id))}
   const next={...w,mapBin:[...(w.mapBin||[]),group],maps:(w.maps||[]).filter(t=>keep?t.id!==id:!ids.has(t.id))}
   if(!id){for(const k of ['mapImage','mapAssetId','mapName','mapInfo'])delete next[k];next.atlas=[]}
   return next
  },()=>done(ids))
 }
 function bin(){
  return worlds.flatMap(w=>(w.mapBin||[]).map(g=>`<div class="binRow"><small>图</small><div><small>地图档案 · ${esc(w.name)} · ${g.items.length} 张</small><div>${esc(g.items[0].name)}</div></div><button onclick="MapFiles.undo('${w.id}','${g.id}')">恢复</button><button onclick="MapFiles.undo('${w.id}','${g.id}',true)">永久删除</button></div>`)).join('')
 }
 async function undo(wid,key,purge=false){
  if(purge&&!await Desk.confirmBox('永久删除这组地图、底图及其标记？此操作不可撤销。'))return
  const w=Archive.byId(wid),g=w.mapBin.find(g=>g.id===key)
  const next={...w,maps:[...(w.maps||[])],mapBin:w.mapBin.filter(g=>g.id!==key)}
  let replaced=null
  if(!purge)for(const old of g.items){
   let t={...old,atlas:old.atlas.filter(a=>['location','organization','character','event'].includes(Catalog.get(a.target)?.kind))}
   if(!Catalog.get(t.mapAssetId))delete t.mapAssetId
   if(!t.id){
    if(t.info?.placeId&&Catalog.get(t.info.placeId)?.kind!=='location')t.info={...t.info,placeId:null}
    if(!w.mapImage){Object.assign(next,{mapImage:t.mapImage,mapName:t.name,mapAssetId:t.mapAssetId,mapInfo:t.info,atlas:t.atlas});continue}
    replaced=crypto.randomUUID();t=loose({...t,id:replaced})
   }else if(t.location){
    if(!t.parent&&replaced)t.parent=replaced
    if(Catalog.get(t.location)?.kind!=='location')t=loose(t)
   }
   next.maps.push(t)
  }
  try{await Archive.save(layout(next));refresh(wid);Desk.utility(4)}catch(e){Desk.notify(e.message)}
 }
 return {layout,isPrimary,primaryPin,checkPins,selectPlace,assign,gallery,read,name,pages,loose,edit,remove,detach,bin,undo}
})()
