import fs from "fs";
import path from "path";

const ROOT = path.resolve(__dirname, "..");

/**
 * Splits a single-line `.mx` pipe table row respecting escaped pipes (`\|`)
 * and escaped newlines (`\n`), matching HMLR `parser_mx.rs`.
 */
export function splitMxTableRow(line: string): string[] {
  const trimmed = line.trim();
  const hasLeading = trimmed.startsWith("|");
  const hasTrailing = trimmed.endsWith("|") && !trimmed.endsWith("\\|");
  const inner = trimmed.slice(hasLeading ? 1 : 0, hasTrailing ? -1 : trimmed.length);
  const cells: string[] = [];
  let current = "";
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (ch === "\\" && i + 1 < inner.length) {
      const next = inner[i + 1];
      if (next === "|") {
        current += "|";
        i++;
        continue;
      }
      if (next === "n") {
        current += "\n";
        i++;
        continue;
      }
    }
    if (ch === "|") {
      cells.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export interface MxTable {
  heading: string;
  model: string;
  headers: string[];
  rows: Record<string, string>[];
}

export function parseMxTables(content: string, fileLabel = "schema.mx"): {
  tables: MxTable[];
  meta: Record<string, string>;
  errors: string[];
} {
  const lines = content.split(/\r?\n/);
  const meta: Record<string, string> = {};
  const tables: MxTable[] = [];
  const errors: string[] = [];

  let inFence = false;
  let inMeta = false;
  let pendingHeading = "";
  let pendingModel = "";
  let activeTable: MxTable | null = null;

  const flushTable = () => {
    if (activeTable) {
      tables.push(activeTable);
      activeTable = null;
    }
  };

  for (let idx = 0; idx < lines.length; idx++) {
    const raw = lines[idx];
    const trimmed = raw.trim();
    const lineNo = idx + 1;

    if (trimmed.startsWith("```")) {
      inFence = !inFence;
      flushTable();
      continue;
    }
    if (inFence) continue;

    if (trimmed === "@meta") {
      flushTable();
      inMeta = true;
      continue;
    }
    if (trimmed.startsWith("@type") || trimmed.startsWith("@model") || trimmed === "---") {
      flushTable();
      inMeta = false;
      continue;
    }
    if (inMeta) {
      if (!trimmed || trimmed.startsWith("#")) {
        inMeta = false;
      } else {
        const cIdx = trimmed.indexOf(":");
        if (cIdx > 0) meta[trimmed.slice(0, cIdx).trim()] = trimmed.slice(cIdx + 1).trim();
        continue;
      }
    }

    if (trimmed.startsWith("##")) {
      flushTable();
      const parts = trimmed.replace(/^#+\s*/, "").split("|");
      pendingHeading = parts[0]?.trim() || "";
      pendingModel = (parts[1] || "").replace("@model", "").trim();
      continue;
    }

    if (trimmed.startsWith("|")) {
      const cells = splitMxTableRow(trimmed);
      if (!activeTable) {
        activeTable = { heading: pendingHeading, model: pendingModel, headers: cells, rows: [] };
        continue;
      }
      if (cells.every(c => /^:?-{2,}:?$/.test(c))) continue;
      if (cells.length !== activeTable.headers.length) {
        errors.push(`${fileLabel}:${lineNo}: expected ${activeTable.headers.length} columns (${activeTable.headers.join(", ")}), got ${cells.length}`);
        continue;
      }
      const row: Record<string, string> = {};
      activeTable.headers.forEach((h, i) => { row[h] = cells[i] ?? ""; });
      activeTable.rows.push(row);
    } else if (trimmed === "") {
      flushTable();
    } else {
      flushTable();
    }
  }
  flushTable();

  return { tables, meta, errors };
}

function collectFiles(dir: string, ext: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === "dist" || entry.name === ".git") continue;
      results.push(...collectFiles(full, ext));
    } else if (entry.name.endsWith(ext)) {
      results.push(full);
    }
  }
  return results;
}

const DYNAMIC_PREFIXES = [
  "hx-on:", "hx-bind:", "hx-model.", "hx-action-", "hx-msg-",
  "hx-state:", "hx-transition:", "hx-validate:", "hx-stream:", "hx-matrix:",
  "hx-role.", "hx-can.", "hx-err-"
];

function stripNonDomBlocks(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<script\b[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[\s\S]*?<\/style>/gi, "")
    .replace(/<pre\b[\s\S]*?<\/pre>/gi, "")
    .replace(/<code\b[\s\S]*?<\/code>/gi, "");
}

function extractOpenTags(html: string): Array<{ tag: string; attrsRaw: string; index: number }> {
  const cleaned = stripNonDomBlocks(html);
  const out: Array<{ tag: string; attrsRaw: string; index: number }> = [];
  const re = /<([a-zA-Z][a-zA-Z0-9-]*)(\s[^>]*)?>/g;
  for (const m of cleaned.matchAll(re)) {
    out.push({ tag: m[1].toLowerCase(), attrsRaw: m[2] || "", index: m.index || 0 });
  }
  return out;
}

