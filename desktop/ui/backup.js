const Backup=(()=>{
  const {zipSync,unzipSync,strToU8,strFromU8}=ZipTools
  async function pack(files){
    let worker
    try{
      worker=new Worker('pack.js?v=138')
      return await new Promise((resolve,reject)=>{
        worker.onmessage=e=>resolve(e.data)
        worker.onerror=e=>{e.preventDefault();reject(e)}
        worker.onmessageerror=reject
        worker.postMessage(files)
      })
    }catch{return zipSync(files,{level:1})}
    finally{worker?.terminate()}
  }
  function encode(blob){
    return new Promise((resolve,reject)=>{
      const reader=new FileReader()
      reader.onload=()=>resolve(reader.result)
      reader.onerror=()=>reject(reader.error)
      reader.readAsDataURL(blob)
    })
  }
  function* images(records){
    for(const r of records){
      for(const key of Object.keys(Model.images))if(key in r)yield [r,key]
      for(const m of [...(r.maps||[]),...(r.mapBin||[]).flatMap(g=>g.items)])if(m.mapImage)yield [m,"mapImage"]
      for(const p of r.photos||[])yield [p,'blob']
    }
  }
  async function digest(bytes){
    const hash=await crypto.subtle.digest('SHA-256',bytes)
    return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')
  }
  async function download(worldId,zip=false,auto=false){
    const records=structuredClone(Model.validate(Archive.all().filter(r=>!worldId||r.id===worldId||r.worldId===worldId)))
    const files={}
    for(const [obj,key] of images(records)){
      const blob=obj[key]
      if(!zip){obj[key]=await encode(blob);continue}
      const bytes=new Uint8Array(await blob.arrayBuffer())
      const hash=await digest(bytes)
      const path='images/'+hash+'.'+blob.type.slice(6)
      files[path]=bytes
      obj[key]={path,type:blob.type,hash}
    }
    const json=JSON.stringify({format:'chentan',schema:Model.schema,exportedAt:new Date().toISOString(),records})
    if(auto)return localDesk.backup(await pack({...files,'archive.json':strToU8(json)}),auto==='prior')
    const a=document.createElement('a')
    a.href=URL.createObjectURL(zip?new Blob([await pack({...files,'archive.json':strToU8(json)})],{type:'application/zip'}):new Blob([json],{type:'application/json'}))
    a.download='沉檀录-'+(worldId?'单世界':'全部')+'-'+Date.now()+(zip?'.zip':'.json')
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),60000)
  }
  async function read(file){
    const zip=/\.zip$/i.test(file.name)
    const files=zip?unzipSync(new Uint8Array(await file.arrayBuffer()),{filter:f=>f.name==='archive.json'||/^images\/[a-f0-9]{64}\.(png|jpeg|gif|webp)$/.test(f.name)}):null
    if(zip&&!files['archive.json'])throw Error('未找到 archive.json。')
    const doc=JSON.parse(zip?strFromU8(files['archive.json']):await file.text())
    if(doc.format!=='chentan'||doc.schema!==Model.schema||!Array.isArray(doc.records))throw Error('不支持此备份格式或版本。')
    for(const [r,key] of images(doc.records)){
      const value=r[key]
      if(zip){
        const bytes=files[value.path]
        if(!bytes||await digest(bytes)!==value.hash)throw Error('原图缺失或校验失败。')
        r[key]=new Blob([bytes],{type:value.type})
      }else{
        if(typeof value!=='string'||!/^data:image\/(jpeg|png|webp|gif);base64,/.test(value))throw Error('备份图片格式无效。')
        const [prefix,encoded]=value.split(',')
        r[key]=new Blob([Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))],{type:prefix.slice(5,-7)})
      }
      await checkImage(r[key])
    }
    Model.migrate(doc.records)
    return Model.validate(doc.records)
  }
  return {download,read}
})()
async function checkImage(blob){
  if(!/^image\/(jpeg|png|webp|gif)$/.test(blob.type)) throw Error('请选择 PNG、JPEG、GIF 或 WebP 图片。')
  const bitmap=await createImageBitmap(blob)
  bitmap.close()
}
