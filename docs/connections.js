// One stored edge per association. Edits to the opposite endpoint are staged until save.
const Connections=(()=>{
  const presets={
    'character/location':['出生地','居住地','活动地点','守护者'],
    'character/organization':['负责人','成员','创始人','前成员'],
    'character/event':['参与者','发起者','见证者','受影响人物'],
    'location/organization':['驻地','控制区域','合作据点'],
    'event/location':['发生地点','影响区域'],
    'event/organization':['涉及组织','主导势力'],
    'organization/organization':['敌对','合作','隶属'],
    'event/event':['前因','后续','同期'],
    'location/location':['邻接','上级地区','下级地区']
  }
  function begin(r){
    r.links??=[]
    const changes=new Map()
    const sources=()=>Catalog.targets(r).filter(x=>x.links?.some(l=>l.target===r.id))
    const inbound=()=>sources().flatMap(x=>(changes.get(x.id)||x.links).flatMap((l,i)=>l.target===r.id?[{source:x,i,l}]:[]))
    function mount(box,mark){
      const candidates=Catalog.targets(r).filter(t=>r.kind!=='character'||Catalog.isPage(t))
      const label=t=>t?Model.kinds[t.kind]+' · '+t.name+' / '+t.id.slice(0,5):'已删除'
      box.innerHTML=`<h3>关联档案</h3><div id="assigned"></div>
        <div class="pair"><select id="target" aria-label="关联目标">${Characters.options([['','选择同世界档案'],...candidates.map(t=>[t.id,label(t)])],'')}</select>
        <input id="role" list="roleList" aria-label="关系说明" placeholder="选择或填写关系说明"><datalist id="roleList"></datalist></div>
        <button type="button" id="connect">＋ 添加关联</button><small class="edgeNote">在任一端修改，保存后双方同步。</small>`
      const find=s=>box.querySelector(s), target=find('#target'),role=find('#role'),assigned=find('#assigned')
      target.onchange=()=>{
        const obj=Catalog.get(target.value)
        const key=[r.kind,obj?.kind].sort().join('/')
        const choices=presets[key]||['相关档案']
        find('#roleList').innerHTML=choices.map(v=>`<option value="${v}"></option>`).join('')
        role.placeholder='例如：'+choices.join('、')
      }
      function draw(){
        const edges=[...r.links.map((l,i)=>({l,i})),...inbound()]
        assigned.innerHTML=edges.map(({l,source},i)=>`<div class="edge"><span>${source?'←':'→'} ${esc(label(source||Catalog.get(l.target)))}</span>
          <input aria-label="修改关系说明" data-edge="${i}" value="${esc(l.label)}" placeholder="关系说明"><button type="button" data-remove="${i}">解除</button></div>`).join('')
        function list(source){
          if(!source)return r.links
          if(!changes.has(source.id))changes.set(source.id,structuredClone(source.links))
          return changes.get(source.id)
        }
        assigned.oninput=e=>{
          const {i,source}=edges[e.target.dataset.edge]
          list(source)[i].label=e.target.value;mark()
        }
        assigned.onclick=e=>{
          if(e.target.dataset.remove===undefined)return
          const {i,source}=edges[e.target.dataset.remove]
          list(source).splice(i,1);mark();draw()
        }
      }
      draw()
      find('#connect').onclick=()=>{
        if(!target.value)return Desk.notify('请先选择关联档案。')
        const item={target:target.value,label:role.value.trim()}
        if(!r.links.some(l=>l.target===item.target&&l.label===item.label)&&!inbound().some(x=>x.source.id===item.target&&x.l.label===item.label)){
          r.links.push(item);draw();mark()
        }
        role.value='';target.value=''
      }
    }
    async function save(next){
      const updatedAt=new Date().toISOString()
      const rows=[{...next,updatedAt}]
      for(const [id,links] of changes)rows.push({...Catalog.get(id),links,updatedAt})
      await Archive.batch(rows)
    }
    return {mount,save}
  }
  function labels(source,id){
    return (source.links||[]).filter(l=>l.target===id).map(l=>l.label).filter(Boolean).join('、')
  }
  return {begin,labels}
})()
