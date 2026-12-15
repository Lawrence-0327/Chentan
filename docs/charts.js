const Charts=(()=>{
  const {mount,options}=Characters
  const get=Catalog.get
  const empty=(k,text)=>`<div class="vacant"><small>＋　00 / 00</small><h3>${text}</h3><button class="solid" onclick="Desk.create('${k}')">＋ 新建${Model.kinds[k]}</button></div>`
  function journal(){
    const rows=Archive.active().filter(Catalog.isPage)
    const root=mount(`<div class="bar"><h2>设定百科</h2><button class="solid" onclick="Desk.create('entry')">＋ 新建词条</button></div>
      <div class="atlas"><div class="tree"><h3>分卷目录</h3>${worlds.map(w=>`<button class="item" onclick="Desk.route(3,'${w.id}')"><small>${w.displayNumber}</small>${esc(w.name)} ↗</button>`).join('')}</div>
      <div class="results"><div class="bar controls"><input id="lookup" placeholder="检索全部世界"><select>${options([['','全部类型'],...Wiki.names(Catalog.kinds)],'')}</select><select>${options([['','全部状态'],...Catalog.statuses.map(s=>[s,s])],'')}</select></div><div id="journalRows"></div></div></div>`)
    panel.classList.add("wiki")
    const [input,k,s]=root.querySelectorAll('input,select')
    function draw(){
      root.querySelector('#journalRows').innerHTML=rows.filter(x=>(!k.value||k.value===x.kind)&&(!s.value||s.value===x.status)&&Catalog.match(x,input.value)).map((x,i)=>`<button class="result" onclick="Desk.visit('${x.id}')"><small>VOL. ${get(x.worldId).displayNumber}　／　${Model.kinds[x.kind]} – ${pad(i+1)}　${esc(get(x.worldId).name)}</small><span>${esc(x.status)}</span><strong>${esc(x.name)}</strong><div>${esc(x.summary||x.body.slice(0,110))}</div></button>`).join('')||empty('entry','尚无匹配的文献')
    }
    root.oninput=draw;draw()
  }
  function relations(w){
    const rows=Desk.all('character',w)
    const root=mount(`<div class="bar"><h2>人物关系</h2><select aria-label="定位人物">${options([['','全部人物'],...rows.map(x=>[x.id,x.name])],'')}</select>
    <button data-z="-1">−</button><button data-z="0">复位</button><button data-z="1">＋</button><button class="solid" id="bond">编辑关系</button></div>
    <div class="network"><svg viewBox="0 0 1100 560" id="network"><g></g></svg></div><div id="edgeList"></div>`)
    const svg=root.querySelector('#network'),g=svg.firstElementChild,pick=root.querySelector('select')
    const pos=rows.map((r,i)=>{
      const ring=Math.floor(i/8),a=i*2*Math.PI/Math.min(8,rows.length)+.36+ring*.35
      return {x:550+(rows.length===1?0:370+ring*135)*Math.cos(a),y:280+(192+ring*120)*Math.sin(a)}
    })
    let z=1,dx=0,dy=0,drag
    const reset=()=>{z=1/(1+.48*Math.floor(Math.max(0,rows.length-1)/8));dx=dy=0;move()}
    const move=()=>g.setAttribute('transform',`translate(${550+dx} ${280+dy}) scale(${z}) translate(-550 -280)`)
    function zoom(n){z=Math.max(.04,Math.min(5,z*Math.pow(1.22,n)));move()}
    function draw(){
      const edges=[]
      rows.forEach((r,i)=>rows.forEach((s,j)=>{
        if(i!==j&&Characters.refs(r,s.id))edges.push({i,j,name:r.relations?.find(x=>x.target===s.id)?.name||'关联'})
      }))
      const visible=edges.filter(e=>!pick.value||[rows[e.i].id,rows[e.j].id].includes(pick.value))
      let out='<g stroke-width=".55" opacity=".4"><ellipse cx="550" cy="280" rx="470" ry="188" transform="rotate(-13 550 280)"/><ellipse cx="550" cy="280" rx="393" ry="230" transform="rotate(18 550 280)"/><path d="M0 280H1100M550 0V560"/></g>'
      for(const {i,j,name} of visible){
        const a=pos[i],b=pos[j],x=(a.x+b.x)/2,y=(a.y+b.y)/2+(i<j?-52:52)
        out+=`<path d="M${a.x} ${a.y}Q${x} ${y} ${b.x} ${b.y}"/><text x="${x}" y="${(y+(a.y+b.y)/2)/2-6}">${esc(name)}</text>`
      }
      rows.forEach((r,i)=>{
        const {x,y}=pos[i],p=Studio.main(r)
        let src=''
        if(p){src=URL.createObjectURL(p.blob);urls.push(src)}
        out+=`<g data-person="${r.id}" transform="translate(${x} ${y})"><circle r="${r.id===pick.value?48:40}" fill="#090909"/><clipPath id="crop${i}"><circle r="33"/></clipPath>${p?`<image href="${src}" clip-path="url(#crop${i})" x="-34" y="-34" width="68" height="68" preserveAspectRatio="xMidYMin slice"/>`:`<circle r="31" stroke-dasharray="1 4"/><text y="6">${esc(r.name.slice(0,1))}</text>`}<text y="65">${esc(r.name)}</text></g>`
      })
      g.innerHTML=out
      root.querySelector('#edgeList').innerHTML=visible.map(({i,j,name})=>`<button class="item" onclick="Desk.visit('${rows[i].id}')">${esc(rows[i].name)}　→　${esc(rows[j].name)}　 /　${esc(name)}</button>`).join('')||'<p>选择人物，打开「编辑关系」建立关联。</p>'
    }
    root.querySelector('#bond').onclick=async()=>{
      const r=get(pick.value)||rows[0]
      if(!r)return Desk.create('character',w)
      Editor.open(r,r.worldId);panel.querySelectorAll('#tabs button')[4].click()
    }
    if(!rows.length){svg.parentElement.innerHTML=empty('character','尚未记录人物');return}
    pick.onchange=()=>{draw();const p=pos[rows.indexOf(get(pick.value))];if(!p)return reset();dx=(550-p.x)*z;dy=(280-p.y)*z;move()}
    root.querySelectorAll('[data-z]').forEach(b=>b.onclick=()=>+b.dataset.z?zoom(+b.dataset.z):reset())
    svg.onwheel=e=>{e.preventDefault();zoom(-Math.sign(e.deltaY))}
    svg.onpointerdown=e=>{drag=[e.clientX,e.clientY,dx,dy,e.target.closest('[data-person]')?.dataset.person];svg.setPointerCapture(e.pointerId)}
    svg.onpointermove=e=>{if(drag){const k=1100/svg.clientWidth;dx=drag[2]+(e.clientX-drag[0])*k;dy=drag[3]+(e.clientY-drag[1])*k;move()}}
    svg.onpointerup=e=>{if(drag?.[4]&&Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<5)Desk.visit(drag[4]);drag=null}
    svg.onpointercancel=()=>drag=null
    draw();reset()
  }
  function chronology(w){
    const events=Desk.all('event',w).sort((a,b)=>(a.time?.start??Infinity)-(b.time?.start??Infinity)||a.createdAt.localeCompare(b.createdAt))
    const calendar=[...new Set(events.map(x=>x.time?.calendar).filter(Boolean))]
    const root=mount(`<div class="bar"><h2>历史纪年</h2><select aria-label="纪年体系">${options([['','全部纪年'],...calendar.map(x=>[x,x])],'')}</select>
    ${w?`<button onclick="Collections.open('${w}','event')">列表管理</button>`:''}<button class="solid" onclick="Desk.create('event')">＋ 新建事件</button></div><div class="chronos"></div>`)
    const draw=()=>{
      const cal=root.querySelector('select').value,items=events.filter(x=>!cal||x.time?.calendar===cal)
      const has=(p,x)=>Characters.refs(p,x.id)||Characters.refs(x,p.id)
      const cast=Desk.all('character',w).filter(p=>items.some(x=>has(p,x)))
      root.querySelector('.chronos').innerHTML=!items.length?empty('event','时间轴尚无事件'):`<div class="axis" style="--cols:${items.length}"><div class="ticks"></div>
       <div class="lane events"><small>CHRONOLOGY<br>事件序位</small>${items.map((x,i)=>`<button onclick="Desk.visit('${x.id}')"><small>${esc(x.time?.calendar)}　${esc(x.time?.start??'未定位')}</small><strong>${esc(x.name)}</strong>${esc(x.extra?.find(f=>f.name==='发生时间')?.value||get(x.worldId).name)}</button>`).join('')}</div>
       ${cast.map(p=>`<div class="lane"><button onclick="Desk.visit('${p.id}')">${esc(p.name)} ↗</button>${items.map(x=>has(p,x)?`<button title="${esc(x.name)}" onclick="Desk.visit('${x.id}')">●</button>`:'<span></span>').join('')}</div>`).join('')}</div>`
    }
    root.onchange=draw;draw()
  }
  const order=(a,b)=>a.order-b.order
  function narrative(w){
    const chapters=Desk.all('chapter',w).sort(order)
    Desk.context(6,w)
    function branch(id,depth=0){
      return chapters.filter(c=>(get(c.parentId)?.id||'')===id).map(c=>`<button class="item" style="padding-left:${depth*21}px" onclick="Desk.visit('${c.id}')"><small>${depth?'└ 支线':'主线'}　${pad(c.order)}　/　${esc(get(c.worldId).name)}</small>${esc(c.name)}<small>　${c.body.length} 字</small></button>${branch(c.id,depth+1)}`).join('')
    }
    mount(`<div class="story"><div class="portal"><svg viewBox="0 0 500 600" preserveAspectRatio="none" aria-hidden="true">
<rect y="468" width="500" height="132" fill="#090909"/>
<g stroke="#999" stroke-width=".65">${Array.from({length:19},(_,i)=>'<path d="M'+(250+(i-9)*8)+' 468 L'+(250+(i-9)*88)+' 600"/>').join('')}
${[470,476,485,500,524,562,599].map(y=>'<path d="M0 '+y+'h500"/>').join('')}</g>
<g stroke="#111" fill="none" stroke-width=".7"><path d="M250 168V468M210 318h80"/><circle cx="250" cy="318" r="33" stroke-dasharray="1 3"/><circle cx="250" cy="318" r="21" fill="#090909"/><ellipse cx="250" cy="318" rx="38" ry="9" transform="rotate(-32 250 318)" stroke="#888"/><circle cx="250" cy="382" r="3" fill="#111"/></g></svg></div><div><small>MANUSCRIPT　/　${pad(chapters.length)}</small><h2>故事编纂</h2>
    <button class="solid" onclick="Desk.create('chapter')">＋ 新建章节</button><div class="rule">${branch('')||'<p>从第一章开始，或为已有章节建立支线。</p>'}</div></div></div>`)
  }
  function chapter(c){
    const root=mount(`<div class="bar"><button onclick="Desk.route(6,'${c.worldId}')">← 故事编纂</button><button onclick="Documents.open(Catalog.get('${c.id}'))">导出文档</button><button id="dropChapter">删除</button><button class="solid" onclick="Charts.write(Catalog.get('${c.id}'),'${c.worldId}')">编辑</button></div>
      <article class="manuscript"><small>CHAPTER　${pad(c.order)}　/　${esc(get(c.parentId)?.name||'主线')}</small><h2>${esc(c.name)}</h2><p>${esc(c.body)}</p></article>`)
    root.querySelector('#dropChapter').onclick=async()=>{if(await Desk.confirmBox('删除章节？子章节将暂时显示为主线。')){await Archive.save({...c,deleted:true});refresh();narrative(c.worldId)}}
  }
  function write(record,w){
    Desk.context(6,w)
    const c=record||Model.create('chapter','',w)
    const parents=Desk.all('chapter',w).filter(x=>{for(let y=x;y;y=get(y.parentId))if(y.id===c.id)return false;return true})
    const root=mount(`<form class="manuscript"><div class="bar"><h3>${record?'编辑':'新建'}章节</h3><small>CTRL + S</small><button class="solid">保存章节</button></div>
    <input required name="name" aria-label="标题" placeholder="章节标题" value="${esc(c.name)}"><div class="pair"><label>排列序号<input type="number" min="1" name="order" required value="${c.order||parents.length+1}"></label><label>所属分支<select name="parentId">${options([['','主线'],...parents.map(x=>[x.id,'支线 · '+x.name])],c.parentId)}</select></label></div>
    <textarea name="body" placeholder="正文">${esc(c.body)}</textarea></form>`)
    const f=root.querySelector('form')
    f.onkeydown=e=>{if((e.metaKey||e.ctrlKey)&&e.key==='s'){e.preventDefault();f.requestSubmit()}}
    f.onsubmit=async e=>{e.preventDefault();const values=Object.fromEntries(new FormData(f));try{await Archive.save({...c,...values,order:+values.order});refresh();Desk.visit(c.id)}catch(err){failure(err)}}
  }
  return {journal,relations,chronology,narrative,chapter,write}
})()
