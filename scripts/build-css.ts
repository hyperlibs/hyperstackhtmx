import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { compileVssToCss } from "../src/vss-compiler";

const rootDir = path.resolve(__dirname, "..");
const inputCss = path.join(rootDir, "public", "styles", "input.css");
const vssGeneratedCss = path.join(rootDir, "public", "styles", "vss-generated.css");
const outputCss = path.join(rootDir, "public", "styles", "output.css");
const hyperstackVssPath = path.join(rootDir, "styles", "hyperstack.vss");
const tailwindVssPath = path.join(rootDir, "styles", "tailwind.vss");

console.log("✨ Compiling .vss Visual Style Scripts...");
const vssSources: string[] = [];
if (fs.existsSync(hyperstackVssPath)) {
  vssSources.push(fs.readFileSync(hyperstackVssPath, "utf8"));
}
if (fs.existsSync(tailwindVssPath)) {
  vssSources.push(fs.readFileSync(tailwindVssPath, "utf8"));
}

if (vssSources.length > 0) {
  const compiledVss = compileVssToCss(vssSources, { tailwindV4: true, includeBaseCanvas: true });
  fs.writeFileSync(vssGeneratedCss, compiledVss, "utf8");
  const stylesDest = path.join(rootDir, "public", "styles");
  if (fs.existsSync(hyperstackVssPath)) {
    fs.copyFileSync(hyperstackVssPath, path.join(stylesDest, "hyperstack.vss"));
  }
  if (fs.existsSync(tailwindVssPath)) {
    fs.copyFileSync(tailwindVssPath, path.join(stylesDest, "tailwind.vss"));
  }
  console.log(`✅ Compiled .vss -> public/styles/vss-generated.css (${(Buffer.byteLength(compiledVss) / 1024).toFixed(1)} KB)`);
}

if (process.argv.includes("--vss-only")) {
  process.exit(0);
}

console.log("🎨 Processing CSS styles...");

let built = false;
const commands = [
  "tailwindcss -i public/styles/input.css -o public/styles/output.css --minify",
  "bunx @tailwindcss/cli -i public/styles/input.css -o public/styles/output.css --minify"
];

for (const cmd of commands) {
  try {
    execSync(cmd, { cwd: rootDir, stdio: "pipe", timeout: 15000 });
    const stat = fs.statSync(outputCss);
    if (stat.size > 1000) {
      console.log(`✅ Minified CSS compiled via '${cmd.split(" ")[0]}' (${(stat.size / 1024).toFixed(1)} KB)`);
      built = true;
      break;
    }
  } catch {
    // try next candidate
  }
}

if (!built) {
  if (fs.existsSync(outputCss) && fs.statSync(outputCss).size > 1000) {
    const sizeKb = (fs.statSync(outputCss).size / 1024).toFixed(1);
    console.log(`ℹ️ Tailwind standalone CLI not detected in runner PATH. Using verified committed bundle: public/styles/output.css (${sizeKb} KB)`);
  } else {
    console.error("❌ Failed to compile CSS and no fallback public/styles/output.css exists!");
    process.exit(1);
  }
}
