from pathlib import Path
import shutil
dst=Path('desktop')
ui=dst/'ui'
ui.mkdir(parents=True,exist_ok=True)
shutil.copy('desktop/local.js',ui)
for f in Path('docs').iterdir():
 if f.is_file() and f.suffix!='.zip':shutil.copy(f,ui)
def patch(file,a,b):
 p=ui/file
 s=p.read_text()
 assert a in s,a
 p.write_text(s.replace(a,b))
patch('index.html','<script src="app.js">','<script src="local.js"></script><script src="app.js">')
patch('backup.js','worldId,zip=false','worldId,zip=false,auto=false')
patch('backup.js',"const a=document.createElement('a')","if(auto)return localDesk.backup(zipSync({...files,'archive.json':strToU8(json)},{level:1}),auto==='prior')\n    const a=document.createElement('a')")
patch('app.js','<p>档案仅保存在当前浏览器。请定期下载备份，尤其在清除站点数据或更换设备前。</p>',"'+Local.menu+'")
patch('app.js','await Archive.restore(incoming,replace)','await Local.snapshot(true);await Archive.restore(incoming,replace)')
patch('app.js','Desk.home();document.body.inert=false','Desk.home();document.body.inert=false;Local.schedule()')
patch('store.js','revision=expected+1;resolve()','revision=expected+1;Local.schedule();resolve()')
patch('index.html','<meta charset=utf-8>',"""<meta charset=utf-8><meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; frame-src 'none'">""")
