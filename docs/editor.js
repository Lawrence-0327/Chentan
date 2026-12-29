const Editor=(()=>{
  const {chapters,types,options,defaults,picture,preview,mount}=Characters
  const photoTypes=['头像','立绘','三视图','表情设定','服装设定','插画','参考图']
  const templatesFor=w=>Archive.active().filter(r=>r.kind==='template'&&r.worldId===w)
  const worldOptions=w=>options(worlds.map(x=>[x.id,x.name]),w)
  const structure=fields=>fields.map(f=>({...f,value:f.type==='multi'?[]:''}))
  let dirty=false,busy=false
  document.addEventListener('keydown',e=>{
    const form=panel.querySelector('#writer')
    if(form&&panel.open&&!document.querySelector('.viewer[open]')&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){
      e.preventDefault()
      if(!busy)form.requestSubmit()
    }
  })
  function leave(){return !busy&&(!dirty||Desk.confirmBox('放弃此次未保存的编辑？'))}
  window.addEventListener('beforeunload',e=>{if(dirty||busy){e.preventDefault();e.returnValue=true}})
  panel.addEventListener('cancel',e=>{Desk.protect(e,busy)})
  panel.addEventListener('close',()=>{dirty=false})
  panel.addEventListener('click',e=>{
    Desk.protect(e,busy)
  },true)
  function templates(w){
    Desk.context(2,w)
    const list=templatesFor(w)
    const root=mount(`<div class="bar"><button data-back>← 角色库</button><button class="solid" data-create>＋ 新建模板</button></div>
      <h2 class="displayTitleFixed">角色模板</h2><select aria-label="模板世界">${worldOptions(w)}</select>
      <p>模板保存字段类型、顺序、选项和可见性，不包含人物资料。</p>
      ${list.map((t,i)=>`<div class="bar rule"><strong>${esc(t.name)}</strong><button data-use="${i}">使用模板</button><button data-modify="${i}">编辑</button><button data-delete="${i}">删除</button></div>`).join('')||'<p>还没有模板。</p>'}`)
    root.onchange=e=>templates(e.target.value)
    root.onclick=async e=>{
      const d=e.target.dataset
      if('back' in d)Characters.library(w)
      if('create' in d)open(null,w,true)
      if('use' in d)open(null,w,false,list[d.use])
      if('modify' in d)open(list[d.modify],w,true)
      if('delete' in d&&await Desk.confirmBox('删除此模板？已创建的角色不受影响。')){
        try{await Archive.save({...list[d.delete],deleted:true});refresh();templates(w)}catch(err){failure(err)}
      }
    }
  }
  function open(record,w,isTemplate=false,base=null,returnTo=null,returnView=null){
    Desk.context(2,w)
    const r=record?structuredClone(record):Model.create(isTemplate?'template':'character','',w)
    r.fields??=base?structure(base.fields):defaults(r)
    const connections=Connections.begin(r)
    r.relations??=[]
    const saveBonds=Bonds.begin(r)
    r.photos??=[]
    dirty=false
    let tab=0,manage=isTemplate,template=base?.id||'',advanced=!!record||!!base
    const root=mount(`<form id="writer">
      <div class="bar actions"><button type="button" data-do="cancel">← 返回</button><small id="status">${record?'已保存':'新档案'}</small>
      ${isTemplate?'':'<button type="button" data-do="extract">另存为模板</button>'}
      <button class="solid" type="submit">${isTemplate?'保存模板':'保存档案'}</button></div>
      <div class="identity"><label>${isTemplate?'模板名称':'角色名称'} *<input required name="name" value="${esc(r.name)}"></label>
      <label>所属世界<select name="worldId">${worldOptions(w)}</select></label>
      ${isTemplate?'':'<label>字段模板<select name="template"></select></label>'}</div>
      ${isTemplate?'':`<label>角色题词（选填）<input name="epigraph" maxlength="100" value="${esc(r.epigraph)}" placeholder="一句独白、台词或判词"></label>`}<div class="writing"><div id="tabs"></div><div id="sheet"></div></div></form>`)
    const form=root.querySelector('form'),sheet=form.querySelector('#sheet'),tabs=form.querySelector('#tabs'),status=form.querySelector('#status'); if(returnTo){panel.querySelector('[data-return]').onclick=async()=>{if(await leave())returnTo()};form.querySelector('[data-do=cancel]').textContent='← 返回人物关系'}
    function readBack(r){Characters.read(r);if(returnView)Desk.bindBack(returnView.fn,returnView.label)}
    function templateSelect(){
      if(!isTemplate)form.elements.template.innerHTML=options([['',record?'当前结构':'标准角色'],...templatesFor(r.worldId).map(t=>[t.id,t.name])],template)
    }
    function mark(){dirty=true;Desk.touch();status.textContent='未保存'}
    function button(action,text,i='',disabled=false){
      return `<button type="button" data-do="${action}" data-i="${i}" ${disabled?'disabled':''}>${text}</button>`
    }
    function move(prefix,i,group){
      const index=group.indexOf(i)
      return button(prefix+'Up','↑',i,index===0)+button(prefix+'Down','↓',i,index===group.length-1)
    }
    function field(f,i,group){
      if(manage)return `<div class="schema">
        <div class="bar"><small>${types[f.type]}</small>${move('field',i,group)}${button('hide',f.hidden?'显示':'隐藏',i)}${button('remove','删除',i)}</div>
        <input aria-label="字段名称" data-label="${i}" value="${esc(f.label)}">
        ${['multi','select'].includes(f.type)?`<input aria-label="字段选项" data-options="${i}" value="${esc(f.options.join('，'))}">`:''}</div>`
      if(f.hidden)return ''
      const attr=`data-field="${i}"`,label=esc(f.label)+(f.key==='标签'?'（逗号分隔）':'')
      let control
      const value=esc(f.value)
      switch(f.type){
        case 'long':control=`<textarea ${attr}>${value}</textarea>`;break
        case 'select':control=`<select ${attr}>${options([['','未选择'],...f.options.map(v=>[v,v])],f.value)}</select>`;break
        case 'multi':return `<div class="span">${label}<div class="bar checks">${f.options.map(v=>`<label><input type="checkbox" ${attr} value="${esc(v)}" ${f.value.includes(v)?'checked':''}>${esc(v)}</label>`).join('')}</div></div>`
        case 'link':control=`<select ${attr}>${options([['','选择关联档案'],...targets(true,f.value)],f.value)}</select>`;break
        case 'image':control=`<select ${attr}>${options([['','选择视觉档案图片'],...r.photos.map((p,j)=>[p.id,p.type+' '+(j+1)+' '+p.caption])],f.value)}</select>
          <input type="file" accept="image/*" data-upload="${i}">${f.value?picture(r.photos.find(p=>p.id===f.value)):''}`;break
        default:control=`<input type="${f.type}" step="any" ${attr} value="${value}">`
      }
      return `<label class="${f.type==='long'?'span':''}">${label}${control}</label>`
    }
    function targets(entries,current){
      return Archive.all().filter(x=>x.worldId===r.worldId&&x.id!==r.id&&(!x.deleted||current===x.id)&&
        (x.kind==='character'||entries&&Catalog.isPage(x))).map(x=>[x.id,(x.deleted?'已删除 · ':'')+Model.kinds[x.kind]+' · '+x.name+' / '+(Desk.displayId(x)||Model.kinds[x.kind])])
    }
    function relations(){
      return r.relations.map((x,i)=>`<div class="bond"><div class="bar">${pad(i+1)}　关联人物 ${button('unlink','移除关系',i)}</div>
        <label>关系方向<select data-rel="${i}" data-key="direction">${options([['',x.direction===undefined?'旧关系 · 方向未确认':'请选择方向'],['single','单向关系 · 我指向对方'],['both','双向关系 · 双方共享']],x.direction||'')}</select></label>
        <select data-rel="${i}" data-key="target">${options(targets(false,x.target),x.target)}</select>
        <label>关系名称<input data-rel="${i}" data-key="name" value="${esc(x.name)}"></label>
        <div class="inputs">${['关系描述','我的认知','对方认知','关系变化'].map((l,j)=>`<label>${l}<textarea data-rel="${i}" data-key="v${j}">${esc(x['v'+j])}</textarea></label>`).join('')}</div></div>`).join('')+
        (targets(false).length?button('relation','＋ 添加关系'):'<p>请先在此世界创建另一位角色。</p>')
    }
    function photos(){
      const group=r.photos.map((_,i)=>i)
      return `<label class="drop">＋ 添加图片　/　可多选或拖入<input type="file" multiple accept="image/*" data-upload="gallery"></label>`+
      r.photos.map((p,i)=>`<div class="photoRow">${button('preview',picture(p),i)}<div>
        <div class="bar">${move('photo',i,group)}${button('primary',p.main?'◆ 主图':'设为主图',i)}${button('discard','删除图片',i)}</div>
        <select aria-label="图片类型" data-photo="${i}" data-key="type">${options(photoTypes.map(t=>[t,t]),p.type)}</select>
        <input placeholder="图片说明" data-photo="${i}" data-key="caption" value="${esc(p.caption)}"></div></div>`).join('')
    }
    function draw(){
      release()
      tabs.innerHTML=chapters.map((name,i)=>isTemplate&&[4,5].includes(i)?'':button('tab',`<small>${pad(i+1)}</small> ${name}`,i,i===tab)).join('')
      const group=r.fields.flatMap((f,i)=>f.section===tab?[i]:[])
      const tools=![4,5].includes(tab)
      sheet.innerHTML=`<div class="bar"><h3>${chapters[tab]}</h3>${isTemplate||!tools?'':button('manage',manage?'完成编排':'管理字段')}</div>`+
        (tab===0&&!isTemplate&&!manage?`<label>档案正文<textarea name="body">${esc(r.body)}</textarea></label>`:'')+
        (tab===4?relations()+'<div class="rule" id="crossLinks"></div>':tab===5?photos():`${tab===0&&!isTemplate&&!manage?(()=>{
          const core=group.filter(i=>['英文名','别名','性别','年龄','职业','人物定位','标签'].includes(r.fields[i].key))
          const extra=group.filter(i=>!core.includes(i))
          return '<div class="inputs">'+core.map(i=>field(r.fields[i],i,group)).join('')+'</div>'+(extra.length?'<details class="advancedFields" '+(advanced?'open':'')+'><summary>更多基础字段（'+extra.filter(i=>!r.fields[i].hidden).length+' 项）</summary><div class="inputs">'+extra.map(i=>field(r.fields[i],i,group)).join('')+'</div></details>':'')
        })():`<div class="inputs">${group.map(i=>field(r.fields[i],i,group)).join('')}</div>`}
        <details class="addField rule" ${manage?'open':''}><summary>新增自定义字段</summary><div class="inputs"><input placeholder="字段名称" id="fieldName">
        <select aria-label="字段类型" id="fieldType">${options(Object.entries(types),'text')}</select></div>
        <input hidden id="choices" placeholder="选项，用逗号分隔">${button('add','＋ 添加字段')}</details>`)
      sheet.querySelector('.advancedFields')?.addEventListener('toggle',e=>{advanced=e.target.open});
      if(tab===5&&r.assetIds?.length)Studio.picker(sheet,r,mark)
      if(tab===4)connections.mount(sheet.querySelector('#crossLinks'),mark)
    }
    templateSelect();draw()
    function split(s){return [...new Set(s.split(/[,，、]/).map(v=>v.trim()).filter(Boolean))]}
    form.oninput=e=>{
      const el=e.target,d=el.dataset,v=el.value
      if(el.type==='file'||['worldId','template'].includes(el.name))return
      if(el.id==='fieldType'){sheet.querySelector('#choices').hidden=!['select','multi'].includes(v);return}
      if('field' in d){
        const f=r.fields[d.field]
        f.value=f.type==='multi'?[...sheet.querySelectorAll(`input[data-field="${d.field}"]:checked`)].map(x=>x.value):v
      }else if('label' in d)r.fields[d.label].label=v
      else if('options' in d)r.fields[d.options].options=split(v)
      else if('rel' in d){const rel=r.relations[d.rel];rel[d.key]=v;rel.direction??=''}
      else if('photo' in d)r.photos[d.photo][d.key]=v
      else if(el.name==='name'||el.name==='body'||el.name==='epigraph')r[el.name]=v
      else return
      mark()
    }
    async function upload(files,key){
      if(busy||!files.length)return
      busy=true;form.inert=true;status.textContent='读取图片…'
      try{
        for(const file of files)await checkImage(file)
        for(const file of files){
          const id=crypto.randomUUID()
          r.photos.push({id,blob:file,caption:'',main:!r.photos.length,type:'参考图'})
          if(key!=='gallery')r.fields[key].value=id
        }
        mark();draw()
      }catch(e){failure(e);status.textContent='图片添加失败'}finally{busy=false;form.inert=false}
    }
    sheet.ondragover=e=>{if(tab===5)e.preventDefault()}
    sheet.ondrop=e=>{e.preventDefault();if(tab===5)upload([...e.dataTransfer.files],'gallery')}
    form.onchange=async e=>{
      const el=e.target
      if(el.type==='file')return upload([...el.files],el.dataset.upload)
      if(el.name==='worldId'){
        if(r.assetIds?.length||Archive.all().some(x=>x.draftId===r.id)||r.links.length||r.relations.length||r.fields.some(f=>f.type==='link'&&f.value)||Archive.all().some(x=>Characters.refs(x,r.id))){
          el.value=r.worldId;return Desk.notify('请先解除人物及词条关联，再更换世界。')
        }
        r.worldId=el.value;template='';templateSelect();draw();mark()
      }
      if(el.name==='template'){
        if(!await Desk.confirmBox('替换字段结构？已有同一标识的字段保留内容，模板外的字段将移除。')){el.value=template;return}
        template=el.value
        const fields=templatesFor(r.worldId).find(t=>t.id===template)?.fields||record?.fields||defaults(r)
        r.fields=structure(fields).map(f=>({...f,value:r.fields.find(x=>x.key===f.key)?.value??f.value}))
        draw();mark()
      }
    }
    function validate(){
      for(const f of r.fields){
        if(!f.label.trim()||f.options&&!f.options.length)throw Error('请补全字段名称和选项。')
        if(f.options&&[f.value].flat().some(v=>v&&!f.options.includes(v)))throw Error('请恢复或取消已选的选项：'+f.label)
      }
    }
    form.onclick=async e=>{
      const b=e.target.closest('[data-do]')
      if(!b||busy)return
      const a=b.dataset.do,i=+b.dataset.i
      const fields=r.fields
      switch(a){
        case 'cancel':
          if(await leave()){dirty=false;returnTo?returnTo():isTemplate?templates(w):record?readBack(record):Characters.library(w)}
          return
        case 'tab':tab=i;manage=isTemplate;draw();panel.scrollTop=0;return
        case 'manage':manage=!manage;draw();return
        case 'extract':{
          const name=(await Desk.confirmBox('模板名称',r.name+' · 模板','另存为模板'))?.trim()
          if(!name)return
          try{
            validate();busy=true
            await Archive.save({...Model.create('template',name,r.worldId),fields:structure(fields)})
            refresh();templateSelect();status.textContent='模板已保存'+(dirty?' · 角色未保存':'')
          }catch(err){failure(err)}finally{busy=false}
          return
        }
        case 'relation':r.relations.push({target:targets(false)[0][0],name:'',direction:''});break
        case 'unlink':r.relations.splice(i,1);break
        case 'preview':return preview(r.photos,i)
        case 'primary':r.photos.forEach((p,j)=>p.main=i===j);break
        case 'discard':
          if(!await Desk.confirmBox('删除图片并清除引用它的图片字段？'))return
          fields.forEach(f=>{if(f.type==='image'&&f.value===r.photos[i].id)f.value=''})
          r.photos.splice(i,1)
          if(r.photos.length&&!r.photos.some(p=>p.main))r.photos[0].main=true
          break
        case 'remove':if(!await Desk.confirmBox('删除字段及其中内容？'))return;fields.splice(i,1);break
        case 'hide':fields[i].hidden=!fields[i].hidden;break
        case 'add':{
          const label=sheet.querySelector('#fieldName').value.trim(),type=sheet.querySelector('#fieldType').value
          if(!label)return Desk.notify('请输入字段名称。')
          const f={section:tab,key:crypto.randomUUID(),label,type,value:type==='multi'?[]:''}
          if(['multi','select'].includes(type)){
            f.options=split(sheet.querySelector('#choices').value)
            if(!f.options.length)return Desk.notify('请填写选项。')
          }
          fields.push(f);break
        }
        default:{
          const arr=a.startsWith('field')?fields:r.photos,delta=a.endsWith('Up')?-1:1
          let j=i+delta
          while(arr[j]&&arr[j].section!==arr[i].section)j+=delta
          if(arr[j])[arr[i],arr[j]]=[arr[j],arr[i]]
        }
      }
      draw();mark()
    }
    form.onkeydown=e=>{

      if(e.key==='Enter'&&e.target.tagName==='INPUT'&&!e.isComposing){
        e.preventDefault()
        if(['fieldName','choices'].includes(e.target.id))sheet.querySelector('[data-do=add]').click()
      }
    }
    form.onsubmit=async e=>{
      e.preventDefault()
      if(busy)return
      try{
        validate()
        r.name=form.elements.namedItem('name').value.trim()
        if(!r.name)throw Error('请填写名称。')
        r.tags=r.fields.find(f=>f.key==='标签')?.value||''
        r.english=r.fields.find(f=>f.key==='英文名')?.value||''
        busy=true;form.inert=true;status.textContent='保存中…'
        await saveBonds(connections)
        dirty=false;refresh(r.worldId)
        if(returnTo)returnTo()
        else if(isTemplate)templates(r.worldId)
        else readBack(people.find(x=>x.id===r.id))
      }catch(err){failure(err);status.textContent='保存失败'}finally{busy=false;form.inert=false}
    }
  }
  return {open,templates,reset:()=>{dirty=false}}
})()
