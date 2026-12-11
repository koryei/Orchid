/**
 * Hostile-input hardening shared by the SDK client and the MCP server.
 *
 * Re-exports the guards of `./guards` and adds the helpers that only the MCP
 * server needs, so there is exactly one implementation of each check.
 */
export {
  MAX_DEPTH,
  MAX_HEADER_LENGTH,
  MAX_NODES,
  MAX_PARAM_LENGTH,
  VERSION,
  assertSafeBaseUrl,
  assertSafeHost,
  assertSafePathSegment,
  assertSafeStructure,
  isRawParam,
  isRetryable,
  redactSecrets,
  sanitizeAccessToken,
  sanitizeApiVersion,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "./guards";

const FORBIDDEN_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);

/** True when the value carries an own `__proto__` / `constructor` / `prototype` key. */
export function hasPollutedKeys(value: unknown): boolean {
  if (value === null || typeof value !== "object") {
    return false;
  }
  return Object.keys(value as object).some((key) => FORBIDDEN_KEYS.has(key));
}

/** Detached copy of a JSON-ish value with all object prototypes reset to null. */
export function toSafeJsonValue(value: unknown): unknown {
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => toSafeJsonValue(item));
  }
  const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.has(key)) {
      continue;
    }
    Object.defineProperty(out, key, {
      value: toSafeJsonValue(item),
      enumerable: true,
      writable: true,
      configurable: true,
    });
  }
  return out;
}

/** Strip `user:password@` credentials from a URL for logging. */
export function redactUrl(value: string): string {
  try {
    const url = new URL(value);
    url.username = "";
    url.password = "";
    const query = url.searchParams.has("sig") || url.searchParams.has("token") ? "?redacted" : url.search;
    return `${url.origin}${url.pathname}${query}`;
  } catch {
    return "[unparseable-url]";
  }
}

/**
 * Single-flight refresh gate: at most one refresh runs at a time and the
 * burst budget is refilled per window, so concurrent 401s cannot stampede
 * the identity endpoint or leak multiple tokens.
 */
export class RefreshGate {
  private readonly capacity: number;
  private readonly windowMs: number;
  private readonly now: () => number;
  private tokens: number;
  private lastRefill: number;
  private inFlight = 0;
  private shared: Promise<unknown> | null = null;

  constructor(capacity = 1, windowMs = 1000, now: () => number = Date.now) {
    this.capacity = capacity;
    this.windowMs = windowMs;
    this.now = now;
    this.tokens = capacity;
    this.lastRefill = now();
  }

  /** Number of refreshes currently awaiting completion. */
  get pending(): number {
    return this.inFlight;
  }

  private refill(): void {
    const current = this.now();
    const elapsed = current - this.lastRefill;
    if (elapsed >= this.windowMs) {
      const windows = Math.floor(elapsed / this.windowMs);
      this.tokens = Math.min(this.capacity, this.tokens + windows);
      this.lastRefill += windows * this.windowMs;
    }
  }

  /** Reserve one refresh slot, or return false when the budget is exhausted. */
  tryAcquire(): boolean {
    this.refill();
    if (this.inFlight >= this.capacity || this.tokens <= 0) {
      return false;
    }
    this.tokens -= 1;
    this.inFlight += 1;
    return true;
  }

  /** Release a reserved slot and return the token to the burst budget. */
  release(): void {
    if (this.inFlight > 0) {
      this.inFlight -= 1;
      this.tokens = Math.min(this.capacity, this.tokens + 1);
    }
  }

  /** Run `task` once, sharing the in-flight promise with concurrent callers. */
  run<T>(task: () => Promise<T>): Promise<T> {
    if (this.shared !== null) {
      return this.shared as Promise<T>;
    }
    if (!this.tryAcquire()) {
      return Promise.reject(new Error("Concurrent refresh blocked"));
    }
    const promise = task().finally(() => {
      this.release();
      this.shared = null;
    });
    this.shared = promise;
    return promise;
  }
}
