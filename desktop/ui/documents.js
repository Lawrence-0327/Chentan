const Documents=(()=>{
 const {strToU8,zipSync}=ZipTools
 const kinds=['world','character','entry','location','organization','event','chapter','idea','asset']
 const titles={docx:'Word 文档 · DOCX',pdf:'打印 / 另存为 PDF',html:'独立网页 · HTML',md:'Markdown · MD',txt:'纯文字 · TXT',zip:'资料集 · Markdown + 原图 ZIP'}
 const demo={kind:'character',name:'沈照临',epigraph:'极夜尽头，仍有一盏灯。',body:'他在北境守着最后一座灯塔。每逢潮水退去，他便沿着礁石，寻找昨晚从海上寄来的信。',fields:['守灯人','27','186 cm'].map((value,i)=>({label:['身份','年龄','身高'][i],value,section:0})),id:'sample'}
 const normalize=v=>Array.isArray(v)?v.join('、'):String(v??'').trim()
 const safe=s=>s.replace(/[\\/:*?"<>|\x00-\x1f#%[\]]/g,'_').slice(0,55).replace(/[. ]+$/,'')||'档案'
 function collect(r,flags,db){
  const blocks=[],seen=new Set(),get=id=>db.get(id)?.name||'已移除'
  const add=(type,text,label='')=>{text=normalize(text);if(text)blocks.push({type,text,label})}
  const field=(l,v)=>add('p',v,l)
  const image=(blob,caption)=>{
   if(!flags.images||!blob||seen.has(blob))return
   seen.add(blob);blocks.push({type:'img',text:caption||'插图',blob})
  }
  const photos=Studio.photos(r)
  if(r.worldId)field('所属世界',get(r.worldId))
  if(flags.quote)add('quote',r.epigraph)
  if(flags.info){
   const meta=r.kind==='world'?Model.fields:{alias:'别名',status:'状态',category:'类型',folder:'文件夹',source:'来源',author:'作者',license:'授权',url:'链接',order:'章节序号',tags:'标签'}
   for(const [k,l] of Object.entries(meta))if(!['name','body'].includes(k))field(l,r[k])
   if(r.categoryId){
    const trail=[]
    for(let c=db.get(r.categoryId);c;c=db.get(c.parentId))trail.unshift(c.name)
    field('分类',trail.join(' / '))
   }
   if(r.parentId)field('所属章节',get(r.parentId))
   if(r.time||r.position)field('定位',Collections.describe(r))
   for(const f of r.extra||[])field(f.name,f.value)
  }
  if(flags.images){
   image(r.cover,r.kind==='asset'?r.name:'封面')
   image(r.emblem,'代表图')
   image(db.get(r.coverAsset)?.cover,'主图')
  }
  function prose(n,index=0,parent=''){
   if(n.type==='reference')return flags.links?get(n.attrs.id):'〔引用已隐藏〕'
   if(n.type==='text'){
    const href=n.marks?.find(m=>m.type==='link')?.attrs.href
    return n.text+(href&&flags.links?' ('+href+')':'')
   }
   if(n.type==='hardBreak')return '\n'
   if(n.type==='horizontalRule')return '────\n'
   if(n.type==='illustration'){const p=photos.find(p=>p.id===n.attrs.id);image(p?.blob,p?.caption);return ''}
   const text=(n.content||[]).map((c,i)=>prose(c,i,n.type)).join(n.type==='tableRow'?'  |  ':'')
   if(n.type==='listItem')return (parent==='orderedList'?index+1+'. ':'• ')+text.trim()+'\n'
   if(n.type==='paragraph'||n.type==='heading'||n.type==='tableRow')return text+'\n'
   return text.trimEnd()
  }
  if(flags.body){
   add('quote',r.summary)
   if(r.doc?.content?.length)for(const n of r.doc.content)add(n.type==='heading'?'h':n.type==='blockquote'?'quote':'p',prose(n))
   else add('p',r.body)
  }
  if(r.kind==='character'){
   if(!r.fields?.length&&flags.info)field('英文名',r.english)
   Characters.chapters.forEach((title,i)=>{
    const fs=(r.fields||[]).filter(f=>!f.hidden&&f.section===i&&normalize(f.value)&&
     (i===6?flags.notes:f.key==='人物结局'||f.label==='人物结局'?flags.ending:flags.info)&&
     (f.type!=='link'||flags.links)&&(f.type!=='image'||flags.images))
    const relations=i===4&&flags.links&&r.relations?.length
    if(fs.length||relations)add('h',i===4?'人物关系':title)
    for(const f of fs){
     if(f.type==='image')image(photos.find(p=>p.id===f.value)?.blob,f.label)
     else field(f.label,f.type==='link'?get(f.value):f.value)
    }
    if(relations){
   for(const rel of r.relations||[]){
    add('sub',get(rel.target)+'　/　'+(rel.name||'人物关系'))
    ;['描述','我的认知','对方认知','关系变化'].forEach((l,i)=>field(l,rel['v'+i]))
   }
    }
   })
  }
  if(flags.links){
   for(const link of r.links||[])field(link.label||'关联',get(link.target))
  }
  if(flags.notes)field('创作备注',r.notes)
  for(const p of photos)if(!r.fields?.some(f=>f.type==="image"&&f.value===p.id))image(p.blob,p.caption||p.type)
  return {title:r.name,kind:Model.kinds[r.kind],blocks}
 }
 function textDoc(d,md,paths){
  const encode=s=>md?s.replace(/[\\$`*_[\]<>#~|!&]/g,'\\$&'):s
  const lines=[(md?'# ':'')+encode(d.title),d.kind]
  for(const b of d.blocks){
   if(b.blob){if(paths)lines.push('!['+encode(b.text)+']('+paths.get(b.blob)+')');continue}
   const head=b.type==='h'?(md?'## ':'【'):b.type==='sub'?(md?'### ':'  · '):b.type==='quote'&&md?'> ':''
   lines.push(head+(b.label?encode(b.label)+'　':'')+encode(b.text).replace(/\n/g,md?'  \n':'\n')+(!md&&b.type==='h'?'】':''))
  }
  return lines.join('\n\n')
 }
 const style=`.leaf{box-sizing:border-box;background:#fff;color:#111;width:100%;max-width:800px;margin:0 auto 16px;padding:7%;font:16px/1.9 'Noto Serif CJK SC',SimSun,serif;overflow-wrap:anywhere}
 .leaf header{display:flex;justify-content:space-between;align-items:center;height:auto;padding:0 0 15px;position:static;border-bottom:1px solid #999;font:11px monospace;letter-spacing:.13em}
 .leaf h1{font:normal 36px/1.5 'Noto Serif CJK SC',SimSun,serif;letter-spacing:.08em;margin:28px 0 16px}
 #panel .proof .leaf h2,.leaf h2{font:normal 25px/1.6 'Noto Serif CJK SC',SimSun,serif;border-top:1px solid #aaa;padding-top:14px;margin:24px 0 10px}
 .leaf h3{font:600 19px/1.6 'Noto Serif CJK SC',SimSun,serif;margin:22px 0 6px;letter-spacing:.04em}
 .leaf h1,.leaf h2,.leaf h3{break-after:avoid}
 .leaf p,.leaf blockquote{white-space:pre-wrap;line-height:1.9;margin:8px 0;font-size:16px;color:#222}
 .leaf blockquote{border-left:1px solid;padding:4px 20px;margin:20px 0;font-style:italic}
 .leaf b{display:inline-block;font:13px sans-serif;color:#555;margin-right:24px;min-width:82px}
 .leaf figure{margin:22px 0;break-inside:avoid;text-align:center}
 .leaf figure img{max-height:60vh;max-width:100%;width:auto;object-fit:contain}
 .leaf figcaption,.leaf address{font:12px/2 monospace;color:#555}
 .leaf address{border-top:1px solid #aaa;margin-top:32px;padding-top:8px}
 .leaf a{display:block;color:inherit;text-decoration:none;border-bottom:1px dotted #ccc;padding:9px 0}
 @media print{.leaf{max-width:none;padding:0;margin:0;break-before:page}.leaf:first-child{break-before:auto}.leaf h2{break-after:avoid}.leaf figure img{max-height:155mm}body{background:white!important;margin:0!important}}`
 function html(docs,credit,src){
  const toc=docs.length>1?`<article class="leaf"><header>CHENTAN　/　CONTENTS</header><h1>档案目录</h1>${docs.map((d,i)=>`<a href="#a${i}">${pad(i+1)}　${d.kind}　${esc(d.title)}</a>`).join('')}</article>`:''
  return toc+docs.map((d,i)=>`<article class="leaf" id="a${i}"><header><span>＋　CHENTAN　/　${d.kind}</span>${pad(i+1)}</header><h1>${esc(d.title)}</h1>${d.blocks.map(b=>{
   if(b.blob)return `<figure><img src="${src(b.blob)}" alt=""><figcaption>${esc(b.text)}</figcaption></figure>`
   const tag=b.type==='h'?'h2':b.type==='sub'?'h3':b.type==='quote'?'blockquote':'p'
   return `<${tag}>${b.label?'<b>'+esc(b.label)+'</b>':''}${esc(b.text)}</${tag}>`
  }).join('')}${credit?'<address>'+esc(credit)+'</address>':''}</article>`).join('')
 }
 function download(name,blob){
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),60000)
 }
 async function output(format,docs,credit,size){
  const name='沉檀录-'+(docs.length===1?safe(docs[0].title):'档案集-'+docs.length)
  const images=[...new Set(docs.flatMap(d=>d.blocks.map(b=>b.blob).filter(Boolean)))]
  const paths=new Map(),files={},signature=credit?'\n\n'+credit:''
  if(format==='docx')return download(name+'.docx',await WordFile.create(docs,credit,size))
  if(['html','pdf'].includes(format)){
   for(const blob of images)paths.set(blob,await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(blob)}))
   const css=style+'@page{background:white;size:'+size+';margin:18mm}'
   const body=html(docs,credit,b=>paths.get(b))
   if(format==='html')return download(name+'.html',new Blob(['<!doctype html><html lang="zh-CN"><meta charset=utf-8><meta name="viewport" content="width=device-width"><title>'+esc(name)+'</title><style>body{background:#eee}'+css+'</style><body>'+body+'</body></html>'],{type:'text/html'}))
   const print=document.createElement('div')
   print.id='printBook';print.innerHTML='<style>@media screen{#printBook{position:fixed;left:-200vw;width:720px}}@media print{body>*:not(#printBook){display:none!important}html,body,body.dark,#printBook{background:#fff!important;color:#111!important;color-scheme:light!important;transition:none!important}html,body{overflow:visible!important;height:auto!important}#printBook{display:block!important}}'+css+'</style>'+body
   document.body.append(print)
   try{
    await Promise.all([...print.querySelectorAll('img')].map(i=>i.decode()))
    await document.fonts.ready
    if(window.localDesk?.pdf)await localDesk.pdf(size)
    else await window.print()
   }finally{print.remove()}
   return
  }
  if(format==='zip'){
   for(const blob of images){
    const path='images/'+String(paths.size+1).padStart(4,'0')+'.'+blob.type.split('/')[1]
    paths.set(blob,path);files[path]=new Uint8Array(await blob.arrayBuffer())
   }
   const toc=['# 沉檀录 · 档案目录',credit]
   docs.forEach((d,i)=>{
    const path=pad(i+1)+'-'+d.kind+'.md'
    files[path]=strToU8(textDoc(d,true,paths)+signature)
    toc.push('['+pad(i+1)+' · '+d.kind+']('+path+')　'+d.title.replace(/[<>&[\]]/g,''))
   })
   files['README.md']=strToU8(toc.join('\n\n'))
   return download(name+'.zip',new Blob([zipSync(files,{level:1})],{type:'application/zip'}))
  }
  const content=docs.map(d=>textDoc(d,format==='md')).join('\n\n---\n\n')+signature
  download(name+'.'+format,new Blob([format==='txt'?'\ufeff':'',content],{type:'text/plain;charset=utf-8'}))
 }

function open(initial){
 if(!document.getElementById('leafStyles')){
  const css=document.createElement('style');css.id='leafStyles';css.textContent=style;document.head.append(css)
 }
 const rows=Archive.active(),db=new Map(rows.map(r=>[r.id,r]))
 const records=rows.filter(r=>kinds.includes(r.kind)).sort((a,b)=>kinds.indexOf(a.kind)-kinds.indexOf(b.kind)||(a.order||0)-(b.order||0))
 const chosen=new Set([initial?.id||records[0]?.id||demo.id])
 Desk.context(2,initial?.worldId||(initial?.kind==='world'?initial.id:''))
 const root=Characters.mount('<div class="book"><div class="proof"></div><div class="settings"></div></div>')
 const preview=root.querySelector('.proof'),controls=root.querySelector('.settings'),bar=panel.querySelector('.mast')
 bar.querySelector('small').textContent='档案出版　/　DOCUMENTS'
 bar.querySelector('[data-return]').onclick=()=>initial?Desk.visit(initial.id):Desk.home()
 const scope=bar.querySelector('[data-scope]')
 const flags={info:'基础与自定义字段',quote:'角色题词',body:'正文与摘要',links:'关系与引用',images:'图片与说明',ending:'角色结局',notes:'创作备注'}
 controls.innerHTML=`<div class="pubTabs"><button id="cardsTab">角色卡</button><strong>档案文档</strong></div>
 <h2>档案文档</h2><p>用于阅读与分享。迁移或恢复资料请使用「数据备份」。</p><small>D O C U M E N T　 /　 0 2</small>
 <h4>01　收录范围</h4>
 <div class="duo"><select aria-label="范围" id="batch"><option value="single">单份档案</option><option value="pick">自由多选</option><option value="world">完整世界</option><option value="all">全部可见档案</option></select>
 <select aria-label="类型" id="kind">${Characters.options([['','全部类型'],...kinds.map(k=>[k,Model.kinds[k]])],'')}</select></div>
 <input id="findRecord" type="search" placeholder="搜索名称或标签"><div id="records"></div>
 <div class="bar"><small id="countDocs"></small><button id="chooseAll">全选搜索结果</button><button id="clearDocs">清空选择</button></div>
 <div id="sequence" hidden><h4>收录顺序</h4><small>拖动条目或点击 ↑ ↓ 调整顺序</small><div id="ordered"></div></div>
 <h4>02　包含内容</h4><div class="duo">${Object.entries(flags).map(([k,v])=>`<label><input type="checkbox" name="${k}" ${['ending','notes'].includes(k)?'':'checked'}>${v}</label>`).join('')}</div>
 <h4>03　格式与署名</h4><div class="duo"><select id="fileType" aria-label="导出格式">${Characters.options(Object.entries(titles),'docx')}</select><select id="sheetSize" aria-label="纸张尺寸"><option>A4</option><option>A5</option><option>B5</option></select></div>
 <input id="byline" maxlength="80" placeholder="作者署名（选填）"><p id="bookHint"></p>
 <button id="saveBook" class="solid">导出文档</button>`
 const $=id=>controls.querySelector('#'+id)
 const mode=$('batch'),kind=$('kind'),format=$('fileType'),save=$('saveBook'),images=controls.querySelector('[name=images]')
 let visible=[],docs=[],credit='',busy=false
 $('cardsTab').onclick=()=>Publication.open(initial?.kind==='character'?initial:null)
 function group(){
  return records.filter(r=>!scope.value||r.id===scope.value||r.worldId===scope.value)
 }
 function render(){
  const bulk=['world','all'].includes(mode.value)
  const q=$('findRecord').value.toLowerCase().trim()
  visible=(records.length?group():[demo]).filter(r=>(!kind.value||r.kind===kind.value)&&[r.name,r.tags].join(' ').toLowerCase().includes(q))
  if(bulk){chosen.clear();group().forEach(r=>chosen.add(r.id))}
  kind.disabled=$('findRecord').disabled=bulk
  $('records').innerHTML=visible.map(r=>`<label><input type="${mode.value==='single'?'radio':'checkbox'}" name="docPick" value="${r.id}" ${chosen.has(r.id)?'checked':''} ${bulk?'disabled':''}><span>${esc(r.name)}</span><small>${r===demo?'排版示例':esc(Model.kinds[r.kind]+' / '+(db.get(r.worldId)?.name||r.code||'未分配'))}</small></label>`).join('')||'无匹配档案'
  $('chooseAll').hidden=$('clearDocs').hidden=mode.value!=='pick'
  update()
 }
 function update(){
  const hasMedia=!['txt','md'].includes(format.value)
  images.disabled=!hasMedia
  $('sheetSize').hidden=!['pdf','docx'].includes(format.value)
  const settings=Object.fromEntries(Object.keys(flags).map(k=>[k,controls.querySelector('[name='+k+']').checked]))
  settings.images&&=hasMedia
  const selected=records.length?[...chosen].map(id=>db.get(id)).filter(Boolean):chosen.size?[demo]:[]
  $('sequence').hidden=mode.value!=='pick'||selected.length<2
  const order=$('ordered'),top=order.scrollTop
  order.innerHTML=$('sequence').hidden?'':selected.map((r,i)=>`<div draggable="true" data-pos="${i}"><small>⠿ ${pad(i+1)}</small><span>${esc(r.name)}<small>${esc(Model.kinds[r.kind]+' · '+(db.get(r.worldId)?.name||r.code||'未分配'))}</small></span><button data-delta="-1" aria-label="上移${esc(r.name)}" ${i?'':'disabled'}>↑</button><button data-delta="1" aria-label="下移${esc(r.name)}" ${i===selected.length-1?'disabled':''}>↓</button></div>`).join('')
  order.scrollTop=top
  docs=selected.map(r=>collect(r,settings,db))
  credit=$('byline').value.trim()
  $('countDocs').textContent='已选 '+docs.length+' 份'
  const hints={pdf:window.localDesk?.pdf?'将弹出 PDF 保存窗口。':'在打印窗口选择「另存为 PDF」，建议关闭浏览器页眉和页脚。',zip:'每篇档案独立为 MD 文件，勾选图片将附原图。这份资料集不能用于还原数据库。',txt:'纯文字，不含图片。',md:'单个文字文件。需要配图请选资料集 ZIP。',html:'可离线阅读，图片内嵌。',docx:'生成可编辑的 Word 文档。'}
  $('bookHint').textContent=hints[format.value]+' 分享前请检查正文、署名与关联内容。'
  save.disabled=!docs.length||busy
  save.textContent='导出 '+(format.value==='zip'?'资料集 ZIP':format.value.toUpperCase())
  const cache=new Map()
  for(const u of preview._urls||[])URL.revokeObjectURL(u)
  preview.innerHTML=docs.length?html(docs,credit,b=>{if(!cache.has(b)){const u=URL.createObjectURL(b);cache.set(b,u);urls.push(u)}return cache.get(b)}):'<div class="vacant">请选择要导出的档案</div>'
  preview._urls=[...cache.values()]
 }
 const orderList=$('ordered')
 let dragIndex=null
 function reorder(from,to){
  const ids=[...chosen]
  if(from===to||to<0||to>=ids.length||!ids[from])return
  ids.splice(to,0,ids.splice(from,1)[0])
  chosen.clear()
  ids.forEach(id=>chosen.add(id))
  update()
  const row=orderList.children[to]
  row.scrollIntoView({block:'nearest'})
  row.querySelector('button[data-delta="'+(to>from?1:-1)+'"]:enabled')?.focus({preventScroll:true})
 }
 orderList.onclick=e=>{
  const button=e.target.closest('[data-delta]')
  if(!button)return
  const i=+button.parentElement.dataset.pos
  reorder(i,i+Number(button.dataset.delta))
 }
 orderList.ondragstart=e=>{
  dragIndex=Number(e.target.closest('[data-pos]').dataset.pos)
  e.dataTransfer.effectAllowed='move'
  e.dataTransfer.setData('text/plain',String(dragIndex))
 }
 function clearDrop(){orderList.querySelectorAll('[data-drop]').forEach(el=>delete el.dataset.drop)}
 orderList.ondragover=e=>{
  if(dragIndex===null)return
  e.preventDefault();clearDrop()
  const row=e.target.closest('[data-pos]')
  if(row&&+row.dataset.pos!==dragIndex)row.dataset.drop=+row.dataset.pos>dragIndex?'after':'before'
 }
 orderList.ondragend=()=>{clearDrop();dragIndex=null}
 orderList.ondrop=e=>{
  e.preventDefault()
  const row=e.target.closest('[data-pos]'),from=dragIndex
  clearDrop();dragIndex=null
  if(row&&from!==null)reorder(from,+row.dataset.pos)
 }
 function changeMode(){
  kind.value=$('findRecord').value=''
  if(mode.value==='world'&&!scope.value)scope.value=worlds[0]?.id||''
  if(mode.value==='all')scope.value=''
  if(mode.value==='single'||mode.value==='pick'){
   if(mode.value==='pick'&&chosen.size)return render()
   const first=group().find(r=>chosen.has(r.id))||group()[0]
   chosen.clear();if(first||!records.length)chosen.add(first?.id||demo.id)
  }
  render()
 }
 mode.querySelector('[value=world]').disabled=!worlds.length
 if(!records.length)mode.disabled=true
 bar.onchange=e=>{
  if(e.target!==scope)return Desk.route(+e.target.value,scope.value)
  if(['world','all'].includes(mode.value))mode.value=scope.value?'world':'all'
  changeMode()
 }
 controls.oninput=e=>{
  if(e.target===mode)return changeMode()
  if(e.target===kind||e.target===$('findRecord')){
   if(mode.value==='single')chosen.clear()
   return render()
  }
  if(e.target.name==='docPick'){
   if(mode.value==='single')chosen.clear()
   if(e.target.checked)chosen.add(e.target.value);else chosen.delete(e.target.value)
  }
  update()
 }
 $('chooseAll').onclick=()=>{visible.forEach(r=>chosen.add(r.id));render()}
 $('clearDocs').onclick=()=>{chosen.clear();render()}
 save.onclick=async()=>{
  if(busy||!docs.length)return
  busy=true;save.disabled=true;save.textContent='正在排版…';controls.inert=true
  try{await output(format.value,docs,credit,$('sheetSize').value)}
  catch(e){failure(e)}
  finally{busy=false;controls.inert=false;if(controls.isConnected)update()}
 }
 render()
}
return {open}
})()
