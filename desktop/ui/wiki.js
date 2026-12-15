window.Wiki=(()=>{
  const {all,get,kinds,isPage,back,statuses,match}=Catalog
  const {options,mount}=Characters
  let state={},writer=null,cleanup=null
  const dispose=()=>{writer?.destroy();writer=null;cleanup?.();cleanup=null}
  function start(html){
    const root=mount(html)
    panel.classList.add('wiki')
    return root
  }
  function renderWriter(element,r,props={}){
    const cache=new Map()
    writer=createWriter({element,content:r.doc||{type:'doc',content:[{type:'paragraph',content:r.body?[{type:'text',text:r.body}]:[]}]},
      lookup:id=>get(id)?.name,image:id=>{
        if(!cache.has(id)){
          const photo=r.photos.find(p=>p.id===id)
          const src=URL.createObjectURL(photo.blob)
          cache.set(id,src);urls.push(src)
        }
        return cache.get(id)
      },editable:false,...props})
    return writer
  }
  function categories(w){
    const cats=all(w).filter(x=>x.kind==='category').sort((a,b)=>a.order-b.order)
    const result=[]
    function walk(parent='',path=[]){
      cats.filter(x=>(x.parentId||'')===parent).forEach(x=>{
        result.push({...x,path:[...path,x]})
        walk(x.id,[...path,x])
      })
    }
    walk()
    return result
  }
  const paths=w=>categories(w).map(x=>[x.id,x.path.map(y=>y.name).join(' / ')])
  const names=items=>items.map(k=>[k,Model.kinds[k]])
  const statusOptions=val=>options(statuses.map(s=>[s,s]),val)
  function search(q){
    return Archive.active().filter(r=>isPage(r)&&match(r,q)).map(r=>`<button class="item" data-id="${r.id}" onclick="Wiki.read(Catalog.get(this.dataset.id))"><small>${Model.kinds[r.kind]} / ${esc(get(r.worldId).name)}</small>${esc(r.name)}</button>`).join('')
  }
  async function open(w){
    try{
      await Catalog.init(w)
      state={w}
      list()
    }catch(e){failure(e)}
  }
  async function newPage(w){
    try{await Catalog.init(w);state={w};Compose.edit(null,w)}catch(e){failure(e)}
  }
  function list(){
    Desk.context(3,state.w)
    const {w,cat='',trash=false}=state
    const cats=categories(w)
    const pages=(trash?Archive.all().filter(x=>x.deleted):Archive.active()).filter(r=>r.worldId===w&&isPage(r))
    const mapCount=trash?0:Archive.mapPages(get(w)).length
    const looseCount=trash?0:Archive.mapPages(get(w)).filter(m=>m.unassigned).length
    const branch=id=>cats.filter(x=>x.path.some(c=>c.id===id)).map(x=>x.id)
    const inside=(r,id)=>!id|| (id==='none'?!r.categoryId:branch(id).includes(r.categoryId))
    const node=(id,title,level)=>`<button data-cat="${id}" style="padding-left:${level*14+4}px" aria-pressed="${cat===id}">${esc(title)}<small>${pad(pages.filter(r=>inside(r,id)).length+(id?0:mapCount))}</small></button>`
    const root=start(`<div class="bar"><button data-act="world">← ${esc(get(w).name)}</button><button data-act="trash">${trash?'返回百科':'回收站'}</button><button class="solid" data-act="new">＋ 新建词条</button></div>
    <h2>${trash?'已删除档案':'世界观百科'} <small>ENCYCLOPEDIA　/　${pad(pages.length+mapCount)}</small></h2>
    <div class="atlas"><div class="tree"><div class="bar"><strong>分类目录</strong><button data-act="add">＋ 分类</button></div>
    <div class="branches">${node('','全部档案',0)}${mapCount?`<button data-cat="maps" aria-pressed="${cat==='maps'}">地图档案<small>${pad(mapCount)}</small></button>`:''}${looseCount?`<button data-cat="unassigned" aria-pressed="${cat==='unassigned'}">　未归属地图<small>${pad(looseCount)}</small></button>`:''}${cats.map(c=>node(c.id,c.name,c.path.length-1)).join('')}${node('none','未分类',0)}</div></div>
    <div class="results"><div class="bar controls"><input type="search" id="lookup" value="${esc(state.q)}" placeholder="搜索标题、标签、正文…">
    <select aria-label="类型筛选" id="which">${options([['','全部类型'],['map','地图档案'],...names(kinds)],state.kind)}</select>
    <select aria-label="状态筛选" id="progress">${options([['','全部状态'],...statuses.map(s=>[s,s])],state.status)}</select></div>
    ${get(cat)?`<div class="bar categoryOps"><strong>${esc(get(cat).name)}</strong><button data-act="child">＋ 子分类</button><button data-act="change">修改分类</button><button data-act="remove">删除分类</button></div>`:''}
    <div id="matches"></div></div></div>`)
    function draw(){
      const found=pages.filter(r=>inside(r,cat)&&(!state.kind||r.kind===state.kind)&&(!state.status||state.status===r.status)&&match(r,state.q||'')).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt))
      root.querySelector('#matches').innerHTML=(mapCount&&(!cat||cat==='maps'||cat==='unassigned')&&(!state.kind||state.kind==='map')&&!state.status?Atlas.results([get(w)],state.q||'',cat==='unassigned'):'')+found.map((r,i)=>`<button class="result" data-open="${r.id}"><small>${pad(i+1)} / ${Model.kinds[r.kind]}　${esc(get(r.categoryId)?.name||'未分类')}</small>
        <span>${trash?'恢复 ↺':esc(r.status)}</span><strong>${esc(r.name)}</strong><div>${esc(r.summary||r.tags||(r.doc?Catalog.text(r.doc):r.body).slice(0,80))}</div></button>`).join('')||'<div class="vacant"><small>＋　 00 / 00</small><h3>此处暂无档案</h3><p>可新建词条、地点、组织或事件，或调整筛选条件。</p></div>'
    }
    draw()
    if(!trash)archiveShortcuts(root.querySelector('#matches'),()=>list())
    root.querySelector('#lookup').oninput=e=>{state.q=e.target.value;draw()}
    root.querySelector('#which').onchange=e=>{state.kind=e.target.value;draw()}
    root.querySelector('#progress').onchange=e=>{state.status=e.target.value;draw()}
    root.onclick=async e=>{
      const d=e.target.closest('button')?.dataset
      if(!d)return
      try{
        if('cat' in d){if(d.cat==='maps'||d.cat==='unassigned'){state.kind='';state.status='';state.q=''}state.cat=d.cat;return list()}
        if(d.open){
          const record=pages.find(r=>r.id===d.open)
          if(!trash)return read(record)
          if(await Desk.confirmBox('恢复「'+record.name+'」？')){await Archive.save({...record,deleted:false});refresh();list()}
          return
        }
        switch(d.act){
          case 'world':return detail(0,worlds.indexOf(get(w)))
          case 'new':return Compose.edit(null,w,get(cat)?.id,state.kind)
          case 'trash':state={w,trash:!trash};return list()
          case 'add':return category()
          case 'child':return category(null,cat)
          case 'change':return category(get(cat))
          case 'remove':{
            const parent=get(cat).parentId||''
            if(!await Desk.confirmBox('删除分类「'+get(cat).name+'」？子分类及档案将移至上一级，根目录档案归入未分类。'))return
            const rows=Archive.all().filter(x=>x.worldId===w&&(x.parentId===cat||x.categoryId===cat||x.id===cat)).map(x=>({
              ...x,updatedAt:new Date().toISOString(),...(x.id===cat?{deleted:true}:x.parentId===cat?{parentId:parent}:{categoryId:parent})
            }))
            await Archive.batch(rows);refresh();state.cat=parent;list()
          }
        }
      }catch(err){failure(err)}
    }
  }
  function category(original,parent=''){
    const w=state.w
    const root=start(`<button id="returnList">← 返回目录</button><h2>${original?'修改':'新建'}分类</h2>
      <form class="catForm"><label>分类名称<input name="name" value="${esc(original?.name)}" required></label>
      <label>上级分类<select name="parent">${options([['','根目录'],...categories(w).filter(c=>!c.path.some(x=>x.id===original?.id)).map(c=>[c.id,c.path.map(x=>x.name).join(' / ')])],original?.parentId||parent)}</select></label>
      <button class="solid">保存分类</button></form>`)
    root.querySelector('#returnList').onclick=list
    root.querySelector('form').onsubmit=async e=>{
      e.preventDefault()
      const f=new FormData(e.target),name=f.get('name').trim(),parentId=f.get('parent')
      if(!name||categories(w).some(x=>x.id!==original?.id&&x.name===name&&(x.parentId||'')===parentId))return Desk.notify('请填写未重复的分类名称。')
      try{
        const c=original||{...Model.create('category',name,w),order:Date.now()}
        await Archive.save({...c,name,parentId})
        refresh();state.cat=c.id;list()
      }catch(err){failure(err)}
    }
  }
  function jump(id){
    const r=get(id)
    if(r)r.kind==='character'?Characters.read(r):read(r)
  }
  function read(r,returnList,backLabel=''){
    Desk.context(r.kind==='event'?5:3,r.worldId,r)
    const backTo=returnList||list
    if(state.w!==r.worldId||state.trash)state={w:r.worldId}
    const pinned=MapFiles.pages(get(r.worldId)).some(m=>m.atlas.some(a=>a.target===r.id&&a.points.length===1))
    const inbound=back(r)
    const link=(id,label='')=>`<button class="wikiLink" data-jump="${id}">${esc(label||Model.kinds[get(id)?.kind])}　${esc(get(id)?.name||'已删除')} ↗</button>`
    const path=paths(r.worldId).find(([k])=>k===r.categoryId)?.[1]||'未分类'
    const root=start(`<div class="bar actions"><button data-act="back">← ${backLabel||(returnList?Collections.types[r.kind]?.[0]||"设定百科":"世界观百科")}</button>${!pinned||!["location","organization"].includes(r.kind)?"":`<button onclick="Atlas.open('${r.worldId}','${r.id}')">定位到标记</button>`}<button onclick="Documents.open(Catalog.get('${r.id}'))">导出文档</button><button data-act="delete">删除</button><button class="solid" data-act="edit">编辑</button></div>
      <div class="atlas article"><div class="margin"><small>${Model.kinds[r.kind]} / ${r.id.slice(0,8)}</small><p>${esc(path)}</p>
      <strong>${esc(r.status)}</strong><p>${esc(r.tags)}</p><small>${r.updatedAt.slice(0,10)}</small>
      <h3 class="rule">关联档案</h3>${r.kind==='location'?'<button id="addPlaceLinks">＋ 添加关联</button>':''}${(r.links||[]).map(x=>link(x.target,x.label)).join('')||'—'}
      <h3 class="rule">反向引用　${pad(inbound.length)}</h3>${inbound.map(x=>link(x.id,Connections.labels(x,r.id))).join('')||'—'}</div>
      <div class="paper">${Studio.cover(r)?'<img id="cover" alt="封面">':''}<h2>${esc(r.name)}</h2><small>${esc(r.alias)}</small>
      ${Collections.describe(r)?'<p class="coordinates">'+esc(Collections.describe(r))+'</p>':""}<p class="abstract">${esc(r.summary)}</p>${(r.extra||[]).filter(x=>x.value).map(x=>`<dl><dt>${esc(x.name)}</dt><dd>${esc(x.value)}</dd></dl>`).join('')}
      <div id="prose"></div><div class="gallery" id="album"></div>${r.notes?'<h3 class="rule">创作备注</h3><p>'+esc(r.notes)+'</p>':''}</div></div>`)
    displayImages(r)
    if(backLabel)panel.querySelector('[data-return]').onclick=backTo
    if(r.kind==='location')root.querySelector('#addPlaceLinks').onclick=()=>Connections.addForPlace(r,next=>read(next,returnList,backLabel))
    MapFiles.gallery(root,r,()=>read(get(r.id),returnList,backLabel))
    const album=Studio.photos(r)
    root.querySelector('#album').innerHTML=album.map((p,i)=>p.gallery?`<button data-album="${i}">${Characters.picture(p)}<small>${esc(p.caption)}</small></button>`:'').join('')
    renderWriter(root.querySelector('#prose'),r)
    root.onclick=async e=>{
      const ref=e.target.closest('[data-ref]')
      if(ref)return jump(ref.dataset.ref)
      if(e.target.dataset.image)return Characters.preview(r.photos,r.photos.findIndex(p=>p.id===e.target.dataset.image))
      const d=e.target.closest('button')?.dataset
      if(!d)return
      if(d.jump)return jump(d.jump)
      if(d.album!==undefined)return Characters.preview(album,+d.album)
      if(d.act==='back')return backTo()
      if(d.act==='edit')return Compose.edit(r,r.worldId,'',r.kind,returnList)
      if(d.act==='delete')return removeRecord(r,backTo)
    }
    root.onkeydown=e=>{if(e.key==='Enter'&&e.target.dataset.ref)jump(e.target.dataset.ref)}
  }
  async function removeRecord(r,backTo){
      if(await Desk.confirmBox(`确认删除「${r.name}」？${['location','organization'].includes(r.kind)?'将移除地图标记，关联子图保留在未归属地图。':''}${back(r).length} 条反向引用将标为已删除，恢复档案后重新生效。`)){
        try{const world=get(r.worldId)
          if(['location','organization'].includes(r.kind))await Archive.batch([MapFiles.detach(world,r.id),{...r,deleted:true,updatedAt:new Date().toISOString()}])
          else await Archive.save({...r,deleted:true});refresh();backTo()}catch(err){failure(err)}
      }
  }
  return {removeRecord,open,newPage,read,list,dispose,start,renderWriter,paths,statusOptions,names,search,setCleanup:f=>cleanup=f}
})()
