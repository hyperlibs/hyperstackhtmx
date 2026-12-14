import { describe, test, expect } from 'bun:test';
import { readFileSync, existsSync } from 'node:fs';
import { parseVss, compileVssToCss } from '../src/vss-compiler';
import { HxVibe, initVssAttribute, initVssShader, setVssTheme, openVssSheet, closeVssSheet } from '../src/htmx-vibe';

describe('VSS Visual Style Script Compiler & Runtime Shaders', () => {
  test('1. parses hyperstack.vss and tailwind.vss cleanly with zero errors', () => {
    const hyperVss = readFileSync('styles/hyperstack.vss', 'utf8');
    const twVss = readFileSync('styles/tailwind.vss', 'utf8');

    const p1 = parseVss(hyperVss, 'styles/hyperstack.vss');
    const p2 = parseVss(twVss, 'styles/tailwind.vss');

    expect(p1.errors).toEqual([]);
    expect(p2.errors).toEqual([]);
    expect(p1.meta.name).toBe('hyperstack-vibe');
    expect(p1.tokens.length).toBeGreaterThanOrEqual(15);
    expect(p1.surfaces.map((s) => s.name)).toEqual([
      'glass',
      'glass-heavy',
      'neo',
      'neo-inset',
      'clay',
      'obsidian',
      'tile',
    ]);
    expect(Object.keys(p2.tailwindTokens)).toContain('--color-vss-glass');
    expect(p1.fxRules['interaction.spotlight']?.props.radiusPx).toBe(130);
    expect(p1.fxRules['interaction.ripple']?.props.durationMs).toBe(600);
  });

  test('2. compiles light/dark CSS tokens, morphism classes, and keyframes deterministically', () => {
    const hyperVss = readFileSync('styles/hyperstack.vss', 'utf8');
    const twVss = readFileSync('styles/tailwind.vss', 'utf8');
    const css = compileVssToCss([hyperVss, twVss], { tailwindV4: true, includeBaseCanvas: true });

    expect(css).toContain('@theme {');
    expect(css).toContain('@media (prefers-color-scheme: dark)');
    expect(css).toContain(':root[data-theme="dark"]');
    expect(css).toContain('.vss-glass');
    expect(css).toContain('.vss-neo');
    expect(css).toContain('.vss-neo-inset');
    expect(css).toContain('.vss-clay');
    expect(css).toContain('.vss-obsidian');
    expect(css).toContain('.vss-tile');
    expect(css).toContain('.vss-aurora::before');
    expect(css).toContain('dialog.vss-sheet[open]');
    expect(css).toContain('.vss-ring-overlay');
    expect(css).toContain('@keyframes vss-rip');
    expect(css).toContain('@keyframes vss-pulse-ring');
    expect(css).not.toContain('eval(');
    expect(css).not.toContain('new Function(');
  });

  test('3. rejects malformed pipe columns and unclosed @fx blocks', () => {
    const broken = `@vss bad 1.0
## Tokens | @model VssTokenTable
| token | light | dark | role |
| --- | --- | --- | --- |
| --a | #fff |
@fx broken.rule {
  durationMs: 200`;

    const parsed = parseVss(broken, 'broken.vss');
    expect(parsed.errors.length).toBe(2);
    expect(parsed.errors[0]).toContain('broken.vss:5: expected 4 columns');
    expect(parsed.errors[1]).toContain('unclosed @fx block "broken.rule"');
    expect(() => compileVssToCss([broken])).toThrow(/VSS parse failure/);
  });

  test('4. built public CSS includes compiled .vss morphism surfaces', () => {
    expect(existsSync('public/styles/vss-generated.css')).toBe(true);
    expect(existsSync('public/styles/output.css')).toBe(true);
    expect(existsSync('public/styles/tailwind.vss')).toBe(true);
    const out = readFileSync('public/styles/output.css', 'utf8');
    expect(out).toContain('vss-glass');
    expect(out).toContain('vss-neo');
    expect(out).toContain('vss-clay');
    expect(out).toContain('vss-obsidian');
    expect(out).toContain('vss-tile');
  });

  test('5. runtime hx-vss and HxVibe shaders bind CSS pointer vars, ripples, theme, and sheets', () => {
    class MiniEl {
      tagName: string;
      id = '';
      className = '';
      attributes = new Map<string, string>();
      children: MiniEl[] = [];
      listeners = new Map<string, Function[]>();
      styleMap = new Map<string, string>();
      style: any;
      classList: any;

      constructor(tag = 'DIV') {
        this.tagName = tag.toUpperCase();
        const self = this;
        this.style = {
          position: '',
          overflow: '',
          left: '',
          top: '',
          setProperty(k: string, v: string) { self.styleMap.set(k, v); },
          getPropertyValue(k: string) { return self.styleMap.get(k) || ''; },
        };
        this.classList = {
          add(...cls: string[]) {
            const parts = self.className ? self.className.split(/\s+/).filter(Boolean) : [];
            for (const c of cls) if (!parts.includes(c)) parts.push(c);
            self.className = parts.join(' ');
          },
          contains(c: string) { return self.className.split(/\s+/).includes(c); },
        };
      }
      setAttribute(k: string, v: string) { this.attributes.set(k, v); }
      getAttribute(k: string) { return this.attributes.get(k) ?? null; }
      hasAttribute(k: string) { return this.attributes.has(k); }
      removeAttribute(k: string) { this.attributes.delete(k); }
      addEventListener(ev: string, fn: Function) {
        const list = this.listeners.get(ev) || [];
        list.push(fn);
        this.listeners.set(ev, list);
      }
      dispatchEvent(ev: any) {
        for (const fn of this.listeners.get(ev.type) || []) fn(ev);
        return true;
      }
      appendChild(child: MiniEl) { this.children.push(child); return child; }
      querySelector(sel: string) {
        const cls = sel.startsWith('.') ? sel.slice(1) : sel;
        return this.children.find((c) => c.classList.contains(cls)) || null;
      }
      getBoundingClientRect() { return { left: 10, top: 20, width: 100, height: 100, right: 110, bottom: 120 }; }
      remove() {}
    }

    const prevDoc = (globalThis as any).document;
    const htmlRoot = new MiniEl('HTML');
    const dlg = new MiniEl('DIALOG');
    dlg.id = 'test-sheet-dlg';

    (globalThis as any).document = {
      documentElement: htmlRoot,
      createElement: (tag: string) => new MiniEl(tag),
      querySelector: (sel: string) => (sel === '#test-sheet-dlg' ? dlg : null),
    };

    try {
      const tile = new MiniEl('BUTTON') as any;
      tile.setAttribute('hx-vss', 'tile ripple c:#1d4ed8');
      tile.setAttribute('hx-vibe-tilt', '10');

      initVssAttribute(tile);
      expect(tile.classList.contains('vss-tile')).toBe(true);
      expect(tile.style.getPropertyValue('--c')).toBe('#1d4ed8');

      initVssShader(tile, { spotlight: true, tilt: true, ripple: true });

      tile.dispatchEvent({ type: 'pointermove', clientX: 85, clientY: 45, pointerType: 'mouse' });
      expect(tile.style.getPropertyValue('--vss-mx')).toBe('75.0%');
      expect(tile.style.getPropertyValue('--vss-my')).toBe('25.0%');
      expect(tile.style.getPropertyValue('--vss-ry')).toBe('2.50deg');
      expect(tile.style.getPropertyValue('--vss-rx')).toBe('2.50deg');

      tile.dispatchEvent({ type: 'pointerleave' });
      expect(tile.style.getPropertyValue('--vss-rx')).toBe('0deg');
      expect(tile.style.getPropertyValue('--vss-ry')).toBe('0deg');

      tile.dispatchEvent({ type: 'pointerdown', clientX: 40, clientY: 60 });
      const rip = tile.querySelector('.vss-rip');
      expect(rip).toBeTruthy();
      expect(rip?.style.left).toBe('30.0px');
      expect(rip?.style.top).toBe('40.0px');

      setVssTheme('light');
      expect(htmlRoot.getAttribute('data-theme')).toBe('light');
      setVssTheme('dark');
      expect(htmlRoot.getAttribute('data-theme')).toBe('dark');

      openVssSheet('#test-sheet-dlg');
      expect(dlg.hasAttribute('open')).toBe(true);
      closeVssSheet(dlg as any);
      expect(dlg.hasAttribute('open')).toBe(false);
      expect(typeof HxVibe.initVssAttribute).toBe('function');
    } finally {
      (globalThis as any).document = prevDoc;
    }
  });
});
