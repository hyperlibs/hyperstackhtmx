import { describe, test, expect, beforeAll, afterAll } from "bun:test";
import { existsSync, mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import path from "path";

const CHROMIUM_CANDIDATES = [
  process.env.CHROME_PATH || "",
  "C:\\Users\\david\\AppData\\Local\\ms-playwright\\chromium_headless_shell-1234\\chrome-headless-shell-win64\\chrome-headless-shell.exe",
  "C:\\Users\\david\\AppData\\Local\\ms-playwright\\chromium-1234\\chrome-win64\\chrome.exe",
  "/usr/bin/chromium",
  "/usr/bin/google-chrome",
];

class BunCdpSession {
  private ws!: WebSocket;
  private nextId = 0;
  private pending = new Map<number, { res: (v: any) => void; rej: (e: Error) => void }>();

  async connect(wsUrl: string): Promise<void> {
    this.ws = new WebSocket(wsUrl);
    await new Promise<void>((resolve, reject) => {
      this.ws.onopen = () => resolve();
      this.ws.onerror = (ev: any) => reject(new Error(String(ev?.message || "CDP WebSocket failed")));
    });
    this.ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { res, rej } = this.pending.get(msg.id)!;
        this.pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message || JSON.stringify(msg.error)));
        else res(msg.result);
      }
    });
  }

  send(method: string, params: Record<string, any> = {}): Promise<any> {
    const id = ++this.nextId;
    return new Promise((res, rej) => {
      this.pending.set(id, { res, rej });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async goto(url: string): Promise<void> {
    await this.send("Page.enable");
    await this.send("Runtime.enable");
    await this.send("Network.enable");
    const nav = await this.send("Page.navigate", { url });
    await this.waitFor(() => document.readyState === "complete" && window.location.href !== "about:blank");
    void nav;
  }

  async eval<T = any>(fnOrExpr: string | (() => T)): Promise<T> {
    const expression =
      typeof fnOrExpr === "function" ? `(${fnOrExpr.toString()})()` : fnOrExpr;
    const res = await this.send("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.text || JSON.stringify(res.exceptionDetails));
    }
    return res.result?.value as T;
  }

  async waitFor(fn: () => boolean, timeoutMs = 8000): Promise<void> {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const ok = await this.eval(fn).catch(() => false);
      if (ok) return;
      await Bun.sleep(50);
    }
    throw new Error(`CDP waitFor timed out after ${timeoutMs}ms: ${fn.toString()}`);
  }

  async setOffline(offline: boolean): Promise<void> {
    await this.send("Network.emulateNetworkConditions", {
      offline,
      latency: 0,
      downloadThroughput: offline ? 0 : -1,
      uploadThroughput: offline ? 0 : -1,
    });
  }

  close(): void {
    try { this.ws?.close(); } catch {}
  }
}

describe("HTMX 4 Native Runtime E2E (Pure Bun + Real Chromium CDP)", () => {
  let server: ReturnType<typeof Bun.serve>;
  let browserProc: ReturnType<typeof Bun.spawn> | null = null;
  let userDir = "";
  let cdpPort = 9240 + Math.floor(Math.random() * 500);
  let cdpHttpBase = `http://127.0.0.1:${cdpPort}`;
  let baseUrl = "";
  let mutCount = 0;
  let swrVersion = 0;

  async function newSession(): Promise<BunCdpSession> {
    const res = await fetch(`${cdpHttpBase}/json/new?about:blank`, { method: "PUT" });
    if (!res.ok) {
      throw new Error(`CDP /json/new failed (${res.status}): ${await res.text()}`);
    }
    const target: any = await res.json();
    const s = new BunCdpSession();
    await s.connect(target.webSocketDebuggerUrl);
    return s;
  }

  beforeAll(async () => {
    if (!process.env.NO_PROXY) process.env.NO_PROXY = "127.0.0.1,localhost";
    if (!process.env.no_proxy) process.env.no_proxy = process.env.NO_PROXY;
    server = Bun.serve({
      port: 0,
      async fetch(req) {
        const url = new URL(req.url);
        if (url.pathname === "/") {
          return new Response(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <script src="/vendor/htmx.min.js"></script>
  <script src="/htmx-bolt.js"></script>
  <script src="/htmx-flash.js"></script>
  <script src="/htmx-form.js"></script>
  <script src="/htmx-grid.js"></script>
  <script src="/htmx-vibe.js"></script>
  <script src="/htmx-virtual.js"></script>
  <script src="/htmx-offline.js"></script>
  <script src="/htmx-devtools.js"></script>
</head>
<body>
  <button id="btn-swap" hx-get="/api/ping" hx-target="#swap-zone">Load Dynamic Fragment</button>
  <div id="swap-zone"></div>

  <button id="btn-rbac" hx-get="/api/rbac" hx-target="#rbac-zone">Sync RBAC</button>
  <div id="rbac-zone"></div>

  <button id="btn-err" hx-get="/api/missing-endpoint" hx-target="#err-zone">Trigger 404</button>
  <div id="err-zone"></div>

  <form id="mut-form" hx-post="/api/mutate" hx-target="#mut-result">
    <input type="text" name="note" value="ward-update" />
    <button id="btn-mut" type="submit">Send Mutation</button>
  </form>
  <div id="mut-result"></div>

  <div id="mx-url-box" hx-state hx-url-sync="q,tab">
    <script type="text/mx" hx-state>
q: initial
tab: overview
## items
| name | rule |
| Filter | required \\| trim |
    </script>
    <span id="mx-q" hx-text="q"></span>
    <span id="mx-rule" hx-text="items[0].rule"></span>
    <button id="btn-set-url" hx-action="q = 'clinic'; tab = 'labs'">Set Query</button>
  </div>

  <button id="btn-swr" hx-get="/api/swr-panel" hx-cache="swr:60s" hx-prefetch="hover" hx-target="#swr-zone">Load SWR</button>
  <div id="swr-zone"></div>
  <button id="btn-inv" hx-post="/api/invalidate-panel" hx-target="#inv-zone">Invalidate SWR</button>
  <div id="inv-zone"></div>

  <form id="form-422" hx-post="/api/validate-422" hx-target="#form422-out">
    <input id="f422-email" name="email" value="bad" />
    <span id="f422-err" hx-error-for="email"></span>
    <button id="btn-422" type="submit">Submit 422</button>
  </form>
  <div id="form422-out"></div>

  <div id="threshold-grid" hx-grid hx-grid-src="/api/grid-server" hx-grid-threshold="5" style="height: 220px"></div>
  <div id="headless-grid" hx-grid hx-grid-src="/api/grid-server" style="height: 220px">
    <div hx-grid-toolbar class="p-1 custom-toolbar">
      <input class="hx-grid-search" placeholder="Headless search" />
      <span class="hx-grid-count">0</span>
    </div>
    <template hx-grid-row>
      <div class="custom-headless-row"><span data-field="id"></span>-<strong data-field="customer"></strong></div>
    </template>
  </div>

  <div id="e2e-grid" hx-grid hx-grid-src="/api/invoices" style="height: 360px"></div>
</body>
</html>`, { headers: { "Content-Type": "text/html; charset=utf-8" } });
        }

        if (url.pathname === "/api/ping") {
          return new Response(`<div id="swapped-box" hx-state='{ "count": 42 }'>
  <span id="swapped-count" hx-text="count">0</span>
  <span id="swapped-bytes" hx-component hx-fn="bytes" val="2048">2048</span>
  <form id="swapped-form">
    <input name="email" hx-validate="required|email" value="bad" />
    <span hx-error-for="email"></span>
  </form>
</div>`, { headers: { "Content-Type": "text/html; charset=utf-8" } });
        }

        if (url.pathname === "/api/rbac") {
          return new Response(`<span id="rbac-ok">authorized</span>`, {
            headers: {
              "Content-Type": "text/html; charset=utf-8",
              "HX-Auth-Roles": "physician,auditor",
              "HX-Auth-Permissions": "order.write,record.read"
            }
          });
        }

        if (url.pathname === "/api/invoices") {
          const rows = Array.from({ length: 1000 }, (_, i) => ({
            id: `INV-${1000 + i}`,
            customer: i % 2 === 0 ? "Apex Health" : "Wayne Clinical",
            amount: (100 + i).toFixed(2),
            status: "Paid"
          }));
          return new Response(JSON.stringify(rows), {
            headers: { "Content-Type": "application/json" }
          });
        }

        if (url.pathname === "/api/mutate" && req.method === "POST") {
          mutCount++;
          return new Response(`<span id="mut-ok">saved-${mutCount}</span>`, {
            headers: { "Content-Type": "text/html; charset=utf-8" }
          });
        }

        if (url.pathname === "/api/swr-panel") {
          swrVersion++;
          return new Response(`<span id="swr-val">swr-v${swrVersion}</span>`, {
            headers: { "Content-Type": "text/html; charset=utf-8", "HX-Cache-Tags": "panel,clinic" }
          });
        }

        if (url.pathname === "/api/invalidate-panel" && req.method === "POST") {
          return new Response(`<span id="inv-ok">cleared</span>`, {
            headers: { "Content-Type": "text/html; charset=utf-8", "HX-Invalidate": "panel" }
          });
        }

        if (url.pathname === "/api/validate-422" && req.method === "POST") {
          return new Response(`<div role="alert"><span data-error-for="email">Must be valid clinic email</span></div>`, {
            status: 422,
            headers: { "Content-Type": "text/html; charset=utf-8" }
          });
        }

        if (url.pathname === "/api/grid-server") {
          const allRows = Array.from({ length: 8 }, (_, i) => ({
            id: `SRV-${i + 1}`,
            customer: i === 6 ? "TargetMatch Clinic" : `Clinic ${i + 1}`,
            amount: (50 + i * 10).toFixed(2)
          }));
          const q = (url.searchParams.get("q") || "").toLowerCase();
          const filtered = q ? allRows.filter(r => JSON.stringify(r).toLowerCase().includes(q)) : allRows;
          return new Response(JSON.stringify(filtered), {
            headers: { "Content-Type": "application/json" }
          });
        }

        if (url.pathname === "/docs/hyperformats" || url.pathname === "/docs/hyperformats/") {
          const hf = path.join(process.cwd(), "dist", "docs", "hyperformats", "index.html");
          if (existsSync(hf)) {
            return new Response(Bun.file(hf), { headers: { "Content-Type": "text/html; charset=utf-8" } });
          }
        }
        if (url.pathname === "/api/stock.mx") {
          return new Response(`@meta\n  kind: stock\n| sku | item | qty |\n| --- | --- | --- |\n| S-1 | Aspirin \\| 75mg | 120 |\n| S-2 | Heparin Vial | 45 |\n`, {
            headers: { "Content-Type": "text/mx; charset=utf-8" }
          });
        }
        if (url.pathname === "/policies/sample.fx") {
          return new Response(`@fx metagrid 1.0\nmode: metagrid-ext\nfeatures.keyboard: false\npane1:\n  pagination: numbers\n  pageSize: 12\n`, {
            headers: { "Content-Type": "text/plain; charset=utf-8" }
          });
        }
        if (url.pathname === "/docs/vs-tanstack" || url.pathname === "/docs/vs-tanstack/") {
          const vsTs = path.join(process.cwd(), "dist", "docs", "vs-tanstack", "index.html");
          if (existsSync(vsTs)) {
            return new Response(Bun.file(vsTs), { headers: { "Content-Type": "text/html; charset=utf-8" } });
          }
        }
        if (url.pathname === "/docs/components" || url.pathname === "/docs/components/") {
          const overview = path.join(process.cwd(), "dist", "docs", "components", "index.html");
          if (existsSync(overview)) {
            return new Response(Bun.file(overview), { headers: { "Content-Type": "text/html; charset=utf-8" } });
          }
        }
        if (url.pathname === "/vibe/uikit" || url.pathname === "/vibe/uikit/") {
          const uikitView = path.join(process.cwd(), "views", "vibe-uikit.html");
          if (existsSync(uikitView)) {
            return new Response(Bun.file(uikitView), { headers: { "Content-Type": "text/html; charset=utf-8" } });
          }
        }
        if (url.pathname === "/styles.css") {
          const outCss = path.join(process.cwd(), "public", "styles", "output.css");
          if (existsSync(outCss)) {
            return new Response(Bun.file(outCss), { headers: { "Content-Type": "text/css; charset=utf-8" } });
          }
        }

        if (url.pathname.startsWith("/")) {
          const filePath = path.join(process.cwd(), "public", url.pathname);
          if (existsSync(filePath)) {
            const type = url.pathname.endsWith(".js")
              ? "application/javascript"
              : url.pathname.endsWith(".css")
              ? "text/css"
              : "text/plain";
            return new Response(Bun.file(filePath), { headers: { "Content-Type": type } });
          }
        }

        return new Response("Not Found", { status: 404 });
      }
    });

    baseUrl = `http://127.0.0.1:${server.port}`;

    // Allow external CDP endpoint (e.g., Cloudflare Kitesurf / remote Chromium)
    if (process.env.CDP_URL) {
      cdpHttpBase = process.env.CDP_URL.replace(/\/$/, "");
      return;
    }

    const exe = CHROMIUM_CANDIDATES.find((p) => p && existsSync(p));
    if (!exe) {
      throw new Error("No Chromium binary found. Set CHROME_PATH or CDP_URL.");
    }

    userDir = mkdtempSync(path.join(tmpdir(), "hs-e2e-"));
    const chromeArgs = [
      ...(exe.includes("headless-shell") ? [] : ["--headless=new"]),
      `--remote-debugging-port=${cdpPort}`,
      "--no-sandbox",
      "--disable-gpu",
      "--no-proxy-server",
      `--user-data-dir=${userDir}`,
    ];
    browserProc = Bun.spawn([exe, ...chromeArgs], { stdout: "ignore", stderr: "ignore" });

    let ready = false;
    for (let i = 0; i < 80; i++) {
      try {
        const r = await fetch(`${cdpHttpBase}/json/version`);
        if (r.ok) {
          ready = true;
          break;
        }
      } catch {}
      await Bun.sleep(100);
    }
    if (!ready) {
      throw new Error(`Chromium CDP failed to become ready at ${cdpHttpBase}/json/version`);
    }
  });

  afterAll(async () => {
    try { browserProc?.kill(); } catch {}
    server?.stop();
    if (userDir) {
      try { rmSync(userDir, { recursive: true, force: true }); } catch {}
    }
  });

  test("1. HTMX 4 registerExtension processes dynamic swapped Bolt, Vibe, and Form nodes", async () => {
    const cdp = await newSession();
    try {
      await cdp.goto(baseUrl);
      const htmxVersion = await cdp.eval(() => (window as any).htmx?.version);
      expect(htmxVersion).toBe("4.0.0");

      await cdp.eval(() => (document.querySelector("#btn-swap") as HTMLElement).click());
      await cdp.waitFor(() => Boolean(document.querySelector("#swapped-box")));

      // Verify Bolt reactive bound hx-state & hx-text on swapped fragment
      await cdp.waitFor(() => document.querySelector("#swapped-count")?.textContent?.trim() === "42");
      expect(await cdp.eval(() => document.querySelector("#swapped-count")?.textContent?.trim())).toBe("42");

      // Verify Vibe hx-component formatter ran on swapped fragment
      await cdp.waitFor(() => (document.querySelector("#swapped-bytes")?.textContent || "").includes("2.00 KB"));
      expect(await cdp.eval(() => document.querySelector("#swapped-bytes")?.textContent)).toContain("2.00 KB");

      // Verify Form extension initialized swapped form
      const formInit = await cdp.eval(() => Boolean((document.querySelector("#swapped-form") as any)?._hxFormInit));
      expect(formInit).toBe(true);
    } finally {
      cdp.close();
    }
  });

  test("2. HTMX 4 after:request syncs RBAC headers and response:error feeds $diag", async () => {
    const cdp = await newSession();
    try {
      await cdp.goto(baseUrl);
      await cdp.eval(() => (document.querySelector("#btn-rbac") as HTMLElement).click());
      await cdp.waitFor(() => Boolean((window as any).HxBolt?.authState?.roles?.includes("physician")));
      const auth = await cdp.eval(() => ({
        roles: Array.from((window as any).HxBolt.authState.roles || []),
        permissions: Array.from((window as any).HxBolt.authState.permissions || []),
      }));
      expect(auth.roles).toContain("physician");
      expect(auth.permissions).toContain("order.write");

      await cdp.eval(() => (document.querySelector("#btn-err") as HTMLElement).click());
      await cdp.waitFor(() => ((window as any).$diag?.getLogs?.() || []).some((e: any) => e.code === "HTMX_404_NOT_FOUND"));
      const logs = await cdp.eval(() => (window as any).$diag.getLogs());
      expect(logs.some((e: any) => e.code === "HTMX_404_NOT_FOUND")).toBe(true);
    } finally {
      cdp.close();
    }
  });

  test("3. HxGrid virtualizes 1,000 rows from hx-grid-src into < 50 DOM rows", async () => {
    const cdp = await newSession();
    try {
      await cdp.goto(baseUrl);
      await cdp.waitFor(() => document.querySelectorAll("#e2e-grid .hx-grid-row").length > 0);
      const renderedRows = await cdp.eval(() => document.querySelectorAll("#e2e-grid .hx-grid-row").length);
      const totalBadge = await cdp.eval(() => document.querySelector("#e2e-grid .hx-grid-count")?.textContent);

      expect(totalBadge).toBe("1000");
      expect(renderedRows).toBeLessThan(50);

      await cdp.eval(() => {
        const input = document.querySelector("#e2e-grid .hx-grid-search") as HTMLInputElement;
        input.value = "Wayne";
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
      await cdp.waitFor(() => document.querySelector("#e2e-grid .hx-grid-count")?.textContent === "500");
      expect(await cdp.eval(() => document.querySelector("#e2e-grid .hx-grid-count")?.textContent)).toBe("500");
    } finally {
      cdp.close();
    }
  });

  test("4. HxOffline intercepts HTMX 4 non-GET requests offline and replays on reconnect", async () => {
    const cdp = await newSession();
    try {
      await cdp.goto(baseUrl);
      await cdp.waitFor(() => Boolean((window as any).HxOffline?.db));

      await cdp.setOffline(true);
      await cdp.eval(() => {
        Object.defineProperty(navigator, "onLine", { configurable: true, get: () => false });
        window.dispatchEvent(new Event("offline"));
      });

      await cdp.eval(() => (document.querySelector("#btn-mut") as HTMLElement).click());
      await cdp.waitFor(() => (window as any).HxOffline?.queueCount === 1);
      expect(await cdp.eval(() => (window as any).HxOffline.queueCount)).toBe(1);
      expect(await cdp.eval(() => document.querySelector("#mut-form")?.getAttribute("data-sync-state"))).toBe("pending");
      expect(mutCount).toBe(0);

      await cdp.setOffline(false);
      await cdp.eval(() => {
        Object.defineProperty(navigator, "onLine", { configurable: true, get: () => true });
        window.dispatchEvent(new Event("online"));
      });
      await cdp.waitFor(() => (window as any).HxOffline?.queueCount === 0);
      await cdp.waitFor(() => document.querySelector("#mut-form")?.getAttribute("data-sync-state") === null);
      expect(mutCount).toBe(1);
    } finally {
      cdp.close();
    }
  });

  test("5. Script type=text/mx hydrates escaped-pipe tables and hx-url-sync syncs query params", async () => {
    const cdp = await newSession();
    try {
      await cdp.goto(`${baseUrl}/?q=fromurl&tab=billing`);
      await cdp.waitFor(() => document.querySelector("#mx-q")?.textContent === "fromurl");
      expect(await cdp.eval(() => document.querySelector("#mx-rule")?.textContent)).toBe("required | trim");

      await cdp.eval(() => (document.querySelector("#btn-set-url") as HTMLElement).click());
      await cdp.waitFor(() => window.location.search.includes("q=clinic") && window.location.search.includes("tab=labs"));
      expect(await cdp.eval(() => window.location.search)).toContain("q=clinic");
    } finally {
      cdp.close();
    }
  });

  test("6. HxOffline caches hx-cache GETs, prefetches on hover, and evicts on HX-Invalidate", async () => {
    const cdp = await newSession();
    try {
      await cdp.goto(baseUrl);
      await cdp.waitFor(() => Boolean((window as any).HxOffline?.db));
      const beforeVer = swrVersion;

      // Hover prefetch populates IndexedDB htmlCache
      await cdp.eval(() => document.querySelector("#btn-swr")!.dispatchEvent(new Event("pointerenter", { bubbles: true })));
      await cdp.waitFor(() => ((window as any).HxOffline?.cacheCount || 0) >= 1);
      expect(swrVersion).toBe(beforeVer + 1);

      // Fresh cache hit serves without incrementing server counter
      await cdp.eval(() => (document.querySelector("#btn-swr") as HTMLElement).click());
      await cdp.waitFor(() => Boolean(document.querySelector("#swr-val")?.textContent?.startsWith("swr-v")));
      expect(await cdp.eval(() => document.querySelector("#swr-val")?.textContent)).toBe(`swr-v${beforeVer + 1}`);
      expect(swrVersion).toBe(beforeVer + 1);

      // POST returning HX-Invalidate: panel clears htmlCache
      await cdp.eval(() => (document.querySelector("#btn-inv") as HTMLElement).click());
      await cdp.waitFor(() => ((window as any).HxOffline?.cacheCount || 0) === 0);
      expect(await cdp.eval(() => (window as any).HxOffline.cacheCount)).toBe(0);
    } finally {
      cdp.close();
    }
  });

  test("7. HxForm maps HTTP 422 validation errors into [hx-error-for] slots", async () => {
    const cdp = await newSession();
    try {
      await cdp.goto(baseUrl);
      await cdp.eval(() => (document.querySelector("#btn-422") as HTMLElement).click());
      await cdp.waitFor(() => (document.querySelector("#f422-err")?.textContent || "").includes("Must be valid clinic email"));
      const invalidAttr = await cdp.eval(() => document.querySelector("#f422-email")?.getAttribute("aria-invalid"));
      expect(invalidAttr).toBe("true");
    } finally {
      cdp.close();
    }
  });

  test("8. HxGrid delegates above hx-grid-threshold to server and renders headless <template hx-grid-row>", async () => {
    const cdp = await newSession();
    try {
      await cdp.goto(baseUrl);
      await cdp.waitFor(() => document.querySelectorAll("#headless-grid .custom-headless-row").length > 0);
      const firstHeadless = await cdp.eval(() => document.querySelector("#headless-grid .custom-headless-row")?.textContent);
      expect(firstHeadless).toContain("SRV-1-Clinic 1");

      await cdp.waitFor(() => document.querySelector("#threshold-grid .hx-grid-count")?.textContent === "8");
      await cdp.eval(() => {
        const input = document.querySelector("#threshold-grid .hx-grid-search") as HTMLInputElement;
        input.value = "TargetMatch";
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
      await cdp.waitFor(() => document.querySelector("#threshold-grid .hx-grid-count")?.textContent === "1");
      expect(await cdp.eval(() => document.querySelector("#threshold-grid")?.getAttribute("data-grid-mode"))).toBe("server");
    } finally {
      cdp.close();
    }
  });

  test("9. /docs/components/ renders all 167 components with 4-column Shadcn comparison and live filters", async () => {
    const cdp = await newSession();
    try {
      await cdp.goto(`${baseUrl}/docs/components/`);
      await cdp.waitFor(() => document.querySelectorAll(".hs-comp-row").length === 167);
      const summary = await cdp.eval(() => {
        const headers = Array.from(document.querySelectorAll("thead th")).map(th => th.textContent?.trim());
        const total = document.querySelectorAll(".hs-comp-row").length;
        (document.querySelector('[data-cat-btn="blocks"]') as HTMLElement).click();
        const blockCount = Array.from(document.querySelectorAll(".hs-comp-row")).filter(r => (r as HTMLElement).style.display !== "none").length;
        (document.querySelector('[data-cat-btn="all"]') as HTMLElement).click();
        const goBox = document.getElementById("hs-only-go") as HTMLInputElement;
        goBox.checked = true;
        goBox.dispatchEvent(new Event("change"));
        const goCount = Array.from(document.querySelectorAll(".hs-comp-row")).filter(r => (r as HTMLElement).style.display !== "none").length;
        goBox.checked = false;
        goBox.dispatchEvent(new Event("change"));
        const search = document.getElementById("hs-comp-search") as HTMLInputElement;
        search.value = "dicom";
        search.dispatchEvent(new Event("input"));
        const dicomCount = Array.from(document.querySelectorAll(".hs-comp-row")).filter(r => (r as HTMLElement).style.display !== "none").length;
        return { headers, total, blockCount, goCount, dicomCount };
      });
      expect(summary.headers).toEqual(["Component Name", "hyperstackhtmx Usage", "React + Shadcn Usage", "Verdict"]);
      expect(summary.total).toBe(167);
      expect(summary.blockCount).toBe(10);
      expect(summary.goCount).toBe(57);
      expect(summary.dicomCount).toBeGreaterThanOrEqual(1);
    } finally {
      cdp.close();
    }
  });

  test("10. /docs/vs-tanstack/ renders 14 capabilities comparison rows, filters, and AI verdict", async () => {
    const cdp = await newSession();
    try {
      await cdp.goto(`${baseUrl}/docs/vs-tanstack/`);
      await cdp.waitFor(() => document.querySelectorAll(".hs-ts-row").length === 14);
      const summary = await cdp.eval(() => {
        const headers = Array.from(document.querySelectorAll("thead th")).map(th => th.textContent?.trim());
        const total = document.querySelectorAll(".hs-ts-row").length;
        (document.querySelector('[data-ts-cat="scale"]') as HTMLElement).click();
        const scaleCount = Array.from(document.querySelectorAll(".hs-ts-row")).filter(r => (r as HTMLElement).style.display !== "none").length;
        (document.querySelector('[data-ts-cat="all"]') as HTMLElement).click();
        const search = document.getElementById("hs-ts-search") as HTMLInputElement;
        search.value = "indexeddb";
        search.dispatchEvent(new Event("input"));
        const idbCount = Array.from(document.querySelectorAll(".hs-ts-row")).filter(r => (r as HTMLElement).style.display !== "none").length;
        const hasAiSection = document.body.textContent?.includes("Preferred by AI Over TanStack") || false;
        return { headers, total, scaleCount, idbCount, hasAiSection };
      });
      expect(summary.headers).toEqual([
        "Capability",
        "hyperstackhtmx (Native Mechanism & Explanation)",
        "TanStack (Required Packages & Workarounds)",
        "Verdict",
      ]);
      expect(summary.total).toBe(14);
      expect(summary.scaleCount).toBe(4);
      expect(summary.idbCount).toBe(1);
      expect(summary.hasAiSection).toBe(true);
    } finally {
      cdp.close();
    }
  });

  test("11. /docs/hyperformats/ renders 12 comparison rows and HxGrid/MetaGrid ingest .mx/.fx over HTTP", async () => {
    const cdp = await newSession();
    try {
      await cdp.goto(`${baseUrl}/docs/hyperformats/`);
      await cdp.waitFor(() => document.querySelectorAll(".hs-fmt-row").length === 12);
      const docCheck = await cdp.eval(() => {
        const total = document.querySelectorAll(".hs-fmt-row").length;
        (document.querySelector('[data-fmt-cat="behavior"]') as HTMLElement).click();
        const fxCount = Array.from(document.querySelectorAll(".hs-fmt-row")).filter(r => (r as HTMLElement).style.display !== "none").length;
        (document.querySelector('[data-fmt-cat="all"]') as HTMLElement).click();
        const search = document.getElementById("hs-fmt-search") as HTMLInputElement;
        search.value = "protobuf";
        search.dispatchEvent(new Event("input"));
        const protoCount = Array.from(document.querySelectorAll(".hs-fmt-row")).filter(r => (r as HTMLElement).style.display !== "none").length;
        return { total, fxCount, protoCount };
      });
      expect(docCheck.total).toBe(12);
      expect(docCheck.fxCount).toBe(5);
      expect(docCheck.protoCount).toBe(1);

      const mxGridOk = await cdp.eval(async () => {
        const host = document.createElement("div");
        host.setAttribute("hx-grid", "");
        host.setAttribute("hx-grid-src", "/api/stock.mx");
        host.style.height = "180px";
        document.body.appendChild(host);
        (window as any).HxGrid.init(host);
        await new Promise((r) => setTimeout(r, 150));
        const mg = document.createElement("meta-grid");
        mg.setAttribute("hx-fx", "/policies/sample.fx");
        document.body.appendChild(mg);
        (window as any).HxGrid.init(mg);
        await new Promise((r) => setTimeout(r, 150));
        return {
          rowCount: (host as any)._hxGrid?.data?.length || 0,
          firstItem: (host as any)._hxGrid?.data?.[0]?.item || "",
          mgMode: (mg as any)._metaGrid?.config?.mode || "",
          mgPageSize: (mg as any)._metaGrid?.config?.pane1?.pageSize || 0,
        };
      });
      expect(mxGridOk.rowCount).toBe(2);
      expect(mxGridOk.firstItem).toBe("Aspirin | 75mg");
      expect(mxGridOk.mgMode).toBe("metagrid-ext");
      expect(mxGridOk.mgPageSize).toBe(12);
    } finally {
      cdp.close();
    }
  });

  test("12. /vibe/uikit/ switches viewports, morphism surfaces, themes, GPU pointer vars, and bottom sheet", async () => {
    const cdp = await newSession();
    try {
      await cdp.goto(`${baseUrl}/vibe/uikit/`);
      await cdp.waitFor(() => document.querySelectorAll('[hx-vibe="spotlight tilt ripple"].vss-tile').length === 9);

      const uikitCheck = await cdp.eval(async () => {
        const tick = () => new Promise((r) => setTimeout(r, 25));
        const frame = document.getElementById("uikit-device-frame") as HTMLElement;
        const card = document.querySelector("[data-surface-target]") as HTMLElement;

        (document.querySelector('[data-device-btn="tab-p"]') as HTMLElement).click();
        await tick();
        const tabClass = frame.className;

        (document.querySelector('[data-surface-btn="neo"]') as HTMLElement).click();
        await tick();
        const hasNeo = card.classList.contains("vss-neo");

        (document.querySelector('[data-uikit-theme="light"]') as HTMLElement).click();
        await tick();
        const themeAfter = document.documentElement.getAttribute("data-theme");

        const firstTile = document.querySelector('[hx-vibe="spotlight tilt ripple"].vss-tile') as HTMLElement;
        const rect = firstTile.getBoundingClientRect();
        firstTile.dispatchEvent(new PointerEvent("pointermove", {
          bubbles: true,
          clientX: rect.left + rect.width * 0.75,
          clientY: rect.top + rect.height * 0.25,
          pointerType: "mouse",
        }));
        const spotX = firstTile.style.getPropertyValue("--vss-mx");
        const tiltY = firstTile.style.getPropertyValue("--vss-ry");

        firstTile.dispatchEvent(new PointerEvent("pointerdown", {
          bubbles: true,
          clientX: rect.left + rect.width * 0.5,
          clientY: rect.top + rect.height * 0.5,
        }));
        const hasRip = firstTile.querySelectorAll(".vss-rip").length >= 1;

        firstTile.click();
        await tick();
        const sheetOpen = (document.getElementById("uikit-call-sheet") as HTMLDialogElement).open;

        return { tabClass, hasNeo, themeAfter, spotX, tiltY, hasRip, sheetOpen };
      });

      expect(uikitCheck.tabClass).toContain("max-w-[820px]");
      expect(uikitCheck.hasNeo).toBe(true);
      expect(uikitCheck.themeAfter).toBe("light");
      expect(uikitCheck.spotX).toMatch(/^\d+\.\d%$/);
      expect(uikitCheck.tiltY).toMatch(/deg$/);
      expect(uikitCheck.hasRip).toBe(true);
      expect(uikitCheck.sheetOpen).toBe(true);
    } finally {
      cdp.close();
    }
  });
});
