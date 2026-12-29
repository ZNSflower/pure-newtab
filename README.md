# Pure Blank New Tab / 纯净空标签页

Ultra-lightweight, 100% offline Manifest V3 New Tab extension for Microsoft Edge and Chromium-based browsers — zero network requests, zero third-party dependencies, and zero background Service Worker.

> [English](#english) · [简体中文](#简体中文)

---

## English

### Features

- **Optically Aligned 3-Card Bento Layout** (`300px` left column + `492px` right column):
  1. **Clock**: Tabular numerals with optically centered colons; click to toggle seconds (`HH:MM` / `HH:MM:SS`) with preference persisted; automatically pauses timers when the tab is hidden.
  2. **Top Sites / Bookmarks / History (3-in-1)**:
     - **Top Sites**: 8×2 full-height grid (up to 16 sites, zero scrolling on desktop) with stale-while-revalidate local cache for instant first-frame render; combines `chrome.topSites` with local domain-frequency backfill (preferring root homepages), offline `_favicon` icons with monogram fallback, and hover-revealed `×` removal with a fleeting 4-second **Undo** toast (`Esc` to dismiss).
     - **Bookmarks**: Preserves your Bookmarks Bar order, supports nested subfolder navigation (`‹ Folder`), and silently refreshes on tab visibility while keeping your opened folder path.
     - **History**: Focused single-day view (up to 100 entries with local `HH:MM` timestamps), `‹ Today ›` day switcher, instant session cache for past days, and direct jump from any heatmap date.
  3. **Monthly Browsing Activity Heatmap**: 7-column calendar heatmap powered by incremental local `chrome.history` indexing and `chrome.storage.local` caching (active days, visit count, estimated active hours), hover tooltips, `←` / `→` month navigation, and click-to-jump into that day's History.
- **30fps Pixel-Ocean Background**: 100% original offline Canvas 2D simulation featuring multi-shade rounded squares, schooling fish, articulated swimmers, and interactive wake ripples — capped at 30fps, pauses in background tabs, and respects `prefers-reduced-motion`.
- **Light & Dark Themes**: Follows system preference by default with a bottom-right one-click toggle; Dark mode uses flat neutral Edge gray (`#202020`, zero gradients).
- **Automatic i18n**: Native offline `chrome.i18n` (`_locales/`) automatically follows your browser/system language (`en`, `zh_CN`, `zh_TW`).

### Installation

1. **Download**:
   - Grab `pure-blank-newtab-v1.5.0.zip` from [Releases](https://github.com/ZNSflower/pure-blank-newtab/releases) and extract it to a permanent folder (do **not** delete the folder after installation), **or** download/clone this repository directly (`manifest.json` sits at the repo root).
2. **Open Extensions**:
   - Visit `edge://extensions/` in Edge (or `chrome://extensions/` in Chrome/Brave) and turn on **Developer mode**.
3. **Load Unpacked**:
   - Click **Load unpacked** and select the folder containing `manifest.json`.
4. **Confirm**:
   - Open a new tab and click **Keep changes** when prompted by the browser.

**Upgrading**: Replace the files in your extension folder with the new version, then click **Reload** on the extension card in `edge://extensions/`.

### Privacy & Security

- **100% Offline**: Strict Content Security Policy:
  ```text
  default-src 'none'; script-src 'self'; object-src 'self'; style-src 'self'; img-src 'self'; connect-src 'none';
  ```
- **Zero Background Worker & Zero `host_permissions`**: Only runs while a New Tab page is open.
- **Local-Only Permissions**:
  - `history` — compute local daily activity heatmap, daily history list, and Top Sites domain backfill.
  - `storage` — persist daily activity cache, theme, tab/clock preferences, hidden Top Sites, and Top Sites cache locally.
  - `topSites` — display your browser's most visited sites.
  - `bookmarks` — render your Bookmarks Bar and subfolders.
  - `favicon` — load cached site icons offline via `/_favicon/`.

### Project Structure

```text
pure-blank-newtab/
├── manifest.json
├── newtab.html
├── newtab.css
├── newtab.js
├── ocean.js
├── icons/
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
├── _locales/
│   ├── en/messages.json
│   ├── zh_CN/messages.json
│   └── zh_TW/messages.json
├── README.md
├── LICENSE
└── .gitignore
```

### Acknowledgments & License

- Visual composition of the ambient background was inspired by [jiezi1234/character-ocean](https://github.com/jiezi1234/character-ocean); `ocean.js` is an independent, lightweight offline Canvas 2D implementation written from scratch.
- Released under the [MIT License](LICENSE).

---

## 简体中文

一个绝对轻量、完全离线的极简 Microsoft Edge / Chrome 新标签页扩展（Manifest V3），零联网请求、零第三方依赖、无后台 Service Worker。

### 功能亮点

- **光学对齐三板块 Bento 布局**（左栏 `300px` + 右栏 `492px`）：
  1. **时间**：等宽数字与光学居中冒号；点击切换是否显示秒数并记住偏好，切后台自动暂停计时。
  2. **常访 / 收藏 / 历史（三合一）**：
     - **常访**：8×2 铺满不滚动（最多 16 个网站），内置本地缓存首帧秒开无闪烁；优先读取 `topSites` 并按域名去重，不足部分自动从本地历史按访问量补齐并优先选用站点头页；鼠标悬停右侧出现 `×` 隐藏并自动补位，底部短暂弹出 4 秒 **撤销** 提示（支持一键恢复或按 `Esc` 关闭）；图标走离线 `/_favicon/` 缓存，缺失时回退首字母角标。
     - **收藏**：保留收藏夹栏原始顺序，支持进入多层子文件夹与返回上级；切回标签页时自动静默刷新并保持当前目录。
     - **历史**：聚焦单日浏览记录（最多 100 条，显示本地 `HH:MM` 时间），右上角 `‹ 今天 ›` 逐日切换，往日记录会话内缓存秒开，点击左侧热力图任意日期也可直接跳转到当日历史。
  3. **月度浏览频率热力图**：7 列月历热力图，基于本地 `chrome.history` 增量统计与 `chrome.storage.local` 缓存（活跃天数、访问次数、估算时长），支持 `←` / `→` 翻月、悬浮查看详情与点击直达当日历史。
- **30fps 方块海洋背景**：纯原创离线 Canvas 2D 渲染，由不同深浅的细密圆角方格子组成游动轮廓、小鱼群与交互水波尾迹；限制在 30fps 省电渲染，后台自动暂停，尊重系统减弱动态效果设置。
- **深浅双主题**：默认跟随系统，右下角按钮一键切换并记住偏好；深色为与 Edge 浏览器一致的纯灰 `#202020`（无渐变），浅色为留白纸感。
- **自动跟随浏览器语言**：基于原生离线 `chrome.i18n`（`_locales/`），自动适配简体中文、繁体中文与英文（其余语言默认英文）。

### 安装与升级（v1.5.0）

1. **获取文件**：前往 [Releases](https://github.com/ZNSflower/pure-blank-newtab/releases) 下载 `pure-blank-newtab-v1.5.0.zip` 并**全部解压缩**到不会误删的固定目录（安装后请勿删除该文件夹），或直接下载本仓库源码（`manifest.json` 位于根目录）。
2. **开启开发者模式**：在 Edge 地址栏输入 `edge://extensions/` 回车（Chrome 为 `chrome://extensions/`），开启 **开发人员模式**。
3. **加载扩展**：点击 **加载解压缩的扩展**，选择包含 `manifest.json` 的文件夹。
4. **确认启用**：新开一个标签页，在浏览器提示中点击 **保持更改** 即可。

**升级方法**：用新版文件覆盖原文件夹，在 `edge://extensions/` 中点击 **重新加载** 即可。

### 隐私与说明

- **绝对离线**：仅申请 `history`、`storage`、`topSites`、`bookmarks`、`favicon` 五项纯本地权限，无 `host_permissions`、无后台 Service Worker，严格 CSP 禁用一切外部网络连接。
- 统计按本地时区计算，自动过滤 `chrome-extension://`、`edge://newtab`、`about:blank` 与 `auto_subframe` 子框架跳转。
- 方块海洋背景构图灵感参考了 [jiezi1234/character-ocean](https://github.com/jiezi1234/character-ocean)，`ocean.js` 为完全从零编写的独立离线实现；本项目基于 [MIT License](LICENSE) 开源。
