/**
 * Zero-dependency TypeScript SDK for the bunq Public API (1.0).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`, `FormData`, `Blob`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is reachable through
 * {@link BunqClient.request} and {@link BunqClient.call}, and declared in
 * {@link SDK_ENDPOINTS} for 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-bunq.com-1.0-openapi.json`.
 */
import { SDK_ENDPOINTS, type SdkEndpoint } from "./endpoints";

export { SDK_ENDPOINTS };
export type { SdkEndpoint };

/** Recursive JSON value type used for request and response payloads. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Configuration for {@link BunqClient}. */
export interface BunqClientOptions {
  /** API root, defaults to the bunq sandbox `https://public-api.sandbox.bunq.com/v1`. */
  baseUrl?: string;
  /** Installation token, used for `/device-server` and `/session-server`. */
  installationToken?: string;
  /** Session token, used for every authenticated call after `/session-server`. */
  sessionToken?: string;
  /** API key sent as the device-server secret and session-server secret. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
  /** Supplier for `X-Bunq-Client-Request-Id`, defaults to a UUID generator. */
  requestId?: () => string;
  /** Value of the `User-Agent` header. */
  userAgent?: string;
  /** Value of the `X-Bunq-Language` header. */
  language?: string;
  /** Value of the `X-Bunq-Region` header. */
  region?: string;
  /** Value of the `X-Bunq-Geolocation` header. */
  geolocation?: string;
}

/** Per-request options accepted by the transport. */
export interface RequestOptions {
  /** Values for `{placeholders}` in the path template. */
  pathParams?: Record<string, string | number | boolean>;
  /** Query string parameters; `undefined` values are dropped. */
  query?: Record<string, string | number | boolean | undefined>;
  /** JSON payload, raw body, `FormData`, `Blob` or binary buffer. */
  body?: unknown;
  /** Extra headers for this request only. */
  headers?: Record<string, string>;
  /** Explicit authentication token overriding the client defaults. */
  token?: string;
  /** Caller supplied abort signal. */
  signal?: AbortSignal;
}

/** Error thrown for any non-2xx response or transport failure. */
export class BunqApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "BunqApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 491, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://public-api.sandbox.bunq.com/v1";
const DEFAULT_USER_AGENT = "orchid-bunq-sdk/0.1.0";

/** Every operation keyed by `operationId`, for {@link BunqClient.call}. */
const ENDPOINTS_BY_ID: ReadonlyMap<string, SdkEndpoint> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

function rejectHeaderInjection(value: string): string {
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
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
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

function isRetryable(err: unknown): boolean {
  if (err instanceof BunqApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function defaultRequestId(): string {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.randomUUID === "function") {
    return cryptoObj.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function isBinaryBody(body: unknown): body is Blob | ArrayBuffer | Uint8Array | URLSearchParams | FormData {
  return (
    body instanceof Blob ||
    body instanceof ArrayBuffer ||
    body instanceof Uint8Array ||
    body instanceof URLSearchParams ||
    body instanceof FormData
  );
}

/** Typed client for the bunq Public API. */
export class BunqClient {
  readonly baseUrl: string;
  private installationToken?: string;
  private sessionToken?: string;
  readonly apiKey?: string;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly requestId: () => string;
  private readonly userAgent: string;
  private readonly language: string;
  private readonly region: string;
  private readonly geolocation: string;

  constructor(options: BunqClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.installationToken = options.installationToken;
    this.sessionToken = options.sessionToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.requestId = options.requestId ?? defaultRequestId;
    this.userAgent = options.userAgent ?? DEFAULT_USER_AGENT;
    this.language = options.language ?? "en_US";
    this.region = options.region ?? "en_US";
    this.geolocation = options.geolocation ?? "0 0 0 0 000";
  }

  /** Stores the installation token returned by `POST /installation`. */
  setInstallationToken(token: string): void {
    this.installationToken = token;
  }

  /** Stores the session token returned by `POST /session-server`. */
  setSessionToken(token: string): void {
    this.sessionToken = token;
  }

  /** Returns the manifest entry for an `operationId`, if known. */
  endpoint(operationId: string): SdkEndpoint | undefined {
    return ENDPOINTS_BY_ID.get(operationId);
  }

  /** Invokes an operation by its OpenAPI `operationId`. */
  async call<T = JsonValue>(operationId: string, opts: RequestOptions = {}): Promise<T> {
    const endpoint = ENDPOINTS_BY_ID.get(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.request<T>(endpoint.method, endpoint.path, opts);
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T = JsonValue>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof BunqApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    headers.set("Cache-Control", "no-cache");
    headers.set("User-Agent", this.userAgent);
    headers.set("X-Bunq-Language", this.language);
    headers.set("X-Bunq-Region", this.region);
    headers.set("X-Bunq-Geolocation", this.geolocation);
    headers.set("X-Bunq-Client-Request-Id", this.requestId());
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const token = opts.token ?? this.sessionToken ?? this.installationToken;
    if (token) {
      headers.set("X-Bunq-Client-Authentication", rejectHeaderInjection(token));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (isBinaryBody(opts.body) || typeof opts.body === "string") {
        payload = opts.body as BodyInit;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    if (opts.signal) {
      if (opts.signal.aborted) {
        controller.abort();
      } else {
        opts.signal.addEventListener("abort", () => controller.abort(), { once: true });
      }
    }
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new BunqApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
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
