---
name: karpathy-guidelines
description: >-
  Surgical engineering guidelines for Hyperstack maintainers: prevent speculative
  abstractions, unverified marketing claims, dead code, and bloated diffs.
---

# Karpathy Surgical Coding Guidelines (Hyperstack)

Apply these four checks before writing or approving any diff in Hyperstack:

1. **Think First, Zero Silent Assumptions**:
   - Inspect exact symbol definitions, line numbers, and caller sites before referencing any API or claiming behavior.
   - Never assume an HTML partial, Go constructor, or attribute handler exists because its name appears in `KNOWN_ATTRIBUTES` or docs.
2. **Surgical Minimum Change**:
   - Keep `src/*.ts` engines tiny and zero-dependency; `docs/BENCHMARKS.md` + `tests/benchmarks.test.ts` enforce byte counts across the 13 core micro-engines.
   - Do not wrap single-use logic in speculative base classes or backwards-compatibility shims (especially never re-introduce HTMX 2 shims).
3. **Adversarial Diff Self-Audit**:
   - After editing runtime code or docs, grep for dead callers, `eval(`, `new Function(`, external CDN URLs (`cdn.tailwindcss.com`, `unpkg.com`), and stale numbers (`KB`, component counts, versions).
   - If a subsystem is only partially wired, log the exact gap in `docs/IMPLEMENTATION_STATUS.md` rather than claiming completion.
4. **Strict Tooling Boundary**:
   - Maintainers use `bun` and `go` only (never `node`, `npm`, `npx`, or `yarn`). App users author HTML (`hx-*`) + Go + `.mx` + `.fx` with zero `.ts`/`.tsx` or external UI kits.
