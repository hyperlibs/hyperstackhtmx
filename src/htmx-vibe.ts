/**
 * HTMX-VIBE — Kinetic Motion, Spring Physics, 3D Tilt, Magnetic Pull & Split Typography
 * 
 * Hardware-accelerated WAAPI animation engine designed for Hollywood-grade WebFX.
 */

export interface SpringConfig {
  stiffness?: number;
  damping?: number;
  mass?: number;
  velocity?: number;
}

export class SpringSolver {
  stiffness: number;
  damping: number;
  mass: number;
  velocity: number;

  constructor(cfg: SpringConfig = {}) {
    this.stiffness = cfg.stiffness || 200;
    this.damping = cfg.damping || 15;
    this.mass = cfg.mass || 1;
    this.velocity = cfg.velocity || 0;
  }

  // Generates WAAPI-compatible CSS cubic-bezier / keyframe steps
  solve(from = 0, to = 1, samples = 30): number[] {
    const values: number[] = [];
    let x = from;
    let v = this.velocity;
    const dt = 1 / 60;

    for (let i = 0; i < samples; i++) {
      const springForce = -this.stiffness * (x - to);
      const dampingForce = -this.damping * v;
      const a = (springForce + dampingForce) / this.mass;
      v += a * dt;
      x += v * dt;
      values.push(x);
    }
    return values;
  }
}

// -----------------------------------------------------------------------------
// 3D Tilt & Specular Glare (`hx-vibe-tilt`, `hx-vlt-glare`)
// -----------------------------------------------------------------------------
export function setVssTheme(theme: 'light' | 'dark' | 'auto', root?: HTMLElement | null): void {
  if (typeof document === 'undefined' && !root) return;
  const target = root || document.documentElement;
  if (!target) return;
  if (theme === 'auto') {
    target.removeAttribute('data-theme');
    target.removeAttribute('data-vss-theme');
  } else {
    target.setAttribute('data-theme', theme);
    target.setAttribute('data-vss-theme', theme);
  }
  target.dispatchEvent(new CustomEvent('hx-vibe:theme', { bubbles: true, detail: { theme } }));
}

export function openVssSheet(target: string | HTMLElement | null): void {
  if (typeof document === 'undefined') return;
  const el = typeof target === 'string' ? document.querySelector(target) : target;
  if (!el) return;
  if (typeof (el as any).showModal === 'function') {
    try {
      if (!(el as HTMLDialogElement).open) (el as HTMLDialogElement).showModal();
    } catch {
      el.setAttribute('open', '');
    }
  } else {
    el.setAttribute('open', '');
  }
}

export function closeVssSheet(target: string | HTMLElement | null): void {
  if (typeof document === 'undefined') return;
  const el = typeof target === 'string' ? document.querySelector(target) : target;
  if (!el) return;
  if (typeof (el as any).close === 'function') {
    try { (el as HTMLDialogElement).close(); } catch { el.removeAttribute('open'); }
  } else {
    el.removeAttribute('open');
  }
}

export function initVssShader(
  el: HTMLElement,
  opts: { spotlight?: boolean; tilt?: boolean; ripple?: boolean; maxTiltDeg?: number } = {}
): void {
  const wantSpot = !!opts.spotlight;
  const wantTilt = !!opts.tilt;
  const wantRipple = !!opts.ripple;

  if (wantSpot && !el.classList.contains('vss-tile')) {
    el.classList.add('vss-spotlight');
  }

  if ((wantSpot || wantTilt) && !(el as any)._hasVssPointer) {
    (el as any)._hasVssPointer = true;
    const deg = opts.maxTiltDeg ?? parseFloat(el.getAttribute('hx-vibe-tilt') || '10');
    el.addEventListener('pointermove', (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      const y = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
      if (wantSpot) {
        el.style.setProperty('--vss-mx', `${(x * 100).toFixed(1)}%`);
        el.style.setProperty('--vss-my', `${(y * 100).toFixed(1)}%`);
      }
      if (wantTilt && e.pointerType !== 'touch') {
        el.style.setProperty('--vss-rx', `${((0.5 - y) * deg).toFixed(2)}deg`);
        el.style.setProperty('--vss-ry', `${((x - 0.5) * deg).toFixed(2)}deg`);
      }
    });
    if (wantTilt) {
      el.addEventListener('pointerleave', () => {
        el.style.setProperty('--vss-rx', '0deg');
        el.style.setProperty('--vss-ry', '0deg');
      });
    }
  }

  if (wantRipple && !(el as any)._hasVssRipple) {
    (el as any)._hasVssRipple = true;
    if (!el.style.position) el.style.position = 'relative';
    if (!el.style.overflow) el.style.overflow = 'hidden';
    el.addEventListener('pointerdown', (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const rip = document.createElement('span');
      rip.className = 'vss-rip';
      rip.style.left = `${(e.clientX - r.left).toFixed(1)}px`;
      rip.style.top = `${(e.clientY - r.top).toFixed(1)}px`;
      el.appendChild(rip);
      setTimeout(() => { rip.remove(); }, 650);
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try { navigator.vibrate(12); } catch {}
      }
    });
  }
}

