const Local=(()=>{
 let timer,job=Promise.resolve(),draft,form,delay,fields
 function snapshot(prior=false){
  job=job.catch(()=>{}).then(async()=>{
   if(Archive.all().length)await Backup.download(null,true,prior?'prior':'auto')
  })
  return job
 }
 function schedule(){
  clearTimeout(timer)
  timer=setTimeout(()=>snapshot().catch(()=>Desk.notify('自动备份失败，请检查磁盘空间并手动导出。')),2500)
 }
 function flush(){
  clearTimeout(delay)
  if(!draft)return
  const saved=localDesk.draft(draft,[new Date().toLocaleString('zh-CN'),...Array.from(fields,([k,v])=>k+'\n'+v)].join('\n\n'))
  if(form.isConnected)form.querySelector('.draftState').textContent=saved?'文字草稿已自动保存 · 请另存正式档案':'草稿写入失败，请手动保存'
 }
 document.addEventListener('input',e=>{
  const el=e.target,f=el.closest('form')
  if(!f||!f.closest('#panel')||!(el.matches('textarea,input[type=text],input:not([type])')||el.isContentEditable))return
  if(f!==form){
   flush();form=f;draft=crypto.randomUUID();fields=new Map()
   f.insertAdjacentHTML('beforeend','<small class="draftState" style="display:block;margin:15px 0"></small>')
  }
  const label=el.getAttribute('aria-label')||el.closest('label')?.firstChild?.textContent?.trim()||el.name||el.placeholder||'正文'
  fields.set(label.slice(0,80),el.isContentEditable?el.innerText:el.value)
  clearTimeout(delay);delay=setTimeout(flush,900)
 })
 addEventListener('beforeunload',event=>{flush();if(document.querySelector('#panel[open] form .draftState'))event.preventDefault()})
 const menu='<p>资料保存在本机独立资料库。每天首次备份保留一份，编辑保存后更新最新 ZIP。文字草稿仅记录输入文本，不含图片。请定期将备份另存到其他磁盘。</p><button type="button" onclick="localDesk.open(\'Backups\')">备份文件夹 ↗</button>　<button type="button" onclick="localDesk.open(\'Drafts\')">文字草稿 ↗</button><hr>'
 return {menu,snapshot,schedule}
})()
