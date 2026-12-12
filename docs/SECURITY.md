# 🛡️ Security & Hostile-Input Defense Model

`Hyperstack` operates on a hypermedia architecture where the server is the single source of truth. This document establishes the formal security rules, Content Security Policy (CSP) guidelines, and injection mitigations.

---

## 🔒 1. Out-of-Band (OOB) HTML Injection Defense

### Threat
If user-generated content (e.g. comments, usernames) is rendered raw into server-streamed HTML without escaping, malicious users could inject `hx-swap-oob="true"` or arbitrary `<script>` tags to overwrite sensitive UI elements (such as navigation bars or form action buttons).

### Defense Mandate
1. **Server-Side Template Escaping**: All server templates (Go `html/template`, Python `Jinja2`, Rust `Askama`, C# `Razor`) MUST HTML-escape user variables by default.
2. **Safe Swap Targets**: `Hyperstack` restricts OOB swaps to elements with explicit IDs and warns if an untrusted swap target attempts to replace `document.body` or `document.head`.

---

## 📋 2. Content Security Policy (CSP) Compatibility & Zero-Eval Guarantees

`Hyperstack` is designed to operate under strict CSP environments **without requiring `'unsafe-eval'` or `'unsafe-inline'`**.

### Zero-Eval Safe Evaluator Mode
When running in high-security enterprise environments, activate strict CSP mode:

```javascript
Hyperstack.config.strictCSP = true;
```

In Hyperstack's runtime:
1. `new Function()` and `eval()` are **never used** anywhere across `htmx-bolt.js`, `htmx-calc.js`, `hy-hook.js`, `hx-users.js`, or any other compiled engine in `public/`.
2. All `hx-text`, `hx-show`, `hx-class`, `hx-style`, `hx-model`, `hx-action`, and `hx-calc` formulas/expressions are parsed deterministically by internal recursive-descent AST evaluators (`evaluateExpression` / `executeAction` in `src/htmx-bolt.ts` and `evaluateFormulaAst` in `src/htmx-calc.ts`).
3. This guarantees strict CSP compliance (`script-src 'self'`) out of the box without runtime JIT `EvalError` fallbacks.

### Recommended Production CSP Header

```http
Content-Security-Policy: default-src 'self'; script-src 'self' 'nonce-rAnd0m123'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none';
```

### JSON-Based State Parsing
`HxBolt` supports declarative JSON state via safe `<script type="application/json" hx-state>` children, avoiding string evaluation and adhering strictly to CSP nonces.

```html
<div hx-state>
  <script type="application/json" hx-state nonce="rAnd0m123">
    {
      "user": "Alice",
      "balance": 1500.0
    }
  </script>
  <span hx-text="user"></span>
</div>
```

---

## 🔑 3. CSRF (Cross-Site Request Forgery) Token Docking

To prevent unauthorized form mutations and state modifications, `Hyperstack` automatically docks CSRF tokens from the document `<meta>` tag into all outgoing requests.

```html
<!-- In HTML Header -->
<meta name="csrf-token" content="d83f9a2b8e4c71a0">
```

`htmx` automatically attaches this header to all `hx-post`, `hx-put`, `hx-patch`, and `hx-delete` requests via `X-CSRF-Token` or `HX-Headers`.

---

## 🚫 4. DOM Clobbering & Sandbox Isolation

`Hyperstack` attributes use the standardized `hx-*` prefix and access state through explicit proxy sandboxes (`$store`, `$refs`, `$el`, `$event`, `$form`) rather than polluting the global `window` object with element IDs.

---

## 🔬 5. Universal Diagnostics & Anomaly Detection

All micro-engines report numbered errors conforming to `[@diag CODE]` taxonomy. In `strictMode: true`, invalid attribute mutations, circular DAG cycles, or unauthenticated state mutations throw immediate descriptive exceptions preventing silent state corruption.
