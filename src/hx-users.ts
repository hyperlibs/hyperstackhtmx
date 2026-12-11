/**
 * Hyperstack hx-users Engine (.fx Policy Interpreter + Identity / Telemetry Runtime)
 *
 * Strictly CSP Level 3 and Cloudflare Kitesurf safe (no dynamic evaluation).
 * Bridges Go's Session + UsersMiddleware (__hs_vid, __hs_node, UA/CH hints, /_hs/events)
 * with HxBolt reactive RBAC state and offline IndexedDB beacon queueing.
 */

export interface UsersFxConfig {
  endpoint: string;
  contextEndpoint: string;
  track: string[];
  respectDNT: boolean;
  consent: 'implicit' | 'required';
  offlineQueue: boolean;
  flushIntervalMs: number;
  maxBatchSize: number;
  syncAuth: boolean;
  redact: string[];
}

export interface UserRuntimeContext {
  authenticated: boolean;
  userId?: string;
  roles: string[];
  permissions: string[];
  visitorId?: string;
  stickyNode?: string;
  deviceType: string;
  browser: string;
  os: string;
  isMobile: boolean;
  isBot: boolean;
  consentGranted: boolean;
}

export interface TrackedUserEvent {
  name: string;
  path: string;
  target?: string;
  viewport: string;
  props?: Record<string, string>;
  ts: number;
}

interface QueuedEventBatch {
  id: string;
  endpoint: string;
  events: TrackedUserEvent[];
  ts: number;
}

const DEFAULT_FX_CONFIG: UsersFxConfig = {
  endpoint: '/_hs/events',
  contextEndpoint: '/_hs/users/context',
  track: ['views', 'clicks'],
  respectDNT: true,
  consent: 'implicit',
  offlineQueue: true,
  flushIntervalMs: 5000,
  maxBatchSize: 25,
  syncAuth: true,
  redact: ['password', 'pass', 'pwd', 'token', 'secret', 'authorization', 'cookie', 'ssn', 'cvv', 'pin'],
};

const USERS_DB_NAME = 'HyperstackUsersDB';
const USERS_DB_VERSION = 1;
const STORE_BATCHES = 'eventBatches';

function parseBoolFlag(raw: string, fallback: boolean): boolean {
  const v = raw.trim().toLowerCase();
  if (v === 'true' || v === '1' || v === 'yes') return true;
  if (v === 'false' || v === '0' || v === 'no') return false;
  return fallback;
}

