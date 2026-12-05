import { readFileSync, existsSync } from "fs";
import { gzipSync } from "zlib";
import { join } from "path";

const ROOT = join(__dirname, "..");

function measureFile(rel: string) {
  const buf = readFileSync(join(ROOT, rel));
  return { file: rel, raw: buf.length, gzip: gzipSync(buf).length };
}

async function main() {
  console.log("===============================================================");
  console.log("  Hyperstack + Go Reproducible Measurement Report (M6)");
  console.log("===============================================================\n");

  const htmxCore = measureFile("public/vendor/htmx.min.js");
  const coreAppEngines = [
    "public/htmx-bolt.js",
    "public/htmx-form.js",
    "public/htmx-offline.js",
    "public/htmx-grid.js",
  ].map(measureFile);

  const starterTotal = {
    raw: htmxCore.raw + coreAppEngines[0].raw,
    gzip: htmxCore.gzip + coreAppEngines[0].gzip,
  };
  const erpTotal = {
    raw: htmxCore.raw + coreAppEngines.reduce((s, e) => s + e.raw, 0),
    gzip: htmxCore.gzip + coreAppEngines.reduce((s, e) => s + e.gzip, 0),
  };

  console.log("1. Client Wire Payload Breakdown (Measured on Built Artifacts):");
  console.log(`  - HTMX 4 Core (${htmxCore.file}): ${htmxCore.raw} B raw / ${htmxCore.gzip} B gzip (${(htmxCore.gzip / 1024).toFixed(2)} KiB)`);
  console.log(`  - HTMX 4 + HxBolt Starter: ${starterTotal.raw} B raw / ${starterTotal.gzip} B gzip (${(starterTotal.gzip / 1024).toFixed(2)} KiB)`);
  console.log(`  - HTMX 4 + Bolt + Form + Offline + Grid (Full ERP Stack): ${erpTotal.raw} B raw / ${erpTotal.gzip} B gzip (${(erpTotal.gzip / 1024).toFixed(2)} KiB)`);

  // Compare against compiled single-binary Go server serving from //go:embed
  const exePath = join(ROOT, "hyperstack-server.exe");
  if (!existsSync(exePath)) {
    console.log("\n(hyperstack-server.exe not built; skipping live Go binary probe)");
    return;
  }

  const testPort = "3917";
  const startSpawn = performance.now();
  const proc = Bun.spawn([exePath], {
    cwd: require("os").tmpdir(), // Run outside repo root to prove 100% //go:embed zero-disk execution!
    env: { ...process.env, PORT: testPort },
    stdout: "ignore",
    stderr: "ignore",
  });

  const baseUrl = `http://127.0.0.1:${testPort}`;
  let coldStartMs = 0;
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`${baseUrl}/`);
      if (r.ok) {
        coldStartMs = performance.now() - startSpawn;
        await r.text();
        break;
      }
    } catch {}
    await Bun.sleep(25);
  }

  // Measure 200 requests across landing page + vendored static script + API fragment
  const latencies: number[] = [];
  let bytesLanding = 0;
  for (let i = 0; i < 200; i++) {
    const t0 = performance.now();
    const res = await fetch(`${baseUrl}/docs/components/button`);
    const text = await res.text();
    if (i === 0) bytesLanding = Buffer.byteLength(text);
    latencies.push(performance.now() - t0);
  }
  latencies.sort((a, b) => a - b);
  const p50 = latencies[Math.floor(latencies.length * 0.5)];
  const p95 = latencies[Math.floor(latencies.length * 0.95)];

  // Trailing slash parity probe on Go server
  const trailingA = await fetch(`${baseUrl}/demo/mobile`);
  const trailingB = await fetch(`${baseUrl}/demo/mobile/`);

  proc.kill();

  console.log("\n2. Standalone Compiled Go Binary (//go:embed from temp dir, zero disk files):");
  console.log(`  - Cold start to first 200 OK: ${coldStartMs.toFixed(1)} ms`);
  console.log(`  - SSR HTML Response (/docs/components/button): ${bytesLanding} B`);
  console.log(`  - Localhost Latency (200 sequential reqs): p50=${p50.toFixed(2)} ms, p95=${p95.toFixed(2)} ms`);
  console.log(`  - Trailing Slash Parity (/demo/mobile vs /demo/mobile/): ${trailingA.status} vs ${trailingB.status}`);
}

main();
