const Archive=(()=>{
  let records=[]
  let indexed,visible,lookup
  function index(){
    if(indexed===records)return
    const worlds=new Set(records.filter(r=>r.kind==='world'&&!r.deleted).map(r=>r.id))
    visible=records.filter(r=>!r.deleted&&(r.kind==='world'||['idea','asset'].includes(r.kind)&&r.worldId===null||worlds.has(r.worldId)))
    lookup=new Map(visible.map(r=>[r.id,r]))
    indexed=records
  }
  function active(){index();return visible.slice()}
  function byId(id){index();return lookup.get(id)}
  async function init(){ const rows=await Store.init()
    const changes=Model.migrate(rows)
    records=Model.validate(rows)
    if(changes.length)await Store.commit(changes)
    await gather()
  }
  async function gather(){
    const additions=await MediaPool.collect(records,records)
    if(additions.length)await batch(additions)
  }
  async function save(record){
    await batch([{...record,updatedAt:new Date().toISOString()}])
  }
  async function batch(rows){
    const before=records
    const next=new Map(records.map(x=>[x.id,x]))
    const changed=new Map(rows.map(r=>[r.id,r]))
    for(const r of rows)next.set(r.id,r)
    for(const r of rows)if(r.kind==='asset'&&r.deleted){
      for(const old of next.values())if(old.assetIds?.includes(r.id)){
       const copy=MediaPool.detach(old,r)
       next.set(copy.id,copy);changed.set(copy.id,copy)
      }
    }
    if(rows.some(r=>r.kind!=='asset'&&!r.deleted&&(r.cover||r.emblem||r.photos?.length||r.maps?.length||r.mapImage))){
      for(const a of await MediaPool.collect([...next.values()],rows)){
        changed.set(a.id,a);next.set(a.id,a)
      }
    }
    const all=Model.validate([...next.values()])
    if(records!==before)throw Error('资料已变动，请重新保存。')
    await Store.commit([...changed.values()])
    records=all
  }
  const mapPages=w=>MapFiles.pages(w)
  function stats(world){
    const children=active().filter(r=>r.worldId===world.id)
    return {counts:['character','entry','event','asset'].map(k=>[k==="entry"?"设定":Model.kinds[k],children.filter(r=>r.kind===k).length+(k==="entry"?mapPages(world).length:0)]),
      recent:[world,...children.filter(x=>x.kind!=='category')].sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)).slice(0,5)}
  }
  function merge(incoming){
    const all=records.slice(), mapping=new Map()
    const loose=incoming.filter(x=>['idea','asset'].includes(x.kind)&&x.worldId===null)
    for(const r of loose){
      const local=records.find(x=>x.id===r.id)
      mapping.set(r.id,local&&(local.updatedAt!==r.updatedAt||local.deleted!==r.deleted)?crypto.randomUUID():r.id)
    }
    for(const r of loose){
      const local=records.find(x=>x.id===r.id)
      if(local&&local.updatedAt===r.updatedAt&&local.deleted===r.deleted)continue
      const copy={...r,id:mapping.get(r.id)}
      if(r.origins)copy.origins=r.origins.map(o=>({...o,id:mapping.get(o.id)||o.id}))
      all.push(copy)
    }
    // A changed backup is kept as a separate world, including all its children.
    for(const w of incoming.filter(r=>r.kind==='world')){
      const group=incoming.filter(r=>r.id===w.id||r.worldId===w.id)
      if(group.every(r=>records.some(x=>x.id===r.id&&x.updatedAt===r.updatedAt&&x.deleted===r.deleted)))continue
      for(const r of group) mapping.set(r.id,records.some(x=>x.id===r.id)?crypto.randomUUID():r.id)
      for(const r of group){
        const copy={...r,id:mapping.get(r.id),worldId:mapping.get(r.worldId)||null}
        if(r.assetIds)copy.assetIds=r.assetIds.map(id=>mapping.get(id))
        if(r.coverAsset)copy.coverAsset=mapping.get(r.coverAsset)
        if(r.draftId)copy.draftId=mapping.get(r.draftId)
        Catalog.remap(copy,mapping)
        if(r.relations)copy.relations=r.relations.map(x=>({...x,target:mapping.get(x.target)}))
        if(r.fields)copy.fields=r.fields.map(f=>f.type==='link'&&f.value?{...f,value:mapping.get(f.value)}:f)
        if(r.kind==='world'&&!r.deleted&&all.some(x=>x.kind==='world'&&!x.deleted&&x.displayNumber===r.displayNumber))Model.assign(copy,Model.code(all))
        all.push(copy)
      }
    }
    return Model.validate(all)
  }
  async function restore(incoming,replace){
    Model.migrate(incoming);Model.validate(incoming)
    const before=records
    const roots=incoming.filter(r=>!r.worldId)
    const ids=new Set(roots.map(r=>r.id))
    if(!roots.length)throw Error('备份中没有可恢复的档案。')
    let result
    if(replace){
      const other=records.filter(r=>!ids.has(r.worldId||r.id))
      const taken=other.slice()
      for(const r of incoming){
        if(r.kind==='world'&&!r.deleted&&taken.some(w=>w.kind==='world'&&!w.deleted&&w.displayNumber===r.displayNumber))Model.assign(r,Model.code(taken))
        taken.push(r)
      }
      result=Model.validate(taken)
      await Store.commit(incoming,false,records.filter(r=>ids.has(r.worldId||r.id)).map(r=>r.id))
    }else{
      const fresh=[]
      for(const root of roots){
        const group=incoming.filter(r=>(r.worldId||r.id)===root.id)
        const stamp=group.map(r=>[r.id,r.updatedAt,r.deleted].join('/')).sort().join('|')
        const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(stamp))
        const origin=Array.from(new Uint8Array(bytes)).join('-')
        if(records.some(r=>r.importOrigin===origin))continue
        fresh.push(...group.map(r=>r===root?{...r,importOrigin:origin}:r))
      }
      if(records!==before)throw Error('档案已变化，请重新导入。')
      result=merge(fresh)
      if(result.length===records.length)return false
      await Store.commit(result.slice(records.length))
    }
    records=result
    await gather()
    return true
  }
  async function duplicate(w){
    const source=active().filter(x=>x.id===w.id||x.worldId===w.id)
    const map=new Map(source.map(r=>[r.id,crypto.randomUUID()]))
    // Also copy archived children so references to trashed objects remain recoverable.
    for(const x of records.filter(x=>x.worldId===w.id&&x.deleted)){source.push(x);map.set(x.id,crypto.randomUUID())}
    const copies=structuredClone(source).map(r=>{
      delete r.importOrigin;r.id=map.get(r.id);r.worldId=map.get(r.worldId)||null
      r.createdAt=r.updatedAt=new Date().toISOString()
      if(r.kind==='world'){r.name+=' · 副本';Model.assign(r,Model.code(records))}
      Catalog.remap(r,map)
      if(r.assetIds)r.assetIds=r.assetIds.map(id=>map.get(id))
      if(r.coverAsset)r.coverAsset=map.get(r.coverAsset)
      if(r.draftId)r.draftId=map.get(r.draftId)
      for(const l of r.relations||[])l.target=map.get(l.target)
      for(const f of r.fields||[])if(f.type==='link'&&f.value)f.value=map.get(f.value)
      return r
    })
    await batch(copies)
    return map.get(w.id)
  }
  function purgePlan(ids){
    const snapshot=records
    const removed=new Map(records.filter(r=>ids.has(r.id)&&r.deleted).map(r=>[r.id,r]))
    if(removed.size!==ids.size||!removed.size)throw Error('回收站已变化，请重新选择。')
    for(const r of records)if(removed.has(r.worldId))removed.set(r.id,r)
    const changes=[],keep=[]
    const clean=pins=>pins.filter(m=>!removed.has(m.target))
    for(const old of records){
      if(removed.has(old.id))continue
      let r={...old}
      for(const a of removed.values())if(a.kind==='asset'){
        if(r.assetIds?.includes(a.id))r=MediaPool.detach(r,a)
        if(a.digest&&a.origins?.some(o=>o.id===r.id))r.dismissedMedia=[...new Set([...(r.dismissedMedia||[]),a.digest])]
      }
      for(const key of ['parentId','categoryId','coverAsset','draftId'])if(removed.has(r[key]))delete r[key]
      for(const key of ['links','relations','atlas','assetIds']){
        const arr=r[key]
        if(!Array.isArray(arr))continue
        const next=key==='assetIds'?arr.filter(id=>!removed.has(id)):clean(arr)
        if(next.length!==arr.length)r[key]=next
      }
      if(r.maps?.some(m=>removed.has(m.location)||m.atlas.some(a=>removed.has(a.target))))
        r.maps=r.maps.map(m=>({...m,...(removed.has(m.location)?MapFiles.loose(m):{}),atlas:clean(m.atlas)}))
      if(removed.has(r.mapAssetId))delete r.mapAssetId
      if(r.maps?.some(m=>removed.has(m.mapAssetId)))r.maps=r.maps.map(m=>removed.has(m.mapAssetId)?{...m,mapAssetId:null}:m)
      const broken=f=>f.type==='link'&&removed.has(f.value)
      if(r.fields?.some(broken))r.fields=r.fields.map(f=>broken(f)?{...f,value:''}:f)
      if(r.doc){
        let affected=false
        Catalog.visit(r.doc,n=>{if(n.type==='reference'&&removed.has(n.attrs.id))affected=true})
        if(affected){
          r.doc=structuredClone(r.doc)
          Catalog.visit(r.doc,n=>{
            if(n.type==='reference'&&removed.has(n.attrs.id)){
              n.type='text';n.text=removed.get(n.attrs.id).name;delete n.attrs
            }
          })
        }
      }
      if(r.dismissedMedia!==old.dismissedMedia||Object.keys(old).some(k=>old[k]!==r[k])){
        r.updatedAt=new Date().toISOString()
        changes.push(r);keep.push(r)
      }else keep.push(old)
    }
    Model.validate(keep)
    return {total:removed.size,affected:changes.length,async apply(){
      if(snapshot!==records)throw Error('档案已变化，请重新选择。')
      await Store.commit(changes,false,[...removed.keys()])
      records=keep
    }}
  }
  return {byId,purgePlan,mapPages,duplicate,init,save,batch,active,stats,restore,all:()=>records.slice()}
})()
