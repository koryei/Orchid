/**
 * Zero-dependency TypeScript SDK for the DocuSign eSignature REST API v2.1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController` and `FormData`. There are no runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is declared in {@link SDK_ENDPOINTS},
 * which gives 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-docusign.net-v2.1-openapi.json`.
 */
import { ENDPOINTS } from "./endpoints";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** The public DocuSign REST API root. */
export const DOCUSIGN_BASE_URL = "https://www.docusign.net/restapi";

/** Configuration for {@link DocuSignClient}. */
export interface DocuSignClientOptions {
  /** API root, defaults to {@link DOCUSIGN_BASE_URL}. */
  baseUrl?: string;
  /** Static OAuth access token. Prefer {@link DocuSignClientOptions.getAccessToken} for refreshable credentials. */
  accessToken?: string;
  /** Async access-token supplier, invoked before every request. */
  getAccessToken?: () => Promise<string | undefined> | string | undefined;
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
}

/** Per-request options accepted by the transport. */
export interface RequestOptions {
  /** Values for the `{placeholder}` segments of the path template. */
  pathParams?: Record<string, string | number | boolean>;
  /** Query string values; `undefined` entries are dropped. */
  query?: Record<string, string | number | boolean | undefined>;
  /** JSON body, `BodyInit` payload or plain string. */
  body?: BodyInit | unknown;
  /** Extra headers for this request only. */
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class DocuSignApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "DocuSignApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const MAX_RETRY_AFTER_MS = 5000;

/** Rejects header values that could inject additional headers. */
function assertSafeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Encodes one path parameter, rejecting empty values and anything that could
 * escape the configured origin (path traversal, absolute paths, pre-encoded
 * segments).
 */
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
  if (err instanceof DocuSignApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed transport for the DocuSign eSignature REST API. */
export class DocuSignClient {
  readonly baseUrl: string;
  private readonly accessToken?: string;
  private readonly getAccessToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: DocuSignClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DOCUSIGN_BASE_URL;
    this.accessToken = options.accessToken;
    this.getAccessToken = options.getAccessToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof DocuSignApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  /** Invokes an operation by its OpenAPI `operationId`. */
  async call<T>(operationId: string, opts: RequestOptions = {}): Promise<T> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.request<T>(endpoint.method, endpoint.path, opts);
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, assertSafeHeaderValue(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, assertSafeHeaderValue(value));
      }
    }
    const bearer = this.accessToken ?? (this.getAccessToken ? await this.getAccessToken() : undefined);
    if (bearer) {
      headers.set("Authorization", assertSafeHeaderValue(`Bearer ${bearer}`));
    }
    headers.set("Accept", "application/json");
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (opts.body instanceof FormData || opts.body instanceof URLSearchParams || typeof opts.body === "string") {
        payload = opts.body;
      } else if (opts.body instanceof Blob || opts.body instanceof ArrayBuffer) {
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
      if (response.ok) {
        return parsed as T;
      }
      const error = new DocuSignApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ENDPOINTS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));
