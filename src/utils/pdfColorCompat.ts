import type { jsPDF } from 'jspdf';

/**
 * PDF & html2canvas CSS Color Compatibility + Reliable Cross-Device Download Utility
 *
 * Resolves:
 * - "Attempting to parse an unsupported color function 'oklch'"
 * - "Attempting to parse an unsupported color function 'oklab'"
 * - "Attempting to parse an unsupported color function 'color-mix'"
 * - "Attempting to parse an unsupported color function 'lab' / 'lch' / 'color'"
 * - Gradient interpolation syntax (`linear-gradient(to right in oklab, ...)`)
 *
 * html2canvas (v1.4.1) only supports rgb, rgba, hsl, hsla, hex, and named colors.
 * Tailwind CSS v4 emits oklch(), oklab(), color-mix(in oklab, ...), and `in oklab` gradients.
 * This utility converts all CSS Color 4 expressions into standard sRGB rgb()/rgba()
 * across stylesheets, CSS custom properties, SVG attributes, and computed DOM styles.
 */

const UNSUPPORTED_COLOR_REGEX =
  /(?:oklab|oklch|color-mix|light-dark)\s*\(|\b(?:lab|lch|color)\s*\(|\bin\s+(?:oklab|oklch|lab|lch|srgb(?:-linear)?|display-p3|a98-rgb|prophoto-rgb|rec2020|xyz(?:-d50|-d65)?)/i;

export function hasUnsupportedColor(str: string | null | undefined): boolean {
  if (!str || typeof str !== 'string') return false;
  return UNSUPPORTED_COLOR_REGEX.test(str);
}

function clamp255(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function linearSrgbChannelToSrgb(c: number): number {
  if (!Number.isFinite(c) || c <= 0) return 0;
  if (c <= 0.0031308) {
    return clamp255(12.92 * c * 255);
  }
  return clamp255((1.055 * Math.pow(c, 1 / 2.4) - 0.055) * 255);
}

function formatRgbOutput(r: number, g: number, b: number, alpha: number): string {
  const safeR = clamp255(r);
  const safeG = clamp255(g);
  const safeB = clamp255(b);
  if (alpha < 0.999) {
    const cleanAlpha = parseFloat(Math.max(0, Math.min(1, alpha)).toFixed(3));
    return `rgba(${safeR}, ${safeG}, ${safeB}, ${cleanAlpha})`;
  }
  return `rgb(${safeR}, ${safeG}, ${safeB})`;
}

function oklabValuesToSrgb(L: number, a: number, b: number, alpha = 1): string {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  const r_lin = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const g_lin = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const b_lin = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;

  return formatRgbOutput(
    linearSrgbChannelToSrgb(r_lin),
    linearSrgbChannelToSrgb(g_lin),
    linearSrgbChannelToSrgb(b_lin),
    alpha
  );
}

function parseColorArgs(str: string): { tokens: string[]; alpha: number } | null {
  const trimmed = str.trim();
  const openParen = trimmed.indexOf('(');
  const closeParen = trimmed.lastIndexOf(')');
  if (openParen === -1 || closeParen === -1) return null;

  const inner = trimmed.slice(openParen + 1, closeParen).trim();
  if (!inner) return null;

  let mainPart = inner;
  let alphaPart: string | null = null;

  if (inner.includes('/')) {
    const parts = inner.split('/');
    mainPart = (parts[0] || '').trim();
    alphaPart = (parts[1] || '').trim();
  }

  const tokens = mainPart.split(/[\s,]+/).filter(Boolean);
  if (tokens.length < 3) return null;

  if (tokens.length >= 4 && !alphaPart) {
    alphaPart = tokens[3];
  }

  let alpha = 1;
  if (alphaPart) {
    if (alphaPart.toLowerCase() === 'none') {
      alpha = 0;
    } else {
      alpha = alphaPart.endsWith('%') ? parseFloat(alphaPart) / 100 : parseFloat(alphaPart);
      if (isNaN(alpha)) alpha = 1;
      alpha = Math.max(0, Math.min(1, alpha));
    }
  }

  return { tokens, alpha };
}

function parseHueDegrees(hStr: string | undefined): number {
  if (!hStr || hStr.toLowerCase() === 'none') return 0;
  const hLower = hStr.toLowerCase();
  let H = 0;
  if (hLower.endsWith('deg')) H = parseFloat(hLower);
  else if (hLower.endsWith('rad')) H = (parseFloat(hLower) * 180) / Math.PI;
  else if (hLower.endsWith('turn')) H = parseFloat(hLower) * 360;
  else if (hLower.endsWith('grad')) H = (parseFloat(hLower) * 360) / 400;
  else H = parseFloat(hLower);
  return isNaN(H) ? 0 : H;
}

/**
 * Mathematically converts an OKLab color string (CSS Color 4) to standard sRGB (rgb/rgba).
 */
export function oklabToRgb(str: string): string {
  if (!str || typeof str !== 'string') return '#000000';
  try {
    const parsed = parseColorArgs(str);
    if (!parsed) return '#000000';
    const [lStr, aStr, bStr] = parsed.tokens;

    const parseAxis = (v: string): number => {
      if (!v || v.toLowerCase() === 'none') return 0;
      const num = v.endsWith('%') ? (parseFloat(v) / 100) * 0.4 : parseFloat(v);
      return isNaN(num) ? 0 : num;
    };

    let L = lStr.toLowerCase() === 'none' ? 0 : lStr.endsWith('%') ? parseFloat(lStr) / 100 : parseFloat(lStr);
    if (isNaN(L)) L = 0;
    const a = parseAxis(aStr);
    const b = parseAxis(bStr);

    return oklabValuesToSrgb(L, a, b, parsed.alpha);
  } catch {
    return '#000000';
  }
}

/**
 * Mathematically converts an OKLCH color string (CSS Color 4) to standard sRGB (rgb/rgba).
 */
export function oklchToRgb(str: string): string {
  if (!str || typeof str !== 'string') return '#000000';
  try {
    const parsed = parseColorArgs(str);
    if (!parsed) return '#000000';
    const [lStr, cStr, hStr] = parsed.tokens;

    let L = lStr.toLowerCase() === 'none' ? 0 : lStr.endsWith('%') ? parseFloat(lStr) / 100 : parseFloat(lStr);
    let C = cStr.toLowerCase() === 'none' ? 0 : cStr.endsWith('%') ? (parseFloat(cStr) / 100) * 0.4 : parseFloat(cStr);
    const H = parseHueDegrees(hStr);

    if (isNaN(L)) L = 0;
    if (isNaN(C)) C = 0;

    const hRad = (H * Math.PI) / 180;
    const a = C * Math.cos(hRad);
    const b = C * Math.sin(hRad);

    return oklabValuesToSrgb(L, a, b, parsed.alpha);
  } catch {
    return '#000000';
  }
}

/**
 * Converts CIE Lab / LCH (D50) to sRGB (D65 via Bradford adaptation).
 */
function cieLabValuesToSrgb(L: number, a: number, b: number, alpha = 1): string {
  const fy = (L + 16) / 116;
  const fx = a / 500 + fy;
  const fz = fy - b / 200;

  const kappa = 24389 / 27;
  const epsilon = 216 / 24389;

  const xr = Math.pow(fx, 3) > epsilon ? Math.pow(fx, 3) : (116 * fx - 16) / kappa;
  const yr = L > kappa * epsilon ? Math.pow((L + 16) / 116, 3) : L / kappa;
  const zr = Math.pow(fz, 3) > epsilon ? Math.pow(fz, 3) : (116 * fz - 16) / kappa;

  // D50 reference white
  const X50 = xr * 0.3457 / 0.3585;
  const Y50 = yr * 1.0;
  const Z50 = zr * (1 - 0.3457 - 0.3585) / 0.3585;

  // Bradford D50 -> D65
  const X65 = 0.9554734527042182 * X50 - 0.023098536874261423 * Y50 + 0.0632593086610217 * Z50;
  const Y65 = -0.028369706963208136 * X50 + 1.0099954580058226 * Y50 + 0.021041398966943008 * Z50;
  const Z65 = 0.012314001688319899 * X50 - 0.020507696433477912 * Y50 + 1.3303659366080753 * Z50;

  // D65 XYZ -> Linear sRGB
  const r_lin = 3.2409699419045213 * X65 - 1.5373831775700935 * Y65 - 0.4986107602930033 * Z65;
  const g_lin = -0.9692436362808798 * X65 + 1.8759675015077206 * Y65 + 0.04155505740717561 * Z65;
  const b_lin = 0.05563007969699361 * X65 - 0.20397695888897657 * Y65 + 1.0569715142428786 * Z65;

  return formatRgbOutput(
    linearSrgbChannelToSrgb(r_lin),
    linearSrgbChannelToSrgb(g_lin),
    linearSrgbChannelToSrgb(b_lin),
    alpha
  );
}

export function labToRgb(str: string): string {
  try {
    const parsed = parseColorArgs(str);
    if (!parsed) return '#000000';
    const [lStr, aStr, bStr] = parsed.tokens;
    const L = lStr.toLowerCase() === 'none' ? 0 : lStr.endsWith('%') ? parseFloat(lStr) : parseFloat(lStr);
    const a = aStr.toLowerCase() === 'none' ? 0 : aStr.endsWith('%') ? (parseFloat(aStr) / 100) * 125 : parseFloat(aStr);
    const b = bStr.toLowerCase() === 'none' ? 0 : bStr.endsWith('%') ? (parseFloat(bStr) / 100) * 125 : parseFloat(bStr);
    return cieLabValuesToSrgb(isNaN(L) ? 0 : L, isNaN(a) ? 0 : a, isNaN(b) ? 0 : b, parsed.alpha);
  } catch {
    return '#000000';
  }
}

export function lchToRgb(str: string): string {
  try {
    const parsed = parseColorArgs(str);
    if (!parsed) return '#000000';
    const [lStr, cStr, hStr] = parsed.tokens;
    const L = lStr.toLowerCase() === 'none' ? 0 : parseFloat(lStr);
    const C = cStr.toLowerCase() === 'none' ? 0 : cStr.endsWith('%') ? (parseFloat(cStr) / 100) * 150 : parseFloat(cStr);
    const H = parseHueDegrees(hStr);
    const hRad = (H * Math.PI) / 180;
    return cieLabValuesToSrgb(
      isNaN(L) ? 0 : L,
      (isNaN(C) ? 0 : C) * Math.cos(hRad),
      (isNaN(C) ? 0 : C) * Math.sin(hRad),
      parsed.alpha
    );
  } catch {
    return '#000000';
  }
}

/**
 * Parses CSS Color 4 `color(colorspace r g b [/ a])` expressions (e.g. srgb, srgb-linear, display-p3).
 */
export function colorFuncToRgb(str: string): string {
  try {
    const trimmed = str.trim();
    const openParen = trimmed.indexOf('(');
    const closeParen = trimmed.lastIndexOf(')');
    if (openParen === -1 || closeParen === -1) return '#000000';
    const inner = trimmed.slice(openParen + 1, closeParen).trim();
    const [mainPart, alphaPart] = inner.split('/').map((s) => s.trim());
    const tokens = mainPart.split(/[\s,]+/).filter(Boolean);
    if (tokens.length < 4) return '#000000';

    const space = tokens[0].toLowerCase();
    const parseVal = (t: string) => {
      if (!t || t.toLowerCase() === 'none') return 0;
      const v = t.endsWith('%') ? parseFloat(t) / 100 : parseFloat(t);
      return isNaN(v) ? 0 : v;
    };

    const c1 = parseVal(tokens[1]);
    const c2 = parseVal(tokens[2]);
    const c3 = parseVal(tokens[3]);
    let alpha = 1;
    if (alphaPart) {
      alpha = alphaPart.toLowerCase() === 'none' ? 0 : parseVal(alphaPart);
    }

    if (space === 'srgb-linear') {
      return formatRgbOutput(
        linearSrgbChannelToSrgb(c1),
        linearSrgbChannelToSrgb(c2),
        linearSrgbChannelToSrgb(c3),
        alpha
      );
    }

    // srgb or fallback wide-gamut clamp
    return formatRgbOutput(c1 * 255, c2 * 255, c3 * 255, alpha);
  } catch {
    return '#000000';
  }
}

let canvasHelper: HTMLCanvasElement | null = null;
let ctxHelper: CanvasRenderingContext2D | null = null;

function resolveViaCanvas2d(colorStr: string): string | null {
  try {
    if (typeof document === 'undefined') return null;
    if (!canvasHelper) {
      canvasHelper = document.createElement('canvas');
      canvasHelper.width = 1;
      canvasHelper.height = 1;
      ctxHelper = canvasHelper.getContext('2d');
    }
    if (!ctxHelper) return null;

    // Sentinel value to detect rejected / unparsed CSS color strings
    const sentinel = '#010203';
    ctxHelper.fillStyle = sentinel;
    ctxHelper.fillStyle = colorStr;
    const res = ctxHelper.fillStyle;
    if (!res || res === sentinel) return null;

    const lowerRes = res.toLowerCase();
    if (lowerRes.startsWith('color(')) {
      return colorFuncToRgb(res);
    }
    if (hasUnsupportedColor(res)) {
      return null;
    }
    if (lowerRes.startsWith('#') || lowerRes.startsWith('rgb')) {
      return res;
    }
    return null;
  } catch {
    return null;
  }
}

function splitTopLevelCommas(str: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    else if (ch === ',' && depth === 0) {
      parts.push(str.slice(start, i).trim());
      start = i + 1;
    }
  }
  parts.push(str.slice(start).trim());
  return parts;
}

function parseRgbComponents(rgbStr: string): [number, number, number, number] | null {
  const resolved = resolveViaCanvas2d(rgbStr) || rgbStr;
  const trimmed = resolved.trim();
  if (trimmed.toLowerCase() === 'transparent') {
    return [0, 0, 0, 0];
  }
  if (trimmed.startsWith('#')) {
    const hex = trimmed.slice(1);
    if (hex.length === 3 || hex.length === 4) {
      const r = parseInt(hex[0] + hex[0], 16);
      const g = parseInt(hex[1] + hex[1], 16);
      const b = parseInt(hex[2] + hex[2], 16);
      const a = hex.length === 4 ? parseInt(hex[3] + hex[3], 16) / 255 : 1;
      return [r, g, b, a];
    }
    if (hex.length === 6 || hex.length === 8) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
      return [r, g, b, a];
    }
  }
  const m = trimmed.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i);
  if (m) {
    return [
      parseFloat(m[1]),
      parseFloat(m[2]),
      parseFloat(m[3]),
      m[4] !== undefined ? parseFloat(m[4]) : 1,
    ];
  }
  return null;
}

