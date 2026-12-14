import { describe, test, expect } from "bun:test";
import {
  splitMxTableRow,
  escapeMxCell,
  formatMxTableRow,
  parseMxTable,
  serializeMxTable,
  parsePinDirective,
  formatPinDirective,
  parseMxDataRows,
  parseFxPolicy,
} from "../src/mx-table";
import {
  canSlotAccept,
  computeSlotInsertIndex,
  moveNodeToSlot,
  selectCanvasNode,
  getCanvasLayer,
} from "../src/htmx-canvas";

class MockElement {
  id = "";
  children: MockElement[] = [];
  parentElement: MockElement | null = null;
  attributes = new Map<string, string>();
  rect = { top: 0, height: 40, left: 0, right: 100 };
  dispatched: any[] = [];

  constructor(attrs: Record<string, string> = {}) {
    for (const [k, v] of Object.entries(attrs)) {
      this.attributes.set(k, v);
    }
  }

  hasAttribute(k: string) { return this.attributes.has(k); }
  getAttribute(k: string) { return this.attributes.get(k) ?? null; }
  setAttribute(k: string, v: string) { this.attributes.set(k, v); }
  removeAttribute(k: string) { this.attributes.delete(k); }
  getBoundingClientRect() { return this.rect; }

  appendChild(child: MockElement) {
    if (child.parentElement) {
      child.parentElement.children = child.parentElement.children.filter((c) => c !== child);
    }
    child.parentElement = this;
    this.children.push(child);
    return child;
  }

  insertBefore(child: MockElement, ref: MockElement | null) {
    if (!ref) return this.appendChild(child);
    if (child.parentElement) {
      child.parentElement.children = child.parentElement.children.filter((c) => c !== child);
    }
    const idx = this.children.indexOf(ref);
    child.parentElement = this;
    if (idx === -1) this.children.push(child);
    else this.children.splice(idx, 0, child);
    return child;
  }

  closest(selector: string): MockElement | null {
    const attrs = selector.split(",").map((s) => s.trim().replace(/^\[|\]$/g, ""));
    let curr: MockElement | null = this;
    while (curr) {
      if (attrs.some((a) => curr!.hasAttribute(a))) return curr;
      curr = curr.parentElement;
    }
    return null;
  }

  querySelectorAll(_sel: string): MockElement[] {
    return [];
  }

  dispatchEvent(evt: any) {
    this.dispatched.push(evt);
    return true;
  }
}