const VSS_SURFACE_CLASSES = new Set([
  'canvas', 'aurora', 'aurora-fixed', 'glass', 'glass-heavy', 'neo', 'neo-inset',
  'clay', 'obsidian', 'tile', 'pill-tabs', 'tab', 'btn', 'btn-pri', 'sheet',
  'input', 'chip', 'call-accent', 'ring-overlay', 'ring-card'
]);

export function initVssAttribute(el: HTMLElement): void {
  const raw = el.getAttribute('hx-vss') || '';
  if (!raw.trim()) return;
  const tokens = raw.split(/[\s,]+/).filter(Boolean);
  let spotlight = el.hasAttribute('hx-vibe-spotlight');
  let tilt = el.hasAttribute('hx-vibe-tilt');
  let ripple = el.hasAttribute('hx-vibe-ripple');

  for (const tok of tokens) {
    if (VSS_SURFACE_CLASSES.has(tok)) {
      el.classList.add(`vss-${tok}`);
      if (tok === 'tile') spotlight = true;
    } else if (tok === 'spotlight') {
      spotlight = true;
    } else if (tok === 'tilt') {
      tilt = true;
    } else if (tok === 'ripple') {
      ripple = true;
    } else if (tok === 'dark' || tok === 'light') {
      el.setAttribute('data-vss-theme', tok);
    } else if (tok.startsWith('c:') || tok.startsWith('accent:')) {
      const color = tok.slice(tok.indexOf(':') + 1).trim();
      if (color) {
        el.style.setProperty('--c', color);
        el.style.setProperty('--vss-c', color);
      }
    }
  }

  if (spotlight || tilt || ripple) {
    initVssShader(el, { spotlight, tilt, ripple });
  }
}

