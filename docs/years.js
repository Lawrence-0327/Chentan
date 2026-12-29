const Years=(()=>{
 const dateText=r=>name=>r.extra?.find(x=>x.name===name)?.value?.trim()||''
 // Parse only a recognizable numeric date or 元年; keep original date text intact.
 // A written epoch is a label, never a conversion between unrelated calendars.
 function parseDate(value){
  const raw=String(value||'').trim(),clean=raw.replace(/左右|前后|上下|大约|约/g,'').trim().replace(/[−–]/g,'-')
  if(!clean)return {year:null,calendar:'',prefix:'',unknown:true}
  const m=clean.match(/^([^\d]*?)(-?\d{1,9}|元)\s*(?:年(?:\s*\d{1,2}月(?:\s*\d{1,2}日?)?|[春夏秋冬]季?)?|[-/.]\d{1,2}(?:[-/.]\d{1,2})?)?$/)
  if(!m)return {year:null,calendar:'',prefix:'',unknown:true}
  const prefix=m[1].trim(),number=m[2]==='元'?1:Number(m[2])
  // 元 requires 年, e.g. 雾纪元年, not an arbitrary sentence ending in 元.
  if(m[2]==='元'&&!/元\s*年/.test(clean))return {year:null,calendar:'',prefix:'',unknown:true}
  const before=/^(公元前|纪元前)$/.test(prefix)
  const calendar=/^公元前?$/.test(prefix)?'公元':prefix==='纪元前'?'纪元':prefix&&/(?:纪元|纪|历|年号|年代|时代)$/.test(prefix)&&prefix.length<=24&&!/[\s，。！？、]/.test(prefix)?prefix:''
  return {year:before?-Math.abs(number):number,calendar,prefix,unknown:false}
 }
 function resolve(r){
  const field=dateText(r),from=parseDate(field('发生时间')),to=parseDate(field('结束时间')),explicit=String(r.time?.calendar||'').trim()
  return {from,to,calendar:explicit||from.calendar||to.calendar||'',explicit}
 }
 const read=r=>{
  const field=dateText(r),d=resolve(r),ambiguous=!d.calendar&&((d.from.prefix&&!d.from.calendar)||(d.to.prefix&&!d.to.calendar)),holdUnknown=ambiguous&&r.time?.precision==='不详'&&r.time?.start==null,start=holdUnknown?null:r.time?.start??d.from.year,stop=holdUnknown?null:r.time?.end??d.to.year
  return {...r,time:{precision:r.time?.precision==='约略'||/约|左右|前后/.test(field('发生时间'))?'约略':r.time?.precision,calendar:d.calendar,start,end:start!=null&&stop>=start&&stop!=null?stop:null}}
 }
 const calendars=worldId=>{
  const unique=new Map()
  for(const r of Catalog.all(worldId).filter(r=>r.kind==='event')){
   const name=read(r).time.calendar.trim()
   if(name&&!unique.has(name.toLocaleLowerCase()))unique.set(name.toLocaleLowerCase(),name)
  }
  return [...unique.values()]
 }
 const canonical=(worldId,value)=>{
  const name=String(value||'').trim()
  return calendars(worldId).find(n=>n.toLocaleLowerCase()===name.toLocaleLowerCase())||name
 }
 const customValue='__newEra__'
 function calendarControl(worldId,value=''){
  const known=calendars(worldId),current=canonical(worldId,value),choice=current?(known.includes(current)?current:customValue):''
  return `<div class="calendarControl"><label>纪年体系<select name="calendarChoice" aria-label="纪年体系">${Characters.options([['','自动识别 / 未指定'],...known.map(n=>[n,n]),[customValue,'＋ 新建或手填纪元']],choice)}</select></label><label class="newEraField" ${choice===customValue?'':'hidden'}>纪元名称<input name="calendar" aria-label="纪元名称" placeholder="如：雾纪" value="${esc(choice===customValue?current:'')}"></label></div>`
 }
 function formCalendar(form){
  const choice=form.elements.calendarChoice?.value
  return choice===undefined||choice===customValue?String(form.elements.calendar?.value||'').trim():choice
 }
 function bindCalendar(form,getWorld){
  const sel=form.elements.calendarChoice,input=form.elements.calendar
  if(!sel||!input)return
  const field=input.closest('.newEraField'),sync=()=>{field.hidden=sel.value!==customValue}
  sel.addEventListener('change',sync);sync()
  // Repopulate from the chosen world's existing event data, preserving a value
  // typed by the creator instead of silently substituting another calendar.
  const update=()=>{
   const value=formCalendar(form),known=calendars(getWorld()),current=canonical(getWorld(),value),choice=current?(known.includes(current)?current:customValue):''
   sel.innerHTML=Characters.options([['','自动识别 / 未指定'],...known.map(n=>[n,n]),[customValue,'＋ 新建或手填纪元']],choice)
   input.value=choice===customValue?current:'';sync()
  }
  form.elements.worldId?.addEventListener('change',update)
 }
 function draft(r,worldId){
  const d=resolve(r),parsed=read(r).time,raw=dateText(r),calendar=canonical(worldId,parsed.calendar)
  const mismatch=p=>p.calendar&&calendar&&p.calendar.toLocaleLowerCase()!==calendar.toLocaleLowerCase()
  let error='',hint=''
  if(mismatch(d.from)||mismatch(d.to))error='输入日期的纪元与选择的纪年体系不一致，请确认并修改。'
  else if(!calendar&&((d.from.prefix&&!d.from.calendar)||(d.to.prefix&&!d.to.calendar))&&!(r.time?.precision==='不详'&&r.time?.start==null))error='日期含义不明确，请选择或新建纪年体系，或将时间精度设为“不详”保留原文，不纳入排序。'
  else if(raw('结束时间')&&parsed.start!=null&&d.to.year!=null&&r.time?.end==null&&parsed.end==null)error='结束时间不能早于开始时间。'
  if(error)hint=error
  else if(parsed.start==null)hint='未识别到年份，将保留原文并显示为未定时间。'
  else hint='时间轴预览：'+(calendar?calendar+' · ':'未指定纪元 · ')+parsed.start+(parsed.end!=null?' — '+parsed.end:'')+(d.explicit?'':calendar?'（从日期识别）':'（未与其他纪元合并）')
  return {time:{...parsed,calendar},error,hint}
 }
 function scale(values){
  const lo=values[0],hi=values.at(-1)
  return n=>hi===lo?0.5:(n-lo)/(hi-lo)
 }
 function place(items,width,space){
  const ticks=[...new Set(items.flatMap(o=>[o.time.start,o.time.end]).filter(Number.isFinite))].sort((a,b)=>a-b)
  const at=scale(ticks),ends=[]
  const rows=items.slice().sort((a,b)=>a.time.start-b.time.start).map(o=>{
   const left=at(o.time.start),right=at(o.time.end??o.time.start)
   let lane=ends.findIndex(end=>end<=left*width)
   if(lane<0)lane=ends.length
   ends[lane]=Math.max(right*width+14,left*width+space)
   return {o,left,right,lane}
  })
  return {ticks,at,rows,count:ends.length}
 }
 return {read,parseDate,resolve,calendars,canonical,calendarControl,formCalendar,bindCalendar,draft,place,scale}
})()
