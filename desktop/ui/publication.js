const Publication=(()=>{
 const themes=['观测档案','艺术画册','机密档案','极简留白']
 function open(initial){
  Desk.context(2,initial?.worldId||'')
  const root=Characters.mount('<div class="pub"></div>')
  const box=root.firstElementChild, bar=panel.querySelector('.mast')
  bar.querySelector('small').textContent='档案出版　/　PUBLICATION';panel.querySelector('.strip small').textContent='档案出版　/　PUBLICATION';panel.querySelector('.strip b').textContent='P';bar.querySelector('[data-nav]').insertAdjacentHTML('beforeend','<option value="publication">档案出版</option>');bar.querySelector('[data-nav]').value='publication'
  bar.querySelector('[data-return]').onclick=()=>initial?Characters.read(initial):Desk.home()
  const check=(name,label,on=true)=>`<label><input type="checkbox" name="${name}" ${on?'checked':''}>${label}</label>`
  box.innerHTML=`<figure><canvas aria-label="角色卡预览"></canvas></figure><div><div class="pubTabs"><strong>角色卡</strong><button id="documentsTab">档案文档</button></div><h2 class="displayTitleFixed">角色设定卡</h2><p>用于阅读与分享。迁移或恢复资料请使用「数据备份」。</p><small>E X P O R T　 S T U D I O</small>
   <label>01　选择角色<select name="person"></select></label>
   <h4>02　排版模板</h4><div class="themes">${themes.map((t,i)=>`<button aria-pressed="${!i}"><i></i>${t}</button>`).join('')}</div>
   <h4>03　展示内容</h4><div class="duo">${check('title','姓名与英文名')+check('facts','身份、年龄、身高')+check('picture','角色主图')+check('quote','角色题词')+check('world','所属世界',false)+check('water','平铺水印',false)}</div>
   <h4>04　署名与水印</h4><input name="credit" aria-label="署名" maxlength="60" placeholder="作者或绘师署名，留空隐藏">
   <div class="duo"><label>画幅比例<select name="ratio"><option>4:5</option><option>3:4</option><option>1:1</option><option>9:16</option><option>16:9</option></select></label>
   <label>长边像素<select name="size"><option>1440</option><option selected>2160</option><option>3840</option></select></label></div>
   <label>文件格式<select name="format"><option>PNG</option><option>JPG</option></select></label>
   <small role="status"></small><button class="solid">导出图片</button></div>`
  const $=name=>box.querySelector('[name="'+name+'"]')
  const canvas=box.querySelector('canvas'),button=box.querySelector('.solid'),info=box.querySelector('[role=status]')
  box.querySelector("#documentsTab").onclick=()=>Documents.open(record)
  const scope=bar.querySelector('[data-scope]')
  let token=0,record,theme=0
  function list(){
   const rows=people.filter(r=>!scope.value||r.worldId===scope.value)
   const options=rows.map(r=>[r.id,r.name+' · '+worlds.find(w=>w.id===r.worldId)?.name])
   $('person').innerHTML=Characters.options(options,initial?.id)
   draw()
  }
  bar.onchange=e=>e.target===scope?list():e.target.value==='publication'?null:Desk.route(+e.target.value,scope.value)
  const tabs=[...box.querySelectorAll('.themes button')]
  tabs.forEach((tab,i)=>tab.onclick=()=>{theme=i;tabs.forEach(t=>t.setAttribute('aria-pressed',String(t===tab)));draw()})
  async function draw(){
   const seq=++token
   button.disabled=true
   record=people.find(r=>r.id===$('person').value)
   canvas.hidden=!record
   if(!record){info.textContent='暂无可导出的角色，请先创建角色。';return}
   const r=record,pic=$('picture').checked&&Studio.main(r)
   info.textContent='排版中…'
   let bitmap
   try{
    if(pic)bitmap=await createImageBitmap(pic.blob)
    else await img.decode()
    if(seq!==token)return
    const [a,b]=$('ratio').value.split(':').map(Number),size=+$('size').value
    canvas.width=Math.round(size*a/Math.max(a,b));canvas.height=Math.round(size*b/Math.max(a,b))
    const unit=Math.min(canvas.width,canvas.height)/1000
    const flags=Object.fromEntries([...box.querySelectorAll('input[type=checkbox]')].map(e=>[e.name,e.checked]))
    render(canvas,unit,r,bitmap,theme,flags,$('credit').value.trim())
    canvas.parentElement.dataset.size=canvas.width+' × '+canvas.height+' PX　＋'
    info.textContent='仅导出画面可见内容'
    button.disabled=false
   }catch(e){console.error(e);info.textContent='排版失败，请更换主图或降低分辨率'}finally{bitmap?.close()}
  }
  box.oninput=draw
  button.onclick=()=>{
   const ext=$('format').value.toLowerCase(),name=$('title').checked?record.name:'角色卡'
   canvas.toBlob(blob=>{
    if(!blob)return Desk.notify('生成图片失败，请降低分辨率')
    const link=document.createElement('a')
    link.href=URL.createObjectURL(blob);link.download=name.replace(/[\\/:*?"<>|]/g,'_')+'.'+ext
    link.click();setTimeout(()=>URL.revokeObjectURL(link.href),60000)
   },ext==='jpg'?'image/jpeg':'image/png',.96)
  }
  list()
 }
 function render(canvas,unit,r,bitmap,theme,flags,credit){
    const light=theme===1||theme===3,bg=light?'#f5f5f3':'#090909',ink=light?'#111':'#f5f5f3'
    const g=canvas.getContext('2d'),W=canvas.width/unit,H=canvas.height/unit
    g.scale(unit,unit)
    g.fillStyle=bg;g.fillRect(0,0,W,H)
    const font=' "Noto Serif CJK SC","Songti SC","SimSun",serif'
    function label(s,x,y,n,max=W-128,face=font){
     g.fillStyle=ink;g.font=n+'px'+face;g.fillText(String(s),x,y,max)
    }
    function line(x,y,u,v){
     g.strokeStyle=ink;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()
    }
    const field=k=>r.fields?.find(f=>f.key===k&&!f.hidden)?.value||''
    const art=theme===1&&W<=H, px=art?64:W*.46,py=art?125:H*.165
    const pw=W-px-64,ph=art?H*.38:H*.54
    const x=px+pw/2,y=py+ph/2
    g.save()
    if(theme===2){
     g.globalAlpha=.16
     for(let i=0;i<W;i+=48)line(i,0,i,H)
     for(let i=0;i<H;i+=48)line(0,i,W,i)
    }
    if(!light){
     g.fillStyle=ink
     for(let i=1;i<900;i++){
      g.globalAlpha=.09+(i%9)*.07
      g.fillRect((Math.sin(i*313)*.5+.5)*W,(Math.cos(i*139)*.5+.5)*H,i%4===0?2:1,1)
     }
    }
    if(theme!==3){
     for(let k=0;k<4;k++){
      g.globalAlpha=.28;g.strokeStyle=ink;g.beginPath();g.ellipse(x,y,pw*.91,ph*(.19+k*.055),-.57+k*.26,0,Math.PI*2);g.stroke()
     }
     g.globalAlpha=.5;line(x,96,x,H-104)
     for(let i=0;i<58;i++)line(W-40,py+i*ph/58,W-(i%5?47:56),py+i*ph/58)
    }
    g.restore()
    if(bitmap){
     const scale=Math.min(pw/bitmap.width,ph/bitmap.height)
     g.drawImage(bitmap,x-bitmap.width*scale/2,y-bitmap.height*scale/2,bitmap.width*scale,bitmap.height*scale)
    }else{
     const d=Math.min(pw,ph)*(theme===3?.65:1)
     g.drawImage(moon,x-d/2,y-d/2,d,d)
    }
    const textY=art?py+ph+84:H*.26
    const width=art?W-128:px-82
    if(flags.title){
     label(r.name,64,textY,84,width)
     label(field('英文名')||(!r.fields?r.english:'')||'',64,textY+47,34,width,' Georgia,serif')
    }
    if(flags.facts){
     let i=0
     for(const k of ['身份','年龄','身高']){
      const v=field(k)
      if(!v)continue
      if(art)label(k+'  '+v,64+i*(W-128)/3,textY+96,24,(W-150)/3)
      else {const fy=textY+145+i*61;label(k,64,fy,25,80);label(v,162,fy,27,width-98);line(64,fy+16,64+width*.96,fy+16)}
      i++
     }
    }
    if(theme===2){
     g.fillStyle=ink
     for(let j=0;j<24;j++)g.fillRect(W-220+j*6,37,1+(j*7)%5,34)
    }else label('＋',W-95,67,26)
    label(['C H A R A C T E R   /   A R C H I V E','ART BOOK   /   PORTRAIT','CLASSIFIED   //   PERSONNEL','P O R T R A I T'][theme],64,65,22,W-310,' monospace')
    line(64,92,W-64,92);line(64,H-96,W-64,H-96)
    if(flags.quote&&r.epigraph){
     const parts=Array.from(r.epigraph),count=Math.ceil(parts.length/34)
     for(let i=0;i<count;i++)label(parts.slice(i*34,i*34+34).join(''),64,H-137-(count-1-i)*37,31)
    }
    if(flags.world)label(worlds.find(w=>w.id===r.worldId)?.name||'',64,H-45,23,W*.32)
    g.textAlign='right';label(credit||'C H E N T A N',W-64,H-45,22,W*.52)
    if(flags.water){
     g.textAlign='center';g.globalAlpha=.22
     for(let j=180;j<H;j+=200)for(let i=140;i<W;i+=340){
      g.save();g.translate(i,j);g.rotate(-.32);label(credit||'CHENTAN',0,0,25,280);g.restore()
     }
    }
 }
 return {open}
})()
