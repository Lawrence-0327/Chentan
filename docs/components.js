const arrow='<svg viewBox="0 0 24 24" stroke-width="1.4"><path d="M3 12H21M14 5L21 12L14 19"/></svg>',diag=arrow.replace('<svg','<svg style="transform:rotate(-45deg)"')
prev.innerHTML=arrow.replace('<svg','<svg style="transform:rotate(180deg)"');next.innerHTML=arrow
function show(html){panel.classList.remove("folio");release();panel.innerHTML='<div class=flex><small>CHENTAN　 /　 ARCHIVE</small><button style="font-size:25px" aria-label="关闭" onclick="panel.close()">×</button></div><section class=fade>'+html+'</section>';if(!panel.open)panel.showModal();panel.scrollTop=0;Desk.frame()}
panel.onclick=e=>{if(e.target===panel&&e.clientX<panel.getBoundingClientRect().left)panel.close()}
panel.onclose=()=>{if(panel.open)return;Desk.clean();release();sky.classList.remove('zoom')}
let urls=[]
function release(){window.Wiki?.dispose();panel.classList.remove("wiki");urls.forEach(u=>URL.revokeObjectURL(u));urls=[]}
function displayImages(record){
  for(const key of Object.keys(Model.images)){
    const img=panel.querySelector('#'+key)
    const blob=key==="cover"?Studio.cover(record):record[key]
    if(blob&&img){
      img.src=URL.createObjectURL(blob)
      urls.push(img.src)
    }
  }
}
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const pad=n=>String(n).padStart(2,'0')
const toolsLink='<button class="item backup" onclick="backupPanel()">数据备份与恢复</button>'
function inputField(key,label,value){
  return '<label>'+label+(key==='body'?'<textarea name="body">'+esc(value)+'</textarea>':
    '<input name="'+key+'" '+(['name','code'].includes(key)?'required':'')+' value="'+esc(value)+'">')+'</label>'
}
function failure(e){Desk.notify('操作未完成。'+(e.message||'请检查浏览器存储权限和可用空间。'))}
