const MediaPool=(()=>{
 const cache=new WeakMap()
 async function fingerprint(blob){
  if(!cache.has(blob)){
   const bytes=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())
   cache.set(blob,Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join(''))
  }
  return cache.get(blob)
 }
 function* images(r){
  for(const [key,label] of Object.entries(Model.images))if(r[key] instanceof Blob)yield [r[key],key==='cover'&&r.kind!=='world'?'封面':label]
  for(const photo of r.photos||[])if(photo.blob instanceof Blob)yield [photo.blob,photo.caption||photo.type||'正文插图']
  for(const m of r.maps||[])if(m.mapImage)yield [m.mapImage,'地图 · '+m.name]
 }
 async function collect(all,changed){
  const assets=new Map(),updates=new Map()
  const live=new Set(all.filter(r=>r.kind==='world'&&!r.deleted).map(r=>r.id))
  for(const a of all)if(a.kind==='asset'){
   const key=a.worldId+':'+(a.digest||await fingerprint(a.cover))
   if(!a.deleted||!assets.has(key))assets.set(key,a)
  }
  for(const r of changed){
   if(r.kind==='asset'||r.deleted)continue
   const w=r.kind==='world'?r.id:r.worldId
   if(w&&!live.has(w))continue
   for(const [blob,slot] of images(r)){
    const digest=await fingerprint(blob),key=w+':'+digest
    let asset=assets.get(key)
    if(asset?.deleted||r.dismissedMedia?.includes(digest))continue
    const source={id:r.id,kind:r.kind,slot,name:r.name}
    if(!asset){
     asset={...Model.create('asset',blob.name||r.name+' · '+slot,w),cover:blob,folder:'自动归集',category:'其他图片',digest,origins:[source]}
    }else{
     if(asset.origins?.some(o=>o.id===r.id&&o.slot===slot))continue
     asset={...asset,digest,origins:[...(asset.origins||[]),source]}
    }
    assets.set(key,asset);updates.set(asset.id,asset)
   }
  }
  return [...updates.values()]
 }
 function detach(record,asset){
  const r={...record,assetIds:record.assetIds.filter(id=>id!==asset.id)}
  const main=r.coverAsset===asset.id
  if(main){
   delete r.coverAsset
   if(r.cover&&r.cover!==asset.cover)r.photos=[...(r.photos||[]),{id:crypto.randomUUID(),blob:r.cover,gallery:true,caption:'原封面',type:'参考图'}]
   r.cover=asset.cover
  }
  if(r.kind!=='world'){
   r.photos=[...(r.photos||[]).map(p=>main?{...p,main:false}:p),{id:crypto.randomUUID(),blob:asset.cover,main,gallery:true,caption:asset.name,type:asset.category||'参考图'}]
  }
  return r
 }
 function sources(a){
  return (a.origins||[]).map(o=>{
   const obj=Archive.byId(o.id)
   const line=esc([Model.kinds[o.kind],obj?.name||o.name,o.slot].join(' · '))
   return obj?`<button type="button" class="refRow" data-source="${obj.id}">${line} →</button>`:`<p>${line} · 原档案已移除</p>`
  }).join('')
 }
 function pick(select){
  const box=Manuscript.dialog('从素材档案选择','<input type="search" placeholder="搜索图片、世界、标签或文件夹"><div class="mediaGrid"></div><div class="bar"><button data-enlarge disabled>预览原图</button><button class="solid" disabled>确认使用</button></div>')
  box.classList.add('mediaDialog')
  const rows=Archive.active().filter(a=>a.kind==='asset')
  const grid=box.querySelector('.mediaGrid'),ok=box.querySelector('.solid'),preview=box.querySelector('[data-enlarge]'),input=box.querySelector('input')
  const urls=new Map()
  let current
  function draw(){
   current=null;ok.disabled=preview.disabled=true
   grid.innerHTML=rows.filter(a=>[a.name,a.folder,a.category,a.tags,Archive.byId(a.worldId)?.name].join(' ').toLowerCase().includes(input.value.toLowerCase().trim())).map(a=>{
    if(!urls.has(a.id))urls.set(a.id,URL.createObjectURL(a.cover))
    return `<button data-pick="${a.id}"><img loading="lazy" src="${urls.get(a.id)}">${esc(a.name)}<small>${esc(a.folder||a.category||'未分类')}</small></button>`
   }).join('')||'<p>暂无匹配素材</p>'
  }
  grid.onclick=e=>{
   const b=e.target.closest('[data-pick]');if(!b)return
   current=rows.find(a=>a.id===b.dataset.pick)
   grid.querySelector('[aria-pressed]')?.removeAttribute('aria-pressed')
   b.setAttribute('aria-pressed','true');ok.disabled=preview.disabled=false
  }
  preview.onclick=()=>Characters.preview([{blob:current.cover,type:current.category,caption:current.name}],0)
  ok.onclick=()=>{box.close();select(current)}
  box.addEventListener('close',()=>urls.forEach(url=>URL.revokeObjectURL(url)))
  input.oninput=draw;draw();input.focus()
 }
 function connect(input,anchor=input){
  if(!input||input.dataset.mediaBound)return
  input.dataset.mediaBound='1'
  const b=document.createElement('button');b.type='button';b.className='pickMedia';b.textContent='从素材档案选择'
  const label=anchor.closest('label')||anchor
  label.after(b)
  b.onclick=e=>{e.stopPropagation();pick(a=>{
   const transfer=new DataTransfer()
   transfer.items.add(new File([a.cover],a.name,{type:a.cover.type}))
   input.files=transfer.files;input.dispatchEvent(new Event('change',{bubbles:true}))
   if(b.isConnected)b.textContent='换一张 · '+a.name
  })}
 }
 function observe(){
  const watch=new MutationObserver(changes=>{
   for(const change of changes)for(const el of change.addedNodes)if(el.nodeType===1){
    for(const input of [el,...el.querySelectorAll('input[type=file]')]){
     if(!input.matches('input[type=file][accept*="image"]')||input.closest('.writingDialog,#uploadSheet,.newAtlas')||['atlasImage','insertImage','newImage','replaceImage'].includes(input.id))continue
     if(!input.closest('#batch')&&input.closest('#panel')&&!input.closest('.atlasGate')&&!input.closest('form')?.querySelector('[name=license]'))connect(input)
    }
   }
  })
  watch.observe(panel,{subtree:true,childList:true})
 }
 async function avatar(){
  const data=JSON.parse(localStorage.profile||'{}').avatar
  if(!data?.startsWith('data:image/png;base64,'))return
  const cover=new Blob([Uint8Array.from(atob(data.split(',')[1]),c=>c.charCodeAt(0))],{type:'image/png'})
  const digest=await fingerprint(cover)
  if(localStorage.archivedAvatar===digest)return
  for(const a of Archive.all())if(a.kind==='asset'&&await fingerprint(a.cover)===digest){
    localStorage.archivedAvatar=digest;return
  }
  await checkImage(cover)
  await Archive.save({...Model.create('asset','个人头像'),cover,digest,folder:'自动归集',source:'个人设置 · 头像'})
  localStorage.archivedAvatar=digest
 }
 return {avatar,collect,pick,connect,sources,observe,detach,fingerprint}
})()
