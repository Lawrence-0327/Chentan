const Model = (() => {
  const schema = 1
  const fields = {name:'世界名称', code:'世界编号', english:'英文名称', body:'世界简介', genre:'世界类型', theme:'核心主题', era:'时代背景', tags:'自定义标签', status:'创作状态', visual:'世界视觉主题'}
  const images = {cover:'世界封面', emblem:'世界代表图',mapImage:'世界舆图底图'}
  const kinds = {world:'世界', character:'角色',template:'角色模板', entry:'设定', category:'分类', location:'地点', organization:'组织', event:'事件', asset:'素材',idea:'灵感',chapter:'章节'}
  function create(kind, name, worldId=null) {
    const now = new Date().toISOString()
    return {id:crypto.randomUUID(), kind, worldId, name, body:'', createdAt:now, updatedAt:now, deleted:false}
  }
  function number(raw){
    const n=String(raw??'').trim().replace(/^W\s*[-–—]?\s*/i,'')
    if(!/^\d+$/.test(n)||/^0+$/.test(n))return ''
    return n.replace(/^0+/,'').padStart(3,'0')
  }
  function code(records){
    const taken=new Set(records.filter(r=>r.kind==='world'&&!r.deleted).map(r=>number(r.displayNumber??r.code)))
    let n=1
    while(taken.has(number(n)))n++
    return number(n)
  }
  function assign(r,input){
    const n=number(input)
    if(!n)throw Error('请输入大于零的整数编号。')
    r.displayNumber=n
    r.code='W–'+n
    return r
  }
  // Reserve all valid numbers first, so a legacy collision never shifts another valid number.
  function migrate(records){
    const taken=new Set(),pending=[],changes=[]
    for(const w of records.filter(x=>x.kind==='world')){
      const n=number(w.displayNumber??w.code)
      if(!n&&w.displayNumber!=null)throw Error('世界编号无效。')
      if(!n||!w.deleted&&taken.has(n)){pending.push(w);continue}
      if(!w.deleted)taken.add(n)
      if(w.displayNumber!==n||w.code!=='W–'+n){
        if(w.code&&w.code!=='W–'+n)w.legacyCode??=w.code
        changes.push(assign(w,n))
      }
    }
    let i=1
    for(const w of pending){
      while(taken.has(number(i)))i++
      w.legacyCode??=w.code
      changes.push(assign(w,i))
      if(!w.deleted)taken.add(number(i))
    }
    return changes
  }
  function validate(records) {
    const invalid=()=>{throw Error('档案结构、编号、图片或所属世界无效。')}
    if(!Array.isArray(records)) invalid()
    const ids=new Map(), codes=new Set()
    for(const r of records) {
      if(!r || !Object.hasOwn(kinds,r.kind) || typeof r.id!=='string' || !/^[a-f0-9-]{36}$/.test(r.id) || ids.has(r.id)
          || typeof r.name!=='string' || !r.name.trim() || typeof r.body!=='string' || typeof r.deleted!=='boolean'
          || ![r.createdAt,r.updatedAt].every(v=>typeof v==='string' && Number.isFinite(Date.parse(v)))) invalid()
      ids.set(r.id,r)
      if(Object.keys(fields).some(k=>k in r && typeof r[k]!=='string')) invalid()
      for(const k of Object.keys(images)) if(k in r && (!(r[k] instanceof Blob) || !/^image\/(jpeg|png|webp|gif)$/.test(r[k].type))) invalid()
      if(r.kind==='world'){
        const n=number(r.displayNumber??r.code)
        if(r.worldId!==null||!n||!r.deleted&&codes.has(n))invalid()
        if(!r.deleted)codes.add(n)
      }
    }
    for(const r of records) if(r.kind!=='world' && !(['idea','asset'].includes(r.kind)&&r.worldId===null) && ids.get(r.worldId)?.kind!=='world') invalid()
    for(const r of records){
      if(r.kind==='world'){
        const uid=id=>typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id)
        if(r.mapBin!==undefined&&!Array.isArray(r.mapBin))invalid()
        for(const g of r.mapBin||[]){
          if(!uid(g?.id)||!Array.isArray(g.items)||!g.items.length)invalid()
          for(const m of g.items){
            if(!m||m.id!==null&&!uid(m.id)||typeof m.name!=='string'||!Array.isArray(m.atlas)||m.mapImage&&!(m.mapImage instanceof Blob))invalid()
            // The bin is an historical snapshot: its target may have been
            // deleted; it is checked again if the map is restored.
            if(m.atlas.some(a=>a?.role!==undefined&&!['primary','reference'].includes(a.role)))invalid()
          }
        }
        for(const info of [r.mapInfo,...(r.maps||[]).map(m=>m.info)])if(info&&(!Array.isArray(info.refs)||!info.refs.every(uid)))invalid()
      }
      if(r.maps!==undefined){
        if(r.kind!=='world'||!Array.isArray(r.maps))invalid()
        const seen=new Set([null])
        for(const page of r.maps){
          if(!page||typeof page.id!=='string'||!/^[a-f0-9-]{36}$/.test(page.id)||seen.has(page.id)||!seen.has(page.parent)||typeof page.name!=='string'||!page.name.trim()||!Array.isArray(page.atlas))invalid()
          if(page.location!==null&&(ids.get(page.location)?.kind!=='location'||ids.get(page.location).worldId!==r.id))invalid()
          if(page.mapImage&&(!(page.mapImage instanceof Blob)||!/^image\/(jpeg|png|webp|gif)$/.test(page.mapImage.type)))invalid()
          seen.add(page.id)
        }
      }
      for(const sheet of [r,...(r.maps||[])])if(sheet.atlas!==undefined){
        if(r.kind!=='world'||!Array.isArray(sheet.atlas))invalid()
        for(const m of sheet.atlas){
          const t=ids.get(m.target)
          if(!t||t.worldId!==r.id||!['character','event','location','organization'].includes(t.kind)||!/^[a-f0-9-]{36}$/.test(m.id)||!Array.isArray(m.points)||!m.points.length||m.points.some(p=>!Array.isArray(p)||p.length!==2||p.some(v=>!Number.isFinite(v)||v<0||v>100)))invalid()
          if(m.role!==undefined&&!['primary','reference'].includes(m.role))invalid()
          if(m.role==='reference'&&(!['location','organization'].includes(t.kind)||m.points.length!==1))invalid()
        }
      }
      if(r.kind==='world')MapFiles.checkPins(r,id=>ids.get(id))
      if(r.kind==='asset'&&!r.cover)invalid()
      if(r.kind==='idea'){
        if(!Array.isArray(r.photos||[])||(r.photos||[]).some(p=>!(p.blob instanceof Blob)||!/^image\/(png|jpeg|gif|webp)$/.test(p.blob.type)))invalid()
        if(r.draftId){
          const draft=ids.get(r.draftId)
          if(!draft||draft.worldId!==r.worldId||!['character','chapter',...Catalog.kinds].includes(draft.kind))invalid()
        }
      }
      if(r.assetIds!==undefined||r.coverAsset){
        if(!Array.isArray(r.assetIds)||new Set(r.assetIds).size!==r.assetIds.length||r.coverAsset&&!r.assetIds.includes(r.coverAsset))invalid()
        for(const id of r.assetIds){
          const a=ids.get(id)
          if(a?.kind!=='asset'||a.worldId!==(r.kind==='world'?r.id:r.worldId))invalid()
        }
      }
      if(r.kind==='chapter'&&r.parentId){
        const seen=new Set([r.id])
        for(let id=r.parentId;id;){
          const p=ids.get(id)
          if(!p||p.kind!=='chapter'||p.worldId!==r.worldId||seen.has(id))invalid()
          seen.add(id);id=p.parentId
        }
      }
      if(r.kind==='world')for(const sheet of [r,...(r.maps||[])])if(sheet.mapAssetId){
        const a=ids.get(sheet.mapAssetId)
        if(a?.kind!=='asset'||a.worldId!==r.id||!sheet.mapImage)invalid()
      }
      Catalog.validate(r,ids,invalid)
      if(!['character','template'].includes(r.kind)) continue
      for(const key of ['relations','photos','fields']) if(key in r&&!Array.isArray(r[key]))invalid()
      if(r.kind==='template'&&!r.fields)invalid()
      const photoIds=new Set((r.photos||[]).map(p=>p.id))
      if(photoIds.size!==(r.photos||[]).length)invalid()
      const validTarget=(id,kinds)=>{
        const t=ids.get(id)
        if(!t||t.worldId!==r.worldId||!kinds.includes(t.kind)||id===r.id)invalid()
      }
      if('links' in r&&!Array.isArray(r.links))invalid()
      for(const l of r.links||[]){
        if(typeof l.label!=='string')invalid()
        validTarget(l.target,Catalog.kinds)
      }
      for(const rel of r.relations||[]) validTarget(rel.target,['character'])
      const keys=new Set()
      for(const f of r.fields||[]){
        if(!f.label||typeof f.label!=='string'||!Number.isInteger(f.section)||f.section<0||f.section>7||typeof f.key!=='string'||keys.has(f.key)||!['text','long','number','date','select','multi','image','link'].includes(f.type)) invalid()
        keys.add(f.key)
        if(f.type==='link'&&f.value)validTarget(f.value,['character',...Catalog.kinds])
        if(f.type==='multi'?!Array.isArray(f.value)||f.value.some(x=>typeof x!=='string'):typeof f.value!=='string')invalid()
        if(['multi','select'].includes(f.type)&&(!Array.isArray(f.options)||!f.options.length||f.options.some(x=>typeof x!=='string')))invalid()
        if(f.type==='image'&&f.value&&!photoIds.has(f.value))invalid()
      }
      for(const photo of r.photos||[]){
        if(typeof photo.id!=="string"||!(photo.blob instanceof Blob)||!/^image\/(jpeg|png|webp|gif)$/.test(photo.blob.type))invalid()
      }
    }
    return records
  }
  function legacy(raw) {
    if(raw===null) return []
    const [w,p]=JSON.parse(raw)
    const worlds=w.map(([name,body],i)=>({...create('world',name),body,code:'W–'+String(i+1).padStart(3,'0')}))
    return validate([...worlds,...p.map(([name,body,i])=>({...create('character',name,worlds[i].id),body}))])
  }
  return {schema,fields,images,kinds,create,number,code,assign,migrate,validate,legacy}
})()
