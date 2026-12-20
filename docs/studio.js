const Studio=(()=>{
  const {mount,options,picture,preview}=Characters
  const categories=['文字','图片','台词','人物构思','情节构思','世界观构思','外部链接']
  const types=['角色立绘','场景图','地图','服装参考','视觉参考','插画','其他图片']
  const values=(items,current)=>options(items.map(x=>[x,x]),current)
  const byId=id=>Archive.byId(id)
  const worldName=id=>byId(id)?.name||'未分配世界'
  const worldChoices=id=>options([['','未分配世界'],...worlds.map(x=>[x.id,x.name])],id)
  const assets=w=>Catalog.all(w).filter(a=>a.kind==='asset')
  const users=a=>Archive.all().flatMap(x=>[
    ...(x.assetIds?.includes(a.id)?[x]:[]),
    ...(x.mapAssetId===a.id?[{name:x.name+' · 世界全图'}]:[]),
    ...(x.maps||[]).filter(m=>m.mapAssetId===a.id)
  ])
  const photo=a=>({id:a.id,blob:a.cover,caption:a.name,type:a.category,gallery:true})
  const photos=r=>[...(r.photos||[]),...(r.assetIds||[]).map(byId).filter(Boolean).map(photo)]
  function main(r){
    const all=photos(r)
    return all.find(p=>p.id===r.coverAsset)||all.find(p=>p.main)||all[0]
  }
  const cover=r=>byId(r.coverAsset)?.cover||r.cover
  const buttons=(id)=>`<button type="button" data-route="${id}">查看档案 ↗</button>`
  const match=(r,q)=>[r.name,r.body,r.tags,r.category,r.author,r.folder,r.source,r.url,r.license].join(' ').toLowerCase().includes(q.trim().toLowerCase())
  function result(r){
    return `<button class="item" onclick="Studio.go('${r.id}')"><small>${Model.kinds[r.kind]} / ${esc(worldName(r.worldId))}</small>${esc(r.name)}</button>`
  }
  function search(q){return Archive.active().filter(r=>['idea','asset'].includes(r.kind)&&match(r,q)).map(result).join('')}
  function go(id){
    const r=byId(id)
    if(!r)return
    if(r.kind==='world')return detail(0,worlds.indexOf(r))
    if(r.kind==='idea')return inbox(r.worldId||'',r)
    if(r.kind==='asset')return library(r.worldId,r)
    if(r.kind==='character')return Characters.read(r)
    Wiki.read(r)
  }
  function shortcuts(w){
    return '<div class="moduleLinks">'+['idea','asset'].map((k,i)=>`<button onclick="Studio.${i?'library':'inbox'}('${w.id}')"><small>0${7+i}</small>${i?'素材档案':'灵感收集'}<small>${pad(Catalog.all(w.id).filter(x=>x.kind===k).length)}　↗</small></button>`).join('')+'</div>'
  }
  function attach(r,id,on,primary){
    const set=new Set(r.assetIds||[])
    if(on)set.add(id);else set.delete(id)
    r.assetIds=[...set]
    if(primary&&on)r.coverAsset=id
    else if(r.coverAsset===id)delete r.coverAsset
  }
  function picker(container,r,mark){
    const box=document.createElement('details')
    box.className='resourcePicker'
    container.append(box)
    box.innerHTML=`<summary>管理旧版素材引用</summary><input type="search" placeholder="筛选名称、文件夹、标签"><div class="pickGrid"></div>`
    const input=box.querySelector('input'),grid=box.querySelector('.pickGrid')
    const cache=new Map()
    function draw(){
      const list=assets(r.worldId).filter(a=>r.assetIds.includes(a.id)&&match(a,input.value))
      grid.innerHTML=list.map(a=>{
        if(!cache.has(a.id))cache.set(a.id,picture(photo(a)))
        const active=r.assetIds?.includes(a.id)
        return `<div><button type="button" data-preview="${a.id}">${cache.get(a.id)}</button><span>${esc(a.name)}</span><small>${esc(a.folder||"未归类")} / ${a.id.slice(0,5)}</small><br><button type="button" data-toggle="${a.id}">${active?'解除引用':'＋ 引用'}</button> ${active?`<button type="button" data-main="${a.id}">${r.coverAsset===a.id?'取消封面':'设为封面'}</button>`:''}</div>`
      }).join('')||'<p>暂无匹配图片。可在世界概览的素材管理中上传。</p>'
    }
    box.ontoggle=()=>{if(box.open)draw()}
    input.oninput=draw
    grid.onclick=e=>{
      const d=e.target.closest('button')?.dataset
      if(!d)return
      if(d.preview)return preview([photo(byId(d.preview))],0)
      const id=d.toggle||d.main
      attach(r,id,d.main||!r.assetIds?.includes(id),d.main&&r.coverAsset!==id)
      mark();draw()
    }
  }
  function guard(root,form){
    let dirty=false,busy=false
    const mark=()=>{dirty=true;Desk.touch()}
    const leave=()=>!busy&&(!dirty||Desk.confirmBox('放弃未保存的改动？'))
    const before=e=>{if(dirty||busy){e.preventDefault();e.returnValue=true}}
    const close=e=>Desk.protect(e,busy)
    const keys=e=>{
      if((e.ctrlKey||e.metaKey)&&['Enter','s'].includes(e.key)&&!document.querySelector('.viewer[open]')){
        e.preventDefault();if(!busy)form.requestSubmit()
      }
    }
    form.addEventListener('input',mark)
    panel.addEventListener('click',close,true);panel.addEventListener('cancel',close)
    window.addEventListener('beforeunload',before);document.addEventListener('keydown',keys)
    Wiki.setCleanup(()=>{
      panel.removeEventListener('click',close,true);panel.removeEventListener('cancel',close)
      window.removeEventListener('beforeunload',before);document.removeEventListener('keydown',keys)
    })
    return {mark,leave,run:async fn=>{
      if(busy)return
      busy=true;root.inert=true
      try{await fn()}catch(err){failure(err)}finally{busy=false;root.inert=false}
    }}
  }
  function drop(box,add){
    box.ondragover=e=>{e.preventDefault();box.classList.add('over')}
    box.ondragleave=()=>box.classList.remove('over')
    box.ondrop=e=>{e.preventDefault();box.classList.remove('over');add([...e.dataTransfer.files])}
    box.onpaste=e=>{const files=[...e.clipboardData.files];if(files.length){e.preventDefault();add(files)}}
  }
  const fileInput='<input type="file" multiple accept="image/jpeg,image/png,image/gif,image/webp">'
  function inbox(scope='',record=null){
    Desk.context(8,scope,record)
    const r=record?structuredClone(record):{...Model.create('idea','',scope||null),photos:[]}
    r.photos??=[]
    const root=mount(`<div class="bar studioTitle"><h2>灵感收件箱</h2><small>FRAGMENTS　/　08</small>
      ${scope?'<button data-action="world">← 世界概览</button>':''}<button data-action="trash">回收站</button></div>
      <div class="studioSplit"><form id="capture"><small>${record?'编辑灵感':'快速记录'}　/　CTRL + ENTER</small>
      <textarea autofocus name="body" placeholder="写下一句话，或粘贴图片…">${esc(r.body)}</textarea>
      <div id="ideaImages" class="tiles"></div>
      <label class="addPic">＋ 添加图片　·　支持拖放和粘贴${fileInput}</label>
      <select name="worldId" aria-label="归档世界" ${r.draftId?'disabled':''}>${worldChoices(r.worldId)}</select>
      <div class="compact"><select name="category" aria-label="灵感类型">${options([['','不分类'],...categories.map(c=>[c,c])],r.category)}</select><input name="tags" placeholder="标签，逗号分隔" value="${esc(r.tags)}"></div>
      <input type="url" name="url" placeholder="外部链接（可选）" value="${esc(r.url)}">
      <div class="bar"><button class="solid">${record?'保存修改':'记录灵感'}</button>${record?'<button type="button" data-action="cancel">取消</button>':''}</div>
      ${record&&!r.draftId?`<div class="rule"><p>选择归档世界后，保留原灵感并转为草稿。</p><div class="compact"><select id="draftKind">${options([['character','角色'],['entry','百科词条'],['event','历史事件']],'character')}</select><input id="draftName" placeholder="草稿名称"></div><button type="submit" value="convert">转换并打开 ↗</button></div>`:''}</form>
      <div><div class="compact"><input type="search" id="ideaQuery" placeholder="搜索灵感、标签…"><select id="ideaFilter">${options([['','全部灵感'],['free','未分配'],['pending','待处理'],['done','已处理'],['fav','已收藏']],'')}</select></div>
      <div id="notesList"></div></div></div>`)
    const ink=document.createElement('div');ink.className='inkStudy'
    ink.innerHTML='<small>FIG. 08　/　墨迹采样</small>'
    root.insertBefore(ink,root.querySelector('.studioSplit'))
    const form=root.querySelector('form'),safe=guard(root,form),list=root.querySelector('#notesList')
    const query=root.querySelector('#ideaQuery'),filter=root.querySelector('#ideaFilter')
    let trash=false,shown=[]
    const thumbs=new Map()
    function thumb(p){if(!thumbs.has(p.id))thumbs.set(p.id,picture(p));return thumbs.get(p.id)}
    function drawPics(){
      form.querySelector('#ideaImages').innerHTML=r.photos.map((p,i)=>`<div><button type="button" data-view="${i}">${thumb(p)}</button><button type="button" data-remove="${i}">移除</button></div>`).join('')
    }
    const files=arr=>safe.run(async()=>{
      for(const f of arr)await checkImage(f)
      r.photos.push(...arr.map(blob=>({id:crypto.randomUUID(),blob,type:'灵感图片',caption:blob.name})))
      drawPics();safe.mark()
    })
    form.querySelector('[type=file]').onchange=e=>{files([...e.target.files]);e.target.value=''}
    drop(form,files);drawPics()
    function draw(){
      shown=(trash?Archive.all().filter(x=>x.deleted&&(!x.worldId||byId(x.worldId))):Archive.active())
        .filter(x=>x.kind==='idea'&&(!scope||x.worldId===scope)&&match(x,query.value)&&(!filter.value||({free:!x.worldId,pending:!x.done,done:x.done,fav:x.favorite})[filter.value]))
        .sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned)||b.updatedAt.localeCompare(a.updatedAt))
      list.innerHTML=shown.map((x,i)=>`<article data-index="${i}"><small>${esc(worldName(x.worldId))}　/　${esc(x.category||'未分类')}　·　${new Date(x.updatedAt).toLocaleDateString('zh-CN')}</small>
        <p>${esc(x.body)}</p>${x.url&&/^https?:\/\//i.test(x.url)?`<a target="_blank" rel="noopener noreferrer" href="${esc(x.url)}">${esc(x.url)} ↗</a>`:''}
        <div class="tiles">${(x.photos||[]).map((p,j)=>`<button data-pic="${j}">${thumb(p)}</button>`).join('')}</div>
        <small>${esc(x.tags)}</small><div class="noteTools">${trash?'<button data-action="restore">恢复</button>':`<button data-action="edit">编辑 / 归档</button><button data-action="pinned">${x.pinned?'取消置顶':'置顶'}</button><button data-action="favorite">${x.favorite?'★ 收藏':'☆ 收藏'}</button><button data-action="done">${x.done?'已处理':'待处理'}</button>${byId(x.draftId)?buttons(x.draftId):''}<button data-action="delete">删除</button>`}</div></article>`).join('')||'<p class="emptyHint">暂无灵感记录</p>'
    }
    query.oninput=filter.onchange=draw;draw()
    form.elements.body.focus({preventScroll:true})
    const switcher=document.createElement('button')
    list.classList.add('scatter');switcher.textContent='列表视图';switcher.onclick=()=>{list.classList.toggle('scatter');switcher.textContent=list.classList.contains('scatter')?'列表视图':'碎片视图'}
    root.querySelector('.studioTitle').append(switcher)
    root.onclick=async e=>{
      const b=e.target.closest('button'),d=b?.dataset
      if(!d)return
      const x=shown[b.closest('article')?.dataset.index]
      if(d.view!==undefined)return preview(r.photos,+d.view)
      if(d.pic!==undefined)return preview(x.photos,+d.pic)
      if(d.remove!==undefined){r.photos.splice(+d.remove,1);drawPics();safe.mark();return}
      if(d.action==='trash'){trash=!trash;b.textContent=trash?'返回收件箱':'回收站';filter.value=query.value='';draw();return}
      if(!d.action&&!d.route)return
      if(!await safe.leave())return
      if(d.route)return go(d.route)
      if(d.action==='world')return go(scope)
      if(d.action==='edit')return inbox(scope,x)
      if(d.action==='cancel')return inbox(scope)
      if(d.action==='delete'&&!await Desk.confirmBox('将这条灵感移入回收站？'))return
      safe.run(async()=>{
        const key=['restore','delete'].includes(d.action)?'deleted':d.action
        await Archive.save({...x,[key]:!x[key]});refresh()
        if(record)inbox(scope);else draw()
      })
    }
    form.onsubmit=e=>{
      e.preventDefault()
      const convert=e.submitter?.value==='convert'
      safe.run(async()=>{
        const f=form.elements
        const body=f.body.value.trim(),url=f.url.value.trim(),worldId=f.worldId.value||null
        if(url&&!/^https?:\/\//i.test(url))throw Error('请填写 HTTP 或 HTTPS 链接。')
        if(!body&&!url&&!r.photos.length)throw Error('请填写内容、链接或添加图片。')
        const idea={...r,body,url,worldId,name:(body||url||r.photos[0].caption||'图片灵感').slice(0,60),tags:f.tags.value.trim(),category:f.category.value,updatedAt:new Date().toISOString()}
        if(convert){
          if(!worldId)throw Error('转换前请选择所属世界。')
          const kind=form.querySelector('#draftKind').value
          const draft=Model.create(kind,form.querySelector('#draftName').value.trim()||idea.name,worldId)
          Object.assign(draft,{body:[body,url].filter(Boolean).join('\n'),tags:idea.tags,status:'待补充',draft:true})
          if(kind==='event')draft.extra=Catalog.fields.event.map(name=>({name,value:'',preset:true}))
          draft.photos=idea.photos.map(p=>({...p,gallery:true}))
          await Archive.batch([draft,{...idea,done:true,draftId:draft.id}])
          refresh(worldId);return go(draft.id)
        }
        await Archive.save(idea);refresh();inbox(scope&&scope===worldId?scope:'')
      })
    }
  }
  document.addEventListener('keydown',e=>{
    if(!panel.open&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&e.key==='i'&&!e.isComposing){e.preventDefault();inbox()}
  })
  function library(w,selected=null){
    const state={trash:false,chosen:new Set()}
    function render(){
      Desk.context(7,w)
      const rows=Archive.all().filter(a=>(w?a.worldId===w:!a.worldId||byId(a.worldId))&&a.kind==='asset'&&a.deleted===state.trash)
      const folders=[...new Set(rows.map(x=>x.folder).filter(Boolean))].sort()
      const tags=a=>(a.tags||'').split(/[，,、\s]+/).filter(Boolean)
      const allTags=[...new Set(rows.flatMap(tags))]
      if(!folders.includes(state.folder))state.folder=''
      if(!allTags.includes(state.tag))state.tag=''
      const root=mount(`<div class="bar studioTitle"><button data-do="world">← ${w?esc(worldName(w)):"观测台"}</button>
        <button data-do="trash">${state.trash?'返回素材库':'回收站'}</button></div>
        <div class="collectionTitle"><h2>${state.trash?'已删除素材':'素材档案'}</h2><small>ASSETS / <span id="assetCount"></span></small></div>
        <div class="collectionFilters"><input type="search" id="assetQuery" placeholder="检索图片、作者或来源…" value="${esc(state.q)}">
        <select data-filter="folder">${options([['','全部文件夹'],...folders.map(v=>[v,v])],state.folder)}</select>
        <select data-filter="category">${options([['','全部分类'],...types.map(v=>[v,v])],state.category)}</select>
        <select data-filter="tag">${options([['','全部标签'],...allTags.map(v=>[v,v])],state.tag)}</select>
        <button data-do="layout">自由画廊</button><button data-do="fav">${state.favorite?'★ 仅收藏':'☆ 收藏'}</button></div>
        <datalist id="folders">${values(folders,'')}</datalist>
        <form id="batch" ${state.trash?'hidden':''}>
        <input name="uploadName" placeholder="上传名称（选填，多张自动编号）"><div class="batchFields"><input list="folders" name="folder" placeholder="文件夹名称" value="${esc(state.folder)}">
        <select name="category" aria-label="批量分类">${options([['','选择分类'],...types.map(v=>[v,v])],state.category)}</select>
        <input name="tags" placeholder="追加标签" value="${esc(state.tag)}"></div>
        <label class="fileDrop">＋ 选择多张图片，或拖放到这里　·　也可粘贴${fileInput}</label>
        <div class="bar"><button type="button" data-do="all">全选当前结果</button><button id="applyBatch">应用到所选素材</button></div></form>
        <div id="assetGrid"></div>`)
      const grid=root.querySelector('#assetGrid'),form=root.querySelector('#batch'),cache=new Map()
      let shown=[]
      const count=()=>{
        root.querySelector('#assetCount').textContent=pad(shown.length)+' / '+pad(rows.length)
        root.querySelector('#applyBatch').textContent='应用到所选素材（'+state.chosen.size+'）'
      }
      function draw(){
        shown=rows.filter(a=>match(a,state.q||'')&&(!state.favorite||a.favorite)&&(!state.folder||a.folder===state.folder)&&(!state.category||a.category===state.category)&&(!state.tag||tags(a).includes(state.tag))).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt))
        count()
        grid.innerHTML=shown.map((a,i)=>{
          if(!cache.has(a.id))cache.set(a.id,picture(photo(a)))
          return `<article data-index="${i}"><button class="assetThumb" data-do="preview">${cache.get(a.id)}</button>
           <div class="bar">${state.trash?'':`<input type="checkbox" aria-label="选择素材" ${state.chosen.has(a.id)?'checked':''}>`}
           <button data-do="detail">${state.trash?'恢复 · ':''}${esc(a.name)} ↗</button></div>
           <small>${esc(a.folder||'未归类')} / ${esc(a.category)}　·　引用 ${users(a).length}</small></article>`
        }).join('')||'<p class="emptyHint">暂无匹配的素材</p>'
      }
      draw()
      grid.classList.add('free')
      root.querySelector('[data-do=layout]').textContent='规则网格'
      const safe=guard(root,form)
      const status=form.querySelector('label')
      function classify(a){
        const f=form.elements
        return {...a,category:f.category.value||a.category||'其他图片',folder:f.folder.value.trim()||a.folder||'',tags:[...new Set([...tags(a),...tags({tags:f.tags.value})])].join('，'),updatedAt:new Date().toISOString()}
      }
      const importFiles=files=>safe.run(async()=>{
        const dest=worlds.length?await Desk.pick(w):null;if(worlds.length&&!dest)return
        if(!files.length||state.trash)return
        const title=status.firstChild
        try{
          const batch=[],prefix=form.elements.uploadName.value.trim()
          for(const file of files){
            title.textContent='正在检查图片　'+(batch.length+1)+' / '+files.length
            await checkImage(file)
            batch.push(classify({...Model.create('asset',prefix?prefix+(files.length>1?" "+(batch.length+1):""):file.name||'未命名图片',dest),cover:file}))
          }
          await Archive.batch(batch);refresh();library(w)
        }finally{title.textContent='＋ 选择多张图片，或拖放到这里　·　也可粘贴'}
      })
      form.querySelector('[type=file]').onchange=e=>{importFiles([...e.target.files]);e.target.value=''}
      drop(root,importFiles)
      form.onsubmit=e=>{
        e.preventDefault()
        if(!state.chosen.size)return Desk.notify('请先选择素材。')
        safe.run(async()=>{await Archive.batch(rows.filter(a=>state.chosen.has(a.id)).map(classify));refresh();library(w)})
      }
      root.querySelector('#assetQuery').oninput=e=>{state.q=e.target.value;draw()}
      root.onchange=e=>{
        const el=e.target
        if(el.dataset.filter){state[el.dataset.filter]=el.value;draw()}
        if(el.type==='checkbox'){
          const id=shown[el.closest('article').dataset.index].id
          el.checked?state.chosen.add(id):state.chosen.delete(id);count()
        }
      }
      root.onclick=async e=>{
        const b=e.target.closest('button')
        if(!b)return
        const a=shown[b.closest('article')?.dataset.index]
        switch(b.dataset.do){
          case 'world':return w?go(w):Desk.home()
          case 'trash':Object.assign(state,{trash:!state.trash,q:'',folder:'',tag:'',category:'',favorite:false});state.chosen.clear();return render()
          case 'layout':grid.classList.toggle('free');b.textContent=grid.classList.contains('free')?'规则网格':'自由画廊';return
          case 'fav':state.favorite=!state.favorite;b.textContent=state.favorite?'★ 仅收藏':'☆ 收藏';return draw()
          case 'preview':return preview(shown.map(photo),shown.indexOf(a))
          case 'all':{
            const clear=shown.every(x=>state.chosen.has(x.id))
            for(const x of shown)clear?state.chosen.delete(x.id):state.chosen.add(x.id)
            return draw()
          }
          case 'detail':
            if(!state.trash)return assetDetail(a,render)
            if(await Desk.confirmBox('恢复素材「'+a.name+'」？'))safe.run(async()=>{await Archive.save({...a,deleted:false});refresh();render()})
        }
      }
    }
    if(selected)assetDetail(selected,render);else render()
  }
  function assetDetail(a,back){
    Desk.context(7,a.worldId,a)
    const targets=[...byId(a.worldId)?[byId(a.worldId)]:[],...Catalog.all(a.worldId).filter(x=>x.kind==='character'||Catalog.isPage(x))]
    const fields={name:'素材名称',folder:'文件夹',tags:'标签',source:'来源',author:'作者',license:'授权信息'}
    const root=mount("")
    root.innerHTML=(`<form id="mediaInfo">
      <div class="bar actions"><button type="button" data-cmd="back">← 素材库</button><label><input type="checkbox" name="favorite" ${a.favorite?'checked':''}>收藏</label><button class="solid">保存素材</button></div>
      <div class="studioSplit"><div><button type="button" class="fullPhoto" data-cmd="preview">${picture(photo(a))}</button><small>点击预览原图　/　${(a.cover.size/1024).toFixed(1)} KB</small>
      ${MediaPool.sources(a)}<h3 class="rule">复制到档案</h3><p>保存后目标档案独立保留图片。已有旧版引用可以解除。</p>
      <div id="assetTargets">${targets.map(t=>`<label>${Model.kinds[t.kind]}　${esc(t.name)}
        <select data-user="${t.id}">${options([['','不引用'],...(t.kind==='world'?[]:[['link','引用图片']]),['cover','设为封面']],t.coverAsset===a.id?'cover':t.assetIds?.includes(a.id)?'link':'')}</select></label>`).join('')}</div></div>
      <div><label>分类<select name="category">${values(types,a.category)}</select></label>
      ${Object.entries(fields).map(([k,l])=>inputField(k,l,a[k])).join('')}
      <label>图片说明<textarea name="body">${esc(a.body)}</textarea></label>
      <button type="button" data-cmd="delete">删除素材</button></div></div></form>`)
    const form=root.querySelector('form'),safe=guard(root,form)
    form.onclick=async e=>{
      const cmd=e.target.closest('button')?.dataset.cmd
      if(e.target.dataset.source&&await safe.leave())return Desk.visit(e.target.dataset.source)
      if(cmd==='preview')return preview([photo(a)],0)
      if(cmd==='back'&&await safe.leave())back()
      if(cmd==='delete'){
        const linked=users(a)
        if(await Desk.confirmBox(`「${a.name}」被 ${linked.length} 条档案引用。${linked.slice(0,5).map(x=>x.name).join('、')}\n其他档案中的图片和地图底图将保留。确认删除？`))
          safe.run(async()=>{await Archive.save({...a,deleted:true});refresh();back()})
      }
    }
    form.onsubmit=e=>{
      e.preventDefault()
      safe.run(async()=>{
        const values=Object.fromEntries(new FormData(form))
        const updatedAt=new Date().toISOString()
        const batch=[{...a,...values,name:values.name.trim(),favorite:!!values.favorite,updatedAt}]
        for(const select of form.querySelectorAll('[data-user]')){
          const t=targets.find(t=>t.id===select.dataset.user)
          const old=t.coverAsset===a.id?'cover':t.assetIds?.includes(a.id)?'link':''
          if(old===select.value)continue
          const copy={...t,updatedAt}
          if(t.kind==='world')copy.assetIds=[]
          attach(copy,a.id,!!select.value,select.value==='cover')
          batch.push(select.value?MediaPool.detach(copy,a):copy)
        }
        await Archive.batch(batch);refresh();back()
      })
    }
  }
  return {inbox,library,go,search,result,shortcuts,photos,main,cover,picker}
})()