export function init3DTilt(el: HTMLElement): void {
  if ((el as any)._hasTilt) return;
  (el as any)._hasTilt = true;

  const max = parseFloat(el.getAttribute('hx-vibe-tilt') || '15');
  const hasGlare = el.hasAttribute('hx-vlt-glare') || el.hasAttribute('hx-vibe-glare');

  let glareEl: HTMLElement | null = null;
  if (hasGlare) {
    el.style.position = el.style.position || 'relative';
    el.style.overflow = 'hidden';
    glareEl = document.createElement('div');
    glareEl.className = 'hx-vibe-glare pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300';
    glareEl.style.background = 'radial-gradient(circle at 50% 50%, rgba(255,255,255,0.35) 0%, rgba(255,255,255,0) 70%)';
    el.appendChild(glareEl);
  }

  el.addEventListener('mousemove', (e: MouseEvent) => {
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;

    const rotateX = ((y - centerY) / centerY) * -max;
    const rotateY = ((x - centerX) / centerX) * max;

    el.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale3d(1.02, 1.02, 1.02)`;

    if (glareEl) {
      glareEl.style.opacity = '1';
      glareEl.style.background = `radial-gradient(circle at ${(x / rect.width) * 100}% ${(y / rect.height) * 100}%, rgba(255,255,255,0.4) 0%, rgba(255,255,255,0) 70%)`;
    }
  });

  el.addEventListener('mouseleave', () => {
    el.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)';
    el.style.transition = 'transform 0.5s cubic-bezier(0.25, 0.8, 0.25, 1)';
    if (glareEl) glareEl.style.opacity = '0';
    setTimeout(() => { el.style.transition = ''; }, 500);
  });
}

// -----------------------------------------------------------------------------
// Magnetic Pointer Pull (`hx-vibe-magnetic`)
// -----------------------------------------------------------------------------
export function initMagnetic(el: HTMLElement): void {
  if ((el as any)._hasMagnetic) return;
  (el as any)._hasMagnetic = true;

  const strength = parseFloat(el.getAttribute('hx-vibe-magnetic') || '0.35');

  el.addEventListener('mousemove', (e: MouseEvent) => {
    const rect = el.getBoundingClientRect();
    const x = e.clientX - (rect.left + rect.width / 2);
    const y = e.clientY - (rect.top + rect.height / 2);

    el.style.transform = `translate3d(${x * strength}px, ${y * strength}px, 0)`;
  });

  el.addEventListener('mouseleave', () => {
    el.style.transform = 'translate3d(0px, 0px, 0)';
    el.style.transition = 'transform 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
    setTimeout(() => { el.style.transition = ''; }, 400);
  });
}

// -----------------------------------------------------------------------------
// Kinetic Split Typography (`hx-vibe-split="chars|words|lines"`)
// -----------------------------------------------------------------------------
export function initSplitText(el: HTMLElement): void {
  if ((el as any)._hasSplit) return;
  (el as any)._hasSplit = true;

  const mode = el.getAttribute('hx-vibe-split') || 'chars';
  const text = el.innerText.trim();
  el.setAttribute('aria-label', text);
  el.innerHTML = '';

  if (mode === 'chars') {
    const fragment = document.createDocumentFragment();
    text.split('').forEach((char, idx) => {
      const span = document.createElement('span');
      span.textContent = char === ' ' ? '\u00A0' : char;
      span.className = 'inline-block opacity-0 translate-y-4';
      span.style.transition = `transform 0.6s cubic-bezier(0.175, 0.885, 0.32, 1.275) ${idx * 25}ms, opacity 0.4s ease ${idx * 25}ms`;
      fragment.appendChild(span);
    });
    el.appendChild(fragment);
  } else {
    const fragment = document.createDocumentFragment();
    text.split(/\s+/).forEach((word, idx) => {
      const span = document.createElement('span');
      span.textContent = word + '\u00A0';
      span.className = 'inline-block opacity-0 translate-y-4';
      span.style.transition = `transform 0.6s cubic-bezier(0.175, 0.885, 0.32, 1.275) ${idx * 60}ms, opacity 0.4s ease ${idx * 60}ms`;
      fragment.appendChild(span);
    });
    el.appendChild(fragment);
  }

  // Trigger reveal on next animation frame
  requestAnimationFrame(() => {
    el.querySelectorAll('span').forEach(span => {
      span.classList.remove('opacity-0', 'translate-y-4');
      span.classList.add('opacity-100', 'translate-y-0');
    });
  });
}

// -----------------------------------------------------------------------------
// Explosive Radial Shockwave (`hx-vpx-blast`)
// -----------------------------------------------------------------------------
export function triggerBlast(originEl: HTMLElement, radius = 250, force = 40): void {
  const originRect = originEl.getBoundingClientRect();
  const originX = originRect.left + originRect.width / 2;
  const originY = originRect.top + originRect.height / 2;

  const targets = document.querySelectorAll('[hx-vpx-target], [hx-vibe-target], .hx-vibe-item');
  targets.forEach(target => {
    const el = target as HTMLElement;
    const rect = el.getBoundingClientRect();
    const targetX = rect.left + rect.width / 2;
    const targetY = rect.top + rect.height / 2;

    const deltaX = targetX - originX;
    const deltaY = targetY - originY;
    const dist = Math.hypot(deltaX, deltaY);

    if (dist < radius && dist > 0) {
      const power = (1 - dist / radius) * force;
      const pushX = (deltaX / dist) * power;
      const pushY = (deltaY / dist) * power;

      el.style.transform = `translate3d(${pushX}px, ${pushY}px, 0)`;
      el.style.transition = 'transform 0.1s ease-out';

      setTimeout(() => {
        el.style.transform = 'translate3d(0, 0, 0)';
        el.style.transition = 'transform 0.7s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
      }, 100);
    }
  });
}

// -----------------------------------------------------------------------------
// FLIP Layout Animation Manager
// -----------------------------------------------------------------------------
export class FlipManager {
  positions = new Map<string | HTMLElement, DOMRect>();

  record(parentEl: HTMLElement): void {
    this.positions.clear();
    const children = parentEl.querySelectorAll('[hx-vibe-id], [hx-motion-id], [data-flip-id], li, tr, [hx-drag]') as NodeListOf<HTMLElement>;
    children.forEach(el => {
      const id = el.getAttribute('hx-vibe-id') || el.getAttribute('hx-motion-id') || el.getAttribute('data-flip-id') || el;
      const rect = el.getBoundingClientRect();
      this.positions.set(id, rect);
    });
  }

  play(parentEl: HTMLElement, duration = 300, easing = 'cubic-bezier(0.25, 0.8, 0.25, 1)'): void {
    const children = parentEl.querySelectorAll('[hx-vibe-id], [hx-motion-id], [data-flip-id], li, tr, [hx-drag]') as NodeListOf<HTMLElement>;
    children.forEach(el => {
      const id = el.getAttribute('hx-vibe-id') || el.getAttribute('hx-motion-id') || el.getAttribute('data-flip-id') || el;
      const first = this.positions.get(id);
      if (!first) return;

      const last = el.getBoundingClientRect();
      const deltaX = first.left - last.left;
      const deltaY = first.top - last.top;

      if (deltaX !== 0 || deltaY !== 0) {
        el.style.transformOrigin = 'top left';
        el.style.transform = `translate(${deltaX}px, ${deltaY}px)`;
        el.style.transition = 'transform 0s';

        requestAnimationFrame(() => {
          el.style.transition = `transform ${duration}ms ${easing}`;
          el.style.transform = '';

          const onEnd = () => {
            el.style.transition = '';
            el.style.transformOrigin = '';
            el.removeEventListener('transitionend', onEnd);
          };
          el.addEventListener('transitionend', onEnd, { once: true });
        });
      }
    });
  }
}

const flip = new FlipManager();

let viewObserver: IntersectionObserver | null = null;
if (typeof window !== 'undefined') {
  viewObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      const el = entry.target as HTMLElement;
      if (entry.isIntersecting) {
        const animClass = el.getAttribute('hx-vibe-view') || 'opacity-100 translate-y-0';
        const initialClass = el.getAttribute('hx-vibe-initial') || 'opacity-0 translate-y-4';

        el.classList.remove(...initialClass.split(/\s+/).filter(Boolean));
        el.classList.add(...animClass.split(/\s+/).filter(Boolean));

        if (el.hasAttribute('hx-vibe-once') && viewObserver) {
          viewObserver.unobserve(el);
        }
      }
    });
  }, { threshold: 0.1 });
}

// -----------------------------------------------------------------------------
// Universal `hx-component` Functions (`fn`), State (`-1|0|1`), Actions & Blips
// -----------------------------------------------------------------------------
export function formatBytes(bytes: number, decimals = 2): string {
  if (!Number.isFinite(bytes) || bytes === 0) return '0 B';
  const k = 1024;
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(Math.abs(bytes)) / Math.log(k)));
  return `${(bytes / Math.pow(k, i)).toFixed(i === 0 ? 0 : decimals)} ${units[i]}`;
}

export function formatRelTime(input: string | number | Date): string {
  const ts = input instanceof Date ? input.getTime() : (typeof input === 'number' ? input : Date.parse(String(input)));
  if (!Number.isFinite(ts)) return String(input);
  const diffSec = Math.round((ts - Date.now()) / 1000);
  const abs = Math.abs(diffSec);
  const rtf = typeof Intl !== 'undefined' && Intl.RelativeTimeFormat ? new Intl.RelativeTimeFormat('en', { numeric: 'auto' }) : null;
  const fmt = (val: number, unit: Intl.RelativeTimeFormatUnit) => rtf ? rtf.format(val, unit) : `${Math.abs(val)} ${unit}${Math.abs(val) === 1 ? '' : 's'} ${val < 0 ? 'ago' : 'from now'}`;
  if (abs < 60) return fmt(diffSec, 'second');
  if (abs < 3600) return fmt(Math.round(diffSec / 60), 'minute');
  if (abs < 86400) return fmt(Math.round(diffSec / 3600), 'hour');
  return fmt(Math.round(diffSec / 86400), 'day');
}

export function applyMask(raw: string, pattern: string): string {
  const digits = raw.replace(/\W/g, '');
  let out = '', di = 0;
  for (let i = 0; i < pattern.length && di < digits.length; i++) {
    const ch = pattern[i];
    if (ch === '9' || ch === '#' || ch === 'A') {
      out += digits[di++];
    } else {
      out += ch;
    }
  }
  return out;
}

export function isKeyAllowed(key: string, filter: string): boolean {
  if (key.length > 1) return true; // Control/Navigation keys
  if (filter === 'int') return /^[0-9-]$/.test(key);
  if (filter === 'num' || filter === 'decimal') return /^[0-9.-]$/.test(key);
  if (filter === 'alpha') return /^[a-zA-Z\s]$/.test(key);
  if (filter === 'alnum') return /^[a-zA-Z0-9]$/.test(key);
  if (filter === 'hex') return /^[0-9a-fA-F]$/.test(key);
  try { return new RegExp(filter).test(key); } catch { return true; }
}

let activeBlipEl: HTMLElement | null = null;
export function showBlip(anchor: HTMLElement, spec: string): void {
  if (activeBlipEl) { activeBlipEl.remove(); activeBlipEl = null; }
  const isInput = spec.startsWith('input:');
  const parts = (isInput ? spec.slice(6) : spec).split('|');
  const promptText = parts[0] || 'Confirm?';
  const okLabel = parts[1] || (isInput ? 'Save' : 'Yes');
  const cancelLabel = parts[2] || 'No';

  const blip = document.createElement('div');
  blip.className = 'hx-blip fixed z-50 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs shadow-lg border border-slate-700';
  const rect = anchor.getBoundingClientRect();
  blip.style.top = `${Math.max(8, rect.top - 42)}px`;
  blip.style.left = `${Math.max(8, rect.left)}px`;

  if (isInput) {
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.placeholder = promptText;
    inp.className = 'px-1.5 py-0.5 rounded bg-slate-800 border border-slate-600 text-white text-xs outline-none w-32';
    const ok = document.createElement('button');
    ok.type = 'button';
    ok.textContent = okLabel;
    ok.className = 'px-2 py-0.5 rounded bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer';
    ok.onclick = () => {
      anchor.dispatchEvent(new CustomEvent('hx-blip:confirm', { bubbles: true, detail: { value: inp.value } }));
      blip.remove(); activeBlipEl = null;
    };
    blip.append(inp, ok);
    setTimeout(() => inp.focus(), 0);
  } else {
    const lbl = document.createElement('span');
    lbl.textContent = promptText;
    const ok = document.createElement('button');
    ok.type = 'button';
    ok.textContent = okLabel;
    ok.className = 'px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-500 text-white font-semibold cursor-pointer';
    const no = document.createElement('button');
    no.type = 'button';
    no.textContent = cancelLabel;
    no.className = 'px-1.5 py-0.5 rounded bg-slate-700 hover:bg-slate-600 text-slate-200 cursor-pointer';
    ok.onclick = () => { anchor.dispatchEvent(new CustomEvent('hx-blip:confirm', { bubbles: true })); blip.remove(); activeBlipEl = null; };
    no.onclick = () => { anchor.dispatchEvent(new CustomEvent('hx-blip:cancel', { bubbles: true })); blip.remove(); activeBlipEl = null; };
    blip.append(lbl, ok, no);
  }

  document.body.appendChild(blip);
  activeBlipEl = blip;
}

export function initPageFlip(el: HTMLElement): void {
  if ((el as any)._hasPageFlip) return;
  (el as any)._hasPageFlip = true;
  el.style.transformStyle = 'preserve-3d';
  el.style.transformOrigin = 'left center';
  el.style.transition = 'transform 0.65s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.65s ease';
  el.addEventListener('click', () => {
    const flipped = el.getAttribute('data-flipped') === '1';
    el.setAttribute('data-flipped', flipped ? '0' : '1');
    el.style.transform = flipped ? 'perspective(1200px) rotateY(0deg)' : 'perspective(1200px) rotateY(-165deg)';
    el.dispatchEvent(new CustomEvent('hx-vibe:pageflip', { bubbles: true, detail: { flipped: !flipped } }));
  });
}

export function initDock(el: HTMLElement): void {
  if ((el as any)._hasDock) return;
  (el as any)._hasDock = true;
  el.classList.add('inline-flex', 'items-end', 'gap-2', 'px-3', 'py-2', 'rounded-2xl', 'border', 'border-border', 'bg-background/80', 'backdrop-blur');
  const items = Array.from(el.children) as HTMLElement[];
  items.forEach(item => { item.style.transition = 'transform 0.15s ease-out'; item.style.transformOrigin = 'bottom center'; });
  el.addEventListener('mousemove', (e: MouseEvent) => {
    items.forEach(item => {
      const r = item.getBoundingClientRect();
      const dist = Math.abs(e.clientX - (r.left + r.width / 2));
      const scale = Math.max(1, 1.55 - dist / 110);
      item.style.transform = `scale(${scale.toFixed(2)}) translateY(${-((scale - 1) * 14).toFixed(1)}px)`;
    });
  });
  el.addEventListener('mouseleave', () => {
    items.forEach(item => { item.style.transform = 'scale(1) translateY(0)'; });
  });
}

export function initNumberTicker(el: HTMLElement): void {
  if ((el as any)._hasTicker) return;
  (el as any)._hasTicker = true;
  const from = parseFloat(el.getAttribute('from') || '0');
  const to = parseFloat(el.getAttribute('to') || el.textContent || '0');
  const dur = parseInt(el.getAttribute('duration') || '900', 10);
  const dec = parseInt(el.getAttribute('decimals') || '0', 10);
  const pre = el.getAttribute('prefix') || '';
  const suf = el.getAttribute('suffix') || '';
  if (!Number.isFinite(to)) return;
  const start = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / dur);
    const eased = 1 - Math.pow(1 - t, 3);
    const val = from + (to - from) * eased;
    el.textContent = `${pre}${val.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec })}${suf}`;
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

export function initMarquee(el: HTMLElement): void {
  if ((el as any)._hasMarquee) return;
  (el as any)._hasMarquee = true;
  el.style.overflow = 'hidden';
  el.style.display = 'flex';
  const track = el.firstElementChild as HTMLElement | null;
  if (!track) return;
  const speed = parseInt(el.getAttribute('duration') || '16000', 10);
  track.style.display = 'flex';
  track.style.gap = track.style.gap || '1.5rem';
  track.style.width = 'max-content';
  if (typeof track.animate === 'function') {
    const anim = track.animate(
      [{ transform: 'translateX(0%)' }, { transform: 'translateX(-50%)' }],
      { duration: speed, iterations: Infinity, easing: 'linear' }
    );
    el.addEventListener('mouseenter', () => anim.pause());
    el.addEventListener('mouseleave', () => anim.play());
  }
}

export function initBeam(el: HTMLElement): void {
  if ((el as any)._hasBeam) return;
  (el as any)._hasBeam = true;
  const fromSel = el.getAttribute('from'), toSel = el.getAttribute('to');
  if (!fromSel || !toSel) return;
  const fromEl = document.querySelector(fromSel) as HTMLElement | null;
  const toEl = document.querySelector(toSel) as HTMLElement | null;
  if (!fromEl || !toEl) return;
  const parent = el.parentElement || document.body;
  const pr = parent.getBoundingClientRect(), r1 = fromEl.getBoundingClientRect(), r2 = toEl.getBoundingClientRect();
  const x1 = r1.left - pr.left + r1.width / 2, y1 = r1.top - pr.top + r1.height / 2;
  const x2 = r2.left - pr.left + r2.width / 2, y2 = r2.top - pr.top + r2.height / 2;
  const cx = (x1 + x2) / 2, cy = Math.min(y1, y2) - 40;
  el.innerHTML = `<svg class="pointer-events-none w-full h-full overflow-visible"><path d="M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="6 6" class="text-indigo-500 animate-pulse"/></svg>`;
}

