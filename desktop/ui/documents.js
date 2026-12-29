const Documents=(()=>{
 const {strToU8,zipSync}=ZipTools
 const kinds=['world','character','entry','location','organization','event','chapter','idea','asset']
 const titles={docx:'Word 文档 · DOCX',pdf:'打印 / 另存为 PDF',html:'独立网页 · HTML',md:'Markdown · MD',txt:'纯文字 · TXT',zip:'资料集 · Markdown + 原图 ZIP'}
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
    return n.text+(href&&flags.links&&href!==n.text?' ('+href+')':'')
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
   const firstBody=blocks.length
   add('quote',r.summary)
   if(r.doc?.content?.length)for(const n of r.doc.content)add(n.type==='heading'?'h':n.type==='blockquote'?'quote':'p',prose(n))
   else add('p',r.body)
   for(const block of blocks.slice(firstBody))block.storyBody=r.kind==='chapter'
  }
  if(r.kind==='character'){
   if(!r.fields?.length&&flags.info)field('英文名',r.english)
   const bonds=Bonds.view(r)
   Characters.chapters.forEach((title,i)=>{
    const fs=(r.fields||[]).filter(f=>!f.hidden&&f.section===i&&normalize(f.value)&&
     (i===6?flags.notes:f.key==='人物结局'||f.label==='人物结局'?flags.ending:flags.info)&&
     (f.type!=='link'||flags.links)&&(f.type!=='image'||flags.images))
    const relations=i===4&&flags.links&&bonds.length
    if(fs.length||relations)add('h',i===4?'人物关系':title)
    for(const f of fs){
     if(f.type==='image')image(photos.find(p=>p.id===f.value)?.blob,f.label)
     else field(f.label,f.type==='link'?get(f.value):f.value)
    }
    if(relations){
   for(const rel of bonds){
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
  const containing=r.kind==='world'?r:db.get(r.worldId)
  return {title:r.name,worldId:containing?.kind==='world'&&containing.name.trim()?containing.id:'',worldTitle:containing?.kind==='world'?containing.name:'',kind:Model.kinds[r.kind],recordKind:r.kind,storyFont:r.kind==='chapter'&&r.storyFont==='zhaohua'?'zhaohua':'',blocks}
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
 const style=`
 .leaf{box-sizing:border-box;background:#fff;color:#171717;width:100%;max-width:800px;margin:0 auto 20px;padding:8%;font:16px/1.8 'Noto Serif CJK SC',SimSun,serif;overflow-wrap:anywhere}
 .leaf header{display:flex;justify-content:space-between;align-items:center;height:auto;padding:0 0 12px;position:static;border-bottom:1px solid #171717;font:10px/1.5 monospace;letter-spacing:.08em;color:#666}
 .leaf h1{font:400 clamp(31px,4.5vw,48px)/1.25 "Chentan Zhaohua Title B",'Noto Serif CJK SC',SimSun,serif;letter-spacing:.04em;margin:26px 0 12px;font-synthesis:none}
 .leaf .docLead{font:12px/1.5 monospace;letter-spacing:.1em;color:#666;margin-top:24px}
 .leaf .docRule{border:0;border-top:1px solid #171717;margin:16px 0 22px}
 #panel .proof .leaf h2,.leaf h2{font:600 21px/1.5 'Noto Serif CJK SC',SimSun,serif;border-top:1px solid #333;padding-top:10px;margin:25px 0 11px}
 .leaf h3{font:600 17px/1.5 'Noto Serif CJK SC',SimSun,serif;margin:19px 0 9px}
 .leaf h1,.leaf h2,.leaf h3{break-after:avoid}
 .leaf[data-font-mode="original"][data-story="zhaohua"] > .storyBody,#panel .proof .leaf[data-font-mode="original"][data-story="zhaohua"] > .storyBody,.leaf[data-font-mode="zhaohua"] :is(p,blockquote,h2,h3,a,b,dt,dd,figcaption,address,.tocKind,.tocTitle),#panel .proof .leaf[data-font-mode="zhaohua"] :is(p,blockquote,h2,h3,a,b,dt,dd,figcaption,address,.tocKind,.tocTitle){font-family:"Chentan Zhaohua",'Noto Serif CJK SC',SimSun,serif!important}
 .leaf p,.leaf blockquote{white-space:pre-wrap;line-height:1.75;margin:9px 0;font-size:15px;color:#222;orphans:3;widows:3}
 .leaf[data-story] p.storyBody{line-height:1.95;text-indent:2em;margin:10px 0}
 .leaf[data-story] p.storyBody:not(.listText){max-width:70ch}
 .leaf .storyBody.listText{text-indent:0}
 .leaf blockquote{border-left:1px solid;padding:2px 16px;margin:16px 0;font-style:italic}
 .leaf b{display:inline-block;font:12px 'Noto Serif CJK SC',SimSun,serif;color:#666;margin-right:16px}
 .leaf .fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 18px;border-top:1px solid #c8c8c5;margin:14px 0 20px}
 .leaf .field{padding:9px 0;border-bottom:1px solid #d6d6d3;break-inside:avoid;min-width:0}
 .leaf .field.wide{grid-column:1/-1}
 .leaf .field dt{font-size:12px;line-height:1.5;color:#666;margin:0 0 3px}
 .leaf .field dd{font-size:15px;line-height:1.6;white-space:pre-wrap;margin:0;overflow-wrap:anywhere}
 .leaf figure{margin:20px 0;break-inside:avoid;text-align:left}
 .leaf figure img{max-height:60vh;max-width:100%;width:auto;object-fit:contain}
 .leaf figcaption,.leaf address{font:12px/1.7 'Noto Serif CJK SC',SimSun,serif;color:#555}
 .leaf figcaption{display:flex;align-items:baseline;gap:10px;border-top:1px solid #ccc;padding-top:6px;margin-top:8px}
 .leaf figcaption small{font:10px monospace;white-space:nowrap}
 .leaf address{border-top:1px solid #aaa;margin-top:25px;padding-top:8px}
 .leaf a{display:grid;grid-template-columns:36px minmax(54px,15%) 1fr;gap:10px;align-items:baseline;color:inherit;text-decoration:none;border-top:1px solid #aaa;padding:12px 0}
 .leaf .tocRows{margin-top:20px;border-bottom:1px solid #aaa}
 .leaf .tocIndex{font:12px monospace;color:#666}
 .leaf .tocKind{font-size:12px;color:#666}
 .leaf .tocTitle{font-size:16px}
 .leaf.cover{min-height:650px;display:flex;flex-direction:column}
 .leaf.cover .coverType{margin:85px 0 60px}
 .leaf.cover h1{font-size:clamp(58px,9vw,100px);line-height:1.1;margin:14px 0 20px;overflow-wrap:anywhere;word-break:normal;white-space:normal}
 .leaf.cover h1[data-length="medium"]{font-size:clamp(45px,6vw,72px)}
 .leaf.cover h1[data-length="long"]{font-size:clamp(34px,4.5vw,52px)}
 .leaf.cover h1[data-length="extra"]{font-size:clamp(26px,3.2vw,38px)}
 .leaf .coverSubtitle{font:400 26px/1.4 "Chentan Zhaohua Title B",'Noto Serif CJK SC',SimSun,serif}
 .leaf.cover .coverInfo{padding-top:14px;border-top:1px solid #171717;margin-bottom:24px}
 .leaf.cover .coverFoot{margin-top:auto;border-top:1px solid #999;padding-top:12px;font:10px monospace;color:#666}
 @media(max-width:480px){.leaf .fields{grid-template-columns:minmax(0,1fr)}.leaf a{grid-template-columns:30px 50px 1fr;gap:6px}.leaf.cover{min-height:510px}.leaf.cover .coverType{margin:60px 0 38px}}
 @media print{.leaf{max-width:none;padding:0;margin:0;break-before:page}.leaf:first-child{break-before:auto}.leaf.cover{min-height:0;break-after:avoid}.leaf.cover h1{font-size:64pt}.leaf.cover h1[data-length="medium"]{font-size:48pt}.leaf.cover h1[data-length="long"]{font-size:36pt}.leaf.cover h1[data-length="extra"]{font-size:26pt}.leaf h1{font-size:28pt}.leaf h2{break-after:avoid}.leaf figure img{max-height:155mm}.leaf .fields{display:block}.leaf .field{display:inline-block;box-sizing:border-box;width:48%;margin-right:2%;vertical-align:top}.leaf .field.wide{width:100%;margin-right:0}body{background:white!important;margin:0!important}}
 `
 function coverInfo(docs){
  const groups=new Map()
  for(const d of docs)if(!groups.has(d.worldId||''))groups.set(d.worldId||'',d.worldTitle||'未分配世界')
  const single=groups.size===1&&!!groups.keys().next().value
  const title=single?groups.values().next().value:'沉檀录'
  const weight=Array.from(title).reduce((n,c)=>n+(/[\u0000-\u007f]/.test(c)?0.58:1),0)
  const length=weight<=5?'short':weight<=11?'medium':weight<=21?'long':'extra'
  const names=[...groups].filter(([id])=>id).map(([,name])=>name),unassigned=groups.has('')
  const scope=single?'':names.length?names.length+' 个世界 · '+names.slice(0,4).join('、')+(names.length>4?' 等':'')+(unassigned?'；另含未分配世界':''):'未分配世界'
  return {title,length,scope}
 }
 function html(docs,credit,src,fontMode="song"){
  const fontAttr=' data-font-mode="'+fontMode+'"'
  const collection=docs.length>1
  const meta=coverInfo(docs)
  const cover=collection?`<article class="leaf cover"${fontAttr}><header><span>CHENTAN / 沉檀录</span><span>COLLECTION</span></header><div class="coverType"><h1 data-length="${meta.length}">${esc(meta.title)}</h1><div class="coverSubtitle">档案选集</div></div><div class="coverInfo"><p>共 ${docs.length} 份档案</p>${meta.scope?'<p>收录范围：'+esc(meta.scope)+'</p>':''}${credit?'<p>'+esc(credit)+'</p>':''}</div><div class="coverFoot">CHENTAN / PUBLICATION</div></article>`:''
  const toc=collection?`<article class="leaf toc"${fontAttr}><header><span>CHENTAN / THE ARCHIVES</span><span>CONTENTS</span></header><div class="docLead">00 / INDEX</div><h1>档案目录</h1><div class="tocRows">${docs.map((d,i)=>`<a href="#a${i}"><span class="tocIndex">${pad(i+1)}</span><span class="tocKind">${d.kind}</span><span class="tocTitle">${esc(d.title)}</span></a>`).join('')}</div></article>`:''
  return cover+toc+docs.map((d,i)=>{
   const blocks=d.blocks, parts=[];let figure=0
   for(let j=0;j<blocks.length;j++){
    const b=blocks[j]
    if(b.blob){parts.push(`<figure><img src="${src(b.blob)}" alt=""><figcaption><small>FIG. ${pad(++figure)}</small><span>${esc(b.text)}</span></figcaption></figure>`);continue}
    if(d.recordKind!=='chapter'&&b.label&&b.type==='p'){
     const fields=[]
     for(;j<blocks.length&&blocks[j].label&&blocks[j].type==='p'&&!blocks[j].blob;j++){
      const f=blocks[j];fields.push(`<div class="field${f.text.length>50||f.text.includes('\n')?' wide':''}"><dt>${esc(f.label)}</dt><dd>${esc(f.text)}</dd></div>`)
     }
     j--;parts.push('<dl class="fields">'+fields.join('')+'</dl>');continue
    }
    const tag=b.type==='h'?'h2':b.type==='sub'?'h3':b.type==='quote'?'blockquote':'p'
    const cls=b.storyBody?' class="storyBody'+(/(^|\n)\s*(?:•|\d+\.\s)/.test(b.text)?' listText':'')+'"':''
    const content=b.storyBody&&tag==='p'&&!cls.includes('listText')&&!b.label?b.text.split(/\r?\n/).map(s=>esc(s)): [esc(b.text)]
    for(const t of content)parts.push(`<${tag}${cls}>${b.label?'<b>'+esc(b.label)+'</b>':''}${t}</${tag}>`)
   }
   return `<article class="leaf" id="a${i}"${fontAttr}${d.recordKind==='chapter'?' data-story="'+(d.storyFont||'default')+'"':''}><header><span>CHENTAN / THE ARCHIVES</span><span>${pad(i+1)} / ${esc(d.kind)}</span></header><div class="docLead">${d.recordKind==='chapter'?'CHAPTER':'ARCHIVE'} / ${pad(i+1)}</div><h1>${esc(d.title)}</h1><hr class="docRule">${parts.join('')}${credit?'<address>'+esc(credit)+'</address>':''}</article>`
  }).join('')
 }
 function download(name,blob){
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),60000)
 }
 const storyFonts=[
  {family:'Chentan Zhaohua Title B',path:'fonts/ZhaohuaTitleB.woff',need:()=>true},
  {family:'Chentan Zhaohua',path:'fonts/ZhaohuaTypeWriter.woff',need:(d,m)=>m==='zhaohua'||(m==='original'&&d.recordKind==='chapter'&&d.storyFont==='zhaohua'&&d.blocks.some(b=>b.storyBody&&!b.blob))}
 ]
 const asData=blob=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(blob)})
 async function fontCss(docs,fontMode){
  return (await Promise.all(storyFonts.filter(f=>docs.some(d=>f.need(d,fontMode))).map(async f=>{
   const response=await fetch(f.path);if(!response.ok)throw Error('导出字体下载失败，请重试。')
   const data=await asData(new Blob([await response.arrayBuffer()],{type:'font/woff'}))
   return '@font-face{font-family:"'+f.family+'";src:url("'+data+'") format("woff");font-style:normal;font-weight:400;font-display:block}'
  }))).join('')
 }
 async function preparePrintFonts(docs,fontMode){
  for(const f of storyFonts.filter(f=>docs.some(d=>f.need(d,fontMode)))){
   const samples=docs.filter(d=>f.need(d,fontMode)).map(d=>f===storyFonts[0]?d.title:d.blocks.filter(b=>fontMode==='zhaohua'||(b.storyBody&&!b.blob)).map(b=>[b.label,b.text].filter(Boolean).join(' ')).join(' ')).join(' ')+' 档案目录 沉檀录 档案选集 '+coverInfo(docs).title
   const loaded=await document.fonts.load('16px "'+f.family+'"',samples)
   if(!loaded.length||loaded.some(x=>x.status!=='loaded'))throw Error('导出字体加载失败，请重试。')
  }
  await document.fonts.ready
 }
 async function output(format,docs,credit,size,fontMode){
  const name='沉檀录-'+(docs.length===1?safe(docs[0].title):'档案集-'+docs.length)
  const images=[...new Set(docs.flatMap(d=>d.blocks.map(b=>b.blob).filter(Boolean)))]
  const paths=new Map(),files={},signature=credit?'\n\n'+credit:''
  if(format==='docx')return download(name+'.docx',await WordFile.create(docs,credit,size,fontMode,true,coverInfo(docs)))
  if(['html','pdf'].includes(format)){
   for(const blob of images)paths.set(blob,await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(blob)}))
   const css=style+'@page{size:'+size+';margin:20mm;@bottom-right{content:counter(page);font:10pt monospace;color:#555}}@media print{.leaf.cover{min-height:'+({A4:230,A5:155,B5:195}[size]||230)+'mm}}'
   const body=html(docs,credit,b=>paths.get(b),fontMode)
   if(format==='html'){const embedded=await fontCss(docs,fontMode);return download(name+'.html',new Blob(['<!doctype html><html lang="zh-CN"><meta charset=utf-8><meta name="viewport" content="width=device-width"><title>'+esc(name)+'</title><style>body{background:#eee}'+css+embedded+'</style><body>'+body+'</body></html>'],{type:'text/html'}))}
   const print=document.createElement('div')
   print.id='printBook';print.innerHTML='<style>@media screen{#printBook{position:fixed;left:-200vw;width:720px}}@media print{body>*:not(#printBook){display:none!important}html,body{overflow:visible!important;height:auto!important}#printBook{display:block!important}}'+css+'</style>'+body
   document.body.append(print)
   try{
    await Promise.all([...print.querySelectorAll('img')].map(i=>i.decode()))
    await preparePrintFonts(docs,fontMode)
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
 const chosen=new Set([initial?.id||records.find(r=>r.kind!=='asset')?.id].filter(Boolean))
 Desk.context(2,initial?.worldId||(initial?.kind==='world'?initial.id:''))
 const root=Characters.mount('<div class="book"><div class="proof"></div><div class="settings"></div></div>')
 const preview=root.querySelector('.proof'),controls=root.querySelector('.settings'),bar=panel.querySelector('.mast')
 bar.querySelector('small').textContent='档案出版　/　DOCUMENTS';panel.querySelector('.strip small').textContent='档案出版　/　DOCUMENTS';panel.querySelector('.strip b').textContent='P';bar.querySelector('[data-nav]').insertAdjacentHTML('beforeend','<option value="publication">档案出版</option>');bar.querySelector('[data-nav]').value='publication'
 bar.querySelector('[data-return]').onclick=()=>initial?Desk.visit(initial.id):Desk.home()
 const scope=bar.querySelector('[data-scope]')
 const flags={info:'基础与自定义字段',quote:'角色题词',body:'正文与摘要',links:'关系与引用',images:'图片与说明',ending:'角色结局',notes:'创作备注'}
 controls.innerHTML=`<div class="pubTabs"><button id="cardsTab">角色卡</button><strong>档案文档</strong></div>
 <div class="docExportBar"><div><h2 class="displayTitleFixed">档案文档</h2><small>D O C U M E N T　 /　 0 2</small></div><button id="saveBook" class="solid">导出文档</button></div><p>用于阅读与分享。迁移或恢复资料请使用「数据备份」。</p>
 <h4>01　收录范围</h4>
 <div class="duo"><select aria-label="范围" id="batch"><option value="single">单份档案</option><option value="pick">自由多选</option><option value="world">完整世界</option><option value="all">全部可见档案</option></select>
 <select aria-label="类型" id="kind">${Characters.options([['','全部类型'],...kinds.map(k=>[k,Model.kinds[k]])],'')}</select></div>
 <input id="findRecord" type="search" placeholder="搜索名称或标签"><div id="records"></div>
 <div class="bar"><small id="countDocs"></small><button id="chooseAll">全选搜索结果</button><button id="clearDocs">清空选择</button></div>
 <div id="sequence" hidden><h4>收录顺序</h4><small>拖动条目或点击 ↑ ↓ 调整顺序</small><div id="ordered"></div></div>
 <h4>02　包含内容</h4><div class="duo">${Object.entries(flags).map(([k,v])=>`<label><input type="checkbox" name="${k}" ${['ending','notes'].includes(k)?'':'checked'}>${v}</label>`).join('')}</div>
 <h4>03　格式与署名</h4><div class="duo"><select id="fileType" aria-label="导出格式">${Characters.options(Object.entries(titles),'docx')}</select><select id="sheetSize" aria-label="纸张尺寸"><option>A4</option><option>A5</option><option>B5</option></select></div>
 <label for="bodyFontMode">正文排版</label><select id="bodyFontMode" aria-label="正文排版"><option value="song">统一宋体（默认）</option><option value="zhaohua">统一朝华打字机</option><option value="original">保留各章原样</option></select><p id="bodyFontHint"></p><input id="byline" maxlength="80" placeholder="作者署名（选填）"><p id="bookHint"></p>
`
 const $=id=>controls.querySelector('#'+id)
 const mode=$('batch'),kind=$('kind'),format=$('fileType'),fontMode=$('bodyFontMode'),save=$('saveBook'),images=controls.querySelector('[name=images]')
 let visible=[],docs=[],credit='',busy=false
 $('cardsTab').onclick=()=>Publication.open(initial?.kind==='character'?initial:null)
 function group(){
  const bulk=['world','all'].includes(mode.value)
  return records.filter(r=>(!bulk||r.kind!=='asset')&&(!scope.value||r.id===scope.value||r.worldId===scope.value))
 }
 function render(){
  const bulk=['world','all'].includes(mode.value)
  const q=$('findRecord').value.toLowerCase().trim()
  visible=group().filter(r=>(!kind.value||r.kind===kind.value)&&[r.name,r.tags].join(' ').toLowerCase().includes(q))
  if(bulk){chosen.clear();group().forEach(r=>chosen.add(r.id))}
  kind.disabled=$('findRecord').disabled=bulk
  $('records').innerHTML=visible.map(r=>`<label><input type="${mode.value==='single'?'radio':'checkbox'}" name="docPick" value="${r.id}" ${chosen.has(r.id)?'checked':''} ${bulk?'disabled':''}><span>${esc(r.name)}</span><small>${esc(Model.kinds[r.kind]+' / '+(db.get(r.worldId)?.name||r.code||'未分配'))}</small></label>`).join('')||'无匹配档案'
  $('chooseAll').hidden=$('clearDocs').hidden=mode.value!=='pick'
  $('chooseAll').textContent='全选搜索结果（不含素材）'
  update()
 }
 function update(){
  const hasMedia=!['txt','md'].includes(format.value)
  images.disabled=!hasMedia
  fontMode.disabled=['txt','md','zip'].includes(format.value)
  $('bodyFontHint').textContent=fontMode.disabled?'该格式不含字体排版。':({song:'大标题固定朝华标题 B；正文、目录条目与档案字段统一宋体。',zhaohua:'大标题固定朝华标题 B；正文、目录条目与档案字段统一朝华打字机。',original:'大标题固定朝华标题 B；各章节正文保留原字体，其他正文和目录统一宋体。'})[fontMode.value]
  $('sheetSize').hidden=!['pdf','docx'].includes(format.value)
  const settings=Object.fromEntries(Object.keys(flags).map(k=>[k,controls.querySelector('[name='+k+']').checked]))
  settings.images&&=hasMedia
  const selected=[...chosen].map(id=>db.get(id)).filter(Boolean)
  $('sequence').hidden=mode.value!=='pick'||selected.length<2
  const order=$('ordered'),top=order.scrollTop
  order.innerHTML=$('sequence').hidden?'':selected.map((r,i)=>`<div draggable="true" data-pos="${i}"><small>⠿ ${pad(i+1)}</small><span>${esc(r.name)}<small>${esc(Model.kinds[r.kind]+' · '+(db.get(r.worldId)?.name||r.code||'未分配'))}</small></span><button data-delta="-1" aria-label="上移${esc(r.name)}" ${i?'':'disabled'}>↑</button><button data-delta="1" aria-label="下移${esc(r.name)}" ${i===selected.length-1?'disabled':''}>↓</button></div>`).join('')
  order.scrollTop=top
  docs=selected.map(r=>collect(r,settings,db))
  credit=$('byline').value.trim()
  $('countDocs').textContent='已选 '+docs.length+' 份'+(['world','all'].includes(mode.value)?' · 不单列素材档案（引用图片仍会随档案导出）':mode.value==='pick'?' · 素材档案须单独勾选':'')
  const hints={pdf:window.localDesk?.pdf?'将弹出 PDF 保存窗口。':'在打印窗口选择「另存为 PDF」，建议关闭浏览器页眉和页脚。',zip:'每篇档案独立为 MD 文件，勾选图片将附原图。这份资料集不能用于还原数据库。',txt:'纯文字，不含图片及字体格式。',md:'单个文字文件，不含字体格式。需要配图请选资料集 ZIP。',html:'可离线阅读，图片与选用字体内嵌（文件可能较大）。',docx:'生成可编辑的 Word 文档；选用朝华字体完整内嵌，文件可能较大。不支持内嵌字体的阅读器仍可能替代字形。'}
  $('bookHint').textContent=hints[format.value]+' 分享前请检查正文、署名与关联内容。'
  save.disabled=!docs.length||busy
  save.textContent='导出 '+(format.value==='zip'?'资料集 ZIP':format.value.toUpperCase())
  const cache=new Map()
  for(const u of preview._urls||[])URL.revokeObjectURL(u)
  preview.innerHTML=docs.length?html(docs,credit,b=>{if(!cache.has(b)){const u=URL.createObjectURL(b);cache.set(b,u);urls.push(u)}return cache.get(b)},fontMode.value):'<div class="vacant">请选择要导出的档案</div>'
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
   const first=group().find(r=>chosen.has(r.id))||group().find(r=>r.kind!=='asset')
   chosen.clear();if(first)chosen.add(first.id)
  }
  render()
 }
 mode.querySelector('[value=world]').disabled=!worlds.length
 if(!records.length)mode.disabled=true
 bar.onchange=e=>{
  if(e.target!==scope)return e.target.value==='publication'?null:Desk.route(+e.target.value,scope.value)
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
 $('chooseAll').onclick=()=>{visible.filter(r=>r.kind!=='asset').forEach(r=>chosen.add(r.id));render()}
 $('clearDocs').onclick=()=>{chosen.clear();render()}
 save.onclick=async()=>{
  if(busy||!docs.length)return
  busy=true;save.disabled=true;save.textContent='正在排版…';controls.inert=true
  try{await output(format.value,docs,credit,$('sheetSize').value,fontMode.value)}
  catch(e){failure(e)}
  finally{busy=false;controls.inert=false;if(controls.isConnected)update()}
 }
 render()
}
return {open}
})()
