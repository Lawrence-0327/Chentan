const Collections=(()=>{
  const types={
    location:['地理与地点','地点类型','所属地区','GEOGRAPHY'],
    organization:['组织与势力','组织类型','所属国家','ORGANIZATIONS'],
    event:['历史事件','事件类型','发生时间','CHRONOLOGY']
  }
  const value=(r,key)=>r.extra?.find(x=>x.name===key)?.value?.trim()||''
  function shortcuts(w){
    return '<div class="moduleLinks">'+Object.entries(types).map(([k,[name]],i)=>`<button type="button" onclick="Collections.open('${w.id}','${k}')"><small>0${i+4}</small>${name}<small>${pad(Catalog.all(w.id).filter(r=>r.kind===k).length)}　↗</small></button>`).join('')+'</div>'
  }
  function describe(r){
    const p=r.position,t=r.kind==='event'?Years.read(r).time:r.time
    if(p)return [p.map,p.x==null?'':`X ${p.x}%　Y ${p.y}%`].filter(Boolean).join('　')
    if(t)return [t.calendar,t.precision,t.start!=null?'序位 '+t.start+(t.end!=null?' — '+t.end:''):''].filter(Boolean).join('　')
    return ''
  }
  async function open(w,kind){
    try{await Catalog.init(w)}catch(e){return failure(e)}
    const [title,type,scope,en]=types[kind]
    const state={sort:kind==='event'?'time':'updated'}
    function list(){
      Desk.context(kind==='event'?5:3,w)
      const rows=Archive.all().filter(r=>r.worldId===w&&r.kind===kind&&r.deleted===!!state.trash)
      const connected=(r,t)=>Characters.refs(r,t.id)||Characters.refs(t,r.id)
      const members=Catalog.all(w).filter(t=>t.kind==='character'&&rows.some(r=>connected(r,t)))
      const choices=(label,arr,k)=>{
        const values=[...new Set(arr.filter(Boolean))]
        if(!values.includes(state[k]))state[k]=''
        return Characters.options([['',label],...values.map(x=>[x,x])],state[k])
      }
      const group=r=>kind==='event'?Years.read(r).time.calendar:kind==='location'?r.position?.map:value(r,scope)
      if(!members.some(t=>t.id===state.person))state.person=''
      const root=Wiki.start(`<div class="bar"><button data-b="world">← ${esc(Catalog.get(w).name)}</button>
        <button title="世界舆图" onclick="Atlas.open('${w}')">世界舆图</button>${state.trash?'<button data-b="trash">← 返回档案</button>':`<button class="uiIcon" data-b="trash" title="回收站" aria-label="回收站">${UIIcons.svg('trash')}</button>`}
        <button class="solid" data-b="create">＋ 新建${Model.kinds[kind]}</button></div>
        <div class="collectionTitle"><h2 class="displayTitleFixed">${title}</h2><small>${en}　/　<span id="total"></span></small></div>
        <div class="collectionFilters"><input type="search" aria-label="检索档案" placeholder="搜索名称、标签或正文…" value="${esc(state.q)}">
        <select data-k="type" aria-label="类型">${choices(type,rows.map(r=>value(r,type)),'type')}</select>
        <select data-k="group" aria-label="分组">${choices(kind==='event'?'全部纪年':kind==='location'?'全部地图':scope,rows.map(group),'group')}</select>
        <select data-k="person" aria-label="关联人物">${Characters.options([['','关联人物'],...members.map(t=>[t.id,t.name])],state.person)}</select>
        <select data-k="sort" aria-label="排序">${Characters.options([...(kind==='event'?[['time','时间顺序']]:[]),['updated','最近修改'],['name','名称排序']],state.sort)}</select></div>
        <div id="register"></div>`)
      const photos=new Map()
      function thumb(r){
        const blob=Studio.cover(r)||r.photos?.[0]?.blob
        if(!blob)return `<span class="symbol">${kind==='location'?'⌖':kind==='organization'?'◎':'◷'}</span>`
        if(!photos.has(r.id)){const src=URL.createObjectURL(blob);photos.set(r.id,src);urls.push(src)}
        return `<img src="${photos.get(r.id)}" alt="">`
      }
      function draw(){
        const filtered=rows.filter(r=>(!state.type||value(r,type)===state.type)&&(!state.group||group(r)===state.group)&&
          (!state.person||connected(r,Catalog.get(state.person)))&&Catalog.match(r,state.q||''))
        filtered.sort((a,b)=>{
          if(state.sort==='name')return a.name.localeCompare(b.name,'zh')
          if(state.sort==='time'){
            const delta=(a.time?.start??Infinity)-(b.time?.start??Infinity)
            if(delta)return delta
          }
          return b.updatedAt.localeCompare(a.updatedAt)
        })
        root.querySelector('#total').textContent=pad(filtered.length)+' / '+pad(rows.length)
        root.querySelector('#register').innerHTML=filtered.map((r,i)=>{
          const badge=kind==='event'?[value(r,scope),value(r,'结束时间')].filter(Boolean).join(' — '):value(r,scope)
          return `<button class="registerRow" data-id="${r.id}"><small>${pad(i+1)}</small>${thumb(r)}
          <span><small>${esc(value(r,type)||Model.kinds[kind])}　/　${esc(r.status)}</small><strong>${esc(r.name)}</strong>${esc(badge)}</span>
          <span>${esc(describe(r))}<small>关联人物　${pad(members.filter(t=>connected(r,t)).length)}</small></span>
          <span>${state.trash?'恢复':'↗'}</span></button>`
        }).join('')||'<div class="vacant"><small>＋　 00 / 00</small><h3>暂无匹配的档案</h3></div>'
      }
      draw()
      if(!state.trash)archiveShortcuts(root.querySelector('#register'),()=>list())
      root.querySelector('input').oninput=e=>{state.q=e.target.value;draw()}
      root.onchange=e=>{if(e.target.dataset.k){state[e.target.dataset.k]=e.target.value;draw()}}
      root.onclick=async e=>{
        const d=e.target.closest('button')?.dataset
        if(!d)return
        if(d.b==='world')return detail(0,worlds.findIndex(x=>x.id===w))
        if(d.b==='trash'){Object.assign(state,{trash:!state.trash,q:'',type:'',person:'',group:''});return list()}
        if(d.b==='create')return Compose.edit(null,w,'',kind,list)
        if(d.id){
          const r=rows.find(x=>x.id===d.id)
          if(!state.trash)return Wiki.read(r,list)
          if(await Desk.confirmBox('恢复「'+r.name+'」及现有引用？'))try{await Archive.save({...r,deleted:false});refresh();list()}catch(err){failure(err)}
        }
      }
    }
    list()
  }
  function metadata(r){
    if(r.kind==='location')return `<h3>地图定位</h3><p>左上角为原点，向右、向下递增。坐标为地图宽高的百分比。</p>
      <div class="metaRow"><label>地图标识<input name="map" placeholder="如：北境全图" value="${esc(r.position?.map)}"></label>
      ${['x','y'].map(k=>`<label>${k.toUpperCase()}（0–100）<input name="${k}" type="number" min="0" max="100" step="any" value="${esc(r.position?.[k])}"></label>`).join('')}</div>`
    if(r.kind==='event')return `<h3>时间轴定位</h3><p>上方发生与结束时间可自由填写。用可选的数字序位排列先后，支持负数、小数和区间。</p>
      <div class="pair">${Years.calendarControl(r.worldId,Years.read(r).time.calendar)}
      <label>时间精度<select name="precision">${Characters.options(['未指定','确切','约略','不详'].map(v=>[v,v]),r.time?.precision)}</select></label>
      </div><details><summary>高级：手动时间序位</summary><div class="pair">${['start','end'].map(k=>`<label>${k==='start'?'起始':'结束'}序位<input name="${k}" type="number" step="any" value="${esc(r.time?.[k])}"></label>`).join('')}</div></details>`
    return ''
  }
  function apply(r,f){
    const num=k=>f.get(k)===''?null:Number(f.get(k))
    delete r.position;delete r.time
    if(r.kind==='location')r.position={map:f.get('map').trim(),x:num('x'),y:num('y')}
    if(r.kind==='event'){
      const choice=f.get('calendarChoice'),calendar=choice==='__newEra__'?String(f.get('calendar')||'').trim():String(choice||'').trim()
      if(choice==='__newEra__'&&!calendar)throw Error('请填写新纪元名称。')
      r.time={calendar,precision:f.get('precision')||'未指定',start:num('start'),end:num('end')}
      const result=Years.draft(r,r.worldId)
      if(result.error)throw Error(result.error)
      r.time.calendar=result.time.calendar
      if(r.time.end!=null&&r.time.start==null)r.time.start=result.time.start
    }
    validate(r)
  }
  function validate(r){
    const p=r.position,t=r.time
    if(p&&(r.kind!=='location'||typeof p.map!=='string'||!(p.x===null&&p.y===null||[p.x,p.y].every(v=>Number.isFinite(v)&&v>=0&&v<=100))))throw Error('请成对填写 0 到 100 之间的地图坐标。')
    if(t&&(r.kind!=='event'||typeof t.calendar!=='string'||!['未指定','确切','约略','不详'].includes(t.precision)||![t.start,t.end].every(v=>v===null||Number.isFinite(v))||t.end!=null&&(t.start==null||t.end<t.start)))throw Error('请检查时间序位，结束序位不能早于起始序位。')
  }
  return {types,shortcuts,open,describe,metadata,apply,validate}
})()
