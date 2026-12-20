const Charts=(()=>{
  const {mount,options}=Characters
  const get=Catalog.get
  const empty=(k,text)=>`<div class="vacant"><small>＋　00 / 00</small><h3>${text}</h3><button class="solid" onclick="Desk.create('${k}')">＋ 新建${Model.kinds[k]}</button></div>`
  function journal(filters){
    const rows=Archive.active().filter(Catalog.isPage)
    const root=mount(`<div class="bar"><h2>设定百科</h2><button class="solid" onclick="Desk.create('entry')">＋ 新建词条</button></div>
      <div class="atlas"><div class="tree"><h3>分卷目录</h3>${worlds.map(w=>`<button class="item" onclick="Desk.route(3,'${w.id}')"><small>${w.displayNumber}</small>${esc(w.name)} ↗</button>`).join('')}</div>
      <div class="results"><div class="bar controls"><input id="lookup" placeholder="检索全部世界"><select>${options([['','全部类型'],['map','地图档案'],...Wiki.names(Catalog.kinds)],'')}</select><select>${options([['','全部状态'],...Catalog.statuses.map(s=>[s,s])],'')}</select></div><div id="journalRows"></div></div></div>`)
    panel.classList.add("wiki")
    const [input,k,s]=root.querySelectorAll('input,select')
    function draw(){
      root.querySelector('#journalRows').innerHTML=(!s.value&&(!k.value||k.value==='map')?Atlas.results(worlds,input.value):'')+rows.filter(x=>(!k.value||k.value===x.kind)&&(!s.value||s.value===x.status)&&Catalog.match(x,input.value)).map((x,i)=>`<button class="result" data-record="${x.id}" onclick="Desk.visit('${x.id}')"><small>VOL. ${get(x.worldId).displayNumber}　／　${Model.kinds[x.kind]} – ${pad(i+1)}　${esc(get(x.worldId).name)}</small><span>${esc(x.status)}</span><strong>${esc(x.name)}</strong><div>${esc(x.summary||x.body.slice(0,110))}</div></button>`).join('')||empty('entry','尚无匹配的文献')
    }
    if(filters)[input.value,k.value,s.value]=filters
    archiveShortcuts(root.querySelector('#journalRows'),()=>journal([input.value,k.value,s.value]))
    root.oninput=draw;draw()
  }
  function relations(w,state){
    Desk.context(4,w)
    const rows=Desk.all('character',w)
    const root=mount(`<div class="bar"><h2>人物关系</h2><button id="starMotion" title="同步切换全站动效"></button><button id="panorama">全景</button><label>焦点 <select aria-label="定位人物">${options([['','全部人物'],...rows.map(x=>[x.id,x.name])],'')}</select></label><label>疏密 <input type=range min=70 max=180 value=100></label>
    <button data-z="-1">−</button><button data-z="0">复位</button><button data-z="1">＋</button><button class="solid" id="bond">编辑关系</button></div>
    <div class="orbitHelp">单击高亮　·　双击切换焦点　·　右键或长按查看档案　·　拖动排列</div><div class="network"><svg viewBox="0 0 1100 560" id="network"><g></g></svg></div><div id="edgeList"></div>`)
    if(!rows.length){root.innerHTML=empty('character','尚未记录人物');return}
    Bonds.graph(w,root,rows,state)
  }
  function chronology(w){
    const events=Desk.all('event',w).map(Years.read).sort((a,b)=>(a.time?.start??Infinity)-(b.time?.start??Infinity)||a.createdAt.localeCompare(b.createdAt))
    const calendar=[...new Set(events.map(x=>x.time?.calendar).filter(Boolean))]
    const root=mount(`<div class="bar"><h2>历史纪年</h2><select aria-label="纪年体系">${options([['','全部纪年'],...calendar.map(x=>[x,x])],'')}</select>
    ${w?`<button onclick="Collections.open('${w}','event')">列表管理</button>`:''}<button class="solid" onclick="Desk.create('event','${w||''}')">＋ 新建事件</button></div><div class="bar clockBar">
      <button id="modeYears">列表视图</button><input type="range" min="0.4" max="8" step="0.05" value="1" id="zoomYears" aria-label="缩放时间轴"><output id="percent">100%</output>
      <input id="toYear" placeholder="年份或公元前 30 年"><button id="jumpYear">跳转</button></div><div class="chronos"></div>`)
    const find=sel=>root.querySelector(sel)
    let list=false,zoom=1
    const fmt=n=>n<0?'公元前'+Math.abs(n):String(n)
    const range=o=>o.time.start==null?esc(o.extra?.find(f=>f.name==='发生时间')?.value||'未定纪年'):(o.time.precision==='约略'?'约 ':'')+fmt(o.time.start)+(o.time.end!=null&&o.time.end!==o.time.start?' — '+fmt(o.time.end):'')

    const draw=()=>{
      const cal=root.querySelector('select').value,items=events.filter(x=>!cal||x.time?.calendar===cal)
      const sections=new Map()
      for(const r of items){
        const key=JSON.stringify([r.worldId,r.time.calendar])
        if(!sections.has(key))sections.set(key,[])
        sections.get(key).push(r)
      }
      const target=root.querySelector('.chronos')
      target.innerHTML=!items.length?empty('event','时间轴尚无事件'):[...sections.values()].map(group=>{
        const dated=group.filter(o=>o.time.start!=null),unknown=group.filter(o=>o.time.start==null)
        const span=dated.reduce((hi,o)=>Math.max(hi,o.time.end??o.time.start),dated[0]?.time.start??0)-(dated[0]?.time.start??0)
        const width=Math.max(240,zoom*Math.max(560,target.clientWidth-370,Math.min(12000,Math.max(span*6,dated.length*70))))
        const {ticks,at,rows,count}=Years.place(dated,width,190)
        const head=`<h3 class="epoch">${esc(get(group[0].worldId).name)}　/　${esc(group[0].time.calendar||'时间序位')}　<button class="renameEra">修改纪元</button></h3>`
        if(list)return head+group.map(o=>`<button class="item" onclick="Desk.visit('${o.id}')"><small>${range(o)}</small>　${esc(o.name)}</button>`).join('')
        const lines=(data)=>data.map(({o,left,right,lane})=>`<div class="moment" style="top:${lane*88}px;left:${left*100}%;width:${(right-left)*100}%">
        <button title="${esc(o.name)} · ${range(o)}" onclick="Desk.visit('${o.id}')"><small>${range(o)}</small><strong>${esc(o.name)}</strong></button></div>`).join('')
        let last=-Infinity
        const marks=ticks.map(t=>{
          const offset=at(t)*width,show=offset-last>65||t===ticks.at(-1)
          const label=show&&(t===ticks.at(-1)||width-offset>65)
          if(label)last=offset
          return `<span class="yearline" style="left:${at(t)*100}%"><small>${label?fmt(t):''}</small></span>`
        }).join('')
        const bar=(name,layout)=>`<div class="timeRow" style="height:${layout.count*88+20}px"><div class="axisName">${name}</div>${lines(layout.rows)}</div>`
        return `${head}
        ${dated.length?`<div class="yearScroll" data-lo="${ticks[0]}" data-hi="${ticks.at(-1)}"><div class="yearAxis" style="width:${width}px">${marks}<div class="ticks"></div>
        ${bar('历史事件',{rows,count})}
</div></div>`:''}
        ${unknown.length?'<p>未定纪年</p>'+unknown.map(o=>`<button class="item" onclick="Desk.visit('${o.id}')">${range(o)}　${esc(o.name)}</button>`).join(''):''}`
      }).join('')
      target.querySelectorAll('.renameEra').forEach((button,i)=>button.onclick=async()=>{
        const group=[...sections.values()][i]
        const name=await Desk.confirmBox('修改本世界该组 '+group.length+' 个事件的纪元名称，时间序位和原文保留。',group[0].time.calendar,'修改纪元')
        if(!name?.trim())return
        try{
          const changes=group.map(o=>{
            const r=get(o.id)
            return {...r,time:{precision:'未指定',start:null,end:null,...r.time,calendar:name.trim()},updatedAt:new Date().toISOString()}
          })
          await Archive.batch(changes);refresh();chronology(w)
        }catch(e){failure(e)}
      })
      target.querySelectorAll('.yearScroll').forEach(el=>{
        let drag,moved=false
        el.onpointerdown=e=>{if(e.pointerType==='mouse'&&e.button===0){drag=[e.clientX,el.scrollLeft];moved=false}}
        el.onpointermove=e=>{
          if(!drag)return
          const delta=e.clientX-drag[0]
          if(Math.abs(delta)>4){moved=true;el.setPointerCapture(e.pointerId)}
          if(moved)el.scrollLeft=drag[1]-delta
        }
        el.onpointerup=el.onpointercancel=el.onpointerleave=()=>{drag=null}
        el.addEventListener('click',e=>{if(moved&&e.detail)e.stopPropagation()},true)
      })
    }
    find('select').onchange=draw
    find('#modeYears').onclick=e=>{
      list=!list;e.target.textContent=list?'时间轴视图':'列表视图'
      find('#zoomYears').disabled=list;draw()
    }
    find('#zoomYears').oninput=e=>{
      const old=zoom,offsets=[...root.querySelectorAll('.yearScroll')].map(el=>el.scrollLeft)
      zoom=+e.target.value;find('#percent').textContent=Math.round(zoom*100)+'%';draw()
      root.querySelectorAll('.yearScroll').forEach((el,i)=>{el.scrollLeft=(offsets[i]||0)*zoom/old})
    }
    find('#jumpYear').onclick=()=>{
      const value=find('#toYear').value.trim()
      const year=Years.read({extra:[{name:'发生时间',value}]}).time.start
      if(year==null)return Desk.notify('请输入有效年份，例如 −30（输入 -30）或雾纪 57 年。')
      if(list)find('#modeYears').click()
      root.querySelectorAll('.cursorYear').forEach(el=>el.remove())
      const charts=[...root.querySelectorAll('.yearScroll')].filter(el=>year>=+el.dataset.lo&&year<=+el.dataset.hi)
      if(!charts.length)return Desk.notify('年份超出当前事件范围。')
      charts.forEach(el=>{
        const axis=el.firstElementChild,x=Years.scale([+el.dataset.lo,+el.dataset.hi])(year)*axis.offsetWidth
        const line=document.createElement('span')
        line.className='cursorYear';line.style.left=x+'px';line.textContent=fmt(year);axis.append(line)
        el.scrollLeft=x+144-el.clientWidth/2
      })
      charts[0].scrollIntoView({block:'nearest'})
    }
    find('#toYear').onkeydown=e=>{if(e.key==='Enter')find('#jumpYear').click()}
    draw()

  }
  const order=(a,b)=>a.order-b.order
  const storyDoc=c=>c.doc||{type:'doc',content:(c.body||'').split(/\r?\n/).map(text=>({type:'paragraph',content:text?[{type:'text',text}]:[]}))}
  const wordButton='<button type="button" class="wordImport">导入 Word</button><input hidden type="file" class="wordFile" accept=".docx">'
  function bindWord(root,apply){
    const input=root.querySelector('.wordFile'),button=root.querySelector('.wordImport')
    button.onclick=()=>input.click()
    input.onchange=async()=>{
      const f=input.files[0];input.value=''
      if(!f)return
      button.disabled=true
      try{
        const {doc,photos}=await Manuscript.word(f)
        if(root.isConnected)await apply(doc,f.name.slice(0,-5),photos)
      }catch(e){Desk.notify('导入失败。'+(e.code!==undefined?'请检查 Word 文档是否完整。':e.message))}
      finally{button.disabled=false}
    }
  }
  function narrative(w){
    const chapters=Desk.all('chapter',w).sort(order)
    Desk.context(6,w)
    const root=mount(`<div class="story"><div class="portal"><svg viewBox="0 0 500 600" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
<rect y="468" width="500" height="132" fill="#090909"/>
<g stroke="#999" stroke-width=".65">${Array.from({length:19},(_,i)=>'<path d="M'+(250+(i-9)*8)+' 468 L'+(250+(i-9)*88)+' 600"/>').join('')}
${[470,476,485,500,524,562,599].map(y=>'<path d="M0 '+y+'h500"/>').join('')}</g>
<g stroke="#111" fill="none" stroke-width=".7"><path d="M250 168V468M210 318h80"/><circle cx="250" cy="318" r="33" stroke-dasharray="1 3"/><circle cx="250" cy="318" r="21" fill="#090909"/><ellipse cx="250" cy="318" rx="38" ry="9" transform="rotate(-32 250 318)" stroke="#888"/><circle cx="250" cy="382" r="3" fill="#111"/></g></svg></div><div><small>MANUSCRIPT　/　${pad(chapters.length)}</small><h2>故事编纂</h2>
    <button class="solid" onclick="Desk.create('chapter')">＋ 新建章节</button>　${wordButton}<div class="rule"></div></div></div>`)
    const create=Chapters.index(root,w,write)
    bindWord(root,(doc,name,photos)=>create({doc,name,photos}))
  }
  function chapter(c){
    const root=mount(`<div class="bar"><button data-chapter-back onclick="Desk.route(6,'${c.worldId}')">← 故事编纂</button><button onclick="Documents.open(Catalog.get('${c.id}'))">导出文档</button><button id="dropChapter">删除</button><button class="solid" onclick="Charts.write(Catalog.get('${c.id}'),'${c.worldId}')">编辑</button></div>
      <article class="manuscript"><small>CHAPTER　${pad(c.order)}　/　${esc(get(c.parentId)?.name||'主线')}</small><h2>${esc(c.name)}</h2><small class="wordCount"></small><div class="storyText"></div></article>`)
    const ed=Wiki.renderWriter(root.querySelector(".storyText"),{...c,doc:storyDoc(c)})
    Manuscript.setup(root,ed,c,false)
    Chapters.outline(root,ed,c)
    root.querySelector('#dropChapter').onclick=async()=>{if(await Desk.confirmBox('删除章节？子章节将暂时显示为主线。')){await Archive.save({...c,deleted:true});refresh();narrative(c.worldId)}}
  }
  function write(record,w,imported){
    Desk.context(6,w)
    const c=record?structuredClone(record):{...Model.create('chapter','',w),...imported}
    c.photos??=[]
    const parents=Desk.all('chapter',w).filter(x=>{for(let y=x;y;y=get(y.parentId))if(y.id===c.id)return false;return true})
    const root=mount(`<form class="manuscript"><div class="bar"><h3>${record?'编辑':'新建'}章节</h3><small>CTRL + S</small><button class="solid">保存章节</button></div>
    <input required name="name" aria-label="标题" placeholder="章节标题" value="${esc(c.name)}"><div class="pair"><label>排列序号<input type="number" min="1" name="order" required value="${c.order||parents.length+1}"></label><label>所属分支<select name="parentId">${options([['','主线'],...parents.map(x=>[x.id,'支线 · '+x.name])],c.parentId)}</select></label></div>
    <div class="bar storyTools"><small class="wordCount"></small>${wordButton}<small>.docx · 追加至文末</small></div>
    ${Manuscript.tools}<div class="storyText"></div></form>`)
    const f=root.querySelector('form.manuscript')
    const ed=Wiki.renderWriter(f.querySelector('.storyText'),{...c,doc:storyDoc(c)},{editable:true,change:(_,dirty)=>{if(dirty)Desk.touch()}})
    ed.view.dom.setAttribute('aria-label','章节正文')
    Manuscript.setup(root,ed,c,true)
    Chapters.meta(f,c)
    Chapters.outline(root,ed,c,save)
    if(imported?.doc)Desk.touch()
    bindWord(f,(doc,name,photos)=>{
      c.photos.push(...photos)
      const end=ed.state.doc.content.size
      ed.chain().focus().insertContentAt({from:ed.isEmpty?0:end,to:end},doc.content).run()
      if(!f.elements.name.value.trim())f.elements.name.value=name
      Desk.touch()
    })
    f.onkeydown=e=>{if((e.metaKey||e.ctrlKey)&&e.key==='s'){e.preventDefault();f.requestSubmit()}}
    let saving=false
    async function save(){
     if(saving||!f.reportValidity())return false
     const values=Object.fromEntries(new FormData(f))
     if(!values.name.trim()){f.elements.name.focus();return false}
     saving=true
     try{
      const entry={...Manuscript.saved(c,ed),...values,order:+values.order}
      const changed=[entry]
      if(record&&record.workId!==entry.workId){
       const move=id=>Desk.all('chapter',w).filter(x=>x.parentId===id).forEach(x=>{changed.push({...x,workId:entry.workId});move(x.id)})
       move(entry.id)
       if(changed.length>1&&!await Desk.confirmBox('同时将 '+(changed.length-1)+' 个支线章节移入此作品？'))return false
      }
      await Archive.batch(changed.map(x=>({...x,updatedAt:new Date().toISOString()})));refresh();return true
     }catch(err){failure(err);return false}finally{saving=false}
    }
    f.onsubmit=async e=>{e.preventDefault();if(await save())Desk.visit(c.id)}

  }
  return {journal,relations,chronology,narrative,chapter,write}
})()
