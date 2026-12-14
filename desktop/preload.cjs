const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('localDesk',{
 open:k=>ipcRenderer.invoke('openFolder',k),
 backup:(data,prior)=>ipcRenderer.invoke('snapshot',data,prior),
 draft:(id,text)=>ipcRenderer.sendSync('draft',id,text)
})
