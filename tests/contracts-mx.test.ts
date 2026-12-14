import { describe, test, expect } from "bun:test";
import { readFileSync, existsSync } from "fs";
import { splitMxTableRow, parseMxTables } from "../scripts/check-contracts";

describe("M3 .mx Schema Sovereignty & Escaped Pipe Table Parsing", () => {
  test("splitMxTableRow preserves escaped pipes (\\|) and newlines (\\n)", () => {
    const row = '| hx-validate | form | string | Rules (`required \\| email`) | line1\\nline2 |';
    const cells = splitMxTableRow(row);
    expect(cells).toEqual([
      "hx-validate",
      "form",
      "string",
      "Rules (`required | email`)",
      "line1\nline2",
    ]);
  });

  test("schema/hyperstack.mx parses cleanly with all core directives and custom elements", () => {
    expect(existsSync("schema/hyperstack.mx")).toBe(true);
    const src = readFileSync("schema/hyperstack.mx", "utf8");
    const parsed = parseMxTables(src, "schema/hyperstack.mx");
    expect(parsed.errors).toEqual([]);
    expect(parsed.meta.project).toBe("hyperstackhtmx");
    expect(parsed.meta.htmx_target).toBe("4.0+");

    const directiveNames = new Set<string>();
    const elementTags = new Set<string>();
    for (const t of parsed.tables) {
      if (t.model === "DirectiveSpec") {
        t.rows.forEach((r) => directiveNames.add(r.name));
      }
      if (t.model === "ElementSpec") {
        t.rows.forEach((r) => elementTags.add(r.tag));
      }
    }

    for (const reqAttr of [
      "hx-get", "hx-state", "hx-url-sync", "hx-grid-src", "hx-grid-threshold",
      "hx-cache", "hx-prefetch", "hx-offline", "hx-slot", "hx-accepts", "hy-hook"
    ]) {
      expect(directiveNames.has(reqAttr)).toBe(true);
    }
    for (const reqEl of ["app-shellui", "app-bar", "app-seg", "app-layer", "meta-grid", "hx-partial"]) {
      expect(elementTags.has(reqEl)).toBe(true);
    }
  });

  test("generated schema/hyperstack.json tracks schema/hyperstack.mx", () => {
    const json = JSON.parse(readFileSync("schema/hyperstack.json", "utf8"));
    expect(json.canonicalSource).toBe("schema/hyperstack.mx");
    expect(json.definitions.attributes.properties["hx-url-sync"]).toBeTruthy();
    expect(json.definitions.attributes.properties["hx-cache"]).toBeTruthy();
  });
});
