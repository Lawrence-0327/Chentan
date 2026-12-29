const Desk=(()=>{
  const names=['观测台','世界档案','角色档案','设定百科','人物关系','历史纪年','故事编纂','素材档案','灵感记录']
  const titles=['OBSERVATORY','WORLDS','CHARACTERS','ENCYCLOPEDIA','RELATIONS','CHRONOLOGY','NARRATIVE','GALLERY','FRAGMENTS']
  const aids=['全局搜索','快捷创建','最近编辑','收藏夹','回收站','数据备份','个人设置']
  const codes=['SEARCH','CREATE','RECENT','FAVORITES','RECOVERY','BACKUP','PREFERENCES']
  const index={world:1,character:2,entry:3,location:3,organization:3,event:5,chapter:6,asset:7,idea:8}
  let page=0,scope='',aux=-1,activeRecord='',serial=0,touched=false
  const context=(n,w='',r=null)=>{page=n;scope=w;aux=-1;activeRecord=r?.id||''}
  const get=id=>Archive.byId(id)
  const currentWorld=()=>get(scope)?.kind==='world'?scope:''
  const displayId=r=>!r?'':r.kind==='character'&&people.some(p=>p.id===r.id)?id(1,people.findIndex(p=>p.id===r.id)):r.code||r.displayNumber||get(r.categoryId)?.name||''
  const recordLabel=r=>r?Model.kinds[r.kind]+' · '+r.name+(displayId(r)?' / '+displayId(r):''):'已删除'
  const restoreScroll=top=>requestAnimationFrame(()=>{panel.scrollTop=top})
  const all=(k,w=scope)=>Archive.active().filter(r=>r.kind===k&&(!w||r.worldId===w))
  const opts=(w,any=true)=>Characters.options([...(any?[['','全部世界']]:[]),...worlds.map(x=>[x.id,x.displayNumber+'　'+x.name])],w)
  const book=(i)=>`<button data-page="${i}" onclick="Desk.route(${i})"><small>${pad(i)}</small>${names[i]}<small>${titles[i]}</small><span>↗</span></button>`
  const confirmBox=(text,value,heading='确认操作')=>new Promise(resolve=>{
    const box=document.createElement('dialog')
    box.className='decision'
    const action=value===null?'知道了':/放弃/.test(text)?'放弃修改':/删除|移入回收站/.test(text)?'确认删除':/恢复/.test(text)?'确认恢复':/覆盖/.test(text)?'确认覆盖':'确认'
    box.innerHTML=`<form method="dialog"><small>＋　 CHENTAN　/　${String(++serial).padStart(3,'0')}</small><h3>${esc(heading)}</h3><p>${esc(text)}</p>
      ${typeof value==='string'?`<input autofocus aria-label="输入内容" value="${esc(value)}">`:''}
      <div class="bar">${value===null?'':'<button type="button" data-cancel>取消</button>'}<button class="solid" value="yes">${action}</button></div></form>`
    document.body.append(box)
    box.querySelector('[data-cancel]')?.addEventListener('click',()=>box.close())
    box.onclose=()=>{resolve(typeof value==='string'?(box.returnValue==='yes'?box.querySelector('input').value:null):box.returnValue==='yes');box.remove()}
    box.showModal();box.querySelector('input')?.select()
  })
  const notify=s=>confirmBox(s,null,'档案提示')
  function theme(dark){
    document.body.classList.remove('manualTheme')
    document.body.classList.toggle('dark',dark)
    clearTimeout(paintTimer)
  }
  function syncHomeCreate(){
    const b=document.querySelector('header nav [data-home-create]')
    if(!b)return
    b.textContent=worlds.length?'＋ 快捷创建':'＋ 创建第一个世界'
    b.onclick=worlds.length?()=>utility(1):()=>edit(0)
  }
  function home(){
    if(panel.open)panel.close()
    context(0);document.body.classList.add('landing');theme(localStorage.dark!=='false')
    sky.classList.remove('zoom');paint();warmWorld(selected)
    directory.innerHTML=`<h1 class="displayTitleFixed">沉檀录</h1><div class="en">The Chentan Archives</div><div id="books">${names.slice(1).map((_,i)=>book(i+1)).join('')}</div>`
    const points=[[23,32],[48,14],[78,28],[89,59],[72,81],[48,88],[20,70],[11,49]]
    constellation.innerHTML=points.map(([x,y],j)=>`<button style="left:${x}%;top:${y}%" title="${names[j+1]}" onclick="Desk.route(${j+1})" data-point="${j+1}"><i></i>${pad(j+1)}</button>`).join('')
    for(const b of document.querySelectorAll('#books button,#constellation button')){
      const n=b.dataset.page||b.dataset.point
      b.onmouseenter=b.onfocus=()=>{for(const x of document.querySelectorAll('#books button,#constellation button'))x.classList.toggle('pointed',(x.dataset.page||x.dataset.point)===n);phase=n-1;queuePaint()}
      b.onmouseleave=b.onblur=()=>document.querySelectorAll('.pointed').forEach(x=>x.classList.remove('pointed'))
    }
    const nav=document.querySelector('header nav')
    nav.classList.remove('artNav')
    nav.innerHTML=`<button data-home-create>${worlds.length?'＋ 快捷创建':'＋ 创建第一个世界'}</button><button onclick="Desk.utility(2)">最近编辑</button><button onclick="Desk.utility(3)">收藏夹</button>`
    syncHomeCreate()
    const footer=document.querySelector('footer')
    if(!footer.querySelector('.tools2'))footer.querySelector('.scale').outerHTML=`<div class="tools2"><button id="releaseButton" onclick="ReleaseLog.open()">更新记录</button>${[4,5,6].map(i=>`<button onclick="Desk.utility(${i})">${aids[i]}</button>`).join('')}</div>`
    const profile=JSON.parse(localStorage.profile||'{}')
    const account=document.querySelector('.tools2 button:last-child')
    account.textContent=profile.nick||'个人设置';account.title='个人设置'
    if(profile.avatar){const img=document.createElement('img');img.src=profile.avatar;account.prepend(img)}
    if(!panel.open)window.scrollTo(0,0)
  }
  function art(){
    if(panel.open)panel.close()
    document.body.classList.remove('landing');theme(false);context(1)
    const nav=document.querySelector('header nav')
    nav.classList.add('artNav')
    nav.innerHTML=`<button class="artBack" onclick="Desk.home()">← 观测台</button><div class="artNavGroup" role="group" aria-label="世界档案浏览方式"><button class="navAtlas" onclick="Atlas.open(worlds[selected]?.id)">世界舆图</button><button onclick="Desk.worldList()">列表管理</button><button class="artNavIcon" title="回收站" aria-label="回收站" onclick="Desk.utility(4)">${UIIcons.svg('trash')}</button></div><div class="artNavJump"></div>`
    const jump=document.createElement('select')
    jump.id='jumpIndex';jump.setAttribute('aria-label','跨模块跳转')
    jump.innerHTML=Characters.options(names.slice(1).map((s,i)=>[i+1,s]),1)
    jump.onchange=()=>{const n=+jump.value;jump.value='1';route(n)}
    nav.querySelector('.artNavJump').append(jump)
    choose(selected)
    enterWorldArt(selected)
    window.scrollTo(0,0)
  }
  const worldNav=w=>`<div class="subnav">${[4,5,6].map(i=>`<button onclick="Desk.route(${i},'${w.id}')">${names[i]} ↗</button>`).join('')}</div><div class="subnav"><button class="uiIcon" title="复制世界" aria-label="复制世界" onclick="Desk.copy('${w.id}')">${UIIcons.svg("copy")}</button><button class="uiIcon" title="回收站" aria-label="回收站" onclick="Desk.utility(4)">${UIIcons.svg("trash")}</button></div>`
  async function copy(id){
    try{const uid=await Archive.duplicate(get(id));refresh(uid);visit(uid)}catch(err){failure(err)}
  }
  function worldList(q=''){
    context(1)
    show(`<div class="bar"><h2 class="displayTitleFixed">世界档案</h2><button onclick="Atlas.open(worlds[selected]?.id)">世界舆图</button><button onclick="Desk.art()">艺术浏览</button><button class="uiIcon" title="回收站" aria-label="回收站" onclick="Desk.utility(4)">${UIIcons.svg("trash")}</button><button class="solid" onclick="edit(0)">＋ 新建世界</button></div><input type="search" aria-label="搜索世界" placeholder="世界名称或编号" value="${esc(q)}"><div data-world-results></div>${toolsLink}`)
    const root=panel.querySelector('section'),input=root.querySelector('input'),results=root.querySelector('[data-world-results]')
    function draw(){
      const term=input.value.trim().toLowerCase()
      const matches=worlds.filter(w=>[w.name,w.code,w.displayNumber,w.body,w.tags,w.english,w.legacyCode].join(' ').toLowerCase().includes(term))
      results.innerHTML=matches.map(w=>`<button class="item" data-world-record="${w.id}"><small>${esc(w.code)}</small>${esc(w.name)}</button>`).join('')||'<div class="vacant">'+(worlds.length?'未找到相关世界。':'暂无世界，点击新建世界开始创作。')+'</div>'
    }
    input.oninput=draw;results.onclick=e=>{
      const b=e.target.closest('[data-world-record]');if(!b)return
      const value=input.value,top=panel.scrollTop
      follow(b.dataset.worldRecord,()=>{worldList(value);restoreScroll(top)},'世界档案')
    };draw()
  }
  // Attach return paths to the current view only. A new module starts fresh.
  function bindBack(fn,label){
    const section=panel.querySelector('section')
    if(!section)return
    section.previousView={fn,label}
    const local=section.querySelector('[data-action="back"],[data-act="back"],[data-chapter-back]')
    if(local){
      local.textContent='← '+label
      local.onclick=async e=>{e.stopPropagation();if(await leave())fn()}
    }
    panel.querySelector('[data-return]').onclick=async()=>{if(await leave())fn()}
  }
  function follow(id,restore,label){
    if(!get(id))return
    const section=panel.querySelector('section'),top=panel.scrollTop
    const prev=section?.previousView,source=activeRecord
    if(!restore&&get(source)&&source!==id){
      label=get(source).name
      restore=()=>{
        const old=get(source)
        if(!old)return prev?prev.fn():home()
        visit(source)
        if(prev)bindBack(prev.fn,prev.label)
      }
    }
    visit(id)
    if(restore)bindBack(()=>{
      restore()
      const current=panel.querySelector('section')
      requestAnimationFrame(()=>{if(current?.isConnected)panel.scrollTop=top})
    },label||'返回')
  }
  function visit(id){
    const r=get(id)
    if(!r)return
    context(index[r.kind],r.worldId||r.id,r)
    if(r.kind==='chapter')return Charts.chapter(r)
    if(r.kind==='world')return detail(0,worlds.indexOf(r))
    if(r.kind==='template')return Editor.templates(r.worldId)
    Studio.go(id)
  }
  function frame(){
    touched=false;Editor.reset()
    const n=page||1
    const title=aux<0?titles[n]:codes[aux], ordinal=aux<0?pad(n):'S'+(aux+1)
    panel.dataset.page=aux<0?n:'aux'
    const bar=panel.firstElementChild
    bar.className='mast'
    bar.innerHTML=`<button class="uiIcon" data-home title="首页" aria-label="首页">${UIIcons.svg("home")}</button><button data-return>← 返回</button><select aria-label="切换模块" data-nav>${Characters.options(names.slice(1).map((s,i)=>[i+1,pad(i+1)+'　'+s]),n)}</select>
      <select aria-label="切换世界" data-scope>${opts(scope)}</select><small>${ordinal}　/　${title}</small>
      <div class="mastUtilities" role="group" aria-label="快捷操作"><button data-quick title="快捷创建">＋</button><button class="uiIcon" data-find title="搜索档案" aria-label="搜索档案">${UIIcons.svg("search")}</button>
      ${activeRecord&&get(activeRecord)?`<button class="uiIcon" data-love title="${get(activeRecord).favorite?"取消收藏":"收藏"}" aria-label="${get(activeRecord).favorite?"取消收藏":"收藏"}" aria-pressed="${!!get(activeRecord).favorite}">${UIIcons.svg("star")}</button>`:''}
      <button aria-label="关闭" onclick="panel.close()">×</button></div>`
    const act=(s,fn)=>bar.querySelector(s).onclick=async()=>{if(await leave())fn()}
    act('[data-home]',home);act('[data-return]',()=>{
      if(aux>=0)return scope?route(n,scope):home()
      if(n===1)return scope?worldList():art()
      if(activeRecord||panel.querySelector('form')||panel.querySelector('.spread,.article'))return route(n,scope)
      if(scope&&n!==1)return visit(scope)
      return home()
    })
    act('[data-quick]',()=>utility(1));act('[data-find]',()=>utility(0))
    if(bar.querySelector('[data-love]'))bar.querySelector('[data-love]').onclick=async e=>{
      const b=e.currentTarget,r=get(activeRecord);if(!r)return
      await Archive.save({...r,favorite:!r.favorite});refresh()
      b.setAttribute('aria-pressed',String(!r.favorite));b.title=r.favorite?'收藏':'取消收藏';b.setAttribute('aria-label',b.title)
    }
    bar.onchange=async e=>{
      const v=e.target.value
      if(await leave())e.target.hasAttribute('data-nav')?route(+v,scope):route(n,v)
      else e.target.value=e.target.hasAttribute('data-nav')?n:scope
    }
    const strip=document.createElement('div')
    strip.className='strip'
    strip.innerHTML=`<small>＋　${ordinal}　 /　${title}　　·　　${esc(get(scope)?.name||'全域')}</small><div></div><b>${ordinal}</b>`
    bar.after(strip)
    if(panel.querySelector('form'))panel.dataset.edit='true';else delete panel.dataset.edit
    panel.querySelector('section').addEventListener('input',e=>{if(e.target.closest('form')&&!e.target.closest('.mast'))touched=true})
  }
  async function leave(){return !touched||await confirmBox('放弃未保存的改动？')}
  function route(n,w=''){
    context(n,w)
    if(w&&!get(w))w=''
    switch(n){
      case 1:return w?visit(w):art()
      case 2:return Characters.library(w)
      case 3:return w?Wiki.open(w):Charts.journal()
      case 4:return Charts.relations(w)
      case 5:return Charts.chronology(w)
      case 6:return Charts.narrative(w)
      case 7:return Studio.library(w)
      case 8:return Studio.inbox(w)
      default:return home()
    }
  }
  async function pick(w=scope){
    if(w&&get(w))return w
    if(!worlds.length){if(await confirmBox('请先创建一个世界，作为档案的归属。'))edit(0);return}
    if(worlds.length===1)return worlds[0].id
    return new Promise(resolve=>{
      const box=document.createElement('dialog')
      box.className='decision'
      box.innerHTML=`<form method="dialog"><small>＋　 WORLD / SELECT</small><h3>选择所属世界</h3><select>${opts(worlds[selected]?.id,false)}</select><div class="bar"><button value="cancel">取消</button><button class="solid" value="ok">继续</button></div></form>`
      document.body.append(box);box.onclose=()=>{resolve(box.returnValue==='ok'?box.querySelector('select').value:null);box.remove()};box.showModal()
    })
  }
  async function create(k,w=scope){
    if(k==='world')return edit(0)
    if(k==='idea')return route(8,w)
    w=await pick(w);if(!w)return
    context(index[k],w)
    if(k==='chapter')return Charts.write(null,w)
    if(k==='character')return Editor.open(null,w)
    if(k==='asset')return route(7,w)
    await Catalog.init(w);Compose.edit(null,w,'',k)
  }
  function bin(){
    const rows=Archive.all().filter(r=>r.deleted&&(!r.worldId||get(r.worldId))).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt))
    const maps=MapFiles.bin()
    show(`<small>ARCHIVE　/　TRASH　·　${rows.length+(maps.match(/class="binRow"/g)||[]).length}</small><h2 class="displayTitleFixed">回收站</h2>${maps?'<h3>地图档案</h3>'+maps+'<h3>其他档案</h3>':''}
      ${rows.length?`<div class="bar"><button id="pickTrash">全选</button><button id="purgeSelected" disabled>删除所选</button><button id="emptyTrash">${maps?"清空其他档案":"清空回收站"}</button></div>
      ${rows.map(r=>`<div class="binRow"><input type="checkbox" aria-label="选择${esc(r.name)}" value="${r.id}"><div><small>${esc(Model.kinds[r.kind])}　${esc(get(r.worldId)?.name||'')}</small><div>${esc(r.name)}</div></div><button data-undo="${r.id}">恢复</button><button data-purge="${r.id}">永久删除</button></div>`).join('')}`:maps?'':'<div class="vacant">回收站为空</div>'}`)
    if(!rows.length)return
    const checks=[...panel.querySelectorAll('.binRow input')],pick=panel.querySelector('#pickTrash'),batch=panel.querySelector('#purgeSelected')
    const selected=()=>checks.filter(c=>c.checked).map(c=>c.value)
    function update(){
      const n=selected().length
      batch.disabled=!n;batch.textContent='删除所选（'+n+'）';pick.textContent=n===rows.length?'取消全选':'全选'
    }
    async function purge(ids,title){
      try{
        const plan=Archive.purgePlan(new Set(ids))
        const names=rows.filter(r=>ids.includes(r.id)).map(r=>r.name)
        const msg='将永久删除「'+names.slice(0,3).join('、')+'」'+(names.length>3?'等 '+names.length+' 项':'')+'。'+
          (plan.total>ids.length?'包含世界下的档案及图片，共 '+plan.total+' 条记录。':'')+
          (plan.affected?'将解除 '+plan.affected+' 条记录中的关联，正文引用保留为文字。':'')+'此操作无法撤销，建议先备份。'
        if(!await confirmBox(msg,undefined,title))return
        await plan.apply();refresh();utility(4)
      }catch(e){failure(e)}
    }
    checks.forEach(c=>c.onchange=update)
    pick.onclick=()=>{const next=selected().length!==rows.length;checks.forEach(c=>c.checked=next);update()}
    batch.onclick=()=>purge(selected(),'永久删除所选档案？')
    panel.querySelector('#emptyTrash').onclick=()=>purge(rows.map(r=>r.id),'清空整个回收站？')
    panel.querySelectorAll('[data-undo]').forEach(b=>b.onclick=()=>restore(b.dataset.undo))
    panel.querySelectorAll('[data-purge]').forEach(b=>b.onclick=()=>purge([b.dataset.purge],'永久删除档案？'))
  }
  function utility(i){
    if(i===0){
      const n=page,w=scope,source=activeRecord,top=panel.scrollTop,prev=panel.querySelector('section')?.previousView
      const listReturn=n===2?Characters.captureLibrary():n===3&&w?Wiki.captureLibrary():null
      const back=()=>{
        if(source&&get(source)){visit(source);if(prev)bindBack(prev.fn,prev.label)}
        else if(listReturn)listReturn()
        else if(n)route(n,w)
        else home()
        restoreScroll(top)
      }
      return search(currentWorld()||worlds[selected]?.id||'','',undefined,back)
    }
    aux=i;activeRecord=''
    if(i===4)return bin()
    if(i===5)return backupPanel()
    if(i===6)return settings()
    const rows=(i===4?Archive.all().filter(r=>r.deleted&&(r.kind==='world'||!r.worldId||get(r.worldId))):Archive.active().filter(r=>i===2||r.favorite)).filter(r=>r.kind!=='category').sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt))
    show(`<h2 class="displayTitleFixed">${aids[i]}</h2>${i===1?['world','character','entry','location','organization','event','chapter','asset','idea'].map((k,j)=>`<button class="item" onclick="Desk.create('${k}')"><small>${pad(j+1)}</small>${k==='asset'?'上传素材':'新建'+Model.kinds[k]}　↗</button>`).join(''):rows.map(r=>`<button class="item" onclick="Desk.${i===4?'restore':'visit'}('${r.id}')"><small>${esc(r.code||Model.kinds[r.kind])}　${esc(get(r.worldId)?.name)}</small>${esc(r.name)} <small>　${i===4?'恢复 ↺':new Date(r.updatedAt).toLocaleString('zh-CN')}</small></button>`).join('')||'<div class="vacant">此处暂无记录</div>'}`
    )
  }
  async function restore(id){
    const r=Archive.all().find(x=>x.deleted&&x.id===id)
    if(!r)return
    const next={...r,deleted:false}
    try{
      if(r.kind==='world'&&worlds.some(x=>x.displayNumber===r.displayNumber)){
        const n=await confirmBox(`原编号 ${r.displayNumber} 已被使用。请为「${r.name}」分配新编号。`,Model.code(worlds),'恢复世界')
        if(n===null)return
        Model.assign(next,n)
        if(worlds.some(x=>x.displayNumber===next.displayNumber))return notify('此编号已占用，请重新选择。')
      }else if(!await confirmBox('恢复「'+r.name+'」？'))return
      await Archive.save(next);refresh();utility(4)
    }catch(e){failure(e)}
  }
  function settings(){
    const profile=JSON.parse(localStorage.profile||'{}')
    show(`<h2 class="displayTitleFixed">个人设置</h2><small>沉檀录　/　Windows　1.5.0</small><p class="kicker">创作者　<span style="font:14px var(--song);letter-spacing:.15em;white-space:nowrap;color:var(--ink)">翻涌海味咕噜果</span></p><form id="prefs"><label>昵称<input name="nick" value="${esc(profile.nick)}"></label><label>简介<textarea name="bio">${esc(profile.bio)}</textarea></label>
      <label>头像<input type="file" name="avatar" accept="image/*"></label><img id="avatarPreview" ${profile.avatar?'':'hidden'} height="64">
      <label><input type="checkbox" name="dark" ${localStorage.dark!=='false'?'checked':''}>深色观测台</label>
      <label><input type="checkbox" name="motion" ${paused?'':'checked'}>开启动效</label><button class="solid">保存设置</button></form>`)
    const form=panel.querySelector('form')
    if(profile.avatar)form.querySelector('img').src=profile.avatar
    form.onsubmit=async e=>{
      e.preventDefault()
      const f=new FormData(form)
      try{
        if(f.get('avatar').size){
          const image=await createImageBitmap(f.get('avatar')),c=document.createElement('canvas')
          c.width=c.height=144;c.getContext('2d').drawImage(image,0,0,144,144);image.close();profile.avatar=c.toDataURL()
        }
        localStorage.profile=JSON.stringify({...profile,nick:f.get('nick'),bio:f.get('bio')})
        await MediaPool.avatar().catch(()=>Desk.notify('头像未能归集'))
        localStorage.dark=f.has('dark');toggle(!f.has('motion'));home()
      }catch(err){failure(err)}
    }
  }
  document.addEventListener('keydown',async e=>{
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!document.querySelector('.decision[open]')){
      e.preventDefault();if(await leave())utility(0)
    }
  })
  function protect(e,busy=false){
    if(!(busy||touched))return
    if(e.type!=='cancel'&&!e.target.closest('[aria-label="关闭"]')&&!(e.target===panel&&e.clientX<panel.getBoundingClientRect().left))return
    e.preventDefault();e.stopImmediatePropagation()
    if(!busy)leave().then(ok=>{if(ok)panel.close()})
  }
  panel.addEventListener('cancel',e=>protect(e))
  panel.addEventListener('click',e=>protect(e),true)
  return {syncHomeCreate,currentWorld,displayId,recordLabel,restoreScroll,clearTouch:()=>{touched=false},touch:()=>{touched=true},protect,tool:i=>{aux=i;activeRecord=""},context,route,worldNav,art,home,worldList,frame,utility,restore,copy,visit,follow,bindBack,create,pick,all,opts,confirmBox,notify,clean:()=>{touched=false;context(document.body.classList.contains("landing")?0:1)}}
})()
