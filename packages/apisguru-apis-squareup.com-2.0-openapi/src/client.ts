/**
 * Zero-dependency TypeScript SDK for the Square Connect API (2.0).
 *
 * Only Web Standards are used: `fetch`, `URL`, `Headers`, `AbortController`.
 * Every operation of the OpenAPI document is described once as a row of
 * {@link ENDPOINT_TABLE} and exposed through the generic {@link SquareClient.call}
 * transport, which keeps the gzipped bundle far below the 15 KB budget while
 * preserving 100% `(METHOD, path)` parity.
 */
import { ENDPOINT_TABLE } from "./endpoints/index";
import type { EndpointRow } from "./endpoints/types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-request options accepted by {@link SquareClient.call}. */
export interface CallOptions {
  /** Values for the `{name}` segments of the path template. */
  pathParams?: Record<string, string | number | boolean>;
  /** Query string parameters; `undefined` values are skipped. */
  query?: Record<string, string | number | boolean | undefined>;
  /** JSON body (objects are serialized), or a raw `BodyInit`. */
  body?: unknown;
  /** Extra headers for this request. */
  headers?: Record<string, string>;
  /** Abort signal owned by the caller. */
  signal?: AbortSignal;
}

/** Configuration for {@link SquareClient}. */
export interface SquareClientOptions {
  /** API root, defaults to `https://connect.squareup.com`. */
  baseUrl?: string;
  /** Static access token sent as `Authorization: Bearer`. */
  token?: string;
  /** Async access token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Error thrown for any non-2xx response or transport failure. */
export class SquareApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "SquareApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://connect.squareup.com";

function safeHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting input
 * that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Typed client for the Square Connect API. */
export class SquareClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: SquareClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level transport with retries, timeout and abort support. */
  async call<T = unknown>(method: string, pathTemplate: string, opts: CallOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        const retryable = err instanceof SquareApiError ? RETRYABLE_STATUS.has(err.status) : err instanceof Error;
        if (attempt >= this.maxRetries || !retryable) {
          throw err;
        }
        const hinted =
          err instanceof SquareApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  /** Invokes an operation by its OpenAPI `operationId`. */
  async callOperation<T = unknown>(operationId: string, opts: CallOptions = {}): Promise<T> {
    const row = ENDPOINT_TABLE.find((entry) => entry[2] === operationId);
    if (!row) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.call<T>(row[0], row[1], opts);
  }

  private async attempt<T>(method: string, url: string, opts: CallOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, safeHeader(value));
    }
    for (const [key, value] of Object.entries(opts.headers ?? {})) {
      headers.set(key, safeHeader(value));
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", safeHeader(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (typeof opts.body === "string" || opts.body instanceof ArrayBuffer) {
        payload = opts.body;
      } else if (isPlainObject(opts.body) || Array.isArray(opts.body)) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      } else {
        payload = opts.body as BodyInit;
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const onAbort = (): void => controller.abort();
    opts.signal?.addEventListener("abort", onAbort, { once: true });
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const parsed = parseBody(await response.text());
      if (response.ok) {
        return parsed as T;
      }
      const error = new SquareApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
      opts.signal?.removeEventListener("abort", onAbort);
    }
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK: one
 * entry per `(METHOD, path)` pair of the OpenAPI document.
 */
export const SDK_ENDPOINTS: SdkEndpoint[] = ENDPOINT_TABLE.map((row: EndpointRow) => ({
  method: row[0],
  path: row[1],
  operationId: row[2],
}));
