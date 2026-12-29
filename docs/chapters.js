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
 function library(host,w,open,initial,layout){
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
    const branch=get(c.parentId)?'└ 支线':'主线'
    const meta=branch+' · '+(label(c)||'')+(name?' / '+name:'')
    const entry=layout==='index'
     ?`<button class="item chapterIndexRow" data-id="${c.id}" title="${esc(c.name)}" style="--chapter-depth:${Math.min(depth,4)}"><span class="chapterIndexNo">${esc(pad(c.order))}</span><span class="chapterIndexInfo"><span class="chapterIndexName">${esc(c.name)}</span><small class="chapterIndexMeta" title="${esc(meta)}">${esc(meta)}</small></span><small class="chapterIndexWords">${wordCount(c)} 字</small></button>`
     :`<button class="item" data-id="${c.id}" style="padding-left:${Math.min(depth,4)*12}px"><small>${branch}　${pad(c.order)} · ${esc(label(c))}${name?' / '+esc(name):''}</small>${esc(c.name)} <small>${wordCount(c)} 字</small></button>`
    return entry+render(visible.filter(x=>x.parentId===c.id),depth+1)
   }).join('')
   target.innerHTML=render(visible.filter(c=>!ids.has(c.parentId)),0)||'<p>暂无匹配章节</p>'
   target.querySelectorAll('button').forEach(b=>b.onclick=()=>open(get(b.dataset.id)))
  }
  host.oninput=draw;draw()
  return book
 }
 function index(root,w,write){
  const story=root.querySelector('.story');story.classList.add('chapterIndex')
  const host=story.querySelector('.rule')
  host.innerHTML='<div class="bar"><button data-manage="works">管理作品</button><button data-manage="chapterGroups">管理分类</button></div><div></div>'
  const book=library(host.lastChild,w,c=>Desk.visit(c.id),undefined,'index')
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
 function outline(root,ed,c,save,follow){
  connections(root,ed,c,save,follow)
  const form=root.querySelector('.manuscript')
  const wrap=document.createElement('div')
  wrap.className='writingGrid'
  form.before(wrap)
  const paths={
   shelves:'<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M9 4v16M5.5 8h1M5.5 12h1"/>',
   outline:'<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M15 4v16M5 8h7M8 12h4M8 16h4"/>',
   expand:'<path d="M9 3H3v6M15 3h6v6M3 15v6h6M21 15v6h-6"/>',
   shrink:'<path d="M3 9h6V3M21 9h-6V3M9 21v-6H3M15 21v-6h6"/>',
   unfold:'<path d="M6 5l6 5 6-5M6 14l6 5 6-5"/>',
   fold:'<path d="M6 10l6-5 6 5M6 19l6-5 6 5"/>'
  }
  const svg=k=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'+paths[k]+'</svg>'
  const icon=(k,label,extra='')=>`<button type="button" class="writingIcon" aria-label="${label}" title="${label}" data-tip="${label}" ${extra}>${svg(k)}</button>`
  wrap.innerHTML='<div class="rail siblings" id="chapter-siblings"><small>01　作品与章节</small><div></div></div><div class="rail outline" id="chapter-outline"><small>02　本章大纲</small><div class="bar">'+icon('unfold','全部展开')+icon('fold','全部收起')+'</div><div class="outlineRows"></div></div>'
  wrap.append(form)
  const bar=document.createElement('div');bar.className='bar sideSwitch';
  bar.innerHTML=icon('shelves','作品与章节','aria-controls="chapter-siblings"')+icon('outline','本章大纲','aria-controls="chapter-outline"')+(save?icon('expand','沉浸码字（Esc 退出）','data-writing-focus aria-pressed="false"'):'')
  wrap.before(bar)
  const side=wrap.firstElementChild,nav=side.nextElementSibling
  const describe=(button,label)=>{button.setAttribute('aria-label',label);button.title=label;button.dataset.tip=label}
  for(const [i,col] of [side,nav].entries()){
   const key='chapter.side.'+i,button=bar.children[i],name=i?'本章大纲':'作品与章节'
   col.hidden=innerWidth<980||localStorage.getItem(key)==='off'
   function sync(){
    button.setAttribute('aria-pressed',String(!col.hidden));button.setAttribute('aria-expanded',String(!col.hidden))
    describe(button,(col.hidden?'展开':'收起')+name)
   }
   button.onmousedown=e=>e.preventDefault()
   button.onclick=()=>{col.hidden=!col.hidden;localStorage.setItem(key,col.hidden?'off':'on');sync()}
   sync()
  }
  const focusButton=bar.querySelector('[data-writing-focus]')
  if(focusButton){
   let transition=0
   focusButton.onmousedown=e=>e.preventDefault()
   focusButton.onclick=()=>{
    const host=root.closest('dialog')
    if(!host)return
    const top=host.scrollTop,hostTop=host.getBoundingClientRect().top
    const anchor=[...form.querySelectorAll('.storyText .ProseMirror > *')].find(el=>el.getBoundingClientRect().bottom>hostTop+80&&el.getBoundingClientRect().top<hostTop+host.clientHeight)
    const offset=anchor?.getBoundingClientRect().top
    const active=wrap.classList.toggle('writingFocus')
    focusButton.innerHTML=svg(active?'shrink':'expand')
    focusButton.setAttribute('aria-pressed',String(active))
    describe(focusButton,active?'退出沉浸码字（Esc）':'沉浸码字（Esc 退出）')
    const seq=++transition
    requestAnimationFrame(()=>{
     if(seq!==transition||!form.isConnected)return
     if(anchor?.isConnected)host.scrollTop+=anchor.getBoundingClientRect().top-offset
     else host.scrollTop=top
    })
   }
   root.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&wrap.classList.contains('writingFocus')&&e.target.closest('dialog')===root.closest('dialog')){
     e.preventDefault();e.stopPropagation();focusButton.click()
    }
   },true)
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
  nav.querySelectorAll('.bar button').forEach((b,i)=>{b.onmousedown=e=>e.preventDefault();b.onclick=()=>{closed=new Set(i?heads.keys():[]);render()}})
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
  return `<div class="backRefs"><h3 class="rule">其他档案反向引用　${incoming.length}</h3>${[true,false].map(isChar=>{
   const items=incoming.filter(a=>(a.kind==='character')===isChar)
   return items.length?`<h4>${isChar?'人物档案':'设定百科'}（${items.length}）</h4>${items.map(a=>row(a,Connections.labels(a,r.id))).join('')}`:''
  }).join('')||'<p>暂无其他档案引用</p>'}<h3 class="rule">章节引用　${chapters.length}</h3>${[...groups.values()].map(items=>'<h4>'+esc(label(items[0]))+'</h4>'+items.map(a=>row(a)).join('')).join('')||'<p>暂无章节引用</p>'}</div>`
 }
 // Display the same-world archive type and ordinal, never a truncated UUID.
 const targetLabel=t=>Desk.recordLabel(t)
 function connections(root,ed,c,save,follow){
  const host=document.createElement('details')
  host.className='chapterLinks'
  const at=root.querySelector('.storyTools')||root.querySelector('.storyText')
  at.before(host)
  const key='chapter.links.'+c.id
  host.open=localStorage.getItem(key)==='open'
  host.ontoggle=()=>localStorage.setItem(key,host.open?'open':'closed')
  if(save)c.links??=[]
  function draw(){
   const manual=new Set((c.links||[]).map(l=>l.target)),body=new Map()
   Catalog.visit(ed.getJSON(),n=>{if(n.type==='reference')body.set(n.attrs.id,(body.get(n.attrs.id)||0)+1)})
   const ids=new Set([...manual,...body.keys()])
   const targets=Catalog.targets(c),items=targets.filter(a=>ids.has(a.id))
   const summary='本章关联档案（'+items.length+'）'
   host.innerHTML=`<summary>${summary}</summary><p class="chapterRefHint">正文引用 ${items.filter(a=>body.has(a.id)).length} 份 · 手动关联 ${items.filter(a=>manual.has(a.id)).length} 份（同一档案只计一次）</p>${items.length?'':'<p>暂无关联档案（0）</p>'}${['character','entry','location','organization','event'].map(kind=>{
    const group=items.filter(a=>a.kind===kind)
    return group.length?`<h4>${kind==='character'?'人物档案':Model.kinds[kind]}（${group.length}）</h4>${group.map(a=>`<div class="refRow"><button type="button" data-open="${a.id}">${esc(targetLabel(a))}</button><small>${body.has(a.id)?'正文 '+body.get(a.id)+' 处':''}${body.has(a.id)&&manual.has(a.id)?' · ':''}${manual.has(a.id)?'手动关联':''}</small>${save&&manual.has(a.id)?`<button type="button" data-cut="${a.id}" title="仅移除手动关联">移除</button>`:''}</div>`).join('')}`:''
   }).join('')}${save?'<button type="button" data-add>＋ 添加关联</button><p class="chapterRefHint">正文引用请使用 [[ 或工具栏图标；在正文中删除引用不会删除原档案。</p>':''}`
   host.onclick=async e=>{
    const d=e.target.closest('button')?.dataset||{}
    if(d.open)follow?follow(d.open):Desk.follow(d.open)
    if(d.cut){c.links=c.links.filter(l=>l.target!==d.cut);Desk.touch();draw()}
    if(d.add!==undefined){
     const candidates=targets.filter(a=>!manual.has(a.id))
     const box=Manuscript.dialog('关联档案',`<input type="search" placeholder="搜索档案"><div class="choices">${candidates.map(a=>`<label class="refRow">${esc(targetLabel(a))}<input type="checkbox" value="${a.id}"></label>`).join('')||'<p>暂无可添加的档案</p>'}</div><button class="solid">确认添加</button>`)
     box.querySelector('input').oninput=e=>box.querySelectorAll('label').forEach(l=>l.hidden=!l.textContent.toLowerCase().includes(e.target.value.trim().toLowerCase()))
     box.querySelector('.solid').onclick=()=>{
      for(const input of box.querySelectorAll(':checked'))c.links.push({target:input.value,label:''})
      box.close();Desk.touch();draw()
     }
    }
   }
  }
  let last=''
  ed.on('update',()=>{const refs=[];Catalog.visit(ed.getJSON(),n=>{if(n.type==='reference')refs.push(n.attrs.id)});const next=JSON.stringify(refs);if(next!==last){last=next;draw()}})
  draw()
 }
 document.addEventListener('cancel',e=>{
  if(e.target.id!=='panel')return
  const active=e.target.querySelector('.writingGrid.writingFocus')
  if(active){
   e.preventDefault();e.stopImmediatePropagation()
   active.previousElementSibling?.querySelector('[data-writing-focus]')?.click()
  }
 },true)
 return {index,meta,outline,label,references,targetLabel}
})()
