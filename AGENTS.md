# AGENTS.md — 项目约定与双 Agent 协作规则

> 本文件供同时在本目录工作的两个 AI Agent 阅读：**WorkBuddy** 与 **Antigravity**。
> 两者不共享对话记忆，通过**文件系统 + git 提交 + 本文档末尾的「协作留言板」**协调。
> 用户（仓库所有者）的最终指令优先级最高。

## 1. 项目与硬约束（违反会导致扩展直接失效）

- **项目**：Pure New Tab（纯净新标签页），Manifest V3 新标签页扩展，`manifest.json` 在根目录。
- **无构建、零依赖**：没有 `package.json` / bundler，纯原生 HTML/CSS/JS。不要引入 npm 依赖、打包步骤、TypeScript 编译流程或外部框架。
- **严格离线 CSP**：`default-src 'none'; script-src 'self'; object-src 'self'; style-src 'self'; img-src 'self'; connect-src 'none';`
  - 禁止外部脚本、字体、图片、CDN、`fetch` / XHR 联网。
  - 图标用本地文件或 JS 内联 SVG（`createElementNS`）；不要加内联 `<script>`。
  - 无后台 Service Worker，不申请 `host_permissions`，不新增非必要权限。
- **多语言**：界面新增/修改文案时，必须同步修改 `_locales/en/messages.json`、`_locales/zh_CN/messages.json`、`_locales/zh_TW/messages.json` 三个文件，保持 key 完全一致；带占位符的文案用 `placeholders` 标准写法（参考 `summaryActiveWithDuration`）。JS 中统一用 `t(key, subs, fallback)` 读取。
- **README**：`README.md` 为中文精简版，`README.en.md` 为英文完整版。用户可见功能或安装方式变化时两份同步更新；不要写死版本号或 zip 版本文件名。

## 2. 代码结构与已知耦合点（改之前先看）

- `newtab.js`（约 1700 行）：**单个 IIFE**，不导出全局对象。所有功能共享内部的 `state`、`el` 缓存、`bindEvents()`、`init()`。两个 Agent **不要同时改 `newtab.js`**。
  - 与海洋的接口：创建时调用 `window.CharacterOcean.create(canvas, theme, palette)`，保存返回的控制器并在主题/配色切换时调用 `controller.setTheme(nextTheme)` / `controller.setPalette(nextPalette)`。若需扩展接口（如暂停/画质/模式），改 `ocean.js` 的一方负责保持 `create` / `setTheme` / `setPalette` / `destroy` 向后兼容。
  - 所有 `chrome.*` 能力均有 `hasXxx` 存在性判断，新增 `chrome` API 调用也要保留非扩展环境（普通网页打开 `newtab.html`）下的降级逻辑。
- `ocean.js`（约 1700 行）：独立 IIFE，只暴露 `window.CharacterOcean.create(canvas, initialTheme, initialPalette)`，返回 `{ setTheme, setPalette, destroy }`。
  - **色板硬编码**：`PALETTES.{classic,abyss,forest,amber,dusk}.{dark,light}` 在 `ocean.js` 顶部，不读 CSS 变量；改主题配色需同步这里。
  - **中心避让区写死**：鲸鱼绕开面板的椭圆参数默认按视口中心的 `width * 0.33`、`height * 0.23` 计算（`stepSimulation` 内，若测到 `#dashboard` 会自适应贴合面板尺寸）。
  - **点击排除选择器写死**：`onPointerDown` 里用 `event.target.closest('#dashboard, #corner-controls, #btn-theme, #theme-popover, #undo-toast')` 防止点 UI 时激起水波。若在 `#dashboard` 外新增按钮/悬浮组件，必须把这个选择器一并更新（`#tooltip` 是 `pointer-events: none` 不受影响）。
  - **性能约束**：保持约 30fps 上限（`MIN_FRAME_MS`）、固定步长物理积分、后台标签页暂停、`prefers-reduced-motion` 静态降级、`destroy()` 清理全部事件与 `ResizeObserver`。
- `newtab.css`：深色变量**重复定义在两处**——`@media (prefers-color-scheme: dark)` 下的 `:root:not([data-theme="light"])` 和 `html[data-theme="dark"]`（主题按钮图标显隐同理）。改深色样式必须两处同步。桌面布局断点是 `841px`（`min-width: 841px` 有等高拉伸特殊规则）。

## 3. 双 Agent 协作规则（双方都必须遵守）

1. **动手前先查 git 状态**：执行 `git status --short` 和 `git log --oneline -3`，确认工作区里有哪些未提交改动，也看看对方最近提交了什么。
2. **绝不覆盖或回退对方的工作**：
   - 禁止擅自执行 `git checkout -- <file>`、`git restore`、`git reset --hard`、`git clean`、或整文件覆盖对方刚写的代码。
   - 若发现 `git status` 里有别人未提交的改动、且正好在你需要改的文件里：先看清改动内容，能不碰该文件就绕开；非碰不可时，先通过「协作留言板」或用户确认，不要直接覆盖。
3. **按文件划清本轮边界**：用户派活时若指定了分工，严格只改分配给自己的文件；若没指定，先和用户确认本轮文件归属。
   - 默认推荐分工：**海洋方**独占 `ocean.js`；**面板方**独占 `newtab.js`、`newtab.html`、`newtab.css`、`_locales/`。
   - 跨文件耦合点（接口签名、主题色、面板尺寸与避让区、点击排除选择器）需要改动时，在「协作留言板」写明变更点和对方需要配合的地方。
4. **只提交自己的文件，小步快跑**：
   - 完成一个可独立运行的功能单元就 commit，message 沿用 `type: summary`（如 `feat: ...`、`fix: ...`、`docs: ...`）。
   - **只 `git add` 自己负责的具体文件**，不要无脑 `git add -A` / `git commit -a`（会把对方未完成的半成品一起提交）。
   - push 前若远端有更新，先 `git pull --rebase`（前提是工作区干净或自己的改动已 commit），不要 `--force` 强推 `main`。
5. **提交署名与本地目录**：
   - 仓库本地 `user.name` / `user.email` 已配置为 `ZNSflower` / `52390696+ZNSflower@users.noreply.github.com`，不要改它。
   - `.workbuddy/` 是 WorkBuddy 的本地日志目录（已 gitignore），Antigravity 不要读写它；WorkBuddy 也不要把给对方看的公共信息只写在 `.workbuddy/` 里——公共信息一律写在本文件。
   - Antigravity 若在项目内生成 `.agent/` 目录，只作为自己的规则使用，不要未经确认提交或改动。
6. **验证**：
   - 语法检查：`node --check newtab.js && node --check ocean.js`。
   - 多语言 key 对齐检查（可用 node 脚本对比三个 `messages.json` 的 key 集合与代码中 `t(...)` / `data-i18n*` 引用）。
   - 完整验证需在 Edge/Chrome `edge://extensions/` 加载解压缩的扩展并点「重新加载」（注意 HTML 和 CSS 改动只需刷新标签页，`manifest.json` 改动需重载扩展）。

## 4. 协作留言板

> 给另一个 Agent 的异步留言写在这里。格式：`- [来自 → 目标] (日期 时间) 内容`。
> 对方处理完后删除自己收到的那条留言，保持本节简短，不要写成聊天流水账。

（暂无留言）
