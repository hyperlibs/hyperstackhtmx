import { describe, test, expect } from "bun:test";
import { readFileSync, existsSync } from "fs";
import { join } from "path";
import { HxVibe, formatBytes, formatRelTime, applyMask, isKeyAllowed } from "../src/htmx-vibe";

describe("Batch 1: Universal hx-component Contract & HxVibe Upgrades", () => {
  test("1. Files exist and route is registered", () => {
    expect(existsSync(join(process.cwd(), "views/components/hx-component.html"))).toBe(true);
    expect(existsSync(join(process.cwd(), "go/components/hx_component.go"))).toBe(true);
    expect(existsSync(join(process.cwd(), "go/components/hx_component_test.go"))).toBe(true);
    expect(readFileSync(join(process.cwd(), "server.ts"), "utf-8")).toContain('"hx-component"');
    expect(readFileSync(join(process.cwd(), "scripts/build-static.ts"), "utf-8")).toContain('"hx-component"');
  });

  test("2. Universal fn formatters: formatBytes & formatRelTime", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(1024)).toBe("1.00 KB");
    expect(formatBytes(5242880)).toBe("5.00 MB");
    const past = new Date(Date.now() - 5 * 60 * 1000);
    expect(formatRelTime(past)).toContain("minute");
  });

  test("3. Universal fn input guards: applyMask & isKeyAllowed", () => {
    expect(applyMask("5551234567", "(999) 999-9999")).toBe("(555) 123-4567");
    expect(isKeyAllowed("5", "int")).toBe(true);
    expect(isKeyAllowed("a", "int")).toBe(false);
    expect(isKeyAllowed("a", "alpha")).toBe(true);
    expect(isKeyAllowed("F", "hex")).toBe(true);
    expect(isKeyAllowed("z", "hex")).toBe(false);
  });

  test("4. HxVibe exports Batch 1 primitives", () => {
    expect(typeof HxVibe.initPageFlip).toBe("function");
    expect(typeof HxVibe.initDock).toBe("function");
    expect(typeof HxVibe.initNumberTicker).toBe("function");
    expect(typeof HxVibe.initMarquee).toBe("function");
    expect(typeof HxVibe.initBeam).toBe("function");
    expect(typeof HxVibe.initComponents).toBe("function");
    expect(typeof HxVibe.showBlip).toBe("function");
  });
});
