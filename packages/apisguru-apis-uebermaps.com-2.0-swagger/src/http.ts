/**
 * Shared HTTP runtime of the uebermaps API v2 SDK: SSRF-safe URL building,
 * single-flight token refresh, retries with `Retry-After` backoff, per-attempt
 * timeouts, abort forwarding and strict header/payload sanitising.
 */
import type { Call, ClientOptions, FetchLike, PathParams, Query } from "./types";

/** Error thrown for non-2xx responses or malformed payloads. */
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

/** Default API root of the OpenAPI document. */
export const BASE_URL = "https://uebermaps.com/api/v2";

const RETRY = new Set([429, 502, 503, 504]);
const NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const BAD = /[\r\n\0]/;
const UNSAFE = new Set(["__proto__", "constructor", "prototype"]);
const MAX_DEPTH = 64;

/** Validate and set one header (blocks header splitting and injection). */
function setHeader(h: Headers, name: string, value: string): void {
  if (!NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  if (BAD.test(value)) {
    throw new Error("Invalid CRLF sequence");
  }
  h.set(name, value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Settle with `promise`, or reject as soon as `signal` aborts. */
function race<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_resolve, reject) => {
      const onAbort = (): void => reject(new Error("Request aborted"));
      if (signal.aborted) {
        onAbort();
      } else {
        signal.addEventListener("abort", onAbort, { once: true });
      }
    }),
  ]);
}

/**
 * Substitute `{name}` placeholders and encode every path parameter. Pre-encoded
 * traversal payloads (`%2e%2e`, `%2f`) are detected after decoding and rejected,
 * and `%` is always escaped again, so a parameter can never widen or climb the
 * request path.
 */
export function fillPath(template: string, params: PathParams = {}): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    const raw = String(value);
    let decoded = raw;
    try {
      decoded = decodeURIComponent(raw);
    } catch {
      decoded = raw;
    }
    const dot = decoded.split(/[\/\\]/).some((part) => part === "." || part === "..");
    if (dot || /[\u0000]/.test(decoded)) {
      throw new Error(`Invalid path parameter: ${key}`);
    }
    return encodeURIComponent(raw);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return null;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Reject prototype-pollution keys and pathologically deep payloads before
 * anything is serialized into a request body.
 */
function assertSafePayload(value: unknown, depth = 0): void {
  if (depth > MAX_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafePayload(item, depth + 1);
    }
    return;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (UNSAFE.has(key)) {
      throw new Error(`Unsafe payload key: ${key}`);
    }
    assertSafePayload(record[key], depth + 1);
  }
}

/** Transport core of the SDK: configuration plus one retrying request. */
export class HttpClient {
  readonly baseUrl: string;
  private readonly h: Readonly<Record<string, string>>;
  private readonly p: (() => Promise<string> | string) | undefined;
  private readonly t: number;
  private readonly m: number;
  private readonly d: number;
  private readonly f: FetchLike;
  private r: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    const headers: Record<string, string> = { ...options.headers };
    if (options.authToken !== undefined) {
      headers.Authorization = `Token token=${options.authToken}`;
    }
    this.h = headers;
    this.p = options.tokenProvider;
    this.t = options.timeoutMs ?? 15_000;
    this.m = options.maxRetries ?? 2;
    this.d = options.baseDelayMs ?? 50;
    this.f = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path (SSRF-safe). */
  buildUrl(path: string, query?: Query): URL {
    const base = this.baseUrl.replace(/\/$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//") || /^\/[^/]*:/.test(relative)) {
      throw new Error("SSRF blocked");
    }
    const root = new URL(base);
    const url = new URL(base + relative);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== root.origin || url.username !== "" || url.password !== "") {
      throw new Error("SSRF blocked");
    }
    const prefix = root.pathname.replace(/\/$/, "");
    if (url.pathname !== prefix && !url.pathname.startsWith(`${prefix}/`)) {
      throw new Error("traversal blocked");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null) {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute one OpenAPI operation with retries, timeouts and JSON decoding. */
  async request<T>(method: string, template: string, call: Call = {}): Promise<T> {
    const url = this.buildUrl(fillPath(template, call.path), call.query);
    const payload = call.body;
    if (payload !== undefined) {
      assertSafePayload(payload);
    }
    const sends = payload !== undefined && method !== "GET" && method !== "HEAD";
    const outer = call.signal;

    for (let n = 0; ; n += 1) {
      if (outer !== undefined && outer.aborted) {
        throw new Error("Request aborted");
      }
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.t);
      const forward = (): void => controller.abort();
      outer?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.h)) {
          setHeader(headers, key, value);
        }
        for (const [key, value] of Object.entries(call.headers ?? {})) {
          setHeader(headers, key, value);
        }
        const provider = this.p;
        if (provider !== undefined) {
          if (this.r === null) {
            this.r = Promise.resolve()
              .then(() => provider())
              .then(
                (token: string) => {
                  this.r = null;
                  return token;
                },
                (error: unknown) => {
                  this.r = null;
                  throw error;
                }
              );
          }
          const token = await this.r;
          if (token.length > 0) {
            setHeader(headers, "Authorization", `Token token=${token}`);
          }
        }
        if (!headers.has("Accept")) {
          headers.set("Accept", "application/json");
        }
        let body: string | undefined;
        if (sends) {
          body = JSON.stringify(payload);
          headers.set("Content-Type", "application/json");
        }
        const response = await race(
          this.f(url, { method, headers, body, signal: controller.signal }),
          controller.signal
        );
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRY.has(response.status) && n < this.m) {
          const after = Number(response.headers.get("Retry-After") ?? "0");
          await sleep(after > 0 ? Math.min(after * 1000, 2_000) : this.d * (n + 1));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${template}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        const stopped = outer !== undefined && outer.aborted;
        let described: Error;
        if (stopped) {
          described = new Error("Request aborted");
        } else if (timedOut) {
          described = new Error(`Request timed out after ${this.t}ms`);
        } else if (error instanceof Error) {
          described = error;
        } else {
          described = new Error(String(error));
        }
        if (stopped || n >= this.m) {
          throw described;
        }
        await sleep(this.d * (n + 1));
      } finally {
        clearTimeout(timer);
        outer?.removeEventListener("abort", forward);
      }
    }
  }
}
