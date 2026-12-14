import { parseMxScalar, splitMxTableRow, isMxSeparatorRow } from './mx-table';

export interface VssMeta {
  name: string;
  version: string;
  fields: Record<string, string>;
}

export interface VssTokenRow {
  token: string;
  light: string;
  dark: string;
  role: string;
}

export interface VssSurfaceRow {
  name: string;
  blur: string;
  background: string;
  border: string;
  shadow: string;
  radius: string;
  hover?: string;
  active?: string;
}

export interface VssFxRule {
  id: string;
  props: Record<string, any>;
}

export interface ParsedVss {
  meta: VssMeta;
  tokens: VssTokenRow[];
  surfaces: VssSurfaceRow[];
  tailwindTokens: Record<string, string>;
  fxRules: Record<string, VssFxRule>;
  errors: string[];
}

export interface CompileVssOptions {
  tailwindV4?: boolean;
  includeBaseCanvas?: boolean;
}

function normalizeModelName(headingLine: string): string {
  const parts = headingLine.replace(/^#+\s*/, '').split('|');
  return (parts[1] || '').replace(/@model\b/i, '').trim();
}

/**
 * Parses a `.vss` (Visual Style Script) file combining `.mx` design token / surface
 * tables with `.fx` declarative interaction rules. Zero `eval()` by construction.
 */
export function parseVss(source: string, fileLabel = 'styles.vss'): ParsedVss {
  const lines = (source || '').split(/\r?\n/);
  const meta: VssMeta = { name: 'vss', version: '1.0', fields: {} };
  const tokens: VssTokenRow[] = [];
  const surfaces: VssSurfaceRow[] = [];
  const tailwindTokens: Record<string, string> = {};
  const fxRules: Record<string, VssFxRule> = {};
  const errors: string[] = [];

  let inMeta = false;
  let activeModel = '';
  let activeHeaders: string[] | null = null;
  let activeFx: VssFxRule | null = null;

  const flushTable = () => {
    activeHeaders = null;
  };

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const trimmed = raw.trim();
    const lineNo = i + 1;

    if (!trimmed || trimmed.startsWith('#') && !trimmed.startsWith('##')) {
      if (trimmed.startsWith('##')) {
        // Heading line handled below
      } else {
        if (inMeta && !trimmed) inMeta = false;
        continue;
      }
    }
    if (trimmed.startsWith('//') || trimmed === '---') {
      inMeta = false;
      flushTable();
      continue;
    }

    const vssHeader = trimmed.match(/^@vss\s+([^\s]+)(?:\s+([^\s]+))?/);
    if (vssHeader) {
      meta.name = vssHeader[1];
      if (vssHeader[2]) meta.version = vssHeader[2];
      inMeta = false;
      flushTable();
      continue;
    }

    if (trimmed === '@meta') {
      inMeta = true;
      flushTable();
      continue;
    }

    const fxStart = trimmed.match(/^@fx\s+([a-zA-Z0-9_.-]+)\s*\{$/);
    if (fxStart) {
      inMeta = false;
      flushTable();
      activeFx = { id: fxStart[1], props: {} };
      continue;
    }

    if (activeFx) {
      if (trimmed === '}') {
        fxRules[activeFx.id] = activeFx;
        activeFx = null;
        continue;
      }
      const colonIdx = trimmed.indexOf(':');
      if (colonIdx > 0) {
        const k = trimmed.slice(0, colonIdx).trim();
        const v = trimmed.slice(colonIdx + 1).trim();
        activeFx.props[k] = parseMxScalar(v);
      } else {
        errors.push(`${fileLabel}:${lineNo}: invalid @fx rule line "${trimmed}"`);
      }
      continue;
    }

    if (inMeta) {
      if (trimmed.startsWith('##') || trimmed.startsWith('|') || trimmed.startsWith('@')) {
        inMeta = false;
      } else {
        const cIdx = trimmed.indexOf(':');
        if (cIdx > 0) {
          meta.fields[trimmed.slice(0, cIdx).trim()] = trimmed.slice(cIdx + 1).trim();
        }
        continue;
      }
    }

    if (trimmed.startsWith('##')) {
      flushTable();
      activeModel = normalizeModelName(trimmed);
      continue;
    }

    if (trimmed.startsWith('|')) {
      const cells = splitMxTableRow(trimmed);
      if (!activeHeaders) {
        activeHeaders = cells.map((c) => c.trim());
        continue;
      }
      if (isMxSeparatorRow(cells)) continue;
      if (cells.length !== activeHeaders.length) {
        errors.push(`${fileLabel}:${lineNo}: expected ${activeHeaders.length} columns (${activeHeaders.join(', ')}), got ${cells.length}`);
        continue;
      }
      const row: Record<string, string> = {};
      activeHeaders.forEach((h, idx) => {
        row[h] = cells[idx] ?? '';
      });

      if (activeModel === 'VssTokenTable') {
        tokens.push({
          token: row.token || '',
          light: row.light || '',
          dark: row.dark || '',
          role: row.role || '',
        });
      } else if (activeModel === 'VssSurfaceTable') {
        surfaces.push({
          name: row.name || '',
          blur: row.blur || 'none',
          background: row.background || '',
          border: row.border || '',
          shadow: row.shadow || '',
          radius: row.radius || '20px',
          hover: row.hover || '',
          active: row.active || '',
        });
      } else if (activeModel === 'VssTailwindTheme') {
        if (row.themeVar && row.value) {
          tailwindTokens[row.themeVar] = row.value;
        }
      }
      continue;
    }

    flushTable();
  }

  if (activeFx) {
    errors.push(`${fileLabel}: unclosed @fx block "${activeFx.id}"`);
  }

  return { meta, tokens, surfaces, tailwindTokens, fxRules, errors };
}

function propNum(rule: VssFxRule | undefined, key: string, fallback: number): number {
  const v = rule?.props?.[key];
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? ''));
  return Number.isFinite(n) ? n : fallback;
}