function main() {
  const schemaMxPath = path.join(ROOT, "schema", "hyperstack.mx");
  if (!fs.existsSync(schemaMxPath)) {
    console.error("❌ Missing canonical schema/hyperstack.mx");
    process.exit(1);
  }

  const schemaParsed = parseMxTables(fs.readFileSync(schemaMxPath, "utf8"), "schema/hyperstack.mx");
  const allErrors: string[] = [...schemaParsed.errors];

  const validAttrs = new Set<string>();
  const validElements = new Set<string>();
  const directiveRows: Record<string, string>[] = [];
  const errorRows: Record<string, string>[] = [];

  for (const t of schemaParsed.tables) {
    if (t.model === "DirectiveSpec") {
      for (const r of t.rows) {
        if (r.name) validAttrs.add(r.name.toLowerCase());
        directiveRows.push(r);
      }
    } else if (t.model === "ElementSpec") {
      for (const r of t.rows) {
        if (r.tag) validElements.add(r.tag.toLowerCase());
      }
    } else if (t.model === "ErrorSpec") {
      errorRows.push(...t.rows);
    }
  }

  // Validate all `.mx` files across repo
  const mxFiles = [
    ...collectFiles(path.join(ROOT, "schema"), ".mx"),
    ...collectFiles(path.join(ROOT, "docs"), ".mx"),
    ...collectFiles(path.join(ROOT, "skills"), ".mx"),
    ...collectFiles(path.join(ROOT, ".agents"), ".mx"),
    ...["hmlr.mx", "htmfx.mx", "scope.mx", "README.mx", "AGENTS.mx", "CHANGELOG.mx", "SECURITY.mx"]
      .map(f => path.join(ROOT, f))
      .filter(p => fs.existsSync(p)),
  ];
  for (const mf of mxFiles) {
    if (mf === schemaMxPath) continue;
    const rel = path.relative(ROOT, mf);
    const parsed = parseMxTables(fs.readFileSync(mf, "utf8"), rel);
    allErrors.push(...parsed.errors);
  }

  // Validate HTML files against `schema/hyperstack.mx`
  const htmlFiles = [
    ...collectFiles(path.join(ROOT, "views"), ".html"),
    path.join(ROOT, "public", "docs", "index.html"),
  ].filter(f => fs.existsSync(f));

  const unknownAttrsSeen = new Map<string, string[]>();
  const unknownElsSeen = new Map<string, string[]>();

  for (const hf of htmlFiles) {
    const rel = path.relative(ROOT, hf);
    const content = fs.readFileSync(hf, "utf8");
    const tags = extractOpenTags(content);

    for (const { tag, attrsRaw } of tags) {
      if (/^(app|meta|hx|hy)-/.test(tag) && !validElements.has(tag)) {
        const list = unknownElsSeen.get(tag) || [];
        list.push(rel);
        unknownElsSeen.set(tag, list);
      }
      if (!attrsRaw) continue;
      // Match attribute tokens outside quoted strings
      const strippedQuotes = attrsRaw.replace(/"[^"]*"|'[^']*'/g, '""');
      for (const am of strippedQuotes.matchAll(/\b(h[xy]-[a-z0-9_.:-]+)(?=[\s=>/]|$)/gi)) {
        const attr = am[1].toLowerCase();
        if (DYNAMIC_PREFIXES.some(p => attr.startsWith(p))) continue;
        if (!validAttrs.has(attr)) {
          const list = unknownAttrsSeen.get(attr) || [];
          list.push(rel);
          unknownAttrsSeen.set(attr, list);
        }
      }
    }
  }

  for (const [el, files] of unknownElsSeen) {
    allErrors.push(`Undeclared custom element <${el}> in ${[...new Set(files)].join(", ")}`);
  }
  for (const [attr, files] of unknownAttrsSeen) {
    allErrors.push(`Undeclared Hyperstack attribute [${attr}] in ${[...new Set(files)].join(", ")}`);
  }

  // Optional projection to schema/hyperstack.json for external IDE/AI JSON interop
  if (process.argv.includes("--sync-json")) {
    const jsonPath = path.join(ROOT, "schema", "hyperstack.json");
    const existing = fs.existsSync(jsonPath) ? JSON.parse(fs.readFileSync(jsonPath, "utf8")) : {};
    const properties: Record<string, any> = {};
    for (const r of directiveRows) {
      properties[r.name] = {
        engine: r.engine,
        description: r.description,
        type: r.kind,
        example: r.example,
      };
    }
    const errorCatalog: Record<string, string> = {};
    for (const er of errorRows) {
      if (er.code) errorCatalog[er.code] = er.message;
    }
    const projected = {
      $schema: existing.$schema || "http://json-schema.org/draft-07/schema#",
      title: "Hyperstack HTML Schema (Generated from schema/hyperstack.mx)",
      version: schemaParsed.meta.version || existing.version || "1.2.0",
      canonicalSource: "schema/hyperstack.mx",
      description: "Generated JSON Schema interop projection from schema/hyperstack.mx.",
      definitions: {
        attributes: {
          type: "object",
          properties,
        },
        customElements: Array.from(validElements).sort(),
        scopeVariables: existing.definitions?.scopeVariables || {},
        errorCatalog,
      },
    };
    fs.writeFileSync(jsonPath, JSON.stringify(projected, null, 2) + "\n", "utf8");
    console.log(`  ✓ Synchronized schema/hyperstack.json (${Object.keys(properties).length} attributes, ${validElements.size} elements)`);
  }

  if (allErrors.length > 0) {
    console.error(`❌ Contract check failed with ${allErrors.length} error(s):`);
    for (const e of allErrors) console.error(`  - ${e}`);
    process.exit(1);
  }

  console.log(`✅ Contracts verified: ${validAttrs.size} attributes, ${validElements.size} custom elements across ${mxFiles.length} .mx files and ${htmlFiles.length} HTML views.`);
}

main();
