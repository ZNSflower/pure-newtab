(() => {
  'use strict';

  const STORAGE_CACHE_KEY = 'activityCache';
  const STORAGE_THEME_KEY = 'themePref';
  const STORAGE_PALETTE_KEY = 'palettePref';
  const STORAGE_LIB_TAB_KEY = 'libraryTabPref';
  const STORAGE_CLOCK_SEC_KEY = 'clockSecondsPref';
  const STORAGE_HIDDEN_SITES_KEY = 'hiddenTopSites';
  const STORAGE_TOPSITES_CACHE_KEY = 'topSitesCache';

  const VALID_PALETTES = new Set(['classic', 'abyss', 'forest', 'amber', 'dusk']);

  const CACHE_VERSION = 1;
  const BATCH_SIZE = 64;
  const MIN_RESYNC_INTERVAL_MS = 60000;
  const STARTUP_RESYNC_MIN_MS = 15000;
  const UNDO_TOAST_MS = 4000;
  const MAX_DAY_HISTORY_CACHE = 60;
  const FUTURE_CLOCK_SLACK_MS = 60000;
  const BUCKET_MINUTES = 5;
  const MIN_THRESHOLD_REF = 8;
  const MAX_TOP_SITES = 16;
  const HISTORY_RENDER_CHUNK = 100;
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const hasChrome = typeof chrome !== 'undefined';
  const hasI18n = hasChrome && Boolean(chrome.i18n && typeof chrome.i18n.getMessage === 'function');
  const hasStorage = hasChrome && Boolean(chrome.storage && chrome.storage.local);
  const hasHistory = hasChrome && Boolean(chrome.history);
  const hasTopSites = hasChrome && Boolean(chrome.topSites && typeof chrome.topSites.get === 'function');
  const hasBookmarks = hasChrome && Boolean(chrome.bookmarks && typeof chrome.bookmarks.getTree === 'function');
  const hasFaviconUrl = hasChrome && Boolean(chrome.runtime && typeof chrome.runtime.getURL === 'function');

  function t(key, substitutions, fallback) {
    if (hasI18n) {
      const normalized = Array.isArray(substitutions)
        ? substitutions.map((v) => String(v))
        : substitutions !== undefined
          ? String(substitutions)
          : undefined;
      const msg = chrome.i18n.getMessage(key, normalized);
      if (msg) {
        return msg;
      }
    }
    return fallback !== undefined ? fallback : key;
  }

  const UI_LOCALE =
    (hasI18n && typeof chrome.i18n.getUILanguage === 'function' && chrome.i18n.getUILanguage()) ||
    (typeof navigator !== 'undefined' && navigator.language) ||
    'en';
  const IS_ZH_BUNDLE = t('dateFormatStyle', undefined, 'intl') === 'zh';
  const FORMAT_LOCALE = IS_ZH_BUNDLE
    ? UI_LOCALE
    : /^en\b/i.test(UI_LOCALE)
      ? UI_LOCALE
      : 'en';

  const WEEKDAY_NAMES = [
    t('clockWeekdaySun', undefined, 'Sun'),
    t('clockWeekdayMon', undefined, 'Mon'),
    t('clockWeekdayTue', undefined, 'Tue'),
    t('clockWeekdayWed', undefined, 'Wed'),
    t('clockWeekdayThu', undefined, 'Thu'),
    t('clockWeekdayFri', undefined, 'Fri'),
    t('clockWeekdaySat', undefined, 'Sat')
  ];

  function createDateFormatter(options) {
    try {
      return new Intl.DateTimeFormat(FORMAT_LOCALE, options);
    } catch (_err) {
      return new Intl.DateTimeFormat('en', options);
    }
  }

  const fmtClockDate = IS_ZH_BUNDLE
    ? null
    : createDateFormatter({ weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' });
  const fmtMonthTitle = IS_ZH_BUNDLE
    ? null
    : createDateFormatter({ year: 'numeric', month: 'long' });
  const fmtShortDate = IS_ZH_BUNDLE
    ? null
    : createDateFormatter({ month: 'short', day: 'numeric' });
  const fmtFullDate = IS_ZH_BUNDLE
    ? null
    : createDateFormatter({ year: 'numeric', month: 'short', day: 'numeric' });

  function applyI18n() {
    document.documentElement.lang = FORMAT_LOCALE;
    document.title = t('pageTitle', undefined, document.title);

    const textNodes = document.querySelectorAll('[data-i18n]');
    for (let i = 0; i < textNodes.length; i += 1) {
      const node = textNodes[i];
      node.textContent = t(node.dataset.i18n, undefined, node.textContent);
    }

    const titleNodes = document.querySelectorAll('[data-i18n-title]');
    for (let i = 0; i < titleNodes.length; i += 1) {
      const node = titleNodes[i];
      node.title = t(node.dataset.i18nTitle, undefined, node.title);
    }

    const ariaNodes = document.querySelectorAll('[data-i18n-aria-label]');
    for (let i = 0; i < ariaNodes.length; i += 1) {
      const node = ariaNodes[i];
      node.setAttribute(
        'aria-label',
        t(node.dataset.i18nAriaLabel, undefined, node.getAttribute('aria-label') || '')
      );
    }
  }

  const systemThemeQuery =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)')
      : null;

  const el = {
    oceanCanvas: document.getElementById('ocean'),
    dashboard: document.getElementById('dashboard'),
    clockToggle: document.getElementById('clock-toggle'),
    clockTime: document.getElementById('clock-time'),
    clockHours: document.getElementById('clock-hours'),
    clockMinutes: document.getElementById('clock-minutes'),
    clockSecondsWrap: document.getElementById('clock-seconds-wrap'),
    clockSeconds: document.getElementById('clock-seconds'),
    clockDate: document.getElementById('clock-date'),
    heatmapCard: document.getElementById('card-heatmap'),
    prevMonth: document.getElementById('prev-month'),
    monthTitle: document.getElementById('month-title'),
    nextMonth: document.getElementById('next-month'),
    summary: document.getElementById('summary'),
    monthGrid: document.getElementById('month-grid'),
    btnBmBack: document.getElementById('btn-bm-back'),
    bmFolderName: document.getElementById('bm-folder-name'),
    historyNav: document.getElementById('history-nav'),
    prevHistoryDay: document.getElementById('prev-history-day'),
    historyDateTitle: document.getElementById('history-date-title'),
    nextHistoryDay: document.getElementById('next-history-day'),
    btnLibTopSites: document.getElementById('btn-lib-topsites'),
    btnLibBookmarks: document.getElementById('btn-lib-bookmarks'),
    btnLibHistory: document.getElementById('btn-lib-history'),
    libraryBody: document.getElementById('library-body'),
    btnPalette: document.getElementById('btn-palette'),
    themePopover: document.getElementById('theme-popover'),
    btnTheme: document.getElementById('btn-theme'),
    undoToast: document.getElementById('undo-toast'),
    undoToastProgress: document.getElementById('undo-toast-progress'),
    undoToastText: document.getElementById('undo-toast-text'),
    btnUndoRemove: document.getElementById('btn-undo-remove'),
    tooltip: document.getElementById('tooltip')
  };

  let oceanController = null;
  let clockTimerId = null;
  let undoTimerId = null;
  let undoDeadlineMs = 0;
  let undoRemainingMs = 0;
  let undoPaused = false;
  const dayHistoryCache = new Map();

  function createEmptyCache() {
    return {
      v: CACHE_VERSION,
      lastSyncDateKey: null,
      lastSyncMs: 0,
      days: {}
    };
  }

  function normalizeCache(raw) {
    if (!raw || typeof raw !== 'object' || raw.v !== CACHE_VERSION || typeof raw.days !== 'object' || raw.days === null) {
      return createEmptyCache();
    }
    return {
      v: CACHE_VERSION,
      lastSyncDateKey: typeof raw.lastSyncDateKey === 'string' ? raw.lastSyncDateKey : null,
      lastSyncMs: typeof raw.lastSyncMs === 'number' ? raw.lastSyncMs : 0,
      days: raw.days
    };
  }

  function getSystemTheme() {
    return systemThemeQuery && systemThemeQuery.matches ? 'dark' : 'light';
  }

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function toLocalDateKey(date) {
    return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
  }

  function parseLocalDateKey(key) {
    const parts = key.split('-');
    return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]), 0, 0, 0, 0);
  }

  function addDays(date, delta) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + delta);
  }

  function getToday() {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  }

  function getBucketIndex(date) {
    return Math.floor((date.getHours() * 60 + date.getMinutes()) / BUCKET_MINUTES);
  }

  function formatNumber(n) {
    return n.toLocaleString(FORMAT_LOCALE);
  }

  function formatActiveDuration(buckets) {
    const minutes = buckets * BUCKET_MINUTES;
    if (minutes <= 0) {
      return '';
    }
    if (minutes < 60) {
      return t('durationMinutes', minutes, minutes + 'm');
    }
    const hours = (minutes / 60).toFixed(1).replace(/\.0$/, '');
    return t('durationHours', hours, hours + 'h');
  }

  function formatClockTime(ms) {
    const d = new Date(ms);
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  function formatClockDate(now) {
    if (IS_ZH_BUNDLE) {
      return (
        now.getFullYear() +
        '年' +
        (now.getMonth() + 1) +
        '月' +
        now.getDate() +
        '日 · ' +
        WEEKDAY_NAMES[now.getDay()]
      );
    }
    return fmtClockDate.format(now);
  }

  function formatMonthTitle(year, month) {
    if (IS_ZH_BUNDLE) {
      return year + '年' + (month + 1) + '月';
    }
    return fmtMonthTitle.format(new Date(year, month, 1));
  }

  function formatTooltipHeading(date) {
    if (IS_ZH_BUNDLE) {
      return (
        date.getFullYear() +
        '年' +
        (date.getMonth() + 1) +
        '月' +
        date.getDate() +
        '日 ' +
        WEEKDAY_NAMES[date.getDay()]
      );
    }
    return fmtClockDate.format(date);
  }

  function formatHistoryDateLabel(dateKey, today) {
    const todayKey = toLocalDateKey(today);
    if (dateKey === todayKey) {
      return t('dateToday', undefined, 'Today');
    }
    const yesterdayKey = toLocalDateKey(addDays(today, -1));
    if (dateKey === yesterdayKey) {
      return t('dateYesterday', undefined, 'Yesterday');
    }
    const d = parseLocalDateKey(dateKey);
    if (d.getFullYear() === today.getFullYear()) {
      return IS_ZH_BUNDLE ? (d.getMonth() + 1) + '月' + d.getDate() + '日' : fmtShortDate.format(d);
    }
    return IS_ZH_BUNDLE
      ? d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日'
      : fmtFullDate.format(d);
  }

  function isIgnoredUrl(url) {
    if (!url || typeof url !== 'string') {
      return true;
    }
    return (
      url.startsWith('chrome-extension://') ||
      url.startsWith('extension://') ||
      url.startsWith('edge://newtab') ||
      url.startsWith('chrome://newtab') ||
      url.startsWith('about:blank')
    );
  }

  function isSafeNavigableUrl(url) {
    if (!url || typeof url !== 'string') {
      return false;
    }
    try {
      const parsed = new URL(url);
      return (
        parsed.protocol === 'https:' ||
        parsed.protocol === 'http:' ||
        parsed.protocol === 'edge:' ||
        parsed.protocol === 'chrome:' ||
        parsed.protocol === 'file:'
      );
    } catch (_err) {
      return false;
    }
  }

  function getHostnameLabel(url) {
    try {
      const parsed = new URL(url);
      const host = parsed.hostname.replace(/^www\./i, '');
      return host || url;
    } catch (_err) {
      return url;
    }
  }

  function getSiteHostKey(url) {
    try {
      const parsed = new URL(url);
      const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();
      return host || url;
    } catch (_err) {
      return url;
    }
  }

  function getMonogramChar(title, url) {
    const source = (getHostnameLabel(url) || title || '').trim();
    for (let i = 0; i < source.length; i += 1) {
      const ch = source[i];
      if (/[\w\u4e00-\u9fa5]/.test(ch)) {
        return ch.toUpperCase();
      }
    }
    const fallback = (title || '').trim();
    return fallback ? fallback[0].toUpperCase() : '·';
  }

  function buildIconNode(url, title, lazy) {
    const box = document.createElement('span');
    box.className = 'site-icon-box';

    const monogram = document.createElement('span');
    monogram.className = 'site-monogram';
    monogram.textContent = getMonogramChar(title, url);
    box.appendChild(monogram);

    if (hasFaviconUrl) {
      const img = document.createElement('img');
      img.className = 'site-favicon';
      img.alt = '';
      img.decoding = 'async';
      if (lazy) {
        img.loading = 'lazy';
      }
      monogram.hidden = true;
      img.addEventListener('error', () => {
        img.hidden = true;
        monogram.hidden = false;
      });
      img.src = chrome.runtime.getURL('/_favicon/') + '?pageUrl=' + encodeURIComponent(url) + '&size=32';
      box.appendChild(img);
    }

    return box;
  }

  function createFolderSvg() {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'folder-icon');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z');
    svg.appendChild(path);
    return svg;
  }

  function createEmptyMessage(text) {
    const p = document.createElement('p');
    p.className = 'empty-state';
    p.textContent = text;
    return p;
  }

  function getDayStats(dateKey) {
    const entry = state.cache.days[dateKey];
    if (!entry || typeof entry !== 'object') {
      return { v: 0, b: 0 };
    }
    const v = typeof entry.v === 'number' && entry.v > 0 ? entry.v : 0;
    const b = typeof entry.b === 'number' && entry.b > 0 ? entry.b : 0;
    return { v, b };
  }

  function computeThresholds(today) {
    const cutoffKey = toLocalDateKey(addDays(today, -364));
    const todayKey = toLocalDateKey(today);
    const scores = [];
    const days = state.cache.days;
    const keys = Object.keys(days);

    for (let i = 0; i < keys.length; i += 1) {
      const key = keys[i];
      if (key < cutoffKey || key > todayKey) {
        continue;
      }
      const entry = days[key];
      if (!entry) {
        continue;
      }
      const score = entry.b > 0 ? entry.b : entry.v > 0 ? 1 : 0;
      if (score > 0) {
        scores.push(score);
      }
    }

    scores.sort((a, b) => a - b);
    const p90 = scores.length > 0 ? scores[Math.min(scores.length - 1, Math.floor(scores.length * 0.9))] : 0;
    const ref = Math.max(p90, MIN_THRESHOLD_REF);

    const t1 = Math.max(1, Math.round(ref * 0.25));
    const t2 = Math.max(t1 + 1, Math.round(ref * 0.5));
    const t3 = Math.max(t2 + 1, Math.round(ref * 0.75));
    return { t1, t2, t3 };
  }

  function getLevel(dayStats, thresholds) {
    if (!dayStats || (dayStats.b <= 0 && dayStats.v <= 0)) {
      return 0;
    }
    const score = dayStats.b > 0 ? dayStats.b : 1;
    if (score <= thresholds.t1) {
      return 1;
    }
    if (score <= thresholds.t2) {
      return 2;
    }
    if (score <= thresholds.t3) {
      return 3;
    }
    return 4;
  }

  const initialToday = getToday();
  const state = {
    cache: createEmptyCache(),
    theme: getSystemTheme(),
    palette: 'classic',
    isPaletteOpen: false,
    hasManualTheme: false,
    showSeconds: false,
    selectedYear: initialToday.getFullYear(),
    selectedMonth: initialToday.getMonth(),
    lastRenderedDateKey: toLocalDateKey(initialToday),
    libraryTab: 'topsites',
    topSites: [],
    hasLoadedTopSites: false,
    topSitesLoadSeq: 0,
    hiddenTopHosts: new Set(),
    bookmarkStack: [],
    hasLoadedBookmarks: false,
    bookmarksStale: false,
    bookmarksLoadSeq: 0,
    selectedHistoryDateKey: toLocalDateKey(initialToday),
    dayHistoryItems: [],
    historyRenderedCount: 0,
    hasLoadedDayHistory: false,
    loadedHistoryDateKey: null,
    todayHistoryStale: false,
    isLoadingDayHistory: false,
    historyLoadSeq: 0,
    lastRemovedSite: null,
    isInitialSyncing: false,
    isSyncing: false,
    lastSyncAttemptMs: 0,
    activeTooltipTarget: null
  };

  function persistSetting(key, value) {
    if (!hasStorage) {
      return;
    }
    chrome.storage.local.set({ [key]: value }).catch(() => {});
  }

  // ── Clock ──────────────────────────────────────────────────────────────

  function updateClock() {
    const now = new Date();
    el.clockHours.textContent = pad2(now.getHours());
    el.clockMinutes.textContent = pad2(now.getMinutes());
    el.clockSeconds.textContent = pad2(now.getSeconds());
    el.clockSecondsWrap.hidden = !state.showSeconds;
    el.clockTime.classList.toggle('has-seconds', state.showSeconds);

    el.clockDate.textContent = formatClockDate(now);

    const prevDateKey = state.lastRenderedDateKey;
    const todayKey = toLocalDateKey(now);
    if (todayKey !== prevDateKey) {
      state.lastRenderedDateKey = todayKey;
      if (state.selectedHistoryDateKey === prevDateKey) {
        state.selectedHistoryDateKey = todayKey;
        if (state.libraryTab === 'history') {
          loadDayHistory(todayKey);
        } else {
          state.hasLoadedDayHistory = false;
          state.loadedHistoryDateKey = null;
          state.dayHistoryItems = [];
        }
      }
      renderHeatmap();
      renderLibrary();
    }
  }

  function clearClockTimer() {
    if (clockTimerId !== null) {
      clearTimeout(clockTimerId);
      clockTimerId = null;
    }
  }

  function scheduleClockTick() {
    clearClockTimer();
    if (document.visibilityState !== 'visible') {
      return;
    }
    const now = new Date();
    const delay = state.showSeconds
      ? 1000 - now.getMilliseconds() + 10
      : (60 - now.getSeconds()) * 1000 - now.getMilliseconds() + 20;
    clockTimerId = setTimeout(() => {
      updateClock();
      scheduleClockTick();
    }, delay);
  }

  // ── Theme ──────────────────────────────────────────────────────────────

  function applyTheme(theme, persist) {
    const next = theme === 'dark' ? 'dark' : 'light';
    state.theme = next;
    document.documentElement.dataset.theme = next;

    const label = next === 'dark'
      ? t('themeSwitchToLight', undefined, 'Switch to light theme')
      : t('themeSwitchToDark', undefined, 'Switch to dark theme');
    el.btnTheme.title = label;
    el.btnTheme.setAttribute('aria-label', label);

    if (oceanController) {
      oceanController.setTheme(next);
    }

    if (persist) {
      persistSetting(STORAGE_THEME_KEY, next);
    }
  }

  function applyPalette(palette, persist) {
    const next = VALID_PALETTES.has(palette) ? palette : 'classic';
    state.palette = next;
    document.documentElement.dataset.palette = next;

    const options = el.themePopover.querySelectorAll('[data-palette-option]');
    for (let i = 0; i < options.length; i += 1) {
      const opt = options[i];
      opt.setAttribute('aria-checked', String(opt.dataset.paletteOption === next));
    }

    if (oceanController && typeof oceanController.setPalette === 'function') {
      oceanController.setPalette(next);
    }

    if (persist) {
      persistSetting(STORAGE_PALETTE_KEY, next);
    }
  }

  function setPaletteMenuOpen(open) {
    const next = Boolean(open);
    state.isPaletteOpen = next;
    el.themePopover.hidden = !next;
    el.btnPalette.setAttribute('aria-expanded', String(next));
  }

  // ── Top Sites ──────────────────────────────────────────────────────────

  function normalizeTopSitesCache(raw, hiddenHosts) {
    if (!Array.isArray(raw)) {
      return [];
    }
    const result = [];
    const seenHosts = new Set(hiddenHosts);
    for (let i = 0; i < raw.length && result.length < MAX_TOP_SITES; i += 1) {
      const item = raw[i];
      if (!item || typeof item.url !== 'string' || !isSafeNavigableUrl(item.url) || isIgnoredUrl(item.url)) {
        continue;
      }
      const hostKey = getSiteHostKey(item.url);
      if (seenHosts.has(hostKey)) {
        continue;
      }
      seenHosts.add(hostKey);
      result.push({
        url: item.url,
        title: typeof item.title === 'string' ? item.title : ''
      });
    }
    return result;
  }

  function areSiteListsEqual(a, b) {
    if (a.length !== b.length) {
      return false;
    }
    for (let i = 0; i < a.length; i += 1) {
      if (a[i].url !== b[i].url || a[i].title !== b[i].title) {
        return false;
      }
    }
    return true;
  }

  function hideUndoToast() {
    if (undoTimerId !== null) {
      clearTimeout(undoTimerId);
      undoTimerId = null;
    }
    undoDeadlineMs = 0;
    undoRemainingMs = 0;
    undoPaused = false;
    el.undoToastProgress.classList.remove('is-running', 'is-paused');
    state.lastRemovedSite = null;
    el.undoToast.hidden = true;
  }

  function showUndoToast(hostKey, title) {
    if (undoTimerId !== null) {
      clearTimeout(undoTimerId);
      undoTimerId = null;
    }
    state.lastRemovedSite = { hostKey, title };
    const siteLabel = title || hostKey;
    el.undoToastText.textContent = t('toastRemoved', siteLabel, 'Removed ' + siteLabel);
    el.undoToast.hidden = false;
    el.undoToastProgress.classList.remove('is-running', 'is-paused');
    void el.undoToastProgress.offsetWidth;
    el.undoToastProgress.classList.add('is-running');
    undoPaused = false;
    undoRemainingMs = UNDO_TOAST_MS;
    undoDeadlineMs = Date.now() + UNDO_TOAST_MS;
    undoTimerId = setTimeout(hideUndoToast, UNDO_TOAST_MS);
  }

  function pauseUndoToast() {
    if (el.undoToast.hidden || undoPaused) {
      return;
    }
    if (undoTimerId !== null) {
      clearTimeout(undoTimerId);
      undoTimerId = null;
    }
    undoRemainingMs = Math.max(200, undoDeadlineMs - Date.now());
    undoPaused = true;
    el.undoToastProgress.classList.add('is-paused');
  }

  function resumeUndoToast() {
    if (el.undoToast.hidden || !undoPaused) {
      return;
    }
    undoPaused = false;
    el.undoToastProgress.classList.remove('is-paused');
    undoDeadlineMs = Date.now() + undoRemainingMs;
    undoTimerId = setTimeout(hideUndoToast, undoRemainingMs);
  }

  function undoHideTopSite() {
    if (!state.lastRemovedSite) {
      return;
    }
    const { hostKey } = state.lastRemovedSite;
    hideUndoToast();
    state.hiddenTopHosts.delete(hostKey);
    persistSetting(STORAGE_HIDDEN_SITES_KEY, Array.from(state.hiddenTopHosts));
    loadTopSites();
  }

  async function loadTopSites() {
    const seq = ++state.topSitesLoadSeq;
    const sites = [];
    const seenHosts = new Set(state.hiddenTopHosts);

    if (hasTopSites) {
      try {
        const rawSites = await chrome.topSites.get();
        if (seq !== state.topSitesLoadSeq) {
          return;
        }
        if (Array.isArray(rawSites)) {
          for (let i = 0; i < rawSites.length && sites.length < MAX_TOP_SITES; i += 1) {
            const item = rawSites[i];
            if (!item || !isSafeNavigableUrl(item.url) || isIgnoredUrl(item.url)) {
              continue;
            }
            const hostKey = getSiteHostKey(item.url);
            if (seenHosts.has(hostKey)) {
              continue;
            }
            seenHosts.add(hostKey);
            sites.push({ url: item.url, title: item.title || '' });
          }
        }
      } catch (_err) {
        // Ignore topSites read errors and fall back to local history.
      }
    }

    if (sites.length < MAX_TOP_SITES && hasHistory) {
      try {
        const historyItems = await chrome.history.search({ text: '', startTime: 0, maxResults: 500 });
        if (seq !== state.topSitesLoadSeq) {
          return;
        }
        const byHost = new Map();

        for (let i = 0; i < historyItems.length; i += 1) {
          const item = historyItems[i];
          if (!item || !isSafeNavigableUrl(item.url) || isIgnoredUrl(item.url)) {
            continue;
          }
          const hostKey = getSiteHostKey(item.url);
          if (seenHosts.has(hostKey)) {
            continue;
          }

          let isRoot = false;
          try {
            const parsed = new URL(item.url);
            isRoot = (parsed.pathname === '/' || parsed.pathname === '') && !parsed.search && !parsed.hash;
          } catch (_err) {
            isRoot = false;
          }

          const count = typeof item.visitCount === 'number' && item.visitCount > 0 ? item.visitCount : 1;
          let group = byHost.get(hostKey);
          if (!group) {
            group = {
              totalVisits: 0,
              bestUrl: item.url,
              bestTitle: item.title || '',
              bestCount: count,
              rootUrl: isRoot ? item.url : '',
              rootTitle: isRoot ? (item.title || '') : '',
              rootCount: isRoot ? count : 0
            };
            byHost.set(hostKey, group);
          } else {
            if (count > group.bestCount) {
              group.bestUrl = item.url;
              group.bestTitle = item.title || '';
              group.bestCount = count;
            }
            if (isRoot && count >= group.rootCount) {
              group.rootUrl = item.url;
              group.rootTitle = item.title || '';
              group.rootCount = count;
            }
          }
          group.totalVisits += count;
        }

        const ranked = Array.from(byHost.values()).sort((a, b) => b.totalVisits - a.totalVisits);
        for (let i = 0; i < ranked.length && sites.length < MAX_TOP_SITES; i += 1) {
          const entry = ranked[i];
          sites.push({
            url: entry.rootUrl || entry.bestUrl,
            title: entry.rootUrl ? (entry.rootTitle || entry.bestTitle) : entry.bestTitle
          });
        }
      } catch (_err) {
        // Keep whatever topSites entries were already collected.
      }
    }

    if (seq !== state.topSitesLoadSeq) {
      return;
    }

    const nextSites = sites.slice(0, MAX_TOP_SITES);
    const prevHadLoaded = state.hasLoadedTopSites;
    const changed = !areSiteListsEqual(state.topSites, nextSites);
    state.topSites = nextSites;
    state.hasLoadedTopSites = true;

    if (changed) {
      persistSetting(STORAGE_TOPSITES_CACHE_KEY, state.topSites);
    }

    if (state.libraryTab === 'topsites' && (changed || (!prevHadLoaded && state.topSites.length === 0))) {
      renderLibrary();
    }
  }

  function hideTopSite(hostKey, title) {
    if (!hostKey) {
      return;
    }
    state.hiddenTopHosts.add(hostKey);
    persistSetting(STORAGE_HIDDEN_SITES_KEY, Array.from(state.hiddenTopHosts));
    state.topSites = state.topSites.filter((s) => getSiteHostKey(s.url) !== hostKey);
    persistSetting(STORAGE_TOPSITES_CACHE_KEY, state.topSites);
    renderLibrary();
    showUndoToast(hostKey, title);
    loadTopSites();
  }

  // ── Bookmarks & Recent History ─────────────────────────────────────────

  function findBookmarksBar(tree) {
    if (!Array.isArray(tree) || !tree[0] || !Array.isArray(tree[0].children)) {
      return null;
    }
    const roots = tree[0].children;
    for (let i = 0; i < roots.length; i += 1) {
      const node = roots[i];
      if (
        node.folderType === 'bookmarks-bar' ||
        node.id === '1' ||
        node.title === '收藏夹栏' ||
        node.title === '我的最愛列' ||
        node.title === '書籤列' ||
        node.title === 'Bookmarks bar' ||
        node.title === 'Favorites bar'
      ) {
        return node;
      }
    }
    return roots[0] || null;
  }

  async function loadBookmarks(preservePath) {
    const seq = ++state.bookmarksLoadSeq;
    const prevIds = preservePath && state.bookmarkStack.length > 1
      ? state.bookmarkStack.slice(1).map((n) => n.id)
      : [];

    if (!hasBookmarks) {
      state.bookmarkStack = [];
      state.hasLoadedBookmarks = true;
      state.bookmarksStale = false;
      if (state.libraryTab === 'bookmarks') {
        renderLibrary();
      }
      return;
    }
    try {
      const tree = await chrome.bookmarks.getTree();
      if (seq !== state.bookmarksLoadSeq) {
        return;
      }
      const bar = findBookmarksBar(tree);
      const nextStack = bar ? [bar] : [];
      if (bar && prevIds.length > 0) {
        let current = bar;
        for (let i = 0; i < prevIds.length; i += 1) {
          if (!Array.isArray(current.children)) {
            break;
          }
          const match = current.children.find((child) => child.id === prevIds[i] && Array.isArray(child.children));
          if (!match) {
            break;
          }
          nextStack.push(match);
          current = match;
        }
      }
      state.bookmarkStack = nextStack;
    } catch (_err) {
      if (seq !== state.bookmarksLoadSeq) {
        return;
      }
      state.bookmarkStack = [];
    }
    state.hasLoadedBookmarks = true;
    state.bookmarksStale = false;
    if (state.libraryTab === 'bookmarks') {
      renderLibrary();
    }
  }

  async function loadDayHistory(dateKey) {
    const todayKey = toLocalDateKey(getToday());
    const isPastDay = dateKey < todayKey;
    if (isPastDay && dayHistoryCache.has(dateKey)) {
      state.historyLoadSeq += 1;
      state.dayHistoryItems = dayHistoryCache.get(dateKey);
      state.loadedHistoryDateKey = dateKey;
      state.hasLoadedDayHistory = true;
      state.isLoadingDayHistory = false;
      if (state.libraryTab === 'history') {
        renderLibrary();
      }
      return;
    }

    const seq = ++state.historyLoadSeq;
    if (!hasHistory) {
      state.dayHistoryItems = [];
      state.loadedHistoryDateKey = dateKey;
      state.hasLoadedDayHistory = true;
      state.isLoadingDayHistory = false;
      if (state.libraryTab === 'history') {
        renderLibrary();
      }
      return;
    }

    state.isLoadingDayHistory = true;
    state.dayHistoryItems = [];
    if (state.libraryTab === 'history') {
      renderLibrary();
    }

    try {
      const dayStartDate = parseLocalDateKey(dateKey);
      const dayStartMs = dayStartDate.getTime();
      const dayEndMs = addDays(dayStartDate, 1).getTime();

      const items = await chrome.history.search({ text: '', startTime: dayStartMs, maxResults: 100000 });
      if (seq !== state.historyLoadSeq) {
        return;
      }

      const results = [];
      const checkItems = [];

      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        if (
          !item ||
          !isSafeNavigableUrl(item.url) ||
          isIgnoredUrl(item.url) ||
          !item.lastVisitTime ||
          item.lastVisitTime < dayStartMs
        ) {
          continue;
        }
        if (item.lastVisitTime < dayEndMs) {
          results.push({
            url: item.url,
            title: item.title || '',
            visitTime: item.lastVisitTime
          });
        } else if (item.visitCount > 1) {
          checkItems.push(item);
        }
      }

      for (let offset = 0; offset < checkItems.length; offset += BATCH_SIZE) {
        const batch = checkItems.slice(offset, offset + BATCH_SIZE);
        const visitLists = await Promise.all(
          batch.map((item) => chrome.history.getVisits({ url: item.url }).catch(() => []))
        );
        if (seq !== state.historyLoadSeq) {
          return;
        }
        for (let j = 0; j < visitLists.length; j += 1) {
          const visits = visitLists[j];
          let latestMs = 0;
          for (let k = 0; k < visits.length; k += 1) {
            const visit = visits[k];
            if (
              !visit ||
              visit.transition === 'auto_subframe' ||
              !visit.visitTime ||
              visit.visitTime < dayStartMs ||
              visit.visitTime >= dayEndMs
            ) {
              continue;
            }
            if (visit.visitTime > latestMs) {
              latestMs = visit.visitTime;
            }
          }
          if (latestMs > 0) {
            results.push({
              url: batch[j].url,
              title: batch[j].title || '',
              visitTime: latestMs
            });
          }
        }
      }

      results.sort((a, b) => b.visitTime - a.visitTime);
      state.dayHistoryItems = results;
      state.loadedHistoryDateKey = dateKey;
      state.hasLoadedDayHistory = true;

      const currentTodayKey = toLocalDateKey(getToday());
      if (dateKey === currentTodayKey) {
        state.todayHistoryStale = false;
      } else if (dateKey < currentTodayKey) {
        if (dayHistoryCache.size >= MAX_DAY_HISTORY_CACHE) {
          const oldest = dayHistoryCache.keys().next().value;
          dayHistoryCache.delete(oldest);
        }
        dayHistoryCache.set(dateKey, results);
      }
    } catch (_err) {
      if (seq !== state.historyLoadSeq) {
        return;
      }
      state.dayHistoryItems = [];
      state.hasLoadedDayHistory = true;
    } finally {
      if (seq === state.historyLoadSeq) {
        state.isLoadingDayHistory = false;
        if (state.libraryTab === 'history') {
          renderLibrary();
        }
      }
    }
  }

  function selectHistoryDate(dateKey, options) {
    const opts = options || {};
    const today = getToday();
    const todayKey = toLocalDateKey(today);
    const clampedKey = dateKey > todayKey ? todayKey : dateKey;
    const targetDate = parseLocalDateKey(clampedKey);

    state.selectedHistoryDateKey = clampedKey;

    if (opts.syncCalendar !== false) {
      state.selectedYear = targetDate.getFullYear();
      state.selectedMonth = targetDate.getMonth();
    }

    if (opts.openTab) {
      state.libraryTab = 'history';
      persistSetting(STORAGE_LIB_TAB_KEY, 'history');
    }

    hideTooltip();
    renderHeatmap();
    loadDayHistory(clampedKey);
  }

  function shiftHistoryDay(delta) {
    const current = parseLocalDateKey(state.selectedHistoryDateKey);
    const nextKey = toLocalDateKey(addDays(current, delta));
    selectHistoryDate(nextKey, { syncCalendar: true });
  }

  function setLibraryTab(tab, persist) {
    state.libraryTab = tab === 'bookmarks' || tab === 'history' ? tab : 'topsites';
    if (persist) {
      persistSetting(STORAGE_LIB_TAB_KEY, state.libraryTab);
    }
    renderHeatmap();
    renderLibrary();

    if (state.libraryTab === 'topsites') {
      if (!state.hasLoadedTopSites) {
        loadTopSites();
      }
    } else if (state.libraryTab === 'bookmarks') {
      if (!state.hasLoadedBookmarks || state.bookmarksStale) {
        loadBookmarks(state.hasLoadedBookmarks);
      }
    } else {
      const todayKey = toLocalDateKey(getToday());
      if (
        !state.hasLoadedDayHistory ||
        state.loadedHistoryDateKey !== state.selectedHistoryDateKey ||
        (state.todayHistoryStale && state.selectedHistoryDateKey === todayKey)
      ) {
        loadDayHistory(state.selectedHistoryDateKey);
      }
    }
  }

  function renderLibrary() {
    const isTopSites = state.libraryTab === 'topsites';
    const isBookmarks = state.libraryTab === 'bookmarks';
    const isHistory = state.libraryTab === 'history';

    el.btnLibTopSites.setAttribute('aria-selected', String(isTopSites));
    el.btnLibBookmarks.setAttribute('aria-selected', String(isBookmarks));
    el.btnLibHistory.setAttribute('aria-selected', String(isHistory));
    el.libraryBody.dataset.tab = state.libraryTab;
    el.historyNav.hidden = !isHistory;

    if (isTopSites) {
      el.btnBmBack.hidden = true;

      if (state.topSites.length === 0) {
        if (!state.hasLoadedTopSites) {
          el.libraryBody.replaceChildren();
          return;
        }
        el.libraryBody.replaceChildren(createEmptyMessage(t('emptyTopSites', undefined, 'No top sites yet')));
        return;
      }

      const grid = document.createElement('div');
      grid.className = 'topsites-grid';

      for (let i = 0; i < state.topSites.length; i += 1) {
        const site = state.topSites[i];
        const title = (site.title || '').trim() || getHostnameLabel(site.url);
        const tile = document.createElement('div');
        tile.className = 'site-tile';

        const link = document.createElement('a');
        link.className = 'site-tile-link';
        link.href = site.url;
        link.title = title + '\n' + site.url;

        const label = document.createElement('span');
        label.className = 'site-label';
        label.textContent = title;

        link.appendChild(buildIconNode(site.url, title));
        link.appendChild(label);

        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'site-remove-btn';
        removeBtn.textContent = '×';
        removeBtn.title = t('removeBtnTitle', undefined, 'Remove');
        removeBtn.setAttribute('aria-label', t('removeBtnAria', title, 'Remove ' + title));
        removeBtn.dataset.host = getSiteHostKey(site.url);
        removeBtn.dataset.title = title;

        tile.appendChild(link);
        tile.appendChild(removeBtn);
        grid.appendChild(tile);
      }

      el.libraryBody.replaceChildren(grid);
      return;
    }

    if (isBookmarks) {
      const stackLen = state.bookmarkStack.length;
      const current = stackLen > 0 ? state.bookmarkStack[stackLen - 1] : null;
      if (stackLen > 1) {
        el.btnBmBack.hidden = false;
        el.bmFolderName.textContent = (current && current.title) ? current.title : t('defaultFolderName', undefined, 'Folder');
      } else {
        el.btnBmBack.hidden = true;
        el.bmFolderName.textContent = '';
      }

      const children = current && Array.isArray(current.children) ? current.children : [];
      if (children.length === 0) {
        if (!state.hasLoadedBookmarks) {
          el.libraryBody.replaceChildren();
          return;
        }
        el.libraryBody.replaceChildren(createEmptyMessage(t('emptyFolder', undefined, 'This folder is empty')));
        return;
      }

      const grid = document.createElement('div');
      grid.className = 'bookmarks-grid';

      for (let i = 0; i < children.length; i += 1) {
        const node = children[i];
        if (Array.isArray(node.children)) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'lib-item lib-folder';
          const folderName = (node.title || '').trim() || t('defaultFolderName', undefined, 'Folder');
          btn.title = folderName;

          const label = document.createElement('span');
          label.className = 'site-label';
          label.textContent = folderName;

          const count = document.createElement('span');
          count.className = 'folder-count';
          count.textContent = String(node.children.length);

          btn.appendChild(createFolderSvg());
          btn.appendChild(label);
          btn.appendChild(count);
          btn.addEventListener('click', () => {
            state.bookmarkStack.push(node);
            renderLibrary();
          });
          grid.appendChild(btn);
        } else if (isSafeNavigableUrl(node.url)) {
          const title = (node.title || '').trim() || getHostnameLabel(node.url);
          const link = document.createElement('a');
          link.className = 'lib-item lib-link';
          link.href = node.url;
          link.title = title + '\n' + node.url;

          const label = document.createElement('span');
          label.className = 'site-label';
          label.textContent = title;

          link.appendChild(buildIconNode(node.url, title, true));
          link.appendChild(label);
          grid.appendChild(link);
        }
      }

      if (grid.childNodes.length === 0) {
        el.libraryBody.replaceChildren(createEmptyMessage(t('emptyBookmarks', undefined, 'No bookmarks to display')));
      } else {
        el.libraryBody.replaceChildren(grid);
      }
      return;
    }

    el.btnBmBack.hidden = true;

    const today = getToday();
    const todayKey = toLocalDateKey(today);
    el.historyDateTitle.textContent = formatHistoryDateLabel(state.selectedHistoryDateKey, today);
    el.nextHistoryDay.disabled = state.selectedHistoryDateKey >= todayKey;

    if (state.isLoadingDayHistory && state.dayHistoryItems.length === 0) {
      el.libraryBody.replaceChildren(createEmptyMessage(t('loadingDayHistory', undefined, 'Loading history…')));
      return;
    }

    if (state.dayHistoryItems.length === 0) {
      const dayStats = getDayStats(state.selectedHistoryDateKey);
      const emptyText =
        dayStats.v > 0 || dayStats.b > 0
          ? t('historyRetentionLimit', undefined, 'Browser only keeps ~90 days of history details')
          : t('emptyDayHistory', undefined, 'No browsing history for this day');
      el.libraryBody.replaceChildren(createEmptyMessage(emptyText));
      return;
    }

    const list = document.createElement('div');
    list.className = 'history-grid';
    state.historyRenderedCount = 0;
    appendHistoryChunk(list);
    el.libraryBody.replaceChildren(list);
    el.libraryBody.scrollTop = 0;
  }

  function createHistoryItemNode(item) {
    const title = (item.title || '').trim() || getHostnameLabel(item.url);
    const link = document.createElement('a');
    link.className = 'history-item';
    link.href = item.url;
    link.title = title + '\n' + item.url;

    const label = document.createElement('span');
    label.className = 'site-label';
    label.textContent = title;

    const time = document.createElement('span');
    time.className = 'history-time';
    time.textContent = typeof item.visitTime === 'number' ? formatClockTime(item.visitTime) : '';

    link.appendChild(buildIconNode(item.url, title, true));
    link.appendChild(label);
    link.appendChild(time);
    return link;
  }

  function appendHistoryChunk(listEl) {
    const total = state.dayHistoryItems.length;
    const start = state.historyRenderedCount;
    if (!listEl || start >= total) {
      return;
    }
    const end = Math.min(total, start + HISTORY_RENDER_CHUNK);
    const frag = document.createDocumentFragment();
    for (let i = start; i < end; i += 1) {
      frag.appendChild(createHistoryItemNode(state.dayHistoryItems[i]));
    }
    listEl.appendChild(frag);
    state.historyRenderedCount = end;
  }

  // ── Monthly Heatmap ────────────────────────────────────────────────────

  function shiftMonth(delta) {
    const today = getToday();
    const target = new Date(state.selectedYear, state.selectedMonth + delta, 1);
    const maxYear = today.getFullYear();
    const maxMonth = today.getMonth();
    if (target.getFullYear() > maxYear || (target.getFullYear() === maxYear && target.getMonth() > maxMonth)) {
      return;
    }
    state.selectedYear = target.getFullYear();
    state.selectedMonth = target.getMonth();
    hideTooltip();
    renderHeatmap();
  }

  function resetToCurrentMonth() {
    const today = getToday();
    state.selectedYear = today.getFullYear();
    state.selectedMonth = today.getMonth();
    hideTooltip();
    renderHeatmap();
  }

  function renderHeatmap() {
    const today = getToday();
    state.lastRenderedDateKey = toLocalDateKey(today);
    const thresholds = computeThresholds(today);
    const year = state.selectedYear;
    const month = state.selectedMonth;
    const todayKey = toLocalDateKey(today);
    const todayMs = today.getTime();
    const isCurrentMonth = year === today.getFullYear() && month === today.getMonth();

    el.monthTitle.textContent = formatMonthTitle(year, month);
    el.nextMonth.disabled = isCurrentMonth;

    const firstDay = new Date(year, month, 1);
    const leadingPads = firstDay.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    let monthVisits = 0;
    let monthActiveDays = 0;
    let monthBuckets = 0;

    const frag = document.createDocumentFragment();

    for (let i = 0; i < leadingPads; i += 1) {
      const pad = document.createElement('div');
      pad.className = 'month-pad';
      pad.setAttribute('aria-hidden', 'true');
      frag.appendChild(pad);
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
      const cellDate = new Date(year, month, day);
      const cell = document.createElement('div');
      cell.textContent = String(day);

      if (cellDate.getTime() > todayMs) {
        cell.className = 'month-cell is-future';
        cell.dataset.level = '0';
        frag.appendChild(cell);
        continue;
      }

      const key = toLocalDateKey(cellDate);
      const stats = getDayStats(key);
      const level = getLevel(stats, thresholds);

      let cellClass = key === todayKey ? 'month-cell is-today' : 'month-cell';
      if (state.libraryTab === 'history' && key === state.selectedHistoryDateKey && key !== todayKey) {
        cellClass += ' is-selected';
      }
      cell.className = cellClass;
      cell.dataset.date = key;
      cell.dataset.level = String(level);
      frag.appendChild(cell);

      if (stats.v > 0 || stats.b > 0) {
        monthVisits += stats.v;
        monthActiveDays += 1;
        monthBuckets += stats.b;
      }
    }

    el.monthGrid.replaceChildren(frag);

    if (state.isInitialSyncing && monthVisits === 0) {
      el.summary.textContent = t('summarySyncing', undefined, 'Indexing local browsing history…');
    } else if (monthActiveDays > 0) {
      const daysText = monthActiveDays === 1
        ? t('unitDayOne', undefined, '1 day')
        : t('unitDays', formatNumber(monthActiveDays), formatNumber(monthActiveDays) + ' days');
      const visitsText = monthVisits === 1
        ? t('unitVisitOne', undefined, '1 visit')
        : t('unitVisits', formatNumber(monthVisits), formatNumber(monthVisits) + ' visits');
      const durationText = formatActiveDuration(monthBuckets);
      el.summary.textContent = durationText
        ? t('summaryActiveWithDuration', [daysText, visitsText, durationText], daysText + ' · ' + visitsText + ' · ~' + durationText)
        : t('summaryActive', [daysText, visitsText], daysText + ' · ' + visitsText);
    } else {
      el.summary.textContent = t('summaryEmptyMonth', undefined, 'No browsing history this month');
    }
  }

  function showTooltip(target) {
    const dateKey = target.dataset.date;
    if (!dateKey) {
      hideTooltip();
      return;
    }

    const date = parseLocalDateKey(dateKey);
    const stats = getDayStats(dateKey);
    const headingText = formatTooltipHeading(date);
    let detailText = t('tooltipNoActivity', undefined, 'No browsing history');
    if (stats.v > 0 || stats.b > 0) {
      const visitsText = stats.v === 1
        ? t('tooltipVisitOne', undefined, '1 visit')
        : t('tooltipVisits', formatNumber(stats.v), formatNumber(stats.v) + ' visits');
      const durationText = formatActiveDuration(stats.b);
      detailText = durationText
        ? t('tooltipDetailWithDuration', [durationText, visitsText], 'Active ~' + durationText + ' · ' + visitsText)
        : visitsText;
    }

    const line1 = document.createElement('div');
    line1.className = 'tooltip-date';
    line1.textContent = headingText;

    const line2 = document.createElement('div');
    line2.className = 'tooltip-detail';
    line2.textContent = detailText;

    el.tooltip.replaceChildren(line1, line2);
    el.tooltip.hidden = false;

    const rect = target.getBoundingClientRect();
    const tipRect = el.tooltip.getBoundingClientRect();
    const margin = 8;

    let left = rect.left + rect.width / 2 - tipRect.width / 2;
    left = Math.max(margin, Math.min(window.innerWidth - tipRect.width - margin, left));

    let top = rect.top - tipRect.height - 8;
    if (top < margin) {
      top = rect.bottom + 8;
    }

    el.tooltip.style.left = Math.round(left) + 'px';
    el.tooltip.style.top = Math.round(top) + 'px';
    state.activeTooltipTarget = target;
  }

  function hideTooltip() {
    el.tooltip.hidden = true;
    state.activeTooltipTarget = null;
  }

  async function syncHistory() {
    if (!hasHistory || !hasStorage || state.isSyncing) {
      return;
    }

    state.isSyncing = true;
    state.lastSyncAttemptMs = Date.now();
    const isInitial = state.cache.lastSyncDateKey === null;
    if (isInitial) {
      state.isInitialSyncing = true;
      renderHeatmap();
    }

    try {
      const today = getToday();
      const todayKey = toLocalDateKey(today);
      const nowMs = Date.now();
      const syncStartMs = state.cache.lastSyncDateKey
        ? parseLocalDateKey(state.cache.lastSyncDateKey).getTime()
        : 0;

      const items = await chrome.history.search({
        text: '',
        startTime: syncStartMs,
        maxResults: 100000
      });

      const freshMap = new Map();

      function recordVisit(ms) {
        if (typeof ms !== 'number' || ms < syncStartMs || ms > nowMs + FUTURE_CLOCK_SLACK_MS) {
          return;
        }
        const d = new Date(ms);
        const key = toLocalDateKey(d);
        let entry = freshMap.get(key);
        if (!entry) {
          entry = { v: 0, buckets: new Set() };
          freshMap.set(key, entry);
        }
        entry.v += 1;
        entry.buckets.add(getBucketIndex(d));
      }

      const multiVisitUrls = [];
      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        if (!item || isIgnoredUrl(item.url) || !item.lastVisitTime || item.lastVisitTime < syncStartMs || !item.visitCount) {
          continue;
        }
        if (item.visitCount === 1) {
          recordVisit(item.lastVisitTime);
        } else {
          multiVisitUrls.push(item.url);
        }
      }

      for (let offset = 0; offset < multiVisitUrls.length; offset += BATCH_SIZE) {
        const batch = multiVisitUrls.slice(offset, offset + BATCH_SIZE);
        const visitLists = await Promise.all(
          batch.map((url) => chrome.history.getVisits({ url }).catch(() => []))
        );
        for (let j = 0; j < visitLists.length; j += 1) {
          const visits = visitLists[j];
          for (let k = 0; k < visits.length; k += 1) {
            const visit = visits[k];
            if (!visit || visit.transition === 'auto_subframe' || !visit.visitTime || visit.visitTime < syncStartMs) {
              continue;
            }
            recordVisit(visit.visitTime);
          }
        }
      }

      freshMap.forEach((fresh, key) => {
        const prev = state.cache.days[key];
        const nextV = prev && typeof prev.v === 'number' ? Math.max(prev.v, fresh.v) : fresh.v;
        const nextB = prev && typeof prev.b === 'number' ? Math.max(prev.b, fresh.buckets.size) : fresh.buckets.size;
        state.cache.days[key] = { v: nextV, b: nextB };
      });

      state.cache.lastSyncDateKey = todayKey;
      state.cache.lastSyncMs = Date.now();

      await chrome.storage.local.set({ [STORAGE_CACHE_KEY]: state.cache });
    } catch (_err) {
      // Keep existing cached data and avoid throwing into the new tab page.
    } finally {
      state.isInitialSyncing = false;
      state.isSyncing = false;
      renderHeatmap();
    }
  }

  // ── Events & Init ──────────────────────────────────────────────────────

  function bindEvents() {
    el.clockToggle.addEventListener('click', () => {
      state.showSeconds = !state.showSeconds;
      persistSetting(STORAGE_CLOCK_SEC_KEY, state.showSeconds);
      updateClock();
      scheduleClockTick();
    });

    el.btnLibTopSites.addEventListener('click', () => {
      setLibraryTab('topsites', true);
    });

    el.btnLibBookmarks.addEventListener('click', () => {
      setLibraryTab('bookmarks', true);
    });

    el.btnLibHistory.addEventListener('click', () => {
      setLibraryTab('history', true);
    });

    el.btnBmBack.addEventListener('click', () => {
      if (state.bookmarkStack.length > 1) {
        state.bookmarkStack.pop();
        renderLibrary();
      }
    });

    el.libraryBody.addEventListener('click', (event) => {
      const removeBtn = event.target.closest('.site-remove-btn[data-host]');
      if (!removeBtn) {
        return;
      }
      hideTopSite(removeBtn.dataset.host, removeBtn.dataset.title || removeBtn.dataset.host);
    });

    el.libraryBody.addEventListener('scroll', () => {
      if (state.libraryTab !== 'history' || state.historyRenderedCount >= state.dayHistoryItems.length) {
        return;
      }
      if (el.libraryBody.scrollTop + el.libraryBody.clientHeight >= el.libraryBody.scrollHeight - 200) {
        appendHistoryChunk(el.libraryBody.querySelector('.history-grid'));
      }
    }, { passive: true });

    el.btnUndoRemove.addEventListener('click', undoHideTopSite);

    el.undoToast.addEventListener('mouseenter', pauseUndoToast);
    el.undoToast.addEventListener('mouseleave', () => {
      if (!el.undoToast.contains(document.activeElement)) {
        resumeUndoToast();
      }
    });
    el.undoToast.addEventListener('focusin', pauseUndoToast);
    el.undoToast.addEventListener('focusout', (event) => {
      if (!el.undoToast.contains(event.relatedTarget)) {
        resumeUndoToast();
      }
    });

    el.prevHistoryDay.addEventListener('click', () => {
      shiftHistoryDay(-1);
    });

    el.nextHistoryDay.addEventListener('click', () => {
      shiftHistoryDay(1);
    });

    el.historyDateTitle.addEventListener('click', () => {
      selectHistoryDate(toLocalDateKey(getToday()), { syncCalendar: true });
    });

    el.monthGrid.addEventListener('click', (event) => {
      const cell = event.target.closest('.month-cell[data-date]');
      if (!cell) {
        return;
      }
      selectHistoryDate(cell.dataset.date, { openTab: true, syncCalendar: false });
    });

    el.btnPalette.addEventListener('click', () => {
      setPaletteMenuOpen(!state.isPaletteOpen);
    });

    el.themePopover.addEventListener('click', (event) => {
      const opt = event.target.closest('.palette-option[data-palette-option]');
      if (!opt) {
        return;
      }
      applyPalette(opt.dataset.paletteOption, true);
      setPaletteMenuOpen(false);
    });

    document.addEventListener('click', (event) => {
      if (!state.isPaletteOpen) {
        return;
      }
      if (el.themePopover.contains(event.target) || el.btnPalette.contains(event.target)) {
        return;
      }
      setPaletteMenuOpen(false);
    });

    el.btnTheme.addEventListener('click', () => {
      const next = state.theme === 'dark' ? 'light' : 'dark';
      state.hasManualTheme = true;
      applyTheme(next, true);
    });

    if (systemThemeQuery && systemThemeQuery.addEventListener) {
      systemThemeQuery.addEventListener('change', (event) => {
        if (!state.hasManualTheme) {
          applyTheme(event.matches ? 'dark' : 'light', false);
        }
      });
    }

    el.prevMonth.addEventListener('click', () => {
      shiftMonth(-1);
    });

    el.nextMonth.addEventListener('click', () => {
      shiftMonth(1);
    });

    el.monthTitle.addEventListener('click', () => {
      resetToCurrentMonth();
    });

    el.heatmapCard.addEventListener('mouseover', (event) => {
      const target = event.target.closest('[data-date]');
      if (!target || target === state.activeTooltipTarget) {
        return;
      }
      showTooltip(target);
    });

    el.heatmapCard.addEventListener('mouseout', (event) => {
      const target = event.target.closest('[data-date]');
      if (!target || target !== state.activeTooltipTarget) {
        return;
      }
      const related = event.relatedTarget;
      if (related && related.closest && related.closest('[data-date]') === target) {
        return;
      }
      hideTooltip();
    });

    window.addEventListener('scroll', hideTooltip, { passive: true });
    window.addEventListener('resize', hideTooltip, { passive: true });

    document.addEventListener('keydown', (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey) {
        return;
      }
      if (event.key === 'Escape') {
        if (state.isPaletteOpen) {
          setPaletteMenuOpen(false);
          el.btnPalette.focus();
          return;
        }
        if (!el.undoToast.hidden) {
          hideUndoToast();
          return;
        }
      }
      if (event.key === 'ArrowLeft') {
        shiftMonth(-1);
      } else if (event.key === 'ArrowRight') {
        shiftMonth(1);
      }
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        updateClock();
        scheduleClockTick();
        if (state.hasLoadedBookmarks) {
          if (state.libraryTab === 'bookmarks') {
            loadBookmarks(true);
          } else {
            state.bookmarksStale = true;
          }
        }
        if (!state.isSyncing && Date.now() - state.lastSyncAttemptMs > MIN_RESYNC_INTERVAL_MS) {
          syncHistory();
          if (state.hasLoadedDayHistory && state.selectedHistoryDateKey === toLocalDateKey(getToday())) {
            if (state.libraryTab === 'history') {
              loadDayHistory(state.selectedHistoryDateKey);
            } else {
              state.todayHistoryStale = true;
            }
          }
        }
      } else {
        clearClockTimer();
      }
    });
  }

  async function init() {
    applyI18n();
    bindEvents();

    if (hasStorage) {
      try {
        const stored = await chrome.storage.local.get([
          STORAGE_CACHE_KEY,
          STORAGE_THEME_KEY,
          STORAGE_PALETTE_KEY,
          STORAGE_LIB_TAB_KEY,
          STORAGE_CLOCK_SEC_KEY,
          STORAGE_HIDDEN_SITES_KEY,
          STORAGE_TOPSITES_CACHE_KEY
        ]);
        state.cache = normalizeCache(stored[STORAGE_CACHE_KEY]);
        if (Array.isArray(stored[STORAGE_HIDDEN_SITES_KEY])) {
          state.hiddenTopHosts = new Set(
            stored[STORAGE_HIDDEN_SITES_KEY].filter((h) => typeof h === 'string' && h.length > 0)
          );
        }
        state.topSites = normalizeTopSitesCache(stored[STORAGE_TOPSITES_CACHE_KEY], state.hiddenTopHosts);
        if (stored[STORAGE_THEME_KEY] === 'dark' || stored[STORAGE_THEME_KEY] === 'light') {
          state.hasManualTheme = true;
          state.theme = stored[STORAGE_THEME_KEY];
        }
        if (VALID_PALETTES.has(stored[STORAGE_PALETTE_KEY])) {
          state.palette = stored[STORAGE_PALETTE_KEY];
        }
        if (
          stored[STORAGE_LIB_TAB_KEY] === 'topsites' ||
          stored[STORAGE_LIB_TAB_KEY] === 'bookmarks' ||
          stored[STORAGE_LIB_TAB_KEY] === 'history'
        ) {
          state.libraryTab = stored[STORAGE_LIB_TAB_KEY];
        }
        if (typeof stored[STORAGE_CLOCK_SEC_KEY] === 'boolean') {
          state.showSeconds = stored[STORAGE_CLOCK_SEC_KEY];
        }
      } catch (_err) {
        state.cache = createEmptyCache();
      }
    }

    applyTheme(state.theme, false);
    applyPalette(state.palette, false);

    if (window.CharacterOcean && el.oceanCanvas) {
      oceanController = window.CharacterOcean.create(el.oceanCanvas, state.theme, state.palette);
    }

    updateClock();
    scheduleClockTick();
    renderHeatmap();
    renderLibrary();

    if (state.libraryTab === 'topsites') {
      loadTopSites();
    } else if (state.libraryTab === 'bookmarks') {
      loadBookmarks(false);
    } else {
      loadDayHistory(state.selectedHistoryDateKey);
    }

    const startupTodayKey = toLocalDateKey(getToday());
    const elapsedSinceSync = Date.now() - state.cache.lastSyncMs;
    const syncedRecently =
      state.cache.lastSyncDateKey === startupTodayKey &&
      state.cache.lastSyncMs > 0 &&
      elapsedSinceSync >= 0 &&
      elapsedSinceSync < STARTUP_RESYNC_MIN_MS;
    if (syncedRecently) {
      state.lastSyncAttemptMs = state.cache.lastSyncMs;
    } else {
      syncHistory();
    }
  }

  init();
})();
