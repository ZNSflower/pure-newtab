(() => {
  'use strict';

  const TAU = Math.PI * 2;
  const STEP_SEC = 1 / 60;
  const MAX_STEPS = 4;
  const MIN_FRAME_MS = 31;
  const TIME_SCALE = 0.62;
  const SPINE_LEN = 16;
  const WAKE_TIERS = 3;
  const FISH_TIERS = 4;
  const SWIMMER_TIERS = 6;
  const RIM_PAD = 34;
  const RIM_LEVELS = 24;
  const SWIMMER_SCALES = [0.68, 0.78, 0.88, 1.0];
  const SUB_POINTS = [
    [0.25, 0.25],
    [0.75, 0.25],
    [0.25, 0.75],
    [0.75, 0.75]
  ];

  const PALETTES = {
    classic: {
      dark: {
        bg: '#202020',
        swimmer: ['#2c2c2c', '#3b3b3b', '#4f4f4f', '#666666', '#828282', '#a2a2a2'],
        fish: ['#2d2d2d', '#3a3a3a', '#4d4d4d', '#646464'],
        wake: ['#272727', '#2f2f2f', '#393939'],
        rim: '#eef2f6'
      },
      light: {
        bg: '#ffffff',
        swimmer: ['#eeeeee', '#dcdcdc', '#c4c4c4', '#a6a6a6', '#868686', '#666666'],
        fish: ['#ebebeb', '#dcdcdc', '#c6c6c6', '#a8a8a8'],
        wake: ['#f5f5f5', '#ececec', '#e0e0e0'],
        rim: '#64705b',
        rimInner: '#ffffff'
      }
    },
    abyss: {
      dark: {
        bg: '#131b24',
        swimmer: ['#1c2a38', '#25394d', '#33506b', '#476e91', '#6290b8', '#8ab8df'],
        fish: ['#1d2c3a', '#263a4e', '#35526d', '#4c7396'],
        wake: ['#18232f', '#1e2c3b', '#26384b'],
        rim: '#b8ddff'
      },
      light: {
        bg: '#f4f8fc',
        swimmer: ['#e3eef8', '#cde0f2', '#afcce8', '#8ab3da', '#6595c4', '#4373a3'],
        fish: ['#e1edf8', '#cde0f1', '#b0cce6', '#8ab2d8'],
        wake: ['#ebf3fa', '#dfecf7', '#d1e3f3'],
        rim: '#466c96',
        rimInner: '#ffffff'
      }
    },
    forest: {
      dark: {
        bg: '#151d18',
        swimmer: ['#1e2c23', '#273b2f', '#355240', '#487057', '#619373', '#85ba98'],
        fish: ['#1f2d24', '#283c30', '#375542', '#4d755c'],
        wake: ['#1a251e', '#202e25', '#283a2f'],
        rim: '#b5ebc8'
      },
      light: {
        bg: '#f4f7f3',
        swimmer: ['#e2ece2', '#ccdecd', '#aec9b0', '#8bb08f', '#68926d', '#47724d'],
        fish: ['#e0ebe0', '#cadcca', '#adc8af', '#88ae8c'],
        wake: ['#eaf1ea', '#deeadf', '#d0e1d1'],
        rim: '#4c7453',
        rimInner: '#ffffff'
      }
    },
    amber: {
      dark: {
        bg: '#1c1815',
        swimmer: ['#29231e', '#382f27', '#4d4034', '#695746', '#8b735c', '#b39579'],
        fish: ['#2b241f', '#393028', '#504236', '#6e5b49'],
        wake: ['#231e1a', '#2b2520', '#362e27'],
        rim: '#f2d4b0'
      },
      light: {
        bg: '#faf6f0',
        swimmer: ['#efe6da', '#e0d1be', '#cbb69b', '#b09575', '#917452', '#6f5436'],
        fish: ['#eee5d8', '#dfd0bc', '#c9b498', '#ae9372'],
        wake: ['#f5eee4', '#ece2d4', '#e2d4c2'],
        rim: '#876645',
        rimInner: '#ffffff'
      }
    },
    dusk: {
      dark: {
        bg: '#181620',
        swimmer: ['#232030', '#2f2b42', '#423c5c', '#5b527d', '#796ea3', '#9e92cc'],
        fish: ['#242132', '#312c44', '#453f60', '#605784'],
        wake: ['#1e1b28', '#252232', '#2f2b3f'],
        rim: '#d6c8ff'
      },
      light: {
        bg: '#f7f5fa',
        swimmer: ['#eae5f3', '#d9d0ea', '#c1b4dc', '#a391c7', '#836fb0', '#634f91'],
        fish: ['#e8e3f2', '#d7cee9', '#bfb1da', '#a18fc5'],
        wake: ['#f0ecf7', '#e6e0f2', '#dad1eb'],
        rim: '#6b5994',
        rimInner: '#ffffff'
      }
    }
  };

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function rand(lo, hi) {
    return lo + Math.random() * (hi - lo);
  }

  function smoothstep(e0, e1, x) {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function wrapAngleDiff(a, b) {
    let d = (b - a) % TAU;
    if (d > Math.PI) {
      d -= TAU;
    } else if (d < -Math.PI) {
      d += TAU;
    }
    return d;
  }

  function cellHash(x, y, seed) {
    let h =
      Math.imul(x | 0, 374761393) ^
      Math.imul(y | 0, 668265263) ^
      Math.imul(seed | 0, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }

  function pointInTriangle(px, py, ax, ay, bx, by, cx, cy) {
    const d1 = (px - bx) * (ay - by) - (ax - bx) * (py - by);
    const d2 = (px - cx) * (by - cy) - (bx - cx) * (py - cy);
    const d3 = (px - ax) * (cy - ay) - (cx - ax) * (py - ay);
    const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
    const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
    return !(hasNeg && hasPos);
  }

  function bodyHalfWidth(s) {
    if (s < 0.15) {
      return 0.092 * Math.pow(Math.sin((s / 0.15) * (Math.PI / 2)), 0.9);
    }
    if (s < 0.32) {
      return 0.092 + 0.015 * smoothstep(0.15, 0.32, s);
    }
    if (s < 0.84) {
      return 0.018 + 0.089 * Math.pow(1 - (s - 0.32) / 0.52, 1.25);
    }
    const k = (s - 0.84) / 0.16;
    return 0.018 * (1 - k) + 0.011 * Math.sin(k * Math.PI);
  }

  function computeFlow(x, y, t, out) {
    const ax = x * 0.0036 + t * 0.06;
    const ay = y * 0.0031 - t * 0.045;
    const diag = (x + y) * 0.0046 + t * 0.085;
    out.x = (-0.0031 * Math.sin(ax) * Math.sin(ay) + 0.0023 * Math.cos(diag)) * 2800;
    out.y = (-0.0036 * Math.cos(ax) * Math.cos(ay) - 0.0023 * Math.cos(diag)) * 2800;
  }

  function traceRoundedRect(targetCtx, x, y, w, h, r) {
    const cr = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
    if (typeof targetCtx.roundRect === 'function') {
      targetCtx.roundRect(x, y, w, h, cr);
      return;
    }
    targetCtx.moveTo(x + cr, y);
    targetCtx.lineTo(x + w - cr, y);
    targetCtx.arcTo(x + w, y, x + w, y + cr, cr);
    targetCtx.lineTo(x + w, y + h - cr);
    targetCtx.arcTo(x + w, y + h, x + w - cr, y + h, cr);
    targetCtx.lineTo(x + cr, y + h);
    targetCtx.arcTo(x, y + h, x, y + h - cr, cr);
    targetCtx.lineTo(x, y + cr);
    targetCtx.arcTo(x, y, x + cr, y, cr);
    targetCtx.closePath();
  }

  function create(canvas, initialTheme, initialPalette) {
    const ctx = canvas.getContext('2d', { alpha: false }) || canvas.getContext('2d');
    if (!ctx) {
      return {
        setTheme() {},
        setPalette() {},
        destroy() {}
      };
    }

    const bgCanvas = document.createElement('canvas');
    const bgCtx = bgCanvas.getContext('2d');
    const rimCanvas = document.createElement('canvas');
    const rimCtx = rimCanvas.getContext('2d');
    const maskCanvas = document.createElement('canvas');
    const maskCtx = maskCanvas.getContext('2d');
    const innerMaskCanvas = document.createElement('canvas');
    const innerMaskCtx = innerMaskCanvas.getContext('2d');
    const workCanvas = document.createElement('canvas');
    const workCtx = workCanvas.getContext('2d');
    const lightCanvas = document.createElement('canvas');
    const lightCtx = lightCanvas.getContext('2d');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const useRoundRect = typeof ctx.roundRect === 'function';

    if (rimCtx) {
      rimCanvas.setAttribute('aria-hidden', 'true');
      rimCanvas.style.position = 'fixed';
      rimCanvas.style.left = '0px';
      rimCanvas.style.top = '0px';
      rimCanvas.style.zIndex = '3';
      rimCanvas.style.pointerEvents = 'none';
      rimCanvas.style.display = 'block';
      if (canvas.parentNode) {
        canvas.parentNode.insertBefore(rimCanvas, canvas.nextSibling);
      }
    }

    let theme = initialTheme === 'dark' ? 'dark' : 'light';
    let paletteName =
      typeof initialPalette === 'string' && Object.prototype.hasOwnProperty.call(PALETTES, initialPalette)
        ? initialPalette
        : 'classic';

    function getActivePalette() {
      return PALETTES[paletteName][theme];
    }
    let canvasLeft = 0;
    let canvasTop = 0;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let cellStep = 9;
    let cellGap = 2;
    let squareSize = 7;
    let cornerRadius = 1.5;
    let cols = 0;
    let rows = 0;
    let simTime = 0;
    let accumulator = 0;
    let lastFrameMs = 0;
    let rafId = 0;
    let disposed = false;
    let frameStamp = 0;

    // Dashboard card rim-glow state
    let cardRims = [];
    let rimLeft = 0;
    let rimTop = 0;
    let rimW = 0;
    let rimH = 0;
    let dashW = 0;
    let dashH = 0;
    let dashC0 = 0;
    let dashC1 = -1;
    let dashR0 = 0;
    let dashR1 = -1;
    let rimDirty = false;
    let syncCardRaf = 0;
    let glowOutR = 76;
    let glowInR = 42;
    const glowCellC = [];
    const glowCellR = [];
    const glowCellLum = [];
    let glowCellCount = 0;

    let swimmers = [];
    let fish = [];
    const pointer = { x: 0, y: 0, active: false };
    const flowScratch = { x: 0, y: 0 };

    // Spatial hash arrays for O(N) fish neighbourhood queries
    let hashRadius = 54;
    let hashCols = 0;
    let hashRows = 0;
    let hashHead = new Int32Array(0);
    let hashNext = new Int32Array(0);

    // Per-cell raster buffers
    let swimmerKind = new Uint8Array(0); // 0 empty, 1 body, 2 edge, 3 ridge, 4 fin, 5 eye
    let swimmerShade = new Float32Array(0);
    let swimmerKey = new Uint32Array(0);
    let swimmerDepth = new Float32Array(0);
    let fishMark = new Uint32Array(0);
    let wake = new Float32Array(0);
    let wakeTmp = new Float32Array(0);

    const wakeBuckets = Array.from({ length: WAKE_TIERS }, () => []);
    const fishBuckets = Array.from({ length: FISH_TIERS }, () => []);
    const swimmerBuckets = Array.from({ length: SWIMMER_TIERS }, () => []);

    // Reusable render spine buffers
    const renderSpine = new Float32Array(SPINE_LEN * 2);
    const renderArc = new Float32Array(SPINE_LEN);
    let arcTotal = 1;
    let finLeftReach = 0;
    let finRightReach = 0;

    // Scratch output for sampleSwimmer
    let hitKind = 0;
    let hitShade = 0;
    let hitS = 0;
    let hitV = 0;
    let hitDist = 0;

    function paintBackground() {
      if (!bgCtx || width < 1 || height < 1) {
        return;
      }
      bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      bgCtx.fillStyle = getActivePalette().bg;
      bgCtx.fillRect(0, 0, width, height);
    }

    function seedEcosystem() {
      const minSide = Math.min(width, height);
      const baseLen = clamp(minSide * 0.48, 190, 460);

      swimmers = [];
      for (let i = 0; i < SWIMMER_SCALES.length; i += 1) {
        const depth = SWIMMER_SCALES[i];
        const length = baseLen * depth;
        const orbitDir = i % 2 === 0 ? 1 : -1;
        const orbitR = minSide * rand(0.32, 0.43);
        const angle = (i / SWIMMER_SCALES.length) * TAU + rand(-0.35, 0.35);
        const x = width * 0.5 + Math.cos(angle) * orbitR * (width / Math.max(1, minSide)) * 0.92;
        const y = height * 0.5 + Math.sin(angle) * orbitR;
        const heading = angle + orbitDir * (Math.PI * 0.5);
        const nodes = new Float32Array(SPINE_LEN * 2);
        const seg = length / (SPINE_LEN - 1);
        for (let k = 0; k < SPINE_LEN; k += 1) {
          nodes[k * 2] = x - Math.cos(heading) * seg * k;
          nodes[k * 2 + 1] = y - Math.sin(heading) * seg * k;
        }
        swimmers.push({
          id: i + 1,
          depth,
          length,
          nodes,
          heading,
          speed: 28 + length * 0.04,
          phase: rand(0, TAU),
          turn: 0,
          wander: rand(-0.4, 0.4),
          orbitDir,
          orbitR
        });
      }

      const targetFish = clamp(Math.round((width * height) / 6200), 70, 210);
      const schoolCount = targetFish < 120 ? 5 : targetFish < 170 ? 6 : 7;
      fish = [];
      let remaining = targetFish;
      for (let s = 0; s < schoolCount && remaining > 0; s += 1) {
        const schoolsLeft = schoolCount - s;
        const size = schoolsLeft === 1
          ? remaining
          : Math.max(8, Math.min(remaining, Math.round(remaining / schoolsLeft + rand(-5, 5))));
        remaining -= size;
        const cx = rand(width * 0.08, width * 0.92);
        const cy = rand(height * 0.08, height * 0.92);
        const baseHeading = (Math.random() < 0.5 ? 0 : Math.PI) + rand(-0.45, 0.45);
        const cruise = rand(30, 44);
        const spreadX = cellStep * Math.sqrt(size) * 1.8;
        const spreadY = cellStep * Math.sqrt(size) * 1.0;
        for (let k = 0; k < size; k += 1) {
          const speed = cruise * rand(0.9, 1.12);
          const heading = baseHeading + rand(-0.18, 0.18);
          fish.push({
            x: cx + rand(-spreadX, spreadX),
            y: cy + rand(-spreadY, spreadY),
            vx: Math.cos(heading) * speed,
            vy: Math.sin(heading) * speed,
            cruise,
            alarm: 0,
            turn: 0,
            depth: rand(0.45, 1)
          });
        }
      }
      hashNext = new Int32Array(fish.length);
    }

    function resize() {
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) {
        return;
      }
      const firstInit = width === 0;
      canvasLeft = rect.left;
      canvasTop = rect.top;
      width = rect.width;
      height = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cellStep = clamp(Math.round(width / 185), 7, 10);
      cellGap = cellStep >= 8 ? 2 : 1;
      squareSize = cellStep - cellGap;
      cornerRadius = cellStep >= 9 ? 1.5 : 1;
      cols = Math.ceil(width / cellStep);
      rows = Math.ceil(height / cellStep);
      hashRadius = Math.max(46, cellStep * 5.6);

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      bgCanvas.width = canvas.width;
      bgCanvas.height = canvas.height;

      const totalCells = cols * rows;
      swimmerKind = new Uint8Array(totalCells);
      swimmerShade = new Float32Array(totalCells);
      swimmerKey = new Uint32Array(totalCells);
      swimmerDepth = new Float32Array(totalCells);
      fishMark = new Uint32Array(totalCells);
      wake = new Float32Array(totalCells);
      wakeTmp = new Float32Array(totalCells);

      if (firstInit || fish.length === 0) {
        seedEcosystem();
      } else {
        for (let i = 0; i < fish.length; i += 1) {
          fish[i].x = clamp(fish[i].x, 0, width);
          fish[i].y = clamp(fish[i].y, 0, height);
        }
      }

      paintBackground();
      syncCardRects();
      if (reducedMotion.matches) {
        drawStill();
      }
    }

    function buildCardRim(rect, radius, offsetX, offsetY) {
      const rx = rect.left - offsetX;
      const ry = rect.top - offsetY;
      const rw = rect.width;
      const rh = rect.height;
      const bx = rx + 0.5;
      const by = ry + 0.5;
      const bw = Math.max(0, rw - 1);
      const bh = Math.max(0, rh - 1);
      const br = Math.max(0, Math.min(radius, rw * 0.5, rh * 0.5) - 0.5);
      const sw = Math.max(0, bw - br * 2);
      const sh = Math.max(0, bh - br * 2);
      const arc = br * Math.PI * 0.5;

      const c1 = sw;
      const c2 = c1 + arc;
      const c3 = c2 + sh;
      const c4 = c3 + arc;
      const c5 = c4 + sw;
      const c6 = c5 + arc;
      const c7 = c6 + sh;
      const perimeter = c7 + arc;

      const count = Math.max(24, Math.round(perimeter / 10));
      const ds = perimeter / count;
      const ptsX = new Float32Array(count);
      const ptsY = new Float32Array(count);

      for (let i = 0; i < count; i += 1) {
        const s = i * ds;
        if (s < c1) {
          ptsX[i] = bx + br + s;
          ptsY[i] = by;
        } else if (s < c2) {
          const ang = -Math.PI * 0.5 + (br > 0 ? (s - c1) / br : 0);
          ptsX[i] = bx + bw - br + Math.cos(ang) * br;
          ptsY[i] = by + br + Math.sin(ang) * br;
        } else if (s < c3) {
          ptsX[i] = bx + bw;
          ptsY[i] = by + br + (s - c2);
        } else if (s < c4) {
          const ang = br > 0 ? (s - c3) / br : 0;
          ptsX[i] = bx + bw - br + Math.cos(ang) * br;
          ptsY[i] = by + bh - br + Math.sin(ang) * br;
        } else if (s < c5) {
          ptsX[i] = bx + br + sw - (s - c4);
          ptsY[i] = by + bh;
        } else if (s < c6) {
          const ang = Math.PI * 0.5 + (br > 0 ? (s - c5) / br : 0);
          ptsX[i] = bx + br + Math.cos(ang) * br;
          ptsY[i] = by + bh - br + Math.sin(ang) * br;
        } else if (s < c7) {
          ptsX[i] = bx;
          ptsY[i] = by + br + sh - (s - c6);
        } else {
          const ang = Math.PI + (br > 0 ? (s - c7) / br : 0);
          ptsX[i] = bx + br + Math.cos(ang) * br;
          ptsY[i] = by + br + Math.sin(ang) * br;
        }
      }

      return {
        vx: rect.left - canvasLeft,
        vy: rect.top - canvasTop,
        vw: rw,
        vh: rh,
        bx,
        by,
        bw,
        bh,
        br,
        c1,
        c2,
        c3,
        c4,
        c5,
        c6,
        c7,
        perimeter,
        count,
        ds,
        ptsX,
        ptsY,
        peak: new Float32Array(count),
        sum: new Float32Array(count),
        smooth: new Float32Array(count),
        maxEnergy: 0
      };
    }

    function paintCardMasks() {
      if (!maskCtx || !innerMaskCtx || !workCtx || !lightCtx || rimW < 1 || rimH < 1) {
        return;
      }
      const pw = Math.round(rimW * dpr);
      const ph = Math.round(rimH * dpr);
      maskCanvas.width = pw;
      maskCanvas.height = ph;
      innerMaskCanvas.width = pw;
      innerMaskCanvas.height = ph;
      workCanvas.width = pw;
      workCanvas.height = ph;
      lightCanvas.width = Math.max(1, Math.round(rimW * 0.5));
      lightCanvas.height = Math.max(1, Math.round(rimH * 0.5));

      maskCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      maskCtx.clearRect(0, 0, rimW, rimH);
      maskCtx.strokeStyle = '#ffffff';
      const layers = [
        ['blur(11px)', 14, 0.16],
        ['blur(5px)', 6, 0.24],
        ['blur(1.8px)', 2.6, 0.36],
        ['blur(0.6px)', 1.4, 0.56]
      ];
      for (let l = 0; l < layers.length; l += 1) {
        maskCtx.filter = layers[l][0];
        maskCtx.lineWidth = layers[l][1];
        maskCtx.globalAlpha = layers[l][2];
        maskCtx.beginPath();
        for (let i = 0; i < cardRims.length; i += 1) {
          const card = cardRims[i];
          traceRoundedRect(maskCtx, card.bx, card.by, card.bw, card.bh, card.br);
        }
        maskCtx.stroke();
      }
      maskCtx.filter = 'none';
      maskCtx.globalAlpha = 1;

      innerMaskCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      innerMaskCtx.clearRect(0, 0, rimW, rimH);
      innerMaskCtx.strokeStyle = '#ffffff';
      const innerLayers = [
        ['blur(2.5px)', 4.0, 0.40],
        ['blur(0.8px)', 1.8, 0.72]
      ];
      for (let l = 0; l < innerLayers.length; l += 1) {
        innerMaskCtx.filter = innerLayers[l][0];
        innerMaskCtx.lineWidth = innerLayers[l][1];
        innerMaskCtx.globalAlpha = innerLayers[l][2];
        innerMaskCtx.beginPath();
        for (let i = 0; i < cardRims.length; i += 1) {
          const card = cardRims[i];
          if (card.bw > 4 && card.bh > 4) {
            traceRoundedRect(
              innerMaskCtx,
              card.bx + 1.5,
              card.by + 1.5,
              card.bw - 3,
              card.bh - 3,
              Math.max(0, card.br - 1.5)
            );
          }
        }
        innerMaskCtx.stroke();
      }
      innerMaskCtx.filter = 'none';
      innerMaskCtx.globalAlpha = 1;
    }

    function syncCardRects() {
      if (!rimCtx || disposed) {
        return;
      }
      const nodes = document.querySelectorAll('#dashboard .card');
      const items = [];
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;

      for (let i = 0; i < nodes.length; i += 1) {
        const node = nodes[i];
        const rect = node.getBoundingClientRect();
        if (rect.width < 2 || rect.height < 2) {
          continue;
        }
        const style = window.getComputedStyle(node);
        const radius = parseFloat(style.borderTopLeftRadius) || 0;
        items.push({ rect, radius });
        if (rect.left < minX) minX = rect.left;
        if (rect.top < minY) minY = rect.top;
        if (rect.right > maxX) maxX = rect.right;
        if (rect.bottom > maxY) maxY = rect.bottom;
      }

      if (items.length === 0) {
        cardRims = [];
        dashW = 0;
        dashH = 0;
        dashC0 = 0;
        dashC1 = -1;
        dashR0 = 0;
        dashR1 = -1;
        rimW = 0;
        rimH = 0;
        rimCanvas.width = 0;
        rimCanvas.height = 0;
        rimDirty = false;
        return;
      }

      dashW = maxX - minX;
      dashH = maxY - minY;
      rimLeft = Math.floor(minX - RIM_PAD);
      rimTop = Math.floor(minY - RIM_PAD);
      rimW = Math.ceil(maxX - minX + RIM_PAD * 2);
      rimH = Math.ceil(maxY - minY + RIM_PAD * 2);

      rimCanvas.style.left = rimLeft + 'px';
      rimCanvas.style.top = rimTop + 'px';
      rimCanvas.style.width = rimW + 'px';
      rimCanvas.style.height = rimH + 'px';
      rimCanvas.width = Math.round(rimW * dpr);
      rimCanvas.height = Math.round(rimH * dpr);

      const prevRims = cardRims;
      const nextRims = [];
      for (let i = 0; i < items.length; i += 1) {
        const rim = buildCardRim(items[i].rect, items[i].radius, rimLeft, rimTop);
        if (prevRims.length === items.length && prevRims[i].count === rim.count) {
          rim.smooth.set(prevRims[i].smooth);
          rim.maxEnergy = prevRims[i].maxEnergy;
        }
        nextRims.push(rim);
      }
      cardRims = nextRims;
      paintCardMasks();

      glowOutR = clamp(cellStep * 10, 76, 96);
      glowInR = clamp(cellStep * 5.5, 42, 54);
      dashC0 = Math.max(0, Math.floor((minX - canvasLeft - glowOutR) / cellStep));
      dashC1 = Math.min(cols - 1, Math.floor((maxX - canvasLeft + glowOutR) / cellStep));
      dashR0 = Math.max(0, Math.floor((minY - canvasTop - glowOutR) / cellStep));
      dashR1 = Math.min(rows - 1, Math.floor((maxY - canvasTop + glowOutR) / cellStep));
      rimDirty = true;
    }

    function scheduleCardSync() {
      if (syncCardRaf || disposed) {
        return;
      }
      syncCardRaf = requestAnimationFrame(() => {
        syncCardRaf = 0;
        syncCardRects();
        if (reducedMotion.matches) {
          renderCardGlows();
        }
      });
    }

    function rebuildHash() {
      hashCols = Math.ceil(width / hashRadius) + 4;
      hashRows = Math.ceil(height / hashRadius) + 4;
      const needed = hashCols * hashRows;
      if (hashHead.length !== needed) {
        hashHead = new Int32Array(needed);
      }
      hashHead.fill(-1);
      if (hashNext.length !== fish.length) {
        hashNext = new Int32Array(fish.length);
      }
      for (let i = 0; i < fish.length; i += 1) {
        const f = fish[i];
        const c = clamp(Math.floor(f.x / hashRadius) + 2, 0, hashCols - 1);
        const r = clamp(Math.floor(f.y / hashRadius) + 2, 0, hashRows - 1);
        const b = r * hashCols + c;
        hashNext[i] = hashHead[b];
        hashHead[b] = i;
      }
    }

    function cellIndexOf(x, y) {
      const c = Math.floor(x / cellStep);
      const r = Math.floor(y / cellStep);
      if (c < 0 || r < 0 || c >= cols || r >= rows) {
        return -1;
      }
      return r * cols + c;
    }

    function addWakeBurst(x, y, radius, amount) {
      const c0 = Math.floor(x / cellStep);
      const r0 = Math.floor(y / cellStep);
      for (let r = r0 - radius; r <= r0 + radius; r += 1) {
        if (r < 0 || r >= rows) {
          continue;
        }
        for (let c = c0 - radius; c <= c0 + radius; c += 1) {
          if (c < 0 || c >= cols) {
            continue;
          }
          const d = Math.hypot(c - c0, r - r0);
          if (d > radius + 0.5) {
            continue;
          }
          const idx = r * cols + c;
          wake[idx] = Math.min(1.5, wake[idx] + amount * (1 - d / (radius + 1)));
        }
      }
    }

    function triggerRipple(x, y) {
      addWakeBurst(x, y, 6, 1.15);
      const radius = 210;
      for (let i = 0; i < fish.length; i += 1) {
        const f = fish[i];
        const dx = f.x - x;
        const dy = f.y - y;
        const d = Math.hypot(dx, dy);
        if (d > radius || d < 0.001) {
          continue;
        }
        const push = (1 - d / radius) * 210;
        f.vx += (dx / d) * push;
        f.vy += (dy / d) * push;
        f.alarm = 1;
      }
    }

    function stepSimulation(dt) {
      simTime += dt;
      rebuildHash();

      const sepX = cellStep * 2.2;
      const sepY = cellStep * 1.6;
      const R = hashRadius;
      const R2 = R * R;
      const calmDecay = Math.exp(-dt * 0.75);

      for (let i = 0; i < fish.length; i += 1) {
        const f = fish[i];
        const spd = Math.hypot(f.vx, f.vy) || 1;
        const hx = f.vx / spd;
        const hy = f.vy / spd;
        const spread = 1 + f.alarm * 1.4;
        const sxLim = sepX * spread;
        const syLim = sepY * spread;

        let sepAx = 0;
        let sepAy = 0;
        let avgVx = 0;
        let avgVy = 0;
        let cohX = 0;
        let cohY = 0;
        let count = 0;
        let maxNeighbourAlarm = 0;

        const bc = clamp(Math.floor(f.x / R) + 2, 0, hashCols - 1);
        const br = clamp(Math.floor(f.y / R) + 2, 0, hashRows - 1);

        for (let rr = Math.max(0, br - 1); rr <= Math.min(hashRows - 1, br + 1); rr += 1) {
          for (let cc = Math.max(0, bc - 1); cc <= Math.min(hashCols - 1, bc + 1); cc += 1) {
            let j = hashHead[rr * hashCols + cc];
            while (j !== -1) {
              if (j !== i) {
                const o = fish[j];
                const dx = o.x - f.x;
                const dy = o.y - f.y;
                const d2 = dx * dx + dy * dy;
                if (d2 < R2 && d2 > 0.0001) {
                  const d = Math.sqrt(d2);
                  if ((dx * hx + dy * hy) / d > -0.55) {
                    const qx = dx / sxLim;
                    const qy = dy / syLim;
                    const q2 = qx * qx + qy * qy;
                    if (q2 < 1) {
                      const q = Math.sqrt(q2) || 0.001;
                      const push = (1 - q) / q;
                      sepAx -= qx * push;
                      sepAy -= qy * push;
                    }
                    avgVx += o.vx;
                    avgVy += o.vy;
                    cohX += dx;
                    cohY += dy;
                    count += 1;
                    if (o.alarm > maxNeighbourAlarm) {
                      maxNeighbourAlarm = o.alarm;
                    }
                  }
                }
              }
              j = hashNext[j];
            }
          }
        }

        let ax = sepAx * 380;
        let ay = sepAy * 380;
        if (count > 0) {
          const cohWeight = 0.9 * (1 - 0.7 * f.alarm);
          ax += (avgVx / count - f.vx) * 2.4 + (cohX / count) * cohWeight;
          ay += (avgVy / count - f.vy) * 2.4 + (cohY / count) * cohWeight;
        }

        let fear = 0;
        for (let s = 0; s < swimmers.length; s += 1) {
          const sw = swimmers[s];
          const fearR = sw.length * 0.56 + 55;
          let bestD2 = Infinity;
          let bx = 0;
          let by = 0;
          for (let k = 0; k <= 10; k += 2) {
            const nx = sw.nodes[k * 2];
            const ny = sw.nodes[k * 2 + 1];
            const d2 = (f.x - nx) * (f.x - nx) + (f.y - ny) * (f.y - ny);
            if (d2 < bestD2) {
              bestD2 = d2;
              bx = nx;
              by = ny;
            }
          }
          const d = Math.sqrt(bestD2);
          if (d < fearR && d > 0.001) {
            const w = (1 - d / fearR) * (1 - d / fearR);
            const awayX = (f.x - bx) / d;
            const awayY = (f.y - by) / d;
            const shx = Math.cos(sw.heading);
            const shy = Math.sin(sw.heading);
            const side = shx * (f.y - sw.nodes[1]) - shy * (f.x - sw.nodes[0]) >= 0 ? 1 : -1;
            ax += (awayX * 0.75 - shy * side * 0.85) * 900 * w;
            ay += (awayY * 0.75 + shx * side * 0.85) * 900 * w;
            fear = Math.max(fear, Math.sqrt(w));
          }
        }

        if (pointer.active) {
          const pr = 125;
          const dx = f.x - pointer.x;
          const dy = f.y - pointer.y;
          const d = Math.hypot(dx, dy);
          if (d < pr && d > 0.001) {
            const w = (1 - d / pr) * (1 - d / pr);
            ax += (dx / d) * 950 * w;
            ay += (dy / d) * 950 * w;
            fear = Math.max(fear, Math.sqrt(w) * 0.85);
          }
        }

        let nextAlarm = Math.max(f.alarm * calmDecay, fear);
        const relayed = maxNeighbourAlarm * 0.82;
        if (relayed > nextAlarm) {
          nextAlarm += (relayed - nextAlarm) * Math.min(1, dt * 5);
        }
        f.alarm = nextAlarm;

        const margin = 40;
        if (f.x < margin) {
          ax += (margin - f.x) * 6;
        } else if (f.x > width - margin) {
          ax -= (f.x - (width - margin)) * 6;
        }
        if (f.y < margin) {
          ay += (margin - f.y) * 6;
        } else if (f.y > height - margin) {
          ay -= (f.y - (height - margin)) * 6;
        }

        computeFlow(f.x, f.y, simTime, flowScratch);
        ax += flowScratch.x * 0.45 + (Math.random() - 0.5) * 28;
        ay += flowScratch.y * 0.45 + (Math.random() - 0.5) * 28;
        ay -= f.vy * 1.15 * (1 - 0.65 * f.alarm);

        const preferred = f.cruise * (1 + 1.15 * f.alarm);
        ax += (preferred - spd) * hx * 1.5;
        ay += (preferred - spd) * hy * 1.5;

        const prevAngle = Math.atan2(f.vy, f.vx);
        f.vx += ax * dt;
        f.vy += ay * dt;
        const maxSpd = f.cruise * (1.7 + 1.5 * f.alarm);
        const minSpd = f.cruise * 0.45;
        const newSpd = Math.hypot(f.vx, f.vy);
        if (newSpd > maxSpd) {
          f.vx *= maxSpd / newSpd;
          f.vy *= maxSpd / newSpd;
        } else if (newSpd < minSpd && newSpd > 0.001) {
          f.vx *= minSpd / newSpd;
          f.vy *= minSpd / newSpd;
        }
        const currAngle = Math.atan2(f.vy, f.vx);
        f.turn += (wrapAngleDiff(prevAngle, currAngle) / dt - f.turn) * Math.min(1, dt * 8);
        f.x = clamp(f.x + f.vx * dt, -50, width + 50);
        f.y = clamp(f.y + f.vy * dt, -50, height + 50);
      }

      const cxW = width * 0.5;
      const cyW = height * 0.5;
      const minSide = Math.max(1, Math.min(width, height));

      for (let i = 0; i < swimmers.length; i += 1) {
        const sw = swimmers[i];
        const L = sw.length;
        const nodes = sw.nodes;
        const hx = nodes[0];
        const hy = nodes[1];

        let dx = Math.cos(sw.heading);
        let dy = Math.sin(sw.heading);

        sw.wander = clamp(sw.wander + (Math.random() - 0.5) * dt * 2.6, -1.0, 1.0);
        dx += Math.cos(sw.heading + sw.wander) * 0.42;
        dy += Math.sin(sw.heading + sw.wander) * 0.42;

        // Calm elliptical orbit around viewport periphery
        const rx = (hx - cxW) / (width / minSide);
        const ry = hy - cyW;
        const r = Math.hypot(rx, ry) || 1;
        const desiredR = sw.orbitR * (1 + 0.14 * Math.sin(simTime * 0.06 + sw.id * 1.7));
        const radialErr = clamp((desiredR - r) / desiredR, -1, 1);
        dx += ((-ry / r) * sw.orbitDir + (rx / r) * radialErr * 0.95) * 0.65;
        dy += ((rx / r) * sw.orbitDir + (ry / r) * radialErr * 0.95) * 0.65;

        // Keep clear of other swimmers
        for (let j = 0; j < swimmers.length; j += 1) {
          if (j === i) {
            continue;
          }
          const other = swimmers[j];
          const range = (L + other.length) * 0.44;
          for (let k = 0; k < SPINE_LEN; k += 3) {
            const ox = hx - other.nodes[k * 2];
            const oy = hy - other.nodes[k * 2 + 1];
            const d = Math.hypot(ox, oy);
            if (d < range && d > 0.001) {
              const w = (1 - d / range) * 2.8;
              dx += (ox / d) * w;
              dy += (oy / d) * w;
            }
          }
        }

        // Soft elliptical avoidance hugging the centered Bento dashboard
        const avoidRx = dashW > 0 ? Math.min(width * 0.33, dashW * 0.5 + 24) : width * 0.33;
        const avoidRy = dashH > 0 ? Math.min(height * 0.23, dashH * 0.5 + 18) : height * 0.23;
        const ex = (hx - cxW) / Math.max(1, avoidRx);
        const ey = (hy - cyW) / Math.max(1, avoidRy);
        const e2 = ex * ex + ey * ey;
        if (e2 < 1) {
          const e = Math.sqrt(e2) || 0.001;
          const w = (1 - e) * 2.8;
          dx += (ex / e) * w;
          dy += (ey / e) * w;
        }

        // Gently guide back once snout drifts outside the frame
        const over = Math.max(-hx, hx - width, -hy, hy - height);
        if (over > -L * 0.06) {
          const w = clamp((over + L * 0.06) / (L * 0.34), 0, 1) * 3.4;
          const tx = cxW - hx;
          const ty = cyW - hy;
          const d = Math.hypot(tx, ty) || 1;
          dx += (tx / d) * w;
          dy += (ty / d) * w;
        }

        const desiredHeading = Math.atan2(dy, dx);
        const maxTurn = Math.min(0.85, sw.speed / (L * 0.24)) * dt;
        const deltaTurn = clamp(wrapAngleDiff(sw.heading, desiredHeading), -maxTurn, maxTurn);
        sw.heading += deltaTurn;
        sw.turn += (deltaTurn / dt - sw.turn) * Math.min(1, dt * 3);

        const targetSpeed = 28 + L * 0.042;
        sw.speed += (targetSpeed - sw.speed) * Math.min(1, dt * 1.2);
        sw.phase += dt * (2.1 + sw.speed / 26);

        nodes[0] += Math.cos(sw.heading) * sw.speed * dt;
        nodes[1] += Math.sin(sw.heading) * sw.speed * dt;

        // Articulated follow-the-leader spine with bend clamp
        const segLen = L / (SPINE_LEN - 1);
        const maxBend = 0.17;
        let prevAng = sw.heading + Math.PI;
        for (let k = 1; k < SPINE_LEN; k += 1) {
          const px = nodes[(k - 1) * 2];
          const py = nodes[(k - 1) * 2 + 1];
          let ang = Math.atan2(nodes[k * 2 + 1] - py, nodes[k * 2] - px);
          ang = prevAng + clamp(wrapAngleDiff(prevAng, ang), -maxBend, maxBend);
          nodes[k * 2] = px + Math.cos(ang) * segLen;
          nodes[k * 2 + 1] = py + Math.sin(ang) * segLen;
          prevAng = ang;
        }
      }
    }

    function sampleSwimmer(px, py, L) {
      let bestD2 = Infinity;
      let bestS = 0;
      let bestSign = 1;
      let bestNx = 0;
      let bestNy = 0;

      for (let k = 0; k < SPINE_LEN - 1; k += 1) {
        const ax = renderSpine[k * 2];
        const ay = renderSpine[k * 2 + 1];
        const sx = renderSpine[(k + 1) * 2] - ax;
        const sy = renderSpine[(k + 1) * 2 + 1] - ay;
        const len2 = sx * sx + sy * sy || 1;
        const u = clamp(((px - ax) * sx + (py - ay) * sy) / len2, 0, 1);
        const qx = ax + sx * u;
        const qy = ay + sy * u;
        const d2 = (px - qx) * (px - qx) + (py - qy) * (py - qy);
        if (d2 < bestD2) {
          bestD2 = d2;
          const segLen = Math.sqrt(len2);
          bestS = (renderArc[k] + u * segLen) / arcTotal;
          bestSign = sx * (py - ay) - sy * (px - ax) >= 0 ? 1 : -1;
          bestNx = (-sy / segLen) * bestSign;
          bestNy = (sx / segLen) * bestSign;
        }
      }

      const a = Math.sqrt(bestD2);
      const u = bestS * L;
      const w = bodyHalfWidth(bestS) * L;
      hitDist = a;
      hitS = bestS;
      hitV = a * bestSign;

      if (a <= w) {
        const across = a / (w || 1);
        const facing = (bestNx * -0.6 + bestNy * -0.8) * across;
        let shade = 0.56 - across * across * 0.4 + facing * 0.25;
        let kind = 1; // body
        if (bestS > 0.31 && bestS < 0.47 && across < 0.28) {
          kind = 3; // dorsal highlight ridge
          shade = 0.96;
        } else if (bestS > 0.09 && bestS < 0.13 && across > 0.62) {
          kind = 5; // subtle recessed eye
          shade = 0.16;
        } else if (bestS < 0.06) {
          shade = Math.max(shade, 0.7);
        }
        hitKind = kind;
        hitShade = shade;
        return true;
      }

      const tip = bestSign > 0 ? finRightReach : finLeftReach;
      if (
        pointInTriangle(u, a, L * 0.16, 0, L * 0.42, 0, L * 0.54, tip) &&
        !pointInTriangle(u, a, L * 0.42, 0, L * 0.46, tip * 0.52, L * 0.54, tip)
      ) {
        hitKind = 4; // pectoral fin
        hitShade = 0.36 + 0.22 * (1 - clamp(a / (tip || 1), 0, 1));
        return true;
      }

      if (
        pointInTriangle(u, a, L * 0.57, 0, L * 0.65, 0, L * 0.68, L * 0.08) ||
        pointInTriangle(u, a, L * 0.85, 0, L * 0.94, 0, L, L * 0.088)
      ) {
        hitKind = 4; // pelvic & forked caudal fins
        hitShade = 0.34;
        return true;
      }

      return false;
    }

    function rasterizeSwimmers() {
      swimmerKind.fill(0);

      for (let idx = 0; idx < swimmers.length; idx += 1) {
        const sw = swimmers[idx];
        const L = sw.length;
        const nodes = sw.nodes;
        const swimScale = clamp(sw.speed / 55, 0.5, 1.35);

        for (let k = 0; k < SPINE_LEN; k += 1) {
          const s = k / (SPINE_LEN - 1);
          const a = Math.max(0, k - 1);
          const b = Math.min(SPINE_LEN - 1, k + 1);
          let tx = nodes[a * 2] - nodes[b * 2];
          let ty = nodes[a * 2 + 1] - nodes[b * 2 + 1];
          const tl = Math.hypot(tx, ty) || 1;
          tx /= tl;
          ty /= tl;
          const amp = L * 0.045 * (0.1 + 0.9 * Math.pow(s, 1.7)) * swimScale;
          const wave = amp * Math.sin(sw.phase - s * 5.0);
          renderSpine[k * 2] = nodes[k * 2] - ty * wave;
          renderSpine[k * 2 + 1] = nodes[k * 2 + 1] + tx * wave;
        }

        renderArc[0] = 0;
        let minX = renderSpine[0];
        let maxX = renderSpine[0];
        let minY = renderSpine[1];
        let maxY = renderSpine[1];
        for (let k = 1; k < SPINE_LEN; k += 1) {
          const px = renderSpine[k * 2];
          const py = renderSpine[k * 2 + 1];
          renderArc[k] = renderArc[k - 1] + Math.hypot(px - renderSpine[(k - 1) * 2], py - renderSpine[(k - 1) * 2 + 1]);
          if (px < minX) minX = px;
          if (px > maxX) maxX = px;
          if (py < minY) minY = py;
          if (py > maxY) maxY = py;
        }
        arcTotal = renderArc[SPINE_LEN - 1] || 1;

        const bank = clamp(sw.turn * 0.42, -0.32, 0.32);
        const flex = 1 + 0.06 * Math.sin(sw.phase * 0.5);
        finRightReach = L * 0.255 * flex * (1 - bank);
        finLeftReach = L * 0.255 * flex * (1 + bank);

        const reach = L * 0.34;
        const c0 = Math.max(0, Math.floor((minX - reach) / cellStep));
        const c1 = Math.min(cols - 1, Math.floor((maxX + reach) / cellStep));
        const r0 = Math.max(0, Math.floor((minY - reach) / cellStep));
        const r1 = Math.min(rows - 1, Math.floor((maxY + reach) / cellStep));
        if (c0 > c1 || r0 > r1) {
          continue;
        }

        const marginS = cellStep / L;
        const maxFinReach = Math.max(finLeftReach, finRightReach);
        const subPad = cellStep * 0.75;

        for (let r = r0; r <= r1; r += 1) {
          for (let c = c0; c <= c1; c += 1) {
            const x = c * cellStep;
            const y = r * cellStep;
            const centerHit = sampleSwimmer(x + cellStep * 0.5, y + cellStep * 0.5, L);
            if (!centerHit) {
              let maxReach =
                bodyHalfWidth(hitS < 0.32 ? Math.min(0.32, hitS + marginS) : Math.max(0.32, hitS - marginS)) * L;
              if (hitS >= 0.16 - marginS && hitS <= 0.54 + marginS) {
                const sideFin = hitDist > cellStep ? (hitV > 0 ? finRightReach : finLeftReach) : maxFinReach;
                if (sideFin > maxReach) {
                  maxReach = sideFin;
                }
              } else if (hitS >= 0.57 - marginS && hitS <= 0.68 + marginS) {
                if (L * 0.08 > maxReach) {
                  maxReach = L * 0.08;
                }
              } else if (hitS >= 0.85 - marginS) {
                if (L * 0.088 > maxReach) {
                  maxReach = L * 0.088;
                }
              }
              if (hitDist > maxReach + subPad) {
                continue;
              }
            }
            const kind = hitKind;
            const shade = hitShade;
            const sVal = hitS;
            const vVal = hitV;

            let hits = centerHit ? 1 : 0;
            for (let p = 0; p < SUB_POINTS.length; p += 1) {
              if (sampleSwimmer(x + SUB_POINTS[p][0] * cellStep, y + SUB_POINTS[p][1] * cellStep, L)) {
                hits += 1;
              }
            }
            if (hits === 0) {
              continue;
            }

            const coverage = hits / 5;
            const cellIdx = r * cols + c;
            const key = (cellHash(Math.round(sVal * 64), Math.round(vVal / cellStep), sw.id) * 4294967295) >>> 0;
            swimmerKey[cellIdx] = key;
            swimmerDepth[cellIdx] = sw.depth;

            if (centerHit && coverage >= 0.6) {
              swimmerKind[cellIdx] = kind;
              const subtleShift = (cellHash(c, r, Math.floor(simTime * 4)) - 0.5) * 0.05;
              swimmerShade[cellIdx] = clamp(shade + subtleShift, 0, 1);
            } else {
              swimmerKind[cellIdx] = 2; // anti-aliased edge square
              swimmerShade[cellIdx] = coverage;
            }
          }
        }
      }
    }

    function updateWake(dt) {
      for (let i = 0; i < fish.length; i += 1) {
        const f = fish[i];
        const idx = cellIndexOf(f.x, f.y);
        if (idx >= 0) {
          wake[idx] = Math.min(1.5, wake[idx] + 0.014 + f.alarm * 0.032);
        }
      }

      for (let s = 0; s < swimmers.length; s += 1) {
        const sw = swimmers[s];
        for (let k = SPINE_LEN - 5; k < SPINE_LEN; k += 1) {
          const idx = cellIndexOf(sw.nodes[k * 2], sw.nodes[k * 2 + 1]);
          if (idx >= 0) {
            wake[idx] = Math.min(1.5, wake[idx] + 0.055 + sw.speed * 0.0011);
          }
        }
      }

      if (pointer.active) {
        addWakeBurst(pointer.x, pointer.y, 1, 0.09);
      }

      const decay = Math.exp(-dt * 1.55);
      for (let r = 0; r < rows; r += 1) {
        const rowOff = r * cols;
        for (let c = 0; c < cols; c += 1) {
          const i = rowOff + c;
          const center = wake[i];
          const left = c > 0 ? wake[i - 1] : center;
          const right = c < cols - 1 ? wake[i + 1] : center;
          const up = r > 0 ? wake[i - cols] : center;
          const down = r < rows - 1 ? wake[i + cols] : center;
          if (center === 0 && left === 0 && right === 0 && up === 0 && down === 0) {
            wakeTmp[i] = 0;
            continue;
          }
          const sum = center * 4 + left + right + up + down;
          wakeTmp[i] = sum > 0.004 ? sum * 0.125 * decay : 0;
        }
      }
      const swap = wake;
      wake = wakeTmp;
      wakeTmp = swap;
    }

    function fillSquareBucket(bucket, color) {
      if (bucket.length === 0) {
        return;
      }
      const pad = Math.floor(cellGap * 0.5);
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let k = 0; k < bucket.length; k += 1) {
        const idx = bucket[k];
        const x = (idx % cols) * cellStep + pad;
        const y = ((idx / cols) | 0) * cellStep + pad;
        if (useRoundRect) {
          ctx.roundRect(x, y, squareSize, squareSize, cornerRadius);
        } else {
          ctx.rect(x, y, squareSize, squareSize);
        }
      }
      ctx.fill();
    }

    function pushGlowCell(c, r, lum) {
      if (c < dashC0 || c > dashC1 || r < dashR0 || r > dashR1 || lum <= 0.04) {
        return;
      }
      glowCellC[glowCellCount] = c;
      glowCellR[glowCellCount] = r;
      glowCellLum[glowCellCount] = lum;
      glowCellCount += 1;
    }

    function projectToCardEdge(card, px, py, lum) {
      const hx = card.vw * 0.5 - 0.5;
      const hy = card.vh * 0.5 - 0.5;
      const r = card.br;
      const dx = px - (card.vx + card.vw * 0.5);
      const dy = py - (card.vy + card.vh * 0.5);
      const ihx = Math.max(0, hx - r);
      const ihy = Math.max(0, hy - r);
      const qx = clamp(dx, -ihx, ihx);
      const qy = clamp(dy, -ihy, ihy);
      const ux = dx - qx;
      const uy = dy - qy;
      const ud = Math.hypot(ux, uy);

      let signedDist = 0;
      let s = 0;
      if (ud > 0.0001) {
        signedDist = ud - r;
        if (signedDist > glowOutR || signedDist < -glowInR) {
          return;
        }
        const ex = qx + (ux / ud) * r;
        const ey = qy + (uy / ud) * r;
        if (uy < 0 && ux === 0) {
          s = ex + ihx;
        } else if (ux > 0 && uy < 0) {
          const ang = Math.atan2(uy, ux);
          s = card.c1 + clamp(ang + Math.PI * 0.5, 0, Math.PI * 0.5) * r;
        } else if (ux > 0 && uy === 0) {
          s = card.c2 + (ey + ihy);
        } else if (ux > 0 && uy > 0) {
          const ang = Math.atan2(uy, ux);
          s = card.c3 + clamp(ang, 0, Math.PI * 0.5) * r;
        } else if (uy > 0 && ux === 0) {
          s = card.c4 + (ihx - ex);
        } else if (ux < 0 && uy > 0) {
          const ang = Math.atan2(uy, ux);
          s = card.c5 + clamp(ang - Math.PI * 0.5, 0, Math.PI * 0.5) * r;
        } else if (ux < 0 && uy === 0) {
          s = card.c6 + (ihy - ey);
        } else {
          const ang = Math.atan2(uy, ux);
          const normAng = ang < 0 ? ang + TAU : ang;
          s = card.c7 + clamp(normAng - Math.PI, 0, Math.PI * 0.5) * r;
        }
      } else {
        const dTop = hy + dy;
        const dBot = hy - dy;
        const dLeft = hx + dx;
        const dRight = hx - dx;
        const minD = Math.min(dTop, dBot, dLeft, dRight);
        signedDist = -minD;
        if (signedDist < -glowInR) {
          return;
        }
        if (minD === dTop) {
          s = dx + ihx;
        } else if (minD === dRight) {
          s = card.c2 + (dy + ihy);
        } else if (minD === dBot) {
          s = card.c4 + (ihx - dx);
        } else {
          s = card.c6 + (ihy - dy);
        }
      }

      const dist = Math.abs(signedDist);
      const maxD = signedDist >= 0 ? glowOutR : glowInR;
      const tNorm = dist / maxD;
      const falloff = Math.pow(1 - tNorm, 2.2) * (signedDist < 0 ? 0.85 : 1.0);
      const contrib = lum * falloff;
      if (contrib <= 0.004) {
        return;
      }

      const ds = card.ds;
      const count = card.count;
      const P = card.perimeter;
      const sigma = (28 + dist * 0.65) / ds;
      const span = Math.min(Math.floor(count * 0.5), Math.ceil(sigma * 2.8));
      const inv2s2 = 1 / (2 * sigma * sigma);
      const centerIdx = Math.round(s / ds) % count;
      let off = s - centerIdx * ds;
      if (off > P * 0.5) {
        off -= P;
      } else if (off < -P * 0.5) {
        off += P;
      }

      const peak = card.peak;
      const sum = card.sum;
      for (let k = -span; k <= span; k += 1) {
        const idx = (centerIdx + k + count) % count;
        const delta = k * ds - off;
        const e = contrib * Math.exp(-delta * delta * inv2s2);
        if (e > peak[idx]) {
          peak[idx] = e;
        }
        sum[idx] += e * 0.09;
      }
    }

    function updateCardGlows(dt, instant) {
      if (cardRims.length === 0) {
        return;
      }
      for (let i = 0; i < cardRims.length; i += 1) {
        cardRims[i].peak.fill(0);
        cardRims[i].sum.fill(0);
      }

      const halfStep = cellStep * 0.5;
      for (let g = 0; g < glowCellCount; g += 1) {
        const px = glowCellC[g] * cellStep + halfStep;
        const py = glowCellR[g] * cellStep + halfStep;
        const lum = glowCellLum[g];
        for (let i = 0; i < cardRims.length; i += 1) {
          projectToCardEdge(cardRims[i], px, py, lum);
        }
      }

      const atk = instant ? 1 : 1 - Math.exp(-Math.max(0, dt) * 9.5);
      const rel = instant ? 1 : 1 - Math.exp(-Math.max(0, dt) * 5.0);
      for (let i = 0; i < cardRims.length; i += 1) {
        const card = cardRims[i];
        const peak = card.peak;
        const sum = card.sum;
        const smooth = card.smooth;
        let maxE = 0;
        for (let k = 0; k < card.count; k += 1) {
          const target = clamp(peak[k] * 0.88 + Math.min(0.22, sum[k]), 0, 1);
          const cur = smooth[k];
          const next = target > cur ? cur + (target - cur) * atk : cur + (target - cur) * rel;
          smooth[k] = next > 0.002 ? next : 0;
          if (smooth[k] > maxE) {
            maxE = smooth[k];
          }
        }
        card.maxEnergy = maxE;
      }
    }

    function drawThresholdLayers(targetCtx, color, lineWidth, stepAlpha) {
      targetCtx.strokeStyle = color;
      targetCtx.lineWidth = lineWidth;
      targetCtx.lineCap = 'round';
      targetCtx.lineJoin = 'round';
      targetCtx.globalAlpha = stepAlpha;

      for (let c = 0; c < cardRims.length; c += 1) {
        const card = cardRims[c];
        if (card.maxEnergy < 0.015) {
          continue;
        }
        const count = card.count;
        const ptsX = card.ptsX;
        const ptsY = card.ptsY;
        const smooth = card.smooth;

        for (let lv = 0; lv < RIM_LEVELS; lv += 1) {
          const thr = (lv + 0.5) / RIM_LEVELS;
          if (card.maxEnergy < thr) {
            break;
          }
          targetCtx.beginPath();
          let drawing = false;
          for (let i = 0; i < count; i += 1) {
            const j = i + 1 < count ? i + 1 : 0;
            const si = smooth[i];
            const sj = smooth[j];
            const a = si >= thr;
            const b = sj >= thr;
            if (!a && !b) {
              drawing = false;
              continue;
            }
            if (a && b) {
              if (!drawing) {
                targetCtx.moveTo(ptsX[i], ptsY[i]);
                drawing = true;
              }
              targetCtx.lineTo(ptsX[j], ptsY[j]);
            } else if (!a && b) {
              const u = (thr - si) / (sj - si || 0.00001);
              targetCtx.moveTo(ptsX[i] + (ptsX[j] - ptsX[i]) * u, ptsY[i] + (ptsY[j] - ptsY[i]) * u);
              targetCtx.lineTo(ptsX[j], ptsY[j]);
              drawing = true;
            } else {
              const u = (thr - si) / (sj - si || 0.00001);
              if (!drawing) {
                targetCtx.moveTo(ptsX[i], ptsY[i]);
              }
              targetCtx.lineTo(ptsX[i] + (ptsX[j] - ptsX[i]) * u, ptsY[i] + (ptsY[j] - ptsY[i]) * u);
              drawing = false;
            }
          }
          targetCtx.stroke();
        }
      }
      targetCtx.globalAlpha = 1;
    }

    function paintSoftRibbon(targetCtx, color, lineWidth, stepAlpha, maskImg) {
      const lw = lightCanvas.width;
      const lh = lightCanvas.height;
      lightCtx.setTransform(1, 0, 0, 1, 0, 0);
      lightCtx.clearRect(0, 0, lw, lh);
      lightCtx.setTransform(lw / rimW, 0, 0, lh / rimH, 0, 0);
      drawThresholdLayers(lightCtx, color, lineWidth, stepAlpha);

      targetCtx.globalCompositeOperation = 'source-over';
      targetCtx.setTransform(1, 0, 0, 1, 0, 0);
      targetCtx.clearRect(0, 0, targetCtx.canvas.width, targetCtx.canvas.height);
      targetCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      targetCtx.filter = 'blur(6px)';
      targetCtx.drawImage(lightCanvas, 0, 0, rimW, rimH);
      targetCtx.filter = 'none';
      targetCtx.setTransform(1, 0, 0, 1, 0, 0);
      targetCtx.globalCompositeOperation = 'destination-in';
      targetCtx.drawImage(maskImg, 0, 0);
      targetCtx.globalCompositeOperation = 'source-over';
    }

    function renderCardGlows() {
      if (!rimCtx || !maskCtx || !innerMaskCtx || !workCtx || !lightCtx || rimW < 1 || rimH < 1) {
        return;
      }
      let anyEnergy = false;
      for (let i = 0; i < cardRims.length; i += 1) {
        if (cardRims[i].maxEnergy >= 0.015) {
          anyEnergy = true;
          break;
        }
      }
      if (!anyEnergy) {
        if (rimDirty) {
          rimCtx.setTransform(1, 0, 0, 1, 0, 0);
          rimCtx.clearRect(0, 0, rimCanvas.width, rimCanvas.height);
          rimDirty = false;
        }
        return;
      }

      rimDirty = true;

      const palette = getActivePalette();

      if (theme === 'dark') {
        paintSoftRibbon(rimCtx, palette.rim, 28, 0.055, maskCanvas);
        return;
      }

      rimCtx.globalCompositeOperation = 'source-over';
      rimCtx.setTransform(1, 0, 0, 1, 0, 0);
      rimCtx.clearRect(0, 0, rimCanvas.width, rimCanvas.height);

      // Light mode Pass 1: soft translucent rim tint for contrast against light cards
      paintSoftRibbon(workCtx, palette.rim, 28, 0.038, maskCanvas);
      rimCtx.drawImage(workCanvas, 0, 0);

      // Light mode Pass 2: soft inner specular bevel highlight
      paintSoftRibbon(workCtx, palette.rimInner, 24, 0.075, innerMaskCanvas);
      rimCtx.drawImage(workCanvas, 0, 0);
    }

    function renderFrame(dt, instantGlow) {
      if (cols === 0 || rows === 0) {
        return;
      }

      rasterizeSwimmers();
      updateWake(dt);

      const palette = getActivePalette();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(bgCanvas, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      for (let b = 0; b < WAKE_TIERS; b += 1) {
        wakeBuckets[b].length = 0;
      }
      for (let b = 0; b < FISH_TIERS; b += 1) {
        fishBuckets[b].length = 0;
      }
      for (let b = 0; b < SWIMMER_TIERS; b += 1) {
        swimmerBuckets[b].length = 0;
      }
      glowCellCount = 0;

      // Bucket schooling fish by brightness tier
      frameStamp += 1;
      for (let i = 0; i < fish.length; i += 1) {
        const f = fish[i];
        const idx = cellIndexOf(f.x, f.y);
        if (idx < 0 || fishMark[idx] === frameStamp || swimmerKind[idx] !== 0) {
          continue;
        }
        fishMark[idx] = frameStamp;
        const glint = clamp(Math.abs(f.turn) / 3.4, 0, 1);
        const brightness = 0.25 + (0.45 * (f.depth - 0.45)) / 0.55 + 0.3 * Math.max(glint, f.alarm);
        const tier = clamp(Math.floor(brightness * FISH_TIERS), 0, FISH_TIERS - 1);
        fishBuckets[tier].push(idx);
        pushGlowCell(idx % cols, (idx / cols) | 0, Math.pow(brightness, 1.4) * 0.85);
      }

      // Bucket swimmer & wake squares in one pass
      const total = cols * rows;
      for (let i = 0; i < total; i += 1) {
        const kind = swimmerKind[i];
        if (kind !== 0) {
          const shade = swimmerShade[i];
          const key = swimmerKey[i];
          let tone = 0.24 + shade * 0.62;
          if (kind === 2) {
            tone = 0.04 + shade * 0.24;
          } else if (kind === 4) {
            tone = 0.18 + shade * 0.42;
          } else if (kind === 3) {
            tone = 0.95;
          } else if (kind === 5) {
            tone = 0.05;
          }
          const depthFactor = 0.72 + 0.28 * swimmerDepth[i];
          const mosaic = ((key >>> 5) % 5) === 0 ? (((key >>> 8) & 1) ? 0.07 : -0.07) : 0;
          const finalTone = clamp(tone * depthFactor + mosaic, 0, 0.999);
          const tier = clamp(Math.floor(finalTone * SWIMMER_TIERS), 0, SWIMMER_TIERS - 1);
          swimmerBuckets[tier].push(i);
          pushGlowCell(i % cols, (i / cols) | 0, Math.pow(finalTone, 1.35));
        } else if (fishMark[i] !== frameStamp && wake[i] > 0.24) {
          const w = wake[i];
          const tier = w >= 0.72 ? 2 : w >= 0.44 ? 1 : 0;
          wakeBuckets[tier].push(i);
          pushGlowCell(i % cols, (i / cols) | 0, clamp((w - 0.20) * 0.72, 0.08, 0.65));
        }
      }

      // Layer 1: water wake squares
      for (let b = 0; b < WAKE_TIERS; b += 1) {
        fillSquareBucket(wakeBuckets[b], palette.wake[b]);
      }

      // Layer 2: schooling fish squares
      for (let b = 0; b < FISH_TIERS; b += 1) {
        fillSquareBucket(fishBuckets[b], palette.fish[b]);
      }

      // Layer 3: multi-shade swimmer squares
      for (let b = 0; b < SWIMMER_TIERS; b += 1) {
        fillSquareBucket(swimmerBuckets[b], palette.swimmer[b]);
      }

      updateCardGlows(dt, Boolean(instantGlow));
      renderCardGlows();
    }

    function drawStill() {
      if (cols === 0 || rows === 0) {
        return;
      }
      if (simTime < 3.0) {
        for (let i = 0; i < 200; i += 1) {
          stepSimulation(STEP_SEC);
        }
      }
      renderFrame(STEP_SEC, true);
    }

    function shouldAnimate() {
      return !disposed && !reducedMotion.matches && document.visibilityState === 'visible';
    }

    function tick(now) {
      if (!shouldAnimate()) {
        rafId = 0;
        return;
      }
      const elapsedMs = now - lastFrameMs;
      if (elapsedMs < MIN_FRAME_MS) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      const dt = Math.min(0.1, Math.max(0, elapsedMs / 1000));
      lastFrameMs = now;
      accumulator += dt * TIME_SCALE;

      let steps = 0;
      while (accumulator >= STEP_SEC && steps < MAX_STEPS) {
        stepSimulation(STEP_SEC);
        accumulator -= STEP_SEC;
        steps += 1;
      }
      if (steps === MAX_STEPS) {
        accumulator = 0;
      }

      renderFrame(dt);
      rafId = requestAnimationFrame(tick);
    }

    function startLoop() {
      cancelAnimationFrame(rafId);
      rafId = 0;
      if (!shouldAnimate()) {
        return;
      }
      lastFrameMs = performance.now() - MIN_FRAME_MS;
      rafId = requestAnimationFrame(tick);
    }

    function onVisibilityChange() {
      if (document.visibilityState === 'visible') {
        startLoop();
      } else {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }

    function onMotionChange() {
      if (reducedMotion.matches) {
        cancelAnimationFrame(rafId);
        rafId = 0;
        drawStill();
      } else {
        startLoop();
      }
    }

    function onPointerMove(event) {
      if (event.pointerType === 'touch') {
        pointer.active = false;
        return;
      }
      const x = event.clientX - canvasLeft;
      const y = event.clientY - canvasTop;
      pointer.x = x;
      pointer.y = y;
      pointer.active = x >= 0 && y >= 0 && x <= width && y <= height;
    }

    function onPointerDown(event) {
      if (reducedMotion.matches) {
        return;
      }
      if (event.target && event.target.closest && event.target.closest('#dashboard, #corner-controls, #btn-theme, #theme-popover, #undo-toast')) {
        return;
      }
      const x = event.clientX - canvasLeft;
      const y = event.clientY - canvasTop;
      if (x >= 0 && y >= 0 && x <= width && y <= height) {
        triggerRipple(x, y);
      }
    }

    function onPointerLeave() {
      pointer.active = false;
    }

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);
    const cardResizeObserver = new ResizeObserver(scheduleCardSync);
    const dashboardEl = document.getElementById('dashboard');
    if (dashboardEl) {
      cardResizeObserver.observe(dashboardEl);
      const cardNodes = dashboardEl.querySelectorAll('.card');
      for (let i = 0; i < cardNodes.length; i += 1) {
        cardResizeObserver.observe(cardNodes[i]);
      }
    }
    document.addEventListener('visibilitychange', onVisibilityChange);
    if (reducedMotion.addEventListener) {
      reducedMotion.addEventListener('change', onMotionChange);
    }
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('scroll', scheduleCardSync, { passive: true });
    window.addEventListener('resize', scheduleCardSync, { passive: true });
    document.documentElement.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('blur', onPointerLeave);

    resize();
    if (reducedMotion.matches) {
      drawStill();
    } else {
      startLoop();
    }

    return {
      setTheme(nextTheme) {
        const normalized = nextTheme === 'dark' ? 'dark' : 'light';
        if (normalized === theme) {
          return;
        }
        theme = normalized;
        paintBackground();
        renderFrame(0, false);
      },
      setPalette(nextPalette) {
        const normalized =
          typeof nextPalette === 'string' && Object.prototype.hasOwnProperty.call(PALETTES, nextPalette)
            ? nextPalette
            : 'classic';
        if (normalized === paletteName) {
          return;
        }
        paletteName = normalized;
        paintBackground();
        renderFrame(0, false);
      },
      destroy() {
        disposed = true;
        cancelAnimationFrame(rafId);
        cancelAnimationFrame(syncCardRaf);
        resizeObserver.disconnect();
        cardResizeObserver.disconnect();
        document.removeEventListener('visibilitychange', onVisibilityChange);
        if (reducedMotion.removeEventListener) {
          reducedMotion.removeEventListener('change', onMotionChange);
        }
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('scroll', scheduleCardSync);
        window.removeEventListener('resize', scheduleCardSync);
        document.documentElement.removeEventListener('pointerleave', onPointerLeave);
        window.removeEventListener('blur', onPointerLeave);
        if (rimCanvas.parentNode) {
          rimCanvas.parentNode.removeChild(rimCanvas);
        }
      }
    };
  }

  window.CharacterOcean = { create };
})();
