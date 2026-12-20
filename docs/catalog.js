const Catalog=(()=>{
  const fields={
    entry:[],
    location:'所属地区 地点类型 地理环境 气候 建筑风格 历史背景'.split(' '),
    organization:'所属国家 组织类型 成立时间 组织目标 组织结构'.split(' '),
    event:'发生时间 结束时间 事件类型 事件起因 经过 结果 后续影响'.split(' ')
  }
  const kinds=Object.keys(fields)
  const statuses=['已确定','暂定','待补充','存在矛盾','平行版本','已废弃']
  const defaults='世界基础设定 历史与纪年 地理环境 国家与地区 组织与势力 社会制度 宗教与文化 科技体系 特殊能力 生物与种族 物品与道具 专有名词 其他设定'.split(' ')
  const isPage=r=>kinds.includes(r?.kind)
  const all=w=>Archive.active().filter(r=>r.worldId===w)
  const get=id=>Archive.byId(id)
  const targets=r=>all(r.worldId).filter(x=>x.id!==r.id&&(isPage(x)||x.kind==='character'))
  const visit=(doc,fn)=>{if(doc){fn(doc);doc.content?.forEach(n=>visit(n,fn))}}
  function links(r){
    const refs=new Set((r.links||[]).map(x=>x.target))
    visit(r.doc,n=>{if(n.type==='reference')refs.add(n.attrs.id)})
    return refs
  }
  const back=r=>targets(r).filter(x=>Characters.refs(x,r.id))
  function remap(r,map){
    if(r.origins)r.origins=r.origins.map(o=>({...o,id:map.get(o.id)||null}))
    if(r.mapAssetId)r.mapAssetId=map.get(r.mapAssetId)||null
    if(r.kind==='world'){
      for(const m of [r,...(r.maps||[]),...(r.mapBin||[]).flatMap(g=>g.items)]){
        const info=m===r?r.mapInfo:m.info
        if(info?.placeId)info.placeId=map.get(info.placeId)||null
        if(info?.refs)info.refs=info.refs.map(id=>map.get(id)).filter(Boolean)
      }
    }
    if(r.maps){
      const pages=new Map(r.maps.map(m=>[m.id,crypto.randomUUID()]))
      for(const g of r.mapBin||[]){
        g.id=crypto.randomUUID()
        for(const t of g.items)if(t.id)pages.set(t.id,crypto.randomUUID())
      }
      for(const g of r.mapBin||[])for(const t of g.items){
        t.id=pages.get(t.id)||null;t.parent=pages.get(t.parent)||null;t.location=map.get(t.location)||null;t.mapAssetId=map.get(t.mapAssetId)||null
        t.atlas=t.atlas.filter(a=>map.has(a.target)).map(a=>({...a,target:map.get(a.target)}))
      }
      r.maps=r.maps.map(m=>({...m,mapAssetId:map.get(m.mapAssetId)||null,id:pages.get(m.id),parent:pages.get(m.parent)||null,location:map.get(m.location)||null,atlas:m.atlas.map(a=>({...a,id:crypto.randomUUID(),target:map.get(a.target)}))}))
    }
    if(r.atlas)r.atlas=r.atlas.map(m=>({...m,id:crypto.randomUUID(),target:map.get(m.target)}))
    if(r.categoryId)r.categoryId=map.get(r.categoryId)
    if(r.parentId)r.parentId=map.get(r.parentId)
    if(r.links)r.links=r.links.map(l=>({...l,target:map.get(l.target)}))
    if(r.doc){
      r.doc=structuredClone(r.doc)
      visit(r.doc,n=>{if(n.type==='reference')n.attrs.id=map.get(n.attrs.id)})
    }
  }
  function validate(r,ids,invalid){
    function category(id){
      const c=ids.get(id)
      if(c?.kind!=='category'||c.worldId!==r.worldId)invalid()
      return c
    }
    if(r.kind==='category'){
      const seen=new Set()
      for(let c=r;c;c=c.parentId?category(c.parentId):null){
        if(seen.has(c.id))invalid()
        seen.add(c.id)
      }
      return
    }
    if(r.kind==='chapter'&&r.doc){
      const media=new Set((r.photos||[]).map(p=>p.id))
      if(r.doc.type!=='doc')invalid()
      visit(r.doc,n=>{
        if(n.type==='illustration'&&!media.has(n.attrs.id))invalid()
        for(const mark of n.marks||[])if(mark.type==='link'&&!/^https?:\/\//i.test(mark.attrs.href))invalid()
      })
      checkDocument(r.doc)
    }
    if(!isPage(r))return
    Collections.validate(r)
    if(r.categoryId)category(r.categoryId)
    if(r.status&&!statuses.includes(r.status))invalid()
    if(!Array.isArray(r.links||[])||!Array.isArray(r.photos||[])||!Array.isArray(r.extra||[]))invalid()
    const pictures=new Set()
    for(const p of r.photos||[]){
      if(typeof p.id!=='string'||pictures.has(p.id)||!(p.blob instanceof Blob)||!/^image\/(jpeg|png|webp|gif)$/.test(p.blob.type))invalid()
      pictures.add(p.id)
    }
    for(const l of r.links||[])if(typeof l.label!=='string')invalid()
    for(const f of r.extra||[])if(typeof f.name!=='string'||typeof f.value!=='string')invalid()
    if(r.doc){
      if(r.doc.type!=='doc')invalid()
      visit(r.doc,n=>{
        if(n.type==='illustration'&&!pictures.has(n.attrs.id))invalid()
        for(const mark of n.marks||[])if(mark.type==='link'&&!/^https?:\/\//i.test(mark.attrs.href))invalid()
      })
      checkDocument(r.doc)
    }
    for(const id of links(r)){
      const t=ids.get(id)
      if(!t||t.id===r.id||t.worldId!==r.worldId||!(isPage(t)||t.kind==='character'))invalid()
    }
  }
  async function init(w){
    if(!Archive.all().some(x=>x.worldId===w&&x.kind==='category')){
      await Archive.batch(defaults.map((name,i)=>({...Model.create('category',name,w),order:i})))
    }
  }
  function text(doc){
    let result=''
    visit(doc,n=>{if(n.type==='text')result+=n.text;if(n.type==='reference')result+=get(n.attrs.id)?.name||'';if(['paragraph','heading'].includes(n.type))result+='\n'})
    return result.trim()
  }
  function match(r,q){
    return [r.name,r.alias,r.tags,r.summary,r.notes,Collections.describe(r),r.doc?text(r.doc):r.body,...(r.extra||[]).map(f=>f.value)].join(' ').toLowerCase().includes(q.trim().toLowerCase())
  }
  return {statuses,fields,kinds,isPage,links,back,targets,validate,remap,init,all,get,visit,text,match}
})()
