---
name: fuzzer-and-reducer
description: >-
  Adversarial input fuzzing and minimal reproducer workflow for Hyperstack's
  AST evaluators, .fx/.mx parsers, binary frame codecs, and Go auth/cookie boundaries.
---

# Fuzzer & Minimal Reproducer Workflow

Before closing any task touching a parser, evaluator, binary codec, or HTTP boundary, fuzz with hostile/malformed inputs and shrink failures into compact (<10-line) regression tests:

1. **Client Zero-Eval & Parser Boundaries (`src/`)**:
   - `safeEvaluate` / `safeExecuteAction` (`src/htmx-bolt.ts`): unmatched brackets/quotes, `__proto__`/`constructor`/`prototype` traversal, cyclic computed getters, oversized expressions, pipeline operators `|>`, empty/whitespace strings.
   - `CalcEngine.evaluate` / `evaluateFormulaAst` (`src/htmx-calc.ts`): cyclic cell refs (`=B1+1` <-> `=A1+1`), division by zero, unknown function names, unbalanced parens, trailing operators, nested `SUM(A1:Z10)` ranges.
   - `parseUsersFx` (`src/hx-users.ts`): blank comments, malformed JSON fallback, negative `flushIntervalMs`/`maxBatchSize`, unknown consent strings, case-mixed `redact` keys.
   - `HyperFrameCodec.decode` (`src/hy-hook.ts`): truncated headers (`< 16` bytes), bad magic bytes, unsupported protocol versions, lying `payloadLen` larger than trailing bytes.
   - `splitMxTableRow` (`scripts/check-contracts.ts` & `src/mx-table.ts`): escaped pipes `\|`, trailing `\`, multiline `\n` sequences.
2. **Go HTTP / Auth / Telemetry Boundaries (`go/hyperstack/`)**:
   - `SessionManager.DecodeToken` (`auth.go`): missing dot separator, truncated base64, expired timestamps, single-byte bit-flipped HMAC signatures, deleted `SessionStore` keys.
   - `SafeRedirectTarget` (`auth.go`): `//evil.com`, `https://evil.com`, `\r\n` header injection, `\\evil.com`, empty string.
   - `UsersHub` (`users.go`): forged `__hs_node` cookies, `DNT: 1` suppression, oversized/malformed `/_hs/events` JSON, sensitive `Props` casing variants (`Password`, `Authorization`, `ssn`).
3. **Reduction Rule**:
   - Whenever an edge input triggers an uncaught exception or security/invariant slip, isolate the minimal single input string/packet into a named unit test in `tests/*.test.ts` or `go/hyperstack/*_test.go`.
