let paused,t=0
document.body.classList.toggle('dark',localStorage.dark!=='false')
function toggle(v){paused=v;localStorage.paused=v;document.body.classList.toggle('still',v);motion.title=v?'开启动效':'暂停动效';motion.innerHTML='<svg viewBox="0 0 24 24"><path d="'+(v?'M6 4L20 12L6 20Z':'M8 4V20M16 4V20')+'"/></svg>'}
toggle(localStorage.paused==='true')
function tick(){
 const d=new Date(),num=n=>String(n).padStart(2,'0')
 clock.textContent=[d.getFullYear(),num(d.getMonth()+1),num(d.getDate())].join('-')+'  '+[d.getHours(),d.getMinutes(),d.getSeconds()].map(num).join(':')
 clock.title=Intl.DateTimeFormat().resolvedOptions().timeZone
}
tick();setInterval(tick,1000)
let phase=0,tex,ctx=moon.getContext('2d'),frame=ctx.createImageData(850,850),img=new Image(),pixels=[]
for(let j=0;j<850;j++)for(let i=0;i<850;i++){
let x=(i-425)/425,y=(j-425)/425,z=Math.sqrt(1-x*x-y*y)
if(!z)continue
let p=j*850+i;frame.data[p*4+3]=255
pixels.push(p*4,Math.floor(2048+Math.atan2(x,z)*652),Math.floor(1024+Math.asin(y)*651.8)*4096,Math.max(0,-.61*x-.69*y+.32*z)**.58,Math.random()*19)}
img.onload=()=>{let c=document.createElement('canvas');c.width=4096;c.height=2048;let g=c.getContext('2d');g.drawImage(img,0,0);tex=g.getImageData(0,0,4096,2048).data;paint();warmWorld()}
img.src='luna.jpg'
let paintTimer, painted
function queuePaint(){
 clearTimeout(paintTimer)
 paintTimer=setTimeout(()=>{if(!document.querySelector('dialog[open]'))paint()},60)
}
// Keep one ready-to-display world independent of home-page hover previews.
const worldBuffer=document.createElement('canvas')
worldBuffer.width=worldBuffer.height=850
const worldCtx=worldBuffer.getContext('2d')
let cachedWorld=-1,cachedAngle,preparation,preferredWorld=0
function warmWorld(index=preferredWorld){
 preferredWorld=index
 clearTimeout(preparation)
 preparation=setTimeout(()=>{
  if(!tex||!document.body.classList.contains('landing')||cachedWorld===index)return
  prepareWorld(index,Math.floor(index*939+t*.003))
 },0)
}
function prepareWorld(index,angle){
 if(cachedWorld===index&&cachedAngle===angle)return
 project(worldCtx,angle)
 fracture(worldCtx,index)
 cachedWorld=index;cachedAngle=angle
}
function enterWorldArt(index){
 clearTimeout(paintTimer)
 phase=index
 if(!tex){moon.classList.add('waiting');return}
 if(cachedWorld!==index)prepareWorld(index,Math.floor(index*939+t*.003))
 displayWorld()
}
function displayWorld(){
 ctx.save();ctx.globalCompositeOperation='copy';ctx.drawImage(worldBuffer,0,0);ctx.restore()
 painted=cachedAngle+':false'
 moon.classList.remove('waiting')
}
function paint(){
 const landing=document.body.classList.contains('landing')
 if(!tex){moon.classList.toggle('waiting',!landing);return}
 const angle=Math.floor(phase*939+t*.003),key=angle+':'+landing
 if(painted===key)return
 if(landing){
  project(ctx,angle);painted=key;moon.classList.remove('waiting')
 }else{
  prepareWorld(phase,angle);displayWorld()
 }
}
function project(target,u){
 const a=frame.data
for(let j=0;j<pixels.length;j+=5){let p=pixels[j],v=tex[(pixels[j+2]+((pixels[j+1]+u)&4095))*4],l=pixels[j+3];a[p]=a[p+1]=a[p+2]=Math.max(2,(v-27)*(.08+l*1.62)+l*l*l*l*90+pixels[j+4]*(.52+l))}
target.putImageData(frame,0,0)
}
let seed=13,R=()=> (seed=seed*16807%2147483647)/2147483647
const dot=(x,y,r)=>'<circle fill="currentColor" stroke="none" cx="'+x+'" cy="'+y+'" r="'+r+'"/>',path=d=>'<path d="'+d+'"/>'
let b='<g stroke-width=".65" opacity=".48">'+path('M500 64V924M68 500H961M167 257H834M268 782H853M239 217V817M774 193V838')+'</g>',f=''
for(let i=0;i<180;i++){let a=i*2,h=i%5?5:14;b+='<path transform="rotate('+a+' 500 500)" d="M500 189v'+h+'" stroke-width=".7" opacity=".62"/>'}
for(let i=0;i<80;i++){b+='<path opacity=".5" d="M'+(100+i*10)+' 500v-'+(i%5?4:10)+'M500 '+(100+i*10)+'h'+(i%5?4:10)+'"/>'}
for(let [rx,ry,ang,op] of [[523,148,-22,.82],[439,213,23,.55],[375,264,-42,.45],[327,327,0,.4],[259,259,0,.55],[498,193,-28,.5],[452,95,9,.42],[390,356,26,.32]]){
let attr=' transform="rotate('+ang+' 500 500)" opacity="'+op+'" stroke-width=".9" '+(rx===259||rx===498?'stroke-dasharray="3 5"':'')
b+='<ellipse cx="500" cy="500" rx="'+rx+'" ry="'+ry+'"'+attr+'/>'
if(ry<220)f+='<path stroke="white" '+attr+' d="M'+(500-rx)+' 500a'+rx+' '+ry+' 0 0 0 '+rx*2+' 0"/>'
for(let j=0;j<4;j++){let u=R()*6.28;b+='<g '+attr+'>'+dot(500+rx*Math.cos(u),500+ry*Math.sin(u),R()*4+1)+'</g>'}}
for(let [x,y] of [[500,90],[774,782],[239,257],[131,500],[899,500],[500,888],[833,180],[164,775]])b+=path('M'+(x-10)+' '+y+'h20m-10 -10v20')
b+='<g font-family="monospace" font-size="11" letter-spacing="1" stroke="none" fill="currentColor"><text x="513" y="95">+90°</text><text x="513" y="891">−90°</text><text x="144" y="485">180°</text><text x="907" y="485">0°</text><text x="251" y="243">α  14h 28m</text><text x="787" y="764">δ  −23° 26′</text></g>'+dot(500,173,6)+dot(239,782,4)+'<circle cx="239" cy="782" r="12"/>'+dot(828,630,18)+'<circle cx="828" cy="630" r="24" opacity=".55"/>'
back.innerHTML=b+'<g id="nodes"></g>'
front.innerHTML='<defs><clipPath id="disc"><circle cx="500" cy="500" r="240"/></clipPath></defs><g clip-path="url(#disc)">'+f+'<g stroke="white" opacity=".32" stroke-width=".7">'+path('M500 260V740M260 500H740')+'</g><g stroke="white">'+path('M489 500h22m-11 -11v22')+'</g></g><g stroke-width="1">'+path('M662 390L755 297H876')+'<circle cx="662" cy="390" r="8" stroke="white"/><circle cx="662" cy="390" r="3" fill="white"/></g><g class="guide" stroke-dasharray="3 4">'+path('M662 95V880M60 390H960')+'</g>'
let g=dust.getContext('2d'),particles=[]
for(let i=0;i<17000;i++){let a=R()*6.28,r=254+R()**3*240,x=r*Math.cos(a),y=r*Math.sin(a);if(i<6000){x=R()*1170-585;y=R()*940-470}else if(i<12000){x=R()*960-480;y=-x*.415+(R()+R()-1)*100}
particles.push([840+x,600+y,R()**6*1.7+.35,R()*.82])}
function render(){
g.clearRect(0,0,1680,1200);g.fillStyle='black'
for(let [x,y,s,o] of particles){g.globalAlpha=o;g.fillRect(x+4*Math.sin(t*.00015+y),y+5*Math.cos(t*.00012+x),s,s)}
nodes.innerHTML=[0,2,4].map(a=>'<g transform="rotate(-22 500 500)">'+dot(500+523*Math.cos(a+t*.00005),500+148*Math.sin(a+t*.00005),a?4:8)+'</g>').join('')}
document.addEventListener('pointermove',e=>{if(!paused&&!panel.open)sky.style.translate=(e.clientX/innerWidth-.5)*13+'px '+(e.clientY/innerHeight-.5)*11+'px'})
render();let last=0
setInterval(()=>{if(!paused&&!document.hidden&&!document.querySelector('dialog[open]')){t+=65;render();if(t-last>320){paint();last=t}}},65)
motion.onclick=()=>toggle(!paused)

