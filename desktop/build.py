from pathlib import Path
import shutil,sys,json
root=Path(__file__).resolve().parent.parent
if len(sys.argv)>1: root=Path(sys.argv[1]).resolve()
docs=root/'docs';desktop=root/'desktop';ui=desktop/'ui'
ui.mkdir(exist_ok=True)
allowed={'.webp','.png','.js','.jpg','.svg','.css','.html','.txt','.json','.woff','.woff2','.ttf'}
for f in docs.rglob('*'):
 if not f.is_file() or f.suffix.lower() not in allowed: continue
 dest=ui/f.relative_to(docs); dest.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(f,dest)
def edit(name,changes):
 p=ui/name;s=p.read_text(encoding="utf-8")
 for before,after in changes:
  assert s.count(before)==1,(name,before,s.count(before));s=s.replace(before,after)
 p.write_text(s,encoding="utf-8")
edit('app.js',[
 ('档案仅保存在当前浏览器。请定期下载备份，尤其在清除站点数据或更换设备前。</p><button','</p>\'+Local.menu+\'<button'),
 ('if(!await Archive.restore(incoming,replace))','await Local.snapshot(true);if(!await Archive.restore(incoming,replace))'),
 ('Desk.home();document.body.inert=false;if','Desk.home();document.body.inert=false;Local.schedule();if')])
edit('desk.js', [('个人设置</h2><p class="kicker">','个人设置</h2><small>沉檀录　/　Windows　1.5.0</small><p class="kicker">')])
edit('store.js',[('tx.oncomplete=()=>{revision=expected+1;resolve()}','tx.oncomplete=()=>{revision=expected+1;Local.schedule();resolve()}')])
edit('backup.js',[('async function download(worldId,zip=false)','async function download(worldId,zip=false,auto=false)'),("    const a=document.createElement('a')","    if(auto)return localDesk.backup(await pack({...files,'archive.json':strToU8(json)}),auto==='prior')\n    const a=document.createElement('a')")])
edit('index.html',[('<meta charset=utf-8>','<meta charset=utf-8><meta http-equiv="Content-Security-Policy" content="default-src \'self\'; script-src \'self\' \'unsafe-inline\'; style-src \'self\' \'unsafe-inline\'; img-src \'self\' data: blob:; font-src \'self\' data: blob:; worker-src \'self\' blob:; object-src \'none\'; base-uri \'none\'; frame-src \'none\'">'),('<script src="app.js?','<script src="local.js?v=150"></script><script src="app.js?')])
shutil.copyfile(desktop/'local.js',ui/'local.js')
