// htmx-offline: IndexedDB Offline Mutation Queue + SWR HTML Cache + Multi-Tab Sync

interface QueuedMutation {
  id: string;
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | null;
  targetSelector: string;
  triggerSelector?: string;
  retries?: number;
  timestamp: number;
}

interface CachedHtmlEntry {
  url: string;
  html: string;
  tags: string[];
  cachedAt: number;
  maxAgeMs: number;
}

const DB_NAME = 'HyperstackOfflineDB';
const DB_VERSION = 2;
const STORE_MUTATIONS = 'mutations';
const STORE_HTML_CACHE = 'htmlCache';
const MESH_CHANNEL = 'hyperstack_offline_mesh';
const MAX_REPLAY_RETRIES = 5;

class OfflineManager {
  private db: IDBDatabase | null = null;
  public isOnline: boolean = typeof navigator !== 'undefined' ? navigator.onLine : true;
  public simulatedOffline: boolean = false;
  public queueCount: number = 0;
  public cacheCount: number = 0;
  private isPausedForConflict: boolean = false;
  private isReplaying: boolean = false;
  private retryTimer: any = null;
  private inFlightGets = new Map<string, Promise<{ status: number; html: string; headers: Headers; ok: boolean }>>();
  private channel: BroadcastChannel | null = null;

