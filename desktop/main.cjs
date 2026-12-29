const {app, BrowserWindow, protocol, net, ipcMain, shell, session,dialog}=require('electron')
const fs=require('node:fs'), path=require('node:path'),{pathToFileURL}=require('node:url')
const base=path.join(app.getPath('appData'),'Chentan'), origin='chentan://archive/'
const dirs={Library:path.join(base,'Library'),Backups:path.join(base,'Backups'),Drafts:path.join(base,'Drafts')}
for(const dir of Object.values(dirs))fs.mkdirSync(dir,{recursive:true})
app.setPath('userData',dirs.Library)
app.setPath('sessionData',dirs.Library)
protocol.registerSchemesAsPrivileged([{scheme:'chentan',privileges:{standard:true,secure:true,supportFetchAPI:true}}])
let win
if(!app.requestSingleInstanceLock())app.quit()
else {
app.on('second-instance',()=>{if(win){win.restore();win.focus()}})
app.on('window-all-closed',()=>app.quit())
function atomic(file,data){
 const part=file+'.part'
 fs.writeFileSync(part,data,{flush:true})
 fs.renameSync(part,file)
}
ipcMain.handle('pdf',async(e,size)=>{
 trusted(e)
 if(!['A4','A5','B5'].includes(size))throw Error('无效页面尺寸')
 const choice=await dialog.showSaveDialog(win,{title:'保存档案 PDF',defaultPath:'沉檀录-档案.pdf',filters:[{name:'PDF',extensions:['pdf']}]})
 if(choice.canceled)return
 if(!/\.pdf$/i.test(choice.filePath))throw Error('请选择 PDF 文件')
 const data=await win.webContents.printToPDF({printBackground:true,preferCSSPageSize:true})
 await fs.promises.writeFile(choice.filePath,data)
})
function trusted(e){
 if(e.senderFrame!==win.webContents.mainFrame||!e.senderFrame.url.startsWith(origin))throw Error('无效来源')
}
ipcMain.handle('openFolder',(e,key)=>{
 trusted(e)
 if(Object.hasOwn(dirs,key))return shell.openPath(dirs[key])
})
ipcMain.handle('snapshot',(e,bytes,prior)=>{
 trusted(e)
 if(!(bytes instanceof Uint8Array)||bytes[0]!==80||bytes[1]!==75)throw Error('备份无效')
 const now=new Date(),day=new Date(+now-now.getTimezoneOffset()*60000).toISOString().slice(0,10)
 const daily=path.join(dirs.Backups,day+'.zip')
 if(prior)atomic(path.join(dirs.Backups,'恢复前-'+Date.now()+'.zip'),bytes)
 else{
  if(!fs.existsSync(daily))atomic(daily,bytes)
  atomic(path.join(dirs.Backups,'最新.zip'),bytes)
 }
})
ipcMain.on('draft',(e,id,value)=>{
 trusted(e)
 try{
  if(!/^[0-9a-f-]{36}$/.test(id)||typeof value!=='string')throw Error()
  atomic(path.join(dirs.Drafts,id+'.txt'),'\ufeff'+value)
  e.returnValue=true
 }catch{e.returnValue=false}
})
app.whenReady().then(()=>{
 protocol.handle('chentan',req=>{
  const u=new URL(req.url),name=u.pathname.slice(1)||'index.html'
  if(u.host!=='archive'||!/(?:^[-a-z0-9]+\.(?:html|css|js|png|webp|jpg|svg|txt|json)$|^fonts\/[-a-z0-9]+\.(?:woff2?|ttf|txt)$)/i.test(name))return new Response('',{status:404})
  return net.fetch(pathToFileURL(path.join(__dirname,'ui',name)).href)
 })
 session.defaultSession.setPermissionRequestHandler((_w,_p,cb)=>cb(false))
 session.defaultSession.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*']},(_,cb)=>cb({cancel:true}))
 win=new BrowserWindow({title:'沉檀录',width:1440,height:960,minWidth:900,minHeight:650,backgroundColor:'#090909',webPreferences:{spellcheck:false,sandbox:true,contextIsolation:true,nodeIntegration:false,preload:path.join(__dirname,'preload.cjs')}})
 win.setMenu(null)
 const wc=win.webContents
 function external(url){if(/^https?:\/\//i.test(url)&&dialog.showMessageBoxSync(win,{message:'使用系统浏览器打开外部链接？',detail:url,buttons:['取消','打开']})===1)shell.openExternal(url)}
 wc.setWindowOpenHandler(({url})=>{external(url);return {action:'deny'}})
 wc.on('will-navigate',(e,url)=>{e.preventDefault();external(url)})
 wc.on('will-prevent-unload',e=>{if(dialog.showMessageBoxSync(win,{message:'当前编辑尚未正式保存，确认退出？',buttons:['继续编辑','退出']})===1)e.preventDefault()})
 win.loadURL(origin)
})
}