export function initComponents(root: HTMLElement | Document): void {
  if (typeof document === 'undefined' || !root.querySelectorAll) return;

  // 1. Universal `fn` formatters & input guards
  root.querySelectorAll('[hx-fn], [fn]').forEach((el: any) => {
    if (el._hxFnInit) return;
    el._hxFnInit = true;
    const fn = el.getAttribute('hx-fn') || el.getAttribute('fn') || '';
    const raw = el.getAttribute('val') ?? el.value ?? el.textContent?.trim() ?? '';

    if (fn === 'bytes') el.textContent = formatBytes(Number(raw));
    else if (fn === 'rel-time') el.textContent = formatRelTime(raw);
    else if (fn === 'number') {
      const n = Number(raw);
      if (Number.isFinite(n)) el.textContent = n.toLocaleString('en-US');
    } else if (fn === 'date') {
      const d = new Date(raw);
      if (!isNaN(d.getTime())) el.textContent = d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
    } else if (fn.startsWith('mask:') && (el.tagName === 'INPUT')) {
      const pat = fn.slice(5);
      el.addEventListener('input', () => { el.value = applyMask(el.value, pat); });
    } else if (fn.startsWith('keyfilter:') && (el.tagName === 'INPUT')) {
      const flt = fn.slice(10);
      el.addEventListener('keydown', (e: KeyboardEvent) => {
        if (!e.ctrlKey && !e.metaKey && !isKeyAllowed(e.key, flt)) e.preventDefault();
      });
    } else if (fn === 'json' && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT')) {
      el.addEventListener('input', () => {
        try { JSON.parse(el.value); el.style.borderColor = '#10b981'; } catch { el.style.borderColor = '#ef4444'; }
      });
    }
  });

  // 2. Universal `actions` & `hx-state="-1|0|1"`
  root.querySelectorAll('[hx-actions], [actions], [hx-blips]').forEach((el: any) => {
    if (el._hxActInit) return;
    el._hxActInit = true;
    const acts = (el.getAttribute('hx-actions') || el.getAttribute('actions') || '').split(/[\s,|]+/).filter(Boolean);
    const blip = el.getAttribute('hx-blips');

    if (blip) {
      el.addEventListener('click', (e: Event) => { e.preventDefault(); showBlip(el, blip); });
    }
    if (acts.includes('copy')) {
      el.addEventListener('click', () => {
        const txt = el.getAttribute('data-copy') || el.textContent?.trim() || '';
        navigator?.clipboard?.writeText?.(txt);
        el.dispatchEvent(new CustomEvent('hx-action:copy', { bubbles: true, detail: { text: txt } }));
      });
    }
    if (acts.includes('download')) {
      el.addEventListener('click', () => {
        const href = el.getAttribute('data-href') || el.getAttribute('href');
        const fname = el.getAttribute('data-filename') || 'download.txt';
        const a = document.createElement('a');
        a.href = href || URL.createObjectURL(new Blob([el.getAttribute('data-content') || el.textContent || ''], { type: 'text/plain' }));
        a.download = fname;
        a.click();
      });
    }
    if (acts.includes('toggle')) {
      el.addEventListener('click', () => {
        const cur = parseInt(el.getAttribute('hx-state') || '0', 10);
        const next = cur === -1 ? 0 : (cur === 0 ? 1 : -1);
        el.setAttribute('hx-state', String(next));
        el.dispatchEvent(new CustomEvent('hx-state:change', { bubbles: true, detail: { state: next } }));
      });
    }
    if (acts.includes('inplace')) {
      el.addEventListener('click', () => {
        if (el.querySelector('input')) return;
        const orig = el.textContent?.trim() || '';
        const inp = document.createElement('input');
        inp.value = orig;
        inp.className = 'px-1.5 py-0.5 border border-indigo-500 rounded text-xs outline-none';
        el.textContent = '';
        el.appendChild(inp);
        inp.focus();
        const done = (save: boolean) => {
          el.textContent = save ? inp.value : orig;
          if (save) el.dispatchEvent(new CustomEvent('hx-action:inplace', { bubbles: true, detail: { value: inp.value } }));
        };
        inp.addEventListener('blur', () => done(true), { once: true });
        inp.addEventListener('keydown', (ke) => {
          if (ke.key === 'Enter') inp.blur();
          if (ke.key === 'Escape') { inp.onblur = null; done(false); }
        });
      });
    }
  });
}

