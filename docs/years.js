const Years=(()=>{
 const read=r=>{
  const field=name=>r.extra?.find(x=>x.name===name)?.value?.trim()||''
  function year(key){
   const match=field(key).replace(/左右|前后|上下|大约|约/g,"").match(/^([^\d]*?)(-?\d{1,9})\s*(?:年(?:\s*\d{1,2}月(?:\s*\d{1,2}日?)?|[春夏秋冬]季?)?|[-/.]\d{1,2}(?:[-/.]\d{1,2})?)?$/)
   if(!match)return null
   return (/公元前|纪元前/.test(match[1])?-1:1)*Number(match[2])
  }
  const start=r.time?.start??year('发生时间')
  const stop=r.time?.end??year('结束时间')
  return {...r,time:{precision:r.time?.precision==='约略'||/约|左右|前后/.test(field('发生时间'))?'约略':r.time?.precision,calendar:r.time?.calendar||'',start,end:start!=null&&stop>=start&&stop!=null?stop:null}}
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
 return {read,place,scale}
})()
