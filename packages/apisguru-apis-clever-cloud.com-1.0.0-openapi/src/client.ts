/**
 * Zero-dependency TypeScript SDK for the Clever-Cloud API v2.
 *
 * Only Web Standards are used: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController` and `FormData`. Every operation of the OpenAPI document is
 * driven by one generic transport plus the table in `./endpoints`.
 */
import { ENDPOINT_ROWS } from "./endpoints/index";
import { buildUrl, safeHeader } from "./endpoints/normalize";
import type { SdkEndpoint } from "./endpoints/types";

export type { SdkEndpoint } from "./endpoints/types";
export { buildUrl, encodePathValue, pathParamNames, safeHeader } from "./endpoints/normalize";

/** Configuration for {@link CleverCloudClient}. */
export interface CleverCloudClientOptions {
  /** API root, defaults to `https://api.clever-cloud.com/v2`. */
  baseUrl?: string;
  /** Static OAuth bearer token. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 20000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the generic transport. */
export interface RequestOptions {
  /** Values for the `{param}` placeholders of the path template. */
  pathParams?: Record<string, string | number | boolean>;
  /** Query string parameters; `undefined` values are dropped. */
  query?: Record<string, string | number | boolean | undefined>;
  /** JSON body (serialized automatically) or a raw `BodyInit`. */
  body?: unknown;
  /** Per-request headers. */
  headers?: Record<string, string>;
}

/** Error thrown for non-2xx responses or transport failures. */
export class CleverCloudApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "CleverCloudApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://api.clever-cloud.com/v2";
const RETRYABLE_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);

function deriveOperationId(method: string, path: string): string {
  const raw = `${method.toLowerCase()}_${path}`;
  const camel = raw.replace(/[^A-Za-z0-9]+(.)/g, (_match, ch: string) => ch.toUpperCase());
  return camel.replace(/[^A-Za-z0-9]/g, "");
}

function expandRows(): SdkEndpoint[] {
  const out: SdkEndpoint[] = [];
  for (const [path, methods] of ENDPOINT_ROWS) {
    for (const method of methods.split(" ")) {
      if (method.length === 0) continue;
      out.push({ method, path, operationId: deriveOperationId(method, path) });
    }
  }
  return out;
}

/**
 * Machine-readable manifest of every operation implemented by this SDK:
 * one entry per `(METHOD, path)` pair of the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = expandRows();

/** Lookup of `METHOD path` to its endpoint descriptor. */
export const ENDPOINT_BY_KEY: ReadonlyMap<string, SdkEndpoint> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [`${endpoint.method} ${endpoint.path}`, endpoint])
);

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryable(err: unknown): boolean {
  if (err instanceof CleverCloudApiError) return RETRYABLE_STATUS.has(err.status);
  return err instanceof Error && !(err.name === "AbortError");
}

/** Typed, table-driven client for the Clever-Cloud API v2. */
export class CleverCloudClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: CleverCloudClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 20_000;
  }

  /** Generic JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) throw err;
        const hinted =
          err instanceof CleverCloudApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  /** Invokes an endpoint descriptor produced by {@link SDK_ENDPOINTS}. */
  call<T>(endpoint: SdkEndpoint, opts: RequestOptions = {}): Promise<T> {
    return this.request<T>(endpoint.method, endpoint.path, opts);
  }

  /** Invokes an endpoint by its `METHOD path` key. */
  callByKey<T>(key: string, opts: RequestOptions = {}): Promise<T> {
    const endpoint = ENDPOINT_BY_KEY.get(key);
    if (!endpoint) throw new Error(`Unknown endpoint: ${key}`);
    return this.call<T>(endpoint, opts);
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) headers.set(key, safeHeader(value));
    for (const [key, value] of Object.entries(opts.headers ?? {})) headers.set(key, safeHeader(value));
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) headers.set("Authorization", safeHeader(`Bearer ${bearer}`));

    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (typeof opts.body === "string" || opts.body instanceof FormData || opts.body instanceof URLSearchParams) {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) return parsed as T;
      const error = new CleverCloudApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }
}
