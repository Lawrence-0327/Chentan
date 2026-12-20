// Version 1 keeps records and revision metadata in one atomic transaction.
const Store = (() => {
  let db, revision
  const migrations=[database=>{
    const records=database.createObjectStore('records',{keyPath:'id'})
    for(const key of ['worldId','kind','updatedAt']) records.createIndex(key,key)
    database.createObjectStore('meta')
  }]
  async function init(){
    db=await new Promise((resolve,reject)=>{
      const req=indexedDB.open('chentan-archive',Model.schema)
      req.onupgradeneeded=e=>migrations.slice(e.oldVersion).forEach(m=>m(req.result,req.transaction))
      req.onerror=()=>reject(req.error)
      req.onblocked=()=>Desk.notify('请关闭旧版沉檀录标签页以继续升级。')
      req.onsuccess=()=>resolve(req.result)
    })
    db.onversionchange=()=>db.close()
    const tx=db.transaction(['records','meta'],'readwrite')
    const meta=tx.objectStore('meta'), records=tx.objectStore('records')
    let result, error
    const rev=meta.get('revision')
    rev.onsuccess=()=>{
      try {
        revision=rev.result
        if(revision===undefined){
          Model.legacy(localStorage.getItem('chentan')).forEach(r=>records.add(r))
          meta.put(revision=1,'revision')
        }
        const all=records.getAll()
        all.onsuccess=()=>{result=all.result;{const check=meta.getKey("before140");check.onsuccess=()=>{if(check.result===undefined)meta.put(result,"before140")}}}
      }catch(e){error=e;tx.abort()}
    }
    return new Promise((resolve,reject)=>{
      tx.oncomplete=()=>resolve(result.sort((a,b)=>a.createdAt.localeCompare(b.createdAt)|| (a.code||'').localeCompare(b.code||'')))
      tx.onabort=()=>reject(error||tx.error)
    })
  }
  function commit(changes,replace=false,remove=[]){
    const expected=revision
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(['records','meta'],'readwrite')
      const meta=tx.objectStore('meta'), records=tx.objectStore('records'),rev=meta.get('revision')
      rev.onsuccess=()=>{
        if(rev.result!==expected) return tx.abort()
        if(replace) records.clear()
        for(const id of remove)records.delete(id)
        for(const r of changes) records.put(r)
        meta.put(expected+1,'revision')
      }
      tx.oncomplete=()=>{revision=expected+1;Local.schedule();resolve()}
      tx.onabort=()=>reject(tx.error||Error('档案已在其他页面更改，请先复制未保存内容，再刷新。'))
    })
  }
  return {init,commit}
})()
