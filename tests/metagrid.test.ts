import { describe, test, expect } from "bun:test";
import { readFileSync, existsSync } from "fs";
import { join } from "path";

import { CellRegistry, MetaGridController, parseFxConfig } from "../src/htmx-grid";

describe("MetaGrid Component Suite (Second Hyperstack Meta Component)", () => {
  const viewPath = join(process.cwd(), "views/components/metagrid.html");
  const goPath = join(process.cwd(), "go/components/metagrid.go");
  const goTestPath = join(process.cwd(), "go/components/metagrid_test.go");

  test("1. Files exist across HTML views, Go DSL, and Go tests", () => {
    expect(existsSync(viewPath)).toBe(true);
    expect(existsSync(goPath)).toBe(true);
    expect(existsSync(goTestPath)).toBe(true);
  });

  test("2. View includes both metagrid and metagrid-ext modes", () => {
    const html = readFileSync(viewPath, "utf-8");
    expect(html).toContain('mode="metagrid"');
    expect(html).toContain('mode="metagrid-ext"');
    expect(html).toContain("[metagrid]");
    expect(html).toContain("[metagrid-ext]");
    expect(html).toContain("data-meta-browser");
    expect(html).toContain("data-meta-formula");
    expect(html).toContain("data-cell-skip");
  });

  test("3. CellRegistry includes MetaGrid accounting & master cell types", () => {
    expect(CellRegistry["mono-text"]).toBeDefined();
    expect(CellRegistry["currency"]).toBeDefined();
    expect(CellRegistry["status-badge"]).toBeDefined();
    expect(CellRegistry["select"]).toBe(CellRegistry["dropdown"]);
  });

  test("4. parseFxConfig parses .fx flags and defaults", () => {
    const fakeEl: any = {
      getAttribute: (name: string) => (name === "mode" ? "metagrid-ext" : '{"features":{"keyboard":false,"editable":false,"formulaBar":false}}'),
      querySelector: () => null,
    };
    fakeEl.getAttribute = (name: string) => {
      if (name === "mode") return "metagrid-ext";
      if (name === "hx-fx") return '{"features":{"keyboard":false,"editable":false,"formulaBar":false},"pane1":{"pagination":"numbers","pageSize":25}}';
      return null;
    };
    const cfg = parseFxConfig(fakeEl);
    expect(cfg.mode).toBe("metagrid-ext");
    expect(cfg.features?.keyboard).toBe(false);
    expect(cfg.features?.editable).toBe(false);
    expect(cfg.features?.formulaBar).toBe(false);
    expect(cfg.pane1?.pagination).toBe("numbers");
    expect(cfg.pane1?.pageSize).toBe(25);
  });

  test("5. Simple table degradation attaches zero keyboard listeners when disabled in .fx", () => {
    let keydownAttached = false;
    const fakeRoot: any = {
      getAttribute: () => null,
      hasAttribute: () => false,
      setAttribute: () => {},
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: (evt: string) => {
        if (evt === "keydown") keydownAttached = true;
      },
    };
    new MetaGridController(fakeRoot, {
      mode: "metagrid",
      features: { keyboard: false, editable: false, formulaBar: false },
    });
    expect(keydownAttached).toBe(false);
  });

  test("6. Registered in server.ts and scripts/build-static.ts", () => {
    const srv = readFileSync(join(process.cwd(), "server.ts"), "utf-8");
    const bld = readFileSync(join(process.cwd(), "scripts/build-static.ts"), "utf-8");
    expect(srv).toContain('"metagrid"');
    expect(bld).toContain('"metagrid"');
  });

  test("7. parseFxConfig parses inline declarative .fx syntax and detects external .fx URLs", () => {
    const inlineFxEl: any = {
      getAttribute: (name: string) => (name === "mode" ? "metagrid" : null),
      querySelector: () => ({
        textContent: `@fx metagrid 1.0
features.keyboard: false
features.editable: false
pane1:
  pagination: numbers
  pageSize: 40`,
      }),
    };
    const inlineCfg = parseFxConfig(inlineFxEl);
    expect(inlineCfg.features.keyboard).toBe(false);
    expect(inlineCfg.features.editable).toBe(false);
    expect(inlineCfg.pane1.pagination).toBe("numbers");
    expect(inlineCfg.pane1.pageSize).toBe(40);

    const urlFxEl: any = {
      getAttribute: (name: string) => (name === "hx-fx" ? "/policies/orders.fx" : null),
      querySelector: () => null,
    };
    const urlCfg = parseFxConfig(urlFxEl);
    expect(urlCfg.fxUrl).toBe("/policies/orders.fx");
  });

  test("8. MetaGridController asynchronously loads external .fx policy URLs", async () => {
    const dispatched: string[] = [];
    const prevFetch = globalThis.fetch;
    globalThis.fetch = (async () =>
      new Response("@fx metagrid 1.0\nmode: metagrid-ext\nfeatures.keyboard: false\npane1:\n  pagination: numbers\n  pageSize: 10\n", {
        status: 200,
      })) as any;

    try {
      const listeners: Record<string, any[]> = {};
      const fakeRoot: any = {
        getAttribute: (name: string) => (name === "hx-fx" ? "/orders.fx" : null),
        hasAttribute: () => true,
        setAttribute: () => {},
        querySelector: () => null,
        querySelectorAll: () => [],
        addEventListener: (ev: string, fn: any) => {
          (listeners[ev] ||= []).push(fn);
        },
        removeEventListener: (ev: string, fn: any) => {
          listeners[ev] = (listeners[ev] || []).filter((f) => f !== fn);
        },
        dispatchEvent: (e: any) => {
          dispatched.push(e.type);
          return true;
        },
      };
      const ctrl = new MetaGridController(fakeRoot);
      await Bun.sleep(20);
      expect(ctrl.config.mode).toBe("metagrid-ext");
      expect(ctrl.config.features.keyboard).toBe(false);
      expect(ctrl.config.pane1.pageSize).toBe(10);
      expect(dispatched).toContain("hx-metagrid:fx-loaded");
    } finally {
      globalThis.fetch = prevFetch;
    }
  });
});
