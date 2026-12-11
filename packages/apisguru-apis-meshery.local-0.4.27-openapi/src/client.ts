/**
 * Zero-dependency TypeScript SDK for the Meshery API (0.4.27).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController` and `FormData`. No runtime npm dependencies.
 *
 * The operation surface is table-driven: {@link SDK_ENDPOINTS} is derived from
 * the compact rows in `./endpoints`, and the typed method helpers are attached
 * from the same table, keeping the bundle small while preserving 100%
 * `(METHOD, path)` parity with the OpenAPI document.
 */
import { ENDPOINTS, QUERY, methodName, pathParams } from "./endpoints";
import type { Row } from "./endpoints";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Values accepted for a query string parameter. */
export type QueryValue = string | number | boolean | undefined;

/** Query string parameters for a request. */
export type QueryParams = Record<string, QueryValue>;

/** Per-request options for {@link MesheryClient.request}. */
export interface RequestOptions {
  /** Request payload: JSON-serialised unless it already is a `BodyInit` value. */
  readonly body?: unknown;
  /** Query string parameters; `undefined` values are omitted. */
  readonly query?: QueryParams;
}

/** Configuration for {@link MesheryClient}. */
export interface MesheryClientOptions {
  /** API root, defaults to `http://meshery.local` (the spec's first server). */
  baseUrl?: string;
  /** Provider session token, sent as the `token` cookie header value. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 30000. */
  timeoutMs?: number;
}

/** Payload returned by the Meshery version endpoint. */
export interface MesheryVersion {
  readonly build?: string;
  readonly commitsha?: string;
  readonly latest?: string;
  readonly outdated?: boolean;
  readonly release_channel?: string;
}

/** Error thrown for any non-2xx response or transport failure. */
export class MesheryApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "MesheryApiError";
    this.status = status;
    this.body = body;
  }
}

/** Argument bag accepted by a generated operation helper. */
export interface CallArgs {
  /** Values for the `{param}` templates of the operation path. */
  readonly params?: Record<string, string>;
  /** Query string parameters. */
  readonly query?: QueryParams;
  /** Request payload. */
  readonly body?: unknown;
}

const DEFAULT_BASE_URL = "http://meshery.local";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 500, 502, 503, 504]);
const MAX_RETRY_AFTER_MS = 5000;

function assertSafeHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Encodes a single path parameter, rejecting values that could alter the
 * request path (path traversal, empty segments).
 */
export function pathSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (value.includes("/") || value.includes("\\") || value.includes("..")) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

/**
 * Joins the configured base URL with an API path and optional query string,
 * rejecting anything that could escape the configured origin (SSRF).
 */
export function buildUrl(baseUrl: string, path: string, query?: QueryParams): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "http:" && base.protocol !== "https:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (!path.startsWith("/")) {
    throw new Error(`API path must start with "/": ${path}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${basePath}${path}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined) continue;
      url.searchParams.set(key, String(value));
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

function serializeBody(body: unknown): { payload: BodyInit | undefined; json: boolean } {
  if (body === undefined) return { payload: undefined, json: false };
  if (typeof body === "string") return { payload: body, json: false };
  if (typeof FormData !== "undefined" && body instanceof FormData) return { payload: body, json: false };
  if (typeof Blob !== "undefined" && body instanceof Blob) return { payload: body, json: false };
  if (typeof URLSearchParams !== "undefined" && body instanceof URLSearchParams) {
    return { payload: body, json: false };
  }
  return { payload: JSON.stringify(body), json: true };
}

function isRetryable(err: unknown): boolean {
  if (err instanceof MesheryApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Meshery API. */
export class MesheryClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: MesheryClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, path, options.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, options.body);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof MesheryApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, body: unknown): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, assertSafeHeader(value));
    }
    if (this.token !== undefined) {
      headers.set("Cookie", assertSafeHeader(`token=${this.token}`));
    }
    const { payload, json } = serializeBody(body);
    if (json) {
      headers.set("Content-Type", "application/json");
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, {
        method,
        headers,
        body: payload,
        signal: controller.signal,
      });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new MesheryApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  /** Issues one table-described operation, filling `{param}` templates. */
  call<T>(row: Row, args: CallArgs = {}): Promise<T> {
    const path = row.path.replace(/\{(\w+)\}/g, (_match, key: string) =>
      pathSegment(args.params?.[key] ?? "")
    );
    return this.request<T>(row.method, path, { body: args.body, query: args.query });
  }
}

/**
 * Wires one generic helper per operation onto the client prototype, so no
 * endpoint method is written by hand.
 */
for (const row of ENDPOINTS) {
  Object.defineProperty(MesheryClient.prototype, row.sdk, {
    value(this: MesheryClient, args?: CallArgs): Promise<unknown> {
      return this.call(row, args);
    },
    writable: true,
  });
}

/** Helper method names available on {@link MesheryClient}. */
export const SDK_METHODS: readonly string[] = ENDPOINTS.map((row) => row.sdk);

/** Query parameter names accepted by an operation path. */
export function queryParamsFor(path: string): readonly string[] {
  return QUERY[path] ?? [];
}

export { pathParams, methodName };

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ENDPOINTS.map((row) => ({
  method: row.method,
  path: row.path,
  operationId: `id${row.sdk.charAt(0).toUpperCase()}${row.sdk.slice(1)}`,
}));
