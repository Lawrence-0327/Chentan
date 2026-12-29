const Manuscript=(()=>{
 async function word(file){
  if(!/\.docx$/i.test(file.name)||file.size>67108864)throw Error('请选择 64 MB 以内的 DOCX 文件。')
  let total=0
  const files=ZipTools.unzipSync(new Uint8Array(await file.arrayBuffer()),{filter:f=>{
   if(!/^word\/(document.xml|styles.xml|numbering.xml|_rels\/document.xml.rels|media\/[^/]+)$/.test(f.name))return false
   if((total+=f.originalSize)>134217728)throw Error('解压后文档过大，请按章节拆分。')
   return true
  }})
  function xml(path){
   const a=files['word/'+path]
   if(!a)return null
   const d=new DOMParser().parseFromString(new TextDecoder().decode(a),'application/xml')
   if(d.doctype||d.querySelector('parsererror'))throw Error('无法解析 Word 文件。')
   return d.documentElement
  }
  const nodes=(e,k)=>Array.from(e?.getElementsByTagNameNS('*',k)||[])
  const first=(e,k)=>nodes(e,k)[0]
  const attr=(e,k='val')=>e?.getAttribute('w:'+k)??e?.getAttribute(k)
  const val=(e,k)=>attr(first(e,k))
  const body=first(xml('document.xml'),'body')
  if(!body)throw Error('未找到正文，请检查文档是否加密。')
  const styles=new Map(nodes(xml('styles.xml'),'style').map(e=>[attr(e,'styleId'),e]))
  const rel=new Map(nodes(xml('_rels/document.xml.rels'),'Relationship').map(e=>[attr(e,'Id'),attr(e,'Target')]))
  const numbering=xml('numbering.xml'),photos=[],missing=new Set()
  const styleChain=id=>{
   const result=[]
   for(let s=styles.get(id);s&&!result.includes(s);s=styles.get(val(s,'basedOn')))result.push(s)
   return result
  }
  function paragraph(p){
   const prop=first(p,'pPr'),style=val(prop,'pStyle'),chain=styleChain(style)
   const find=k=>[prop,...chain].map(a=>first(a,k)).find(Boolean)
   const name=val(chain[0],'name')||style||''
   const level=Number(/^(?:heading|标题)\s*([123])$/i.exec(name)?.[1]||+attr(find('outlineLvl'))+1)
   const heading=level>=1&&level<=3
   const spacing=find('spacing'),ind=find('ind'),line=+attr(spacing,'line')
   const attrs={align:({both:'justify',start:'left',end:'right'})[attr(find('jc'))]||attr(find('jc')),indent:+attr(ind,'firstLine')>0||+attr(ind,'firstLineChars')>0}
   if(heading)attrs.level=level
   for(const k of ['left','right','before','after']){
    const n=attr(['left','right'].includes(k)?ind:spacing,k)
    if(n!=null)attrs[k]=Number(n)/20
   }
   if(line)attrs.spacing=['exact','atLeast'].includes(attr(spacing,'lineRule'))?line/20+'pt':String(line/240)
   const blocks=[]
   let content=[]
   const flush=()=>{blocks.push({type:heading?'heading':'paragraph',attrs,content});content=[]}
   for(const r of nodes(p,'r')){
    if(r.parentElement.localName==='del')continue
    const rp=first(r,'rPr'),props=[rp,...styleChain(val(rp,'rStyle')),...chain].map(x=>first(x,'rPr')||x)
    const fmt=k=>props.map(a=>first(a,k)).find(Boolean)
    const marks=[]
    for(const [k,type] of [['b','bold'],['i','italic'],['u','underline']])if(fmt(k)&&!['false','0','off','none'].includes(attr(fmt(k))))marks.push({type})
    const size=+attr(fmt('sz'))/2
    const color=/^(?:[89a-f][0-9a-f][0-6][0-9a-f][0-6][0-9a-f]|red)$/i.test(attr(fmt('color'))||'')?'red':null
    if(size||color)marks.push({type:'ink',attrs:{size:size||null,color}})
    const href=rel.get(r.parentElement.getAttribute('r:id'))
    if(/^https?:\/\//i.test(href))marks.push({type:'link',attrs:{href}})
    for(const part of r.children){
     const k=part.localName
     if(['br','cr'].includes(k))content.push({type:'hardBreak'})
     const text=k==='t'?part.textContent:k==='tab'?'\t':''
     if(text)content.push({type:'text',text,marks})
     if(['drawing','pict','object'].includes(k)){
      const im=first(part,'blip')||first(part,'imagedata')
      const path=(rel.get(im?.getAttribute('r:embed')||im?.getAttribute('r:id'))||'').replace(/^\/?word\//,'')
      const bytes=files['word/'+path],format=path.split('.').pop().toLowerCase().replace(/^jpg$/,'jpeg')
      if(!bytes||!['png','jpeg','gif','webp'].includes(format)){missing.add(path);continue}
      const id=crypto.randomUUID()
      photos.push({id,blob:new Blob([bytes],{type:'image/'+format}),caption:path.split('/').pop()})
      if(content.length)flush()
      blocks.push({type:'illustration',attrs:{id,align:attrs.align||'center'}})
     }
    }
   }
   if(content.length||!blocks.length)flush()
   const num=attr(find('numId')),depth=+attr(find('ilvl'))||0
   if(num&&num!=='0'){
    const abstract=val(nodes(numbering,'num').find(x=>attr(x,'numId')===num),'abstractNumId')
    const def=nodes(numbering,'abstractNum').find(x=>attr(x,'abstractNumId')===abstract)
    const bullet=val(nodes(def,'lvl')[depth],'numFmt')==='bullet'||/bullet/i.test(name)
    if(blocks[0].type!=='paragraph')blocks.unshift({type:'paragraph'})
    return [{type:bullet?'bulletList':'orderedList',content:[{type:'listItem',content:blocks}],depth,num}]
   }
   return blocks
  }
  function read(el){
   const out=[]
   for(const x of el.children){
    if(x.localName==='p'){
     for(const block of paragraph(x)){
      if(block.num){
       const last=out.at(-1)
       if(last?.type===block.type&&last.num===block.num&&last.depth===block.depth){last.content.push(...block.content);continue}
       if(last?.num&&last.depth<block.depth){
        const sub=last.content.at(-1).content
        if(sub.at(-1)?.type===block.type)sub.at(-1).content.push(...block.content)
        else sub.push(block)
        continue
       }
      }
      out.push(block)
     }
    }else if(x.localName==='tbl'){
     const rows=Array.from(x.children).filter(t=>t.localName==='tr').map(row=>({type:'tableRow',content:Array.from(row.children).filter(t=>t.localName==='tc').map(cell=>{
      const content=read(cell)
      return {type:'tableCell',attrs:{colspan:+val(first(cell,'tcPr'),'gridSpan')||1},content:content.length?content:[{type:'paragraph'}]}
     })})).filter(row=>row.content.length)
     if(rows.length)out.push({type:'table',content:rows})
    }else if(['sdt','sdtContent','customXml','ins'].includes(x.localName))out.push(...read(x))
   }
   return out
  }
  const doc={type:'doc',content:read(body)}
  if(!body.textContent.trim()&&!photos.length)throw Error('没有可导入的正文。')
  checkDocument(doc)
  if(missing.size)await Desk.notify('部分插图格式无法识别，已保留可读取的文字和图片。')
  return {doc,photos}
 }
 const plain=ed=>ed.getText({blockSeparator:'\n',textSerializers:{reference:({node})=>Catalog.get(node.attrs.id)?.name||'已删除'}})
 const count=ed=>Array.from(plain(ed).replace(/\s/g,'')).length
 const buttons=items=>items.map(([k,t])=>`<button type="button" data-fmt="${k}" class="officeIcon" title="${t}" aria-label="${t}" data-tip="${t}">${ToolIcons.svg(k)}</button>`).join('')
 const tools=`<div class="pen"><tool-strip><div class="stripViewport" tabindex="0" role="group" aria-label="章节排版工具"><div class="stripContent">
 <select aria-label="段落样式" data-style><option value="0">正文</option><option value="1">标题 1</option><option value="2">标题 2</option><option value="3">标题 3</option></select>
 <select aria-label="本章正文字体" name="storyFont" data-story-font-choice title="本章正文的字体；不改变文字内容或其他章节"><option value="">默认字体</option><option value="zhaohua">朝华打字机</option></select><small class="storyFontLoad" role="status" aria-live="polite"></small>
 <select aria-label="字号" data-size><option value="">字号</option>${[9,10,11,12,14,16,18,20,22,24,28,32,36,48].map(x=>'<option>'+x+'</option>').join('')}</select>
 ${buttons([['ref','插入正文档案引用（[[）'],['bold','粗体'],['italic','斜体'],['underline','下划线'],['black','黑'],['red','红'],['clear','清除格式'],['left','左对齐'],['center','居中'],['right','右对齐'],['justify','两端对齐'],['indent','首行缩进'],['bulletList','无序列表'],['orderedList','有序列表'],['sink','下一级'],['lift','上一级'],['blockquote','引用'],['line','分割线'],['table','表格'],['picture','插图'],['link','链接'],['unlink','取消链接'],['undo','撤销'],['redo','重做']])}
 <div data-grid hidden>${buttons([['addRowAfter','加行'],['deleteRow','删行'],['addColumnAfter','加列'],['deleteColumn','删列'],['deleteTable','删除表格']] )}</div></div></div></tool-strip></div>`
 function paragraph(ed,key,value){
  const {tr,selection}=ed.state,{from,to}=selection
  tr.doc.nodesBetween(from,to,(n,pos)=>{
   if(['paragraph','heading'].includes(n.type.name))tr.setNodeMarkup(pos,undefined,{...n.attrs,[key]:value})
  })
  ed.view.dispatch(tr);ed.commands.focus()
 }
 function clear(ed){
  const {tr,selection}=ed.state,{from,to}=selection
  if(selection.empty)tr.setStoredMarks([])
  else tr.removeMark(from,to)
  tr.doc.nodesBetween(from,to,(n,pos)=>{
   if(['paragraph','heading'].includes(n.type.name)&&from<=pos+1&&to>=pos+n.nodeSize-1)
    tr.setNodeMarkup(pos,ed.schema.nodes.paragraph,{})
  })
  ed.view.dispatch(tr);ed.commands.focus()
 }
 function dialog(title,body){
  const box=document.createElement('dialog')
  box.className='decision writingDialog'
  box.innerHTML=`<small>CHENTAN　/　STORY</small><button type="button" class="dismiss" aria-label="关闭">×</button><h3>${title}</h3>${body}`
  document.body.append(box);box.onclose=()=>box.remove()
  box.querySelector('.dismiss').onclick=()=>box.close()
  box.showModal();return box
 }
 function picture(ed,c,pos){
  const node=pos!=null?ed.state.doc.nodeAt(pos):null
  const old=c.photos.find(p=>p.id===node?.attrs.id)
  const box=dialog('章节插图',`<img class="proofImage" hidden><div class="bar"><button data-local>本地上传</button><button data-library>素材档案</button><input hidden type=file accept="image/png,image/gif,image/jpeg,image/webp"></div>
   <label>显示宽度 <output></output><input type=range min="5" max="100" value="${node?.attrs.width||75}"></label><select aria-label="插图对齐">${Characters.options([['left','左对齐'],['center','居中'],['right','右对齐']],node?.attrs.align||'center')}</select>
   <div class="bar">${old?'<button data-delete>删除插图</button>':''}<button class="solid" data-ok>确定</button></div>`)
  const q=s=>box.querySelector(s),slider=q('[type=range]'),img=q('img')
  let photo=old,url
  const update=()=>{img.style.width=q('output').value=slider.value+'%';img.style.marginInline={left:'0 auto',center:'auto',right:'auto 0'}[q('select').value]}
  slider.oninput=q('select').onchange=update;update()
  box.addEventListener('close',()=>{if(url)URL.revokeObjectURL(url)})
  const show=p=>{photo=p;if(url)URL.revokeObjectURL(url);img.src=url=URL.createObjectURL(p.blob);img.hidden=false;q('[data-ok]').disabled=false}
  if(old)show(old);else q('[data-ok]').disabled=true
  q('[data-local]').onclick=()=>q('[type=file]').click()
  q('[type=file]').onchange=async e=>{
   const blob=e.target.files[0];if(!blob)return
   try{await checkImage(blob);show({blob,caption:blob.name,id:crypto.randomUUID()})}catch(err){failure(err)}
  }
  q('[data-library]').onclick=()=>MediaPool.pick(a=>show({id:crypto.randomUUID(),blob:a.cover,caption:a.name}))
  if(old)q('[data-delete]').onclick=()=>{box.close();ed.chain().focus().deleteRange({from:pos,to:pos+node.nodeSize}).run()}
  q('[data-ok]').onclick=()=>{
   if(photo!==old)c.photos.push(photo)
   const attrs={id:photo.id,width:+slider.value,align:q('select').value}
   box.close()
   if(old)ed.chain().focus().setNodeSelection(pos).updateAttributes('illustration',attrs).run()
   else ed.chain().focus().insertContent({type:'illustration',attrs}).run()
  }
 }
 // The same [[ query grammar and inline reference node as the encyclopedia.
 function referencePicker(root,c){
  const menu=document.createElement('div')
  menu.id='suggest';menu.className='storySuggestions';menu.hidden=true;menu.setAttribute('role','listbox');menu.setAttribute('aria-label','选择正文引用档案')
  root.append(menu)
  let editor,range,choices=[],cursor=0
  function close(){menu.hidden=true}
  function highlight(){
   ;[...menu.querySelectorAll('[data-pick]')].forEach((b,i)=>{b.classList.toggle('selected',i===cursor);b.setAttribute('aria-selected',String(i===cursor))})
   menu.querySelector('[data-pick="'+cursor+'"]')?.scrollIntoView({block:'nearest'})
  }
  function insert(i){
   if(!choices[i])return
   const id=choices[i].id,at=range
   close()
   editor.chain().focus().insertContentAt(at,[{type:'reference',attrs:{id}},{type:'text',text:' '}]).run()
   close()
  }
  function keys(e){
   if(menu.hidden||e.isComposing)return false
   if(e.key==='Escape'){close();return true}
   if(e.key==='Enter'&&choices.length){insert(cursor);return true}
   if(['ArrowDown','ArrowUp'].includes(e.key)&&choices.length){cursor=(cursor+(e.key==='ArrowDown'?1:-1)+choices.length)%choices.length;highlight();return true}
   return false
  }
  function change(ed){
   editor=ed
   const {$from,empty}=ed.state.selection
   const m=empty&&$from.parent.textBetween(0,$from.parentOffset,'\n','\ufffc').match(/\[\[([^\[\]\n\ufffc]*)$/)
   menu.hidden=!m
   if(!m)return
   range={from:$from.pos-m[0].length,to:$from.pos};cursor=0
   choices=Catalog.targets(c).filter(t=>[Chapters.targetLabel(t),t.alias,t.tags].join(' ').toLowerCase().includes(m[1].trim().toLowerCase()))
   menu.innerHTML=choices.map((x,i)=>'<button type="button" role="option" data-pick="'+i+'">'+esc(Chapters.targetLabel(x))+'</button>').join('')||'<p>无匹配档案</p>'
   const pos=ed.view.coordsAtPos($from.pos)
   menu.style.left=Math.max(4,Math.min(pos.left,innerWidth-menu.offsetWidth-12))+'px'
   menu.style.top=(innerHeight-pos.bottom<240?Math.max(10,pos.top-menu.offsetHeight-6):pos.bottom+6)+'px'
   menu.scrollTop=0;highlight()
  }
  menu.onmousedown=e=>e.preventDefault()
  menu.onclick=e=>{const b=e.target.closest('[data-pick]');if(b)insert(+b.dataset.pick)}
  root.addEventListener('focusout',e=>{if(!root.contains(e.relatedTarget))close()})
  return {change,keys}
 }
 function setup(root,ed,c,editable,follow){
  const q=s=>root.querySelector(s)
  const story=q('.storyText'),fontSelect=q('[data-story-font-choice]'),fontStatus=q('.storyFontLoad')
  let loadSeq=0
  function setStoryFont(value){
   const selected=value==='zhaohua'?'zhaohua':'',seq=++loadSeq
   if(selected)story.dataset.storyFont=selected
   else delete story.dataset.storyFont
   if(fontStatus)fontStatus.textContent=''
   if(selected&&document.fonts){
    if(fontStatus&&!Array.from(document.fonts).some(f=>f.family.replaceAll('"','')==='Chentan Zhaohua'&&f.status==='loaded'))fontStatus.textContent='正在加载字体…'
    document.fonts.load('18px "Chentan Zhaohua"','朝华打字机').then(faces=>{
     if(fontStatus&&seq===loadSeq)fontStatus.textContent=faces.some(f=>f.status==='loaded')?'':'字体不可用，暂用默认'
    }).catch(()=>{if(fontStatus&&seq===loadSeq)fontStatus.textContent='字体不可用，暂用默认'})
   }
  }
  if(fontSelect){fontSelect.value=c.storyFont==='zhaohua'?'zhaohua':'';fontSelect.onchange=()=>{setStoryFont(fontSelect.value);Desk.touch()}}
  setStoryFont(c.storyFont)
  let priorSelection=null
  ed.view.dom.addEventListener('pointerdown',e=>{
   if(!e.target.closest('[data-ref]'))return
   priorSelection={from:ed.state.selection.from,to:ed.state.selection.to}
   // Avoid the atom click replacing the text cursor before reading its archive.
   if(editable)e.preventDefault()
  },true)
  function openRef(e){
   const ref=e.target.closest('[data-ref]')
   if(!ref)return false
   e.preventDefault();e.stopPropagation()
   if(Catalog.get(ref.dataset.ref))follow?.(ref.dataset.ref,priorSelection)
   else Desk.notify('该档案已删除或不可访问。')
   priorSelection=null;return true
  }
  ed.view.dom.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('[data-ref]'))openRef(e)})
  ed.view.dom.addEventListener('click',e=>{
   if(openRef(e))return
   if(e.target.closest('a')){
    const a=e.target.closest('a')
    if(editable&&!e.ctrlKey&&!e.metaKey){e.preventDefault();return}
    e.preventDefault();if(/^https?:\/\//i.test(a.href))window.open(a.href,'_blank','noopener')
   }
   if(e.target.matches('img[data-image]')){
    if(editable)picture(ed,c,ed.view.posAtDOM(e.target.parentNode,Array.from(e.target.parentNode.childNodes).indexOf(e.target)))
    else Characters.preview(c.photos,c.photos.findIndex(p=>p.id===e.target.dataset.image))
   }
  })
  const refresh=()=>{
   q('.wordCount').textContent=count(ed)+' 字'
   if(!editable)return
   q('[data-style]').value=ed.getAttributes('heading').level||0
   q('[data-size]').value=ed.getAttributes('ink').size||''
   const a=ed.getAttributes(ed.isActive('heading')?'heading':'paragraph')
   q('[data-grid]').hidden=!ed.isActive('table')
   for(const b of root.querySelectorAll('[data-fmt]')){
    const k=b.dataset.fmt
    b.setAttribute('aria-pressed',!!(ed.isActive(k)||k===a.align||k==='indent'&&a.indent||k==='red'&&ed.getAttributes('ink').color==='red'))
   }
  }
  ed.on('transaction',refresh);refresh()
  if(!editable)return
  q('[data-style]').onchange=e=>{const level=+e.target.value;const chain=ed.chain().focus();level?chain.setHeading({level}).run():chain.setParagraph().run()}
  q('[data-size]').onchange=e=>ed.chain().focus().setMark('ink',{size:+e.target.value||null}).run()
  q('.pen').onmousedown=e=>{if(e.target.closest('button'))e.preventDefault()}
  q('.pen').onclick=async e=>{
   const k=e.target.closest('button')?.dataset.fmt
   if(!k)return
   const cmd=ed.chain().focus()
   if(['left','center','right','justify'].includes(k))return paragraph(ed,'align',k)
   if(k==='indent')return paragraph(ed,k,!ed.getAttributes(ed.isActive('heading')?'heading':'paragraph').indent)
   if(k==='red'||k==='black')return cmd.setMark('ink',{color:k==='red'?k:null}).run()
   if(k==='clear')return clear(ed)
   if(k==='ref')return cmd.insertContent('[[').run()
   if(k==='picture')return picture(ed,c)
   if(k==='link'){
    const href=await Desk.confirmBox('输入网页地址。编辑时按 Ctrl 点击打开，阅读时直接点击。',ed.getAttributes('link').href||'https://','网页链接')
    if(href===null)return
    if(!/^https?:\/\/[^\s]+$/i.test(href))return Desk.notify('请填写完整的 http 或 https 地址。')
    if(ed.state.selection.empty&&!ed.isActive('link'))return cmd.insertContent({type:'text',text:href,marks:[{type:'link',attrs:{href}}]}).run()
    return cmd.extendMarkRange('link').setLink({href}).run()
   }
   if(k==='unlink')return cmd.extendMarkRange('link').unsetLink().run()
   if(k==='table'){
    const box=dialog('插入表格','<form><label>行数<input type=number min=1 max=100 required value=3></label><label>列数<input type=number min=1 max=20 required value=3></label><button class=solid>插入</button></form>')
    box.querySelector('form').onsubmit=e=>{e.preventDefault();box.close();cmd.insertTable({rows:+e.target[0].value,cols:+e.target[1].value,withHeaderRow:false}).run()}
    return
   }
   if(k==='sink'||k==='lift')return cmd[k==='sink'?'sinkListItem':'liftListItem']('listItem').run()
   const action={bold:'toggleBold',italic:'toggleItalic',underline:'toggleUnderline',line:'setHorizontalRule',bulletList:'toggleBulletList',orderedList:'toggleOrderedList',blockquote:'toggleBlockquote'}[k]||k
   cmd[action]().run()
  }
 }
 function saved(c,ed){
  const doc=ed.getJSON(),used=new Set()
  Catalog.visit(doc,n=>{if(n.type==='illustration')used.add(n.attrs.id)})
  return {...c,doc,body:plain(ed),photos:c.photos.filter(p=>used.has(p.id)||p.gallery)}
 }
 return {tools,setup,word,saved,dialog,referencePicker}
})()
