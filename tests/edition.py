from playwright.sync_api import sync_playwright
from tempfile import TemporaryDirectory
from pathlib import Path
import os
base=os.getenv('URL','http://localhost:3000')
errors=[]
def start():
 global ctx,p,js,click,wait
 ctx=pw.chromium.launch_persistent_context(profile,executable_path='/usr/bin/chromium',args=['--no-sandbox'],viewport={'width':1440,'height':900})
 p=ctx.new_page()
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
 p.set_default_timeout(10000)
 js,click,wait=p.evaluate,p.click,p.wait_for_function
 p.goto(base);p.wait_for_selector('#books button')
def create(n,code='',name=''):
 js("Desk.art()");click('[title="新建世界"]')
 assert p.input_value('input[name=code]')==n
 if code:p.fill('input[name=code]',code)
 p.fill('input[name=name]',name or '世界'+(code or n))
 click('form .solid')
 p.wait_for_selector('.moduleLinks')
 return js("worlds.at(-1).id")
def remove(n):
 js(f"edit(0,worlds.findIndex(w=>w.displayNumber=='{n}'))")
 p.get_by_text('删除',exact=True).click()
 click('.decision .solid')
 wait(f"!worlds.some(w=>w.displayNumber=='{n}')")
def seed():
 js(Path('tests/edition-data.js').read_text())
def snapshot():
 return sorted(js("""async()=>Promise.all(Archive.all().filter(x=>x.worldId===window.old).map(async x=>[JSON.stringify(x,Object.keys(x).concat(["id","name","target","label","value","start","precision","calendar","end"]).sort()),x.cover?Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await x.cover.arrayBuffer()))):null]))"""))
def check():
 for n in ['001','002','003','004']:create(n)
 old=js('window.old=worlds[1].id')
 seed()
 before=snapshot()
 assert len(before)>10
 remove('002')
 assert js('!Archive.active().some(x=>x.worldId===old)')
 create('002',name='新世界')
 for n in ['002','003','004']: remove(n)
 create('002','02','替代')
 uid=create('003','008')
 js("edit(0,worlds.findIndex(x=>x.displayNumber==='008'))")
 p.fill('[name=code]','6');click('form .solid')
 wait("worlds.some(x=>x.displayNumber==='006')")
 assert js("worlds.find(x=>x.displayNumber==='006').id")==uid
 create('003','8','重用')
 js('Desk.utility(4)')
 p.locator('#panel .item').filter(has_text='世界002').click()
 assert p.input_value('.decision input')=='003'
 click('.decision .solid')
 wait("worlds.find(x=>x.id===old)?.displayNumber==='003'")
 assert snapshot()==before
 print('reuse, conflict, recovery, images OK')
 p.reload();p.wait_for_selector('#books button')
 assert js("Model.code(Archive.all())")=='004'
 ctx.close();start();js('v=>window.old=v',old)
 assert snapshot()==before
 assert js("Model.code(Archive.all())")=='004'
 js('Desk.copy(old)');wait("worlds.length===6")
 assert js("worlds.at(-1).displayNumber")=='004'
 for zip in ['false','true']:
  with p.expect_download() as down:js(f"Backup.download(null,{zip})")
  f=down.value
  p.evaluate("document.body.insertAdjacentHTML('beforeend','<input type=file id=testfile>')")
  p.set_input_files('#testfile',f.path())
  js("""async()=>{const file=new File([testfile.files[0]],'backup."""+('zip' if zip=='true' else 'json')+"""');testfile.remove();const rows=await Backup.read(file);await Archive.restore(rows,true);refresh()}""")
  assert snapshot()==before
 js("""async()=>{const group=structuredClone(Archive.all().filter(x=>x.id===old||x.worldId===old));group[0].updatedAt='2010-01-01';await Archive.restore(group,false);refresh()}""")
 assert js("worlds.length===7&&worlds.at(-1).displayNumber==='005'")
 assert snapshot()==before
 print('restart, copy, JSON/ZIP restore and merge OK')
 assert js("['1','01','001'].every(n=>Model.number(n)==='001') && !Model.number('0')")
 js("Desk.home()")
 click('#books [data-page="2"]')
 p.wait_for_selector('.entry')
 assert p.locator('.entry').count()==24
 p.select_option('[data-scope]',old)
 assert p.locator('.entry').count()==8
 p.select_option('[data-nav]','6')
 click('button:has-text("新建章节")')
 p.fill('input[name=name]','测试章节')
 p.fill('textarea','星潮退去')
 click('form .solid')
 wait("Archive.active().some(r=>r.worldId===old&&r.body==='星潮退去')")
 p.keyboard.press('Control+k')
 p.fill('#panel input','星潮退去')
 click('#results .item')
 p.wait_for_selector('.manuscript')
 # Write legacy records through the existing store, then reload twice.
 ids=js("""async()=>{const rows=['W–011','11','旧卷','W–012'].map(code=>({...Model.create('world','历史'+code),code}));await Store.commit(rows);return rows.map(x=>x.id)}""")
 for i in range(2):
  p.reload();p.wait_for_selector('#books button')
  nums=js('ids=>ids.map(id=>worlds.find(x=>x.id===id).displayNumber)',ids)
  assert '011' in nums[:2] and nums[-1]=='012' and len(set(nums))==4
  if i:assert nums==last
  last=nums
  assert js("new Set(worlds.map(w=>w.displayNumber)).size===worlds.length")
 print('world filtering, chapter writing, global search, legacy upgrade OK')
 assert not errors,errors
with sync_playwright() as pw, TemporaryDirectory() as profile:
 start()
 try:check()
 finally:print(errors);ctx.close()
