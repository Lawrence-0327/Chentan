const ReleaseLog=(()=>{
 const versions=[
  ['1.4','创作工作台',[
   ['1.4','故事编纂支持作品与章节分类、三级大纲、富文本、表格和插图。导入 Word 统一使用原版宋体。'],
   ['1.4','章节可关联人物和百科，在档案中可按作品查看引用章节。'],
   ['1.4','人物关系支持单向、双向、拖动和疏密调节。单击高亮，双击切换焦点，右键或长按打开档案菜单。返回时保留星盘视角。'],
   ['1.4','素材档案自动归集图片，支持跨页面选图和独立保存。时钟跟随本地时区，修复故事页星球比例。']
  ]],
  ['1.3','世界舆图与档案管理',[
   ['1.3','新增世界舆图、独立地图及子地图，支持地点与阵营标记、改色、素材选图和地图导出。地图按地点归类，可与百科互相跳转。'],
   ['1.3','优化历史纪年、角色图片排列、回收站、页面加载和备份恢复。支持转换条目类型、导入 Word 和文字加粗。'],
   ['1.3','档案出版支持自定义导出顺序，优化人物关系的标题层级。首页新增更新记录。']
  ]],
  ['1.2','档案出版',[
   ['1.2.0','支持将单份或多份档案、整个世界导出为 Word、PDF、网页、Markdown、纯文本或资料集 ZIP。保留 PNG 和 JPG 角色卡。']
  ]]
 ]
 function open(){
  const dialog=document.createElement('dialog')
  dialog.id='releaseLog';dialog.setAttribute('aria-label','更新记录')
  dialog.innerHTML=`<button aria-label="关闭更新记录">×</button><small>CHENTAN　/　RELEASE NOTES</small><div class="releaseHeading"><h2>更新记录</h2><small class="maintainer">开发与维护 · 翻涌海味咕噜果</small></div>${versions.map(([v,name,items],i)=>`<details ${i?'':'open'}><summary>V${v}　${name}</summary>${items.map(([num,entry])=>`<p><small>${num===v?'＋':'V'+num}</small>${entry}</p>`).join('')}</details>`).join('')}`
  dialog.querySelector('button').onclick=()=>dialog.close()
  dialog.onclose=()=>dialog.remove()
  document.body.append(dialog);dialog.showModal()
 }
 return {open}
})()