function propStr(rule: VssFxRule | undefined, key: string, fallback: string): string {
  const v = rule?.props?.[key];
  return v !== undefined && v !== null && String(v).trim() !== '' ? String(v).trim() : fallback;
}

/**
 * Compiles parsed `.vss` specs into standard CSS (light/dark tokens, morphism
 * surface classes, pointer-reactive shader vars, spring modals, and optional
 * Tailwind v4 `@theme` bindings).
 */
export function compileVssToCss(sources: Array<string | ParsedVss>, opts: CompileVssOptions = {}): string {
  const parsedList = sources.map((s, idx) => (typeof s === 'string' ? parseVss(s, `source-${idx}.vss`) : s));

  const allTokens: VssTokenRow[] = [];
  const allSurfaces: VssSurfaceRow[] = [];
  const allTwTokens: Record<string, string> = {};
  const mergedFx: Record<string, VssFxRule> = {};

  for (const p of parsedList) {
    if (p.errors.length > 0) {
      throw new Error(`VSS parse failure: ${p.errors.join('; ')}`);
    }
    allTokens.push(...p.tokens);
    allSurfaces.push(...p.surfaces);
    Object.assign(allTwTokens, p.tailwindTokens);
    Object.assign(mergedFx, p.fxRules);
  }

  const lines: string[] = [];
  lines.push('/* Generated by hyperstackhtmx src/vss-compiler.ts — zero-eval .vss stylesheet */');

  // 1. Optional Tailwind v4 @theme block
  const twEntries = Object.entries(allTwTokens);
  if (opts.tailwindV4 !== false && twEntries.length > 0) {
    lines.push('');
    lines.push('@theme {');
    for (const [k, v] of twEntries) {
      lines.push(`  ${k}: ${v};`);
    }
    lines.push('}');
  }

  // 2. Adaptive Light / System Dark / Explicit Data-Theme CSS variables
  if (allTokens.length > 0) {
    lines.push('');
    lines.push(':root {');
    for (const t of allTokens) {
      if (t.token && t.light) lines.push(`  ${t.token}: ${t.light};`);
    }
    lines.push('}');

    const darkTokens = allTokens.filter((t) => t.token && t.dark);
    if (darkTokens.length > 0) {
      lines.push('');
      lines.push('@media (prefers-color-scheme: dark) {');
      lines.push('  :root:not([data-theme="light"]) {');
      for (const t of darkTokens) {
        lines.push(`    ${t.token}: ${t.dark};`);
      }
      lines.push('  }');
      lines.push('}');

      lines.push('');
      lines.push(':root[data-theme="dark"], [data-vss-theme="dark"] {');
      for (const t of darkTokens) {
        lines.push(`  ${t.token}: ${t.dark};`);
      }
      lines.push('}');

      lines.push('');
      lines.push(':root[data-theme="light"], [data-vss-theme="light"] {');
      for (const t of allTokens) {
        if (t.token && t.light) lines.push(`  ${t.token}: ${t.light};`);
      }
      lines.push('}');
    }
  }

  // 3. Components & Surface Morphism Layer
  const auroraFx = mergedFx['surface.aurora-mesh'];
  const spotFx = mergedFx['interaction.spotlight'];
  const rippleFx = mergedFx['interaction.ripple'];
  const sheetFx = mergedFx['modal.spring-sheet'];
  const pulseFx = mergedFx['alert.pulse-ring'];

  lines.push('');
  lines.push('@layer components {');

  if (opts.includeBaseCanvas !== false) {
    const blurPx = propNum(auroraFx, 'blurPx', 36);
    const orbOpacity = propNum(auroraFx, 'opacity', 0.8);
    const driftSec = propNum(auroraFx, 'driftSec', 22);

    lines.push(`  .vss-canvas {
    position: relative;
    color: var(--vss-tx);
    background: linear-gradient(160deg, var(--vss-bg1), var(--vss-bg2));
    isolation: isolate;
  }
  .vss-aurora {
    position: relative;
    overflow: hidden;
    color: var(--vss-tx);
    background: linear-gradient(160deg, var(--vss-bg1), var(--vss-bg2));
    isolation: isolate;
  }
  .vss-aurora::before,
  .vss-canvas.vss-aurora-fixed::before {
    content: "";
    position: absolute;
    inset: -25%;
    z-index: -1;
    pointer-events: none;
    filter: blur(${blurPx}px);
    opacity: ${orbOpacity};
    background:
      radial-gradient(38% 32% at 22% 24%, var(--vss-o1), transparent 70%),
      radial-gradient(34% 30% at 82% 32%, var(--vss-o2), transparent 70%),
      radial-gradient(44% 38% at 56% 88%, var(--vss-o3), transparent 70%);
  }
  .vss-canvas.vss-aurora-fixed::before {
    position: fixed;
  }
  @media (prefers-reduced-motion: no-preference) {
    .vss-aurora::before,
    .vss-canvas.vss-aurora-fixed::before {
      animation: vss-drift ${driftSec}s ease-in-out infinite alternate;
    }
  }`);
  }

  for (const s of allSurfaces) {
    if (!s.name) continue;
    const cls = `.vss-${s.name}`;
    const props: string[] = [];
    if (s.name === 'tile') {
      props.push('position: relative', 'overflow: hidden');
    }
    if (s.background) props.push(`background: ${s.background}`);
    if (s.blur && s.blur !== 'none') {
      props.push(`-webkit-backdrop-filter: ${s.blur}`, `backdrop-filter: ${s.blur}`);
    }
    if (s.border) props.push(`border: ${s.border}`);
    if (s.shadow) props.push(`box-shadow: ${s.shadow}`);
    if (s.radius) props.push(`border-radius: ${s.radius}`);
    if (s.name === 'tile') {
      props.push(
        'transform: perspective(900px) rotateX(var(--vss-rx, 0deg)) rotateY(var(--vss-ry, 0deg))',
        'transition: transform .15s ease-out, box-shadow .2s ease'
      );
    }
    lines.push(`  ${cls} {\n    ${props.join(';\n    ')};\n  }`);
    if (s.hover) {
      lines.push(`  ${cls}:hover {\n    ${s.hover};\n  }`);
    }
    if (s.active) {
      lines.push(`  ${cls}:active {\n    ${s.active};\n  }`);
    }
  }

  // Spotlight, Ripple, Tabs, Buttons, Inputs, Sheets, Call Accent, Radar Overlay
  const spotSize = propNum(spotFx, 'radiusPx', 130);
  const spotRest = propNum(spotFx, 'restOpacity', 0.45);
  const spotHover = propNum(spotFx, 'hoverOpacity', 0.95);
  const ripDuration = propNum(rippleFx, 'durationMs', 600);
  const ripScale = propNum(rippleFx, 'scaleTo', 14);
  const sheetCurve = propStr(sheetFx, 'easing', 'cubic-bezier(.2,.9,.3,1.15)');
  const sheetDuration = propNum(sheetFx, 'durationMs', 320);
  const pulseDuration = propNum(pulseFx, 'durationSec', 2.4);

  lines.push(`  .vss-spotlight {
    position: relative;
    overflow: hidden;
  }
  .vss-spotlight::before,
  .vss-tile::before {
    content: "";
    position: absolute;
    inset: 0;
    pointer-events: none;
    opacity: ${spotRest};
    transition: opacity .2s ease;
    background: radial-gradient(${spotSize}px ${spotSize}px at var(--vss-mx, 25%) var(--vss-my, 0%), rgba(255,255,255,.52), transparent 62%);
  }
  .vss-spotlight:hover::before,
  .vss-tile:hover::before {
    opacity: ${spotHover};
  }
  .vss-tile-tint-dark, .vss-tile {
    color: #fff;
  }
  .vss-tile:disabled, .vss-tile[disabled] {
    opacity: .35;
    filter: grayscale(.6);
    cursor: not-allowed;
  }
  .vss-icon-badge {
    width: 34px;
    height: 34px;
    border-radius: 12px;
    display: grid;
    place-items: center;
    background: rgba(255,255,255,.22);
    border: 1px solid rgba(255,255,255,.4);
    box-shadow: inset 0 1px 0 rgba(255,255,255,.5);
  }
  .vss-rip {
    position: absolute;
    border-radius: 50%;
    background: rgba(255,255,255,.55);
    width: 20px;
    height: 20px;
    margin: -10px;
    pointer-events: none;
    animation: vss-rip ${ripDuration}ms ease-out forwards;
  }
  .vss-pill-tabs {
    display: inline-flex;
    gap: 4px;
    padding: 4px;
    border-radius: 999px;
    background: var(--vss-gl);
    -webkit-backdrop-filter: blur(22px) saturate(170%);
    backdrop-filter: blur(22px) saturate(170%);
    border: 1px solid var(--vss-bd);
    box-shadow: var(--vss-sh), inset 0 1px 0 var(--vss-hi);
  }
  .vss-tab {
    border: 0;
    background: transparent;
    color: inherit;
    border-radius: 999px;
    padding: 8px 16px;
    min-height: 38px;
    cursor: pointer;
    transition: background .2s, box-shadow .2s;
  }
  .vss-tab[aria-pressed="true"],
  .vss-tab.active {
    background: var(--vss-gl2);
    box-shadow: inset 0 1px 0 var(--vss-hi), 0 2px 8px rgba(0,0,0,.15);
    font-weight: 700;
  }
  .vss-btn {
    border: 1px solid var(--vss-bd);
    background: var(--vss-gl);
    color: var(--vss-tx);
    -webkit-backdrop-filter: blur(12px);
    backdrop-filter: blur(12px);
    border-radius: 14px;
    padding: 10px 16px;
    min-height: 44px;
    cursor: pointer;
    box-shadow: inset 0 1px 0 var(--vss-hi);
    transition: transform .12s, background .2s, box-shadow .2s;
  }
  .vss-btn:hover {
    background: var(--vss-gl2);
  }
  .vss-btn:active {
    transform: scale(.96);
  }
  .vss-btn-pri {
    background: linear-gradient(135deg, var(--vss-a, var(--vss-c, #6366f1)), var(--vss-b, #a855f7));
    color: #fff;
    border-color: rgba(255,255,255,.42);
    font-weight: 700;
    box-shadow: 0 8px 22px -6px var(--vss-a, var(--vss-c, #6366f1)), inset 0 1px 0 rgba(255,255,255,.5);
  }
  .vss-btn-pri:hover {
    filter: brightness(1.06);
  }
  .vss-input {
    width: 100%;
    padding: 12px 14px;
    border-radius: 14px;
    border: 1px solid var(--vss-bd);
    background: var(--vss-gl);
    color: var(--vss-tx);
    box-shadow: inset 0 2px 6px rgba(0,0,0,.12);
    outline: none;
  }
  .vss-input:focus {
    border-color: var(--vss-c, #6366f1);
    box-shadow: inset 0 2px 6px rgba(0,0,0,.12), 0 0 0 3px color-mix(in srgb, var(--vss-c, #6366f1) 30%, transparent);
  }
  .vss-chip {
    border: 1px solid var(--vss-bd);
    background: var(--vss-gl);
    color: var(--vss-tx);
    border-radius: 999px;
    padding: 6px 13px;
    cursor: pointer;
    box-shadow: inset 0 1px 0 var(--vss-hi);
  }
  .vss-dot {
    display: inline-block;
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--c, var(--vss-c, #6366f1));
    box-shadow: 0 0 10px var(--c, var(--vss-c, #6366f1));
  }
  .vss-call-accent {
    position: relative;
    overflow: hidden;
  }
  .vss-call-accent::before {
    content: "";
    position: absolute;
    inset: 0 auto 0 0;
    width: 6px;
    background: var(--c, var(--vss-c, #6366f1));
    box-shadow: 0 0 18px 2px var(--c, var(--vss-c, #6366f1));
  }
  dialog.vss-sheet {
    color: var(--vss-tx);
    border: 1px solid var(--vss-bd);
    border-radius: 28px 28px 0 0;
    width: min(520px, 100%);
    margin: auto auto 0;
    padding: 20px;
    background: var(--vss-gl2);
    -webkit-backdrop-filter: blur(30px) saturate(180%);
    backdrop-filter: blur(30px) saturate(180%);
    box-shadow: var(--vss-sh), inset 0 1px 0 var(--vss-hi);
  }
  dialog.vss-sheet::backdrop {
    background: rgba(5,8,25,.45);
    backdrop-filter: blur(4px);
  }
  dialog.vss-sheet[open] {
    animation: vss-sheet-up ${sheetDuration}ms ${sheetCurve};
  }
  .vss-ring-overlay {
    position: fixed;
    inset: 0;
    z-index: 60;
    display: none;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    gap: 12px;
    padding: calc(24px + env(safe-area-inset-top, 0px)) 22px calc(24px + env(safe-area-inset-bottom, 0px));
    color: #fff;
    text-align: center;
    overflow: hidden;
    background: radial-gradient(120% 90% at 50% 20%, color-mix(in srgb, var(--c, var(--vss-c, #1d4ed8)) 85%, #fff), var(--c, var(--vss-c, #1d4ed8)) 55%, color-mix(in srgb, var(--c, var(--vss-c, #1d4ed8)) 40%, #000));
  }
  .vss-ring-overlay.on {
    display: flex;
  }
  .vss-pr {
    position: absolute;
    left: 50%;
    top: 30%;
    width: 120px;
    height: 120px;
    margin: -60px;
    border-radius: 50%;
    border: 3px solid rgba(255,255,255,.7);
    opacity: 0;
    pointer-events: none;
    animation: vss-pulse-ring ${pulseDuration}s ease-out infinite;
  }
  .vss-pr:nth-child(2) { animation-delay: .8s; }
  .vss-pr:nth-child(3) { animation-delay: 1.6s; }
  .vss-ring-card {
    position: relative;
    width: min(440px, 100%);
    padding: 22px 16px;
    border-radius: 28px;
    background: rgba(255,255,255,.16);
    -webkit-backdrop-filter: blur(18px);
    backdrop-filter: blur(18px);
    border: 1px solid rgba(255,255,255,.4);
    box-shadow: inset 0 1px 0 rgba(255,255,255,.6), 0 20px 50px rgba(0,0,0,.25);
  }
  .vss-toast {
    position: fixed;
    left: 50%;
    bottom: calc(24px + env(safe-area-inset-bottom, 0px));
    padding: 12px 18px;
    border-radius: 999px;
    z-index: 70;
    background: var(--vss-gl2);
    color: var(--vss-tx);
    -webkit-backdrop-filter: blur(22px) saturate(170%);
    backdrop-filter: blur(22px) saturate(170%);
    border: 1px solid var(--vss-bd);
    box-shadow: var(--vss-sh), inset 0 1px 0 var(--vss-hi);
    animation: vss-toast 2.6s forwards;
  }`);

  lines.push('}');

  // 4. Keyframes
  lines.push('');
  lines.push(`@keyframes vss-rip {
  to { transform: scale(${ripScale}); opacity: 0; }
}
@keyframes vss-sheet-up {
  from { transform: translateY(60px); opacity: 0; }
}
@keyframes vss-pulse-ring {
  from { transform: scale(.3); opacity: .9; }
  to { transform: scale(7); opacity: 0; }
}
@keyframes vss-drift {
  to { transform: translate3d(5%, -4%, 0) scale(1.12) rotate(8deg); }
}
@keyframes vss-toast {
  0% { opacity: 0; transform: translate(-50%, 20px); }
  12%, 85% { opacity: 1; transform: translate(-50%, 0); }
  100% { opacity: 0; transform: translate(-50%, 0); }
}
@media (prefers-reduced-motion: reduce) {
  .vss-pr, .vss-rip { animation: none; }
  .vss-pr { opacity: .3; }
}`);

  return lines.join('\n') + '\n';
}
