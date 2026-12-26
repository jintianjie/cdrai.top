# cdrai.top 官方网站

这是 [cdrai.top](https://cdrai.top) 的源码仓库（部署在 GitHub Pages 上）。

- **核心卖点**：插件 **99% 代码由 AI 编写**；把知识库 `.md` 丢给任何能聊天的 AI，不懂代码也能一句话写出 CorelDRAW 插件。
- **开源插件主仓库**：[jintianjie/ajie-cdr](https://github.com/jintianjie/ajie-cdr)

## 目录说明

- `index.html` / `assets/`：官网页面、深蓝科技风样式、零依赖 Markdown 渲染引擎、全部交互逻辑
- `content/site.json`：全站文案、下载链接、GitHub 地址、主题配色
- `content/plugins.json`：插件库卡片数据
- `content/docs/*.md`：官网文档中心的全部 `.md` 文件（直接修改 `.md` 保存即可更新网页内容）
- `content/bundle.js`：离线内嵌缓存（由编辑器自动重建，保证直接双击 HTML 打开也不白屏）
- `downloads/`：官网提供下载的安装器 `.exe`、清洗后的完整包 `.zip`、知识库 `.md` 与 23 款插件 JSON
- `CNAME`：GitHub Pages 自定义域名绑定 `cdrai.top`

## 如何快速修改网站？

推荐使用配套的桌面软件 **CDRAI官网管理器.exe**（双击打开可视化控制台）：
- 实时编辑文案、按钮链接、换主题配色（右侧 iframe 所见即所得）
- 可视化新建/导入/编辑/删除 `.md` 文档（三栏编辑 + 实时渲染预览）
- 上传新版本安装包并一键复制下载路径
- 一键 `git add / commit / push` 发布到 GitHub Pages
