#!/usr/bin/env node
/**
 * Compiles raw/capture.json into:
 *   1. tokens.dtcg.json
 *   2. tokens.css
 *   3. tailwind.theme.css
 *   4. tailwind.config.mjs
 *   5. ui-ontology.json
 *   6. ui-ontology.yaml
 *   7. DESIGN.md
 * Zero external npm dependencies.
 */

import fs from 'node:fs';
import path from 'node:path';

function parseArgs(argv) {
  let capturePath = null;
  let outDir = null;
  let emitImpeccable = false;
  let pinned = false;
  let emitSdlc = false;
  let emitPreview = false;
  let tokensPath = './tokens.css';
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-h' || a === '--help') {
      console.log(`Usage: compile-artifacts.mjs <capture-json-path> [options]

Options:
  --out <dir>            Output directory (defaults to parent of raw/ or capture file)
  --emit-impeccable      Emit Stitch/Impeccable-spec DESIGN.md + .impeccable/design.json
  --pinned               Mark referent system as pinned (off-limits to restyling commands)
  --emit-sdlc            Emit SDLC design-system.md (pointer in impeccable mode, builtin otherwise)
  --emit-preview         Emit self-contained interactive preview.html styleguide
  --tokens-path <path>   Tokens file path referenced in SDLC design-system.md (default: ./tokens.css)
  -h, --help             Show this help message`);
      process.exit(0);
    } else if (a === '--out') {
      outDir = argv[++i];
    } else if (a === '--emit-impeccable') {
      emitImpeccable = true;
    } else if (a === '--pinned') {
      pinned = true;
    } else if (a === '--emit-sdlc') {
      emitSdlc = true;
    } else if (a === '--emit-preview') {
      emitPreview = true;
    } else if (a === '--tokens-path') {
      tokensPath = argv[++i] || './tokens.css';
    } else if (!a.startsWith('-') && !capturePath) {
      capturePath = a;
    } else {
      throw new Error(`Unknown argument: ${a}`);
    }
  }
  if (!capturePath) {
    throw new Error('Missing <capture-json-path> argument.');
  }
  const absCapture = path.resolve(process.cwd(), capturePath);
  if (!fs.existsSync(absCapture)) {
    throw new Error(`Capture file not found: ${absCapture}`);
  }
  const defaultOut =
    path.basename(path.dirname(absCapture)) === 'raw'
      ? path.dirname(path.dirname(absCapture))
      : path.dirname(absCapture);
  return {
    capturePath: absCapture,
    outDir: outDir ? path.resolve(process.cwd(), outDir) : defaultOut,
    emitImpeccable,
    pinned,
    emitSdlc,
    emitPreview,
    tokensPath,
  };
}

// --- Color Math ---

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function toHexByte(n) {
  return clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
}

function parseColor(input) {
  if (!input || typeof input !== 'string') return null;
  const s = input.trim().toLowerCase();
  if (!s || s === 'transparent' || s === 'none' || s === 'inherit' || s === 'initial') return null;

  const hexM = s.match(/^#([0-9a-f]{3,8})$/);
  if (hexM) {
    const h = hexM[1];
    if (h.length === 3 || h.length === 4) {
      return {
        r: parseInt(h[0] + h[0], 16),
        g: parseInt(h[1] + h[1], 16),
        b: parseInt(h[2] + h[2], 16),
        a: h.length === 4 ? parseInt(h[3] + h[3], 16) / 255 : 1,
      };
    }
    if (h.length === 6 || h.length === 8) {
      return {
        r: parseInt(h.slice(0, 2), 16),
        g: parseInt(h.slice(2, 4), 16),
        b: parseInt(h.slice(4, 6), 16),
        a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1,
      };
    }
  }

  const rgbM = s.match(
    /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,/\s]+([\d.]+%?))?\s*\)$/
  );
  if (rgbM) {
    const r = parseFloat(rgbM[1]);
    const g = parseFloat(rgbM[2]);
    const b = parseFloat(rgbM[3]);
    let a = 1;
    if (rgbM[4] !== undefined) {
      a = rgbM[4].endsWith('%') ? parseFloat(rgbM[4]) / 100 : parseFloat(rgbM[4]);
    }
    if ([r, g, b, a].some((v) => Number.isNaN(v))) return null;
    return { r, g, b, a: clamp(a, 0, 1) };
  }

  const hslM = s.match(
    /^hsla?\(\s*([\d.]+)(?:deg)?[,\s]+([\d.]+)%[,\s]+([\d.]+)%(?:[,/\s]+([\d.]+%?))?\s*\)$/
  );
  if (hslM) {
    const h = ((parseFloat(hslM[1]) % 360) + 360) % 360;
    const sat = clamp(parseFloat(hslM[2]) / 100, 0, 1);
    const l = clamp(parseFloat(hslM[3]) / 100, 0, 1);
    let a = 1;
    if (hslM[4] !== undefined) {
      a = hslM[4].endsWith('%') ? parseFloat(hslM[4]) / 100 : parseFloat(hslM[4]);
    }
    const c = (1 - Math.abs(2 * l - 1)) * sat;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    let rp = 0, gp = 0, bp = 0;
    if (h < 60) [rp, gp, bp] = [c, x, 0];
    else if (h < 120) [rp, gp, bp] = [x, c, 0];
    else if (h < 180) [rp, gp, bp] = [0, c, x];
    else if (h < 240) [rp, gp, bp] = [0, x, c];
    else if (h < 300) [rp, gp, bp] = [x, 0, c];
    else [rp, gp, bp] = [c, 0, x];
    return {
      r: Math.round((rp + m) * 255),
      g: Math.round((gp + m) * 255),
      b: Math.round((bp + m) * 255),
      a: clamp(a, 0, 1),
    };
  }

  function parseAlphaPart(rawAlpha) {
    if (rawAlpha === undefined) return 1;
    const val = rawAlpha.endsWith('%') ? parseFloat(rawAlpha) / 100 : parseFloat(rawAlpha);
    return Number.isNaN(val) ? 1 : clamp(val, 0, 1);
  }

  function oklabToRgb(L, a, b, alpha) {
    const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
    const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
    const s_ = L - 0.0894841775 * a - 1.2914855480 * b;
    const l = l_ * l_ * l_;
    const m = m_ * m_ * m_;
    const s = s_ * s_ * s_;
    const lr = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
    const lg = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
    const lb = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;
    const toByte = (v) => {
      const cl = clamp(v, 0, 1);
      const gamma = cl <= 0.0031308 ? 12.92 * cl : 1.055 * Math.pow(cl, 1 / 2.4) - 0.055;
      return Math.round(clamp(gamma, 0, 1) * 255);
    };
    return { r: toByte(lr), g: toByte(lg), b: toByte(lb), a: alpha };
  }

  const oklabM = s.match(
    /^oklab\(\s*([+-]?[\d.]+%?)\s+([+-]?[\d.]+%?)\s+([+-]?[\d.]+%?)(?:\s*\/\s*([+-]?[\d.]+%?))?\s*\)$/
  );
  if (oklabM) {
    const L = oklabM[1].endsWith('%') ? parseFloat(oklabM[1]) / 100 : parseFloat(oklabM[1]);
    const a = oklabM[2].endsWith('%') ? (parseFloat(oklabM[2]) / 100) * 0.4 : parseFloat(oklabM[2]);
    const b = oklabM[3].endsWith('%') ? (parseFloat(oklabM[3]) / 100) * 0.4 : parseFloat(oklabM[3]);
    if ([L, a, b].some((v) => Number.isNaN(v))) return null;
    return oklabToRgb(L, a, b, parseAlphaPart(oklabM[4]));
  }

  const oklchM = s.match(
    /^oklch\(\s*([+-]?[\d.]+%?)\s+([+-]?[\d.]+%?)\s+([+-]?[\d.]+(?:deg|rad|grad|turn)?|none)(?:\s*\/\s*([+-]?[\d.]+%?))?\s*\)$/
  );
  if (oklchM) {
    const L = oklchM[1].endsWith('%') ? parseFloat(oklchM[1]) / 100 : parseFloat(oklchM[1]);
    const C = oklchM[2].endsWith('%') ? (parseFloat(oklchM[2]) / 100) * 0.4 : parseFloat(oklchM[2]);
    let deg = 0;
    if (oklchM[3] !== 'none') {
      const rawH = oklchM[3];
      if (rawH.endsWith('turn')) deg = parseFloat(rawH) * 360;
      else if (rawH.endsWith('rad')) deg = (parseFloat(rawH) * 180) / Math.PI;
      else if (rawH.endsWith('grad')) deg = parseFloat(rawH) * 0.9;
      else deg = parseFloat(rawH);
    }
    if ([L, C, deg].some((v) => Number.isNaN(v))) return null;
    const rad = (deg * Math.PI) / 180;
    return oklabToRgb(L, C * Math.cos(rad), C * Math.sin(rad), parseAlphaPart(oklchM[4]));
  }

  const srgbM = s.match(
    /^color\(\s*srgb\s+([+-]?[\d.]+%?)\s+([+-]?[\d.]+%?)\s+([+-]?[\d.]+%?)(?:\s*\/\s*([+-]?[\d.]+%?))?\s*\)$/
  );
  if (srgbM) {
    const ch = [srgbM[1], srgbM[2], srgbM[3]].map((x) => {
      const v = x.endsWith('%') ? parseFloat(x) / 100 : parseFloat(x);
      return Math.round(clamp(v, 0, 1) * 255);
    });
    if (ch.some((v) => Number.isNaN(v))) return null;
    return { r: ch[0], g: ch[1], b: ch[2], a: parseAlphaPart(srgbM[4]) };
  }
  return null;
}

function normalizeHex(input) {
  const c = typeof input === 'string' ? parseColor(input) : input;
  if (!c || c.a <= 0.01) return null;
  const base = `#${toHexByte(c.r)}${toHexByte(c.g)}${toHexByte(c.b)}`;
  if (c.a >= 0.995) return base;
  return `${base}${toHexByte(c.a * 255)}`;
}

function rgbToHsl(hex) {
  const c = parseColor(hex);
  if (!c) return { h: 0, s: 0, l: 0 };
  const r = c.r / 255;
  const g = c.g / 255;
  const b = c.b / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (max === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;
  }
  return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
}

