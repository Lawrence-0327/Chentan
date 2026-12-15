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
    if(main(r))return picture(main(r))
    const angle=parseInt(r.id.slice(0,4),16)%130-65
    return `<svg class="plate" viewBox="0 0 300 350" aria-label="角色轨道纹章">
    <g stroke-width=".6"><path d="M15 175H285M150 12V338" stroke-dasharray="2 4"/>
    <circle cx="150" cy="175" r="99" stroke-dasharray="1 5"/><circle cx="150" cy="175" r="85"/>
    <g transform="rotate(${angle} 150 175)"><circle cx="150" cy="175" r="57" fill="currentColor"/>
    <ellipse cx="150" cy="175" rx="141" ry="39"/><circle cx="291" cy="175" r="4" fill="currentColor"/>
    <path d="M98 211Q150 218 202 211" stroke="var(--bg)"/><ellipse cx="150" cy="175" rx="110" ry="74" transform="rotate(58 150 175)"/></g></g>
    <path d="M15 24h14m-7 -7v14M271 326h14m-7 -7v14"/></svg>`
  }
  let state={view:localStorage.charView||'grid',sort:'updatedAt'}
  const filters=['标签','身份','阵营','生存状态','重要程度']
  const tokens=(r,k)=>String(vals(r,k)).split(k==='标签'?/[，,、;；\s]+/:/[，,、;；]+/).map(s=>s.trim()).filter(Boolean)
  function library(scope){
    if(scope!==undefined)state={view:state.view,sort:state.sort,world:scope}
    Desk.context(2,state.world||'')
    if(!worlds.some(w=>w.id===state.world))state.world=''
    const all=state.trash?Archive.all().filter(r=>r.deleted&&r.kind==='character'&&world(r)):people
    const list=all.filter(r=>!state.world||r.worldId===state.world)
    const selects=filters.map(k=>{
      const values=[...new Set(list.flatMap(r=>tokens(r,k)))]
      if(!values.includes(state[k]))state[k]=''
      return `<select aria-label="${k}" data-filter="${k}">${options([['',k],...values.map(v=>[v,v])],state[k])}</select>`
    }).join('')
    const root=mount(`<div class="bar"><h2>${state.trash?'已删除角色':'角色档案'} <small>INDEX / <span id="total"></span></small></h2>
      <button data-action="trash">${state.trash?'返回角色库':'回收站'}</button><button data-action="templates">角色模板</button>
      <button class="solid" data-action="new">＋ 新建角色</button></div>
      <div class="bar controls"><input id="query" type="search" placeholder="检索姓名、标签、正文…" value="${esc(state.q)}">
      <select data-filter="world" aria-label="所属世界">${options([['','全部世界'],...worlds.map(w=>[w.id,w.name])],state.world)}</select>
      <select data-filter="sort" aria-label="排序">${options([['updatedAt','最近修改'],['createdAt','最近创建'],['name','姓名排序']],state.sort)}</select>
      <button data-action="fav" aria-pressed="${!!state.fav}">${state.fav?'★':'☆'} 收藏</button>
      <button data-action="view">${state.view==='grid'?'列表':'卡片'}视图</button></div>
      <div class="bar filters">${selects}<button data-action="clear">重置</button></div>
      <div id="shelf" class="${state.view==='grid'?'cards':'lines'}"></div>`)
    function draw(){
      release()
      const matches=list.filter(r=>(!state.fav||r.favorite)&&filters.every(k=>!state[k]||tokens(r,k).includes(state[k]))&&
        keywords(r).includes((state.q||'').trim().toLowerCase()))
        .sort((a,b)=>state.sort==='name'?a.name.localeCompare(b.name,'zh'):b[state.sort].localeCompare(a[state.sort]))
      root.querySelector('#total').textContent=pad(matches.length)
      root.querySelector('#shelf').innerHTML=matches.map(r=>`<article>
        <button class="entry" data-open="${r.id}"><span class="art">${plate(r)}</span>
        <span class="summary"><small>${esc(world(r).name)}　/　${esc(vals(r,'身份')||vals(r,'人物定位')||'角色')}</small>
        <strong>${esc(r.name)}</strong><span>${esc([vals(r,'阵营'),vals(r,'生存状态'),r.tags].filter(Boolean).join(' · '))}</span></span></button>
        <button class="star" data-star="${r.id}" aria-label="${state.trash?'恢复':'收藏角色'}">${state.trash?'恢复':r.favorite?'★':'☆'}</button></article>`).join('')||
        '<p>暂无匹配的角色。</p>'
    }
    draw()
    root.querySelector('#query').oninput=e=>{state.q=e.target.value;draw()}
    root.onchange=e=>{
      const k=e.target.dataset.filter
      if(!k)return
      state[k]=e.target.value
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
          else if(d.open)read(r)
          else await update({...r,favorite:!r.favorite},library)
          return
        }
        switch(d.action){
          case 'new':return Desk.create('character',state.world||'')
          case 'templates':return w?Editor.templates(w):edit(1)
          case 'trash':state.trash=!state.trash;break
          case 'fav':state.fav=!state.fav;break
          case 'view':localStorage.charView=state.view=state.view==='grid'?'lines':'grid';break
          case 'clear':state={view:state.view,sort:'updatedAt',trash:state.trash};break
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
  function read(r){
    Desk.context(2,r.worldId,r)
    const root=mount("")
    const w=world(r), photos=Studio.photos(r)
    if(state.trash||state.world&&state.world!==r.worldId)state={view:state.view,sort:state.sort,world:r.worldId}
    const related=Catalog.back(r)
    const link=target=>{
      const obj=Archive.active().find(x=>x.id===target)
      return obj?`<button class="inline" data-link="${obj.id}">${esc(obj.name)} ↗</button>`:'已删除'
    }
    const attrs=(r.fields||[]).filter(f=>!f.hidden&&f.value?.length)
    const section=(i,html)=>html?`<div class="chapter"><h3><small>${pad(i+1)} /</small> ${chapters[i]}</h3>${html}</div>`:''
    const content=chapters.map((c,i)=>{
      let html=''
      if(i===4){
        html=(r.relations||[]).map(x=>`<div class="bond">${link(x.target)}　${esc(x.name)}
          ${['描述','我的认知','对方认知','关系变化'].map((l,j)=>x['v'+j]?`<p><small>${l}　</small>${esc(x['v'+j])}</p>`:'').join('')}</div>`).join('')
        if(r.links?.length)html+='<p>关联档案　'+r.links.map(x=>esc(x.label)+' '+link(x.target)).join('　')+'</p>'
        if(related.length)html+='<p>反向引用　'+related.map(x=>esc(Connections.labels(x,r.id))+' '+link(x.id)).join('　')+'</p>'
      }else if(i===5&&photos.length)html='<div class="gallery">'+photos.map((p,j)=>`<button data-photo="${j}">${picture(p)}<small>${esc(p.type)}　${esc(p.caption)}</small></button>`).join('')+'</div>'
      const fields=attrs.filter(f=>f.section===i).map(f=>{
        const v=f.type==='link'?link(f.value):f.type==='image'?photos.map((p,j)=>p.id===f.value?`<button data-photo="${j}">${picture(p)}</button>`:'').join(''):esc([f.value].flat().join('、'))
        return `<div class="${f.type==='long'?'span':''}"><small>${esc(f.label)}</small><p>${v}</p></div>`
      }).join('')
      return section(i,html+(fields?'<div class="facts">'+fields+'</div>':''))
    }).join('')
    root.innerHTML=(`<div class="bar actions"><button data-action="back">← 角色库</button>
      <button data-action="favorite">${r.favorite?'★ 已收藏':'☆ 收藏'}</button><button data-action="copy">复制</button>
      <button data-action="delete">删除</button><button class="solid" data-action="edit">编辑</button><button data-action="publish">导出</button></div>
      <div class="spread"><div class="portrait"><div class="bar"><small>FIG.　${id(1,people.indexOf(r))}</small>＋</div>
      ${photos.length?`<button class="hero" data-photo="${photos.findIndex(p=>p.id===main(r)?.id)}">${plate(r)}</button>`:plate(r)}
      <div class="bar"><button data-action="world">${esc(w.name)} ↗</button><small>${r.updatedAt.slice(0,10)}</small></div></div>
      <div class="reading"><small>PERSONAL ARCHIVE　 /　人物志</small><h2>${esc(r.name)}</h2>
      <em>${esc(vals(r,'英文名'))}</em>${r.epigraph?`<blockquote>${esc(r.epigraph)}</blockquote>`:''}<p class="intro">${esc(r.body)}</p>${content||'<p>尚未填写设定。</p>'}</div></div>`)
    const original=root.querySelector('.hero img')
    if(original){
      const copy=original.cloneNode();copy.className='closeup';root.querySelector('.portrait').append(copy)
    }
    root.onclick=async e=>{
      const d=e.target.closest('button')?.dataset
      if(!d)return
      if(d.photo!==undefined)return preview(photos,+d.photo)
      if(d.link){
        const target=Archive.active().find(x=>x.id===d.link)
        return target.kind==='character'?read(target):Wiki.read(target)
      }
      try{
        switch(d.action){
          case 'back':return library()
          case 'world':return detail(0,worlds.indexOf(w))
          case 'publish':return Publication.open(r)
          case 'edit':return Editor.open(r,w.id)
          case 'favorite':return await update({...r,favorite:!r.favorite},()=>read(people.find(x=>x.id===r.id)))
          case 'copy':{
            const copy={...structuredClone(r),...Model.create('character',r.name+' · 副本',w.id),body:r.body,favorite:false}
            return await update(copy,()=>read(people.find(x=>x.id===copy.id)))
          }
          case 'delete':
            if(await Desk.confirmBox(`确认删除「${r.name}」？有 ${related.length} 条记录关联此档案，可在角色库回收站恢复。`))await update({...r,deleted:true},()=>library(w.id))
        }
      }catch(err){failure(err)}
    }
  }
  return {library,read,plate,picture,chapters,options,defaults,types,keywords,preview,refs,mount}
})()
