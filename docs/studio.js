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
  const buttons=(id)=>`<button type="button" data-route="${id}">${byId(id)?.kind==='chapter'?'查看章节':'查看档案'} ↗</button>`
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
    const root=mount(`<div class="bar studioTitle"><h2 class="displayTitleFixed">灵感收件箱</h2><small>FRAGMENTS　/　08</small>
      ${scope?'<button data-action="world">← 世界概览</button>':''}<button class="uiIcon" data-action="trash" title="回收站" aria-label="回收站">${UIIcons.svg('trash')}</button></div>
      <div class="studioSplit"><form id="capture"><small>${record?'编辑灵感':'快速记录'}　/　CTRL + ENTER</small>
      <textarea autofocus name="body" placeholder="写下一句话，或粘贴图片…">${esc(r.body)}</textarea><div class="bar quickCapture"><button class="solid">${record?'保存修改':'记录灵感'}</button>${record?'<button type="button" data-action="cancel">取消</button>':''}</div>
      <div id="ideaImages" class="tiles"></div>
      <label class="addPic">＋ 添加图片　·　拖放 / 粘贴${fileInput}</label>
      <details class="ideaMetadata" ${record?'open':''}><summary>归档选项 <small>选填 · 世界 / 分类 / 标签 / 链接</small></summary>
      <label>所属世界<select name="worldId" aria-label="归档世界" ${r.draftId?'disabled':''}>${worldChoices(r.worldId)}</select></label>
      <div class="compact"><select name="category" aria-label="灵感类型">${options([['','不分类'],...categories.map(c=>[c,c])],r.category)}</select><input name="tags" aria-label="标签" placeholder="标签，逗号分隔" value="${esc(r.tags)}"></div>
      <input type="url" name="url" aria-label="外部链接" placeholder="外部链接（可选）" value="${esc(r.url)}"></details>
      ${record&&!r.draftId?`<div class="rule ideaConvert"><p>选择上方所属世界后，保留原灵感并转为草稿。</p><div class="compact"><label>转换为<select id="draftKind" aria-label="转换类型">${options([['character','角色'],['entry','百科词条'],['event','历史事件'],['chapter','故事章节']],r.category==='世界观构思'?'entry':r.category==='人物构思'?'character':'entry')}</select></label><label>草稿名称<input id="draftName" aria-label="草稿名称" placeholder="默认使用灵感摘要"></label></div>
      <div id="draftWorkRow" hidden><label>所属作品<select id="draftWork" aria-label="转换章节所属作品"></select></label><small id="draftWorkHint"></small></div><button class="solid" type="submit" value="convert">转换并打开 ↗</button></div>`:''}</form>
      <div><div class="compact ideaFilters"><input type="search" id="ideaQuery" aria-label="搜索灵感" placeholder="搜索灵感、标签…"><select id="ideaFilter" aria-label="灵感筛选">${options([['','全部灵感'],['free','未分配'],['pending','待处理'],['done','已处理'],['fav','已收藏']],'')}</select></div>
      <div id="notesList"></div></div></div>`)
    const ink=document.createElement('div');ink.className='inkStudy'
    ink.innerHTML='<small>FIG. 08　/　墨迹采样</small>'
    root.insertBefore(ink,root.querySelector('.studioSplit'))
    const form=root.querySelector('form'),safe=guard(root,form),list=root.querySelector('#notesList')
    const draftKind=form.querySelector('#draftKind'),draftWork=form.querySelector('#draftWork')
    if(draftKind){
      function syncWork(){
        const world=byId(form.elements.worldId.value),prev=draftWork.value,items=(world?.works||[]).filter(x=>!x.deleted)
        const isChapter=draftKind.value==='chapter'
        form.querySelector('#draftWorkRow').hidden=!isChapter;draftWork.disabled=!world||!isChapter
        draftWork.innerHTML=options(world?[['','默认作品 · '+world.name],...items.map(x=>[x.id,x.name])]:[['','请先选择所属世界']],items.some(x=>x.id===prev)?prev:'')
        form.querySelector('#draftWorkHint').textContent=world?'将追加到选定作品的末尾，原灵感完整保留。':'请在归档选项中选择所属世界。'
      }
      draftKind.onchange=syncWork;form.elements.worldId.onchange=syncWork;syncWork()
    }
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
        <small>${esc(x.tags)}</small><div class="noteTools">${trash?'<button data-action="restore">恢复</button>':`<button data-action="edit">编辑 / 归档</button><button class="uiIcon" data-action="pinned" aria-label="置顶灵感" title="${x.pinned?'取消置顶':'置顶'}" aria-pressed="${!!x.pinned}">${UIIcons.svg('pin')}</button><button class="uiIcon" data-action="favorite" aria-label="收藏灵感" title="${x.favorite?'取消收藏':'收藏'}" aria-pressed="${!!x.favorite}">${UIIcons.svg('star')}</button><button class="uiIcon" data-action="done" aria-label="已处理" title="${x.done?'已处理 · 标为待处理':'待处理 · 标为已处理'}" aria-pressed="${!!x.done}">${UIIcons.svg('check')}</button>${byId(x.draftId)?buttons(x.draftId):''}<button data-action="delete">删除</button>`}</div></article>`).join('')||'<p class="emptyHint">暂无灵感记录</p>'
    }
    query.oninput=filter.onchange=draw;draw()
    form.elements.body.focus({preventScroll:true})
    const switcher=document.createElement('span')
    switcher.className='viewModes';switcher.setAttribute('role','group');switcher.setAttribute('aria-label','灵感视图')
    switcher.innerHTML=`<button class="uiIcon" title="碎片视图" aria-label="碎片视图" data-fragments="true" aria-pressed="true">${UIIcons.svg('grid')}</button><button class="uiIcon" title="列表视图" aria-label="列表视图" data-fragments="false" aria-pressed="false">${UIIcons.svg('list')}</button>`
    list.classList.add('scatter')
    switcher.onclick=e=>{const b=e.target.closest('button');if(!b)return;list.classList.toggle('scatter',b.dataset.fragments==='true');switcher.querySelectorAll('button').forEach(btn=>btn.setAttribute('aria-pressed',String(btn===b)))}
    root.querySelector('.studioTitle').append(switcher)
    root.onclick=async e=>{
      const b=e.target.closest('button'),d=b?.dataset
      if(!d)return
      const x=shown[b.closest('article')?.dataset.index]
      if(d.view!==undefined)return preview(r.photos,+d.view)
      if(d.pic!==undefined)return preview(x.photos,+d.pic)
      if(d.remove!==undefined){r.photos.splice(+d.remove,1);drawPics();safe.mark();return}
      if(d.action==='trash'){trash=!trash;b.classList.toggle('uiIcon',!trash);b.title=trash?'返回收件箱':'回收站';b.setAttribute('aria-label',b.title);b.innerHTML=trash?'← 返回收件箱':UIIcons.svg('trash');filter.value=query.value='';draw();return}
      if(!d.action&&!d.route)return
      if(!await safe.leave())return
      if(d.route)return Desk.follow(d.route,()=>inbox(scope,record?byId(record.id):null),'灵感收件箱')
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
          if(kind==='event'){await Catalog.init(worldId);draft.categoryId=Wiki.paths(worldId).find(([,name])=>name==='历史与纪年')?.[0]||''}if(kind==='event')draft.extra=Catalog.fields.event.map(name=>({name,value:'',preset:true}))
          if(kind==='chapter'){
            const workId=draftWork.value||'',world=byId(worldId)
            if(workId&&!(world?.works||[]).some(x=>x.id===workId&&!x.deleted))throw Error('请选择有效的所属作品。')
            const existing=Desk.all('chapter',worldId).filter(c=>(c.workId||'')===workId)
            const order=Math.max(0,...existing.map(c=>Number.isFinite(+c.order)?+c.order:0))+1
            const paragraph=text=>({type:'paragraph',content:text?[{type:'text',text}]:[]})
            const content=body?body.split(/\r?\n/).map(paragraph):[]
            if(url)content.push({type:'paragraph',content:[{type:'text',text:url,marks:[{type:'link',attrs:{href:url}}]}]})
            const photos=idea.photos.map(p=>({...p,id:crypto.randomUUID(),gallery:false}))
            content.push(...photos.map(p=>({type:'illustration',attrs:{id:p.id,align:'center'}})))
            if(!content.length)content.push(paragraph(''))
            Object.assign(draft,{workId,groupId:'',parentId:'',order,photos,doc:{type:'doc',content}})
          }else draft.photos=idea.photos.map(p=>({...p,gallery:true}))
          await Archive.batch([draft,{...idea,done:true,draftId:draft.id}])
          const qs=query.value,fs=filter.value,st=panel.scrollTop;refresh(worldId);return Desk.follow(draft.id,()=>{inbox(scope,byId(idea.id));const q=panel.querySelector('#ideaQuery'),f=panel.querySelector('#ideaFilter');q.value=qs;f.value=fs;q.dispatchEvent(new Event('input'));panel.scrollTop=st},'原始灵感')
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
      const root=mount(`<div class="collectionTitle assetHeading"><div class="assetHeadingName"><h2 class="displayTitleFixed">${state.trash?'已删除素材':'素材档案'}</h2><small>ASSETS / <span id="assetCount"></span></small></div><div class="assetHeadingActions"><button data-do="world">← ${w?esc(worldName(w)):"观测台"}</button>
        ${state.trash?'<button data-do="trash">← 返回素材库</button>':`<button class="uiIcon" data-do="trash" title="回收站" aria-label="回收站">${UIIcons.svg('trash')}</button>`}</div></div>
        <div class="collectionFilters assetFilters"><input type="search" id="assetQuery" aria-label="检索素材" placeholder="检索图片、作者或来源…" value="${esc(state.q)}">
        <select data-filter="folder" aria-label="筛选文件夹">${options([['','全部文件夹'],...folders.map(v=>[v,v])],state.folder)}</select>
        <select data-filter="category" aria-label="筛选分类">${options([['','全部分类'],...types.map(v=>[v,v])],state.category)}</select>
        <select data-filter="tag" aria-label="筛选标签">${options([['','全部标签'],...allTags.map(v=>[v,v])],state.tag)}</select>
        <span class="assetViews viewModes" role="group" aria-label="素材视图"><button class="uiIcon" data-do="layout" data-layout="grid" aria-label="规则网格" title="规则网格" aria-pressed="false">${UIIcons.svg('grid')}</button><button class="uiIcon" data-do="layout" data-layout="free" aria-label="自由画廊" title="自由画廊（瀑布流）" aria-pressed="true">${UIIcons.svg('masonry')}</button><button class="uiIcon" data-do="fav" aria-label="仅显示收藏素材" title="${state.favorite?'取消收藏筛选':'仅显示收藏素材'}" aria-pressed="${!!state.favorite}">${UIIcons.svg('star')}</button></span></div>
        <datalist id="folders">${values(folders,'')}</datalist>
        <details id="assetUpload" ${state.trash?'hidden':''}><summary><span>上传图片</span><small>选择文件 · 拖放 · 粘贴</small></summary><form id="batch"><p class="muted">以下名称、文件夹、分类及标签仅用于上传。</p>
        <input name="uploadName" placeholder="上传名称（选填，多张自动编号）"><div class="batchFields"><input list="folders" name="folder" placeholder="文件夹名称" value="${esc(state.folder)}">
        <select name="category" aria-label="批量分类">${options([['','选择分类'],...types.map(v=>[v,v])],state.category)}</select>
        <input name="tags" placeholder="追加标签" value="${esc(state.tag)}"></div>
        <label class="fileDrop">＋ 选择多张图片，或拖放到这里　·　也可粘贴${fileInput}</label>
        </form></details><details id="assetBatch" ${state.trash?'hidden':''}><summary>批量管理已有素材</summary><div class="batchFields"><input id="batchFolder" list="folders" placeholder="文件夹名称"><select id="batchCategory">${options([['','保留分类'],...types.map(v=>[v,v])],'')}</select><input id="batchTags" placeholder="追加标签"></div><div class="bar"><button type="button" data-do="all">全选当前结果</button><button type="button" data-do="apply" id="applyBatch">应用到所选素材</button></div></details>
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
           <small>${esc(a.folder||'未归类')} / ${esc(a.category)}　·　旧引用 ${users(a).length}　·　来源 ${a.origins?.length||0}</small></article>`
        }).join('')||(rows.length?'<p class="emptyHint">暂无匹配的素材，请调整筛选。</p>':'<p class="emptyHint">暂无素材，从上方上传第一张图片。</p>')
      }
      draw()
      grid.classList.add('free')
      const safe=guard(root,form)
      const status=form.querySelector('label')
      function classify(a,batch=false){
        const f=batch?{folder:root.querySelector('#batchFolder'),category:root.querySelector('#batchCategory'),tags:root.querySelector('#batchTags')}:form.elements
        return {...a,category:f.category.value||a.category||'其他图片',folder:f.folder.value.trim()||a.folder||'',tags:[...new Set([...tags(a),...tags({tags:f.tags.value})])].join('，'),updatedAt:new Date().toISOString()}
      }
      const importFiles=files=>{
       if(!files.length||state.trash)return
       root.querySelector('#assetUpload').open=true
       return safe.run(async()=>{
        const dest=worlds.length?await Desk.pick(w):null;if(worlds.length&&!dest)return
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
      }
      form.querySelector('[type=file]').onchange=e=>{importFiles([...e.target.files]);e.target.value=''}
      drop(root,importFiles)
      form.onsubmit=e=>e.preventDefault()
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
          case 'layout':grid.classList.toggle('free',b.dataset.layout==='free');root.querySelectorAll('[data-do=layout]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn===b)));return
          case 'fav':state.favorite=!state.favorite;b.setAttribute('aria-pressed',String(state.favorite));b.title=state.favorite?'取消收藏筛选':'仅显示收藏素材';return draw()
          case 'preview':return preview(shown.map(photo),shown.indexOf(a))
          case 'apply':if(!state.chosen.size)return Desk.notify('请先选择素材。');return safe.run(async()=>{await Archive.batch(rows.filter(a=>state.chosen.has(a.id)).map(a=>classify(a,true)));refresh();library(w)})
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
      ${MediaPool.sources(a)}<h3 class="rule">复制到档案</h3><p>复制后目标档案独立保存图片；删除源素材不会影响副本。默认不操作，不改变已有引用。只有明确选择解除旧引用才会移除它；已独立复制的图片保留。</p>
      <input type="search" id="assetTargetQuery" aria-label="搜索目标档案" placeholder="搜索目标档案名称或类型"><div id="assetTargets">${targets.map(t=>{
        const old=t.coverAsset===a.id?'cover':t.assetIds?.includes(a.id)?'link':''
        return `<label data-target-name="${esc(Model.kinds[t.kind]+' '+t.name)}"><span class="assetTargetName">${Model.kinds[t.kind]}　${esc(t.name)}${old?`<small>旧版${old==='cover'?'封面':'图片'}引用</small>`:''}</span>
        <select aria-label="${esc('对 '+t.name+' 的素材操作')}" data-user="${t.id}">${options([['','不操作（保留现状）'],...(t.kind==='world'?[]:[['link',old?'复制为独立图片（替换此旧引用）':'复制图片到档案']]),['cover',old?'复制为独立封面（替换此旧引用）':'复制为封面'],...(old?[['unlink','解除旧引用（保留副本）']]:[])],'')}</select></label>`
      }).join('')}</div></div>
      <div><label>分类<select name="category">${values(types,a.category)}</select></label>
      ${Object.entries(fields).map(([k,l])=>inputField(k,l,a[k])).join('')}
      <label>图片说明<textarea name="body">${esc(a.body)}</textarea></label>
      <button type="button" data-cmd="delete">删除素材</button></div></div></form>`)
    const form=root.querySelector('form'),safe=guard(root,form)
    root.querySelector('#assetTargetQuery').oninput=e=>{for(const l of root.querySelectorAll('[data-target-name]'))l.hidden=!l.dataset.targetName.toLowerCase().includes(e.target.value.trim().toLowerCase())}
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
        const selected=[...form.querySelectorAll('[data-user]')].filter(el=>el.value)
        const unlink=selected.filter(el=>el.value==='unlink')
        if(unlink.length&&!await Desk.confirmBox('解除所选 '+unlink.length+' 条旧版素材引用？引用图片将不再通过此素材显示，已独立复制的图片和其他引用均保留。'))return
        for(const select of selected){
          const t=targets.find(t=>t.id===select.dataset.user)
          const old=t.coverAsset===a.id?'cover':t.assetIds?.includes(a.id)?'link':''
          const copy={...t,updatedAt}
          if(select.value==='unlink'){
            if(!old)continue
            attach(copy,a.id,false,false)
            batch.push(copy)
          }else{
            attach(copy,a.id,true,select.value==='cover')
            batch.push(MediaPool.detach(copy,a))
          }
        }
        await Archive.batch(batch);refresh();back()
      })
    }
  }
  return {inbox,library,go,search,result,shortcuts,photos,main,cover,picker}
})()
