import { describe, test, expect } from "bun:test";
import { readFileSync, existsSync } from "fs";
import { HxBolt } from "../src/htmx-bolt";
import {
  UsersEngine,
  parseUsersFx,
  classifyClientBrowser,
  redactEventProps,
} from "../src/hx-users";

describe("hx-users Runtime & .fx Declarative Policy Suite", () => {
  test("1. src/hx-users.ts and public/hx-users.js are strictly zero-eval and ship .fx", () => {
    expect(existsSync("src/hx-users.fx")).toBe(true);
    expect(existsSync("public/hx-users.fx")).toBe(true);
    expect(existsSync("public/hx-users.js")).toBe(true);
    const tsSource = readFileSync("src/hx-users.ts", "utf-8");
    const jsBundle = readFileSync("public/hx-users.js", "utf-8");
    expect(tsSource).not.toMatch(/\beval\s*\(/);
    expect(tsSource).not.toMatch(/new\s+Function\s*\(/);
    expect(jsBundle).not.toMatch(/\beval\s*\(/);
    expect(jsBundle).not.toMatch(/new\s+Function\s*\(/);
  });

  test("2. parseUsersFx parses src/hx-users.fx declaratively without eval", () => {
    const fxRaw = readFileSync("src/hx-users.fx", "utf-8");
    const cfg = parseUsersFx(fxRaw);
    expect(cfg.endpoint).toBe("/_hs/events");
    expect(cfg.contextEndpoint).toBe("/_hs/users/context");
    expect(cfg.track).toEqual(["views", "clicks", "transitions"]);
    expect(cfg.respectDNT).toBe(true);
    expect(cfg.offlineQueue).toBe(true);
    expect(cfg.flushIntervalMs).toBe(5000);
    expect(cfg.maxBatchSize).toBe(25);
    expect(cfg.redact).toContain("password");
    expect(cfg.redact).toContain("ssn");
  });

  test("3. classifyClientBrowser classifies mobile, tablet, desktop, and bots", () => {
    const mob = classifyClientBrowser(
      "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36",
      390
    );
    expect(mob.deviceType).toBe("mobile");
    expect(mob.browser).toBe("Chrome");
    expect(mob.os).toBe("Android");
    expect(mob.viewport).toBe("mobile");

    const bot = classifyClientBrowser("Googlebot/2.1 (+http://www.google.com/bot.html)", 1440);
    expect(bot.deviceType).toBe("bot");
    expect(bot.browser).toBe("Bot");

    const edgeWin = classifyClientBrowser(
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
      1440
    );
    expect(edgeWin.deviceType).toBe("desktop");
    expect(edgeWin.browser).toBe("Edge");
    expect(edgeWin.os).toBe("Windows");
  });

  test("4. redactEventProps redacts sensitive keys case-insensitively", () => {
    const cleaned = redactEventProps(
      { plan: "enterprise", Password: "secret", token: "tok_123", count: 4 },
      ["password", "token"]
    );
    expect(cleaned).toEqual({
      plan: "enterprise",
      Password: "[REDACTED]",
      token: "[REDACTED]",
      count: "4",
    });
  });

  test("5. syncFromHeaders updates HxBolt.authState and handles HX-Auth-Reset cleanly", () => {
    const engine = new UsersEngine();
    const prevWin = (globalThis as any).window;
    (globalThis as any).window = { HxBolt };

    try {
      const loginHeaders = new Headers({
        "HX-User-Roles": "doctor, triage",
        "HX-User-Permissions": "chart.read, order.write",
        "HX-Visitor-ID": "vis_demo123",
        "HX-Sticky-Node": "node-ap-south-1",
        "HX-Device-Class": "tablet",
      });
      engine.syncFromHeaders(loginHeaders);

      expect(engine.context.roles).toEqual(["doctor", "triage"]);
      expect(engine.context.visitorId).toBe("vis_demo123");
      expect(engine.context.stickyNode).toBe("node-ap-south-1");
      expect(engine.context.deviceType).toBe("tablet");
      expect(HxBolt.authState.roles).toEqual(["doctor", "triage"]);
      expect(HxBolt.authState.permissions).toEqual(["chart.read", "order.write"]);

      const logoutHeaders = new Headers({ "HX-Auth-Reset": "true" });
      engine.syncFromHeaders(logoutHeaders);

      expect(engine.context.authenticated).toBe(false);
      expect(engine.context.roles).toEqual([]);
      expect(HxBolt.authState.roles).toEqual([]);
      expect(HxBolt.authState.permissions).toEqual([]);
    } finally {
      (globalThis as any).window = prevWin;
      HxBolt.authState.roles = [];
      HxBolt.authState.permissions = [];
      HxBolt.authState.user = null;
    }
  });

  test("6. offline batch queue captures beacons while offline and drains on reconnect", async () => {
    const engine = new UsersEngine();
    const prevNav = (globalThis as any).navigator;
    const prevFetch = globalThis.fetch;
    const delivered: Array<{ url: string; body: any; idemKey: string | null }> = [];

    try {
      // Simulate offline client
      Object.defineProperty(globalThis, "navigator", {
        configurable: true,
        value: { onLine: false, doNotTrack: "0", userAgent: "Mozilla/5.0 Chrome/131.0.0.0" },
      });

      engine.track("offline_cta", { section: "hero", token: "hide-me" }, "#signup-btn");
      expect(engine.bufferedCount()).toBe(1);

      const sentWhileOffline = await engine.flush();
      expect(sentWhileOffline).toBe(0);
      expect(await engine.getPendingBatchCount()).toBe(1);

      // Simulate reconnect with working fetch
      Object.defineProperty(globalThis, "navigator", {
        configurable: true,
        value: { onLine: true, doNotTrack: "0", userAgent: "Mozilla/5.0 Chrome/131.0.0.0" },
      });
      globalThis.fetch = (async (url: any, init: any) => {
        delivered.push({
          url: String(url),
          body: JSON.parse(String(init?.body || "{}")),
          idemKey: init?.headers?.["Idempotency-Key"] || null,
        });
        return new Response(JSON.stringify({ accepted: 1 }), { status: 202 });
      }) as any;

      const drained = await engine.drainOfflineBatches();
      expect(drained).toBe(1);
      expect(await engine.getPendingBatchCount()).toBe(0);
      expect(delivered.length).toBe(1);
      expect(delivered[0].url).toBe("/_hs/events");
      expect(delivered[0].idemKey).toMatch(/^evb_/);
      expect(delivered[0].body.events[0].name).toBe("offline_cta");
      expect(delivered[0].body.events[0].props.token).toBe("[REDACTED]");
    } finally {
      globalThis.fetch = prevFetch;
      Object.defineProperty(globalThis, "navigator", { configurable: true, value: prevNav });
    }
  });

  test("8. all compiled Hyperstack micro-engines enforce zero eval() / new Function()", () => {
    const bundles = [
      "public/htmx-bolt.js",
      "public/htmx-flash.js",
      "public/htmx-form.js",
      "public/htmx-vibe.js",
      "public/htmx-a11y.js",
      "public/htmx-virtual.js",
      "public/htmx-grid.js",
      "public/htmx-calc.js",
      "public/htmx-offline.js",
      "public/htmx-devtools.js",
      "public/htmx-canvas.js",
      "public/htmx-sim.js",
      "public/appz.js",
      "public/hy-hook.js",
      "public/hx-users.js",
    ];
    for (const file of bundles) {
      const code = readFileSync(file, "utf-8");
      expect(code).not.toMatch(/\beval\s*\(/);
      expect(code).not.toMatch(/new\s+Function\s*\(/);
    }
  });
});