export function initVibe(root: HTMLElement | Document): void {
  if (typeof document === 'undefined') return;

  initComponents(root);

  // Viewport in-view animations
  if (viewObserver) {
    const viewEls = (root.querySelectorAll ? root.querySelectorAll('[hx-vibe-view]') : []) as NodeListOf<HTMLElement>;
    viewEls.forEach(el => {
      const initialClass = el.getAttribute('hx-vibe-initial') || 'opacity-0 translate-y-4';
      el.classList.add('transition-all', 'duration-500', ...initialClass.split(/\s+/).filter(Boolean));
      viewObserver!.observe(el);
    });
  }

  // 3D Tilt
  const tiltEls = (root.querySelectorAll ? root.querySelectorAll('[hx-vibe-tilt]') : []) as NodeListOf<HTMLElement>;
  tiltEls.forEach(init3DTilt);

  // Magnetic elements
  const magneticEls = (root.querySelectorAll ? root.querySelectorAll('[hx-vibe-magnetic]') : []) as NodeListOf<HTMLElement>;
  magneticEls.forEach(initMagnetic);

  // Split Typography
  const splitEls = (root.querySelectorAll ? root.querySelectorAll('[hx-vibe-split]') : []) as NodeListOf<HTMLElement>;
  splitEls.forEach(initSplitText);

  // Unified `hx-vibe` decorative & kinetic scopes (`pageflip`, `aura`, `shine`, `spotlight`, `tilt`, `ripple`)
  root.querySelectorAll?.('[hx-vibe]').forEach((el: any) => {
    const v = el.getAttribute('hx-vibe') || '';
    if (v.includes('pageflip')) initPageFlip(el);
    if (v.includes('aura')) el.classList.add('shadow-[0_0_24px_rgba(99,102,241,0.35)]');
    if (v.includes('shine')) el.classList.add('ring-1', 'ring-indigo-400/50');
    const spot = v.includes('spotlight');
    const tilt = v.includes('tilt');
    const rip = v.includes('ripple');
    if (spot || tilt || rip) {
      initVssShader(el, { spotlight: spot, tilt, ripple: rip });
    }
  });

  // Declarative .vss surface + shader bindings
  root.querySelectorAll?.('[hx-vss]').forEach((el: any) => initVssAttribute(el));
  root.querySelectorAll?.('[hx-vibe-spotlight], [hx-vibe-ripple]').forEach((el: any) => {
    initVssShader(el, {
      spotlight: el.hasAttribute('hx-vibe-spotlight'),
      tilt: el.hasAttribute('hx-vibe-tilt'),
      ripple: el.hasAttribute('hx-vibe-ripple'),
    });
  });

  // New HxVibe Primitives
  root.querySelectorAll?.('hx-dock, [hx-dock]').forEach((el: any) => initDock(el));
  root.querySelectorAll?.('hx-number-ticker, [hx-number-ticker]').forEach((el: any) => initNumberTicker(el));
  root.querySelectorAll?.('hx-marquee, [hx-marquee]').forEach((el: any) => initMarquee(el));
  root.querySelectorAll?.('hx-beam, [hx-beam]').forEach((el: any) => initBeam(el));

  // Blast buttons
  const blastEls = (root.querySelectorAll ? root.querySelectorAll('[hx-vpx-blast]') : []) as NodeListOf<HTMLElement>;
  blastEls.forEach(el => {
    el.addEventListener('click', () => {
      const radius = parseFloat(el.getAttribute('hx-vpx-radius') || '300');
      const force = parseFloat(el.getAttribute('hx-vpx-force') || '50');
      triggerBlast(el, radius, force);
    });
  });
}

