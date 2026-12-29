const ReleaseLog=(()=>{
 const current={
  version:'1.5.0',date:'2026-12-29',name:'创作流程与体验优化',
  items:[
   ['界面导航','跨模块返回保留原上下文，精简内页表单、工具栏及右键操作；统一中英文大标题字体。'],
   ['故事编纂','新增沉浸码字、章节与大纲独立收起、正文内档案引用，支持朝华打字机正文。'],
   ['角色档案','新增人物经历时间线，汇总已关联纪年事件；优化档案浏览和编辑布局。'],
   ['历史纪年','完善多个纪元、时间点与时间段、未定时间、自动年份解析及手动序位；时间轴与列表互换，快速关联档案。'],
   ['人物关系','优化星盘动效开关、全景与复位控制，并保留返回时的焦点与视角。'],
   ['世界舆图','新增主定位与引用定位，保持子地图归属；图层开关、地名显示与标记详情更清晰。'],
   ['灵感素材','灵感可转为指定作品的故事章节并保留原文、图片及链接；素材上传按需展开，独立复制与解除旧引用明确区分。'],
   ['档案出版','支持统一宋体、朝华打字机或保留各章原字体；批量导出默认不单列素材档案，关联图片仍随档案导出。单世界选集以世界名为封面主标题，导出入口首屏可见。']
  ]
 }
 // The earlier dates are the verified public-release commits in Beijing time.
 // Authentication/sharing/version status of the separate official site is unchanged.
 const history=[
  ['1.4','2026-12-20','创作工作台','作品与章节分类、三级大纲、富文本及宋体 Word 导入；反向引用、动态关系星盘、素材自动归集和本地时钟。','1.4.0'],
  ['1.3','2026-12-15—16','地图与档案优化','独立地图与子地图、地点和阵营标记、地图导出；优化历史纪年、角色图片、回收站、条目转换及备份恢复；完善出版排序、Word 导入、Windows 适配与更新记录。','1.3.7–1.3.9'],
  ['1.2','2026-12-15','档案出版','单份、多份或整个世界导出 Word、PDF、网页、Markdown、纯文本、资料集 ZIP，保留 PNG / JPG 角色卡。','1.2.0'],
  ['1.0','2026-12-14','初版发布','世界与角色档案、设定百科、关系图谱、历史纪年、故事编纂与灵感记录；浏览器本地存储与 ZIP 备份。','1.0.1']
 ]
 function open(){
  const dialog=document.createElement('dialog')
  dialog.id='releaseLog';dialog.setAttribute('aria-label','更新记录')
  dialog.innerHTML=`<button aria-label="关闭更新记录">×</button><small>CHENTAN　/　RELEASE NOTES</small>
   <div class="releaseHeading"><h2 class="displayTitleFixed">更新记录</h2><small class="maintainer">开发与维护 · 翻涌海味咕噜果</small></div>
   <details class="releaseCurrent" open><summary><span><b>V${current.version}</b>　${current.name}</span><time datetime="${current.date}">${current.date}</time></summary>
    <ul class="releaseChanges">${current.items.map(([topic,entry])=>`<li><b>${topic}</b><span>${entry}</span></li>`).join('')}</ul>
   </details>
   <section class="releaseHistory" aria-label="过往版本"><h3>过往版本</h3><ol>${history.map(([v,date,name,entry,sourceVersions])=>`<li data-source-versions="${sourceVersions}"><div><strong>V${v}</strong><span>${name}</span><time datetime="${date.slice(0,10)}">${date}</time></div><p>${entry}</p></li>`).join('')}</ol></section>`
  dialog.querySelector('button').onclick=()=>dialog.close()
  dialog.onclose=()=>dialog.remove()
  document.body.append(dialog);dialog.showModal()
 }
 return {open}
})()
