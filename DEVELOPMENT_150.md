# 沉檀录 V1.5.0 版本说明

本版保留 V1.4.0 的 GitHub Pages 路径、IndexedDB 数据库名 chentan-archive 和资料架构 schema 1。Windows 桌面端保留 chentan://archive/ 协议及用户数据目录，不在升级时清理文件。

## 验证范围

- 使用独立 Chromium 测试资料数据库，在同一网页 origin 从正式 V1.4.0 切换到 V1.5.0；30 条合成记录所有字段和每张图片 SHA-256 一致，保留世界、人物、章节、关系、地图、纪年、素材与个人设置。
- 旧版和新版分别导出的 JSON、ZIP 备份四份在独立浏览器完成恢复，刷新后仍一致。
- 主要功能页 1440px 和 390px 实际渲染核验；主要标题逐字命中朝华标题 B。
- 实际 DOCX、离线 HTML 和浏览器打印 PDF 验证封面/目录、标题字体；Microsoft Word/WPS 实机未验证。
- 桌面端模拟 Electron IPC、字体与存储兼容测试通过。Windows 实机安装未验证，请升级前先导出完整备份。

## 字体与许可证

朝华标题 B 与朝华打字机遵循原作者许可，相关许可及来源见 docs/fonts。Underwood Champion 使用完整字形无损 WOFF 形式嵌入应用 CSS，不附带独立可下载字体文件。月面纹理许可、第三方库声明见 docs/credits.txt 及 docs/third-party.txt。
