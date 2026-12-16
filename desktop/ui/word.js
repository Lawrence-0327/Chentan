// Small, self-contained OOXML writer. Text stays editable; images use internal relationships.
const WordFile=(()=>{
 const ns='http://schemas.openxmlformats.org/'
 const xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
 const clean=s=>esc(String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g,'')).replaceAll('>','&gt;')
 const relationships=links=>xml+`<Relationships xmlns="${ns}package/2006/relationships">${links}</Relationships>`
 const rel=(id,type,path)=>`<Relationship Id="r${id}" Type="${ns}officeDocument/2006/relationships/${type}" Target="${path}"/>`
 const text=(s,sz=22,bold=false,page=false,level=null)=>`<w:p><w:pPr>${level!==null?'<w:pStyle w:val="Heading'+(level+1)+'"/>':''}${page?'<w:pageBreakBefore/>':''}${bold?'<w:keepNext/>':''}<w:spacing w:after="140" w:line="350" w:lineRule="auto"/>${level!==null?'<w:outlineLvl w:val="'+level+'"/>':''}</w:pPr><w:r><w:rPr><w:rFonts w:ascii="Georgia" w:eastAsia="宋体"/>${bold?'<w:b/>':''}<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/></w:rPr><w:t xml:space="preserve">${clean(s).replace(/\r?\n/g,'</w:t><w:br/><w:t xml:space="preserve">')}</w:t></w:r></w:p>`
 async function create(docs,credit,size){
  const {strToU8,zipSync}=ZipTools,files={},pics=new Map()
  const [w,h]=({A4:[11906,16838],A5:[8391,11906],B5:[9978,14173]})[size]
  let body='',links='',figure=0
  const put=(k,v)=>{files[k]=strToU8(v)}
  async function picture(blob){
   if(!pics.has(blob)){
    const id=pics.size+1,bm=await createImageBitmap(blob)
    const scale=Math.min((w-2300)*635/bm.width,(h-4000)*635/bm.height)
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
   return `<w:p><w:r><w:drawing><wp:inline><wp:extent ${dim}/><wp:docPr id="${++figure}" name="Plate ${figure}"/><a:graphic><a:graphicData uri="${ns}drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${figure}" name="Photo"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="r${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext ${dim}/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`
  }
  if(docs.length>1)body=text('沉檀录　/　档案目录',36,true)+docs.map((d,i)=>text(pad(i+1)+'　'+d.kind+'　'+d.title)).join('')
  for(const [i,d] of docs.entries()){
   body+=text('CHENTAN　 /　'+d.kind+'　'+pad(i+1),18,true,docs.length>1)+text(d.title,48,true,false,0)
   for(const b of d.blocks){
    if(b.blob)body+=await picture(b.blob)+text(b.text,18)
    else body+=text((b.label?b.label+'　':'')+b.text,b.type==='h'?34:b.type==='sub'?27:22,['h','sub'].includes(b.type),false,b.type==='h'?1:b.type==='sub'?2:null)
   }
   if(credit)body+=text(credit,18)
  }
  put('[Content_Types].xml',xml+`<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`)
  put('_rels/.rels',relationships(rel(1,'officeDocument','word/document.xml')))
  put('word/_rels/document.xml.rels',relationships(links+rel('Styles','styles','styles.xml')))
  put('word/styles.xml',xml+`<w:styles xmlns:w="${ns}wordprocessingml/2006/main">${[1,2,3].map(i=>`<w:style w:type="paragraph" w:styleId="Heading${i}"><w:name w:val="heading ${i}"/><w:qFormat/><w:pPr><w:keepNext/><w:outlineLvl w:val="${i-1}"/></w:pPr></w:style>`).join('')}</w:styles>`)
  put('word/document.xml',xml+`<w:document xmlns:w="${ns}wordprocessingml/2006/main" xmlns:r="${ns}officeDocument/2006/relationships" xmlns:wp="${ns}drawingml/2006/wordprocessingDrawing" xmlns:a="${ns}drawingml/2006/main" xmlns:pic="${ns}drawingml/2006/picture"><w:body>${body}<w:sectPr><w:pgSz w:w="${w}" w:h="${h}"/><w:pgMar w:top="1050" w:bottom="1050" w:left="1050" w:right="1050" w:header="400" w:footer="400" w:gutter="0"/></w:sectPr></w:body></w:document>`)
  return new Blob([zipSync(files,{level:1})],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'})
 }
 return {create}
})()