export const HxVibe = {
  flip,
  SpringSolver,
  init3DTilt,
  initVssShader,
  initVssAttribute,
  setTheme: setVssTheme,
  openSheet: openVssSheet,
  closeSheet: closeVssSheet,
  initMagnetic,
  initSplitText,
  initPageFlip,
  initDock,
  initNumberTicker,
  initMarquee,
  initBeam,
  initComponents,
  showBlip,
  formatBytes,
  formatRelTime,
  applyMask,
  isKeyAllowed,
  triggerBlast,
  init: initVibe
};

if (typeof window !== 'undefined') {
  (window as any).HxVibe = HxVibe;
  if (typeof (window as any).Hyperstack !== 'undefined') {
    (window as any).Hyperstack.vibe = HxVibe;
  }

  if (typeof (window as any).htmx?.registerExtension === 'function') {
    (window as any).htmx.registerExtension('vibe', {
      htmx_after_process(elt: HTMLElement) {
        initVibe(elt);
      }
    });
  }

  document.addEventListener('htmx:after:process', (ev: any) => {
    const elt = ev?.detail?.elt || ev?.target;
    if (elt && elt instanceof HTMLElement) initVibe(elt);
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      if (document.body) initVibe(document.body);
    });
  } else {
    if (document.body) initVibe(document.body);
  }
}
