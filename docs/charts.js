const Charts=(()=>{
  const {mount,options}=Characters
  const get=Catalog.get
  const empty=(k,text)=>`<div class="vacant"><small>＋　00 / 00</small><h3>${text}</h3><button class="solid" onclick="Desk.create('${k}')">＋ 新建${Model.kinds[k]}</button></div>`
  function journal(filters){
    const rows=Archive.active().filter(Catalog.isPage)
    const root=mount(`<div class="bar"><h2 class="displayTitleFixed">设定百科</h2><button class="solid" onclick="Desk.create('entry')">＋ 新建词条</button></div>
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
    const root=mount(`<div class="bar relationToolbar"><h2 class="displayTitleFixed">人物关系</h2><div class="orbitMotionGroup" role="group" aria-label="星盘动效和视图"><button id="starMotion" class="uiIcon" title="暂停人物关系动效"></button><button id="panorama" class="uiIcon" title="返回全景" aria-label="返回全景">${UIIcons.svg("expand")}</button></div><label class="orbitCompactControl">焦点 <select aria-label="定位人物">${options([['','全部人物'],...rows.map(x=>[x.id,x.name])],'')}</select></label><label class="orbitCompactControl">疏密 <input aria-label="疏密" type=range min=70 max=180 value=100></label>
    <div class="orbitZoomGroup" role="group" aria-label="星盘缩放"><button data-z="-1" title="缩小" aria-label="缩小">−</button><button data-z="0" class="uiIcon" title="重置视角" aria-label="重置视角">${UIIcons.svg("reset")}</button><button data-z="1" title="放大" aria-label="放大">＋</button></div><button class="solid" id="bond">编辑关系</button></div>
    <div class="orbitHelp">单击高亮　·　双击切换焦点　·　右键或长按查看档案　·　拖动排列</div><div class="network"><svg viewBox="0 0 1100 560" id="network"><g></g></svg></div><div id="edgeList"></div>`)
    if(!rows.length){root.innerHTML=empty('character','尚未记录人物');return}
    Bonds.graph(w,root,rows,state)
  }
  function chronology(w='',prior={}){
    Desk.context(5,w)
    const eraNames=new Map()
    const events=Desk.all('event',w).map(Years.read).map(o=>{const value=o.time.calendar,key=o.worldId+'|'+value.toLocaleLowerCase();if(value&&!eraNames.has(key))eraNames.set(key,value);return {...o,time:{...o.time,calendar:eraNames.get(key)||value}}}).sort((a,b)=>(a.time.start??Infinity)-(b.time.start??Infinity)||a.createdAt.localeCompare(b.createdAt))
    const calendars=[...new Set(events.map(x=>x.time.calendar).filter(Boolean))]
    let list=prior.list||false,zoom=prior.zoom||1,cal=calendars.includes(prior.cal)?prior.cal:'',selected=prior.selected||events[0]?.id||'',editing=null
    const root=mount(`<div class="chronoPreview">
      <div class="chronoHead"><div><small>CHRONOLOGY / 05</small><h2 class="displayTitleFixed">历史纪年</h2></div><div class="chronoHeadActions"><select id="calendarYears" aria-label="纪年体系">${options([['','全部纪年'],...calendars.map(x=>[x,x])],cal)}</select><div class="viewToggle"><button type="button" id="timelineMode" aria-pressed="${!list}">${UIIcons.svg("timeline")} 时间轴</button><button type="button" id="listMode" aria-pressed="${list}">${UIIcons.svg("list")} 列表</button></div><button type="button" class="solid" id="addEvent">＋ 新建事件</button></div></div>
      <div class="chronoStatus"><span>历史事件 · 按世界和纪年分组</span><span id="yearCount"></span></div>
      <div class="chronoWorkspace"><div class="chronoMain">
        <div class="chronoControls"><div><label for="zoomYears">缩放时间轴</label><input type="range" min="0.4" max="8" step="0.05" value="${zoom}" id="zoomYears"><output id="percent">${Math.round(zoom*100)}%</output></div><div><input id="toYear" aria-label="跳转年份" placeholder="输入年份"><button id="jumpYear">跳转</button></div></div>
        <div class="chronoLegend"><span>● 时间点</span><span>━ 时间段</span><span>◇ 未定时间</span><span class="chronoHint">拖动时间轴浏览 · 点击事件查看详情</span></div>
        <div class="chronos"></div>
      </div><div class="chronoDetail" role="region" aria-label="事件详情" id="eventDetail"></div></div></div>`)
    const $=s=>root.querySelector(s),target=$('.chronos'),detail=$('#eventDetail')
    const fmt=n=>n<0?'公元前 '+Math.abs(n):String(n)
    const field=(o,n)=>o.extra?.find(f=>f.name===n)?.value||''
    const dateLabel=o=>field(o,'发生时间')+(field(o,'结束时间')?' → '+field(o,'结束时间'):'')||(o.time.start==null?'未定时间':fmt(o.time.start)+(o.time.end!=null?' — '+fmt(o.time.end):''))
    const range=o=>o.time.start==null?esc(dateLabel(o)):(o.time.precision==='约略'?'约 ':'')+fmt(o.time.start)+(o.time.end!=null&&o.time.end!==o.time.start?' — '+fmt(o.time.end):'')
    const snapshot=()=>({list,zoom,cal,selected,scrolls:[...target.querySelectorAll('.yearScroll')].map(el=>el.scrollLeft),panelTop:panel.scrollTop})
    function returnTimeline(){chronology(w,snapshot())}
    function viewArchive(id){const state=snapshot();Desk.follow(id,()=>chronology(w,state),'历史纪年')}
    function chosen(id){if(editing)return;selected=id;drawDetail();target.querySelectorAll('[data-event]').forEach(b=>{b.setAttribute('aria-current',String(b.dataset.event===selected));b.closest('.moment')?.classList.toggle('picked',b.dataset.event===selected)})}
    function filtered(){return events.filter(x=>!cal||x.time.calendar===cal)}
    function drawDetail(){
      const o=events.find(e=>e.id===selected),r=o&&get(o.id)
      if(editing)return
      if(!r){detail.innerHTML='<div class="detailEmpty"><small>EVENT / DETAIL</small><h3>选择'+(list?'列表':'时间轴')+'中的事件</h3><p>在这里查看事件及关联资料，无需离开当前页。</p></div>';return}
      const linked=[...Catalog.links(r)].map(get).filter(Boolean)
      detail.innerHTML=`<div class="detailTop"><small>EVENT / DETAIL</small><button id="closeEvent" aria-label="收起详情">×</button></div>
        <small class="detailDate">${esc(dateLabel(o))}　${esc(o.time.precision==='未指定'?'':o.time.precision)}</small>
        <h3>${esc(r.name)}</h3><div class="detailMeta">${esc(field(o,'事件类型')||'历史事件')}<span>${esc(r.status||'暂定')}</span></div>
        <div class="detailActions"><button class="uiIcon" id="editEvent" title="编辑事件" aria-label="编辑事件">${UIIcons.svg("edit")}</button><button id="openEvent">完整档案</button></div>
        <div class="detailGroup"><h4>事件摘要</h4><p>${esc(r.summary||r.body||'暂无摘要')}</p></div>
        ${(r.extra||[]).filter(f=>f.value&&!['发生时间','结束时间','事件类型'].includes(f.name)).map(f=>`<div class="detailGroup"><h4>${esc(f.name)}</h4><p>${esc(f.value)}</p></div>`).join('')}
        <div class="detailGroup"><h4>关联档案 <small>${pad(linked.length)}</small></h4>${linked.map(t=>`<button class="detailLink" data-detail-link="${t.id}"><span>${esc(t.name)}</span><small>${esc(Model.kinds[t.kind])}</small></button>`).join('')||'<p>尚未关联档案</p>'}</div>`
      $('#closeEvent').onclick=()=>chosen('')
      $('#editEvent').onclick=()=>openEdit(r)
      $('#openEvent').onclick=()=>viewArchive(r.id)
      detail.querySelectorAll('[data-detail-link]').forEach(b=>b.onclick=()=>viewArchive(b.dataset.detailLink))
    }
    function openEdit(r){
      if(editing)return
      const nextWorld=r?.worldId||w||worlds[0]?.id
      if(!nextWorld){Desk.notify('请先建立一个世界。');return}
      editing=r||Model.create('event','',nextWorld)
      const o=editing,t=o.time||{},knownEra=Years.read(o).time.calendar
      detail.innerHTML=`<div class="detailTop"><small>${r?'编辑事件':'新建事件'}</small><button id="cancelEvent" aria-label="取消编辑">×</button></div><h3>${r?'编辑事件':'新建历史事件'}</h3>
      <form id="eventForm">
      ${r?'':`<label>所属世界<select name="worldId">${options(worlds.map(x=>[x.id,x.name]),nextWorld)}</select></label>`}
      <label>事件名称<input name="name" required value="${esc(o.name)}" placeholder="事件标题"></label>
      ${Years.calendarControl(nextWorld,knownEra||cal)}
      <div class="chronoPair"><label>发生时间<input name="startDate" value="${esc(field(o,'发生时间'))}" placeholder="如：雾纪 12 年"></label><label>结束时间（可选）<input name="endDate" value="${esc(field(o,'结束时间'))}" placeholder="如：雾纪 16 年"></label></div>
      <div class="parseHint" id="parseHint"></div>
      <details><summary>高级：手动序位</summary><div class="chronoPair"><label>起始序位<input type="number" step="any" name="start" value="${esc(t.start??'')}"></label><label>结束序位<input type="number" step="any" name="end" value="${esc(t.end??'')}"></label></div><p>留空时自动识别发生、结束时间；不认识的日期会保留为未定时间。</p></details>
      <div class="chronoPair"><label>事件类型<input name="etype" value="${esc(field(o,'事件类型'))}" placeholder="如：历史事件"></label><label>时间精度<select name="precision">${options(['未指定','确切','约略','不详'].map(x=>[x,x]),t.precision||'未指定')}</select></label></div>
      <label>设定状态<select name="status">${Wiki.statusOptions(o.status||'暂定')}</select></label>
      <label>事件摘要<textarea name="summary" rows="4" placeholder="记录事件的主要内容">${esc(o.summary||'')}</textarea></label>
      <details class="eventRelated"><summary>关联档案（可选） <span id="relatedCount">0</span></summary><input type="search" id="relatedQuery" aria-label="搜索关联档案" placeholder="搜索地点、人物或阵营"><div id="eventRelatedRows"></div></details>
      <div class="formActions"><button class="solid" type="submit">保存事件</button><button type="button" id="cancelEvent2">取消</button></div>
      </form>`
      const form=$('#eventForm'),worldFor=()=>r?.worldId||form.elements.worldId?.value||nextWorld
      Years.bindCalendar(form,worldFor)
      const allowedKinds=['location','character','organization'];let selectedLinks=new Set((o.links||[]).filter(l=>allowedKinds.includes(get(l.target)?.kind)).map(l=>l.target))
      function linkRows(){
       const query=$('#relatedQuery').value.trim().toLocaleLowerCase(),rows=Catalog.all(worldFor()).filter(t=>allowedKinds.includes(t.kind)&&(!query||[t.name,Model.kinds[t.kind],t.kind==='organization'?'阵营':'',t.tags].join(' ').toLocaleLowerCase().includes(query)))
       $('#eventRelatedRows').innerHTML=rows.map(t=>`<label><input type="checkbox" data-related="${t.id}" ${selectedLinks.has(t.id)?'checked':''}><span><small>${esc(t.kind==='organization'?'阵营':Model.kinds[t.kind])}</small>　${esc(t.name)}</span></label>`).join('')||'<p>暂无匹配档案，可稍后关联。</p>'
       $('#relatedCount').textContent=selectedLinks.size
       $('#eventRelatedRows').querySelectorAll('[data-related]').forEach(input=>input.onchange=()=>{if(input.checked)selectedLinks.add(input.dataset.related);else selectedLinks.delete(input.dataset.related);$('#relatedCount').textContent=selectedLinks.size})
      }
      $('#relatedQuery').oninput=linkRows
      form.elements.worldId?.addEventListener('change',()=>{selectedLinks=new Set();linkRows();updateHint()})
      linkRows()
      function draftTimes(){
        const f=new FormData(form),extra=[{name:'发生时间',value:String(f.get('startDate')||'')},{name:'结束时间',value:String(f.get('endDate')||'')}],n=k=>String(f.get(k)||'').trim()===''?null:Number(f.get(k))
        return {extra,time:{calendar:Years.formCalendar(form),precision:f.get('precision'),start:n('start'),end:n('end')}}
      }
      function updateHint(){
        const d=draftTimes(),result=Years.draft(d,worldFor())
        $('#parseHint').textContent=result.hint;$('#parseHint').classList.toggle('parseWarning',!!result.error)
      }
      updateHint();form.oninput=e=>{if(e.target.id==='relatedQuery')return;form.dataset.changed='1';Desk.touch();updateHint()}
      async function cancel(){if(form.dataset.changed&&!(await Desk.confirmBox('放弃未保存的事件修改？')))return;editing=null;Desk.clearTouch();drawDetail()}
      $('#cancelEvent').onclick=cancel;$('#cancelEvent2').onclick=cancel
      form.onsubmit=async e=>{
        e.preventDefault()
        const f=new FormData(form),d=draftTimes(),nextW=r?.worldId||String(f.get('worldId')||nextWorld)
        const result=Years.draft(d,nextW),parsed=result.time
        if(form.elements.calendarChoice.value==='__newEra__'&&!d.time.calendar)return Desk.notify('请填写新纪元名称。')
        if(result.error)return Desk.notify(result.error)
        if(d.time.end!=null&&(parsed.start==null||d.time.end<parsed.start))return Desk.notify('结束序位不能早于起始序位。')
        if(d.extra[1].value.trim()&&parsed.start!=null&&Years.read({extra:[{name:'发生时间',value:d.extra[1].value}]}).time.start!=null&&parsed.end==null&&d.time.end==null)return Desk.notify('请确认结束时间不早于开始。')
        try{
          await Catalog.init(nextW)
          const category=Wiki.paths(nextW).find(([,name])=>name==='历史与纪年')?.[0]||''
          const extra=(o.extra||[]).filter(f=>!['发生时间','结束时间','事件类型'].includes(f.name))
          extra.push(...d.extra,{name:'事件类型',value:String(f.get('etype')||'')})
          const links=(o.links||[]).filter(l=>!allowedKinds.includes(get(l.target)?.kind)||selectedLinks.has(l.target))
          for(const target of selectedLinks)if(!links.some(l=>l.target===target))links.push({target,label:''})
          const next={...o,worldId:nextW,name:String(f.get('name')||'').trim(),summary:String(f.get('summary')||'').trim(),categoryId:o.categoryId||category,status:f.get('status'),extra,links,time:{...d.time,calendar:parsed.calendar}}
          if(!next.name)return Desk.notify('请输入事件名称。')
          /* Preserve free-form dates, and materialize an inferred start only when an explicit end override requires it. */
          if(next.time.end!=null&&next.time.start==null)next.time.start=parsed.start
          await Archive.save(next);refresh()
          const state=snapshot();state.selected=next.id;state.panelTop=0
          if(state.cal&&state.cal!==next.time.calendar)state.cal=next.time.calendar
          chronology(w,state)
        }catch(err){failure(err)}
      }
    }
    function draw(){
      const items=filtered(),sections=new Map()
      $('#yearCount').textContent=items.length+' 个事件 · '+items.filter(o=>o.time.start==null).length+' 个未定时间'
      for(const r of items){const key=JSON.stringify([r.worldId,r.time.calendar]);if(!sections.has(key))sections.set(key,[]);sections.get(key).push(r)}
      if(selected&&!items.some(x=>x.id===selected))selected=items[0]?.id||''
      const button=o=>`<button type="button" data-event="${o.id}" aria-current="${selected===o.id}" title="${esc(o.name)} · ${range(o)}"><small>${range(o)}</small><strong>${esc(o.name)}</strong></button>`
      target.innerHTML=!items.length?'<div class="chronoEmpty"><h3>'+(events.length?'没有符合当前纪年的事件':'暂无历史事件')+'</h3><p>建立事件或选择其他纪年体系。</p><button type="button" class="solid" id="emptyEvent">＋ 新建事件</button></div>':[...sections.values()].map(group=>{
        const dated=group.filter(o=>o.time.start!=null),unknown=group.filter(o=>o.time.start==null)
        const lo=dated[0]?.time.start??0,hi=dated.reduce((n,o)=>Math.max(n,o.time.end??o.time.start),lo),span=hi-lo
        const width=Math.max(240,zoom*Math.max(650,target.clientWidth-200,Math.min(12000,Math.max(span*8,dated.length*92))))
        const {ticks,at,rows,count}=Years.place(dated,width,178)
        const head=`<div class="epoch chronoEpoch"><div><small>${esc(get(group[0].worldId)?.name||'')}</small><h3>${esc(group[0].time.calendar||'未指定纪元 · 时间序位')}</h3></div><div><small>${group.length} 个事件</small><button class="renameEra uiIcon" title="修改纪元" aria-label="修改纪元">${UIIcons.svg("edit")}</button></div></div>`
        if(list)return head+'<div class="chronoRows">'+group.map(button).join('')+'</div>'
        let last=-Infinity
        const marks=ticks.map(t=>{const x=at(t)*width,show=x-last>60||t===ticks.at(-1),label=show&&(t===ticks.at(-1)||width-x>60);if(label)last=x;return `<span class="yearline" style="left:${at(t)*100}%"><small>${label?fmt(t):''}</small></span>`}).join('')
        const lines=rows.map(({o,left,right,lane})=>`<div class="moment ${o.time.end!=null&&right>left?'interval':''} ${selected===o.id?'picked':''}" style="top:${lane*74}px;left:${left*100}%;width:${(right-left)*100}%">${button(o)}</div>`).join('')
        return head+(dated.length?`<div class="yearScroll" data-lo="${ticks[0]}" data-hi="${ticks.at(-1)}"><div class="yearAxis" style="width:${width}px">${marks}<div class="ticks"></div><div class="timeRow" style="height:${count*74+28}px">${lines}</div></div></div>`:'')+(unknown.length?'<div class="unknownYears"><h4>◇ 未定时间</h4>'+unknown.map(button).join('')+'</div>':'')
      }).join('')
      target.querySelectorAll('[data-event]').forEach(b=>b.onclick=()=>chosen(b.dataset.event))
      $('#emptyEvent')?.addEventListener('click',()=>openEdit(null))
      target.querySelectorAll('.renameEra').forEach((button,i)=>button.onclick=async()=>{
        if(editing)return
        const group=[...sections.values()][i],name=await Desk.confirmBox('修改本世界该组 '+group.length+' 个事件的纪元名称，时间序位和原文保留。',group[0].time.calendar,'修改纪元')
        if(!name?.trim())return
        try{await Archive.batch(group.map(o=>{const r=get(o.id);return {...r,time:{precision:'未指定',start:null,end:null,...r.time,calendar:name.trim()},updatedAt:new Date().toISOString()}}));refresh();chronology(w,{...snapshot(),cal:name.trim()})}catch(e){failure(e)}
      })
      target.querySelectorAll('.yearScroll').forEach(el=>{
        let drag,moved=false
        el.onpointerdown=e=>{if(e.pointerType==='mouse'&&e.button===0&&!e.target.closest('button')){drag=[e.clientX,el.scrollLeft];moved=false}}
        el.onpointermove=e=>{if(!drag)return;const delta=e.clientX-drag[0];if(Math.abs(delta)>4){moved=true;el.setPointerCapture(e.pointerId)}if(moved)el.scrollLeft=drag[1]-delta}
        el.onpointerup=el.onpointercancel=el.onpointerleave=()=>{drag=null}
      })
      $('#timelineMode').setAttribute('aria-pressed',String(!list));$('#listMode').setAttribute('aria-pressed',String(list));$('.chronoControls').hidden=list;$('.chronoHint').textContent=list?'点击事件查看详情':'拖动时间轴浏览 · 点击事件查看详情';$('#zoomYears').disabled=list;$('#percent').textContent=Math.round(zoom*100)+'%'
      drawDetail()
    }
    $('#calendarYears').onchange=e=>{cal=e.target.value;draw()}
    $('#timelineMode').onclick=()=>{list=false;draw()};$('#listMode').onclick=()=>{list=true;draw()}
    $('#addEvent').onclick=()=>openEdit(null)
    $('#zoomYears').oninput=e=>{const old=zoom,offsets=[...target.querySelectorAll('.yearScroll')].map(el=>el.scrollLeft);zoom=+e.target.value;draw();target.querySelectorAll('.yearScroll').forEach((el,i)=>el.scrollLeft=(offsets[i]||0)*zoom/old)}
    $('#jumpYear').onclick=()=>{
      const value=$('#toYear').value.trim(),year=Years.read({extra:[{name:'发生时间',value}]}).time.start
      if(year==null)return Desk.notify('请输入有效年份，例如 −30（输入 -30）或雾纪 57 年。')
      if(list){list=false;draw()}
      target.querySelectorAll('.cursorYear').forEach(el=>el.remove())
      const charts=[...target.querySelectorAll('.yearScroll')].filter(el=>year>=+el.dataset.lo&&year<=+el.dataset.hi)
      if(!charts.length)return Desk.notify('年份超出当前事件范围。')
      charts.forEach(el=>{const axis=el.firstElementChild,x=Years.scale([+el.dataset.lo,+el.dataset.hi])(year)*axis.offsetWidth,line=document.createElement('span');line.className='cursorYear';line.style.left=x+'px';line.textContent=fmt(year);axis.append(line);el.scrollLeft=x+28-el.clientWidth/2});charts[0].scrollIntoView({block:'nearest'})
    }
    $('#toYear').onkeydown=e=>{if(e.key==='Enter')$('#jumpYear').click()}
    draw();target.querySelectorAll('.yearScroll').forEach((el,i)=>el.scrollLeft=prior.scrolls?.[i]||0);panel.scrollTop=prior.panelTop||0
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
<g stroke="#111" fill="none" stroke-width=".7"><path d="M250 168V468M210 318h80"/><circle cx="250" cy="318" r="33" stroke-dasharray="1 3"/><circle cx="250" cy="318" r="21" fill="#090909"/><ellipse cx="250" cy="318" rx="38" ry="9" transform="rotate(-32 250 318)" stroke="#888"/><circle cx="250" cy="382" r="3" fill="#111"/></g></svg></div><div><small>MANUSCRIPT　/　${pad(chapters.length)}</small><h2 class="displayTitleFixed">故事编纂</h2>
    <button class="solid" onclick="Desk.create('chapter')">＋ 新建章节</button>　${wordButton}<div class="rule"></div></div></div>`)
    const create=Chapters.index(root,w,write)
    bindWord(root,(doc,name,photos)=>create({doc,name,photos}))
  }
  function chapter(c){
    const root=mount(`<div class="bar"><button data-chapter-back onclick="Desk.route(6,'${c.worldId}')">← 故事编纂</button><button class="uiIcon" title="导出文档" aria-label="导出文档" onclick="Documents.open(Catalog.get('${c.id}'))">${UIIcons.svg("download")}</button><button id="dropChapter">删除</button><button class="solid" data-edit-chapter>编辑</button></div>
      <article class="manuscript"><small>CHAPTER　${pad(c.order)}　/　${esc(get(c.parentId)?.name||'主线')}</small><h2 class="displayTitleDynamic">${esc(c.name)}</h2><small class="wordCount"></small><div class="storyText"></div></article>`)
    const ed=Wiki.renderWriter(root.querySelector(".storyText"),{...c,doc:storyDoc(c)})
    const follow=id=>Desk.follow(id)
    Manuscript.setup(root,ed,c,false,follow)
    Chapters.outline(root,ed,c,null,follow)
    root.querySelector('[data-edit-chapter]').onclick=()=>write(c,c.worldId,null,null,root.previousView)
    root.querySelector('#dropChapter').onclick=async()=>{if(await Desk.confirmBox('删除章节？子章节将暂时显示为主线。')){await Archive.save({...c,deleted:true});refresh();narrative(c.worldId)}}
  }
  function write(record,w,imported,draft,prior){
    Desk.context(6,w)
    const c=draft?structuredClone(draft.record):record?structuredClone(record):{...Model.create('chapter','',w),...imported}
    c.photos??=[]
    const parents=Desk.all('chapter',w).filter(x=>{for(let y=x;y;y=get(y.parentId))if(y.id===c.id)return false;return true})
    const root=mount(`<form class="manuscript"><div class="bar"><h3>${record?'编辑':'新建'}章节</h3><small>CTRL + S</small><button class="solid">保存章节</button></div>
    <input required name="name" aria-label="标题" placeholder="章节标题" value="${esc(c.name)}"><div class="pair"><label>排列序号<input type="number" min="1" name="order" required value="${c.order||parents.length+1}"></label><label>所属分支<select name="parentId">${options([['','主线'],...parents.map(x=>[x.id,'支线 · '+x.name])],c.parentId)}</select></label></div>
    <div class="bar storyTools"><small class="wordCount"></small>${wordButton}<small>.docx · 追加至文末</small></div>
    ${Manuscript.tools}<div class="storyText"></div></form>`)
    const f=root.querySelector('form.manuscript')
    const picker=Manuscript.referencePicker(root,c)
    const ed=Wiki.renderWriter(f.querySelector('.storyText'),{...c,doc:storyDoc(c)},{editable:true,change:(editor,dirty)=>{if(dirty)Desk.touch();picker.change(editor)},keys:picker.keys})
    ed.view.dom.setAttribute('aria-label','章节正文')
    const fingerprint=()=>JSON.stringify({fields:Object.fromEntries(new FormData(f)),doc:ed.getJSON(),links:c.links||[],photos:c.photos.map(p=>p.id)})
    let initial
    const follow=(id,selection)=>{
      // Reopen the in-memory draft rather than silently saving it or discarding it.
      const snapshot={record:{...structuredClone(c),...Object.fromEntries(new FormData(f)),order:+f.elements.order.value,doc:ed.getJSON()},selection:selection||{from:ed.state.selection.from,to:ed.state.selection.to},top:panel.scrollTop,immersive:!!root.querySelector('.writingFocus'),dirty:!!(draft?.dirty||imported?.doc||fingerprint()!==initial)}
      Desk.follow(id,()=>write(record,w,null,snapshot,prior),f.elements.name.value.trim()||'章节草稿')
    }
    Manuscript.setup(root,ed,c,true,follow)
    Chapters.meta(f,c)
    Chapters.outline(root,ed,c,save,follow)
    initial=fingerprint()
    if(prior)Desk.bindBack(prior.fn,prior.label)
    if(imported?.doc||draft?.dirty)Desk.touch()
    if(draft){
      ed.commands.setTextSelection(draft.selection)
      if(draft.immersive)root.querySelector('[data-writing-focus]')?.click()
      requestAnimationFrame(()=>{ed.view.focus();ed.commands.setTextSelection(draft.selection);panel.scrollTop=draft.top})
    }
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
      if(entry.storyFont!=='zhaohua')delete entry.storyFont
      const changed=[entry]
      if(record&&record.workId!==entry.workId){
       const move=id=>Desk.all('chapter',w).filter(x=>x.parentId===id).forEach(x=>{changed.push({...x,workId:entry.workId});move(x.id)})
       move(entry.id)
       if(changed.length>1&&!await Desk.confirmBox('同时将 '+(changed.length-1)+' 个支线章节移入此作品？'))return false
      }
      await Archive.batch(changed.map(x=>({...x,updatedAt:new Date().toISOString()})));refresh();return true
     }catch(err){failure(err);return false}finally{saving=false}
    }
    f.onsubmit=async e=>{e.preventDefault();if(await save()){Desk.visit(c.id);if(prior)Desk.bindBack(prior.fn,prior.label)}}

  }
  return {journal,relations,chronology,narrative,chapter,write}
})()