// A stable network of split facets for the atlas. Only the rendering canvas is cut.
let fracturePhase,facets
function fracture(ctx,phase){
 if(fracturePhase!==phase){
  fracturePhase=phase
  facets=document.createElement('canvas');facets.width=facets.height=850
  const g=facets.getContext('2d')
  let key=phase+272
  const rand=()=> (key=key*16807%2147483647)/2147483647
  function split(a,b,c,d){
   const t=.25+.5*rand(),m=a.map((v,i)=>v*t+b[i]*(1-t))
   if(d>0&&(d>4||rand()>.18)){
    split(c,a,m,d-1);split(b,c,m,d-1);return
   }
   const x=(a[0]+b[0]+c[0])/3,y=(a[1]+b[1]+c[1])/3
   const distance=Math.abs(x-400-.34*y-45*Math.sin(y/70))
   if(distance>220)return
   g.beginPath();g.moveTo(...a);g.lineTo(...b);g.lineTo(...c);g.closePath()
   g.strokeStyle='rgba(0,0,0,'+rand()*.85+')';g.lineWidth=.4+rand()*1.4;g.stroke()
   g.fillStyle='rgba(0,0,0,'+(distance<58&&rand()>.48?1:rand()*.48*(1-distance/220))+')';g.fill()
  }
  split([0,0],[850,850],[850,0],10);split([850,850],[0,0],[0,850],10)
 }
 ctx.save();ctx.globalCompositeOperation='destination-out';ctx.drawImage(facets,0,0);ctx.restore()
}
