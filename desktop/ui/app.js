let worlds=[],people=[],selected=0
const data=k=>k?people:worlds
const id=(k,i)=>k?'C–'+String(i+1).padStart(3,'0'):esc(worlds[i].code)
function refresh(preferred=localStorage.selectedWorld){
  const all=Archive.active()
  worlds=all.filter(r=>r.kind==='world')
  people=all.filter(r=>r.kind==='character')
  const index=worlds.findIndex(w=>w.id===preferred)
  choose(index>=0?index:0)
  Desk.syncHomeCreate()
}
function choose(i){
  prev.disabled=next.disabled=worlds.length<2
  document.querySelector('.pager').hidden=!worlds.length
  if(!worlds.length){
    selected=0
    rows.innerHTML='<button class=empty onclick="edit(0)">＋ 创建第一个世界</button>'+toolsLink
    call.innerHTML='<small>W–001</small>新建世界'+diag
    globe.title='新建世界'
    return
  }
  globe.title='进入世界'
  selected=i=(i+worlds.length)%worlds.length
  localStorage.selectedWorld=worlds[i].id
  rows.innerHTML=worlds.map((w,j)=>'<button class="row '+(i===j?'active':'')+'" onclick="openWorld('+j+')" onmouseenter="inspect('+j+')" onmouseleave="inspect(selected,false)"><span class=num>'+id(0,j)+'</span><b>'+esc(w.name)+'</b>'+diag+'</button>').join('')
  let r=rows.children[i]
  if(r.offsetTop<rows.scrollTop)rows.scrollTop=r.offsetTop
  else if(r.offsetTop+r.offsetHeight>rows.scrollTop+rows.clientHeight)rows.scrollTop=r.offsetTop+r.offsetHeight-rows.clientHeight
  count.innerHTML=pad(i+1)+' <small>/　'+pad(worlds.length)+'</small>'
  inspect(i,false);sky.classList.remove('draw');void sky.offsetWidth;sky.classList.add('draw')
}
function inspect(i,on=true){
  const w=worlds[i]
  if(!w)return
  sky.classList.toggle('inspect',on)
  call.innerHTML='<small>'+id(0,i)+'</small><b>'+esc(w.name)+'</b>'+diag+'<span id=info>角色 '+pad(people.filter(p=>p.worldId===w.id).length)+'</span>'
  phase=i;queuePaint()
}
function enter(){worlds.length?openWorld(selected):edit(0)}
let openingWorld
function openWorld(i){
  clearTimeout(openingWorld)
  if(i!==selected)choose(i)
  const target=worlds[i].id
  sky.classList.add('zoom')
  openingWorld=setTimeout(()=>{
    const index=worlds.findIndex(w=>w.id===target)
    if(!panel.open&&index>=0)detail(0,index)
  },paused?0:60)
}
function items(k,q='',worldId=null){
  return data(k).map((r,i)=>(!worldId||r.worldId===worldId)&&[r.name,r.body,r.tags,r.english,r.legacyCode,r.code||id(k,i),k?Characters.keywords(r):""].join(' ').toLowerCase().includes(q.toLowerCase())?
    '<button class=item onclick="detail('+k+','+i+')"><small>'+id(k,i)+'</small>'+esc(r.name)+'</button>':'').join('')
}
function list(k){
  if(k)return Characters.library("")
  return Desk.worldList()
}
function chaptersFound(q){
  return Desk.all('chapter','').filter(x=>(x.name+' '+x.body).toLowerCase().includes(q.toLowerCase())).map(x=>`<button class="item" onclick="Desk.visit('${x.id}')"><small>章节</small>${esc(x.name)}</button>`).join('')
}
function search(world=Desk.currentWorld()||worlds[selected]?.id||'',q='',mode=world?'current':'all',returnFn){
  Desk.tool(0)
  show(`<h2 class="displayTitleFixed">搜索档案</h2><div class="searchScope bar" role="group" aria-label="搜索范围">${world&&Archive.byId(world)?'<button data-search-scope="current">当前世界 · '+esc(Archive.byId(world).name)+'</button>':''}<button data-search-scope="all">全部世界</button></div><input autofocus aria-label="搜索档案" placeholder="名称、编号、标签或正文" value="${esc(q)}"><div id="results"></div>${toolsLink}`)
  const section=panel.querySelector('section'),input=section.querySelector('input'),results=section.querySelector('#results');if(returnFn)Desk.bindBack(returnFn,'原页面')
  function draw(){
    const term=input.value.trim().toLowerCase()
    section.querySelectorAll('[data-search-scope]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.searchScope===mode)))
    const rows=Archive.active().filter(r=>!['category','template'].includes(r.kind)&&(mode==='all'||r.id===world||r.worldId===world)&&
      [Desk.recordLabel(r),r.body,r.tags,r.english,r.alias,r.summary,r.category,r.author,r.folder,r.source,r.url,r.license,r.notes,r.legacyCode,r.doc?Catalog.text(r.doc):'',(r.extra||[]).map(x=>[x.name,x.value].join(' ')).join(' '),r.kind==='character'?Characters.keywords(r):''].join(' ').toLowerCase().includes(term))
    results.innerHTML=rows.map(r=>`<button class="item" data-search-record="${r.id}"><small>${esc(Model.kinds[r.kind])} · ${esc(Archive.byId(r.worldId)?.name||'')}${Desk.displayId(r)?' / '+esc(Desk.displayId(r)):''}</small>${esc(r.name)}</button>`).join('')||'<div class="vacant">未找到相关档案。可调整关键词或搜索范围。</div>'
  }
  input.oninput=draw
  section.onclick=e=>{
    const b=e.target.closest('button');if(!b)return
    if(b.dataset.searchScope){mode=b.dataset.searchScope;draw()}
    if(b.dataset.searchRecord){const value=input.value,top=panel.scrollTop;Desk.follow(b.dataset.searchRecord,()=>{search(world,value,mode,returnFn);Desk.restoreScroll(top)},'搜索结果')}
  }
  draw()
}
function overview(w,i){
  const {counts,recent}=Archive.stats(w)
  const fields=Object.entries(Model.fields).filter(([key])=>!['name','code','body','english'].includes(key)&&w[key])
  return '<dl>'+fields.map(([key,label])=>'<dt>'+label+'</dt><dd>'+esc(w[key])+'</dd>').join('')+'</dl>'+
    '<div class=stats>'+counts.map(([label,n])=>'<div><strong>'+pad(n)+'</strong>'+label+'</div>').join('')+'</div>'+
    '<div class="flex rule"><button onclick="Wiki.open(worlds['+i+'].id)">设定百科 ↗</button><button onclick="Wiki.newPage(worlds['+i+'].id)">＋ 新建词条</button></div>'+
    Desk.worldNav(w)+Collections.shortcuts(w)+Studio.shortcuts(w)+
    '<div class=flex><button onclick="Characters.library(worlds['+i+'].id)">角色档案 ↗</button><button onclick="edit(1,-1,'+i+')">＋ 新建角色</button></div>'+(items(1,'',w.id)||'暂无角色')+
    '<h3 class=rule>最近编辑</h3>'+recent.map(r=>{
      const k=Number(r.kind==='character'),index=data(k).indexOf(r)
      const text=esc(r.name)+'<small>'+Model.kinds[r.kind]+'　'+new Date(r.updatedAt).toLocaleString('zh-CN')+'</small>'
      if(['asset','idea'].includes(r.kind))return Studio.result(r)
      if(r.kind==='chapter')return '<button class="item" data-uid="'+r.id+'" onclick="Desk.visit(this.dataset.uid)">'+text+'</button>'
      if(Catalog.isPage(r))return '<button class="item recent" onclick="Wiki.read(Catalog.get(this.dataset.uid))" data-uid="'+r.id+'">'+text+'</button>'
      return index<0?'<div class=recent>'+text+'</div>':'<button class="item recent" onclick="edit('+k+','+index+')">'+text+'</button>'
    }).join('')+'<button class=item onclick="Backup.download(worlds['+i+'].id).catch(failure)">备份此世界（JSON） ↓</button><button class=item onclick="Backup.download(worlds['+i+'].id,true).catch(failure)">备份此世界（ZIP） ↓</button>'
}
function detail(k,i){
  if(k)return Characters.read(people[i])
  const r=data(k)[i]
  Desk.context(1,r.id,r);choose(i)
  const parent=worlds.findIndex(w=>w.id===r.worldId)
  show('<div class=flex><button data-action="back" onclick="list('+k+')">← '+(k?'角色':'世界')+'档案</button><button onclick="edit('+k+','+i+')">编辑</button></div><br>'+
    (Studio.cover(r)?'<img id=cover alt="世界封面">':'')+(r.emblem?'<img id=emblem alt="代表图">':'')+
    '<small>'+id(k,i)+(k?'':'　/　世界概览')+'</small><h2 class="displayTitleDynamic">'+esc(r.name)+'</h2><small>'+esc(r.english)+'</small><p>'+esc(r.body)+'</p>'+
    (k?'<button onclick="detail(0,'+parent+')">所属世界　'+esc(worlds[parent].name)+' ↗</button>':overview(r,i)))
  const link=document.createElement('button')
  link.className='atlasGate'
  link.innerHTML='<span><small>WORLD　/　ATLAS</small><b class="displayTitleFixed">世界舆图</b></span><span>'+(Archive.mapPages(r).length?Archive.mapPages(r).length+' 张地图':'新建地图')+'　→</span>'
  link.onclick=()=>Atlas.open(r.id)
  panel.querySelector('section .flex').after(link)
  displayImages(r)
  const exportDoc=document.createElement('button')
  exportDoc.textContent='档案出版 · 制作文档'
  exportDoc.onclick=()=>Documents.open(r)
  panel.querySelector('section .flex').append(exportDoc)
}
function edit(k,i=-1,w=selected){
  if(k&&!worlds.length){show('<h2>请先创建世界</h2><button class=solid onclick="edit(0)">新建世界</button>');return}
  if(!k)Desk.context(1,worlds[i]?.id||"")
  if(k)return Editor.open(people[i],worlds[w].id)
  const r={...(data(k)[i]||Model.create(k?'character':'world','',k?worlds[w].id:null))}
  if(!k)r.code=i<0?Model.code(Archive.all()):r.displayNumber
  const fields=Object.entries(Model.fields)
  const renderFields=arr=>arr.map(([key,label])=>inputField(key,label,r[key])).join('')
  const body=k?inputField('name','角色名称',r.name)+'<label>所属世界<select name="worldId">'+worlds.map(o=>'<option value="'+o.id+'" '+(o.id===r.worldId?'selected':'')+'>'+esc(o.name)+'</option>').join('')+'</select></label>'+inputField('body','档案正文',r.body):
    renderFields(fields.slice(0,4))+'<details><summary>世界设定与标签</summary>'+renderFields(fields.slice(4))+'</details>'+
    '<details><summary>封面与代表图</summary>'+Object.entries(Model.images).filter(([k])=>k!=='mapImage'||!r.mapImage).map(([key,label])=>'<label>'+label+'<input type=file name="'+key+'" accept="image/png,image/jpeg,image/gif,image/webp"></label>'+(r[key]?'<img id="'+key+'" alt="'+label+'"><label><input type=checkbox name="remove'+key+'">移除'+label+'</label>':'')).join('')+'</details>'
  show('<h2>'+(i<0?'新建':'编辑')+(k?'角色':'世界')+'</h2><form>'+body+'<div class="flex actions"><button class=solid>保存档案</button>'+(!k&&i<0?'<button type=submit data-continue>保存并继续新建</button>':'')+(i>=0?'<button type=button onclick="removeEntry('+k+','+i+')">删除</button>':'')+'</div></form>')
  displayImages(r)
  panel.querySelector('form').onsubmit=async e=>{
    e.preventDefault()
    const form=e.target, button=form.querySelector('.solid')
    if(form.inert)return;form.inert=true;button.disabled=true
    try{
      const values=new FormData(form), next={...r}
      for(const key of k?['name','worldId','body']:Object.keys(Model.fields)) next[key]=key==='body'?values.get(key):values.get(key).trim()
      if(!next.name||(!k&&!next.code))throw Error('名称与编号不能留空。')
      if(!k){
        Model.assign(next,next.code)
        if(worlds.some(o=>o.id!==r.id&&o.displayNumber===next.displayNumber))throw Error('编号已被其他世界使用，请更换。')
        for(const key of Object.keys(Model.images)){
          if(!values.has(key))continue
          if(values.has('remove'+key))delete next[key]
          const file=values.get(key)
          if(file.size){await checkImage(file);next[key]=file}
        }
      }
      await Archive.save(next)
      refresh(k?next.worldId:next.id)
      if(panel.open&&form.isConnected){Desk.clearTouch();if(e.submitter?.hasAttribute('data-continue'))edit(0);else detail(k,data(k).findIndex(o=>o.id===next.id))}
    }catch(err){failure(err)}finally{button.disabled=false;form.inert=false}
  }
}
async function removeEntry(k,i){
  const r=data(k)[i]
  const n=Archive.active().filter(o=>o.worldId===r.id).length
  if(!await Desk.confirmBox('确认删除「'+r.name+'」？'+(n?'所属的 '+n+' 条档案将一起隐藏。':'')+'编号将立即释放。可在回收站恢复。'))return
  try{await Archive.save({...r,deleted:true});refresh();if(panel.open)list(k)}catch(err){failure(err)}
}
function backupPanel(){
  Desk.tool(5)
  show('<h2 class="displayTitleFixed">数据备份与恢复</h2><p>备份用于恢复和迁移资料。制作可阅读、分享的文档或角色卡，请使用「档案出版」。</p>'+Local.menu+'<button class=solid onclick="Backup.download().catch(failure)">备份全部数据（JSON） ↓</button> <button onclick="Backup.download(null,true).catch(failure)">完整备份（ZIP） ↓</button><p>JSON 和 ZIP 均含世界、角色、百科、灵感、素材、原图及软删除记录。ZIP 将原图单独存放。未分配世界的灵感只进入全量备份。单世界可在概览底部备份。</p>'+
    '<form class=rule><label>导入备份<input type=file required accept=".json,.zip" name="source"></label><label>恢复方式<select name="mode"><option value="merge">合并导入（保留本地）</option><option value="replace">覆盖同 ID 世界（保留其他世界）</option></select></label><p>合并跳过未变化的世界。存在版本差异时保留独立副本，编号冲突自动重排。覆盖仅替换备份中同 ID 的世界及其中全部档案、同 ID 的未分配灵感。保留其他世界。</p><button class=solid>读取并恢复</button></form>')
  panel.querySelector('form').onsubmit=async e=>{
    e.preventDefault()
    const form=e.target, button=form.querySelector('button'), replace=form.elements.mode.value==='replace'
    button.disabled=true
    try{
      const incoming=await Backup.read(form.elements.source.files[0])
      if(!form.isConnected||!panel.open)return
      const roots=incoming.filter(r=>!r.worldId),ws=roots.filter(r=>r.kind==='world')
      const affected=Archive.all().filter(r=>roots.some(x=>x.id===(r.worldId||r.id)))
      const scope=ws.map(r=>r.name).join('、')||'仅未分配灵感'
      const note=replace?'同 ID 范围内的 '+affected.length+' 条本地记录将被备份版本替换，包括备份之后新增的内容。其他世界保留。建议先备份。':'相同版本跳过，有差异的世界保留为副本。'
      if(!await Desk.confirmBox(scope+' · 共 '+incoming.length+' 条，含角色 '+incoming.filter(r=>r.kind==='character').length+' 位、地图 '+ws.reduce((n,r)=>n+Archive.mapPages(r).length,0)+' 张。'+note,undefined,replace?'确认覆盖指定档案？':'合并导入预览'))return
      await Local.snapshot(true);if(!await Archive.restore(incoming,replace)){show('<h2>已跳过重复备份</h2><p>此版本已导入，没有新增副本。</p>');return}
      refresh()
      if(panel.open&&form.isConnected)show('<h2>恢复完成</h2><p>当前可见 '+worlds.length+' 个世界，'+people.length+' 位角色。</p><button class=solid onclick="list(0)">查看世界档案</button>')
    }catch(err){failure(err)}finally{button.disabled=false}
  }
}
Archive.init().then(async()=>{
  await MediaPool.avatar().catch(()=>Desk.notify("头像未能归集，原图仍保留在个人设置中。"))
  MediaPool.observe()
  const legacy=Archive.active().filter(r=>r.kind==='world')[Number(localStorage.currentWorld)]
  refresh(localStorage.selectedWorld||legacy?.id)
  Desk.home();document.body.inert=false;Local.schedule();if(location.hash==="#atlas")Atlas.open(worlds[selected]?.id);if(location.hash==="#publication")Publication.open();if(location.hash==="#documents")Documents.open()
}).catch(e=>{
  document.body.inert=false
  show('<h2>档案读取失败</h2><p>原有数据未被重置。请检查存储权限或旧版数据格式，重新加载。</p><p>'+esc(e.message)+'</p><button onclick="location.reload()">重试</button>')
  panel.oncancel=e=>e.preventDefault()
  panel.onclick=null
  panel.querySelector('button').remove()
})
