const Compose=(()=>{
  const {options}=Characters
  const tools=[
    ['paragraph','正文'],['h1','标题 1'],['h2','标题 2'],['h3','标题 3'],
    ['bold','粗体'],['italic','斜体'],['underline','下划线'],['bulletList','无序列表'],['orderedList','有序列表'],
    ['blockquote','引用'],['hr','分割线'],['table','表格'],['image','插图'],['link','超链接'],['ref','[[ 关联'],['undo','撤销'],['redo','重做']
  ]
  const commands={paragraph:'setParagraph',bold:'toggleBold',italic:'toggleItalic',underline:'toggleUnderline',bulletList:'toggleBulletList',orderedList:'toggleOrderedList',blockquote:'toggleBlockquote',hr:'setHorizontalRule',undo:'undo',redo:'redo',row:'addRowAfter',col:'addColumnAfter',delRow:'deleteRow',delCol:'deleteColumn',delTable:'deleteTable'}
  const btn=([cmd,name])=>`<button type="button" data-cmd="${cmd}" class="officeIcon" title="${name}" aria-label="${name}" data-tip="${name}">${ToolIcons.svg(cmd)}</button>`
  function edit(record,w,category='',kind='entry',returnList,backLabel=''){
    const r=record?structuredClone(record):Model.create(kind||'entry','',w)
    const preferredCategory=k=>Wiki.paths(w).find(([,name])=>name===({location:'地理环境',organization:'组织与势力',event:'历史与纪年'})[k])?.[0]||''
    let manualCategory=!!record||!!category
    Desk.context(r.kind==='event'?5:3,w)
    r.photos??=[];r.links??=[];r.extra??=[]
    const targets=Catalog.targets(r)
    const root=Wiki.start(`<form id="compose"><div class="bar actions"><button type="button" id="exitWiki">← 返回</button><small id="saveInfo">${record?'已保存':'新档案'}</small><button class="solid">保存档案</button></div>
    <div class="metaRow"><label>档案类型<select name="kind" >${options(Wiki.names(Catalog.kinds),r.kind)}</select></label>
    <label>所属分类<select name="categoryId">${options([['','未分类'],...Wiki.paths(w)],record?(r.categoryId||''):(category||preferredCategory(r.kind)))}</select></label>
    <label>设定状态<select name="status">${Wiki.statusOptions(r.status||'暂定')}</select></label></div>
    <input class="titleInput" name="name" aria-label="标题" placeholder="输入标题" required value="${esc(r.name)}">
    <div class="pair"><input name="alias" aria-label="别名" placeholder="别名" value="${esc(r.alias)}"><input name="tags" aria-label="标签" placeholder="标签，用逗号分隔" value="${esc(r.tags)}"></div>
    <textarea name="summary" aria-label="摘要" placeholder="摘要">${esc(r.summary)}</textarea>
    <details id="special"><summary>专属字段与自定义设定</summary><div id="extras"></div><button type="button" id="more">＋ 自定义字段</button></details>
    <div id="coordinates"></div>
    <details id="pictures"><summary>场景图与参考图片</summary><input type="file" multiple accept="image/*" id="addPictures"><div id="plates"></div></details>
    <div id="shared"></div><details><summary><span id="coverText">封面与创作备注</span></summary>${r.cover?'<img id="cover" alt="当前封面"><label><input type="checkbox" name="clear">移除封面</label>':''}
    <input type="file" aria-label="封面" name="cover" accept="image/png,image/jpeg,image/webp,image/gif">
    <textarea name="notes" placeholder="创作备注">${esc(r.notes)}</textarea></details>
    <div id="format"><tool-strip><div class="stripViewport" tabindex="0" role="group" aria-label="排版工具"><div class="stripContent">${tools.map(btn).join('')}<span id="tableTools" hidden>${[['row','加行'],['col','加列'],['delRow','删行'],['delCol','删列'],['delTable','删表']] .map(btn).join('')}</span></div></div></tool-strip></div>
    <input type="file" hidden id="insertImage" accept="image/png,image/jpeg,image/webp,image/gif">
    <div id="prose"></div><div class="bar footnote"><small>输入 [[ 引用同世界档案</small><small id="words"></small></div>
    <div id="crossLinks" class="rule"></div></form>
    <div id="suggest" hidden></div>`)
    displayImages(r)
    const $=sel=>root.querySelector(sel)
    const form=$('#compose'),menu=$('#suggest'),info=$('#saveInfo'),prose=$('#prose')
    let busy=false,dirty=false,ed,choices=[],cursor=0,range
    function mark(){dirty=true;Desk.touch();info.textContent='未保存'}
    const leave=()=>!busy&&(!dirty||Desk.confirmBox('放弃未保存的编辑？'))
    const guard=e=>Desk.protect(e,busy)
    const before=e=>{if(busy||dirty){e.preventDefault();e.returnValue=true}}
    const shortcut=e=>{
      if(e.key==='Escape'&&!menu.hidden){e.preventDefault();menu.hidden=true;return}
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();form.requestSubmit()}
    }
    panel.addEventListener('click',guard,true);panel.addEventListener('cancel',guard)
    window.addEventListener('beforeunload',before);document.addEventListener('keydown',shortcut,true)
    Wiki.setCleanup(()=>{
      panel.removeEventListener('click',guard,true);panel.removeEventListener('cancel',guard)
      window.removeEventListener('beforeunload',before);document.removeEventListener('keydown',shortcut,true)
    })
    $('#exitWiki').onclick=async()=>{if(await leave())record?Wiki.read(record,returnList,backLabel):(returnList||Wiki.list)()};if(returnList)panel.querySelector('[data-return]').onclick=async()=>{if(await leave())returnList()}
    form.oninput=mark
    function extras(){
      $('#extras').innerHTML=r.extra.map((x,i)=>`<div class="pair"><input data-extra="${i}" data-key="name" placeholder="字段名" value="${esc(x.name)}"><div class="bar"><textarea data-extra="${i}" data-key="value" placeholder="设定内容">${esc(x.value)}</textarea><button type="button" data-cut="${i}">移除</button></div></div>`).join('')
    }
    function preset(){
      r.extra=r.extra.filter(x=>!x.preset||x.value)
      for(const name of Catalog.fields[r.kind])if(!r.extra.some(x=>x.name===name))r.extra.push({name,value:'',preset:true})
      $('#special').open=r.kind!=='entry';extras()
    }
    function moduleFields(){
      $('#coordinates').innerHTML=Collections.metadata(r);if(r.kind==='event')Years.bindCalendar(form,()=>r.worldId)
      $('#pictures').hidden=r.kind==='entry'
      $('#coverText').textContent=r.kind==='organization'?'代表标志与创作备注':'封面与创作备注'
      $('#pictures summary').textContent=({organization:'标志与组织图片',event:'事件图片',location:'场景图与参考图片'})[r.kind]||'参考图片'
    }
    preset()
    moduleFields()
    function drawGallery(){
      $('#plates').innerHTML=r.photos.map((p,i)=>p.gallery?`<div class="photoRow">
      <button type="button" data-view="${i}">${Characters.picture(p)}</button>
      <div><input aria-label="图片说明" data-caption="${i}" value="${esc(p.caption)}">
      <button type="button" data-discard="${i}">删除图片</button></div></div>`:'').join('')
    }
    drawGallery()
    $('#plates').oninput=e=>{r.photos[e.target.dataset.caption].caption=e.target.value}
    $('#plates').onclick=async e=>{
      const d=e.target.closest('button')?.dataset
      if(d?.view!==undefined)Characters.preview(r.photos,+d.view)
      if(d?.discard!==undefined&&await Desk.confirmBox('移除图片？')){r.photos.splice(+d.discard,1);drawGallery();mark()}
    }
    $('#addPictures').onchange=async e=>{
      if(busy)return
      const files=[...e.target.files]
      try{
        busy=true;info.textContent='读取图片…';form.inert=true
        for(const file of files)await checkImage(file)
        for(const file of files)r.photos.push({id:crypto.randomUUID(),blob:file,gallery:true,type:'参考图',caption:file.name})
        drawGallery();mark()
      }catch(err){failure(err);info.textContent='添加失败'}finally{e.target.value='';busy=false;form.inert=false}
    }
    $('[name=categoryId]').onchange=()=>{manualCategory=true;mark()}
    $('[name=kind]').onchange=e=>{r.kind=e.target.value;if(!manualCategory)$('[name=categoryId]').value=preferredCategory(r.kind);if(r.kind==='event')r.time??=r.savedTime;if(r.kind==='location')r.position??=r.savedPosition;preset();moduleFields();mark()}
    $('#extras').oninput=e=>{const d=e.target.dataset;r.extra[d.extra][d.key]=e.target.value}
    $('#extras').onclick=e=>{const i=e.target.dataset.cut;if(i!==undefined){r.extra.splice(i,1);extras();mark()}}
    $('#more').onclick=()=>{r.extra.push({name:'',value:''});extras();mark();$('#extras').lastElementChild.querySelector('input').focus()}
    const targetLabel=Desk.recordLabel
    if(r.assetIds?.length)Studio.picker($('#shared'),r,mark)
    const connections=Connections.begin(r)
    connections.mount($('#crossLinks'),mark)
    function insert(i){
      if(!choices[i])return
      ed.chain().focus().insertContentAt(range,[{type:'reference',attrs:{id:choices[i].id}},{type:'text',text:' '}]).run()
      menu.hidden=true
    }
    function keys(e){
      if(menu.hidden||e.isComposing)return false
      if(e.key==='Enter'&&choices.length){insert(cursor);return true}
      if(['ArrowDown','ArrowUp'].includes(e.key)&&choices.length){
        cursor=(cursor+(e.key==='ArrowDown'?1:-1)+choices.length)%choices.length
        highlight();return true
      }
      return false
    }
    function highlight(){
      for(const [i,b] of [...menu.children].entries())b.classList.toggle('selected',i===cursor)
      menu.children[cursor]?.scrollIntoView({block:'nearest'})
    }
    function change(editor,modified){
      if(modified)mark()
      $('#words').textContent=Catalog.text(editor.getJSON()).replace(/\s/g,'').length+' 字'
      $('#tableTools').hidden=!editor.isActive('table')
      for(const b of root.querySelectorAll('[data-cmd]')){
        const k=b.dataset.cmd
        const active=/^h\d$/.test(k)?editor.isActive('heading',{level:+k[1]}):editor.isActive(k);b.classList.toggle('chosen',active);b.setAttribute('aria-pressed',String(active))
      }
      const {$from,empty}=editor.state.selection
      const m=empty&&$from.parent.textBetween(0,$from.parentOffset,'\n','\ufffc').match(/\[\[([^\[\]\n\ufffc]*)$/)
      menu.hidden=!m
      if(!m)return
      range={from:$from.pos-m[0].length,to:$from.pos};cursor=0
      choices=targets.filter(t=>[targetLabel(t),t.alias,t.tags].join(' ').toLowerCase().includes(m[1].trim().toLowerCase()))
      menu.innerHTML=choices.map((x,i)=>`<button type="button" data-pick="${i}">${esc(targetLabel(x))}</button>`).join('')||'<p>无匹配档案</p>'
      const pos=editor.view.coordsAtPos($from.pos)
      menu.style.left=Math.max(panel.getBoundingClientRect().left+4,Math.min(pos.left,innerWidth-menu.offsetWidth-12))+'px'
      menu.style.top=(innerHeight-pos.bottom<240?Math.max(10,pos.top-menu.offsetHeight-6):pos.bottom+6)+'px'
      menu.scrollTop=0;highlight()
    }
    menu.onmousedown=e=>e.preventDefault()
    menu.onclick=e=>insert(+e.target.dataset.pick)
    async function addImage(file){
      if(!file||busy)return
      busy=true;info.textContent='读取图片…'
      try{
        await checkImage(file)
        const id=crypto.randomUUID()
        r.photos.push({id,blob:file,type:'插图',caption:file.name})
        ed.chain().focus().insertContent([{type:'illustration',attrs:{id}},{type:'paragraph'}]).run()
        mark()
      }catch(err){failure(err);info.textContent='图片添加失败'}finally{busy=false}
    }
    ed=Wiki.renderWriter(prose,r,{editable:true,change,keys,paste:e=>{
      const file=e.clipboardData?.files[0]
      if(file){addImage(file);return true}
      return false
    }})
    change(ed,false)
    MediaPool.connect($('#insertImage'),$('#format'))
    $('#insertImage').onchange=e=>{addImage(e.target.files[0]);e.target.value=''}
    $('#format').onmousedown=e=>{if(e.target.closest('button'))e.preventDefault()}
    $('#format').onclick=async e=>{
      const k=e.target.closest('[data-cmd]')?.dataset.cmd
      if(!k)return
      const chain=ed.chain().focus()
      if(k==='image')return $('#insertImage').click()
      if(k==='link'){
        const href=await Desk.confirmBox('输入 http 或 https 链接，留空移除',ed.getAttributes('link').href||'https://')
        if(href===null)return
        if(!href)return chain.extendMarkRange('link').unsetLink().run()
        try{if(!/^https?:$/.test(new URL(href).protocol)||!/^https?:\/\//i.test(href))throw Error()}catch{return Desk.notify('请输入有效的网址。')}
        if(ed.state.selection.empty&&!ed.isActive('link'))return chain.insertContent({type:'text',text:href,marks:[{type:'link',attrs:{href}}]}).run()
        return chain.extendMarkRange('link').setLink({href}).run()
      }
      if(k==='ref')return chain.insertContent('[[').run()
      if(k==='table')return chain.insertTable({rows:3,cols:3,withHeaderRow:true}).run()
      if(/^h\d$/.test(k))return chain.toggleHeading({level:+k[1]}).run()
      chain[commands[k]]().run()
    }
    form.onsubmit=async e=>{
      e.preventDefault()
      if(busy)return
      const f=new FormData(form)
      try{
        for(const key of ['name','summary','tags','alias','status','categoryId','notes'])r[key]=f.get(key).trim()
        const additional=[]
        if(record&&record.kind!==r.kind){
          const world=Archive.byId(w)
          if(MapFiles.pages(world).some(m=>m.location===r.id||m.atlas.some(a=>a.target===r.id))){
            if(!await Desk.confirmBox('更改类型会移除原地图标记，所属子图将移至未归属地图。保留正文、已填字段与档案关联。继续？'))return
            additional.push(MapFiles.detach(world,r.id))
          }
          if(record.position)r.savedPosition=record.position
          if(record.time)r.savedTime=record.time
        }
        Collections.apply(r,f)
        if(!r.name||r.extra.some(x=>!x.name.trim()))throw Error('请填写标题和自定义字段名。')
        busy=true;info.textContent='保存中…';form.inert=true
        if(f.has('clear'))delete r.cover
        if(f.get('cover').size){await checkImage(f.get('cover'));r.cover=f.get('cover')}
        const doc=ed.getJSON(),used=new Set()
        Catalog.visit(doc,n=>{if(n.type==='illustration')used.add(n.attrs.id)})
        await connections.save({...r,doc,body:ed.getText(),photos:r.photos.filter(p=>p.gallery||used.has(p.id))},additional)
        dirty=false;refresh();Wiki.read(Catalog.get(r.id),returnList,backLabel)
      }catch(err){failure(err);info.textContent='保存失败'}finally{busy=false;form.inert=false}
    }
  }
  return {edit}
})()
