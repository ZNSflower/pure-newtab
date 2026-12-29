# Pure New Tab

[简体中文](README.md) · [English](README.en.md)

Ultra-lightweight, 100% offline Manifest V3 New Tab extension for Microsoft Edge and Chromium-based browsers — zero network requests, zero third-party dependencies, and zero background Service Worker.

![Pure New Tab — Classic Dark](docs/preview-dark.png)

## Features

- **Optically Aligned 3-Card Bento Layout**:
  1. **Clock**: Tabular numerals with optically centered colons; click to toggle seconds (`HH:MM` / `HH:MM:SS`) with preference persisted; automatically pauses timers when the tab is hidden.
  2. **Top Sites / Bookmarks / History (3-in-1)**:
     - **Top Sites**: 2×8 grid (up to 16 sites, zero scrolling on desktop) with local cache for instant first-frame render; combines `chrome.topSites` with local domain-frequency backfill (preferring root homepages), offline `_favicon` icons with monogram fallback, and hover-revealed `×` removal with a fleeting 4-second **Undo** toast whose full frame recedes right-to-left as a countdown bar (pauses on hover/focus, `Esc` to dismiss).
     - **Bookmarks**: Preserves your Bookmarks Bar order, supports nested subfolder navigation (`‹ Folder`), and silently refreshes on tab visibility while keeping your opened folder path.
     - **History**: Focused single-day view showing all sites visited that day (deduplicated per URL with local `HH:MM` timestamps and seamless scroll chunking), `‹ Today ›` day switcher, instant session cache for past days, and direct jump from any heatmap date.
  3. **Monthly Browsing Activity Heatmap**: 7-column calendar heatmap powered by incremental local `chrome.history` indexing and `chrome.storage.local` caching (active days, visit count, estimated active hours), hover tooltips, `←` / `→` month navigation, and click-to-jump into that day's History.
- **30fps Pixel-Ocean Background**: Pure offline Canvas 2D simulation rendered with multi-shade rounded squares, featuring swimming whales and schooling fish. Clicking the empty background creates water ripples that scatter nearby fish (moving the cursor also gently scatters fish). Nearby squares cast a soft, brightness-proportional gradient glow along the card edges; capped at 30fps, pauses in background tabs, and respects `prefers-reduced-motion`.
- **5 Color Themes × Light & Dark Modes**: Choose between **Classic**, **Ocean**, **Forest**, **Amber**, and **Dusk**, each with matching light and flat dark palettes, heatmap ramps, ocean squares, and card-edge glow tints. Follows system light/dark preference by default with bottom-right quick switchers and persistence (Classic Dark uses flat neutral Edge gray `#202020`, zero gradients).

## Previews

**Classic Light · Daily History View**

![Pure New Tab — Classic Light and Daily History](docs/preview-light.png)

**4 New Color Themes (Ocean / Forest / Amber / Dusk) · Theme Switcher & Undo Countdown**

![Pure New Tab — Ocean, Forest, Amber, and Dusk Themes](docs/preview-themes.png)

## Installation

1. **Download**:
   - Grab the latest `pure-newtab-*.zip` from [Releases](https://github.com/ZNSflower/pure-newtab/releases/latest) and extract it to a permanent folder (do **not** delete or move it after installation), **or** download/clone this repository directly (`manifest.json` sits at the repo root).
2. **Open Extensions**:
   - Visit `edge://extensions/` in Edge (or `chrome://extensions/` in Chrome/Brave) and turn on **Developer mode**.
3. **Load Unpacked**:
   - Click **Load unpacked** and select the folder containing `manifest.json`.
4. **Confirm**:
   - Open a new tab and click **Keep changes** when prompted by the browser.

**Upgrading**: Replace the files in your extension folder with the new version, then click **Reload** on the extension card in `edge://extensions/`.

## Privacy & Security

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
- **Local Timezone & Internal Page Filtering**: Statistics are computed in the local timezone, skipping internal pages (`chrome-extension://`, `edge://newtab`, `about:blank`) and `auto_subframe` transitions.

## Project Structure

```text
pure-newtab/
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
├── docs/
│   ├── preview-dark.png
│   ├── preview-light.png
│   └── preview-themes.png
├── README.md        # Simplified Chinese
├── README.en.md     # English
├── LICENSE
└── .gitignore
```

## License

Released under the [MIT License](LICENSE).