function relativeLuminance(hex) {
  const c = parseColor(hex);
  if (!c) return 0;
  const lin = [c.r, c.g, c.b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

function contrastRatio(hexA, hexB) {
  if (!hexA || !hexB) return null;
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
}

function apcaContrast(fgHex, bgHex) {
  const fg = parseColor(fgHex);
  const bg = parseColor(bgHex);
  if (!fg || !bg) return null;
  const toY = (c) =>
    0.2126729 * Math.pow(c.r / 255, 2.4) +
    0.7151522 * Math.pow(c.g / 255, 2.4) +
    0.072175 * Math.pow(c.b / 255, 2.4);
  let Ytxt = toY(fg);
  let Ybg = toY(bg);
  if (Ytxt < 0.022) Ytxt += Math.pow(0.022 - Ytxt, 1.414);
  if (Ybg < 0.022) Ybg += Math.pow(0.022 - Ybg, 1.414);
  if (Math.abs(Ybg - Ytxt) < 0.0005) return 0;
  if (Ybg > Ytxt) {
    const sapc = (Math.pow(Ybg, 0.56) - Math.pow(Ytxt, 0.57)) * 1.14;
    return sapc < 0.1 ? 0 : Math.round((sapc - 0.027) * 1000) / 10;
  }
  const sapc = (Math.pow(Ybg, 0.65) - Math.pow(Ytxt, 0.62)) * 1.14;
  return sapc > -0.1 ? 0 : Math.round((sapc + 0.027) * 1000) / 10;
}

function colorDistance(hexA, hexB) {
  const a = parseColor(hexA);
  const b = parseColor(hexB);
  if (!a || !b) return 999;
  return Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
}

function hexToOklchParts(hex) {
  const c = parseColor(hex);
  if (!c) return { l: 0, c: 0, h: 0, a: 1 };
  const [lr, lg, lb] = [c.r, c.g, c.b].map((ch) => {
    const v = ch / 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  const lmsL = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const lmsM = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const lmsS = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  const L = 0.2104542553 * lmsL + 0.7936177850 * lmsM - 0.0040720468 * lmsS;
  const a = 1.9779984951 * lmsL - 2.4285922050 * lmsM + 0.4505937099 * lmsS;
  const b = 0.0259040371 * lmsL + 0.7827717662 * lmsM - 0.8086757660 * lmsS;
  const C = Math.hypot(a, b);
  const H = C < 1e-5 ? 0 : ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
  return {
    l: Math.round(L * 1000) / 10,
    c: Math.round(C * 10000) / 10000,
    h: Math.round(H * 10) / 10,
    a: c.a,
  };
}

function formatOklch(parts) {
  const alphaSuffix = parts.a < 0.995 ? ` / ${Math.round(parts.a * 100)}%` : '';
  return `oklch(${parts.l}% ${parts.c} ${parts.h}${alphaSuffix})`;
}

function buildTonalRamp(hex) {
  const base = hexToOklchParts(hex);
  const lightnessSteps = [15, 26, 38, 50, 62, 74, 85, 95];
  return lightnessSteps.map((stepL) => {
    const taper = Math.sin(Math.PI * (stepL / 100));
    const stepC = Math.round(base.c * taper * 10000) / 10000;
    return `oklch(${stepL}% ${stepC} ${base.h})`;
  });
}

function slugify(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/^--+/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'token';
}

function gcd(a, b) {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y) {
    [x, y] = [y, x % y];
  }
  return x;
}

function sortedNumericValues(freqObj) {
  return Object.entries(freqObj || {})
    .map(([k, count]) => ({ raw: k, px: parseFloat(k), count }))
    .filter((x) => !Number.isNaN(x.px) && x.px >= 0)
    .sort((a, b) => a.px - b.px);
}

function clusterColors(colorEntries) {
  const merged = [];
  for (const item of colorEntries || []) {
    const hex = normalizeHex(item.hex);
    if (!hex) continue;
    const existing = merged.find((m) => m.role === item.role && colorDistance(m.hex, hex) <= 10);
    if (existing) {
      existing.count += item.count || 1;
      existing.totalArea += item.totalArea || 0;
      for (const s of item.selectors || []) {
        if (existing.selectors.length < 5 && !existing.selectors.includes(s)) {
          existing.selectors.push(s);
        }
      }
      for (const [bg, c] of Object.entries(item.pairedBgs || {})) {
        existing.pairedBgs[bg] = (existing.pairedBgs[bg] || 0) + c;
      }
    } else {
      merged.push({
        hex,
        role: item.role,
        count: item.count || 1,
        totalArea: item.totalArea || 0,
        selectors: [...(item.selectors || [])],
        pairedBgs: { ...(item.pairedBgs || {}) },
      });
    }
  }
  return merged;
}

function pickBestColor(list, predicate, sortFn) {
  const filtered = list.filter(predicate);
  if (filtered.length === 0) return null;
  filtered.sort(sortFn || ((a, b) => b.totalArea - a.totalArea || b.count - a.count));
  return filtered[0];
}

function extractCssVarColors(customProperties, mode) {
  const vars = [];
  for (const cp of customProperties || []) {
    const isDarkRule =
      (cp.media && /prefers-color-scheme:\s*dark/i.test(cp.media)) ||
      /(?:\.dark|\[data-theme=["']?dark["']?\])/i.test(cp.selector || '');
    if (mode === 'light' && isDarkRule) continue;
    if (mode === 'dark' && !isDarkRule) continue;
    const hex = normalizeHex(cp.value);
    if (hex) {
      vars.push({ name: cp.name, hex, selector: cp.selector, media: cp.media, rawValue: cp.value });
    }
  }
  return vars;
}

function inferSemanticColors(stateData, mode) {
  const clustered = clusterColors(stateData?.computed?.colors || []);
  const bgList = clustered.filter((c) => c.role === 'background');
  const textList = clustered.filter((c) => c.role === 'text');
  const linkList = clustered.filter((c) => c.role === 'linkText');
  const borderList = clustered.filter((c) => c.role === 'border');
  const accentList = clustered.filter((c) => c.role === 'accentCandidate');

  // Canvas: look for html/body background first, fallback to largest-area background
  const bodyBg =
    pickBestColor(
      bgList,
      (c) => c.selectors.some((s) => s === 'body' || s === 'html' || s.startsWith('main')),
      (a, b) => b.totalArea - a.totalArea
    ) ||
    pickBestColor(bgList, () => true, (a, b) => b.totalArea - a.totalArea);

  const canvasHex = bodyBg ? bodyBg.hex : mode === 'dark' ? '#0f172a' : '#ffffff';
  const canvasLum = relativeLuminance(canvasHex);

  const elevatedBg = pickBestColor(
    bgList,
    (c) =>
      c.hex !== canvasHex &&
      colorDistance(c.hex, canvasHex) > 10 &&
      rgbToHsl(c.hex).s <= 25 &&
      Math.abs(relativeLuminance(c.hex) - canvasLum) <= 0.45,
    (a, b) => b.count * Math.sqrt(b.totalArea) - a.count * Math.sqrt(a.totalArea)
  );

  const subtleBg = pickBestColor(
    bgList,
    (c) =>
      c.hex !== canvasHex &&
      (!elevatedBg || c.hex !== elevatedBg.hex) &&
      rgbToHsl(c.hex).s <= 30,
    (a, b) => b.count - a.count
  );

  const inverseBg = pickBestColor(
    bgList,
    (c) =>
      Math.abs(relativeLuminance(c.hex) - canvasLum) >= 0.45 &&
      rgbToHsl(c.hex).s <= 35,
    (a, b) => b.totalArea - a.totalArea
  );

  // Text colors
  const primaryText = pickBestColor(
    textList,
    () => true,
    (a, b) => b.count - a.count || (contrastRatio(b.hex, canvasHex) || 0) - (contrastRatio(a.hex, canvasHex) || 0)
  );
  const primaryTextHex = primaryText ? primaryText.hex : mode === 'dark' ? '#f8fafc' : '#0f172a';

  const secondaryText = pickBestColor(
    textList,
    (c) => c.hex !== primaryTextHex && colorDistance(c.hex, primaryTextHex) > 15 && rgbToHsl(c.hex).s <= 30,
    (a, b) => b.count - a.count
  );

  const mutedText = pickBestColor(
    textList,
    (c) =>
      c.hex !== primaryTextHex &&
      (!secondaryText || c.hex !== secondaryText.hex) &&
      rgbToHsl(c.hex).s <= 30,
    (a, b) => b.count - a.count
  );

  const inverseText = pickBestColor(
    textList,
    (c) =>
      Math.abs(relativeLuminance(c.hex) - relativeLuminance(primaryTextHex)) >= 0.45,
    (a, b) => b.count - a.count
  );

  const linkText = pickBestColor(
    linkList,
    (c) => c.hex !== primaryTextHex,
    (a, b) => b.count - a.count
  );

  // Borders
  const sortedBorders = [...borderList].sort((a, b) => b.count - a.count);
  const borderDefault = sortedBorders[0] || null;
  const borderSubtle = sortedBorders[1] || null;

  // Accents: highest saturation/chroma interactive fills or link colors
  const accentPrimary =
    pickBestColor(
      accentList,
      (c) => rgbToHsl(c.hex).s >= 25,
      (a, b) => rgbToHsl(b.hex).s * Math.log2(b.count + 2) - rgbToHsl(a.hex).s * Math.log2(a.count + 2)
    ) ||
    (linkText && rgbToHsl(linkText.hex).s >= 25 ? linkText : null);

  const accentSecondary = accentPrimary
    ? pickBestColor(
        [...accentList, ...linkList],
        (c) =>
          c.hex !== accentPrimary.hex &&
          colorDistance(c.hex, accentPrimary.hex) > 35 &&
          rgbToHsl(c.hex).s >= 25,
        (a, b) => b.count - a.count
      )
    : null;

  // Check if button component specifies an explicit onPrimary text
  const primaryBtn = (stateData?.ontologyRaw?.components || []).find(
    (c) => c.archetype === 'button' && c.signature?.background && c.signature.background !== 'transparent'
  );
  const accentHex = accentPrimary ? accentPrimary.hex : null;
  let onPrimaryHex = null;
  if (primaryBtn && primaryBtn.signature?.color) {
    onPrimaryHex = normalizeHex(primaryBtn.signature.color);
  } else if (accentHex) {
    onPrimaryHex = relativeLuminance(accentHex) > 0.35 ? '#0f172a' : '#ffffff';
  }

  // Status colors: ONLY from explicit CSS variables matching semantic names
  const cssColorVars = extractCssVarColors(stateData?.stylesheets?.customProperties, mode);
  const status = {};
  for (const [roleKey, rx] of [
    ['success', /success|positive|valid|green/i],
    ['warning', /warn|caution|amber|yellow/i],
    ['danger', /danger|error|destructive|invalid|red/i],
    ['info', /info|notice/i],
  ]) {
    const match = cssColorVars.find((v) => rx.test(v.name));
    if (match) status[roleKey] = { hex: match.hex, source: `cssVar(${match.name})` };
  }

  return {
    surface: {
      canvas: canvasHex,
      elevated: elevatedBg ? elevatedBg.hex : null,
      subtle: subtleBg ? subtleBg.hex : null,
      inverse: inverseBg ? inverseBg.hex : null,
    },
    text: {
      primary: primaryTextHex,
      secondary: secondaryText ? secondaryText.hex : null,
      muted: mutedText ? mutedText.hex : null,
      inverse: inverseText ? inverseText.hex : null,
      link: linkText ? linkText.hex : null,
    },
    border: {
      default: borderDefault ? borderDefault.hex : null,
      subtle: borderSubtle ? borderSubtle.hex : null,
    },
    accent: {
      primary: accentHex,
      onPrimary: onPrimaryHex,
      secondary: accentSecondary ? accentSecondary.hex : null,
    },
    status,
    clustered,
    cssColorVars,
  };
}

function classifyTypography(typeEntries) {
  const entries = [...(typeEntries || [])];
  if (entries.length === 0) return { stacks: {}, scale: {} };

  // Find dominant sans/body entry
  const bodyCandidate =
    entries.find((e) => e.tags?.p || e.tags?.body || e.tags?.li) ||
    entries[0];
  const bodySize = parseFloat(bodyCandidate.fontSize) || 16;

  const monoCandidate = entries.find((e) =>
    /mono|consolas|menlo|courier|fira code|jetbrains/i.test(e.fontFamily || '') ||
    e.tags?.code ||
    e.tags?.pre
  );

  const headingCandidate = entries.find((e) => e.tags?.h1 || e.tags?.h2);

  const stacks = {
    sans: bodyCandidate.fontFamily || 'system-ui, sans-serif',
    ...(headingCandidate && headingCandidate.fontFamily !== bodyCandidate.fontFamily
      ? { display: headingCandidate.fontFamily }
      : {}),
    ...(monoCandidate ? { mono: monoCandidate.fontFamily } : {}),
  };

  const scale = {};
  const usedKeys = new Set();

  function assignRole(role, matchFn) {
    const match = entries.find((e) => !usedKeys.has(e) && matchFn(e));
    if (match) {
      usedKeys.add(match);
      scale[role] = match;
    }
  }

  assignRole('display', (e) => !e.tags?.h2 && parseFloat(e.fontSize) >= bodySize * 2.5);
  for (const h of ['h1', 'h2', 'h3', 'h4', 'h5', 'h6']) {
    assignRole(h, (e) => Boolean(e.tags?.[h]));
  }
  assignRole('body', (e) => e === bodyCandidate || Boolean(e.tags?.p));
  assignRole('label', (e) => Boolean(e.tags?.label || e.tags?.button));
  assignRole('bodySm', (e) => parseFloat(e.fontSize) < bodySize && parseFloat(e.fontSize) >= bodySize * 0.78);
  assignRole('caption', (e) => parseFloat(e.fontSize) < bodySize * 0.78);
  if (monoCandidate && !usedKeys.has(monoCandidate)) {
    scale.code = monoCandidate;
  }

  return { stacks, scale };
}

function formatLineHeightRatio(lh, fs) {
  const lhNum = parseFloat(lh);
  const fsNum = parseFloat(fs);
  if (!lhNum || !fsNum || Number.isNaN(lhNum) || Number.isNaN(fsNum)) return 1.5;
  return Math.round((lhNum / fsNum) * 100) / 100;
}

function inferSpacingScale(spacingStats) {
  const allFreq = {};
  for (const bucket of ['padding', 'gap', 'margin']) {
    for (const [val, count] of Object.entries(spacingStats?.[bucket] || {})) {
      allFreq[val] = (allFreq[val] || 0) + count;
    }
  }
  const items = sortedNumericValues(allFreq).filter((x) => x.px > 0 && x.px <= 160);
  const topPx = [...items].sort((a, b) => b.count - a.count).slice(0, 8).map((x) => Math.round(x.px));
  let baseUnit = 4;
  if (topPx.length >= 2) {
    const g = topPx.reduce((acc, v) => gcd(acc, v));
    if ([4, 6, 8].includes(g)) baseUnit = g;
    else if (g >= 8 && g % 8 === 0) baseUnit = 8;
    else if (g >= 4 && g % 4 === 0) baseUnit = 4;
  }

  const distinctSteps = [...new Set(items.map((x) => `${Math.round(x.px)}px`))].slice(0, 14);
  return { baseUnit: `${baseUnit}px`, steps: distinctSteps, maxWidths: sortedNumericValues(spacingStats?.maxWidth) };
}

function inferRadii(radiiMap) {
  const vals = sortedNumericValues(radiiMap).filter((x) => x.px > 0);
  const tiers = {};
  for (const v of vals) {
    const px = Math.round(v.px);
    if (px >= 999) tiers.full = tiers.full || '9999px';
    else if (px <= 6 && !tiers.sm) tiers.sm = `${px}px`;
    else if (px > 6 && px <= 12 && !tiers.md) tiers.md = `${px}px`;
    else if (px > 12 && px <= 20 && !tiers.lg) tiers.lg = `${px}px`;
    else if (px > 20 && !tiers.xl) tiers.xl = `${px}px`;
  }
  return tiers;
}

function parseShadowMetric(shadowStr) {
  const nums = (shadowStr.match(/-?[\d.]+px/g) || []).map((n) => Math.abs(parseFloat(n)));
  return nums.reduce((a, b) => a + b, 0);
}

function inferShadows(shadowMap) {
  const list = Object.entries(shadowMap || {})
    .map(([value, count]) => ({ value, count, weight: parseShadowMetric(value) }))
    .sort((a, b) => a.weight - b.weight);
  const names = ['sm', 'md', 'lg', 'xl'];
  const out = {};
  list.slice(0, 4).forEach((item, idx) => {
    out[names[idx]] = item.value;
  });
  return out;
}

function parseDtcgShadow(shadowStr) {
  const m = shadowStr.match(
    /(rgba?\([^)]+\)|#[0-9a-f]{3,8})\s+(-?[\d.]+(?:px)?)\s+(-?[\d.]+(?:px)?)\s+([\d.]+(?:px)?)(?:\s+(-?[\d.]+(?:px)?))?/i
  ) || shadowStr.match(
    /(-?[\d.]+(?:px)?)\s+(-?[\d.]+(?:px)?)\s+([\d.]+(?:px)?)(?:\s+(-?[\d.]+(?:px)?))?\s+(rgba?\([^)]+\)|#[0-9a-f]{3,8})/i
  );
  if (!m) {
    return { color: '#0000001a', offsetX: '0px', offsetY: '2px', blur: '8px', spread: '0px' };
  }
  const isColorFirst = m[1].startsWith('#') || m[1].startsWith('rgb');
  if (isColorFirst) {
    return {
      color: normalizeHex(m[1]) || '#0000001a',
      offsetX: m[2] || '0px',
      offsetY: m[3] || '0px',
      blur: m[4] || '0px',
      spread: m[5] || '0px',
    };
  }
  return {
    color: normalizeHex(m[5]) || '#0000001a',
    offsetX: m[1] || '0px',
    offsetY: m[2] || '0px',
    blur: m[3] || '0px',
    spread: m[4] || '0px',
  };
}

// --- YAML Serializer ---

function needsYamlQuotes(str) {
  if (str === '') return true;
  if (/^(true|false|null|yes|no|on|off|~)$/i.test(str)) return true;
  if (/^[-+]?(\d+\.?\d*|\.\d+)$/.test(str)) return true;
  if (/^[\s]|[\s]$/.test(str)) return true;
  if (/^[#@*&!?{\[|>'"%,`]/.test(str)) return true;
  if (/:\s|\s#|[\r\n\t]/.test(str)) return true;
  return false;
}

function formatYamlScalar(val) {
  if (val === null || val === undefined) return 'null';
  if (typeof val === 'boolean' || typeof val === 'number') return String(val);
  const s = String(val);
  if (needsYamlQuotes(s)) {
    return JSON.stringify(s);
  }
  return s;
}

function toYaml(value, indent = 0) {
  const pad = '  '.repeat(indent);
  if (value === null || value === undefined || typeof value !== 'object') {
    return formatYamlScalar(value);
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return '[]';
    return value
      .map((item) => {
        if (item !== null && typeof item === 'object') {
          const inner = toYaml(item, indent + 1);
          const lines = inner.split('\n');
          return `${pad}- ${lines[0].trimStart()}\n${lines.slice(1).join('\n')}`.trimEnd();
        }
        return `${pad}- ${formatYamlScalar(item)}`;
      })
      .join('\n');
  }
  const entries = Object.entries(value).filter(([, v]) => v !== undefined);
  if (entries.length === 0) return '{}';
  return entries
    .map(([k, v]) => {
      const safeKey = /^[a-zA-Z_][a-zA-Z0-9_-]*$/.test(k) ? k : JSON.stringify(k);
      if (v !== null && typeof v === 'object') {
        if (Array.isArray(v) && v.length === 0) return `${pad}${safeKey}: []`;
        if (!Array.isArray(v) && Object.keys(v).length === 0) return `${pad}${safeKey}: {}`;
        return `${pad}${safeKey}:\n${toYaml(v, indent + 1)}`;
      }
      return `${pad}${safeKey}: ${formatYamlScalar(v)}`;
    })
    .join('\n');
}

// --- Artifact Builders ---

function buildTokens(capture, lightStateName, darkStateName) {
  const lightState = capture.states[lightStateName];
  const darkState = darkStateName ? capture.states[darkStateName] : null;

  const lightSem = inferSemanticColors(lightState, 'light');
  const darkSem = darkState ? inferSemanticColors(darkState, 'dark') : null;
  const typo = classifyTypography(lightState?.computed?.typography);
  const spacing = inferSpacingScale(lightState?.computed?.spacing);
  const radii = inferRadii(lightState?.computed?.radii);
  const shadows = inferShadows(lightState?.computed?.shadows);

  // Registry of primitive leaf dot-paths -> { type, value }
  const primitiveColorMap = new Map(); // hex -> primitiveKey
  const primitive = {
    color: { $type: 'color' },
    fontFamily: { $type: 'fontFamily' },
    fontSize: { $type: 'dimension' },
    fontWeight: { $type: 'fontWeight' },
    lineHeight: { $type: 'number' },
    space: { $type: 'dimension' },
    radius: { $type: 'dimension' },
    borderWidth: { $type: 'dimension' },
    shadow: { $type: 'shadow' },
    duration: { $type: 'duration' },
    easing: { $type: 'string' },
    breakpoint: { $type: 'dimension' },
  };

  let paletteCounter = 1;
  function ensurePrimitiveColor(hex, preferredKey, sourceNote) {
    if (!hex) return null;
    if (primitiveColorMap.has(hex)) {
      return `primitive.color.${primitiveColorMap.get(hex)}`;
    }
    let key = slugify(preferredKey || `palette-${paletteCounter++}`);
    while (primitive.color[key]) {
      key = `${key}-${paletteCounter++}`;
    }
    primitive.color[key] = {
      $value: hex,
      $extensions: { referent: { provenance: 'measured', source: sourceNote || 'computed' } },
    };
    primitiveColorMap.set(hex, key);
    return `primitive.color.${key}`;
  }

  // Register explicit CSS variables first for readable names
  for (const cv of lightSem.cssColorVars) {
    ensurePrimitiveColor(cv.hex, cv.name, `cssVar(${cv.name})`);
  }

  // Register semantic color primitives
  const colorRoles = [
    ['surface.canvas', lightSem.surface.canvas, 'canvas-bg'],
    ['surface.elevated', lightSem.surface.elevated, 'elevated-bg'],
    ['surface.subtle', lightSem.surface.subtle, 'subtle-bg'],
    ['surface.inverse', lightSem.surface.inverse, 'inverse-bg'],
    ['text.primary', lightSem.text.primary, 'ink-primary'],
    ['text.secondary', lightSem.text.secondary, 'ink-secondary'],
    ['text.muted', lightSem.text.muted, 'ink-muted'],
    ['text.inverse', lightSem.text.inverse, 'ink-inverse'],
    ['text.link', lightSem.text.link, 'ink-link'],
    ['border.default', lightSem.border.default, 'line-default'],
    ['border.subtle', lightSem.border.subtle, 'line-subtle'],
    ['accent.primary', lightSem.accent.primary, 'brand-primary'],
    ['accent.onPrimary', lightSem.accent.onPrimary, 'brand-on-primary'],
    ['accent.secondary', lightSem.accent.secondary, 'brand-secondary'],
  ];

  const semanticColor = {};
  for (const [dotPath, hex, fallbackName] of colorRoles) {
    if (!hex) continue;
    const primPath = ensurePrimitiveColor(hex, fallbackName, 'computed');
    const [group, name] = dotPath.split('.');
    if (!semanticColor[group]) semanticColor[group] = {};
    semanticColor[group][name] = {
      $type: 'color',
      $value: `{${primPath}}`,
      $description: `Measured ${group} ${name} color (${hex})`,
    };
  }

  for (const [sName, info] of Object.entries(lightSem.status || {})) {
    const primPath = ensurePrimitiveColor(info.hex, `status-${sName}`, info.source);
    if (!semanticColor.status) semanticColor.status = {};
    semanticColor.status[sName] = {
      $type: 'color',
      $value: `{${primPath}}`,
      $description: `Detected ${sName} status color (${info.hex})`,
    };
  }

  // Also include top measured palette colors in primitive.color
  for (const c of lightSem.clustered.slice(0, 12)) {
    ensurePrimitiveColor(c.hex, null, `computed:${c.role}`);
  }

  // Font primitives + semantic typography
  for (const [k, stack] of Object.entries(typo.stacks)) {
    primitive.fontFamily[k] = {
      $value: stack.split(',').map((s) => s.trim()),
    };
  }

  const sizeKeyByVal = new Map();
  const weightKeyByVal = new Map();
  const lhKeyByVal = new Map();

  for (const [role, entry] of Object.entries(typo.scale)) {
    const fsVal = entry.fontSize || '16px';
    const fsKey = `size-${slugify(fsVal)}`;
    if (!primitive.fontSize[fsKey]) primitive.fontSize[fsKey] = { $value: fsVal };
    sizeKeyByVal.set(fsVal, `primitive.fontSize.${fsKey}`);

    const fwNum = parseInt(entry.fontWeight, 10) || 400;
    const fwKey = `w${fwNum}`;
    if (!primitive.fontWeight[fwKey]) primitive.fontWeight[fwKey] = { $value: fwNum };
    weightKeyByVal.set(fwNum, `primitive.fontWeight.${fwKey}`);

    const lhRatio = formatLineHeightRatio(entry.lineHeight, fsVal);
    const lhKey = `lh-${String(lhRatio).replace('.', '_')}`;
    if (!primitive.lineHeight[lhKey]) primitive.lineHeight[lhKey] = { $value: lhRatio };
    lhKeyByVal.set(lhRatio, `primitive.lineHeight.${lhKey}`);
  }

  const semanticTypo = {};
  for (const [role, entry] of Object.entries(typo.scale)) {
    const fsVal = entry.fontSize || '16px';
    const fwNum = parseInt(entry.fontWeight, 10) || 400;
    const lhRatio = formatLineHeightRatio(entry.lineHeight, fsVal);
    const famKey =
      role === 'code' && primitive.fontFamily.mono
        ? 'primitive.fontFamily.mono'
        : (role === 'display' || role === 'h1') && primitive.fontFamily.display
          ? 'primitive.fontFamily.display'
          : 'primitive.fontFamily.sans';
    semanticTypo[role] = {
      $type: 'typography',
      $value: {
        fontFamily: `{${famKey}}`,
        fontSize: `{${sizeKeyByVal.get(fsVal)}}`,
        fontWeight: `{${weightKeyByVal.get(fwNum)}}`,
        lineHeight: `{${lhKeyByVal.get(lhRatio)}}`,
        letterSpacing: entry.letterSpacing === 'normal' ? '0px' : entry.letterSpacing || '0px',
      },
    };
  }

  // Spacing primitives + semantic
  const semanticSpace = {};
  spacing.steps.forEach((step, idx) => {
    const k = `s${idx + 1}`;
    primitive.space[k] = { $value: step };
    semanticSpace[slugify(step)] = {
      $type: 'dimension',
      $value: `{primitive.space.${k}}`,
    };
  });
  if (Object.keys(primitive.space).length === 0) {
    primitive.space.s1 = { $value: '8px' };
    semanticSpace['8px'] = { $type: 'dimension', $value: '{primitive.space.s1}' };
  }

  // Radii
  const semanticRadius = {};
  primitive.radius.none = { $value: '0px' };
  semanticRadius.none = { $type: 'dimension', $value: '{primitive.radius.none}' };
  for (const [tier, val] of Object.entries(radii)) {
    primitive.radius[tier] = { $value: val };
    semanticRadius[tier] = { $type: 'dimension', $value: `{primitive.radius.${tier}}` };
  }

  // Border widths
  const bwKeys = sortedNumericValues(lightState?.computed?.borderWidths).slice(0, 4);
  if (bwKeys.length === 0) {
    primitive.borderWidth.thin = { $value: '1px' };
  } else {
    bwKeys.forEach((b, i) => {
      primitive.borderWidth[`w${i + 1}`] = { $value: b.raw };
    });
  }

  // Shadows
  const semanticElevation = {};
  for (const [tier, rawShadow] of Object.entries(shadows)) {
    primitive.shadow[tier] = { $value: parseDtcgShadow(rawShadow) };
    semanticElevation[tier] = {
      $type: 'shadow',
      $value: `{primitive.shadow.${tier}}`,
    };
  }
  if (Object.keys(primitive.shadow).length === 0) {
    delete primitive.shadow;
  }

  // Motion (transitions + animations)
  const rawDurations = [
    ...Object.keys(lightState?.computed?.motion?.durations || {}),
    ...Object.keys(lightState?.computed?.motion?.animations?.durations || {}),
  ];
  const durationToMs = (d) => {
    const n = parseFloat(d);
    if (Number.isNaN(n)) return 999999;
    return d.trim().endsWith('ms') ? n : n * 1000;
  };
  const durations = [...new Set(rawDurations)]
    .sort((a, b) => durationToMs(a) - durationToMs(b))
    .slice(0, 6);
  durations.forEach((d, i) => {
    primitive.duration[`d${i + 1}`] = { $value: d };
  });
  if (durations.length === 0) delete primitive.duration;

  const rawEasings = [
    ...Object.keys(lightState?.computed?.motion?.easings || {}),
    ...Object.keys(lightState?.computed?.motion?.animations?.easings || {}),
  ];
  const easings = [...new Set(rawEasings)].slice(0, 6);
  easings.forEach((e, i) => {
    primitive.easing[`e${i + 1}`] = { $value: e };
  });
  if (easings.length === 0) delete primitive.easing;

  const semanticMotion = {};
  if (durations.length > 0) {
    semanticMotion.duration = {};
    const fast = durations[0];
    const normal = durations[Math.min(1, durations.length - 1)];
    const slow = durations[durations.length - 1];
    semanticMotion.duration.fast = { $type: 'duration', $value: `{primitive.duration.d1}` };
    if (normal !== fast || durations.length >= 2) {
      semanticMotion.duration.normal = {
        $type: 'duration',
        $value: `{primitive.duration.d${Math.min(2, durations.length)}}`,
      };
    }
    if (durations.length >= 3 && slow !== normal) {
      semanticMotion.duration.slow = {
        $type: 'duration',
        $value: `{primitive.duration.d${durations.length}}`,
      };
    }
  }
  if (easings.length > 0) {
    semanticMotion.easing = {
      default: { $type: 'string', $value: `{primitive.easing.e1}` },
      ...(easings.length >= 2 ? { emphasis: { $type: 'string', $value: `{primitive.easing.e2}` } } : {}),
    };
  }

  // Breakpoints
  const bps = (lightState?.stylesheets?.breakpoints || [])
    .map((bp) => {
      const m = bp.match(/:\s*([\d.]+(?:px|rem|em))/i);
      return m ? m[1] : null;
    })
    .filter(Boolean);
  [...new Set(bps)].slice(0, 6).forEach((bp, i) => {
    primitive.breakpoint[`bp${i + 1}`] = { $value: bp };
  });
  if (Object.keys(primitive.breakpoint).length === 0) delete primitive.breakpoint;

  // Component tokens
  const componentTokens = {};
  const comps = lightState?.ontologyRaw?.components || [];
  const primaryButton = comps.find(
    (c) => c.archetype === 'button' && c.signature?.background !== 'transparent'
  ) || comps.find((c) => c.archetype === 'button');
  if (primaryButton) {
    const bgHex = normalizeHex(primaryButton.signature?.background);
    const fgHex = normalizeHex(primaryButton.signature?.color);
    const rad = primaryButton.signature?.radius;
    componentTokens.button = {
      primary: {
        ...(bgHex && semanticColor.accent?.primary && bgHex === lightSem.accent.primary
          ? { bg: { $type: 'color', $value: '{semantic.color.accent.primary}' } }
          : bgHex
            ? { bg: { $type: 'color', $value: `{${ensurePrimitiveColor(bgHex, 'btn-bg', 'button')}}` } }
            : {}),
        ...(fgHex
          ? { text: { $type: 'color', $value: `{${ensurePrimitiveColor(fgHex, 'btn-fg', 'button')}}` } }
          : {}),
        ...(rad && Object.values(radii).includes(rad)
          ? {
              radius: {
                $type: 'dimension',
                $value: `{semantic.radius.${Object.keys(radii).find((k) => radii[k] === rad)}}`,
              },
            }
          : rad
            ? { radius: { $type: 'dimension', $value: rad } }
            : {}),
      },
    };
  }

  const cardComp = comps.find((c) => c.archetype === 'card');
  if (cardComp) {
    const cBg = normalizeHex(cardComp.signature?.background);
    componentTokens.card = {
      ...(cBg
        ? {
            bg: {
              $type: 'color',
              $value:
                cBg === lightSem.surface.elevated && semanticColor.surface?.elevated
                  ? '{semantic.color.surface.elevated}'
                  : `{${ensurePrimitiveColor(cBg, 'card-bg', 'card')}}`,
            },
          }
        : {}),
      ...(cardComp.signature?.radius
        ? { radius: { $type: 'dimension', $value: cardComp.signature.radius } }
        : {}),
    };
  }

  // Dark mode diffs
  let darkOverrides = null;
  if (darkSem) {
    const darkDiffs = {};
    const pairs = [
      ['surface', 'canvas', darkSem.surface.canvas, lightSem.surface.canvas],
      ['surface', 'elevated', darkSem.surface.elevated, lightSem.surface.elevated],
      ['surface', 'subtle', darkSem.surface.subtle, lightSem.surface.subtle],
      ['surface', 'inverse', darkSem.surface.inverse, lightSem.surface.inverse],
      ['text', 'primary', darkSem.text.primary, lightSem.text.primary],
      ['text', 'secondary', darkSem.text.secondary, lightSem.text.secondary],
      ['text', 'muted', darkSem.text.muted, lightSem.text.muted],
      ['text', 'link', darkSem.text.link, lightSem.text.link],
      ['border', 'default', darkSem.border.default, lightSem.border.default],
      ['accent', 'primary', darkSem.accent.primary, lightSem.accent.primary],
    ];
    for (const [grp, key, darkVal, lightVal] of pairs) {
      if (darkVal && darkVal !== lightVal) {
        const primDark = ensurePrimitiveColor(darkVal, `dark-${grp}-${key}`, 'dark-mode');
        if (!darkDiffs[grp]) darkDiffs[grp] = {};
        darkDiffs[grp][key] = {
          $type: 'color',
          $value: `{${primDark}}`,
          $description: `Dark mode override for ${grp}.${key} (${darkVal})`,
        };
      }
    }
    if (Object.keys(darkDiffs).length > 0) {
      darkOverrides = { color: darkDiffs };
    }
  }

  const dtcg = {
    $extensions: {
      referent: {
        url: capture.url,
        capturedAt: capture.capturedAt,
        primaryState: lightStateName,
        darkState: darkStateName || null,
      },
    },
    primitive,
    semantic: {
      color: semanticColor,
      typography: semanticTypo,
      space: semanticSpace,
      radius: semanticRadius,
      ...(Object.keys(semanticElevation).length > 0 ? { elevation: semanticElevation } : {}),
      ...(Object.keys(semanticMotion).length > 0 ? { motion: semanticMotion } : {}),
    },
    ...(Object.keys(componentTokens).length > 0 ? { component: componentTokens } : {}),
    ...(darkOverrides ? { modes: { dark: darkOverrides } } : {}),
  };

  return {
    dtcg,
    lightSem,
    darkSem,
    typo,
    spacing,
    radii,
    shadows,
    keyframeRules: lightState?.stylesheets?.keyframeRules || [],
    stateRules: lightState?.stylesheets?.stateRules || [],
    zIndices: lightState?.computed?.zIndices || [],
    backdropFilters: lightState?.computed?.backdropFilters || {},
  };
}

function resolveDtcgValue(dtcg, val) {
  let cur = val;
  for (let depth = 0; depth < 8; depth++) {
    if (typeof cur !== 'string') return cur;
    const m = cur.match(/^\{([^}]+)\}$/);
    if (!m) return cur;
    const parts = m[1].split('.');
    let node = dtcg;
    for (const p of parts) node = node?.[p];
    if (!node || typeof node !== 'object' || node.$value === undefined) return cur;
    cur = node.$value;
  }
  return cur;
}

function buildTokensCss(dtcg, capture, lightStateName, compiled) {
  const lines = [
    `/* Generated from ${capture.url} (${capture.capturedAt}) */`,
    `:root {`,
  ];

  // Semantic colors
  for (const [grp, entries] of Object.entries(dtcg.semantic.color || {})) {
    for (const [k, tok] of Object.entries(entries)) {
      lines.push(`  --color-${slugify(grp)}-${slugify(k)}: ${resolveDtcgValue(dtcg, tok.$value)};`);
    }
  }
  // Font families
  for (const [k, tok] of Object.entries(dtcg.primitive.fontFamily || {})) {
    if (k.startsWith('$')) continue;
    const val = Array.isArray(tok.$value) ? tok.$value.join(', ') : tok.$value;
    lines.push(`  --font-${slugify(k)}: ${val};`);
  }
  // Spacing
  for (const [k, tok] of Object.entries(dtcg.semantic.space || {})) {
    lines.push(`  --space-${slugify(k)}: ${resolveDtcgValue(dtcg, tok.$value)};`);
  }
  // Radii
  for (const [k, tok] of Object.entries(dtcg.semantic.radius || {})) {
    lines.push(`  --radius-${slugify(k)}: ${resolveDtcgValue(dtcg, tok.$value)};`);
  }
  // Border widths
  for (const [k, tok] of Object.entries(dtcg.primitive.borderWidth || {})) {
    if (k.startsWith('$')) continue;
    lines.push(`  --border-width-${slugify(k)}: ${tok.$value};`);
  }
  // Elevation
  for (const [k, tok] of Object.entries(dtcg.semantic.elevation || {})) {
    const s = resolveDtcgValue(dtcg, tok.$value);
    if (s && typeof s === 'object') {
      lines.push(
        `  --shadow-${slugify(k)}: ${s.offsetX} ${s.offsetY} ${s.blur} ${s.spread} ${s.color};`
      );
    }
  }
  // Backdrop blur
  const blurEntries = Object.keys(compiled?.backdropFilters || {}).slice(0, 3);
  const blurVarNames = [];
  blurEntries.forEach((bf, i) => {
    const blurVar = `--blur-${i === 0 ? 'sm' : i === 1 ? 'md' : 'lg'}`;
    blurVarNames.push(blurVar);
    lines.push(`  ${blurVar}: ${bf};`);
  });
  // Z-index layers
  const zVals = [...new Set((compiled?.zIndices || []).map((z) => z.zIndex).filter((n) => n > 0))].sort((a, b) => a - b).slice(0, 6);
  zVals.forEach((z, i) => {
    lines.push(`  --z-layer-${i + 1}: ${z};`);
  });
  // Motion durations & easings
  const durationVarNames = [];
  for (const [k, tok] of Object.entries(dtcg.semantic.motion?.duration || {})) {
    const varName = `--duration-${slugify(k)}`;
    durationVarNames.push(varName);
    lines.push(`  ${varName}: ${resolveDtcgValue(dtcg, tok.$value)};`);
  }
  for (const [k, tok] of Object.entries(dtcg.semantic.motion?.easing || {})) {
    lines.push(`  --ease-${slugify(k)}: ${resolveDtcgValue(dtcg, tok.$value)};`);
  }

  // Referent's original declared CSS custom properties (namespaced comment + preserved vars)
  const rawProps = capture.states[lightStateName]?.stylesheets?.customProperties || [];
  const rootRaw = rawProps.filter((p) => !p.media && /^(:root|html|body)$/i.test((p.selector || '').trim()));
  if (rootRaw.length > 0) {
    lines.push('');
    lines.push('  /* Measured referent custom properties */');
    const seen = new Set();
    for (const cp of rootRaw.slice(0, 40)) {
      if (seen.has(cp.name) || !cp.value) continue;
      seen.add(cp.name);
      lines.push(`  ${cp.name}: ${cp.value};`);
    }
  }

  lines.push('}');

  if (dtcg.modes?.dark?.color) {
    const darkLines = [];
    for (const [grp, entries] of Object.entries(dtcg.modes.dark.color)) {
      for (const [k, tok] of Object.entries(entries)) {
        darkLines.push(`    --color-${slugify(grp)}-${slugify(k)}: ${resolveDtcgValue(dtcg, tok.$value)};`);
      }
    }
    if (darkLines.length > 0) {
      lines.push('');
      lines.push('@media (prefers-color-scheme: dark) {');
      lines.push('  :root {');
      lines.push(...darkLines);
      lines.push('  }');
      lines.push('}');
      lines.push('');
      lines.push('[data-theme="dark"], .dark {');
      lines.push(...darkLines.map((l) => l.replace(/^ {2}/, '')));
      lines.push('}');
    }
  }

  const keyframeRules = compiled?.keyframeRules || [];
  for (const kf of keyframeRules.slice(0, 10)) {
    if (!kf?.name || !Array.isArray(kf.stops) || kf.stops.length === 0) continue;
    lines.push('');
    lines.push(`@keyframes ${kf.name} {`);
    for (const st of kf.stops) {
      lines.push(`  ${st.keyText} { ${st.cssText} }`);
    }
    lines.push('}');
  }

  const a11yEmittedFallbacks = [];
  if (durationVarNames.length > 0 || keyframeRules.length > 0) {
    a11yEmittedFallbacks.push('prefers-reduced-motion');
    lines.push('');
    lines.push('@media (prefers-reduced-motion: reduce) {');
    lines.push('  :root {');
    for (const dv of durationVarNames) {
      lines.push(`    ${dv}: 0.01ms;`);
    }
    lines.push('    --duration-fade: 120ms; /* HIG: prefer subtle opacity cross-fade over spatial motion */');
    lines.push('  }');
    lines.push('}');
  }

  // HIG Reduced Transparency fallback when glass/translucent materials or alpha surfaces exist
  const alphaSurfaceDecls = [];
  for (const key of ['canvas', 'elevated', 'subtle', 'inverse']) {
    const tok = dtcg.semantic.color?.surface?.[key];
    if (!tok) continue;
    const resolved = resolveDtcgValue(dtcg, tok.$value);
    if (typeof resolved === 'string' && /^#[0-9a-f]{8}$/i.test(resolved)) {
      alphaSurfaceDecls.push(`    --color-surface-${slugify(key)}: ${resolved.slice(0, 7)};`);
    }
  }
  if (blurVarNames.length > 0 || alphaSurfaceDecls.length > 0) {
    a11yEmittedFallbacks.push('prefers-reduced-transparency');
    lines.push('');
    lines.push('@media (prefers-reduced-transparency: reduce) {');
    lines.push('  :root {');
    for (const bv of blurVarNames) {
      lines.push(`    ${bv}: none;`);
    }
    lines.push(...alphaSurfaceDecls);
    lines.push('  }');
    lines.push('}');
  }

  // HIG Increased Contrast fallback anchored strictly to measured semantic CSS variable aliases
  const highContrastDecls = [];
  if (dtcg.semantic.color?.text?.primary) {
    if (dtcg.semantic.color?.border?.default) {
      highContrastDecls.push('    --color-border-default: var(--color-text-primary);');
    }
    if (dtcg.semantic.color?.border?.subtle) {
      highContrastDecls.push('    --color-border-subtle: var(--color-text-primary);');
    }
    if (dtcg.semantic.color?.text?.secondary) {
      highContrastDecls.push('    --color-text-secondary: var(--color-text-primary);');
    }
  }
  for (const bv of blurVarNames) {
    highContrastDecls.push(`    ${bv}: none;`);
  }
  if (highContrastDecls.length > 0) {
    a11yEmittedFallbacks.push('prefers-contrast');
    lines.push('');
    lines.push('@media (prefers-contrast: more) {');
    lines.push('  :root {');
    lines.push(...highContrastDecls);
    lines.push('  }');
    lines.push('}');
  }

  if (compiled) {
    compiled.emittedA11yFallbacks = a11yEmittedFallbacks;
  }

  lines.push('');
  return lines.join('\n');
}

function buildTailwindThemeCss(dtcg, compiled) {
  const lines = [
    '/* Tailwind CSS v4 @theme configuration */',
    '@theme {',
  ];
  for (const [grp, entries] of Object.entries(dtcg.semantic.color || {})) {
    for (const [k, tok] of Object.entries(entries)) {
      lines.push(`  --color-${slugify(grp)}-${slugify(k)}: ${resolveDtcgValue(dtcg, tok.$value)};`);
    }
  }
  for (const [k, tok] of Object.entries(dtcg.primitive.fontFamily || {})) {
    if (k.startsWith('$')) continue;
    const val = Array.isArray(tok.$value) ? tok.$value.join(', ') : tok.$value;
    lines.push(`  --font-${slugify(k)}: ${val};`);
  }
  for (const [k, tok] of Object.entries(dtcg.semantic.radius || {})) {
    lines.push(`  --radius-${slugify(k)}: ${resolveDtcgValue(dtcg, tok.$value)};`);
  }
  for (const [k, tok] of Object.entries(dtcg.semantic.elevation || {})) {
    const s = resolveDtcgValue(dtcg, tok.$value);
    if (s && typeof s === 'object') {
      lines.push(
        `  --shadow-${slugify(k)}: ${s.offsetX} ${s.offsetY} ${s.blur} ${s.spread} ${s.color};`
      );
    }
  }
  for (const [k, tok] of Object.entries(dtcg.semantic.motion?.duration || {})) {
    lines.push(`  --duration-${slugify(k)}: ${resolveDtcgValue(dtcg, tok.$value)};`);
  }
  for (const [k, tok] of Object.entries(dtcg.semantic.motion?.easing || {})) {
    lines.push(`  --ease-${slugify(k)}: ${resolveDtcgValue(dtcg, tok.$value)};`);
  }
  for (const kf of (compiled?.keyframeRules || []).slice(0, 6)) {
    if (kf?.name) {
      const dur = dtcg.semantic.motion?.duration?.normal
        ? resolveDtcgValue(dtcg, dtcg.semantic.motion.duration.normal.$value)
        : '200ms';
      lines.push(`  --animate-${slugify(kf.name)}: ${kf.name} ${dur} ease;`);
    }
  }
  lines.push('}');
  lines.push('');
  return lines.join('\n');
}

function buildTailwindConfigMjs(dtcg) {
  const colors = {};
  for (const [grp, entries] of Object.entries(dtcg.semantic.color || {})) {
    colors[slugify(grp)] = {};
    for (const [k, tok] of Object.entries(entries)) {
      colors[slugify(grp)][slugify(k)] = resolveDtcgValue(dtcg, tok.$value);
    }
  }
  const fontFamily = {};
  for (const [k, tok] of Object.entries(dtcg.primitive.fontFamily || {})) {
    if (k.startsWith('$')) continue;
    fontFamily[slugify(k)] = Array.isArray(tok.$value) ? tok.$value : [tok.$value];
  }
  const borderRadius = {};
  for (const [k, tok] of Object.entries(dtcg.semantic.radius || {})) {
    borderRadius[slugify(k)] = resolveDtcgValue(dtcg, tok.$value);
  }
  const boxShadow = {};
  for (const [k, tok] of Object.entries(dtcg.semantic.elevation || {})) {
    const s = resolveDtcgValue(dtcg, tok.$value);
    if (s && typeof s === 'object') {
      boxShadow[slugify(k)] = `${s.offsetX} ${s.offsetY} ${s.blur} ${s.spread} ${s.color}`;
    }
  }
  const spacing = {};
  for (const [k, tok] of Object.entries(dtcg.semantic.space || {})) {
    spacing[slugify(k)] = resolveDtcgValue(dtcg, tok.$value);
  }
  const transitionDuration = {};
  for (const [k, tok] of Object.entries(dtcg.semantic.motion?.duration || {})) {
    transitionDuration[slugify(k)] = resolveDtcgValue(dtcg, tok.$value);
  }
  const transitionTimingFunction = {};
  for (const [k, tok] of Object.entries(dtcg.semantic.motion?.easing || {})) {
    transitionTimingFunction[slugify(k)] = resolveDtcgValue(dtcg, tok.$value);
  }

  const cfg = {
    theme: {
      extend: {
        colors,
        fontFamily,
        borderRadius,
        ...(Object.keys(boxShadow).length > 0 ? { boxShadow } : {}),
        spacing,
        ...(Object.keys(transitionDuration).length > 0 ? { transitionDuration } : {}),
        ...(Object.keys(transitionTimingFunction).length > 0 ? { transitionTimingFunction } : {}),
      },
    },
  };
  return `/** Tailwind CSS v3 theme configuration extracted from referent */\nexport default ${JSON.stringify(cfg, null, 2)};\n`;
}

function buildOntology(capture, lightStateName, darkStateName, mobileStateName, compiled) {
  const light = capture.states[lightStateName];
  const dark = darkStateName ? capture.states[darkStateName] : null;
  const mobile = mobileStateName ? capture.states[mobileStateName] : null;

  // Regions with desktop vs mobile pairing
  const desktopRegions = light?.ontologyRaw?.regions || [];
  const mobileRegions = mobile?.ontologyRaw?.regions || [];
  const regions = desktopRegions.map((r, idx) => {
    const mob =
      mobileRegions.find((m) => m.selector === r.selector) ||
      mobileRegions.find((m) => m.role === r.role && m.tag === r.tag);
    let responsiveBehavior = 'unknown';
    if (mobile) {
      if (!mob) responsiveBehavior = 'hidden-or-collapsed-on-mobile';
      else if (mob.box.width === mobile.viewport.width && r.box.width < light.viewport.width) {
        responsiveBehavior = 'expands-full-width-on-mobile';
      } else if (mob.box.height > r.box.height * 1.25) {
        responsiveBehavior = 'stacks-vertically-on-mobile';
      } else {
        responsiveBehavior = 'persists';
      }
    }
    return {
      id: `region-${r.role}-${idx + 1}`,
      role: r.role,
      tag: r.tag,
      ariaLabel: r.ariaLabel,
      positioning: r.positioning,
      desktopBox: r.box,
      ...(mob ? { mobileBox: mob.box } : {}),
      responsiveBehavior,
    };
  });

  // Surfaces
  const surfaces = [
    {
      id: 'canvas',
      role: 'page-background',
      lightBg: compiled.lightSem.surface.canvas,
      ...(compiled.darkSem ? { darkBg: compiled.darkSem.surface.canvas } : {}),
      elevation: 'none',
    },
  ];
  if (compiled.lightSem.surface.elevated) {
    surfaces.push({
      id: 'elevated',
      role: 'card-and-panel-surface',
      lightBg: compiled.lightSem.surface.elevated,
      ...(compiled.darkSem?.surface?.elevated ? { darkBg: compiled.darkSem.surface.elevated } : {}),
      elevation: compiled.shadows.sm ? 'sm' : 'bordered',
    });
  }
  if (compiled.lightSem.surface.subtle) {
    surfaces.push({
      id: 'subtle',
      role: 'muted-container-and-input-surface',
      lightBg: compiled.lightSem.surface.subtle,
      ...(compiled.darkSem?.surface?.subtle ? { darkBg: compiled.darkSem.surface.subtle } : {}),
      elevation: 'none',
    });
  }

  // Components merged with interactionProbes & CSSOM stateRules
  const probes = light?.interactionProbes || [];
  const stateRules = light?.stylesheets?.stateRules || [];
  const byArchetype = new Map();
  for (const comp of light?.ontologyRaw?.components || []) {
    if (!byArchetype.has(comp.archetype)) byArchetype.set(comp.archetype, []);
    byArchetype.get(comp.archetype).push(comp);
  }

  const components = [];
  for (const [archetype, variants] of byArchetype.entries()) {
    const primary = [...variants].sort((a, b) => b.instances - a.instances)[0];
    const totalInstances = variants.reduce((s, v) => s + v.instances, 0);
    const allSlots = [...new Set(variants.flatMap((v) => v.slots || []))];
    const allAriaStates = [...new Set(variants.flatMap((v) => v.ariaStates || []))].slice(0, 12);
    const matchingProbe = probes.find(
      (p) =>
        p.selector === primary.sampleSelector ||
        p.archetype === archetype ||
        (archetype === 'button' && p.tag === 'button') ||
        (archetype === 'link' && p.tag === 'a') ||
        (archetype === 'input' && (p.tag === 'input' || p.tag === 'textarea' || p.tag === 'select'))
    );

    const states = {
      default: primary.signature,
    };
    if (matchingProbe) {
      if (Object.keys(matchingProbe.hoverDelta || {}).length > 0) {
        states.hover = matchingProbe.hoverDelta;
      }
      if (Object.keys(matchingProbe.activeDelta || {}).length > 0) {
        states.active = matchingProbe.activeDelta;
      }
      if (Object.keys(matchingProbe.focusDelta || {}).length > 0) {
        states.focusVisible = matchingProbe.focusDelta;
      }
      if (Object.keys(matchingProbe.pseudoHoverDelta || {}).length > 0) {
        states.pseudoHover = matchingProbe.pseudoHoverDelta;
      }
    }

    const archTagRx =
      archetype === 'button'
        ? /(button|btn|role=["']?button)/i
        : archetype === 'link'
          ? /(^a\b|link|nav\s+a)/i
          : archetype === 'input'
            ? /(input|textarea|select|field)/i
            : archetype === 'card'
              ? /(card|tile|panel)/i
              : new RegExp(`\\b${archetype}\\b`, 'i');
    const matchingCssRules = stateRules
      .filter((sr) => archTagRx.test(sr.selector))
      .slice(0, 4);
    if (matchingCssRules.length > 0) {
      states.cssRules = matchingCssRules;
    }

    components.push({
      id: `${archetype}-component`,
      archetype,
      instances: totalInstances,
      variantCount: variants.length,
      anatomy: {
        slots: allSlots.map((s) => ({
          name: s,
          required: s === 'label' || s === 'container' || s === 'value',
        })),
      },
      variants: variants.slice(0, 4).map((v, i) => ({
        name: i === 0 ? 'primary' : `variant-${i + 1}`,
        instances: v.instances,
        signature: v.signature,
      })),
      states,
      ...(allAriaStates.length > 0 ? { ariaStates: allAriaStates } : {}),
      composition: {
        allowedParents: [...new Set(variants.flatMap((v) => v.parentTags || []))].slice(0, 6),
        allowedChildren: [...new Set(variants.flatMap((v) => v.childTags || []))].slice(0, 6),
      },
    });
  }

  // Invariants (WCAG 2.1 + APCA + HIG advisory checks)
  const contrastChecks = [];
  const cPairs = [
    ['text.primary on surface.canvas', compiled.lightSem.text.primary, compiled.lightSem.surface.canvas, 'light'],
    ['text.secondary on surface.canvas', compiled.lightSem.text.secondary, compiled.lightSem.surface.canvas, 'light'],
    ['text.primary on surface.elevated', compiled.lightSem.text.primary, compiled.lightSem.surface.elevated, 'light'],
    ['accent.onPrimary on accent.primary', compiled.lightSem.accent.onPrimary, compiled.lightSem.accent.primary, 'light'],
    ...(compiled.darkSem
      ? [
          ['dark: text.primary on surface.canvas', compiled.darkSem.text.primary, compiled.darkSem.surface.canvas, 'dark'],
          ['dark: text.primary on surface.elevated', compiled.darkSem.text.primary, compiled.darkSem.surface.elevated, 'dark'],
        ]
      : []),
  ];
  for (const [label, fg, bg, mode] of cPairs) {
    if (!fg || !bg) continue;
    const ratio = contrastRatio(fg, bg);
    const apcaLc = apcaContrast(fg, bg);
    if (ratio !== null) {
      contrastChecks.push({
        pair: label,
        mode,
        foreground: fg,
        background: bg,
        ratio,
        aaNormal: ratio >= 4.5,
        aaLarge: ratio >= 3.0,
        apcaLc,
        apcaBodyPass: apcaLc !== null ? Math.abs(apcaLc) >= 60 : null,
        apcaLargePass: apcaLc !== null ? Math.abs(apcaLc) >= 45 : null,
      });
    }
  }

  // Dark mode elevated surface stepping (HIG: elevated surfaces step lighter in dark mode)
  let darkModeElevation = { evaluated: false, advisory: null };
  if (compiled.darkSem?.surface?.canvas && compiled.darkSem?.surface?.elevated) {
    const canvasLightness = hexToOklchParts(compiled.darkSem.surface.canvas).l;
    const elevatedLightness = hexToOklchParts(compiled.darkSem.surface.elevated).l;
    const deltaLightness = Math.round((elevatedLightness - canvasLightness) * 10) / 10;
    const stepsLighter = elevatedLightness > canvasLightness;
    darkModeElevation = {
      evaluated: true,
      canvasBg: compiled.darkSem.surface.canvas,
      elevatedBg: compiled.darkSem.surface.elevated,
      canvasLightness,
      elevatedLightness,
      deltaLightness,
      stepsLighter,
      advisory: stepsLighter
        ? null
        : 'Dark mode surface.elevated is not lighter than surface.canvas; Apple HIG recommends lighter elevated surfaces in dark mode rather than shadow-only separation.',
    };
  }

  // Differentiate Without Color (HIG: body links & hover transitions)
  const rawLinks = light?.ontologyRaw?.colorOnlyLinks || {
    totalChecked: 0,
    colorOnlyCount: 0,
    samples: [],
  };
  const hoverProbes = probes.filter((p) => Object.keys(p.hoverDelta || {}).length > 0);
  const colorOnlyHoverProbes = hoverProbes.filter((p) => {
    const keys = Object.keys(p.hoverDelta || {});
    return keys.length > 0 && keys.every((k) => k === 'color' || k === 'backgroundColor');
  }).length;
  const dwcAdvisories = [];
  if (rawLinks.colorOnlyCount > 0) {
    dwcAdvisories.push(
      `${rawLinks.colorOnlyCount}/${rawLinks.totalChecked} inline body links rely solely on color (no underline, border, weight jump, or icon).`
    );
  }
  if (hoverProbes.length > 0 && colorOnlyHoverProbes === hoverProbes.length) {
    dwcAdvisories.push(
      'All measured :hover transitions alter color/backgroundColor only; pair with underline, outline, border, or subtle elevation shift for accessibility.'
    );
  }
  const differentiateWithoutColor = {
    bodyLinksChecked: rawLinks.totalChecked,
    colorOnlyBodyLinks: rawLinks.colorOnlyCount,
    samples: rawLinks.samples || [],
    colorOnlyHoverProbes,
    totalHoverProbes: hoverProbes.length,
    advisory: dwcAdvisories.length > 0 ? dwcAdvisories.join(' ') : null,
  };

  // Dynamic Type / Text Scalability & Optical Typography (HIG)
  const fsUnits = light?.stylesheets?.fontSizeUnits || {
    px: 0,
    rem: 0,
    em: 0,
    clamp: 0,
    percent: 0,
    var: 0,
    other: 0,
  };
  const scalableCount = (fsUnits.rem || 0) + (fsUnits.em || 0) + (fsUnits.clamp || 0) + (fsUnits.percent || 0);
  const fixedPxCount = fsUnits.px || 0;
  const totalUnitRules = scalableCount + fixedPxCount;
  const scalableUnitRatio = totalUnitRules > 0 ? Math.round((scalableCount / totalUnitRules) * 100) / 100 : null;
  const usesScalableUnits = totalUnitRules > 0 ? scalableUnitRatio >= 0.5 : null;

  const opticalChecks = [];
  const typoAdvisories = [];
  if (usesScalableUnits === false) {
    typoAdvisories.push(
      `Stylesheets declare mostly fixed px font sizes (${fixedPxCount} px vs ${scalableCount} rem/em/clamp rules); use relative units for Dynamic Type / 200% zoom scaling.`
    );
  }
  for (const [role, entry] of Object.entries(compiled.typo.scale || {})) {
    const sizePx = parseFloat(entry.fontSize) || 16;
    const lhRatio = formatLineHeightRatio(entry.lineHeight, entry.fontSize || '16px');
    let letterSpacingEm = 0;
    const rawLs = String(entry.letterSpacing || '').trim().toLowerCase();
    if (rawLs && rawLs !== 'normal') {
      if (rawLs.endsWith('em')) letterSpacingEm = parseFloat(rawLs) || 0;
      else if (rawLs.endsWith('px') && sizePx > 0) letterSpacingEm = (parseFloat(rawLs) || 0) / sizePx;
    }
    const notes = [];
    if (sizePx >= 24 && lhRatio > 1.4) {
      notes.push(`loose display line-height (${lhRatio} > 1.4; HIG targets ~1.1-1.25)`);
    }
    if (sizePx >= 24 && letterSpacingEm > 0.04) {
      notes.push(`wide positive tracking on large display type (${rawLs})`);
    }
    if (sizePx <= 16 && lhRatio < 1.2) {
      notes.push(`cramped small/body line-height (${lhRatio} < 1.2)`);
    }
    if (sizePx <= 16 && letterSpacingEm < -0.03) {
      notes.push(`negative tracking (${rawLs}) hurts small-text legibility`);
    }
    if (sizePx < 12) {
      notes.push(`fontSize ${entry.fontSize} below 12px legibility floor`);
    }
    if (notes.length > 0) {
      typoAdvisories.push(`${role} (${entry.fontSize}): ${notes.join('; ')}.`);
    }
    opticalChecks.push({
      role,
      fontSizePx: sizePx,
      lineHeightRatio: lhRatio,
      letterSpacing: entry.letterSpacing || 'normal',
      status: notes.length === 0 ? 'ok' : 'advisory',
      notes,
    });
  }
  const typographyAudit = {
    fontSizeUnits: fsUnits,
    scalableUnitRatio,
    usesScalableUnits,
    opticalChecks,
    advisories: typoAdvisories,
  };

  const rawA11yMq = light?.stylesheets?.a11yMediaQueries || {};
  const a11yMediaSupport = {
    prefersReducedMotion: Boolean(rawA11yMq.prefersReducedMotion),
    prefersReducedTransparency: Boolean(rawA11yMq.prefersReducedTransparency),
    prefersContrastMore: Boolean(rawA11yMq.prefersContrastMore),
    forcedColors: Boolean(rawA11yMq.forcedColors),
    usesTranslucentMaterials: Object.keys(compiled.backdropFilters || {}).length > 0,
    emittedFallbacks: compiled.emittedA11yFallbacks || [],
  };

  const headings = light?.ontologyRaw?.headings || [];
  const hIssues = [];
  if (headings.length > 0 && headings[0].level !== 1) {
    hIssues.push(`First heading is <${headings[0].tag}> instead of <h1>.`);
  }
  for (let i = 1; i < headings.length; i++) {
    if (headings[i].level > headings[i - 1].level + 1) {
      hIssues.push(
        `Heading level skipped from <${headings[i - 1].tag}> to <${headings[i].tag}>.`
      );
    }
  }

  const touchStats = (mobile || light)?.ontologyRaw?.touchTargets || {
    totalChecked: 0,
    under44pxCount: 0,
    samples: [],
  };

  const focusVisibleCount = probes.filter(
    (p) => Object.keys(p.focusDelta || {}).length > 0
  ).length;

  const hasShadows = Object.keys(compiled.shadows).length > 0;
  const hasBorders = Object.keys(light?.computed?.borderWidths || {}).length > 0;
  const surfaceModel = hasShadows
    ? 'elevated-cards'
    : hasBorders
      ? 'bordered-flat'
      : 'flat';

  const docRatio = light?.meta?.documentHeight && light?.meta?.viewport?.height
    ? light.meta.documentHeight / light.meta.viewport.height
    : 2;

  return {
    schemaVersion: '1.0.0',
    meta: {
      url: capture.url,
      title: light?.meta?.title || '',
      capturedAt: capture.capturedAt,
      statesCaptured: Object.keys(capture.states),
      crossOriginStylesheetsSkipped: light?.stylesheets?.crossOriginStylesheetsSkipped || 0,
    },
    designGrammar: {
      density: docRatio > 3 ? 'balanced' : 'airy',
      surfaceModel,
      layoutStructure: regions.some((r) => r.tag === 'aside')
        ? 'header-sidebar-main'
        : 'top-nav-stacked-sections',
      maxContentWidth: compiled.spacing.maxWidths[0]?.raw || '100%',
      baseGridUnit: compiled.spacing.baseUnit,
      breakpoints: (light?.stylesheets?.breakpoints || []).slice(0, 8),
    },
    regions,
    surfaces,
    components,
    interactions: {
      focusStrategy: focusVisibleCount > 0 ? 'visible-focus-delta' : 'browser-default-or-unprobed',
      hoverPatterns: [
        ...new Set(probes.flatMap((p) => Object.keys(p.hoverDelta || {}))),
      ],
      activePatterns: [
        ...new Set(probes.flatMap((p) => Object.keys(p.activeDelta || {}))),
      ],
      pseudoHoverPatterns: [
        ...new Set(probes.flatMap((p) => Object.keys(p.pseudoHoverDelta || {}))),
      ],
      motionDurations: [
        ...new Set([
          ...Object.keys(light?.computed?.motion?.durations || {}),
          ...Object.keys(light?.computed?.motion?.animations?.durations || {}),
        ]),
      ].slice(0, 6),
      motionEasings: [
        ...new Set([
          ...Object.keys(light?.computed?.motion?.easings || {}),
          ...Object.keys(light?.computed?.motion?.animations?.easings || {}),
        ]),
      ].slice(0, 6),
      keyframes: (light?.stylesheets?.keyframes || []).slice(0, 12),
      stateRuleCount: stateRules.length,
    },
    invariants: {
      contrastChecks,
      headingHierarchy: {
        valid: hIssues.length === 0,
        sequence: headings.map((h) => h.tag),
        issues: hIssues,
      },
      mobileTouchTargets: touchStats,
      focusVisibility: {
        probedCount: probes.length,
        visibleFocusCount: focusVisibleCount,
      },
      darkModeElevation,
      differentiateWithoutColor,
      typographyAudit,
      a11yMediaSupport,
    },
  };
}

function buildDesignMd(capture, dtcg, ontology, compiled) {
  const { lightSem, darkSem, typo, spacing, radii, shadows } = compiled;

  const colorRows = [
    ['surface.canvas', lightSem.surface.canvas, darkSem?.surface?.canvas || '—'],
    ['surface.elevated', lightSem.surface.elevated || '—', darkSem?.surface?.elevated || '—'],
    ['surface.subtle', lightSem.surface.subtle || '—', darkSem?.surface?.subtle || '—'],
    ['text.primary', lightSem.text.primary, darkSem?.text?.primary || '—'],
    ['text.secondary', lightSem.text.secondary || '—', darkSem?.text?.secondary || '—'],
    ['text.link', lightSem.text.link || '—', darkSem?.text?.link || '—'],
    ['border.default', lightSem.border.default || '—', darkSem?.border?.default || '—'],
    ['accent.primary', lightSem.accent.primary || '—', darkSem?.accent?.primary || '—'],
    ['accent.onPrimary', lightSem.accent.onPrimary || '—', '—'],
  ];

  const contrastRows = (ontology.invariants.contrastChecks || []).map(
    (c) =>
      `| ${c.pair} | \`${c.foreground}\` on \`${c.background}\` | ${c.ratio}:1 | ${c.apcaLc !== null && c.apcaLc !== undefined ? `Lc ${c.apcaLc}` : '—'} | ${c.aaNormal ? 'PASS' : 'FAIL'} |`
  );

  const typeRows = Object.entries(typo.scale).map(
    ([role, e]) =>
      `| \`${role}\` | ${e.fontSize} | ${e.fontWeight} | ${e.lineHeight} | ${e.letterSpacing} | ${e.sampleText ? `"${e.sampleText.slice(0, 32)}"` : '—'} |`
  );

  const regionRows = ontology.regions.map(
    (r) =>
      `| \`<${r.tag}>\` (${r.role}) | ${r.positioning} | ${r.desktopBox.width}×${r.desktopBox.height}px | ${r.mobileBox ? `${r.mobileBox.width}×${r.mobileBox.height}px` : '—'} | ${r.responsiveBehavior} |`
  );

  const componentSections = ontology.components.map((c) => {
    const slots = c.anatomy.slots.map((s) => `\`${s.name}\`${s.required ? ' (required)' : ''}`).join(', ');
    const defSig = c.states.default || {};
    const fmtDelta = (obj) =>
      Object.entries(obj || {})
        .map(([k, v]) => `${k}: \`${v.from}\` -> \`${v.to}\``)
        .join('; ');
    const hoverKeys = fmtDelta(c.states.hover);
    const activeKeys = fmtDelta(c.states.active);
    const focusKeys = fmtDelta(c.states.focusVisible);
    const pseudoKeys = Object.entries(c.states.pseudoHover || {})
      .map(([pe, delta]) => `${pe} (${delta.appeared ? 'appeared' : Object.keys(delta).join(', ')})`)
      .join('; ');
    const cssRuleLines = (c.states.cssRules || [])
      .map((sr) => `\`${sr.selector}\` (${sr.states.join(', ')})`)
      .join('; ');
    return [
      `### ${c.archetype} (\`${c.id}\`, ${c.instances} instances)`,
      `- **Slots**: ${slots || 'none'}`,
      `- **Default Signature**: bg \`${defSig.background || 'transparent'}\`, color \`${defSig.color || 'inherit'}\`, radius \`${defSig.radius || '0px'}\`, padding \`${defSig.padding || '0px'}\``,
      hoverKeys ? `- **Hover Delta (measured)**: ${hoverKeys}` : '- **Hover Delta**: not observed in automated probe',
      ...(activeKeys ? [`- **Active Delta (measured)**: ${activeKeys}`] : []),
      focusKeys ? `- **Focus Delta (measured)**: ${focusKeys}` : '- **Focus Delta**: not observed in automated probe',
      ...(pseudoKeys ? [`- **Pseudo-Element Hover (measured)**: ${pseudoKeys}`] : []),
      ...(c.ariaStates?.length ? [`- **ARIA States**: ${c.ariaStates.map((a) => `\`${a}\``).join(', ')}`] : []),
      ...(cssRuleLines ? [`- **CSSOM State Rules**: ${cssRuleLines}`] : []),
    ].join('\n');
  });

  return `# DESIGN.md — ${ontology.meta.title || ontology.meta.url}

> **Provenance**: Deterministically extracted from \`${ontology.meta.url}\` on ${ontology.meta.capturedAt}.
> Captured states: ${ontology.meta.statesCaptured.map((s) => `\`${s}\``).join(', ')}.

## 1. Visual Identity & Design Grammar

- **Surface Model**: \`${ontology.designGrammar.surfaceModel}\` [measured]
- **Layout Structure**: \`${ontology.designGrammar.layoutStructure}\` [measured]
- **Base Grid Unit**: \`${ontology.designGrammar.baseGridUnit}\` [measured]
- **Max Content Width**: \`${ontology.designGrammar.maxContentWidth}\` [measured]
- **Density**: \`${ontology.designGrammar.density}\` [inferred from document-to-viewport height ratio]

## 2. Color System & Contrast

| Semantic Role | Light Mode | Dark Mode |
| --- | --- | --- |
${colorRows.map(([r, l, d]) => `| \`${r}\` | \`${l}\` | \`${d}\` |`).join('\n')}

### Measured WCAG 2.1 & APCA Contrast Checks

| Pair | Colors | WCAG Ratio | APCA Lc | AA Normal (>= 4.5:1) |
| --- | --- | --- | --- | --- |
${contrastRows.length > 0 ? contrastRows.join('\n') : '| — | No opaque foreground/background pairs evaluated | — | — | — |'}

## 3. Typography Scale

- **Primary Sans Stack**: \`${typo.stacks.sans || 'system-ui, sans-serif'}\`
${typo.stacks.display ? `- **Display Stack**: \`${typo.stacks.display}\`\n` : ''}${typo.stacks.mono ? `- **Monospace Stack**: \`${typo.stacks.mono}\`\n` : ''}
| Role | Font Size | Weight | Line Height | Letter Spacing | Sample |
| --- | --- | --- | --- | --- | --- |
${typeRows.length > 0 ? typeRows.join('\n') : '| — | — | — | — | — | — |'}

## 4. Layout Grammar, Spacing & Responsive Shifts

- **Spacing Scale**: ${spacing.steps.map((s) => `\`${s}\``).join(', ') || '`8px`'}
- **Media Breakpoints**: ${ontology.designGrammar.breakpoints.map((b) => `\`${b}\``).join(', ') || 'None detected in accessible stylesheets'}

| Region | Positioning | Desktop Box | Mobile Box | Responsive Behavior |
| --- | --- | --- | --- | --- |
${regionRows.length > 0 ? regionRows.join('\n') : '| — | — | — | — | — |'}

## 5. Shape, Elevation & Motion

- **Radii**: ${Object.entries(radii).map(([k, v]) => `\`${k}=${v}\``).join(', ') || '`none=0px`'}
- **Shadows**: ${Object.entries(shadows).map(([k, v]) => `\`${k}\`: \`${v}\``).join(' | ') || 'None (flat/bordered)'}
- **Motion Durations**: ${ontology.interactions.motionDurations.map((d) => `\`${d}\``).join(', ') || 'None measured'}
- **Motion Easings**: ${ontology.interactions.motionEasings.map((e) => `\`${e}\``).join(', ') || 'None measured'}
${ontology.interactions.keyframes?.length ? `- **Keyframes**: ${ontology.interactions.keyframes.map((k) => `\`${k}\``).join(', ')}\n` : ''}${Object.keys(compiled?.backdropFilters || {}).length ? `- **Backdrop Filters**: ${Object.keys(compiled.backdropFilters).map((b) => `\`${b}\``).join(', ')}\n` : ''}${compiled?.zIndices?.length ? `- **Z-Index Layers**: ${[...new Set(compiled.zIndices.map((z) => z.zIndex))].slice(0, 6).map((z) => `\`${z}\``).join(', ')}\n` : ''}

## 6. Component Ontology

${componentSections.length > 0 ? componentSections.join('\n\n') : 'No interactive or repeating component archetypes detected.'}

## 7. Reproduction Rules & Verification Checklist

### DO
- Use the CSS variables in \`tokens.css\` or the Tailwind tokens in \`tailwind.theme.css\` instead of hardcoded hex literals.
- Preserve the measured \`${ontology.designGrammar.baseGridUnit}\` spacing cadence and \`${ontology.designGrammar.surfaceModel}\` surface treatment.
- Support both light and dark modes via \`prefers-color-scheme: dark\` / \`.dark\` overrides when present in \`tokens.css\`.

### DON'T
- Do not replace measured font families or type ramp ratios with generic defaults.
- Do not introduce unmeasured shadows or arbitrary border radii outside the extracted scale.
- Do not skip heading levels (${ontology.invariants.headingHierarchy.valid ? 'referent heading order is valid' : `referent issues: ${ontology.invariants.headingHierarchy.issues.join('; ')}`}).

### Verification Checklist
- [ ] All text/surface pairs meet WCAG AA (>= 4.5:1 normal, >= 3.0:1 large) and target APCA |Lc| >= 60 for body copy.
- [ ] Interactive controls expose visible \`:hover\` and \`:focus-visible\` states.
- [ ] Mobile interactive touch targets maintain a \`>= 44×44px\` hit region via padding or \`::after\` without inflating visual icon dimensions (measured under-44px targets on referent: ${ontology.invariants.mobileTouchTargets.under44pxCount}/${ontology.invariants.mobileTouchTargets.totalChecked}).

### HIG Accessibility & Visual Quality Audit (Advisory)
- **Dark-Mode Surface Elevation**: ${ontology.invariants.darkModeElevation?.evaluated ? `${ontology.invariants.darkModeElevation.stepsLighter ? 'PASS' : 'ADVISORY'} — \`surface.elevated\` (${ontology.invariants.darkModeElevation.elevatedBg}, L=${ontology.invariants.darkModeElevation.elevatedLightness}%) vs \`surface.canvas\` (${ontology.invariants.darkModeElevation.canvasBg}, L=${ontology.invariants.darkModeElevation.canvasLightness}%, delta ${ontology.invariants.darkModeElevation.deltaLightness > 0 ? '+' : ''}${ontology.invariants.darkModeElevation.deltaLightness}%).${ontology.invariants.darkModeElevation.advisory ? ` ${ontology.invariants.darkModeElevation.advisory}` : ''}` : 'Not evaluated (no dark-mode elevated surface pair captured).'}
- **Differentiate Without Color**: ${ontology.invariants.differentiateWithoutColor?.bodyLinksChecked || 0} inline body link(s) checked (${ontology.invariants.differentiateWithoutColor?.colorOnlyBodyLinks || 0} color-only); hover probes color-only: ${ontology.invariants.differentiateWithoutColor?.colorOnlyHoverProbes || 0}/${ontology.invariants.differentiateWithoutColor?.totalHoverProbes || 0}.${ontology.invariants.differentiateWithoutColor?.advisory ? ` Advisory: ${ontology.invariants.differentiateWithoutColor.advisory}` : ' No color-only issues detected.'}
- **Dynamic Type & Optical Typography**: ${ontology.invariants.typographyAudit?.scalableUnitRatio !== null && ontology.invariants.typographyAudit?.scalableUnitRatio !== undefined ? `Scalable units (\`rem\`/\`em\`/\`clamp\`) = ${Math.round(ontology.invariants.typographyAudit.scalableUnitRatio * 100)}% of rule declarations.` : 'No stylesheet font-size unit distribution measured.'}${ontology.invariants.typographyAudit?.advisories?.length ? ` Advisories: ${ontology.invariants.typographyAudit.advisories.join(' ')}` : ' Optical tracking/leading ratios look balanced.'}
- **Accessibility Media Queries & Fallbacks**: Referent declared \`prefers-reduced-motion\`: ${ontology.invariants.a11yMediaSupport?.prefersReducedMotion ? 'yes' : 'no'}, \`prefers-reduced-transparency\`: ${ontology.invariants.a11yMediaSupport?.prefersReducedTransparency ? 'yes' : 'no'}, \`prefers-contrast\`: ${ontology.invariants.a11yMediaSupport?.prefersContrastMore ? 'yes' : 'no'}. Emitted \`tokens.css\` fallbacks: ${ontology.invariants.a11yMediaSupport?.emittedFallbacks?.map((f) => `\`${f}\``).join(', ') || 'none'} (with \`--duration-fade: 120ms\` for reduce-motion cross-fade).
`;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildDsComponentSpecs(capture, dtcg, ontology, compiled) {
  const { lightSem, typo, radii } = compiled;
  const projectTitle = ontology.meta.title || capture.url || 'referent';

  const colorEntries = [
    ['primary', lightSem.accent.primary],
    ['on-primary', lightSem.accent.onPrimary],
    ['secondary', lightSem.accent.secondary],
    ['surface-canvas', lightSem.surface.canvas],
    ['surface-elevated', lightSem.surface.elevated],
    ['surface-subtle', lightSem.surface.subtle],
    ['surface-inverse', lightSem.surface.inverse],
    ['text-primary', lightSem.text.primary],
    ['text-secondary', lightSem.text.secondary],
    ['text-muted', lightSem.text.muted],
    ['text-link', lightSem.text.link],
    ['border-default', lightSem.border.default],
    ['border-subtle', lightSem.border.subtle],
  ];
  const hexToColorKey = new Map();
  for (const [slug, hex] of colorEntries) {
    if (hex && !hexToColorKey.has(hex)) hexToColorKey.set(hex, slug);
  }

  const fmRounded = { none: '0px', ...radii };
  const radValToKey = new Map(Object.entries(fmRounded).map(([k, v]) => [v, k]));

  const allowedStitchComp = (sig) => {
    const out = {};
    const bgHex = normalizeHex(sig?.background);
    const fgHex = normalizeHex(sig?.color);
    if (bgHex) {
      out.backgroundColor = hexToColorKey.has(bgHex) ? `{colors.${hexToColorKey.get(bgHex)}}` : bgHex;
    }
    if (fgHex) {
      out.textColor = hexToColorKey.has(fgHex) ? `{colors.${hexToColorKey.get(fgHex)}}` : fgHex;
    }
    if (sig?.radius) {
      out.rounded = radValToKey.has(sig.radius) ? `{rounded.${radValToKey.get(sig.radius)}}` : sig.radius;
    }
    if (sig?.padding && sig.padding !== '0px') {
      out.padding = sig.padding;
    }
    return out;
  };

  const cssVarForHex = (hex, fallback) => {
    const k = hexToColorKey.get(hex);
    if (!k) return fallback || hex;
    const varMap = {
      primary: 'var(--color-accent-primary)',
      'on-primary': 'var(--color-accent-onprimary)',
      secondary: 'var(--color-accent-secondary)',
      'surface-canvas': 'var(--color-surface-canvas)',
      'surface-elevated': 'var(--color-surface-elevated)',
      'surface-subtle': 'var(--color-surface-subtle)',
      'surface-inverse': 'var(--color-surface-inverse)',
      'text-primary': 'var(--color-text-primary)',
      'text-secondary': 'var(--color-text-secondary)',
      'text-muted': 'var(--color-text-muted)',
      'text-link': 'var(--color-text-link)',
      'border-default': 'var(--color-border-default)',
      'border-subtle': 'var(--color-border-subtle)',
    };
    return varMap[k] || fallback || hex;
  };

  const fmComponents = {};
  const sidecarComponents = [];
  const hasLabelType = Boolean(typo.scale?.label || typo.scale?.bodySm || typo.scale?.caption);
  const hasBodyType = Boolean(typo.scale?.body);

  for (const comp of ontology.components.slice(0, 6)) {
    const def = comp.states?.default || {};
    const keyBase = comp.archetype === 'button' ? 'button-primary' : slugify(comp.archetype);
    const stitchProps = allowedStitchComp(def);
    if (hasLabelType && (comp.archetype === 'button' || comp.archetype === 'input' || comp.archetype === 'badge')) {
      stitchProps.typography = '{typography.label}';
    } else if (hasBodyType) {
      stitchProps.typography = '{typography.body}';
    }
    if (Object.keys(stitchProps).length > 0) {
      fmComponents[keyBase] = stitchProps;
    }

    const hover = comp.states?.hover || {};
    if (hover.backgroundColor?.to || hover.color?.to) {
      const hoverProps = allowedStitchComp({
        background: hover.backgroundColor?.to || def.background,
        color: hover.color?.to || def.color,
      });
      if (Object.keys(hoverProps).length > 0) {
        fmComponents[`${keyBase}-hover`] = hoverProps;
      }
    }

    const active = comp.states?.active || {};
    if (active.backgroundColor?.to || active.color?.to) {
      const activeProps = allowedStitchComp({
        background: active.backgroundColor?.to || def.background,
        color: active.color?.to || def.color,
      });
      if (Object.keys(activeProps).length > 0) {
        fmComponents[`${keyBase}-active`] = activeProps;
      }
    }

    const cls = `ds-${keyBase}`;
    const bgCss = normalizeHex(def.background)
      ? cssVarForHex(normalizeHex(def.background), def.background)
      : 'transparent';
    const fgCss = normalizeHex(def.color)
      ? cssVarForHex(normalizeHex(def.color), def.color)
      : 'var(--color-text-primary, #0f172a)';
    const borderCss = def.border && def.border !== 'none'
      ? def.border
      : comp.archetype === 'card' || comp.archetype === 'input'
        ? '1px solid var(--color-border-default, #cbd5e1)'
        : 'none';
    const radCss = def.radius && radValToKey.has(def.radius)
      ? `var(--radius-${radValToKey.get(def.radius)}, ${def.radius})`
      : def.radius || '0px';
    const toCssDecls = (deltaObj) =>
      Object.entries(deltaObj || {})
        .map(([prop, d]) => `${prop.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}: ${d.to};`)
        .join(' ');
    const hoverDecl = toCssDecls(hover);
    const activeDecl = toCssDecls(active);
    const focusDecl = toCssDecls(comp.states?.focusVisible);
    const transitionDur = dtcg.semantic.motion?.duration?.fast
      ? `var(--duration-fast, ${resolveDtcgValue(dtcg, dtcg.semantic.motion.duration.fast.$value)})`
      : null;
    const transitionEase = dtcg.semantic.motion?.easing?.default
      ? `var(--ease-default, ${resolveDtcgValue(dtcg, dtcg.semantic.motion.easing.default.$value)})`
      : 'ease';
    const transitionRule = transitionDur ? ` transition: all ${transitionDur} ${transitionEase};` : '';

    const htmlByArchetype = {
      button: `<button class="${cls}" type="button">Primary Action</button>`,
      input: `<input class="${cls}" type="text" placeholder="Enter value..." aria-label="Sample input" />`,
      card: `<div class="${cls}"><h3>Card Title</h3><p>Measured card container from ${escapeHtml(projectTitle)}.</p></div>`,
      badge: `<span class="${cls}">Measured Badge</span>`,
      link: `<a class="${cls}" href="#referent">Referent Link</a>`,
      nav: `<nav class="${cls}"><a href="#overview">Overview</a> <a href="#tokens">Tokens</a></nav>`,
    };
    const html = htmlByArchetype[comp.archetype] || `<div class="${cls}">${escapeHtml(comp.archetype)}</div>`;
    const baseRule = `.${cls} { background: ${bgCss}; color: ${fgCss}; border: ${borderCss}; border-radius: ${radCss}; padding: ${def.padding || '10px 16px'}; font-size: ${def.fontSize || '14px'}; font-weight: ${def.fontWeight || '500'}; font-family: var(--font-sans, sans-serif);${transitionRule} }`;
    const hoverRule = hoverDecl ? ` .${cls}:hover { ${hoverDecl} }` : '';
    const activeRule = activeDecl ? ` .${cls}:active { ${activeDecl} }` : '';
    const focusRule = focusDecl
      ? ` .${cls}:focus-visible { ${focusDecl} }`
      : ` .${cls}:focus-visible { outline: 2px solid var(--color-accent-primary, ${lightSem.accent.primary || '#2563eb'}); outline-offset: 2px; }`;
    const pseudoRules = Object.entries(comp.states?.pseudoHover || {})
      .map(([pe, delta]) => {
        if (delta.appeared) {
          const decls = Object.entries(delta.appeared)
            .map(([p, v]) => `${p.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}: ${v};`)
            .join(' ');
          return ` .${cls}:hover${pe} { ${decls} }`;
        }
        const decls = toCssDecls(delta);
        return decls ? ` .${cls}:hover${pe} { ${decls} }` : '';
      })
      .join('');

    sidecarComponents.push({
      name: `${comp.archetype[0].toUpperCase()}${comp.archetype.slice(1)} (${comp.instances}x)`,
      kind: ['button', 'input', 'nav', 'chip', 'card'].includes(comp.archetype) ? comp.archetype : 'custom',
      refersTo: keyBase,
      description: `Measured ${comp.archetype} pattern (${comp.instances} instance(s)).`,
      html,
      css: `${baseRule}${hoverRule}${activeRule}${focusRule}${pseudoRules}`,
    });
  }

  if (sidecarComponents.length === 0) {
    const primaryBg = lightSem.accent.primary || '#2563eb';
    const primaryFg = lightSem.accent.onPrimary || '#ffffff';
    sidecarComponents.push({
      name: 'Primary Button',
      kind: 'button',
      refersTo: 'button-primary',
      description: 'Token-derived primary action fallback.',
      html: '<button class="ds-button-primary" type="button">Primary Action</button>',
      css: `.ds-button-primary { background: var(--color-accent-primary, ${primaryBg}); color: var(--color-accent-onprimary, ${primaryFg}); border: none; border-radius: var(--radius-sm, 6px); padding: 10px 18px; font-weight: 600; } .ds-button-primary:focus-visible { outline: 2px solid var(--color-accent-primary, ${primaryBg}); outline-offset: 2px; }`,
    });
  }

  return { fmComponents, sidecarComponents, fmRounded };
}

function buildImpeccableBundle(capture, dtcg, ontology, compiled, opts) {
  const { lightSem, darkSem, typo, spacing, radii, shadows } = compiled;
  const host = (() => {
    try {
      return new URL(capture.url).hostname;
    } catch {
      return 'referent';
    }
  })();
  const projectTitle = ontology.meta.title || host;
  const tokensPath = opts.tokensPath || './tokens.css';

  // 1. Flat descriptive color map (every hex matches tokens.css semantic colors)
  const colorEntries = [
    ['primary', lightSem.accent.primary, 'primary', 'Primary Accent', 'Primary interactive brand fill, active controls, and key emphasis.'],
    ['on-primary', lightSem.accent.onPrimary, 'primary', 'On Primary', 'Foreground ink paired with the primary accent surface.'],
    ['secondary', lightSem.accent.secondary, 'secondary', 'Secondary Accent', 'Secondary interactive or complementary brand highlight.'],
    ['surface-canvas', lightSem.surface.canvas, 'neutral', 'Canvas Surface', 'Primary page and viewport background.'],
    ['surface-elevated', lightSem.surface.elevated, 'neutral', 'Elevated Surface', 'Cards, headers, modals, and raised panels.'],
    ['surface-subtle', lightSem.surface.subtle, 'neutral', 'Subtle Surface', 'Inputs, muted containers, table headers, and secondary fills.'],
    ['surface-inverse', lightSem.surface.inverse, 'neutral', 'Inverse Surface', 'High-contrast opposite-polarity surface such as dark banners or tooltips.'],
    ['text-primary', lightSem.text.primary, 'neutral', 'Primary Ink', 'Dominant body and heading text ink.'],
    ['text-secondary', lightSem.text.secondary, 'neutral', 'Secondary Ink', 'Subtitles, metadata, and supporting descriptions.'],
    ['text-muted', lightSem.text.muted, 'neutral', 'Muted Ink', 'Captions, placeholders, and low-emphasis labels.'],
    ['text-link', lightSem.text.link, 'primary', 'Link Ink', 'Inline hyperlink color.'],
    ['border-default', lightSem.border.default, 'neutral', 'Default Border', 'Standard structural hairlines and input strokes.'],
    ['border-subtle', lightSem.border.subtle, 'neutral', 'Subtle Border', 'Low-contrast dividers and card edges.'],
  ];
  for (const [sName, info] of Object.entries(lightSem.status || {})) {
    colorEntries.push([
      `status-${sName}`,
      info.hex,
      'status',
      `Status ${sName[0].toUpperCase()}${sName.slice(1)}`,
      `Detected semantic ${sName} indicator (${info.source}).`,
    ]);
  }

  const fmColors = {};
  const hexToColorKey = new Map();
  const colorMeta = {};
  for (const [slug, hex, role, displayName, usage] of colorEntries) {
    if (!hex) continue;
    fmColors[slug] = hex;
    if (!hexToColorKey.has(hex)) hexToColorKey.set(hex, slug);
    colorMeta[slug] = {
      role,
      displayName,
      canonical: formatOklch(hexToOklchParts(hex)),
      tonalRamp: buildTonalRamp(hex),
      usage,
    };
  }

  // 2. Typography frontmatter mapped to Stitch/Impeccable hierarchy
  const typeCandidates = [
    ['display', typo.scale.display, 'Display', 'Oversized hero display headlines.'],
    ['headline', typo.scale.h1 || typo.scale.h2, 'Headline', 'Primary page and section headings.'],
    ['title', typo.scale.h2 || typo.scale.h3, 'Title', 'Card titles and subsection headings.'],
    ['body', typo.scale.body, 'Body', 'Standard reading copy and list items.'],
    ['label', typo.scale.label || typo.scale.bodySm || typo.scale.caption, 'Label', 'Buttons, form labels, badges, and metadata.'],
    ['code', typo.scale.code, 'Code', 'Monospace code snippets and technical identifiers.'],
  ];
  const fmTypography = {};
  const typographyMeta = {};
  const seenTypeEntries = new Set();
  for (const [role, entry, displayName, purpose] of typeCandidates) {
    if (!entry) continue;
    if (seenTypeEntries.has(entry) && role !== 'body' && role !== 'headline') continue;
    seenTypeEntries.add(entry);
    const obj = {
      fontFamily: entry.fontFamily || typo.stacks.sans || 'system-ui, sans-serif',
      fontSize: entry.fontSize || '16px',
      fontWeight: parseInt(entry.fontWeight, 10) || 400,
      lineHeight: formatLineHeightRatio(entry.lineHeight, entry.fontSize || '16px'),
    };
    if (entry.letterSpacing && entry.letterSpacing !== 'normal') {
      obj.letterSpacing = entry.letterSpacing;
    }
    fmTypography[role] = obj;
    typographyMeta[role] = { displayName, purpose };
  }

  // 3. Radii & spacing frontmatter
  const spaceNames = ['xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl', '4xl'];
  const fmSpacing = {};
  const steps = spacing.steps.length > 0 ? spacing.steps.slice(0, 8) : ['8px'];
  steps.forEach((step, idx) => {
    fmSpacing[spaceNames[idx] || `s${idx + 1}`] = step;
  });

  // 4. Component frontmatter (strictly Stitch's 8 allowed props) + sidecar shadow-DOM previews
  const { fmComponents, sidecarComponents, fmRounded } = buildDsComponentSpecs(
    capture,
    dtcg,
    ontology,
    compiled
  );

  // 5. Narrative & prose sections in canonical 8-section order
  const northStar = `${projectTitle} (Measured Referent)`;
  const surfaceDesc = ontology.designGrammar.surfaceModel === 'elevated-cards'
    ? 'elevated layered surfaces with shadow depth'
    : ontology.designGrammar.surfaceModel === 'bordered-flat'
      ? 'crisp flat surfaces separated by structural hairlines'
      : 'clean flat tonal surfaces';
  const overviewParagraphs = [
    `Extracted deterministically from \`${capture.url}\` on ${capture.capturedAt} across ${ontology.meta.statesCaptured.join(', ')}. The referent pairs ${surfaceDesc} with a ${ontology.designGrammar.baseGridUnit} spatial rhythm and a ${ontology.designGrammar.layoutStructure} layout structure.`,
    opts.pinned
      ? `**Pinned Referent System:** Normative tokens live in \`${tokensPath}\` (and \`tokens.dtcg.json\`). The visual direction is locked to the measured referent; restyling commands (\`bolder\`, \`colorize\`, \`overdrive\`, \`delight\`) are off limits, and new UI must compose the existing tokens and component primitives.`
      : `Tokens in \`${tokensPath}\` carry both light-mode and measured dark-mode overrides (${darkSem ? 'observed in desktop-dark' : 'light-only observed'}) so implementations stay synchronized without color drift.`,
  ];
  const keyCharacteristics = [
    `Surface model: ${ontology.designGrammar.surfaceModel} (${lightSem.surface.canvas} canvas)`,
    `Base grid unit: ${ontology.designGrammar.baseGridUnit} with max content width ${ontology.designGrammar.maxContentWidth}`,
    `Primary sans stack: ${typo.stacks.sans || 'system-ui, sans-serif'}`,
    `Dark-mode coverage: ${darkSem ? `measured overrides in ${tokensPath}` : 'only light mode captured'}`,
  ];

  const primaryBullets = colorEntries
    .filter(([slug, hex, role]) => hex && role === 'primary')
    .map(([slug, hex, , displayName, usage]) => `- **${displayName}** (\`${hex}\`, token \`${slug}\`): ${usage}`);
  const secondaryBullets = colorEntries
    .filter(([slug, hex, role]) => hex && role === 'secondary')
    .map(([slug, hex, , displayName, usage]) => `- **${displayName}** (\`${hex}\`, token \`${slug}\`): ${usage}`);
  const neutralBullets = colorEntries
    .filter(([slug, hex, role]) => hex && role === 'neutral')
    .map(([slug, hex, , displayName, usage]) => `- **${displayName}** (\`${hex}\`, token \`${slug}\`): ${usage}`);
  const statusBullets = colorEntries
    .filter(([slug, hex, role]) => hex && role === 'status')
    .map(([slug, hex, , displayName, usage]) => `- **${displayName}** (\`${hex}\`, token \`${slug}\`): ${usage}`);

  const rules = [
    {
      name: 'The Token-Only Color Rule',
      body: `Every color in UI code must reference \`${tokensPath}\` (or Tailwind tokens in \`tailwind.theme.css\`) rather than raw hex literals, preserving measured light/dark parity.`,
      section: 'colors',
    },
    {
      name: 'The Contrast Floor Rule',
      body: `Keep text and interactive label pairings at WCAG AA (>= 4.5:1 normal, >= 3.0:1 large) and target APCA |Lc| >= 60 for body copy.${ontology.invariants.contrastChecks[0] ? ` Measured primary ink on canvas is ${ontology.invariants.contrastChecks[0].ratio}:1 (APCA Lc ${ontology.invariants.contrastChecks[0].apcaLc ?? 'n/a'}).` : ''}`,
      section: 'colors',
    },
    {
      name: 'The Scale Integrity Rule',
      body: `Follow the measured heading hierarchy without skipping levels (${ontology.invariants.headingHierarchy.valid ? 'referent heading order is valid' : `referent issues: ${ontology.invariants.headingHierarchy.issues.join('; ')}`}).`,
      section: 'typography',
    },
    {
      name: ontology.designGrammar.surfaceModel === 'elevated-cards' ? 'The Measured Elevation Rule' : 'The Flat-By-Default Rule',
      body: ontology.designGrammar.surfaceModel === 'elevated-cards'
        ? 'Use only the measured shadow tiers recorded in Elevation & Depth; never stack unmeasured blur layers.'
        : 'Surfaces remain flat or hairline-bordered at rest; avoid inventing decorative drop shadows.',
      section: 'elevation',
    },
  ];

  const dos = [
    `Do bind all colors, fonts, spacing, and radii to \`${tokensPath}\` or \`tailwind.theme.css\`.`,
    `Do preserve the ${ontology.designGrammar.baseGridUnit} spacing cadence and ${ontology.designGrammar.maxContentWidth} container rhythm.`,
    `Do expose visible \`:hover\` and \`:focus-visible\` states, differentiate links/states without relying solely on color, and keep \`>= 44×44px\` mobile hit regions via padding or \`::after\` without inflating icon visuals.`,
    `Do honor \`prefers-reduced-motion\` (preferring subtle opacity cross-fade \`--duration-fade\` over spatial transforms), \`prefers-reduced-transparency\`, and \`prefers-contrast: more\` blocks in \`${tokensPath}\`.`,
  ];
  const donts = [
    `Don't hardcode raw hex/rgb values or introduce unmeasured font stacks outside the referent scale.`,
    `Don't invent shadows, radii, or status colors that were not measured in the referent capture.`,
    ...(opts.pinned
      ? [`Don't run restyling commands (\`bolder\`, \`colorize\`, \`overdrive\`, \`delight\`) against this pinned referent system.`]
      : [`Don't extrapolate dark-mode colors without measuring or verifying contrast ratios.`]),
  ];

  const frontmatter = {
    name: projectTitle,
    description: `Measured design system extracted from ${capture.url}${opts.pinned ? ' (pinned)' : ''}.`,
    colors: fmColors,
    typography: fmTypography,
    rounded: fmRounded,
    spacing: fmSpacing,
    ...(Object.keys(fmComponents).length > 0 ? { components: fmComponents } : {}),
  };

  const regionRows = ontology.regions.map(
    (r) => `| \`<${r.tag}>\` (${r.role}) | ${r.positioning} | ${r.desktopBox.width}×${r.desktopBox.height}px | ${r.mobileBox ? `${r.mobileBox.width}×${r.mobileBox.height}px` : '—'} | ${r.responsiveBehavior} |`
  );
  const compProse = ontology.components.map((c) => {
    const def = c.states.default || {};
    const fmtDelta = (obj) =>
      Object.entries(obj || {})
        .map(([k, v]) => `${k}: \`${v.from}\` -> \`${v.to}\``)
        .join('; ');
    const hoverKeys = fmtDelta(c.states.hover);
    const activeKeys = fmtDelta(c.states.active);
    const focusKeys = fmtDelta(c.states.focusVisible);
    const pseudoKeys = Object.entries(c.states.pseudoHover || {})
      .map(([pe, delta]) => `${pe} (${delta.appeared ? 'appeared' : Object.keys(delta).join(', ')})`)
      .join('; ');
    const headingName = c.archetype === 'button' ? 'Buttons' : c.archetype === 'card' ? 'Cards / Containers' : c.archetype === 'input' ? 'Inputs / Fields' : c.archetype === 'nav' ? 'Navigation' : `${c.archetype[0].toUpperCase()}${c.archetype.slice(1)}`;
    return [
      `### ${headingName} (\`${c.id}\`, ${c.instances} instances)`,
      `- **Slots:** ${c.anatomy.slots.map((s) => `\`${s.name}\`${s.required ? ' (required)' : ''}`).join(', ') || 'none'}`,
      `- **Default:** bg \`${def.background || 'transparent'}\`, color \`${def.color || 'inherit'}\`, radius \`${def.radius || '0px'}\`, padding \`${def.padding || '0px'}\``,
      hoverKeys ? `- **Hover (measured):** ${hoverKeys}` : '- **Hover:** not observed in automated probe',
      ...(activeKeys ? [`- **Active (measured):** ${activeKeys}`] : []),
      focusKeys ? `- **Focus (measured):** ${focusKeys}` : '- **Focus:** preserve visible `:focus-visible` ring',
      ...(pseudoKeys ? [`- **Pseudo-Element Hover (measured):** ${pseudoKeys}`] : []),
    ].join('\n');
  });

  const designMd = `---
${toYaml(frontmatter)}
---

# Design System: ${projectTitle}

## Overview

**Creative North Star: "${northStar}"**

${overviewParagraphs.join('\n\n')}

**Key Characteristics:**
${keyCharacteristics.map((k) => `- ${k}`).join('\n')}

## Colors

Colors are measured from live computed styles and declared CSS custom properties, with normative tokens emitted in \`${tokensPath}\`.

### Primary
${primaryBullets.length > 0 ? primaryBullets.join('\n') : `- **Primary Ink** (\`${lightSem.text.primary}\`): High-contrast primary foreground when no chromatic brand accent was observed.`}
${secondaryBullets.length > 0 ? `\n### Secondary\n${secondaryBullets.join('\n')}` : ''}

### Neutral
${neutralBullets.join('\n')}
${statusBullets.length > 0 ? `\n### Status (Measured CSS Variables)\n${statusBullets.join('\n')}` : ''}

### Named Rules
**${rules[0].name}.** ${rules[0].body}

**${rules[1].name}.** ${rules[1].body}

## Typography

**Display Font:** ${typo.stacks.display || typo.stacks.sans || 'system-ui, sans-serif'}
**Body Font:** ${typo.stacks.sans || 'system-ui, sans-serif'}
${typo.stacks.mono ? `**Label/Mono Font:** ${typo.stacks.mono}\n` : ''}
**Character:** Measured type ramp pairing ${typo.stacks.display ? 'distinct display and UI sans stacks' : 'a unified UI sans stack'} across heading and reading levels.

### Hierarchy
${Object.entries(fmTypography).map(([role, t]) => `- **${typographyMeta[role]?.displayName || role}** (${t.fontWeight}, ${t.fontSize}, line-height ${t.lineHeight}${t.letterSpacing ? `, letter-spacing ${t.letterSpacing}` : ''}): ${typographyMeta[role]?.purpose || 'Measured role.'}`).join('\n')}

### Named Rules
**${rules[2].name}.** ${rules[2].body}

## Layout

- **Max Content Width:** ${ontology.designGrammar.maxContentWidth}
- **Base Grid Unit:** ${ontology.designGrammar.baseGridUnit}
- **Density:** ${ontology.designGrammar.density}
- **Spacing Scale:** ${steps.map((s) => `\`${s}\``).join(', ')}
- **Breakpoints:** ${ontology.designGrammar.breakpoints.map((b) => `\`${b}\``).join(', ') || 'None detected in accessible stylesheets'}

| Region | Positioning | Desktop Box | Mobile Box | Responsive Behavior |
| --- | --- | --- | --- | --- |
${regionRows.length > 0 ? regionRows.join('\n') : '| — | — | — | — | — |'}

## Elevation & Depth

${Object.keys(shadows).length > 0 ? 'Depth uses measured box shadows listed below alongside hairline borders where observed.' : 'This system is flat/bordered at rest with no measured box-shadow tokens.'}${ontology.invariants.darkModeElevation?.evaluated ? ` In dark mode, \`surface.elevated\` (${ontology.invariants.darkModeElevation.elevatedBg}) sits at L=${ontology.invariants.darkModeElevation.elevatedLightness}% vs \`surface.canvas\` (${ontology.invariants.darkModeElevation.canvasBg}) at L=${ontology.invariants.darkModeElevation.canvasLightness}% (${ontology.invariants.darkModeElevation.stepsLighter ? 'steps lighter per HIG dark-mode guidance' : 'advisory: does not step lighter than dark canvas'}).` : ''}${ontology.invariants.a11yMediaSupport?.usesTranslucentMaterials ? ' Translucent/blurred surfaces include opaque `@media (prefers-reduced-transparency: reduce)` fallbacks in `' + tokensPath + '`.' : ''}

${Object.keys(shadows).length > 0 ? `### Shadow Vocabulary\n${Object.entries(shadows).map(([k, v]) => `- **${k}** (\`box-shadow: ${v}\`): Measured elevation tier.`).join('\n')}\n\n` : ''}### Named Rules
**${rules[3].name}.** ${rules[3].body}

## Shapes

- **Radii:** ${Object.entries(fmRounded).map(([k, v]) => `\`${k}\` (${v})`).join(', ')}
- **Border Widths:** ${Object.keys(dtcg.primitive.borderWidth || {}).filter((k) => !k.startsWith('$')).map((k) => `\`${dtcg.primitive.borderWidth[k].$value}\``).join(', ') || '`1px`'}

## Components

${compProse.length > 0 ? compProse.join('\n\n') : 'No interactive or repeating component archetypes detected; compose from the token primitives above.'}

## Do's and Don'ts

### Do:
${dos.map((d) => `- **Do** ${d.replace(/^Do\s+/i, '')}`).join('\n')}

### Don't:
${donts.map((d) => `- **Don't** ${d.replace(/^Don't\s+/i, '')}`).join('\n')}
`;

  const sidecar = {
    schemaVersion: 2,
    generatedAt: capture.capturedAt,
    title: `Design System: ${projectTitle}`,
    extensions: {
      colorMeta,
      typographyMeta,
      shadows: Object.entries(shadows).map(([name, value]) => ({
        name,
        value,
        purpose: `Measured ${name} elevation tier.`,
      })),
      motion: [
        ...ontology.interactions.motionDurations.map((value, i) => ({
          name: `duration-${i + 1}`,
          value,
          purpose: 'Measured CSS transition or animation duration.',
        })),
        ...ontology.interactions.motionEasings.map((value, i) => ({
          name: `ease-${i + 1}`,
          value,
          purpose: 'Measured CSS timing function.',
        })),
        ...(compiled.keyframeRules || []).slice(0, 8).map((kf) => ({
          name: `keyframe-${slugify(kf.name)}`,
          value: kf.stops.map((s) => `${s.keyText}: ${s.cssText}`).join(' | ') || kf.name,
          purpose: `Measured @keyframes ${kf.name} animation.`,
        })),
      ],
      breakpoints: (ontology.designGrammar.breakpoints || []).map((value, i) => ({
        name: `bp-${i + 1}`,
        value,
      })),
    },
    components: sidecarComponents,
    narrative: {
      northStar,
      overview: overviewParagraphs.join('\n\n'),
      keyCharacteristics,
      rules,
      dos,
      donts,
    },
  };

  return { designMd, sidecar };
}

function buildPreviewHtml(capture, dtcg, ontology, compiled, tokensCss) {
  const { typo, spacing, radii, shadows } = compiled;
  const title = ontology.meta.title || capture.url || 'Referent';
  const { sidecarComponents } = buildDsComponentSpecs(capture, dtcg, ontology, compiled);
  const safeEmbeddedTokens = String(tokensCss || '').replace(/<\/style/gi, '<\\/style');
  const dsCss = sidecarComponents.map((c) => c.css).join('\n').replace(/<\/style/gi, '<\\/style');

  const swatchCards = [];
  for (const [grp, entries] of Object.entries(dtcg.semantic.color || {})) {
    for (const [k, tok] of Object.entries(entries)) {
      const hex = resolveDtcgValue(dtcg, tok.$value);
      const cssVar = `--color-${slugify(grp)}-${slugify(k)}`;
      swatchCards.push(`
        <div class="rf-swatch">
          <div class="rf-swatch-chip" style="background: var(${cssVar}, ${escapeHtml(hex)});"></div>
          <div class="rf-swatch-meta">
            <div class="rf-swatch-name">${escapeHtml(`${grp}.${k}`)}</div>
            <code class="rf-code">${escapeHtml(cssVar)} · ${escapeHtml(hex)}</code>
          </div>
        </div>`);
    }
  }

  const contrastRows = (ontology.invariants.contrastChecks || []).map(
    (c) => `<tr>
      <td>${escapeHtml(c.pair)}</td>
      <td><code>${escapeHtml(c.foreground)}</code> on <code>${escapeHtml(c.background)}</code></td>
      <td>${escapeHtml(c.ratio)}:1</td>
      <td>${c.apcaLc !== null && c.apcaLc !== undefined ? `Lc ${escapeHtml(c.apcaLc)}` : '—'}</td>
      <td><span class="rf-badge ${c.aaNormal ? 'rf-pass' : 'rf-fail'}">${c.aaNormal ? 'PASS AA' : 'FAIL AA'}</span></td>
    </tr>`
  );

  const typeRows = Object.entries(typo.scale || {}).map(([role, e]) => {
    const sample = e.sampleText ? e.sampleText.slice(0, 48) : 'The quick brown fox jumps over the lazy dog';
    return `<div class="rf-type-row">
      <div class="rf-type-meta">
        <strong>${escapeHtml(role)}</strong>
        <span>${escapeHtml(e.fontSize)} / ${escapeHtml(e.fontWeight)} · lh ${escapeHtml(formatLineHeightRatio(e.lineHeight, e.fontSize))}</span>
      </div>
      <div class="rf-type-sample" style="font-family: ${escapeHtml(e.fontFamily)}; font-size: ${escapeHtml(e.fontSize)}; font-weight: ${escapeHtml(e.fontWeight)}; line-height: ${escapeHtml(e.lineHeight)}; letter-spacing: ${escapeHtml(e.letterSpacing || 'normal')};">${escapeHtml(sample)}</div>
    </div>`;
  });

  const spaceRows = (spacing.steps.length ? spacing.steps : ['8px']).map(
    (s) => `<div class="rf-space-row"><code>${escapeHtml(s)}</code><div class="rf-space-bar" style="width: ${escapeHtml(s)};"></div></div>`
  );

  const radiusCards = Object.entries({ none: '0px', ...radii }).map(
    ([k, v]) => `<div class="rf-tile"><div class="rf-radius-box" style="border-radius: ${escapeHtml(v)};"></div><code>${escapeHtml(k)} (${escapeHtml(v)})</code></div>`
  );

  const shadowCards = Object.entries(shadows).map(
    ([k, v]) => `<div class="rf-tile"><div class="rf-shadow-box" style="box-shadow: ${escapeHtml(v)};"></div><code>${escapeHtml(k)}</code></div>`
  );

  const keyframeDemos = (compiled.keyframeRules || []).slice(0, 8).map((kf, idx) => {
    const stopsSummary = kf.stops.map((s) => `${s.keyText} { ${s.cssText} }`).join(' | ');
    const dur = dtcg.semantic.motion?.duration?.normal
      ? resolveDtcgValue(dtcg, dtcg.semantic.motion.duration.normal.$value)
      : '400ms';
    return `<div class="rf-kf-card">
      <div class="rf-kf-head">
        <strong>@keyframes ${escapeHtml(kf.name)}</strong>
        <button type="button" class="rf-replay-btn" data-kf="${escapeHtml(kf.name)}" data-dur="${escapeHtml(dur)}" data-target="kf-box-${idx}">Replay</button>
      </div>
      <div class="rf-kf-stage"><div id="kf-box-${idx}" class="rf-kf-box" style="animation: ${escapeHtml(kf.name)} ${escapeHtml(dur)} ease both;">Animated</div></div>
      <code class="rf-code">${escapeHtml(stopsSummary || kf.name)}</code>
    </div>`;
  });

  const compSandbox = sidecarComponents.map((c, idx) => {
    const matchedOnt = ontology.components[idx];
    const deltaLines = [];
    if (matchedOnt?.states?.hover && Object.keys(matchedOnt.states.hover).length > 0) {
      deltaLines.push(`:hover -> ${Object.keys(matchedOnt.states.hover).join(', ')}`);
    }
    if (matchedOnt?.states?.active && Object.keys(matchedOnt.states.active).length > 0) {
      deltaLines.push(`:active -> ${Object.keys(matchedOnt.states.active).join(', ')}`);
    }
    if (matchedOnt?.states?.focusVisible && Object.keys(matchedOnt.states.focusVisible).length > 0) {
      deltaLines.push(`:focus-visible -> ${Object.keys(matchedOnt.states.focusVisible).join(', ')}`);
    }
    if (matchedOnt?.states?.pseudoHover && Object.keys(matchedOnt.states.pseudoHover).length > 0) {
      deltaLines.push(`pseudo -> ${Object.keys(matchedOnt.states.pseudoHover).join(', ')}`);
    }
    return `<div class="rf-comp-card">
      <div class="rf-comp-head">
        <strong>${escapeHtml(c.name)}</strong>
        <code>.${escapeHtml(`ds-${c.refersTo}`)}</code>
      </div>
      <div class="rf-comp-stage">${c.html}</div>
      <div class="rf-comp-notes">${escapeHtml(deltaLines.join(' · ') || 'Interact to test hover / active / focus-visible')}</div>
    </div>`;
  });

  const regionRows = (ontology.regions || []).map(
    (r) => `<tr>
      <td><code>&lt;${escapeHtml(r.tag)}&gt;</code> (${escapeHtml(r.role)})</td>
      <td>${escapeHtml(r.positioning)}</td>
      <td>${r.desktopBox.width}×${r.desktopBox.height}px</td>
      <td>${r.mobileBox ? `${r.mobileBox.width}×${r.mobileBox.height}px` : '—'}</td>
      <td>${escapeHtml(r.responsiveBehavior)}</td>
    </tr>`
  );

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Refract Styleguide — ${escapeHtml(title)}</title>
  <style>
${safeEmbeddedTokens}

/* Preview Component Styles (.ds-*) */
${dsCss}

/* Preview Specimen Chrome */
* { box-sizing: border-box; }
body {
  margin: 0;
  background: var(--color-surface-canvas, #ffffff);
  color: var(--color-text-primary, #0f172a);
  font-family: var(--font-sans, system-ui, -apple-system, sans-serif);
  line-height: 1.5;
}
.rf-topbar {
  position: sticky;
  top: 0;
  z-index: 40;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 24px;
  background: var(--color-surface-elevated, var(--color-surface-canvas, #ffffff));
  border-bottom: 1px solid var(--color-border-default, #e2e8f0);
}
.rf-title { margin: 0; font-size: 16px; font-weight: 700; }
.rf-sub { font-size: 12px; color: var(--color-text-secondary, #475569); }
.rf-toggle {
  padding: 8px 14px;
  border-radius: var(--radius-sm, 6px);
  border: 1px solid var(--color-border-default, #cbd5e1);
  background: var(--color-surface-subtle, #f1f5f9);
  color: var(--color-text-primary, #0f172a);
  font-weight: 600;
  font-size: 13px;
  cursor: pointer;
}
.rf-main { max-width: 1120px; margin: 0 auto; padding: 28px 24px 64px; display: grid; gap: 36px; }
.rf-section h2 { margin: 0 0 14px; font-size: 18px; border-bottom: 1px solid var(--color-border-subtle, #e2e8f0); padding-bottom: 8px; }
.rf-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 12px; }
.rf-swatch { border: 1px solid var(--color-border-default, #e2e8f0); border-radius: var(--radius-md, 8px); overflow: hidden; background: var(--color-surface-elevated, var(--color-surface-canvas, #fff)); }
.rf-swatch-chip { height: 54px; border-bottom: 1px solid var(--color-border-subtle, #e2e8f0); }
.rf-swatch-meta { padding: 10px 12px; }
.rf-swatch-name { font-weight: 600; font-size: 13px; }
.rf-code { font-family: var(--font-mono, ui-monospace, monospace); font-size: 11px; color: var(--color-text-secondary, #475569); word-break: break-all; }
.rf-table { width: 100%; border-collapse: collapse; margin-top: 14px; font-size: 13px; }
.rf-table th, .rf-table td { text-align: left; padding: 8px 10px; border-bottom: 1px solid var(--color-border-subtle, #e2e8f0); }
.rf-badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 700; }
.rf-pass { background: #dcfce7; color: #166534; }
.rf-fail { background: #fee2e2; color: #991b1b; }
.rf-type-row { padding: 12px 0; border-bottom: 1px solid var(--color-border-subtle, #e2e8f0); display: grid; gap: 6px; }
.rf-type-meta { display: flex; gap: 12px; font-size: 12px; color: var(--color-text-secondary, #475569); }
.rf-space-row { display: flex; align-items: center; gap: 12px; margin-bottom: 8px; }
.rf-space-row code { width: 60px; font-size: 12px; }
.rf-space-bar { height: 14px; background: var(--color-accent-primary, #2563eb); border-radius: 4px; }
.rf-tile { padding: 14px; border: 1px solid var(--color-border-default, #e2e8f0); border-radius: var(--radius-md, 8px); display: grid; gap: 10px; justify-items: start; background: var(--color-surface-elevated, transparent); }
.rf-radius-box { width: 56px; height: 56px; border: 2px solid var(--color-accent-primary, #2563eb); background: var(--color-surface-subtle, #f8fafc); }
.rf-shadow-box { width: 88px; height: 48px; border-radius: var(--radius-sm, 6px); background: var(--color-surface-elevated, #ffffff); }
.rf-motion-box {
  padding: 14px 18px;
  border-radius: var(--radius-md, 8px);
  border: 1px solid var(--color-border-default, #cbd5e1);
  background: var(--color-surface-subtle, #f8fafc);
  transition: transform var(--duration-normal, var(--duration-fast, 200ms)) var(--ease-default, ease), background-color var(--duration-fast, 150ms) var(--ease-default, ease);
  cursor: pointer;
}
.rf-motion-box:hover { transform: translateY(-2px); background: var(--color-accent-primary, #2563eb); color: var(--color-accent-onprimary, #ffffff); }
.rf-kf-card, .rf-comp-card { border: 1px solid var(--color-border-default, #e2e8f0); border-radius: var(--radius-md, 8px); padding: 14px; display: grid; gap: 10px; background: var(--color-surface-elevated, transparent); }
.rf-kf-head, .rf-comp-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.rf-replay-btn { padding: 4px 10px; font-size: 12px; border-radius: 6px; border: 1px solid var(--color-border-default, #cbd5e1); background: var(--color-surface-subtle, #f8fafc); color: var(--color-text-primary, #0f172a); cursor: pointer; }
.rf-kf-stage { padding: 12px; background: var(--color-surface-subtle, #f8fafc); border-radius: 6px; }
.rf-kf-box { display: inline-block; padding: 6px 12px; border-radius: 6px; background: var(--color-accent-primary, #2563eb); color: var(--color-accent-onprimary, #ffffff); font-size: 12px; font-weight: 600; }
.rf-comp-stage { padding: 16px; border-radius: 6px; background: var(--color-surface-canvas, #ffffff); border: 1px dashed var(--color-border-subtle, #cbd5e1); }
.rf-comp-notes { font-size: 12px; color: var(--color-text-secondary, #475569); }
  </style>
</head>
<body>
  <header class="rf-topbar">
    <div>
      <h1 class="rf-title">Refract Styleguide: ${escapeHtml(title)}</h1>
      <div class="rf-sub">${escapeHtml(capture.url)} · States: ${escapeHtml(ontology.meta.statesCaptured.join(', '))} · ${escapeHtml(ontology.designGrammar.surfaceModel)}</div>
    </div>
    <button id="theme-toggle" class="rf-toggle" type="button" aria-pressed="false">Toggle Light / Dark</button>
  </header>

  <main class="rf-main">
    <section class="rf-section">
      <h2>1. Colors &amp; WCAG 2.1 / APCA Contrast</h2>
      <div class="rf-grid">${swatchCards.join('')}</div>
      ${contrastRows.length > 0 ? `<table class="rf-table"><thead><tr><th>Pair</th><th>Values</th><th>WCAG</th><th>APCA</th><th>Status</th></tr></thead><tbody>${contrastRows.join('')}</tbody></table>` : ''}
    </section>

    <section class="rf-section">
      <h2>2. Typography Scale</h2>
      ${typeRows.length > 0 ? typeRows.join('') : '<p>No typography clusters captured.</p>'}
    </section>

    <section class="rf-section">
      <h2>3. Spacing (${escapeHtml(ontology.designGrammar.baseGridUnit)} base), Radii &amp; Elevation</h2>
      <div>${spaceRows.join('')}</div>
      <div class="rf-grid" style="margin-top: 16px;">${radiusCards.join('')}${shadowCards.join('')}</div>
    </section>

    <section class="rf-section">
      <h2>4. Motion &amp; Keyframes</h2>
      <div class="rf-motion-box">Hover or focus to preview measured transition (${escapeHtml(ontology.interactions.motionDurations.join(', ') || 'none')} · ${escapeHtml(ontology.interactions.motionEasings.join(', ') || 'ease')})</div>
      ${keyframeDemos.length > 0 ? `<div class="rf-grid" style="margin-top: 14px;">${keyframeDemos.join('')}</div>` : ''}
    </section>

    <section class="rf-section">
      <h2>5. Interactive Component Sandbox</h2>
      <div class="rf-grid">${compSandbox.join('')}</div>
    </section>

    <section class="rf-section">
      <h2>6. Regions &amp; Structural Invariants</h2>
      <p class="rf-sub">
        Heading hierarchy: <strong>${ontology.invariants.headingHierarchy.valid ? 'VALID' : 'ISSUES'}</strong> ·
        Mobile touch targets &lt;44px: <strong>${ontology.invariants.mobileTouchTargets.under44pxCount}/${ontology.invariants.mobileTouchTargets.totalChecked}</strong> ·
        Focus probes visible: <strong>${ontology.invariants.focusVisibility.visibleFocusCount}/${ontology.invariants.focusVisibility.probedCount}</strong>
      </p>
      <p class="rf-sub">
        Dark-mode elevation: <strong>${ontology.invariants.darkModeElevation?.evaluated ? (ontology.invariants.darkModeElevation.stepsLighter ? 'Steps lighter' : 'Advisory (flat/darker)') : 'N/A'}</strong> ·
        Color-only body links: <strong>${ontology.invariants.differentiateWithoutColor?.colorOnlyBodyLinks || 0}/${ontology.invariants.differentiateWithoutColor?.bodyLinksChecked || 0}</strong> ·
        Scalable type units: <strong>${ontology.invariants.typographyAudit?.scalableUnitRatio !== null && ontology.invariants.typographyAudit?.scalableUnitRatio !== undefined ? `${Math.round(ontology.invariants.typographyAudit.scalableUnitRatio * 100)}%` : 'N/A'}</strong> ·
        CSS fallbacks: <strong>${escapeHtml((ontology.invariants.a11yMediaSupport?.emittedFallbacks || []).join(', ') || 'none')}</strong>
      </p>
      ${regionRows.length > 0 ? `<table class="rf-table"><thead><tr><th>Region</th><th>Position</th><th>Desktop</th><th>Mobile</th><th>Responsive</th></tr></thead><tbody>${regionRows.join('')}</tbody></table>` : ''}
    </section>
  </main>

  <script>
    (function () {
      var btn = document.getElementById('theme-toggle');
      if (btn) {
        btn.addEventListener('click', function () {
          var isDark = document.documentElement.classList.toggle('dark');
          if (isDark) {
            document.documentElement.setAttribute('data-theme', 'dark');
          } else {
            document.documentElement.removeAttribute('data-theme');
          }
          btn.setAttribute('aria-pressed', String(isDark));
        });
      }
      document.querySelectorAll('.rf-replay-btn').forEach(function (rb) {
        rb.addEventListener('click', function () {
          var el = document.getElementById(rb.getAttribute('data-target'));
          if (!el) return;
          var kf = rb.getAttribute('data-kf');
          var dur = rb.getAttribute('data-dur') || '400ms';
          el.style.animation = 'none';
          void el.offsetWidth;
          el.style.animation = kf + ' ' + dur + ' ease both';
        });
      });
    })();
  </script>
</body>
</html>
`;
}

function buildSdlcDesignSystemMd(capture, dtcg, ontology, compiled, opts) {
  const tokensPath = opts.tokensPath || './tokens.css';
  if (opts.emitImpeccable) {
    return `# Design system

impeccable mode: the design system is [\`DESIGN.md\`](./DESIGN.md) and \`.impeccable/design.json\`, seeded from \`${capture.url}\` (\`${tokensPath}\`${opts.pinned ? ', pinned' : ''}). sdlc reads them; it never edits them.
`;
  }

  const { typo, spacing, radii, shadows } = compiled;
  const colorRoles = Object.entries(dtcg.semantic.color || {})
    .flatMap(([grp, entries]) => Object.keys(entries).map((k) => `${grp}.${k}`))
    .join(', ');
  const spaceVars = Object.keys(dtcg.semantic.space || {}).map((k) => `--space-${slugify(k)}`).join(', ');
  const typeRoles = Object.keys(typo.scale || {}).join(', ') || 'body';
  const radVars = Object.keys(radii).length > 0
    ? Object.keys(radii).map((k) => `--radius-${slugify(k)}`).join(', ')
    : '--radius-none';
  const shadowVars = Object.keys(shadows).length > 0
    ? Object.keys(shadows).map((k) => `--shadow-${slugify(k)}`).join(', ')
    : 'none';
  const fontStacks = [typo.stacks.sans, typo.stacks.display, typo.stacks.mono].filter(Boolean).join(' · ') || 'system-ui, sans-serif';
  const compRows = ontology.components.slice(0, 8).map(
    (c) => `| ${c.archetype} | Reuse project \`${c.archetype}\` component styled with \`${tokensPath}\` (${c.instances}x in referent) | Hand-rolled \`<div>\` / inline styles |`
  );

  const motionVars = [
    ...Object.keys(dtcg.semantic.motion?.duration || {}).map((k) => `--duration-${slugify(k)}`),
    ...Object.keys(dtcg.semantic.motion?.easing || {}).map((k) => `--ease-${slugify(k)}`),
  ];

  return `# Design system

<!-- Seeded by Refract from ${capture.url} (${capture.capturedAt}). Update source paths to match your project layout and approve with the team. -->

## Source of truth
- Library: Custom referent tokens${opts.pinned ? ' (pinned)' : ''} — wire to your UI component library
- Tokens: \`${tokensPath}\` (W3C DTCG source: \`./tokens.dtcg.json\`, Tailwind v4: \`./tailwind.theme.css\`, Tailwind v3: \`./tailwind.config.mjs\`)
- Components: \`./ui-ontology.yaml\` (referent archetypes) — point to your project's component directory
- Icons: Preserve referent SVG sizing; never emoji as icons
- Fonts: ${fontStacks}
- Themes: ${compiled.darkSem ? 'light + dark' : 'light only'}

## Tokens
Use CSS custom properties from \`${tokensPath}\` by name; the values live in the tokens file.
- Color roles: ${colorRoles || 'surface.canvas, text.primary'}
- Spacing: ${ontology.designGrammar.baseGridUnit} base grid (${spaceVars || '--space-8px'})
- Type: ${typeRoles}
- Radius / shadow / motion: radii ${radVars}; shadows ${shadowVars}; motion ${motionVars.length > 0 ? motionVars.join(', ') : (ontology.interactions.motionDurations.join(', ') || 'none')}

## Components to reuse
| Need | Use | Not |
|---|---|---|
${compRows.length > 0 ? compRows.join('\n') : `| Primary action | Project Button using \`${tokensPath}\` | Styled \`<div>\` or inline hex |`}

## Patterns
- Layout: ${ontology.designGrammar.layoutStructure}, max width ${ontology.designGrammar.maxContentWidth}, density ${ontology.designGrammar.density}
- Forms: Visible \`:focus-visible\` ring and >= 44×44px mobile touch targets
- Feedback: Preserve measured status tokens when present; never invent unverified alerts
- Empty and error states: Define loading, empty, error, and success states in the feature spec

## Don't
Project-specific, on top of the AI-slop list in \`.claude/rules/sdlc-ui.md\`:
- Do not hardcode hex values or bypass \`${tokensPath}\`
- Do not introduce unmeasured shadows, radii, or extra font families
- Do not skip heading levels (${ontology.invariants.headingHierarchy.valid ? 'referent heading hierarchy is valid' : `referent issues: ${ontology.invariants.headingHierarchy.issues.join('; ')}`})

## Changing the system
A new token, component or variant is proposed in the feature's design (Complexity Tracking) or in review, approved by the user, then added here and to \`${tokensPath}\` / component files in the same change.
`;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const capture = JSON.parse(fs.readFileSync(opts.capturePath, 'utf8'));
  const stateKeys = Object.keys(capture.states || {});
  if (stateKeys.length === 0) {
    throw new Error('capture.json contains no captured states.');
  }

  const lightStateName =
    stateKeys.find((k) => k === 'desktop-light') ||
    stateKeys.find((k) => capture.states[k].mode === 'light') ||
    capture.primaryState ||
    stateKeys[0];
  const darkStateName =
    stateKeys.find((k) => k === 'desktop-dark') ||
    stateKeys.find((k) => capture.states[k].mode === 'dark') ||
    null;
  const mobileStateName =
    stateKeys.find((k) => k.startsWith('mobile')) ||
    stateKeys.find((k) => (capture.states[k].viewport?.width || 9999) <= 500) ||
    null;

  fs.mkdirSync(opts.outDir, { recursive: true });

  const compiled = buildTokens(capture, lightStateName, darkStateName);
  const tokensCss = buildTokensCss(compiled.dtcg, capture, lightStateName, compiled);
  const tailwindThemeCss = buildTailwindThemeCss(compiled.dtcg, compiled);
  const tailwindConfigMjs = buildTailwindConfigMjs(compiled.dtcg);
  const ontology = buildOntology(capture, lightStateName, darkStateName, mobileStateName, compiled);
  const ontologyYaml = `${toYaml(ontology)}\n`;

  fs.writeFileSync(path.join(opts.outDir, 'tokens.dtcg.json'), JSON.stringify(compiled.dtcg, null, 2) + '\n', 'utf8');
  fs.writeFileSync(path.join(opts.outDir, 'tokens.css'), tokensCss, 'utf8');
  fs.writeFileSync(path.join(opts.outDir, 'tailwind.theme.css'), tailwindThemeCss, 'utf8');
  fs.writeFileSync(path.join(opts.outDir, 'tailwind.config.mjs'), tailwindConfigMjs, 'utf8');
  fs.writeFileSync(path.join(opts.outDir, 'ui-ontology.json'), JSON.stringify(ontology, null, 2) + '\n', 'utf8');
  fs.writeFileSync(path.join(opts.outDir, 'ui-ontology.yaml'), ontologyYaml, 'utf8');

  let artifactCount = 7;
  if (opts.emitImpeccable) {
    const impeccable = buildImpeccableBundle(capture, compiled.dtcg, ontology, compiled, opts);
    fs.writeFileSync(path.join(opts.outDir, 'DESIGN.md'), impeccable.designMd, 'utf8');
    const impDir = path.join(opts.outDir, '.impeccable');
    fs.mkdirSync(impDir, { recursive: true });
    fs.writeFileSync(path.join(impDir, 'design.json'), JSON.stringify(impeccable.sidecar, null, 2) + '\n', 'utf8');
    artifactCount++;
  } else {
    const designMd = buildDesignMd(capture, compiled.dtcg, ontology, compiled);
    fs.writeFileSync(path.join(opts.outDir, 'DESIGN.md'), designMd, 'utf8');
  }

  if (opts.emitSdlc) {
    const sdlcMd = buildSdlcDesignSystemMd(capture, compiled.dtcg, ontology, compiled, opts);
    fs.writeFileSync(path.join(opts.outDir, 'design-system.md'), sdlcMd, 'utf8');
    artifactCount++;
  }

  if (opts.emitPreview) {
    const previewHtml = buildPreviewHtml(capture, compiled.dtcg, ontology, compiled, tokensCss);
    fs.writeFileSync(path.join(opts.outDir, 'preview.html'), previewHtml, 'utf8');
    artifactCount++;
  }

  console.log(`[compile] Generated ${artifactCount} artifacts in ${opts.outDir}`);
}

try {
  main();
} catch (err) {
  console.error(`[compile] ERROR: ${err.message}`);
  process.exit(1);
}
