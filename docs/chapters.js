const Chapters=(()=>{
 const get=Catalog.get,opts=Characters.options
 const works=w=>(get(w)?.works||[]).filter(a=>!a.deleted)
 const categories=w=>get(w)?.chapterGroups||[]
 const label=c=>works(c.worldId).find(x=>x.id===c.workId)?.name||get(c.worldId)?.name
 const list=w=>Desk.all('chapter',w).sort((a,b)=>a.order-b.order)
 const pairs=items=>items.map(x=>[x.id,x.name])
 const wordCount=c=>Array.from((c.body||'').replace(/\s/g,'')).length
 function manage(w,key,done){
  const isBook=key==='works',title=isBook?'作品':'章节分类'
  const box=Manuscript.dialog('管理'+title,'<div class="manageWorks"></div><button class="solid">＋ 新增'+title+'</button>')
  const host=box.querySelector('.manageWorks')
  function draw(){
   const entries=isBook?works(w):categories(w)
   host.innerHTML=entries.map((item,i)=>`<div class="bar" data-index="${i}"><strong>${esc(item.name)}</strong><button data-a="rename">改名</button><button data-a="up" ${!i?'disabled':''}>↑</button><button data-a="down" ${i===entries.length-1?'disabled':''}>↓</button><button data-a="drop">删除</button></div>`).join('')||'<p>暂无'+title+'</p>'
  }
  async function edit(action,i){
   const world=get(w),items=[...(world[key]||[])],visible=items.filter(x=>!x.deleted),item=visible[i],pos=items.indexOf(item)
   const batch=[]
   if(action==='drop'){
    const children=list(w).filter(c=>(isBook?c.workId:c.groupId)===item.id)
    if(!await Desk.confirmBox('删除「'+item.name+'」？'+(isBook?children.length+' 个章节将进入回收站，恢复后归入默认作品。':'保留所属章节并移至未分类。')))return
    items.splice(pos,1)
    for(const c of children)batch.push({...c,...(isBook?{deleted:true,workId:''}:{groupId:''}),updatedAt:new Date().toISOString()})
   }else if(action==='up'||action==='down'){
    const j=items.indexOf(visible[i+(action==='up'?-1:1)])
    if(j<0)return
    ;[items[j],items[pos]]=[item,items[j]]
   }else{
    const name=(await Desk.confirmBox('输入'+title+'名称',item?.name||'',title))?.trim()
    if(!name)return
    if(visible.some(x=>x!==item&&x.name===name))return Desk.notify('名称已存在')
    if(item)items[pos]={...item,name}
    else items.push({id:crypto.randomUUID(),name})
   }
   await Archive.batch([...batch,{...world,[key]:items,updatedAt:new Date().toISOString()}])
   refresh();draw();done()
  }
  host.onclick=e=>{if(e.target.dataset.a)edit(e.target.dataset.a,+e.target.parentElement.dataset.index).catch(failure)}
  box.querySelector('.solid').onclick=()=>edit('add',-1).catch(failure)
  draw()
 }
 function library(host,w,open,initial){
  const worldsIn=w?[get(w)]:worlds
  const scope=(world,id)=>w?id:world+':'+id
  const values=(fn)=>worldsIn.flatMap(world=>fn(world.id).map(item=>[scope(world.id,item.id),(w?'':world.name+' · ')+item.name]))
  host.innerHTML=`<div class="chapterFilter"><select aria-label="作品筛选">${opts([['*','全部作品'],['','默认作品'],...values(works)],initial??'*')}</select>
   <select aria-label="章节筛选">${opts([['','所有分类'],['main','主线'],['side','支线'],['none','未分类'],...values(categories)],'')}</select>
   <input placeholder="查找章节" type="search"></div><div class="chapterList"></div>`
  const [book,cat]=host.querySelectorAll('select'),query=host.querySelector('input'),target=host.lastElementChild
  const all=list(w)
  function draw(){
   const rows=all.filter(c=>book.value==='*'||(!book.value?!c.workId:scope(c.worldId,c.workId)===book.value))
   const visible=rows.filter(c=>{
    const main=!get(c.parentId)
    return (!cat.value||(cat.value==='main'?main:cat.value==='side'?!main:cat.value==='none'?!c.groupId:cat.value===scope(c.worldId,c.groupId)))&&c.name.toLowerCase().includes(query.value.trim().toLowerCase())
   })
   const ids=new Set(visible.map(c=>c.id))
   const render=(rows,depth)=>rows.map(c=>{
    const name=categories(c.worldId).find(x=>x.id===c.groupId)?.name
    return `<button class="item" data-id="${c.id}" style="padding-left:${Math.min(depth,4)*12}px"><small>${get(c.parentId)?'└ 支线':'主线'}　${pad(c.order)} · ${esc(label(c))}${name?' / '+esc(name):''}</small>${esc(c.name)} <small>${wordCount(c)} 字</small></button>`+render(visible.filter(x=>x.parentId===c.id),depth+1)
   }).join('')
   target.innerHTML=render(visible.filter(c=>!ids.has(c.parentId)),0)||'<p>暂无匹配章节</p>'
   target.querySelectorAll('button').forEach(b=>b.onclick=()=>open(get(b.dataset.id)))
  }
  host.oninput=draw;draw()
  return book
 }
 function index(root,w,write){
  const host=root.querySelector('.story .rule')
  host.innerHTML='<div class="bar"><button data-manage="works">管理作品</button><button data-manage="chapterGroups">管理分类</button></div><div></div>'
  const book=library(host.lastChild,w,c=>Desk.visit(c.id))
  host.querySelectorAll('[data-manage]').forEach(b=>b.onclick=async()=>{
   const world=await Desk.pick(w)
   if(world)manage(world,b.dataset.manage,()=>Charts.narrative(world))
  })
  async function create(imported={}){
   const selected=book.value==='*'?'':book.value
   const [worldId,workId]=!w&&selected?selected.split(':'):[w,selected]
   const world=worldId||await Desk.pick(w)
   if(world&&root.isConnected)write(null,world,{...imported,workId})
  }
  root.querySelector('.story .solid').onclick=()=>create()
  return create
 }
 function meta(f,c){
  const w=c.worldId
  f.querySelector('.pair').insertAdjacentHTML('beforeend',`<label>所属作品<select name="workId">${opts([['','默认 · '+get(w).name],...pairs(works(w))],c.workId)}</select></label><label>章节分类<select name="groupId">${opts([['','未分类'],...pairs(categories(w))],c.groupId)}</select></label>`)
  const {parentId,workId}=f.elements
  function sync(){
   for(const o of parentId.options)if(o.value)o.disabled=(get(o.value)?.workId||'')!==workId.value
   if(parentId.selectedOptions[0]?.disabled)parentId.value=''
  }
  workId.onchange=sync;sync()
 }
 function outline(root,ed,c,save){
  connections(root,c,save)
  const form=root.querySelector('.manuscript')
  const wrap=document.createElement('div')
  wrap.className='writingGrid'
  form.before(wrap)
  wrap.innerHTML='<div class="rail siblings"><small>01　作品与章节</small><div></div></div><div class="rail outline"><small>02　本章大纲</small><div class="bar"><button>全部展开</button><button>全部收起</button></div><div class="outlineRows"></div></div>'
  wrap.append(form)
  const bar=document.createElement('div');bar.className='bar sideSwitch';bar.innerHTML='<button>作品与章节</button><button>本章大纲</button>'
  wrap.before(bar)
  const side=wrap.firstElementChild,nav=side.nextElementSibling
  for(const [i,col] of [side,nav].entries()){
   const key='chapter.side.'+i
   col.hidden=innerWidth<980||localStorage.getItem(key)==='off'
   bar.children[i].onclick=()=>{col.hidden=!col.hidden;localStorage.setItem(key,col.hidden?'off':'on')}
  }
  library(side.lastChild,c.worldId,async item=>{
   if(save&&item.id===c.id)return
   if(save&&!await save())return
   save?Charts.write(get(item.id),c.worldId):Desk.visit(item.id)
  },c.workId||'')
  let heads=[],last='',closed=new Set()
  const rows=nav.lastChild
  function render(){
   let cutoff=4
   rows.innerHTML=heads.map(({level,text},i)=>{
    if(level>cutoff)return ''
    cutoff=closed.has(i)?level:4
    return `<div style="padding-left:${(level-1)*13}px">${heads[i+1]?.level>level?`<button data-fold="${i}" aria-expanded="${!closed.has(i)}">${closed.has(i)?'＋':'−'}</button>`:''}<button data-jump-head="${i}">${esc(text||'未命名标题')}</button></div>`
   }).join('')||'<p>暂无章节大纲<br><small>使用标题样式后，将自动生成目录</small></p>'
   highlight()
  }
  function highlight(){
   const idx=heads.findLastIndex(h=>h.pos<=ed.state.selection.from)
   rows.querySelectorAll('[data-jump-head]').forEach(b=>b.classList.toggle('here',+b.dataset.jumpHead===idx))
  }
  function update(){
   heads=[]
   ed.state.doc.descendants((node,pos)=>{if(node.type.name==='heading')heads.push({level:node.attrs.level,text:node.textContent,pos})})
   const key=JSON.stringify(heads.map(h=>[h.level,h.text]))
   if(last!==key){last=key;render()}else highlight()
  }
  nav.querySelectorAll('.bar button').forEach((b,i)=>b.onclick=()=>{closed=new Set(i?heads.keys():[]);render()})
  rows.onclick=e=>{
   const {fold,jumpHead}=e.target.dataset
   if(fold!==undefined){closed.has(+fold)?closed.delete(+fold):closed.add(+fold);render()}
   if(jumpHead!==undefined){
    const h=heads[+jumpHead]
    ed.commands.setTextSelection(h.pos+1)
    if(save)ed.view.focus()
    ed.view.nodeDOM(h.pos)?.scrollIntoView({block:'center'})
    highlight()
   }
  }
  ed.on('update',update);ed.on('selectionUpdate',highlight);update()
 }
 function references(r){
  const incoming=Catalog.back(r)
  const chapters=list(r.worldId).filter(c=>Catalog.links(c).has(r.id))
  const groups=new Map()
  for(const c of chapters){
   const k=c.workId||''
   if(!groups.has(k))groups.set(k,[])
   groups.get(k).push(c)
  }
  const row=(a,extra='')=>`<button class="refRow" onclick="Desk.follow('${a.id}')">${esc(a.name)}<small>${esc(extra)}　→</small></button>`
  return `<div class="backRefs"><h3 class="rule">档案反向引用　${incoming.length}</h3>${[true,false].map(isChar=>{
   const items=incoming.filter(a=>(a.kind==='character')===isChar)
   return items.length?`<h4>${isChar?'人物档案':'设定百科'}（${items.length}）</h4>${items.map(a=>row(a,Connections.labels(a,r.id))).join('')}`:''
  }).join('')||'<p>暂无档案引用</p>'}<h3 class="rule">故事编撰　${chapters.length}</h3>${[...groups.values()].map(items=>'<h4>'+esc(label(items[0]))+'</h4>'+items.map(a=>row(a)).join('')).join('')||'<p>暂无章节引用</p>'}</div>`
 }
 function connections(root,c,save){
  const host=document.createElement('details')
  host.className='chapterLinks'
  const at=root.querySelector('.storyTools')||root.querySelector('.storyText')
  at.before(host)
  const key='chapter.links.'+c.id
  host.open=localStorage.getItem(key)==='open'
  host.ontoggle=()=>localStorage.setItem(key,host.open?'open':'closed')
  if(save)c.links??=[]
  function draw(){
   const ids=new Set((c.links||[]).map(l=>l.target))
   const targets=Catalog.targets(c),items=targets.filter(a=>ids.has(a.id))
   host.innerHTML=`<summary>本章关联档案（${items.length}）</summary>${items.length?'':'<p>暂无关联档案（0）</p>'}${[true,false].map(isChar=>{
    const group=items.filter(a=>(a.kind==='character')===isChar)
    return group.length?`<h4>${isChar?'人物档案':'设定百科'}（${group.length}）</h4>${group.map(a=>`<div class="refRow"><button type="button" data-open="${a.id}">${esc(a.name)}</button>${save?`<button type="button" data-cut="${a.id}">移除</button>`:''}</div>`).join('')}`:''
   }).join('')}${save?'<button type="button" data-add>＋ 添加关联</button>':''}`
   host.onclick=async e=>{
    const d=e.target.dataset
    if(d.open&&(!save||await save()))Desk.follow(d.open,save?()=>Charts.write(get(c.id),c.worldId):null,c.name||'返回章节')
    if(d.cut){c.links=c.links.filter(l=>l.target!==d.cut);Desk.touch();draw()}
    if(d.add!==undefined){
     const candidates=targets.filter(a=>!ids.has(a.id))
     const box=Manuscript.dialog('关联档案',`<input type="search" placeholder="搜索档案"><div class="choices">${candidates.map(a=>`<label class="refRow">${esc(a.name)} · ${Model.kinds[a.kind]}<input type="checkbox" value="${a.id}"></label>`).join('')||'<p>暂无可添加的档案</p>'}</div><button class="solid">确认添加</button>`)
     box.querySelector('input').oninput=e=>box.querySelectorAll('label').forEach(l=>l.hidden=!l.textContent.includes(e.target.value.trim()))
     box.querySelector('.solid').onclick=()=>{
      for(const input of box.querySelectorAll(':checked'))c.links.push({target:input.value,label:''})
      box.close();Desk.touch();draw()
     }
    }
   }
  }
  draw()
 }
 return {index,meta,outline,label,references}
})()
