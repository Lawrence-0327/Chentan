const Characters=(()=>{
  const chapters=['基础信息','外貌设定','人物内核','人物经历','人际关系','视觉档案','创作备注','自定义字段']
  const types={text:'短文本',long:'长文本',number:'数字',date:'日期',select:'单选',multi:'多选',image:'图片',link:'关联词条'}
  const labels=[
    '英文名 别名 称谓 性别 年龄 生日 身高 体重 种族 国籍 出生地 职业 所属组织 人物定位 身份 阵营 生存状态 重要程度 标签',
    '发色 瞳色 体型 代表色 外貌特征 服装特点 特殊标记',
    '性格特点 优点 缺陷 核心欲望 核心恐惧 价值观 人生信念 行为逻辑 道德底线 内在矛盾 人物困境 人物成长弧',
    '背景故事 童年经历 重要事件 人生转折 当前状态 人物结局','','',
    '创作灵感 人物原型 设计思路 废弃设定 待补充内容'
  ]
  function defaults(r){
    return labels.flatMap((s,section)=>s?s.split(' ').map((key,i)=>({key,label:key,section,
      type:section>=2||section===1&&i>=4?'long':'text',value:({'英文名':r.english,'标签':r.tags})[key]||''})):[])
  }
  const vals=(r,k)=>r.fields?.find(f=>f.key===k&&!f.hidden)?.value||''
  const keywords=r=>[r.name,r.body,r.epigraph,r.tags,...(r.fields||[]).map(f=>f.value),...(r.photos||[]).map(p=>p.caption),...(r.relations||[]).flatMap(x=>Object.values(x))].join(' ').toLowerCase()
  const world=r=>worlds.find(w=>w.id===r.worldId)
  const main=r=>Studio.main(r)
  const options=(pairs,current)=>pairs.map(([v,label])=>`<option value="${esc(v)}" ${v===current?'selected':''}>${esc(label)}</option>`).join('')
  function mount(html){
    show(html)
    panel.classList.add('folio')
    return panel.querySelector('section')
  }
  function url(p){const u=URL.createObjectURL(p.blob);urls.push(u);return u}
  function picture(p){return `<img loading="lazy" alt="${esc(p.caption||p.type)}" src="${url(p)}">`}
  function plate(r){
    if(main(r))return r.focal?picture(main(r)).replace('<img ',`<img style="object-position:${Number(r.focal[0])}% ${Number(r.focal[1])}%" `):picture(main(r))
    const angle=parseInt(r.id.slice(0,4),16)%130-65
    return `<svg class="plate" viewBox="0 0 300 350" aria-label="角色轨道纹章">
    <g stroke-width=".6"><path d="M15 175H285M150 12V338" stroke-dasharray="2 4"/>
    <circle cx="150" cy="175" r="99" stroke-dasharray="1 5"/><circle cx="150" cy="175" r="85"/>
    <g transform="rotate(${angle} 150 175)"><circle cx="150" cy="175" r="57" fill="currentColor"/>
    <ellipse cx="150" cy="175" rx="141" ry="39"/><circle cx="291" cy="175" r="4" fill="currentColor"/>
    <path d="M98 211Q150 218 202 211" stroke="var(--bg)"/><ellipse cx="150" cy="175" rx="110" ry="74" transform="rotate(58 150 175)"/></g></g>
    <path d="M15 24h14m-7 -7v14M271 326h14m-7 -7v14"/></svg>`
  }
  let state={view:localStorage.charView||'grid',sort:localStorage.charSort||'updatedAt'}
  const filters=['标签','身份','阵营','生存状态','重要程度']
  const tokens=(r,k)=>String(vals(r,k)).split(k==='标签'?/[，,、;；\s]+/:/[，,、;；]+/).map(s=>s.trim()).filter(Boolean)
  const ranked=(a,b)=>(a.rank??1e9)-(b.rank??1e9)||a.createdAt.localeCompare(b.createdAt)
  function workshop(list){
    const box=document.createElement('dialog')
    box.className='decision charTools'
    const group=new Set(list.map(r=>r.id)),order=people.slice().sort(ranked)
    const rows=order.filter(r=>group.has(r.id)),checked=new Set()
    box.innerHTML=`<small>CHARACTERS　/　INDEX</small><h3 class="displayTitleFixed">排序与标签</h3>
     <div class="bar"><button id="allChar">全选</button><select id="tagMode"><option value="add">添加标签</option><option value="remove">移除标签</option><option value="replace">替换标签</option></select></div>
     <input id="tagText" placeholder="勾选角色后输入标签，逗号分隔"><div class="charRows"></div>
     <div class="bar"><button id="abortChar">取消</button><button class="solid" id="saveChar">保存排序与标签</button></div>`
    document.body.append(box)
    const q=s=>box.querySelector(s)
    function refreshRows(){
      q('.charRows').innerHTML=rows.map((r,i)=>`<div class="rankRow"><label><input type="checkbox" ${checked.has(r.id)?'checked':''}>${esc(r.name)}<small>　${esc(world(r).name)}　${esc(r.tags||'')}</small></label><button aria-label="上移" ${i?'':'disabled'}>↑</button><button aria-label="下移" ${i===rows.length-1?'disabled':''}>↓</button></div>`).join('')
      box.querySelectorAll('.rankRow').forEach((el,i)=>{
        const r=rows[i]
        el.querySelector('input').onchange=e=>e.target.checked?checked.add(r.id):checked.delete(r.id)
        el.querySelectorAll('button').forEach((b,k)=>b.onclick=()=>{
          const j=i+(k?1:-1)
          ;[rows[i],rows[j]]=[rows[j],rows[i]];refreshRows()
        })
      })
      q('#allChar').textContent=checked.size===rows.length?'取消全选':'全选'
    }
    refreshRows()
    q('#allChar').onclick=()=>{if(checked.size===rows.length)checked.clear();else rows.forEach(r=>checked.add(r.id));refreshRows()}
    q('#abortChar').onclick=()=>box.close()
    q('#saveChar').onclick=async e=>{
      const mode=q('#tagMode').value,split=v=>v.split(/[，,、;；\s]+/).filter(Boolean),tags=split(q('#tagText').value)
      if(tags.length&&!checked.size)return Desk.notify('请先勾选角色。')
      if(tags.length&&mode==='replace'&&!await Desk.confirmBox('替换所选 '+checked.size+' 位角色的全部标签？'))return
      const reordered=order.filter(r=>group.has(r.id)).some((r,i)=>rows[i]!==r)
      let index=0
      const changes=[]
      order.forEach((orig,rank)=>{
        const r=group.has(orig.id)?rows[index++]:orig
        const next=reordered?{...r,rank}:{...r}
        if(tags.length&&checked.has(r.id)){
          const old=split(r.tags||vals(r,'标签'))
          next.tags=[...new Set(mode==='add'?old.concat(tags):mode==='remove'?old.filter(t=>!tags.includes(t)):tags)].join('，')
          const fields=r.fields||defaults(r)
          next.fields=fields.map(f=>f.key==='标签'?{...f,value:next.tags}:f)
          if(!fields.some(f=>f.key==='标签'))next.fields.push({key:'标签',label:'标签',section:0,type:'text',value:next.tags})
        }
        if(r.rank!==next.rank||r.tags!==next.tags)changes.push({...next,updatedAt:new Date().toISOString()})
      })
      try{e.target.disabled=true;await Archive.batch(changes);refresh();state.sort=localStorage.charSort='rank';box.close();library()}
      catch(err){e.target.disabled=false;failure(err)}
    }
    box.onclose=()=>box.remove();box.showModal()
  }
  function focusImage(r){
    const box=document.createElement('dialog'),src=URL.createObjectURL(main(r).blob)
    box.className='decision charTools'
    box.innerHTML=`<small>PORTRAIT　/　FOCUS</small><h3>主图焦点</h3><img src="${src}" style="width:100%;height:35vh;object-fit:cover">
    ${['水平','垂直'].map((v,i)=>`<label>${v}<input type="range" min="0" max="100" value="${Number(r.focal?.[i]??50)}"></label>`).join('')}
    <div class="bar"><button>取消</button><button class="solid">保存焦点</button></div>`
    document.body.append(box)
    const values=()=>[...box.querySelectorAll('input')].map(n=>+n.value)
    box.oninput=()=>box.querySelector('img').style.objectPosition=values().map(n=>n+'%').join(' ')
    box.oninput();box.querySelector('button').onclick=()=>box.close()
    box.querySelector('.solid').onclick=async()=>{try{await Archive.save({...r,focal:values()});refresh();box.close();read(people.find(x=>x.id===r.id))}catch(e){failure(e)}}
    box.onclose=()=>{URL.revokeObjectURL(src);box.remove()};box.showModal()
  }
  function captureLibrary(){
    const saved={...state},top=panel.scrollTop
    return ()=>{state={...saved};library();Desk.restoreScroll(top)}
  }
  function library(scope){
    if(scope!==undefined&&scope!==state.world)state={view:state.view,sort:state.sort,world:scope}
    Desk.context(2,state.world||'')
    if(!worlds.some(w=>w.id===state.world))state.world=''
    const all=state.trash?Archive.all().filter(r=>r.deleted&&r.kind==='character'&&world(r)):people
    const list=all.filter(r=>!state.world||r.worldId===state.world)
    const selects=filters.map(k=>{
      const values=[...new Set(list.flatMap(r=>tokens(r,k)))]
      if(!values.includes(state[k]))state[k]=''
      return `<select aria-label="${k}" data-filter="${k}">${options([['',k],...values.map(v=>[v,v])],state[k])}</select>`
    }).join('')
    const root=mount(`<div class="bar moduleHeading"><h2><span class="displayTitleFixed">${state.trash?'已删除角色':'角色档案'}</span> <small>INDEX / <span id="total"></span></small></h2>
      ${state.trash?'<button data-action="trash">← 返回角色库</button>':`<button class="uiIcon" data-action="trash" title="回收站" aria-label="回收站">${UIIcons.svg('trash')}</button>`}${state.trash?'':'<button data-action="workshop">排序与标签</button>'}<button data-action="templates">角色模板</button>
      <button class="solid" data-action="new">＋ 新建角色</button></div>
      <div class="archiveFilterBox"><div class="bar controls"><input id="query" type="search" aria-label="检索角色" placeholder="检索姓名、标签、正文…" value="${esc(state.q)}">
      <select data-filter="sort" aria-label="排序">${options([['updatedAt','最近修改'],['createdAt','最近创建'],['name','姓名排序'],['rank','自定义排序']],state.sort)}</select>
      <button class="uiIcon" data-action="fav" aria-label="仅显示收藏角色" title="${state.fav?'取消收藏筛选':'仅显示收藏角色'}" aria-pressed="${!!state.fav}">${UIIcons.svg('star')}</button>
      <span class="viewModes" role="group" aria-label="角色库视图"><button class="uiIcon" data-action="view" data-view="grid" title="卡片视图" aria-label="卡片视图" aria-pressed="${state.view==='grid'}">${UIIcons.svg('grid')}</button><button class="uiIcon" data-action="view" data-view="lines" title="列表视图" aria-label="列表视图" aria-pressed="${state.view==='lines'}">${UIIcons.svg('list')}</button></span></div>
      <div class="bar filters">${selects}<button class="uiIcon" data-action="clear" title="重置筛选" aria-label="重置筛选">${UIIcons.svg('reset')}</button></div></div>
      <div id="shelf" class="${state.view==='grid'?'cards':'lines'}"></div>`)
    function draw(){
      release()
      const matches=list.filter(r=>(!state.fav||r.favorite)&&filters.every(k=>!state[k]||tokens(r,k).includes(state[k]))&&
        keywords(r).includes((state.q||'').trim().toLowerCase()))
        .sort((a,b)=>state.sort==='rank'?ranked(a,b):state.sort==='name'?a.name.localeCompare(b.name,'zh'):b[state.sort].localeCompare(a[state.sort]))
      root.querySelector('#total').textContent=pad(matches.length)
      root.querySelector('#shelf').innerHTML=matches.map(r=>`<article>
        <button class="entry" data-open="${r.id}"><span class="art">${plate(r)}</span>
        <span class="summary"><small>${esc(world(r).name)}　/　${esc(vals(r,'身份')||vals(r,'人物定位')||'角色')}</small>
        <strong>${esc(r.name)}</strong><span>${esc([vals(r,'阵营'),vals(r,'生存状态'),r.tags].filter(Boolean).join(' · '))}</span></span></button>
        ${state.trash?`<button class="star" data-star="${r.id}">恢复</button>`:`<button class="star uiIcon" data-star="${r.id}" aria-label="收藏角色" title="${r.favorite?'取消收藏角色':'收藏角色'}" aria-pressed="${!!r.favorite}">${UIIcons.svg('star')}</button>`}</article>`).join('')||
        (list.length?'<p>暂无匹配的角色。请调整筛选条件。</p>':'<div class="vacant"><p>暂无角色</p><button class="solid" data-action="new">＋ 新建角色</button></div>')
    }
    draw()
    if(!state.trash)archiveShortcuts(root.querySelector('#shelf'),()=>library())
    root.querySelector('#query').oninput=e=>{state.q=e.target.value;draw()}
    root.onchange=e=>{
      const k=e.target.dataset.filter
      if(!k)return
      state[k]=e.target.value;if(k==='sort')localStorage.charSort=state[k]
      if(k==='world')library();else draw()
    }
    root.onclick=async e=>{
      const d=e.target.closest('button')?.dataset
      if(!d)return
      const w=state.world||worlds[selected]?.id
      try{
        if(d.open||d.star){
          const r=all.find(r=>r.id===(d.open||d.star))
          if(state.trash){if(await Desk.confirmBox('恢复「'+r.name+'」？'))await update({...r,deleted:false},library)}
          else if(d.open){
            const restore=captureLibrary()
            read(r);Desk.bindBack(restore,'角色库')
          }
          else await update({...r,favorite:!r.favorite},library)
          return
        }
        switch(d.action){
          case 'workshop':return workshop([...root.querySelectorAll('[data-open]')].map(b=>all.find(r=>r.id===b.dataset.open)))
          case 'new':return Desk.create('character',state.world||'')
          case 'templates':return w?Editor.templates(w):edit(1)
          case 'trash':state.trash=!state.trash;break
          case 'fav':state.fav=!state.fav;break
          case 'view':if(d.view===state.view)return;localStorage.charView=state.view=d.view;break
          case 'clear':state={view:state.view,sort:'updatedAt',trash:state.trash,world:state.world};break
        }
        library()
      }catch(err){failure(err)}
    }
  }
  async function update(r,done){
    await Archive.save(r);refresh()
    if(panel.open)done()
  }
  function preview(photos,i){
    const box=document.createElement('dialog')
    box.className='viewer'
    document.body.append(box)
    let src
    function draw(){
      URL.revokeObjectURL(src)
      const p=photos[i];src=URL.createObjectURL(p.blob)
      box.innerHTML=`<div class="bar"><button data-move="-1">← 上一张</button><small>${pad(i+1)} / ${pad(photos.length)}</small><button data-move="1">下一张 →</button><button data-close>关闭 ×</button></div><img src="${src}" alt="原图"><p>${esc(p.type)}　${esc(p.caption)}</p>`
    }
    function step(n){i=(i+n+photos.length)%photos.length;draw()}
    box.onclick=e=>{if(e.target.tagName==='IMG')e.target.classList.toggle('zoomed');else if(e.target.dataset.move)step(+e.target.dataset.move);else if(e.target.closest('[data-close]'))box.close()}
    box.onkeydown=e=>{if(e.key==='ArrowRight')step(1);if(e.key==='ArrowLeft')step(-1)}
    box.onclose=()=>{URL.revokeObjectURL(src);box.remove()}
    draw();box.showModal()
  }
  function refs(r,target){return Catalog.links(r).has(target)||r.relations?.some(x=>x.target===target)||r.fields?.some(f=>f.type==='link'&&f.value===target)}
  // Derive a character's experiences from the existing same-world event records.
  // References in either direction (including document references and legacy
  // typed association fields) collapse into a single event row. No data writes.
  function chronology(r){
    const groups=new Map(),eraNames=Years.calendars(r.worldId)
    for(const event of Catalog.all(r.worldId).filter(x=>x.kind==='event'&&(refs(r,x.id)||refs(x,r.id)))){
      const o=Years.read(event),name=o.time.calendar.trim(),key=name.toLocaleLowerCase()
      if(!groups.has(key))groups.set(key,{name:eraNames.find(n=>n.toLocaleLowerCase()===key)||name,events:[]})
      groups.get(key).events.push(o)
    }
    const ordered=[...groups.values()].sort((a,b)=>!a.name?1:!b.name?-1:a.name.localeCompare(b.name,'zh'))
    const field=(o,k)=>String(o.extra?.find(x=>x.name===k)?.value||'').trim()
    const number=n=>n==null?'':String(n)
    function timeLabel(o){
      const start=field(o,'发生时间'),end=field(o,'结束时间')
      const first=start||number(o.time.start),last=end||number(o.time.end)
      const label=[first,last&&last!==first?last:''].filter(Boolean).join(' — ')
      if(o.time.start==null)return label?'未定时间 · '+label:'未定时间'
      return (o.time.precision==='约略'&&!/约|左右|前后/.test(label)?'约 ':'')+(label||'未定时间')
    }
    const count=ordered.reduce((n,g)=>n+g.events.length,0)
    const row=o=>{
      const body=String(o.summary||o.body||(o.doc?Catalog.text(o.doc):'')).replace(/\s+/g,' ').trim(),chars=[...body],preview=chars.slice(0,76).join('')+(chars.length>76?'…':'')
      return `<li><button type="button" data-history-event="${o.id}" class="experienceEvent" title="查看事件档案 · ${esc(o.name)}"><small class="experienceDate">${esc(timeLabel(o))}</small><span><strong>${esc(o.name)}</strong>${preview?`<span class="experienceSummary">${esc(preview)}</span>`:''}</span><span aria-hidden="true" class="experienceArrow">↗</span></button></li>`
    }
    return `<details class="characterChronology" open><summary>关联历史事件 <small>${pad(count)} 个</small></summary>
      ${count?ordered.map(group=>`<div class="experienceEra"><h4>${esc(group.name||'未指定纪元')}</h4><ol>${group.events.sort((a,b)=>(a.time.start??Infinity)-(b.time.start??Infinity)||a.createdAt.localeCompare(b.createdAt)||a.id.localeCompare(b.id)).map(row).join('')}</ol></div>`).join(''):'<p class="experienceEmpty">尚未关联历史事件。在历史纪年中关联此角色，或在事件正文引用此角色后，经历将自动显示在这里。</p>'}
      <button type="button" data-history-timeline class="experienceTimeline">查看本世界历史纪年 ↗</button>
    </details>`
  }
  function read(r,returnMap){
    Desk.context(2,r.worldId,r)
    const root=mount("")
    const w=world(r), photos=Studio.photos(r)
    if(state.trash||state.world!==r.worldId)state={view:state.view,sort:state.sort,world:r.worldId}
    const related=Catalog.back(r)
    const link=target=>{
      const obj=Archive.byId(target)
      return obj?`<button class="inline" data-link="${obj.id}">${esc(obj.name)} ↗</button>`:'已删除'
    }
    const attrs=(r.fields||[]).filter(f=>!f.hidden&&f.value?.length)
    const section=(i,html)=>html?`<div class="chapter"><h3><small>${pad(i+1)} /</small> ${chapters[i]}</h3>${html}</div>`:''
    const content=chapters.map((c,i)=>{
      let html=''
      if(i===4){
        html=Bonds.view(r).map(x=>`<div class="bond"><small>${x.direction==='both'?'双向':x.direction==='single'?'单向 →':'旧关系'}</small>　${link(x.target)}　${esc(x.name)}
          ${['描述','我的认知','对方认知','关系变化'].map((l,j)=>x['v'+j]?`<p><small>${l}　</small>${esc(x['v'+j])}</p>`:'').join('')}</div>`).join('')
        if(r.links?.length)html+='<p>关联档案　'+r.links.map(x=>esc(x.label)+' '+link(x.target)).join('　')+'</p>'
      }else if(i===5&&photos.length)html='<div class="gallery">'+photos.map((p,j)=>`<button data-photo="${j}">${picture(p)}<small>${esc(p.type)}　${esc(p.caption)}</small></button>`).join('')+'</div>'
      const fields=attrs.filter(f=>f.section===i).map(f=>{
        const v=f.type==='link'?link(f.value):f.type==='image'?photos.map((p,j)=>p.id===f.value?`<button data-photo="${j}">${picture(p)}</button>`:'').join(''):esc([f.value].flat().join('、'))
        return `<div class="${f.type==='long'?'span':''}"><small>${esc(f.label)}</small><p>${v}</p></div>`
      }).join('')
      return section(i,html+(fields?'<div class="facts">'+fields+'</div>':'')+(i===3?chronology(r):''))
    }).join('')
    root.innerHTML=(`<div class="bar actions"><button data-action="back">← ${typeof returnMap==='function'?'地图档案':'角色库'}</button>
      ${main(r)?'<button data-action="focus">主图焦点</button>':''}<button class="uiIcon" data-action="copy" title="复制角色" aria-label="复制角色">${UIIcons.svg('copy')}</button>
      <button data-action="delete">删除</button><button class="uiIcon" data-action="edit" title="编辑角色" aria-label="编辑角色">${UIIcons.svg('edit')}</button><button class="uiIcon" data-action="publish" title="导出角色" aria-label="导出角色">${UIIcons.svg('download')}</button></div>
      <div class="spread"><div class="portrait"><div class="bar"><small>FIG.　${id(1,people.indexOf(r))}</small>＋</div>
      ${photos.length?`<button class="hero" data-photo="${photos.findIndex(p=>p.id===main(r)?.id)}">${plate(r)}</button>`:plate(r)}
      <div class="bar"><button data-action="world">${esc(w.name)} ↗</button><small>${new Date(r.updatedAt).toLocaleDateString('zh-CN')}</small></div></div>
      <div class="reading"><small>PERSONAL ARCHIVE　 /　人物志</small><h2 class="displayTitleDynamic">${esc(r.name)}</h2>
      <em>${esc(vals(r,'英文名'))}</em>${r.epigraph?`<blockquote>${esc(r.epigraph)}</blockquote>`:''}<p class="intro">${esc(r.body)}</p>${content||'<p>尚未填写设定。</p>'}</div></div>`)
    root.querySelector('.reading').insertAdjacentHTML('beforeend',Chapters.references(r))
    if(typeof returnMap==='function')Desk.bindBack(returnMap,'返回舆图')
    else{const restore=captureLibrary();Desk.bindBack(restore,'角色库')}
    const gallery=root.querySelector('.reading .gallery')
    if(gallery){
      const observer=new ResizeObserver(entries=>{
        for(const {target} of entries)target.style.gridRowEnd='span '+(Math.ceil(target.getBoundingClientRect().height)+18)
      })
      for(const tile of gallery.children)observer.observe(tile)
    }
    const linkedMaps=MapFiles.pages(w).filter(m=>m.info?.refs?.includes(r.id))
    if(linkedMaps.length)root.querySelector('.reading').insertAdjacentHTML('beforeend','<h3>关联地图</h3>'+linkedMaps.map(m=>`<button class="inline" onclick="MapFiles.read('${w.id}','${m.id||''}'||null)">${esc(m.name)} ↗</button>`).join(''))
    const original=root.querySelector('.hero img')
    if(original){
      const copy=original.cloneNode();copy.className='closeup';root.querySelector('.portrait').append(copy)
    }
    root.onclick=async e=>{
      const d=e.target.closest('button')?.dataset
      if(!d)return
      if(d.action==='focus')return focusImage(r)
      if(d.photo!==undefined)return preview(photos,+d.photo)
      if(d.link){
        const target=Archive.byId(d.link)
        return Desk.follow(target.id)
      }
      if(d.historyEvent||'historyTimeline' in d){
        const prior=root.previousView,top=panel.scrollTop,expanded=root.querySelector('.characterChronology').open
        const restore=()=>{
          const live=Archive.byId(r.id)
          if(!live)return prior?prior.fn():library(r.worldId)
          read(live)
          if(prior)Desk.bindBack(prior.fn,prior.label)
          const details=panel.querySelector('.characterChronology')
          if(details)details.open=expanded
          Desk.restoreScroll(top)
        }
        if(d.historyEvent)return Desk.follow(d.historyEvent,restore,r.name)
        Charts.chronology(r.worldId)
        return Desk.bindBack(restore,r.name)
      }
      try{
        switch(d.action){
          case 'back':return typeof returnMap==='function'?returnMap():library()
          case 'world':return detail(0,worlds.indexOf(w))
          case 'publish':return Publication.open(r)
          case 'edit':{const prev=root.previousView;return Editor.open(r,w.id,false,null,null,prev)}
          case 'copy':return await copyRecord(r)
          case 'delete':return await removeRecord(r,()=>library(w.id))
        }
      }catch(err){failure(err)}
    }
  }
  async function copyRecord(r){
    const copy={...structuredClone(r),...Model.create('character',r.name+' · 副本',r.worldId),body:r.body,favorite:false}
    await update(copy,()=>read(Archive.byId(copy.id)))
  }
  async function removeRecord(r,done){
    if(await Desk.confirmBox(`确认删除「${r.name}」？有 ${Catalog.back(r).length} 条记录关联此档案，可在角色库回收站恢复。`,undefined,'移入回收站'))
      await update({...r,deleted:true},done)
  }
  return {captureLibrary,copyRecord,removeRecord,library,read,plate,picture,chapters,options,defaults,types,keywords,preview,refs,mount}
})()