  constructor() {
    if (typeof window === 'undefined') return;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        this.channel = new BroadcastChannel(MESH_CHANNEL);
        this.channel.onmessage = (evt: MessageEvent) => {
          const msg = evt.data || {};
          if (msg.type === 'queue-updated') {
            this.updateQueueCount();
            this.syncPendingBadgesFromDB();
          } else if (msg.type === 'invalidate' && Array.isArray(msg.tags)) {
            this.invalidateCache(msg.tags, false);
          } else if (msg.type === 'flush-request') {
            this.replayQueue();
          }
        };
      } catch {
        this.channel = null;
      }
    }
    this.initDB();
    this.bindNetworkListeners();
    this.bindHTMXInterceptors();
    this.bindPrefetchListeners();
  }

  private initDB(): Promise<IDBDatabase> {
    if (this.db) return Promise.resolve(this.db);
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (e: any) => {
        const db: IDBDatabase = e.target.result;
        if (!db.objectStoreNames.contains(STORE_MUTATIONS)) {
          db.createObjectStore(STORE_MUTATIONS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_HTML_CACHE)) {
          db.createObjectStore(STORE_HTML_CACHE, { keyPath: 'url' });
        }
      };

      request.onsuccess = (e: any) => {
        this.db = e.target.result;
        this.updateQueueCount();
        this.updateCacheCount();
        this.syncPendingBadgesFromDB();
        resolve(this.db!);
      };

      request.onerror = (e) => reject(e);
    });
  }

  public get effectiveOnline(): boolean {
    return this.isOnline && !this.simulatedOffline;
  }

  public simulateOffline(offline: boolean): void {
    this.simulatedOffline = Boolean(offline);
    this.updateIndicators();
    if (!this.simulatedOffline && this.isOnline && !this.isPausedForConflict) {
      this.replayQueue();
    }
  }

  private bindNetworkListeners(): void {
    window.addEventListener('online', () => {
      this.isOnline = true;
      this.updateIndicators();
      if (!this.simulatedOffline && !this.isPausedForConflict) {
        this.replayQueue();
      }
    });

    window.addEventListener('offline', () => {
      this.isOnline = false;
      this.updateIndicators();
    });
  }

  private parseCachePolicy(val: string | null): number {
    if (!val || val === 'true') return 60_000;
    const cleaned = val.replace(/^swr:/i, '').trim().toLowerCase();
    const m = cleaned.match(/^(\d+(?:\.\d+)?)(ms|s|m|h)?$/);
    if (!m) return 60_000;
    const n = parseFloat(m[1]);
    switch (m[2]) {
      case 'ms': return n;
      case 'm': return n * 60_000;
      case 'h': return n * 3_600_000;
      case 's':
      default: return n * 1000;
    }
  }

  private buildSelector(el: HTMLElement | null): string {
    if (!el || el === document.body) return 'body';
    if (el.id) return `#${el.id}`;
    const nameAttr = el.getAttribute('name');
    if (nameAttr) return `${el.tagName.toLowerCase()}[name="${nameAttr}"]`;
    const objId = el.getAttribute('objid');
    if (objId) return `[objid="${objId}"]`;
    return el.tagName.toLowerCase();
  }

  private async getCachedEntry(url: string): Promise<CachedHtmlEntry | null> {
    if (!this.db) await this.initDB();
    return new Promise((resolve) => {
      const tx = this.db!.transaction(STORE_HTML_CACHE, 'readonly');
      const req = tx.objectStore(STORE_HTML_CACHE).get(url);
      req.onsuccess = () => resolve((req.result as CachedHtmlEntry) || null);
      req.onerror = () => resolve(null);
    });
  }

  private async putCachedEntry(entry: CachedHtmlEntry): Promise<void> {
    if (!this.db) await this.initDB();
    return new Promise((resolve) => {
      const tx = this.db!.transaction(STORE_HTML_CACHE, 'readwrite');
      tx.objectStore(STORE_HTML_CACHE).put(entry);
      tx.oncomplete = () => {
        this.updateCacheCount();
        resolve();
      };
      tx.onerror = () => resolve();
    });
  }

  public async invalidateCache(tagsOrUrls: string[], broadcast = true): Promise<number> {
    if (!this.db) await this.initDB();
    const needles = tagsOrUrls.map((s) => s.trim().toLowerCase()).filter(Boolean);
    if (needles.length === 0) return 0;

    const deleted = await new Promise<number>((resolve) => {
      const tx = this.db!.transaction(STORE_HTML_CACHE, 'readwrite');
      const store = tx.objectStore(STORE_HTML_CACHE);
      const req = store.getAll();
      let count = 0;
      req.onsuccess = () => {
        const entries = (req.result || []) as CachedHtmlEntry[];
        for (const item of entries) {
          const urlLower = item.url.toLowerCase();
          const hit = needles.some((n) =>
            item.tags.some((t) => t.toLowerCase() === n) || urlLower.includes(n)
          );
          if (hit) {
            store.delete(item.url);
            count++;
          }
        }
      };
      tx.oncomplete = () => resolve(count);
      tx.onerror = () => resolve(0);
    });

    await this.updateCacheCount();
    if (broadcast && deleted >= 0) {
      this.channel?.postMessage({ type: 'invalidate', tags: tagsOrUrls });
    }
    return deleted;
  }

  public async clearCache(): Promise<void> {
    if (!this.db) await this.initDB();
    await new Promise<void>((resolve) => {
      const tx = this.db!.transaction(STORE_HTML_CACHE, 'readwrite');
      tx.objectStore(STORE_HTML_CACHE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    await this.updateCacheCount();
  }

  private async fetchDedup(url: string, init?: RequestInit): Promise<{ status: number; html: string; headers: Headers; ok: boolean }> {
    const existing = this.inFlightGets.get(url);
    if (existing) return existing;

    const task = fetch(url, { ...init, headers: { 'HX-Request': 'true', ...(init?.headers || {}) } })
      .then(async (res) => {
        const html = await res.text();
        return { status: res.status, html, headers: res.headers, ok: res.ok };
      })
      .finally(() => {
        this.inFlightGets.delete(url);
      });

    this.inFlightGets.set(url, task);
    return task;
  }

  public async prefetchUrl(url: string, tags: string[] = [], maxAgeMs = 60_000): Promise<void> {
    if (!url || !this.effectiveOnline) return;
    try {
      const existing = await this.getCachedEntry(url);
      if (existing && Date.now() - existing.cachedAt < existing.maxAgeMs) return;
      const res = await this.fetchDedup(url);
      if (res.ok) {
        const hdrTags = (res.headers.get('HX-Cache-Tags') || '').split(',').map((t) => t.trim()).filter(Boolean);
        await this.putCachedEntry({
          url,
          html: res.html,
          tags: Array.from(new Set([...tags, ...hdrTags])),
          cachedAt: Date.now(),
          maxAgeMs,
        });
      }
    } catch {
      // ignore prefetch failures silently
    }
  }

  private bindPrefetchListeners(): void {
    const resolveHref = (el: HTMLElement | null): { el: HTMLElement; url: string } | null => {
      const node = el?.closest?.('[hx-prefetch]') as HTMLElement | null;
      if (!node) return null;
      const url = node.getAttribute('hx-get') || node.getAttribute('href') || '';
      return url ? { el: node, url } : null;
    };

    const handleTrigger = (evt: Event) => {
      const info = resolveHref(evt.target as HTMLElement | null);
      if (!info) return;
      const policy = info.el.getAttribute('hx-cache');
      const maxAgeMs = this.parseCachePolicy(policy);
      this.prefetchUrl(info.url, [], maxAgeMs);
    };

    document.addEventListener('pointerenter', handleTrigger, true);
    document.addEventListener('focusin', handleTrigger, true);

    if (typeof IntersectionObserver !== 'undefined' && document.body) {
      const io = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const el = entry.target as HTMLElement;
            const url = el.getAttribute('hx-get') || el.getAttribute('href') || '';
            if (url) this.prefetchUrl(url, [], this.parseCachePolicy(el.getAttribute('hx-cache')));
            io.unobserve(el);
          }
        }
      });
      document.querySelectorAll('[hx-prefetch="visible"]').forEach((el) => io.observe(el));
    }
  }

  private applyTargetHtml(target: HTMLElement | null, html: string, cacheState: 'fresh' | 'stale' | 'miss'): void {
    if (!target) return;
    target.innerHTML = html;
    target.setAttribute('data-cache-state', cacheState);
    if ((window as any).htmx?.process) {
      try {
        (window as any).htmx.process(target);
      } catch {
        // non-fatal
      }
    }
  }

  private resolveHtmxTarget(sourceEl: HTMLElement | null, explicitTarget?: string | null): HTMLElement | null {
    const sel = explicitTarget || sourceEl?.getAttribute('hx-target');
    if (sel) {
      if (sel === 'this') return sourceEl;
      return (document.querySelector(sel) as HTMLElement | null) || sourceEl;
    }
    return sourceEl;
  }

  private bindHTMXInterceptors(): void {
    // 1. Tag invalidation on every completed HTMX request
    document.addEventListener('htmx:after:request', (evt: any) => {
      const res: Response | undefined = evt.detail?.ctx?.response;
      const invalidateHdr = res?.headers?.get?.('HX-Invalidate');
      if (invalidateHdr) {
        const tags = invalidateHdr.split(',').map((s) => s.trim()).filter(Boolean);
        this.invalidateCache(tags);
      }
    });

    // 2. Unified HTMX 4 before:request interceptor for GET SWR cache + non-GET offline queue
    document.addEventListener('htmx:before:request', (evt: any) => {
      const ctx = evt.detail?.ctx;
      if (!ctx?.request) return;
      const method = (ctx.request.method || 'GET').toUpperCase();
      const sourceEl = (ctx.sourceElement || evt.target) as HTMLElement | null;

      if (method === 'GET') {
        const cacheEl = sourceEl?.closest?.('[hx-cache]') as HTMLElement | null;
        if (!cacheEl) return;
        const maxAgeMs = this.parseCachePolicy(cacheEl.getAttribute('hx-cache'));
        const reqUrl = ctx.request.action;
        const targetEl = this.resolveHtmxTarget(sourceEl, ctx.request.target);
        const origFetch = typeof ctx.fetch === 'function' ? ctx.fetch : window.fetch.bind(window);

        ctx.fetch = async (url: string, init: any) => {
          const cached = await this.getCachedEntry(url || reqUrl);
          if (cached) {
            const age = Date.now() - cached.cachedAt;
            const isFresh = age < cached.maxAgeMs;
            this.applyTargetHtml(targetEl, cached.html, isFresh ? 'fresh' : 'stale');

            if (!this.effectiveOnline || isFresh) {
              return new Response(cached.html, {
                status: 200,
                headers: { 'Content-Type': 'text/html; charset=utf-8', 'HX-Cache-State': isFresh ? 'fresh' : 'offline' },
              });
            }

            // Stale-while-revalidate in background
            this.fetchDedup(url || reqUrl, init)
              .then(async (net) => {
                if (!net.ok) return;
                const tags = (net.headers.get('HX-Cache-Tags') || '').split(',').map((s) => s.trim()).filter(Boolean);
                await this.putCachedEntry({
                  url: url || reqUrl,
                  html: net.html,
                  tags,
                  cachedAt: Date.now(),
                  maxAgeMs,
                });
                if (net.html !== cached.html) {
                  this.applyTargetHtml(targetEl, net.html, 'fresh');
                  document.dispatchEvent(new CustomEvent('htmx:cache:revalidated', { detail: { url: url || reqUrl, target: targetEl } }));
                } else if (targetEl) {
                  targetEl.setAttribute('data-cache-state', 'fresh');
                }
              })
              .catch(() => {});

            return new Response(cached.html, {
              status: 200,
              headers: { 'Content-Type': 'text/html; charset=utf-8', 'HX-Cache-State': 'stale' },
            });
          }

          if (!this.effectiveOnline) {
            return new Response('', { status: 503, statusText: 'Offline' });
          }

          const deduped = await this.fetchDedup(url || reqUrl, init);
          if (deduped.ok) {
            const tags = (deduped.headers.get('HX-Cache-Tags') || '').split(',').map((s) => s.trim()).filter(Boolean);
            await this.putCachedEntry({
              url: url || reqUrl,
              html: deduped.html,
              tags,
              cachedAt: Date.now(),
              maxAgeMs,
            });
          }
          return new Response(deduped.html, {
            status: deduped.status,
            headers: deduped.headers,
          });
        };
        return;
      }

      // Non-GET mutation handling
      const body = this.serializeBody(ctx.request.body);
      const triggerSelector = this.buildSelector(sourceEl);
      const makeMutation = (): QueuedMutation => ({
        id: `mut_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        url: ctx.request.action,
        method,
        headers: this.extractHeaders(ctx.request.headers),
        body,
        targetSelector: ctx.request.target ? this.buildSelector(document.querySelector(ctx.request.target) as HTMLElement) : '#main',
        triggerSelector,
        retries: 0,
        timestamp: Date.now(),
      });

      const queueNow = () => {
        if (sourceEl) sourceEl.setAttribute('data-sync-state', 'pending');
        this.enqueue(makeMutation());
      };

      if (!this.effectiveOnline) {
        evt.preventDefault();
        queueNow();
        document.dispatchEvent(new CustomEvent('htmx:offline:queued', { detail: { url: ctx.request.action, method } }));
        return;
      }

      const origFetch = typeof ctx.fetch === 'function' ? ctx.fetch : window.fetch.bind(window);
      ctx.fetch = async (url: string, init: any) => {
        try {
          return await origFetch(url, init);
        } catch (err) {
          queueNow();
          document.dispatchEvent(new CustomEvent('htmx:offline:queued', { detail: { url: ctx.request.action, method } }));
          throw err;
        }
      };
    });
  }

  private serializeBody(body: any): string | null {
    if (!body) return null;
    if (typeof body === 'string') return body;
    if (body instanceof FormData) {
      const obj: Record<string, any> = {};
      body.forEach((v, k) => { obj[k] = v; });
      return JSON.stringify(obj);
    }
    if (body instanceof URLSearchParams) {
      return body.toString();
    }
    try {
      return JSON.stringify(body);
    } catch {
      return String(body);
    }
  }

  private extractHeaders(headers: any): Record<string, string> {
    if (!headers) return {};
    if (typeof headers.forEach === 'function') {
      const obj: Record<string, string> = {};
      headers.forEach((v: string, k: string) => { obj[k] = v; });
      return obj;
    }
    return { ...headers };
  }

  async queueRequest(mutation: Partial<QueuedMutation> & { url: string }): Promise<void> {
    const normalized: QueuedMutation = {
      id: mutation.id || `mut_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      url: mutation.url,
      method: (mutation.method || 'POST').toUpperCase(),
      headers: mutation.headers || {},
      body: mutation.body ?? null,
      targetSelector: mutation.targetSelector || '#main',
      triggerSelector: mutation.triggerSelector,
      retries: mutation.retries ?? 0,
      timestamp: mutation.timestamp ?? Date.now(),
    };
    return this.enqueue(normalized);
  }

  async enqueue(mutation: QueuedMutation): Promise<void> {
    if (!this.db) await this.initDB();
    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction(STORE_MUTATIONS, 'readwrite');
      const store = tx.objectStore(STORE_MUTATIONS);
      store.put(mutation);
      tx.oncomplete = () => {
        this.updateQueueCount();
        this.updateIndicators();
        this.syncPendingBadgesFromDB();
        this.channel?.postMessage({ type: 'queue-updated' });
        resolve();
      };
      tx.onerror = (e) => reject(e);
    });
  }

  async updateQueueCount(): Promise<number> {
    if (!this.db) return 0;
    return new Promise((resolve) => {
      const tx = this.db!.transaction(STORE_MUTATIONS, 'readonly');
      const req = tx.objectStore(STORE_MUTATIONS).count();
      req.onsuccess = () => {
        this.queueCount = req.result;
        this.updateIndicators();
        resolve(this.queueCount);
      };
      req.onerror = () => resolve(0);
    });
  }

  async updateCacheCount(): Promise<number> {
    if (!this.db) return 0;
    return new Promise((resolve) => {
      const tx = this.db!.transaction(STORE_HTML_CACHE, 'readonly');
      const req = tx.objectStore(STORE_HTML_CACHE).count();
      req.onsuccess = () => {
        this.cacheCount = req.result;
        resolve(this.cacheCount);
      };
      req.onerror = () => resolve(0);
    });
  }

  public async inspectQueue(): Promise<QueuedMutation[]> {
    if (!this.db) await this.initDB();
    return new Promise((resolve) => {
      const tx = this.db!.transaction(STORE_MUTATIONS, 'readonly');
      const req = tx.objectStore(STORE_MUTATIONS).getAll();
      req.onsuccess = () => resolve((req.result || []) as QueuedMutation[]);
      req.onerror = () => resolve([]);
    });
  }

  public getCacheStats() {
    return {
      online: this.effectiveOnline,
      simulatedOffline: this.simulatedOffline,
      queueCount: this.queueCount,
      cacheCount: this.cacheCount,
      pausedForConflict: this.isPausedForConflict,
      replaying: this.isReplaying,
    };
  }

  private async syncPendingBadgesFromDB(): Promise<void> {
    if (typeof document === 'undefined' || !this.db) return;
    const items = await this.inspectQueue();
    const pendingSelectors = new Set(items.map((i) => i.triggerSelector).filter(Boolean) as string[]);
    document.querySelectorAll('[data-sync-state="pending"]').forEach((el) => {
      const sel = this.buildSelector(el as HTMLElement);
      if (!pendingSelectors.has(sel)) {
        el.removeAttribute('data-sync-state');
      }
    });
    for (const sel of pendingSelectors) {
      document.querySelectorAll(sel).forEach((el) => {
        el.setAttribute('data-sync-state', 'pending');
      });
    }
  }

  private scheduleRetry(retries: number): void {
    if (this.retryTimer || retries >= MAX_REPLAY_RETRIES) return;
    const delay = Math.min(30_000, 1500 * Math.pow(2, retries));
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      this.replayQueue();
    }, delay);
  }

  async replayQueue(): Promise<void> {
    if (!this.db || !this.effectiveOnline || this.isPausedForConflict || this.isReplaying) return;

    const runLocked = async () => {
      if (this.isReplaying) return;
      this.isReplaying = true;
      try {
        const mutations = await this.inspectQueue();
        mutations.sort((a, b) => a.timestamp - b.timestamp);

        for (const item of mutations) {
          if (!this.effectiveOnline || this.isPausedForConflict) break;
          try {
            const response = await fetch(item.url, {
              method: item.method,
              headers: {
                'Content-Type': 'application/json',
                'HX-Request': 'true',
                'Idempotency-Key': item.id,
                ...item.headers,
              },
              body: item.body,
            });

            if (response.status === 409) {
              this.isPausedForConflict = true;
              const serverHtml = await response.text();
              document.dispatchEvent(new CustomEvent('htmx:sync:conflict', {
                detail: { mutation: item, serverHtml },
              }));
              break;
            }

            if (response.status >= 500) {
              const nextRetries = (item.retries || 0) + 1;
              await new Promise<void>((resolve) => {
                const tx = this.db!.transaction(STORE_MUTATIONS, 'readwrite');
                tx.objectStore(STORE_MUTATIONS).put({ ...item, retries: nextRetries });
                tx.oncomplete = () => resolve();
              });
              this.scheduleRetry(nextRetries);
              break;
            }

            const invalidateHdr = response.headers.get('HX-Invalidate');
            if (invalidateHdr) {
              await this.invalidateCache(invalidateHdr.split(','));
            }

            await new Promise<void>((resolve, reject) => {
              const delTx = this.db!.transaction(STORE_MUTATIONS, 'readwrite');
              delTx.objectStore(STORE_MUTATIONS).delete(item.id);
              delTx.oncomplete = () => resolve();
              delTx.onerror = (e) => reject(e);
            });

            const html = await response.text();
            document.dispatchEvent(new CustomEvent('htmx:sync:completed', {
              detail: { mutation: item, html },
            }));
          } catch {
            const nextRetries = (item.retries || 0) + 1;
            await new Promise<void>((resolve) => {
              const tx = this.db!.transaction(STORE_MUTATIONS, 'readwrite');
              tx.objectStore(STORE_MUTATIONS).put({ ...item, retries: nextRetries });
              tx.oncomplete = () => resolve();
            });
            this.scheduleRetry(nextRetries);
            break;
          }
        }

        await this.updateQueueCount();
        await this.syncPendingBadgesFromDB();
        this.channel?.postMessage({ type: 'queue-updated' });
      } finally {
        this.isReplaying = false;
      }
    };

    const locks = typeof navigator !== 'undefined' ? (navigator as any).locks : null;
    if (locks && typeof locks.request === 'function') {
      await locks.request('hyperstack-offline-replay', { ifAvailable: true }, async (lock: any) => {
        if (!lock) return;
        await runLocked();
      });
    } else {
      await runLocked();
    }
  }

  async resolveConflict(mutationId: string, resolution: 'discard' | 'force' | 'merge', mergeBody?: any): Promise<void> {
    if (!this.db) return;

    if (resolution === 'discard') {
      const tx = this.db.transaction(STORE_MUTATIONS, 'readwrite');
      tx.objectStore(STORE_MUTATIONS).delete(mutationId);
      tx.oncomplete = () => {
        this.isPausedForConflict = false;
        this.updateQueueCount();
        this.syncPendingBadgesFromDB();
        this.replayQueue();
      };
    } else if (resolution === 'force' || resolution === 'merge') {
      const tx = this.db.transaction(STORE_MUTATIONS, 'readwrite');
      const store = tx.objectStore(STORE_MUTATIONS);
      const req = store.get(mutationId);
      req.onsuccess = () => {
        const item = req.result as QueuedMutation;
        if (item) {
          if (resolution === 'merge' && mergeBody) {
            item.body = JSON.stringify(mergeBody);
          }
          item.headers['HX-Force-Sync'] = 'true';
          store.put(item);
        }
        this.isPausedForConflict = false;
        this.replayQueue();
      };
    }
  }

  private updateIndicators(): void {
    document.querySelectorAll('[hx-offline-indicator]').forEach((el) => {
      (el as HTMLElement).style.display = this.effectiveOnline ? 'none' : '';
    });

    document.querySelectorAll('.hx-offline-queue-count, [hx-offline-queue-count]').forEach((el) => {
      el.textContent = String(this.queueCount);
    });
  }
}

export const HxOffline = new OfflineManager();

if (typeof window !== 'undefined') {
  (window as any).HxOffline = HxOffline;
  if (typeof (window as any).Hyperstack !== 'undefined') {
    (window as any).Hyperstack.offline = HxOffline;
  }
}