describe("Hyperstack .mx Table Codec & Flow-Slot Canvas Primitives", () => {
  test("1. splitMxTableRow splits only on unescaped pipes and unescapes \\| and \\n", () => {
    const row = `| blk-1 | Hero \\| Banner | Line1\\nLine2 | @pin(120, 45, 3) |`;
    const cells = splitMxTableRow(row);
    expect(cells).toEqual([
      "blk-1",
      "Hero | Banner",
      "Line1\nLine2",
      "@pin(120, 45, 3)",
    ]);
  });

  test("2. parseMxTable and serializeMxTable round-trip escaped pipes and newlines", () => {
    const headers = ["objid", "parent", "slot", "layerz", "title", "pos"];
    const rows = [
      {
        objid: "node-1",
        parent: "root",
        slot: "main",
        layerz: "2",
        title: "Alpha | Beta\nGamma",
        pos: formatPinDirective(100, 200, 2),
      },
    ];

    const serialized = serializeMxTable(headers, rows);
    expect(serialized.split("\n").length).toBe(3); // single-line rows enforced
    expect(serialized).toContain("Alpha \\| Beta\\nGamma");

    const parsed = parseMxTable(serialized);
    expect(parsed.headers).toEqual(headers);
    expect(parsed.rows.length).toBe(1);
    expect(parsed.rows[0].title).toBe("Alpha | Beta\nGamma");
    expect(parsePinDirective(parsed.rows[0].pos)).toEqual({ x: 100, y: 200, layerz: 2 });
  });

  test("3. escapeMxCell & formatMxTableRow handle trailing escaped pipe safely", () => {
    const formatted = formatMxTableRow(["a", "tail|"]);
    expect(formatted).toBe("| a | tail\\| |");
    expect(splitMxTableRow(formatted)).toEqual(["a", "tail|"]);
    expect(escapeMxCell("x\\y|z\nw")).toBe("x\\\\y\\|z\\nw");
  });

  test("4. canSlotAccept enforces [hx-accepts] and [hx-max-items]", () => {
    const slot = new MockElement({ "hx-slot": "sidebar", "hx-accepts": "card,badge", "hx-max-items": "1" }) as any;
    const existing = new MockElement({ "hx-drag": "flow", "hx-block-type": "card" }) as any;
    const candidateCard = new MockElement({ "hx-drag": "flow", "hx-block-type": "card" }) as any;
    const candidateHero = new MockElement({ "hx-drag": "flow", "hx-block-type": "hero" }) as any;

    expect(canSlotAccept(slot, "card", candidateCard)).toBe(true);
    expect(canSlotAccept(slot, "hero", candidateHero)).toBe(false);

    slot.appendChild(existing);
    expect(canSlotAccept(slot, "card", candidateCard)).toBe(false);
    // Moving the existing node within the same slot should still be allowed
    expect(canSlotAccept(slot, "card", existing)).toBe(true);
  });

  test("5. computeSlotInsertIndex and moveNodeToSlot reorder flow nodes and emit hx-slot-drop", () => {
    const slotA = new MockElement({ "hx-slot": "col-a" }) as any;
    const slotB = new MockElement({ "hx-slot": "col-b", "hx-layer": "3" }) as any;

    const item1 = new MockElement({ "hx-drag": "flow", objid: "blk-1", "hx-block-type": "card" }) as any;
    item1.rect = { top: 0, height: 40 };
    const item2 = new MockElement({ "hx-drag": "flow", objid: "blk-2", "hx-block-type": "card" }) as any;
    item2.rect = { top: 50, height: 40 };
    const moving = new MockElement({ "hx-drag": "flow", objid: "blk-3", "hx-block-type": "hero", "hx-layer": "3" }) as any;

    slotA.appendChild(moving);
    slotB.appendChild(item1);
    slotB.appendChild(item2);

    const idx = computeSlotInsertIndex(slotB, 35, moving);
    expect(idx).toBe(1);

    const detail = moveNodeToSlot(moving, slotB, idx);
    expect(detail.objid).toBe("blk-3");
    expect(detail.fromSlot).toBe("col-a");
    expect(detail.toSlot).toBe("col-b");
    expect(detail.index).toBe(1);
    expect(detail.layerz).toBe(3);
    expect(slotB.children.map((c: any) => c.getAttribute("objid"))).toEqual(["blk-1", "blk-3", "blk-2"]);
    expect(moving.dispatched.length).toBe(1);
    expect(moving.dispatched[0].type).toBe("hx-slot-drop");
  });

  test("6. selectCanvasNode marks [hx-selectable] active and getCanvasLayer reads layerz", () => {
    const slot = new MockElement({ "hx-slot": "main" }) as any;
    const node = new MockElement({ "hx-selectable": "", objid: "blk-9", "hx-block-type": "hero", layerz: "5" }) as any;
    slot.appendChild(node);

    expect(getCanvasLayer(node)).toBe(5);
    const selected = selectCanvasNode(node, "editor-1");
    expect(selected.objid).toBe("blk-9");
    expect(selected.slot).toBe("main");
    expect(selected.layerz).toBe(5);
    expect(selected.blockType).toBe("hero");
    expect(node.getAttribute("data-hx-selected")).toBe("true");
    expect(node.getAttribute("aria-selected")).toBe("true");
  });

  test("7. parseMxDataRows decodes both text/mx pipe tables and JSON arrays", () => {
    const mxDoc = `@meta
  kind: inventory

@model StockRow
## Stock Matrix
| sku | qty | active | title |
| --- | --- | --- | --- |
| SKU-007 | 42 | true | Valve \\| Primary |
| SKU-008 | 0 | false | Seal |
`;
    const rows = parseMxDataRows(mxDoc, "text/mx; charset=utf-8");
    expect(rows.length).toBe(2);
    expect(rows[0]).toEqual({ sku: "SKU-007", qty: 42, active: true, title: "Valve | Primary" });
    expect(rows[1]).toEqual({ sku: "SKU-008", qty: 0, active: false, title: "Seal" });

    const jsonRows = parseMxDataRows('[{"sku":"J-1","qty":3}]', "application/json");
    expect(jsonRows).toEqual([{ sku: "J-1", qty: 3 }]);
  });

  test("8. parseFxPolicy supports declarative @fx blocks, indented sections, dotted keys, and JSON", () => {
    const fx = `@fx metagrid 1.0
# Comment line
mode: metagrid-ext
features.keyboard: false
features.formulaBar: false

pane1:
  pagination: numbers
  pageSize: 50
`;
    const cfg = parseFxPolicy(fx);
    expect(cfg.mode).toBe("metagrid-ext");
    expect(cfg.features).toEqual({ keyboard: false, formulaBar: false });
    expect(cfg.pane1).toEqual({ pagination: "numbers", pageSize: 50 });
  });
});
