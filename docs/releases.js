const ReleaseLog=(()=>{
 const versions=[
  ['1.3','世界舆图',[
   ['1.3.0','加入世界舆图，支持标记地点、阵营和导出地图。优化历史纪年、角色管理与备份恢复。'],
   ['1.3.1','取消默认示例地图，首次进入可直接新建地图。'],
   ['1.3.2','独立地图与世界全图平级显示。'],
   ['1.3.3','新建地图和更换底图时可从素材档案选图。'],
   ['1.3.4','优化页面切换和星球绘制，支持后台压缩备份。'],
   ['1.3.5','支持右键或长按移除阵营标记，保留档案。'],
   ['1.3.6','将旗帜改色与删除集中到快捷菜单。'],
   ['1.3.7','含子地图的地点可更换定位针颜色。'],
   ['1.3.8','地图按地点归类，支持百科互返、条目类型转换、角色图片紧凑排列。故事编纂新增 Word 导入和加粗。'],
   ['1.3.9','档案出版区分人物关系和具体关系的标题层级，自由多选支持调整顺序。首页新增更新记录。']
  ]],
  ['1.2','档案出版',[
   ['1.2.0','支持将单份或多份档案、整个世界导出为 Word、PDF、网页、Markdown、纯文本或资料集 ZIP。保留 PNG 和 JPG 角色卡。']
  ]]
 ]
 function open(){
  const dialog=document.createElement('dialog')
  dialog.id='releaseLog';dialog.setAttribute('aria-label','更新记录')
  dialog.innerHTML=`<button aria-label="关闭更新记录">×</button><small>CHENTAN　/　RELEASE NOTES</small><div class="releaseHeading"><h2>更新记录</h2><small class="maintainer">开发与维护 · 翻涌海味咕噜果</small></div>${versions.map(([v,name,items],i)=>`<details ${i?'':'open'}><summary>V${v}　${name}</summary>${items.map(([num,entry])=>`<p><small>V${num}</small>${entry}</p>`).join('')}</details>`).join('')}`
  dialog.querySelector('button').onclick=()=>dialog.close()
  dialog.onclose=()=>dialog.remove()
  document.body.append(dialog);dialog.showModal()
 }
 return {open}
})()
