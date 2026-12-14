async()=>{
const w=worlds[1].id,rows=[],make=(k,n,o={})=>{const r={...Model.create(k,n,w),...o};rows.push(r);return r}
const pics=await Promise.all([new Promise(resolve=>moon.toBlob(resolve)),...['luna.jpg','ink.png'].map(async f=>(await fetch(f)).blob())])
const assets=['月相观测','月海地貌','洄流笔记'].map((n,i)=>make('asset',n,{cover:pics[i],folder:'远征档案',tags:'北境'}))
const cast='沈照临 陆悬 祁洄 叶舟 林鸢 白珩 江迟 岑霜'.split(' ').map((n,i)=>make('character',n,{relations:[],body:'他在极夜里守着最后一座灯塔，记录每一颗迟到的星。',tags:i%2?'北境':'观测者'}))
cast[0].assetIds=[assets[0].id];cast[0].coverAsset=assets[0].id
cast.forEach((r,i)=>{for(let k of [1,3])r.relations.push({target:cast[(i+k)%8].id,name:k===1?'同盟':'旧识'})})
const link=r=>({target:r.id,label:'同行'})
const events='极夜降临 北境迁徙 点燃第一座灯塔 海雾围城 星盘失落'.split(' ').map((n,i)=>make('event',n,{time:{calendar:'潮历',end:null,precision:'约略',start:112+i*13},links:[link(cast[i]),link(cast[(i+2)%5])],extra:[{name:'发生时间',value:'潮历 '+(112+i*13)}]}))
for(let n of ['极昼与极夜','北境观测所','深海回声','白夜航行法'])make('entry',n,{status:'已确定',body:'群岛的北端，海与星空之间没有边界。每逢潮汐逆转，人们点亮沿岸的灯塔，以微弱的灯光重新划定地平线。',links:[link(cast[0]),link(events[1])]})
make('location','无光群岛');make('organization','远征队')
const a=make('chapter','海岸线以北',{body:'第三个冬天，海面上终于出现了一道光。',order:1})
make('chapter','观测者的信',{parentId:a.id,order:1});make('chapter','未寄出的航海日志',{order:2})
for(const n of ['在潮水中倒行的钟','灯塔熄灭后，谁还记得岸的方向？','海雾中的漫长独白','一封来自极夜的信'])make('idea',n,{body:n,tags:'片段'})
await Archive.batch(rows);refresh()
}
