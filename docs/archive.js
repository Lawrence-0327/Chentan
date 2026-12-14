const Archive=(()=>{
  let records=[]
  const active=()=>records.filter(r=>!r.deleted && (r.kind==='world'||r.kind==='idea'&&r.worldId===null||records.some(w=>w.id===r.worldId&&!w.deleted)))
  async function init(){ const rows=await Store.init()
    const changes=Model.migrate(rows)
    records=Model.validate(rows)
    if(changes.length)await Store.commit(changes) }
  async function save(record){
    const next={...record,updatedAt:new Date().toISOString()}
    const all=records.some(r=>r.id===next.id)? records.map(r=>r.id===next.id?next:r):[...records,next]
    Model.validate(all)
    await Store.commit([next])
    records=all
  }
  async function batch(rows){
    const next=new Map(records.map(x=>[x.id,x]))
    for(const r of rows)next.set(r.id,r)
    const all=Model.validate([...next.values()])
    await Store.commit(rows)
    records=all
  }
  function stats(world){
    const children=active().filter(r=>r.worldId===world.id)
    return {counts:['character','entry','event','asset'].map(k=>[Model.kinds[k],children.filter(r=>r.kind===k).length]),
      recent:[world,...children.filter(x=>x.kind!=='category')].sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)).slice(0,5)}
  }
  function merge(incoming){
    const all=records.slice(), mapping=new Map()
    for(const r of incoming.filter(x=>x.kind==='idea'&&x.worldId===null)){
      const local=records.find(x=>x.id===r.id)
      if(local&&local.updatedAt===r.updatedAt&&local.deleted===r.deleted)continue
      all.push(local?{...r,id:crypto.randomUUID()}:r)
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
    const result=replace?incoming:merge(incoming)
    await Store.commit(replace?result:result.slice(records.length),replace)
    records=result
  }
  async function duplicate(w){
    const source=active().filter(x=>x.id===w.id||x.worldId===w.id)
    const map=new Map(source.map(r=>[r.id,crypto.randomUUID()]))
    // Also copy archived children so references to trashed objects remain recoverable.
    for(const x of records.filter(x=>x.worldId===w.id&&x.deleted)){source.push(x);map.set(x.id,crypto.randomUUID())}
    const copies=structuredClone(source).map(r=>{
      r.id=map.get(r.id);r.worldId=map.get(r.worldId)||null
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
  return {duplicate,init,save,batch,active,stats,restore,all:()=>records.slice()}
})()