function parseListValue(raw: string): string[] {
  const cleaned = raw.trim().replace(/^\[|\]$/g, '');
  return cleaned
    .split(',')
    .map((s) => s.trim().replace(/^['"]|['"]$/g, ''))
    .filter(Boolean);
}

/**
 * Deterministically parses a declarative .fx policy (file or inline block).
 */
export function parseUsersFx(source: string, base: UsersFxConfig = DEFAULT_FX_CONFIG): UsersFxConfig {
  const cfg: UsersFxConfig = {
    ...base,
    track: [...base.track],
    redact: [...base.redact],
  };
  if (!source || !source.trim()) return cfg;

  const trimmed = source.trim();
  if (trimmed.startsWith('{')) {
    try {
      const obj = JSON.parse(trimmed);
      if (typeof obj.endpoint === 'string') cfg.endpoint = obj.endpoint;
      if (typeof obj.contextEndpoint === 'string') cfg.contextEndpoint = obj.contextEndpoint;
      if (Array.isArray(obj.track)) cfg.track = obj.track.map(String);
      if (typeof obj.respectDNT === 'boolean') cfg.respectDNT = obj.respectDNT;
      if (obj.consent === 'required' || obj.consent === 'implicit') cfg.consent = obj.consent;
      if (typeof obj.offlineQueue === 'boolean') cfg.offlineQueue = obj.offlineQueue;
      if (typeof obj.flushIntervalMs === 'number' && obj.flushIntervalMs > 0) cfg.flushIntervalMs = obj.flushIntervalMs;
      if (typeof obj.maxBatchSize === 'number' && obj.maxBatchSize > 0) cfg.maxBatchSize = obj.maxBatchSize;
      if (typeof obj.syncAuth === 'boolean') cfg.syncAuth = obj.syncAuth;
      if (Array.isArray(obj.redact)) cfg.redact = obj.redact.map((r: any) => String(r).toLowerCase());
      return cfg;
    } catch {
      // Fall through to line-by-line .fx parser
    }
  }

  for (const rawLine of source.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#') || line.startsWith('//') || line.startsWith('@fx')) continue;
    const colon = line.indexOf(':');
    if (colon <= 0) continue;
    const key = line.slice(0, colon).trim().toLowerCase();
    const val = line.slice(colon + 1).trim();

    switch (key) {
      case 'endpoint':
        if (val) cfg.endpoint = val;
        break;
      case 'contextendpoint':
      case 'context-endpoint':
        if (val) cfg.contextEndpoint = val;
        break;
      case 'track':
        cfg.track = parseListValue(val);
        break;
      case 'respectdnt':
      case 'respect-dnt':
        cfg.respectDNT = parseBoolFlag(val, cfg.respectDNT);
        break;
      case 'consent':
        if (val.toLowerCase() === 'required' || val.toLowerCase() === 'implicit') {
          cfg.consent = val.toLowerCase() as 'implicit' | 'required';
        }
        break;
      case 'offlinequeue':
      case 'offline-queue':
        cfg.offlineQueue = parseBoolFlag(val, cfg.offlineQueue);
        break;
      case 'flushintervalms':
      case 'flush-interval-ms': {
        const n = parseInt(val, 10);
        if (!isNaN(n) && n > 0) cfg.flushIntervalMs = n;
        break;
      }
      case 'maxbatchsize':
      case 'max-batch-size': {
        const n = parseInt(val, 10);
        if (!isNaN(n) && n > 0) cfg.maxBatchSize = n;
        break;
      }
      case 'syncauth':
      case 'sync-auth':
        cfg.syncAuth = parseBoolFlag(val, cfg.syncAuth);
        break;
      case 'redact':
        cfg.redact = parseListValue(val).map((s) => s.toLowerCase());
        break;
    }
  }

  return cfg;
}

export function classifyClientBrowser(uaInput?: string, widthInput?: number): {
  deviceType: string;
  browser: string;
  os: string;
  viewport: string;
} {
  const ua = (uaInput ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '')).toLowerCase();
  const width = widthInput ?? (typeof window !== 'undefined' ? window.innerWidth : 1280);

  let viewport = 'desktop';
  if (width < 640) viewport = 'mobile';
  else if (width < 1024) viewport = 'tablet';
  else if (width >= 1920) viewport = 'tv';

  const isBot = ua.includes('bot') || ua.includes('crawler') || ua.includes('spider') || ua.includes('headless');
  let deviceType = viewport;
  if (isBot) deviceType = 'bot';
  else if (ua.includes('ipad') || ua.includes('tablet')) deviceType = 'tablet';
  else if (ua.includes('mobile') || ua.includes('iphone') || (ua.includes('android') && !ua.includes('tablet'))) deviceType = 'mobile';

  let browser = 'Other';
  if (isBot) browser = 'Bot';
  else if (ua.includes('edg/')) browser = 'Edge';
  else if (ua.includes('chrome/')) browser = 'Chrome';
  else if (ua.includes('firefox/')) browser = 'Firefox';
  else if (ua.includes('safari/')) browser = 'Safari';

  let os = 'Other';
  if (ua.includes('android')) os = 'Android';
  else if (ua.includes('iphone') || ua.includes('ipad')) os = 'iOS';
  else if (ua.includes('windows')) os = 'Windows';
  else if (ua.includes('mac os x') || ua.includes('macintosh')) os = 'macOS';
  else if (ua.includes('linux')) os = 'Linux';

  return { deviceType, browser, os, viewport };
}

export function redactEventProps(
  props: Record<string, any> | undefined,
  redactKeys: string[]
): Record<string, string> | undefined {
  if (!props) return undefined;
  const blocked = new Set(redactKeys.map((k) => k.toLowerCase()));
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null) continue;
    out[k] = blocked.has(k.toLowerCase()) ? '[REDACTED]' : String(v);
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export class UsersEngine {
  public config: UsersFxConfig = {
    ...DEFAULT_FX_CONFIG,
    track: [...DEFAULT_FX_CONFIG.track],
    redact: [...DEFAULT_FX_CONFIG.redact],
  };
  public context: UserRuntimeContext;
  private buffer: TrackedUserEvent[] = [];
  private memoryOfflineBatches: QueuedEventBatch[] = [];
  private db: IDBDatabase | null = null;
  private flushTimer: any = null;
  private bound = false;

  constructor() {
    const client = classifyClientBrowser();
    this.context = {
      authenticated: false,
      roles: [],
      permissions: [],
      deviceType: client.deviceType,
      browser: client.browser,
      os: client.os,
      isMobile: client.deviceType === 'mobile',
      isBot: client.deviceType === 'bot',
      consentGranted: true,
    };

    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      this.bootstrap();
    }
  }

  public bootstrap(): void {
    this.loadInlineFx();
    this.hydrateFromMeta();
    this.syncBoltAuthState();
    this.bindDOMListeners();
    this.registerHtmxExtension();
    this.scheduleFlush();
    if (this.config.track.includes('views') && typeof window !== 'undefined') {
      this.track('page_view', { title: document.title || '' });
    }
  }

  public configureFromFx(source: string): UsersFxConfig {
    this.config = parseUsersFx(source, this.config);
    this.scheduleFlush();
    return this.config;
  }

  private async openDB(): Promise<IDBDatabase | null> {
    if (typeof indexedDB === 'undefined') return null;
    if (this.db) return this.db;
    return new Promise((resolve) => {
      try {
        const req = indexedDB.open(USERS_DB_NAME, USERS_DB_VERSION);
        req.onupgradeneeded = (e: any) => {
          const db: IDBDatabase = e.target.result;
          if (!db.objectStoreNames.contains(STORE_BATCHES)) {
            db.createObjectStore(STORE_BATCHES, { keyPath: 'id' });
          }
        };
        req.onsuccess = (e: any) => {
          this.db = e.target.result;
          resolve(this.db);
        };
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  public loadInlineFx(): void {
    if (typeof document === 'undefined') return;
    const fxScript = document.querySelector('script[type="text/fx"][hx-users], script[type="text/fx"][data-hx-users]');
    if (fxScript?.textContent) {
      this.configureFromFx(fxScript.textContent);
    }

    const hostEl = document.querySelector<HTMLElement>('[hx-users]');
    if (hostEl) {
      const inlinePolicy = hostEl.getAttribute('hx-users');
      if (inlinePolicy && (inlinePolicy.includes(':') || inlinePolicy.startsWith('{'))) {
        this.configureFromFx(inlinePolicy);
      }
      const srcUrl = hostEl.getAttribute('hx-users-src');
      if (srcUrl && typeof fetch === 'function') {
        fetch(srcUrl)
          .then((r) => (r.ok ? r.text() : ''))
          .then((txt) => {
            if (txt) this.configureFromFx(txt);
          })
          .catch(() => {});
      }
    }
  }

  public hydrateFromMeta(): UserRuntimeContext {
    if (typeof document === 'undefined') return this.context;
    const metaEl = document.querySelector('meta[name="hx-user-context"]');
    const content = metaEl?.getAttribute('content');
    if (content) {
      try {
        const parsed = JSON.parse(content);
        this.context = {
          ...this.context,
          ...parsed,
          roles: Array.isArray(parsed.roles) ? parsed.roles : this.context.roles,
          permissions: Array.isArray(parsed.permissions) ? parsed.permissions : this.context.permissions,
        };
      } catch {
        // Ignore malformed meta payload
      }
    }
    return this.context;
  }

  public syncFromHeaders(headers: { get?: (name: string) => string | null; has?: (name: string) => boolean } | null | undefined): void {
    if (!headers || typeof headers.get !== 'function') return;

    const reset = headers.get('HX-Auth-Reset');
    if (reset === 'true') {
      this.context.authenticated = false;
      this.context.userId = undefined;
      this.context.roles = [];
      this.context.permissions = [];
      this.syncBoltAuthState(true);
      return;
    }

    const rolesRaw = headers.get('HX-Auth-Roles') ?? headers.get('HX-User-Roles');
    if (rolesRaw !== null) {
      const roles = rolesRaw.split(',').map((s) => s.trim()).filter(Boolean);
      this.context.roles = roles;
      this.context.authenticated = roles.length > 0 || Boolean(this.context.userId);
    }

    const permsRaw = headers.get('HX-Auth-Permissions') ?? headers.get('HX-User-Permissions');
    if (permsRaw !== null) {
      this.context.permissions = permsRaw.split(',').map((s) => s.trim()).filter(Boolean);
    }

    const visitorId = headers.get('HX-Visitor-ID');
    if (visitorId) this.context.visitorId = visitorId;

    const stickyNode = headers.get('HX-Sticky-Node');
    if (stickyNode) this.context.stickyNode = stickyNode;

    const deviceClass = headers.get('HX-Device-Class');
    if (deviceClass) this.context.deviceType = deviceClass;

    if (rolesRaw !== null || permsRaw !== null) {
      this.syncBoltAuthState();
    }
  }

  private syncBoltAuthState(forceReset = false): void {
    if (!this.config.syncAuth || typeof window === 'undefined') return;
    const boltAuth = (window as any).HxBolt?.authState || (window as any).Hyperstack?.authState;
    if (!boltAuth) return;

    if (forceReset) {
      boltAuth.roles = [];
      boltAuth.permissions = [];
      boltAuth.user = null;
      return;
    }
    if (this.context.roles) {
      boltAuth.roles = [...this.context.roles];
    }
    if (this.context.permissions) {
      boltAuth.permissions = [...this.context.permissions];
    }
    if (this.context.authenticated && this.context.userId) {
      boltAuth.user = { ...(boltAuth.user || {}), id: this.context.userId };
    }
  }

  public isTrackingAllowed(): boolean {
    if (!this.context.consentGranted) return false;
    if (this.config.consent === 'required' && !this.context.consentGranted) return false;
    if (this.config.respectDNT && typeof navigator !== 'undefined' && navigator.doNotTrack === '1') {
      return false;
    }
    return true;
  }

  public track(name: string, props?: Record<string, any>, target?: string): boolean {
    if (!name || !this.isTrackingAllowed()) return false;
    const client = classifyClientBrowser();
    const ev: TrackedUserEvent = {
      name: name.trim(),
      path: typeof location !== 'undefined' ? location.pathname + location.search : '/',
      target,
      viewport: client.viewport,
      props: redactEventProps(props, this.config.redact),
      ts: Date.now(),
    };
    this.buffer.push(ev);
    if (this.buffer.length >= this.config.maxBatchSize) {
      void this.flush();
    }
    return true;
  }

  private async enqueueOfflineBatch(batch: QueuedEventBatch): Promise<void> {
    if (!this.config.offlineQueue) return;
    const db = await this.openDB();
    if (!db) {
      this.memoryOfflineBatches.push(batch);
      return;
    }
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_BATCHES, 'readwrite');
        tx.objectStore(STORE_BATCHES).put(batch);
        tx.oncomplete = () => resolve();
        tx.onerror = () => {
          this.memoryOfflineBatches.push(batch);
          resolve();
        };
      } catch {
        this.memoryOfflineBatches.push(batch);
        resolve();
      }
    });
  }

  public async getPendingBatchCount(): Promise<number> {
    const db = await this.openDB();
    if (!db) return this.memoryOfflineBatches.length;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_BATCHES, 'readonly');
        const req = tx.objectStore(STORE_BATCHES).count();
        req.onsuccess = () => resolve((req.result || 0) + this.memoryOfflineBatches.length);
        req.onerror = () => resolve(this.memoryOfflineBatches.length);
      } catch {
        resolve(this.memoryOfflineBatches.length);
      }
    });
  }

  public async flush(useBeacon = false): Promise<number> {
    if (this.buffer.length === 0) return 0;
    const events = this.buffer.splice(0, this.buffer.length);
    const batch: QueuedEventBatch = {
      id: `evb_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      endpoint: this.config.endpoint,
      events,
      ts: Date.now(),
    };

    const online = typeof navigator === 'undefined' ? true : navigator.onLine !== false;
    if (!online) {
      await this.enqueueOfflineBatch(batch);
      return 0;
    }

    const body = JSON.stringify({ events: batch.events });
    if (useBeacon && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const ok = navigator.sendBeacon(batch.endpoint, new Blob([body], { type: 'application/json' }));
      if (ok) return events.length;
    }

    if (typeof fetch !== 'function') {
      await this.enqueueOfflineBatch(batch);
      return 0;
    }

    try {
      const res = await fetch(batch.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'HX-Request': 'true',
          'Idempotency-Key': batch.id,
        },
        body,
      });
      if (!res.ok && res.status >= 500) {
        await this.enqueueOfflineBatch(batch);
        return 0;
      }
      return events.length;
    } catch {
      await this.enqueueOfflineBatch(batch);
      return 0;
    }
  }

  public async drainOfflineBatches(): Promise<number> {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return 0;
    let drained = 0;

    if (this.memoryOfflineBatches.length > 0 && typeof fetch === 'function') {
      const pending = this.memoryOfflineBatches.splice(0, this.memoryOfflineBatches.length);
      for (let i = 0; i < pending.length; i++) {
        const b = pending[i];
        try {
          const res = await fetch(b.endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Idempotency-Key': b.id },
            body: JSON.stringify({ events: b.events }),
          });
          if (!res.ok && res.status >= 500) {
            this.memoryOfflineBatches.unshift(...pending.slice(i));
            return drained;
          }
          drained += b.events.length;
        } catch {
          this.memoryOfflineBatches.unshift(...pending.slice(i));
          return drained;
        }
      }
    }

    const db = await this.openDB();
    if (!db || typeof fetch !== 'function') return drained;

    const stored = await new Promise<QueuedEventBatch[]>((resolve) => {
      try {
        const tx = db.transaction(STORE_BATCHES, 'readonly');
        const req = tx.objectStore(STORE_BATCHES).getAll();
        req.onsuccess = () => resolve((req.result || []) as QueuedEventBatch[]);
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });

    stored.sort((a, b) => a.ts - b.ts);
    for (const batch of stored) {
      try {
        const res = await fetch(batch.endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Idempotency-Key': batch.id },
          body: JSON.stringify({ events: batch.events }),
        });
        if (!res.ok && res.status >= 500) break;
        await new Promise<void>((resolve) => {
          const del = db.transaction(STORE_BATCHES, 'readwrite');
          del.objectStore(STORE_BATCHES).delete(batch.id);
          del.oncomplete = () => resolve();
          del.onerror = () => resolve();
        });
        drained += batch.events.length;
      } catch {
        break;
      }
    }
    return drained;
  }

  public bufferedCount(): number {
    return this.buffer.length;
  }

  private scheduleFlush(): void {
    if (typeof window === 'undefined') return;
    if (this.flushTimer) clearInterval(this.flushTimer);
    this.flushTimer = setInterval(() => {
      void this.flush();
    }, this.config.flushIntervalMs);
    (this.flushTimer as any)?.unref?.();
  }

  private bindDOMListeners(): void {
    if (this.bound || typeof document === 'undefined' || typeof window === 'undefined') return;
    this.bound = true;

    document.addEventListener('htmx:after:request', (evt: any) => {
      this.syncFromHeaders(evt.detail?.ctx?.response?.headers);
    });

    if (this.config.track.includes('transitions')) {
      document.addEventListener('htmx:after:process', (evt: any) => {
        const tgt = evt.target as HTMLElement | null;
        const targetId = tgt?.id ? `#${tgt.id}` : undefined;
        this.track('htmx_swap', undefined, targetId);
      });
    }

    document.addEventListener('click', (evt: Event) => {
      if (!this.config.track.includes('clicks')) return;
      const el = (evt.target as HTMLElement | null)?.closest?.('[hx-track]') as HTMLElement | null;
      if (!el) return;
      const evName = el.getAttribute('hx-track') || 'ui_click';
      const extraProps: Record<string, string> = {};
      if (el.dataset) {
        for (const [k, v] of Object.entries(el.dataset)) {
          if (k.startsWith('track') && k.length > 5 && v !== undefined) {
            extraProps[k.slice(5).toLowerCase()] = v;
          }
        }
      }
      const targetDesc = el.id ? `#${el.id}` : el.tagName.toLowerCase();
      this.track(evName, extraProps, targetDesc);
    });

    window.addEventListener('online', () => {
      void this.drainOfflineBatches().then(() => this.flush());
    });
    window.addEventListener('pagehide', () => {
      void this.flush(true);
    });
  }

  private registerHtmxExtension(): void {
    const htmx = typeof window !== 'undefined' ? (window as any).htmx : null;
    if (!htmx || typeof htmx.registerExtension !== 'function') return;
    htmx.registerExtension('users', {
      htmx_after_process: (elt: HTMLElement) => {
        if (!elt) return;
        const src = elt.getAttribute?.('hx-users');
        if (src && (src.includes(':') || src.startsWith('{'))) {
          this.configureFromFx(src);
        }
      },
    });
  }
}

export const HxUsers = new UsersEngine();

if (typeof window !== 'undefined') {
  (window as any).HxUsers = HxUsers;
  if (typeof (window as any).Hyperstack !== 'undefined') {
    (window as any).Hyperstack.users = HxUsers;
  }
}