function parseColorMixArg(arg: string): { color: string; pct: number | null } {
  const trimmed = arg.trim();
  const matchPctStart = trimmed.match(/^(\d+(?:\.\d+)?%)\s+(.+)$/);
  if (matchPctStart) {
    return { pct: parseFloat(matchPctStart[1]), color: matchPctStart[2].trim() };
  }
  const matchPctEnd = trimmed.match(/^(.+?)\s+(\d+(?:\.\d+)?%)$/);
  if (matchPctEnd) {
    return { color: matchPctEnd[1].trim(), pct: parseFloat(matchPctEnd[2]) };
  }
  return { color: trimmed, pct: null };
}

function colorMixToRgb(str: string): string {
  const normalizedStr = str.replace(/__CM_SRGB__/g, 'in srgb');

  // First try native browser resolution if there are no unresolved var(...) references
  if (!/\bvar\s*\(/i.test(normalizedStr)) {
    const nativeRes = resolveViaCanvas2d(normalizedStr);
    if (nativeRes) return nativeRes;
  }

  try {
    const openParen = normalizedStr.indexOf('(');
    const closeParen = normalizedStr.lastIndexOf(')');
    if (openParen === -1 || closeParen === -1) return normalizedStr;
    const inner = normalizedStr.slice(openParen + 1, closeParen).trim();
    const parts = splitTopLevelCommas(inner);
    if (parts.length < 3) return normalizedStr;

    // If any argument uses var(), keep valid `color-mix(in srgb, ...)` in stylesheet rules
    // so browser getComputedStyle resolves it to standard rgb/rgba instead of oklab()
    if (/\bvar\s*\(/i.test(inner)) {
      const normalizedSpace = parts[0].replace(/\b(oklab|oklch|lab|lch)\b/gi, 'srgb');
      const sanitizedC1 = sanitizeCssString(parts[1]);
      const sanitizedC2 = sanitizeCssString(parts[2]);
      return `color-mix(${normalizedSpace}, ${sanitizedC1}, ${sanitizedC2})`;
    }

    const a1 = parseColorMixArg(sanitizeCssString(parts[1]));
    const a2 = parseColorMixArg(sanitizeCssString(parts[2]));

    let p1 = a1.pct;
    let p2 = a2.pct;
    if (p1 === null && p2 === null) {
      p1 = 50;
      p2 = 50;
    } else if (p1 !== null && p2 === null) {
      p2 = 100 - p1;
    } else if (p1 === null && p2 !== null) {
      p1 = 100 - p2;
    }

    const total = (p1 || 0) + (p2 || 0);
    if (total <= 0) return 'transparent';
    const w1 = (p1 || 0) / total;
    const w2 = (p2 || 0) / total;

    const rgba1 = parseRgbComponents(a1.color);
    const rgba2 = parseRgbComponents(a2.color);
    if (!rgba1 || !rgba2) return 'transparent';

    const outA = rgba1[3] * w1 + rgba2[3] * w2;
    if (outA <= 0.001) return 'rgba(0, 0, 0, 0)';

    const r = (rgba1[0] * rgba1[3] * w1 + rgba2[0] * rgba2[3] * w2) / outA;
    const g = (rgba1[1] * rgba1[3] * w1 + rgba2[1] * rgba2[3] * w2) / outA;
    const b = (rgba1[2] * rgba1[3] * w1 + rgba2[2] * rgba2[3] * w2) / outA;

    return formatRgbOutput(r, g, b, outA);
  } catch {
    return 'transparent';
  }
}

/**
 * Converts any CSS color expression (oklab, oklch, lab, lch, color(), color-mix)
 * to standard html2canvas-supported rgb()/rgba()/hex.
 */
export function convertCssColorToRgb(colorStr: string): string {
  if (!colorStr || typeof colorStr !== 'string') return colorStr;
  if (!hasUnsupportedColor(colorStr) && !colorStr.includes('__CM_SRGB__')) return colorStr;

  const trimmed = colorStr.trim();
  const lower = trimmed.toLowerCase();

  if (lower.startsWith('color-mix(')) {
    return colorMixToRgb(trimmed);
  }

  // Try native browser Canvas 2D conversion first (most accurate)
  if (!/\bvar\s*\(/i.test(trimmed)) {
    const nativeRes = resolveViaCanvas2d(trimmed);
    if (nativeRes) return nativeRes;
  }

  if (lower.startsWith('oklab(')) return oklabToRgb(trimmed);
  if (lower.startsWith('oklch(')) return oklchToRgb(trimmed);
  if (lower.startsWith('lab(')) return labToRgb(trimmed);
  if (lower.startsWith('lch(')) return lchToRgb(trimmed);
  if (lower.startsWith('color(')) return colorFuncToRgb(trimmed);

  return '#000000';
}

const COLOR_FUNC_PREFIXES = ['color-mix(', 'oklab(', 'oklch(', 'light-dark(', 'lab(', 'lch(', 'color('];

/**
 * Replaces all occurrences of unsupported CSS Color 4 expressions (`oklab(...)`,
 * `oklch(...)`, `lab(...)`, `lch(...)`, `color(...)`, `color-mix(...)`, and gradient
 * `in oklab`/`in oklch` space hints) inside a CSS string with supported rgb()/rgba().
 */
export function sanitizeCssString(cssText: string): string {
  if (!cssText || typeof cssText !== 'string' || !hasUnsupportedColor(cssText)) {
    return cssText;
  }

  // 1. Temporarily protect color-mix(in ..., ) interpolation slot so gradient cleanup doesn't strip it
  let working = cssText.replace(
    /color-mix\(\s*in\s+(?:oklab|oklch|lab|lch|srgb(?:-linear)?|display-p3|a98-rgb|prophoto-rgb|rec2020|xyz(?:-d50|-d65)?)(?:\s+(?:shorter|longer|increasing|decreasing)\s+hue)?\s*,/gi,
    'color-mix(__CM_SRGB__,'
  );

  // 2. Strip CSS Color 4 gradient interpolation space hints (`linear-gradient(to right in oklab, ...)` or `linear-gradient(in oklab, ...)`)
  working = working.replace(
    /(\(\s*)in\s+(?:oklab|oklch|lab|lch|srgb(?:-linear)?|display-p3|a98-rgb|prophoto-rgb|rec2020|xyz(?:-d50|-d65)?|hsl|hwb)(?:\s+(?:shorter|longer|increasing|decreasing)\s+hue)?\s*,\s*/gi,
    '$1'
  );
  working = working.replace(
    /\s+in\s+(?:oklab|oklch|lab|lch|srgb(?:-linear)?|display-p3|a98-rgb|prophoto-rgb|rec2020|xyz(?:-d50|-d65)?|hsl|hwb)(?:\s+(?:shorter|longer|increasing|decreasing)\s+hue)?(?=\s*(?:,|;|\}|$))/gi,
    ''
  );

  if (!hasUnsupportedColor(working) && !working.includes('__CM_SRGB__')) {
    return working;
  }

  let result = '';
  let i = 0;
  const lower = working.toLowerCase();

  while (i < working.length) {
    let nextIdx = -1;
    let matchedPrefix = '';

    for (const prefix of COLOR_FUNC_PREFIXES) {
      let searchFrom = i;
      while (searchFrom < working.length) {
        const idx = lower.indexOf(prefix, searchFrom);
        if (idx === -1) break;

        // Ensure word boundary for short names (`lab(`, `lch(`, `color(`) so we don't match `oklab(` / `background-color(`
        if (idx > 0 && /[a-z0-9_-]/i.test(lower[idx - 1])) {
          searchFrom = idx + 1;
          continue;
        }
        if (nextIdx === -1 || idx < nextIdx) {
          nextIdx = idx;
          matchedPrefix = prefix;
        }
        break;
      }
    }

    if (nextIdx === -1) {
      result += working.slice(i);
      break;
    }

    result += working.slice(i, nextIdx);

    // Find matching closing parenthesis accounting for nested parentheses
    const openParenOffset = nextIdx + matchedPrefix.length - 1;
    let depth = 0;
    let endIdx = -1;
    for (let j = openParenOffset; j < working.length; j++) {
      if (working[j] === '(') depth++;
      else if (working[j] === ')') {
        depth--;
        if (depth === 0) {
          endIdx = j;
          break;
        }
      }
    }

    if (endIdx !== -1) {
      const expr = working.slice(nextIdx, endIdx + 1);
      if (matchedPrefix === 'light-dark(') {
        const inner = expr.slice('light-dark('.length, -1);
        const parts = splitTopLevelCommas(inner);
        result += sanitizeCssString(parts[0] || '#0f172a');
      } else {
        result += convertCssColorToRgb(expr);
      }
      i = endIdx + 1;
    } else {
      result += working.slice(nextIdx);
      break;
    }
  }

  return result.replace(/__CM_SRGB__/g, 'in srgb');
}

const COLOR_PROPS = [
  'color',
  'background-color',
  'background-image',
  'background',
  'border-color',
  'border-top-color',
  'border-right-color',
  'border-bottom-color',
  'border-left-color',
  'outline-color',
  'text-decoration-color',
  'text-emphasis-color',
  'caret-color',
  'column-rule-color',
  'box-shadow',
  'text-shadow',
  'fill',
  'stroke',
  'stop-color',
  'flood-color',
  'lighting-color',
];

/**
 * Full Tailwind CSS v4 standard sRGB hex color overrides + embedded offline fonts.
 * Prevents Tailwind CSS v4 `@theme` colors from defaulting to oklch() / oklab().
 */
const TAILWIND_COLOR_OVERRIDES = `
@font-face {
  font-family: 'SolaimanLipi';
  src: url('/fonts/SolaimanLipi.ttf') format('truetype');
  font-weight: normal;
  font-style: normal;
  font-display: block;
}
@font-face {
  font-family: 'SolaimanLipi';
  src: url('/fonts/SolaimanLipi.ttf') format('truetype');
  font-weight: bold;
  font-style: normal;
  font-display: block;
}
@font-face {
  font-family: 'Amiri';
  src: url('/fonts/Amiri.ttf') format('truetype');
  font-weight: normal;
  font-style: normal;
  font-display: block;
}
@font-face {
  font-family: 'Runethia';
  src: url('/fonts/Runethia.otf') format('opentype');
  font-weight: normal;
  font-style: normal;
  font-display: block;
}
@font-face {
  font-family: 'KiRagKorlaMatra';
  src: url('/fonts/FL-Rag-Korla-Matra-Regular.ttf') format('truetype');
  font-weight: normal;
  font-style: normal;
  font-display: block;
}
@font-face {
  font-family: 'FL Rag Korla Matra Unicode';
  src: url('/fonts/FL-Rag-Korla-Matra-Regular.ttf') format('truetype');
  font-weight: normal;
  font-style: normal;
  font-display: block;
}
@font-face {
  font-family: 'SutonnySushreeMJ';
  src: url('/fonts/SutonnySushreeOMJ.ttf') format('truetype');
  font-weight: normal;
  font-style: normal;
  font-display: block;
}
:root, [data-theme], * {
  --color-slate-50: #f8fafc !important;
  --color-slate-100: #f1f5f9 !important;
  --color-slate-200: #e2e8f0 !important;
  --color-slate-300: #cbd5e1 !important;
  --color-slate-400: #94a3b8 !important;
  --color-slate-500: #64748b !important;
  --color-slate-600: #475569 !important;
  --color-slate-700: #334155 !important;
  --color-slate-800: #1e293b !important;
  --color-slate-900: #0f172a !important;
  --color-slate-950: #020617 !important;
  --color-gray-50: #f9fafb !important;
  --color-gray-100: #f3f4f6 !important;
  --color-gray-200: #e5e7eb !important;
  --color-gray-300: #d1d5db !important;
  --color-gray-400: #9ca3af !important;
  --color-gray-500: #6b7280 !important;
  --color-gray-600: #4b5563 !important;
  --color-gray-700: #374151 !important;
  --color-gray-800: #1f2937 !important;
  --color-gray-900: #111827 !important;
  --color-gray-950: #030712 !important;
  --color-zinc-50: #fafafa !important;
  --color-zinc-100: #f4f4f5 !important;
  --color-zinc-200: #e4e4e7 !important;
  --color-zinc-300: #d4d4d8 !important;
  --color-zinc-400: #a1a1aa !important;
  --color-zinc-500: #71717a !important;
  --color-zinc-600: #52525b !important;
  --color-zinc-700: #3f3f46 !important;
  --color-zinc-800: #27272a !important;
  --color-zinc-900: #18181b !important;
  --color-zinc-950: #09090b !important;
  --color-neutral-50: #fafafa !important;
  --color-neutral-100: #f5f5f5 !important;
  --color-neutral-200: #e5e5e5 !important;
  --color-neutral-300: #d4d4d4 !important;
  --color-neutral-400: #a3a3a3 !important;
  --color-neutral-500: #737373 !important;
  --color-neutral-600: #525252 !important;
  --color-neutral-700: #404040 !important;
  --color-neutral-800: #262626 !important;
  --color-neutral-900: #171717 !important;
  --color-neutral-950: #0a0a0a !important;
  --color-red-50: #fef2f2 !important;
  --color-red-100: #fee2e2 !important;
  --color-red-200: #fecaca !important;
  --color-red-500: #ef4444 !important;
  --color-red-600: #dc2626 !important;
  --color-red-700: #b91c1c !important;
  --color-red-800: #991b1b !important;
  --color-red-900: #7f1d1d !important;
  --color-orange-50: #fff7ed !important;
  --color-orange-100: #ffedd5 !important;
  --color-orange-500: #f97316 !important;
  --color-orange-600: #ea580c !important;
  --color-orange-700: #c2410c !important;
  --color-amber-50: #fffbeb !important;
  --color-amber-100: #fef3c7 !important;
  --color-amber-200: #fde68a !important;
  --color-amber-300: #fcd34d !important;
  --color-amber-400: #fbbf24 !important;
  --color-amber-500: #f59e0b !important;
  --color-amber-600: #d97706 !important;
  --color-amber-700: #b45309 !important;
  --color-amber-800: #92400e !important;
  --color-amber-900: #78350f !important;
  --color-amber-950: #451a03 !important;
  --color-yellow-50: #fefce8 !important;
  --color-yellow-100: #fef9c3 !important;
  --color-yellow-200: #fef08a !important;
  --color-yellow-400: #facc15 !important;
  --color-yellow-500: #eab308 !important;
  --color-yellow-600: #ca8a04 !important;
  --color-green-50: #f0fdf4 !important;
  --color-green-100: #dcfce7 !important;
  --color-green-500: #22c55e !important;
  --color-green-600: #16a34a !important;
  --color-green-700: #15803d !important;
  --color-green-800: #166534 !important;
  --color-emerald-50: #ecfdf5 !important;
  --color-emerald-100: #d1fae5 !important;
  --color-emerald-200: #a7f3d0 !important;
  --color-emerald-300: #6ee7b7 !important;
  --color-emerald-400: #34d399 !important;
  --color-emerald-500: #10b981 !important;
  --color-emerald-600: #059669 !important;
  --color-emerald-700: #047857 !important;
  --color-emerald-800: #065f46 !important;
  --color-emerald-900: #064e3b !important;
  --color-emerald-950: #022c22 !important;
  --color-teal-50: #f0fdfa !important;
  --color-teal-100: #ccfbf1 !important;
  --color-teal-500: #14b8a6 !important;
  --color-teal-600: #0d9488 !important;
  --color-teal-700: #0f766e !important;
  --color-teal-800: #115e59 !important;
  --color-cyan-50: #ecfeff !important;
  --color-cyan-100: #cffafe !important;
  --color-cyan-500: #06b6d4 !important;
  --color-cyan-600: #0891b2 !important;
  --color-sky-50: #f0f9ff !important;
  --color-sky-100: #e0f2fe !important;
  --color-sky-500: #0ea5e9 !important;
  --color-sky-600: #0284c7 !important;
  --color-blue-50: #eff6ff !important;
  --color-blue-100: #dbeafe !important;
  --color-blue-200: #bfdbfe !important;
  --color-blue-300: #93c5fd !important;
  --color-blue-400: #60a5fa !important;
  --color-blue-500: #3b82f6 !important;
  --color-blue-600: #2563eb !important;
  --color-blue-700: #1d4ed8 !important;
  --color-blue-800: #1e40af !important;
  --color-blue-900: #1e3a8a !important;
  --color-blue-950: #172554 !important;
  --color-indigo-50: #eef2ff !important;
  --color-indigo-100: #e0e7ff !important;
  --color-indigo-200: #c7d2fe !important;
  --color-indigo-500: #6366f1 !important;
  --color-indigo-600: #4f46e5 !important;
  --color-indigo-700: #4338ca !important;
  --color-indigo-800: #3730a3 !important;
  --color-indigo-900: #312e81 !important;
  --color-purple-50: #faf5ff !important;
  --color-purple-100: #f3e8ff !important;
  --color-purple-600: #9333ea !important;
  --color-purple-700: #7e22ce !important;
  --color-rose-50: #fff1f2 !important;
  --color-rose-100: #ffe4e6 !important;
  --color-rose-200: #fecdd3 !important;
  --color-rose-300: #fda4af !important;
  --color-rose-400: #fb7185 !important;
  --color-rose-500: #f43f5e !important;
  --color-rose-600: #e11d48 !important;
  --color-rose-700: #be123c !important;
  --color-rose-800: #9f1239 !important;
  --color-rose-900: #881337 !important;
  --color-white: #ffffff !important;
  --color-black: #000000 !important;
}
`;

/**
 * Comprehensive DOM & Stylesheet sanitizer called inside html2canvas `onclone`.
 * Converts all oklch, oklab, color-mix, lab, lch, and `in oklab` gradient styles
 * inside stylesheets and element styles in the cloned document so html2canvas never
 * encounters an unsupported color function.
 */
export function sanitizeClonedDocumentForPdf(clonedDoc: Document, clonedTarget?: HTMLElement): void {
  try {
    let consolidatedSanitizedCss = '';

    // 1. Sanitize all <style> tags directly inside clonedDoc
    const styleTags = Array.from(clonedDoc.querySelectorAll('style'));
    styleTags.forEach((styleTag) => {
      try {
        if (styleTag.textContent) {
          styleTag.textContent = sanitizeCssString(styleTag.textContent);
        }
      } catch (err) {
        console.warn('Failed to sanitize style tag textContent:', err);
      }
    });

    // 2. Collect and sanitize rules from external <link> stylesheets (or non-inline sheets)
    if (typeof window !== 'undefined' && window.document?.styleSheets) {
      Array.from(window.document.styleSheets).forEach((sheet) => {
        try {
          const ownerNode = sheet.ownerNode as Element | null;
          // Skip <style> tags that already had textContent sanitized above
          if (ownerNode && ownerNode.tagName === 'STYLE' && ownerNode.textContent) {
            return;
          }
          const rules = sheet.cssRules || [];
          for (let i = 0; i < rules.length; i++) {
            const ruleText = rules[i]?.cssText;
            if (ruleText) {
              consolidatedSanitizedCss += sanitizeCssString(ruleText) + '\n';
            }
          }
        } catch {
          // Cross-origin stylesheet access restriction ignored
        }
      });
    }

    // 3. Remove external <link rel="stylesheet"> elements from clonedDoc so html2canvas
    // will never fetch raw external CSS files containing un-sanitized oklch/oklab/color-mix
    const linkTags = Array.from(clonedDoc.querySelectorAll('link[rel="stylesheet"]'));
    linkTags.forEach((link) => {
      try {
        link.remove();
      } catch {
        // Continue
      }
    });

    // 4. Inject consolidated sanitized stylesheet and Tailwind sRGB variable overrides
    try {
      const overrideTag = clonedDoc.createElement('style');
      overrideTag.type = 'text/css';
      overrideTag.id = 'html2canvas-pdf-color-overrides';
      overrideTag.textContent = TAILWIND_COLOR_OVERRIDES + '\n' + consolidatedSanitizedCss;
      clonedDoc.head?.appendChild(overrideTag);
    } catch (injectErr) {
      console.warn('Failed to inject color overrides style tag:', injectErr);
    }

    // 5. Clean standard background and text color on document root and body
    if (clonedDoc.documentElement) {
      clonedDoc.documentElement.style.backgroundColor = '#ffffff';
      clonedDoc.documentElement.style.color = '#0f172a';
    }
    if (clonedDoc.body) {
      clonedDoc.body.style.backgroundColor = '#ffffff';
      clonedDoc.body.style.color = '#0f172a';
      clonedDoc.body.style.overflow = 'visible';
    }

    // 6. Scan ALL elements in clonedDoc (including ancestors, siblings, target, and children):
    // Read computed styles, convert any unsupported color function (oklab, oklch, color-mix, in oklab, etc.),
    // and freeze into inline styles with !important.
    const allDocElements = Array.from(clonedDoc.querySelectorAll('*'));
    const elementsToScan = clonedTarget
      ? Array.from(new Set([...allDocElements, clonedTarget]))
      : allDocElements;

    const compWin = clonedDoc.defaultView || (typeof window !== 'undefined' ? window : null);

    elementsToScan.forEach((el) => {
      const htmlEl = el as HTMLElement;
      try {
        if (htmlEl.style && htmlEl.style.cssText && hasUnsupportedColor(htmlEl.style.cssText)) {
          htmlEl.style.cssText = sanitizeCssString(htmlEl.style.cssText);
        }

        const styleAttr = htmlEl.getAttribute?.('style');
        if (styleAttr && hasUnsupportedColor(styleAttr)) {
          htmlEl.setAttribute('style', sanitizeCssString(styleAttr));
        }

        // Sanitize SVG presentation attributes if present
        ['fill', 'stroke', 'stop-color', 'flood-color', 'lighting-color'].forEach((attr) => {
          const attrVal = htmlEl.getAttribute?.(attr);
          if (attrVal && hasUnsupportedColor(attrVal)) {
            htmlEl.setAttribute(attr, sanitizeCssString(attrVal));
          }
        });

        // Sanitize inline CSS properties & Tailwind custom properties (--tw-*)
        if (htmlEl.style && htmlEl.style.length > 0) {
          for (let k = 0; k < htmlEl.style.length; k++) {
            const propName = htmlEl.style[k];
            const rawVal = htmlEl.style.getPropertyValue(propName);
            if (rawVal && hasUnsupportedColor(rawVal)) {
              htmlEl.style.setProperty(
                propName,
                sanitizeCssString(rawVal),
                htmlEl.style.getPropertyPriority(propName)
              );
            }
          }
        }

        // Query computed styles and freeze any unsupported color value into inline style
        const comp = compWin?.getComputedStyle(htmlEl);
        if (comp) {
          for (const prop of COLOR_PROPS) {
            const val = comp.getPropertyValue(prop);
            if (val && hasUnsupportedColor(val)) {
              const convertedVal = sanitizeCssString(val);
              if (!hasUnsupportedColor(convertedVal)) {
                htmlEl.style.setProperty(prop, convertedVal, 'important');
              } else if (prop === 'background-image' || prop === 'background') {
                htmlEl.style.setProperty(prop, 'none', 'important');
              } else if (prop === 'box-shadow' || prop === 'text-shadow') {
                htmlEl.style.setProperty(prop, 'none', 'important');
              } else {
                htmlEl.style.setProperty(prop, '#0f172a', 'important');
              }
            }
          }
        }
      } catch {
        // Ignore single element errors
      }
    });
  } catch (globalErr) {
    console.error('Error during PDF document sanitization:', globalErr);
  }
}

/**
 * Calculates a safe html2canvas scale factor so mobile devices (iOS Safari / Android)
 * never exceed the maximum canvas memory limit (~16.7MP) on tall documents.
 */
export function getSafeHtml2CanvasScale(element: HTMLElement, desiredScale = 2): number {
  const width = Math.max(element.scrollWidth || element.offsetWidth || 794, 794);
  const height = Math.max(element.scrollHeight || element.offsetHeight || 1123, 1123);
  const maxPixels = 12_000_000; // Safe margin below iOS 16.7MP limit
  const maxScaleForHeight = Math.sqrt(maxPixels / (width * height));
  return Math.max(1.25, Math.min(desiredScale, maxScaleForHeight));
}

/**
 * Detects mobile/tablet browsers accurately (including iPadOS desktop-UA).
 */
export function isMobileOrTabletBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isTouchMac = navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1;
  return isTouchMac || /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(ua);
}

/**
 * Triggers a reliable PDF file download across Desktop (Windows/Mac/Linux) and Mobile
 * (Android Chrome, WebViews, iPhone/iPad Safari) without calling window.open().
 */
export function downloadJsPdfReliably(pdf: jsPDF, rawFileName: string): void {
  const safeFileName = rawFileName.replace(/[/\\?%*:|"<>]/g, '_');
  const isMobile = isMobileOrTabletBrowser();

  const triggerBlobDownload = () => {
    const arrayBuffer = pdf.output('arraybuffer');
    const pdfBlob = new Blob([arrayBuffer], { type: 'application/pdf' });
    const blobUrl = URL.createObjectURL(pdfBlob);

    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = safeFileName;
    link.rel = 'noopener noreferrer';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();

    // Keep object URL alive for 30s so slow mobile download managers never fail mid-stream
    setTimeout(() => {
      try {
        if (document.body.contains(link)) {
          document.body.removeChild(link);
        }
        URL.revokeObjectURL(blobUrl);
      } catch {
        // Ignore cleanup errors
      }
    }, 30000);
  };

  if (isMobile) {
    try {
      triggerBlobDownload();
      return;
    } catch (mobileErr) {
      console.warn('Mobile Blob PDF download failed, falling back to pdf.save():', mobileErr);
      pdf.save(safeFileName);
      return;
    }
  }

  // Desktop: Native pdf.save() with Blob fallback
  try {
    pdf.save(safeFileName);
  } catch (desktopErr) {
    console.warn('Desktop pdf.save() failed, falling back to Blob download:', desktopErr);
    triggerBlobDownload();
  }
}
