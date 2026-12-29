// Small, self-contained OOXML writer. Text stays editable; images use internal relationships.
const WordFile=(()=>{
 const ns='http://schemas.openxmlformats.org/'
 const xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
 const clean=s=>esc(String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g,'')).replaceAll('>','&gt;')
 const relationships=links=>xml+`<Relationships xmlns="${ns}package/2006/relationships">${links}</Relationships>`
 const rel=(id,type,path)=>`<Relationship Id="r${id}" Type="${ns}officeDocument/2006/relationships/${type}" Target="${path}"/>`
 const fontsXml=font=>font?'<w:rFonts w:ascii="'+font+'" w:hAnsi="'+font+'" w:eastAsia="'+font+'" w:cs="'+font+'"/>':'<w:rFonts w:ascii="Georgia" w:eastAsia="宋体"/>'
 const rPr=(sz,bold,font,color)=>'<w:rPr>'+fontsXml(font)+(bold?'<w:b/>':font?'<w:b w:val="0"/><w:bCs w:val="0"/>':'')+(color?'<w:color w:val="'+color+'"/>':'')+'<w:sz w:val="'+sz+'"/><w:szCs w:val="'+sz+'"/></w:rPr>'
 const border=(side='bottom',between=false)=>'<w:pBdr><w:'+side+' w:val="single" w:sz="4" w:space="5" w:color="A7A7A7"/>'+(between?'<w:between w:val="single" w:sz="4" w:space="5" w:color="A7A7A7"/>':'')+'</w:pBdr>'
 const text=(s,sz=22,bold=false,page=false,level=null,font=null,opt={})=>'<w:p><w:pPr>'+
  (opt.style?'<w:pStyle w:val="'+opt.style+'"/>':level!==null?'<w:pStyle w:val="Heading'+(level+1)+'"/>':'')+
  (opt.keep||level!==null?'<w:keepNext/>':'')+(page?'<w:pageBreakBefore/>':'')+
  '<w:widowControl/>'+(opt.rule?border('bottom',opt.rule==='rows'):'')+
  '<w:spacing w:before="'+(opt.before??0)+'" w:after="'+(opt.after??130)+'" w:line="'+(opt.line??340)+'" w:lineRule="auto"/>'+
  (opt.indent?'<w:ind w:firstLine="440" w:firstLineChars="200"/>':'')+(opt.align?'<w:jc w:val="'+opt.align+'"/>':'')+
  (level!==null?'<w:outlineLvl w:val="'+level+'"/>':'')+'</w:pPr><w:r>'+rPr(sz,bold,font,opt.color)+
  '<w:t xml:space="preserve">'+clean(s).replace(/\r?\n/g,'</w:t><w:br/><w:t xml:space="preserve">')+'</w:t></w:r></w:p>'
 // The authorized, full WOFFs preserve the original Windows family names.
 const titleFont={name:'朝华标题B',alt:'ZhaohuaMinB Black',file:'ZhaohuaTitleB.woff',id:'Title'}
 const bodyFont={name:'朝华打字机',alt:'ZhaohuaTypeWriter Light',file:'ZhaohuaTypeWriter.woff',id:'Body'}
 // WOFF1 stores ordinary SFNT table bytes, each optionally zlib-compressed.
 // Reconstruct the original TrueType tables, including padded checksummed
 // directory and head.checkSumAdjustment. No character coverage is removed.
 async function sfntFromWoff(buffer){
  const view=new DataView(buffer),number=view.getUint16(12),total=view.getUint32(16)
  if(view.getUint32(0)!==0x774f4646||view.getUint32(4)!==0x00010000||view.getUint32(8)!==buffer.byteLength||!number||44+number*20>buffer.byteLength||total>80*1024*1024)throw Error('字体文件格式不正确。')
  const bytes=new Uint8Array(total),out=new DataView(bytes.buffer),power=2**Math.floor(Math.log2(number))
  out.setUint32(0,view.getUint32(4));out.setUint16(4,number);out.setUint16(6,power*16);out.setUint16(8,Math.log2(power));out.setUint16(10,number*16-power*16)
  let offset=12+16*number,head=-1
  const checksum=(start,length)=>{let sum=0;for(let i=start;i<start+Math.ceil(length/4)*4;i+=4)sum=(sum+out.getUint32(i))>>>0;return sum}
  for(let i=0;i<number;i++){
   const row=44+i*20,tag=view.getUint32(row),from=view.getUint32(row+4),compressed=view.getUint32(row+8),original=view.getUint32(row+12),sum=view.getUint32(row+16),directory=12+i*16
   if(compressed>original||from+compressed>buffer.byteLength||offset+Math.ceil(original/4)*4>total)throw Error('字体数据损坏。')
   let data=new Uint8Array(buffer,from,compressed)
   if(compressed!==original){
    if(typeof DecompressionStream!=='function')throw Error('当前浏览器不支持导出嵌入字体，请使用新版浏览器。')
    data=new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer())
   }
   if(data.byteLength!==original)throw Error('字体解压失败。')
   bytes.set(data,offset)
   if(tag===0x68656164){head=offset;out.setUint32(head+8,0)}
   if(checksum(offset,original)!==sum)throw Error('字体校验失败。')
   out.setUint32(directory,tag);out.setUint32(directory+4,sum);out.setUint32(directory+8,offset);out.setUint32(directory+12,original)
   offset+=Math.ceil(original/4)*4
  }
  if(head<0||offset!==total)throw Error('字体数据不完整。')
  out.setUint32(head+8,(0xb1b0afba-checksum(0,total))>>>0)
  return bytes
 }
 async function embeddedFont(font){
  const response=await fetch('fonts/'+font.file)
  if(!response.ok)throw Error('导出字体下载失败，请重试。')
  const bytes=await sfntFromWoff(await response.arrayBuffer())
  // ECMA-376 obfuscated font data: reverse GUID octets; XOR two 16-byte blocks.
  const guid=crypto.randomUUID().toUpperCase(),key=guid.replace(/-/g,'').match(/../g).map(x=>parseInt(x,16)).reverse()
  for(let i=0;i<32;i++)bytes[i]^=key[i%16]
  return {bytes,key:'{'+guid+'}'}
 }
 async function create(docs,credit,size,mode='song',cover=true,coverMeta={title:'沉檀录',scope:'',length:'short'}){
  const {strToU8,zipSync}=ZipTools,files={},pics=new Map()
  const [w,h]=({A4:[11906,16838],A5:[8391,11906],B5:[9978,14173]})[size]
  const margin=size==='A5'?980:1200,usable=w-margin*2,collection=docs.length>1,hasCover=collection&&cover!==false
  let body='',links='',figure=0
  const put=(k,v)=>{files[k]=strToU8(v)}
  async function picture(blob){
   if(!pics.has(blob)){
    const id=pics.size+1,bm=await createImageBitmap(blob)
    const scale=Math.min(usable*635/bm.width,(h-margin*2-1450)*635/bm.height)
    const dim=`cx="${Math.round(bm.width*scale)}" cy="${Math.round(bm.height*scale)}"`
    let ext=blob.type==='image/jpeg'?'jpeg':'png',data=blob
    if(!['image/jpeg','image/png'].includes(blob.type)){
     const c=document.createElement('canvas');c.width=bm.width;c.height=bm.height
     c.getContext('2d').drawImage(bm,0,0);data=await new Promise(ok=>c.toBlob(ok))
    }
    bm.close()
    const file=`media/p${id}.${ext}`
    files['word/'+file]=new Uint8Array(await data.arrayBuffer())
    links+=rel(id,'image',file);pics.set(blob,{id,dim})
   }
   const {id,dim}=pics.get(blob)
   return `<w:p><w:pPr><w:keepNext/><w:spacing w:before="150" w:after="50"/><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline><wp:extent ${dim}/><wp:docPr id="${++figure}" name="Plate ${figure}"/><a:graphic><a:graphicData uri="${ns}drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${figure}" name="Photo"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="r${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext ${dim}/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`
  }
  // Large archival titles use the licensed title face in all export modes.
  // Unified body modes cover metadata, contents entries, and captions;
  // original retains the chapter-only font selection used in prior exports.
  if(!['song','zhaohua','original'].includes(mode))mode='song'
  const commonFont=mode==='zhaohua'?bodyFont.name:mode==='song'?'宋体':null
  const blockFont=(d,b)=>mode!=='original'?commonFont:d.recordKind==='chapter'&&d.storyFont==='zhaohua'&&b.storyBody&&!b.blob?bodyFont.name:null
  // Field pairs stay together as a compact, editable label/value table.
  function metadata(rows,d){
   const labelWidth=Math.round(usable*.28),valueWidth=usable-labelWidth
   const cell=(width,content)=>'<w:tc><w:tcPr><w:tcW w:w="'+width+'" w:type="dxa"/><w:vAlign w:val="top"/></w:tcPr>'+content+'</w:tc>'
   return '<w:tbl><w:tblPr><w:tblW w:w="'+usable+'" w:type="dxa"/><w:tblBorders><w:top w:val="single" w:sz="4" w:color="B0B0B0"/><w:bottom w:val="single" w:sz="4" w:color="B0B0B0"/><w:insideH w:val="single" w:sz="2" w:color="D8D8D8"/></w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="65" w:type="dxa"/><w:left w:w="75" w:type="dxa"/><w:bottom w:w="65" w:type="dxa"/><w:right w:w="75" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid><w:gridCol w:w="'+labelWidth+'"/><w:gridCol w:w="'+valueWidth+'"/></w:tblGrid>'+
    rows.map(b=>'<w:tr>'+(String(b.text).length<180?'<w:trPr><w:cantSplit/></w:trPr>':'')+cell(labelWidth,text(b.label,19,false,false,null,blockFont(d,b),{after:0,line:280,color:'666666'}))+cell(valueWidth,text(b.text,22,false,false,null,blockFont(d,b),{after:0,line:300}))+'</w:tr>').join('')+'</w:tbl>'
  }
  if(hasCover){
   const titleSize=({short:112,medium:86,long:64,extra:48})[coverMeta.length]||112
   body+=text('CHENTAN　 /　沉檀录',20,false,false,null,null,{before:850,after:100,rule:true,color:'666666'})+
    text(coverMeta.title||'沉檀录',Math.round(titleSize*(size==='A5'?.80:size==='B5'?.90:1)),false,false,null,titleFont.name,{style:'Title',before:900,after:200,line:270})+
    text('档案选集',36,false,false,null,titleFont.name,{after:260})+
    text('共 '+docs.length+' 份档案',22,false,false,null,commonFont,{before:420,after:200,rule:true})+
    (coverMeta.scope?text('收录范围：'+coverMeta.scope,22,false,false,null,commonFont,{after:120}):'')+
    (credit?text(credit,22,false,false,null,commonFont,{after:120}):'')
  }
  if(collection)body+=text('档案目录',48,false,hasCover,null,titleFont.name,{after:360,rule:true})+
   docs.map((d,i)=>text(pad(i+1)+'　'+d.kind+'　'+d.title,22,false,false,null,commonFont,{before:90,after:180,line:320,rule:'rows'})).join('')
  for(const [i,d] of docs.entries()){
   body+=text('CHENTAN　 /　'+d.kind+'　'+pad(i+1),18,false,collection||i>0,null,null,{keep:true,after:110,rule:true,color:'666666'})+
    text(d.title,48,false,false,0,titleFont.name,{before:150,after:250,line:310})
   const blocks=d.blocks
   for(let j=0;j<blocks.length;j++){
    const b=blocks[j]
    if(d.recordKind!=='chapter'&&b.label&&!b.blob&&b.type==='p'){
     let k=j+1
     while(k<blocks.length&&blocks[k].label&&!blocks[k].blob&&blocks[k].type==='p')k++
     body+=metadata(blocks.slice(j,k),d);j=k-1
    }else if(b.blob)body+=await picture(b.blob)+text(b.text,18,false,false,null,commonFont,{align:'center',color:'666666',after:170,line:280})
    else if(b.label)body+=text(b.label+'　'+b.text,22,false,false,null,blockFont(d,b),{after:85,line:300})
    else if(['h','sub'].includes(b.type))body+=text(b.text,b.type==='h'?31:26,true,false,b.type==='h'?1:2,blockFont(d,b),{before:230,after:95,line:310})
    else if(b.type==='quote')body+=text(b.text,21,false,false,null,blockFont(d,b),{before:100,after:170,color:'555555'})
    else{
     // Keep story prose flowing, with actual paragraph indents (not spaces
     // baked into content). Line breaks from lists are left untouched.
     const story=d.recordKind==='chapter'&&b.storyBody&&b.type==='p'
     const lines=story&&!/(^|\n)\s*(?:•|\d+\.\s)/.test(b.text)?String(b.text).split(/\r?\n/):[b.text]
     body+=lines.map(line=>text(line,22,false,false,null,blockFont(d,b),{indent:story&&!/^\s*(?:•|\d+\.\s)/.test(line),after:story?115:130,line:story?360:340})).join('')
    }
   }
   if(credit)body+=text(credit,18,false,false,null,commonFont,{rule:true,before:200,after:100,color:'666666'})
  }
  const fonts=docs.length?[titleFont]:[]
  if(mode==='zhaohua'&&docs.length||mode==='original'&&docs.some(d=>d.recordKind==='chapter'&&d.storyFont==='zhaohua'&&d.blocks.some(b=>b.storyBody&&!b.blob)))fonts.push(bodyFont)
  let fontTypes='',fontRel=''
  if(fonts.length){
   let fontTable='',fontLinks=''
   for(const font of fonts){
    const data=await embeddedFont(font),file='fonts/'+font.id+'.odttf'
    files['word/'+file]=data.bytes
    fontLinks+=rel('Font'+font.id,'font',file)
    fontTable+=`<w:font w:name="${font.name}"><w:altName w:val="${font.alt}"/><w:embedRegular r:id="rFont${font.id}" w:fontKey="${data.key}" w:subsetted="0"/></w:font>`
   }
   put('word/fontTable.xml',xml+`<w:fonts xmlns:w="${ns}wordprocessingml/2006/main" xmlns:r="${ns}officeDocument/2006/relationships">${fontTable}</w:fonts>`)
   put('word/_rels/fontTable.xml.rels',relationships(fontLinks))
   put('word/settings.xml',xml+`<w:settings xmlns:w="${ns}wordprocessingml/2006/main"><w:embedTrueTypeFonts/><w:updateFields w:val="true"/></w:settings>`)
   fontRel=rel('FontTable','fontTable','fontTable.xml')+rel('Settings','settings','settings.xml')
   fontTypes='<Default Extension="odttf" ContentType="application/vnd.openxmlformats-officedocument.obfuscatedFont"/><Override PartName="/word/fontTable.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.fontTable+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>'
  }
  const mainNs=ns+'wordprocessingml/2006/main'
  put('word/header1.xml',xml+`<w:hdr xmlns:w="${mainNs}">${text('CHENTAN　 /　沉檀录',18,false,false,null,null,{after:60,rule:true,color:'666666'})}</w:hdr>`)
  put('word/footer1.xml',xml+`<w:ftr xmlns:w="${mainNs}"><w:p><w:pPr>${border('top')}<w:spacing w:after="0" w:line="260" w:lineRule="auto"/><w:jc w:val="right"/></w:pPr><w:r>${rPr(18,false,null,'666666')}<w:t xml:space="preserve">CHENTAN　 /　</w:t></w:r><w:fldSimple w:instr=" PAGE "><w:r>${rPr(18,false,null,'666666')}</w:r></w:fldSimple></w:p></w:ftr>`)
  const runningRel=rel('RunningHeader','header','header1.xml')+rel('RunningFooter','footer','footer1.xml')
  const runningTypes='<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>'
  put('[Content_Types].xml',xml+`<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>${fontTypes}${runningTypes}</Types>`)
  put('_rels/.rels',relationships(rel(1,'officeDocument','word/document.xml')))
  put('word/_rels/document.xml.rels',relationships(links+rel('Styles','styles','styles.xml')+fontRel+runningRel))
  put('word/styles.xml',xml+`<w:styles xmlns:w="${ns}wordprocessingml/2006/main"><w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:qFormat/></w:style>${[1,2,3].map(i=>`<w:style w:type="paragraph" w:styleId="Heading${i}"><w:name w:val="heading ${i}"/><w:qFormat/><w:pPr><w:keepNext/><w:outlineLvl w:val="${i-1}"/></w:pPr></w:style>`).join('')}</w:styles>`)
  put('word/document.xml',xml+`<w:document xmlns:w="${ns}wordprocessingml/2006/main" xmlns:r="${ns}officeDocument/2006/relationships" xmlns:wp="${ns}drawingml/2006/wordprocessingDrawing" xmlns:a="${ns}drawingml/2006/main" xmlns:pic="${ns}drawingml/2006/picture"><w:body>${body}<w:sectPr><w:headerReference w:type="default" r:id="rRunningHeader"/><w:footerReference w:type="default" r:id="rRunningFooter"/><w:pgSz w:w="${w}" w:h="${h}"/><w:pgMar w:top="${margin+180}" w:bottom="${margin+150}" w:left="${margin}" w:right="${margin}" w:header="520" w:footer="520" w:gutter="0"/><w:cols w:space="420"/>${hasCover?'<w:titlePg/>':''}</w:sectPr></w:body></w:document>`)
  return new Blob([zipSync(files,{level:1})],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'})
 }
 return {create}
})()
