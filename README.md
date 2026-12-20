# 沉檀录 · The Chentan Archives

**翻涌海味咕噜果** ｜ 个人创作工具 · 交互设计 · Web / Windows

[V1.4.0 · Windows x64 累计更新包 ZIP](https://raw.githubusercontent.com/Lawrence-0327/Chentan/main/updates/1.4.0/Chentan-Windows-1.4.0-patch.zip)

升级前请先导出全部 ZIP 备份，退出应用。解压更新包，把 resources 合并至沉檀录.exe 所在文件夹，替换同名文件，保留原目录。支持 V1.2.0 和 V1.3 系列。新版加入章节大纲、宋体 Word 导入、档案反向引用、动态关系星盘和图片自动归集。

[V1.3.9 · Windows 累计更新包 ZIP](https://raw.githubusercontent.com/Lawrence-0327/Chentan/v1.3.9/updates/1.3.9/Chentan-Windows-1.3.9-patch.zip)

[V1.3.8 · Windows x64 完整安装包和更新说明](https://github.com/Lawrence-0327/Chentan/releases/tag/v1.3.8)

[V1.2.0 档案出版 · 网页与 Windows 更新包及安装说明](V1.2.md)

![沉檀录首页](screens/credit.jpg)

写小说时，一个角色往往同时出现在多个事件、地点和设定里。我想把这些散落的资料放进一座可以探索的私人观测台。读者可以沿着轨道进入不同世界，创作者可以从任意角色追溯相关事件。

## 设计与实现

- **双入口浏览**　从首页跨世界检索，或进入一个世界专注编辑。两种视图共用同一份档案。
- **图谱与纪年**　SVG 绘制可缩放的人物关系网络，横向时间轴支持自定义纪年。Canvas 绘制月面和粒子。
- **稳定关联**　UUID 负责引用，展示编号允许回收。改名和改号后，角色、词条与事件仍能相互跳转。
- **本地存储**　IndexedDB 保存记录和原图，支持 ZIP 备份与合并导入。桌面版额外提供本机文字草稿和自动备份。

## 界面选览

| 世界档案 | 角色档案 |
| --- | --- |
| ![世界](screens/01.jpg) | ![角色](screens/02.jpg) |
| 人物关系 | 历史纪年 |
| ![关系](screens/04.jpg) | ![纪年](screens/05.jpg) |
| 故事编纂 | 灵感记录 |
| ![故事](screens/06.jpg) | ![灵感](screens/08.jpg) |

[更多实机截图](screens/) · 截图使用独立测试数据。

## 体验方式

在仓库根目录运行 `python -m http.server 3000 --bind 127.0.0.1 --directory docs`，打开 http://localhost:3000/ 。或用 GitHub Pages 发布 main 分支的 /docs 目录。

首次进入为空白资料库。点击「世界档案」旁的加号创建世界，再添加角色和事件。按 Ctrl+K 搜索。公开演示仅供体验，请用虚构样本，勿导入私人备份。

## 代码结构

- `docs/`　可直接运行的网页。原生 JavaScript、CSS、SVG、Canvas、IndexedDB。
- `rich/`　Tiptap 编辑器与 fflate 压缩工具的打包入口。网页版已含构建产物。
- `desktop/`　Electron 桌面端源码。开发时先在仓库根目录执行 `python desktop/build.py`，再进入 desktop 运行 `npm install` 和 `npm start`。Windows 实机兼容性仍待验证。
- `tests/`　独立临时浏览器配置的编号和备份回归测试，使用 Python Playwright 与 Linux Chromium。

## 署名与素材

项目创作与视觉方向由翻涌海味咕噜果提出，开发过程中使用了 AI 辅助编程与图像生成。[月面纹理来源及许可](docs/credits.txt) · [第三方软件声明](docs/third-party.txt)
