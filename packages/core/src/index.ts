export interface HttpRetryConfig {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface CoreClientConfig extends HttpRetryConfig {
  baseUrl: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  getAuthHeader?: () => Promise<string | undefined> | string | undefined;
}

export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

export function sanitizePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%2e") || raw.includes("%2E")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

export function buildSafeUrl(baseUrl: string, pathTemplate: string, pathParams?: Record<string, string | number | boolean>, query?: Record<string, unknown>): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_m, key: string) => {
    const val = pathParams?.[key];
    if (val === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(val);
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const cleanRel = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${cleanRel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null) {
        url.searchParams.set(k, String(v));
      }
    }
  }
  return url.toString();
}

export class SingleFlightTokenCache {
  private inflight: Promise<string> | null = null;
  private token: string | null = null;
  private expiresAt = 0;

  async get(refresh: () => Promise<{ token: string; expiresInSec: number }>, forceRefresh = false): Promise<string> {
    const now = Date.now();
    if (!forceRefresh && this.token && now < this.expiresAt - 5000) {
      return this.token;
    }
    if (!this.inflight) {
      this.inflight = refresh()
        .then((res) => {
          this.token = res.token;
          this.expiresAt = Date.now() + Math.max(1, res.expiresInSec) * 1000;
          return res.token;
        })
        .finally(() => {
          this.inflight = null;
        });
    }
    return this.inflight;
  }

  clear(): void {
    this.token = null;
    this.expiresAt = 0;
  }
}

export async function requestJson<T>(
  cfg: CoreClientConfig,
  method: string,
  pathTemplate: string,
  opts?: {
    pathParams?: Record<string, string | number | boolean>;
    query?: Record<string, unknown>;
    body?: unknown;
    headers?: Record<string, string>;
  }
): Promise<T> {
  const fetchFn = cfg.fetch ?? globalThis.fetch;
  const maxRetries = cfg.maxRetries ?? 2;
  const baseDelayMs = cfg.baseDelayMs ?? 50;
  const timeoutMs = cfg.timeoutMs ?? 15_000;
  const url = buildSafeUrl(cfg.baseUrl, pathTemplate, opts?.pathParams, opts?.query);

  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const headers = new Headers();
    if (cfg.headers) {
      for (const [k, v] of Object.entries(cfg.headers)) {
        headers.set(k, sanitizeHeaderValue(v));
      }
    }
    if (opts?.headers) {
      for (const [k, v] of Object.entries(opts.headers)) {
        headers.set(k, sanitizeHeaderValue(v));
      }
    }
    if (cfg.getAuthHeader) {
      const auth = await cfg.getAuthHeader();
      if (auth) {
        headers.set("Authorization", sanitizeHeaderValue(auth));
      }
    }
    let bodyStr: string | undefined;
    if (opts?.body !== undefined) {
      headers.set("Content-Type", "application/json");
      bodyStr = JSON.stringify(opts.body);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetchFn(url, { method, headers, body: bodyStr, signal: controller.signal });
      clearTimeout(timer);
      const text = await res.text();
      let parsed: unknown = undefined;
      if (text.length > 0) {
        try {
          parsed = JSON.parse(text);
        } catch {
          if (res.ok) {
            throw new ApiError(`Malformed JSON response (${res.status})`, res.status, text);
          }
          parsed = text;
        }
      }
      if (res.ok) {
        return parsed as T;
      }
      const retryable = res.status === 429 || res.status === 502 || res.status === 503 || res.status === 504;
      if (retryable && attempt < maxRetries) {
        const ra = Number(res.headers.get("Retry-After") ?? "0");
        const delay = ra > 0 ? Math.min(ra * 1000, 2000) : baseDelayMs * (attempt + 1);
        await new Promise((r) => setTimeout(r, delay));
        continue;
      }
      throw new ApiError(`HTTP ${res.status}`, res.status, parsed);
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
      if (err instanceof ApiError && err.status < 500 && err.status !== 429) {
        throw err;
      }
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, baseDelayMs * (attempt + 1)));
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}
