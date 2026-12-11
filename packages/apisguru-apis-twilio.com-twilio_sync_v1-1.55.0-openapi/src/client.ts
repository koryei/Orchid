/**
 * Zero-dependency TypeScript SDK for the Twilio Sync REST API
 * (`apisguru-apis-twilio.com-twilio_sync_v1-1.55.0-openapi`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation of the OpenAPI document is described by one table row in
 * `./endpoints` and served by a single generic request function.
 */
import { ENDPOINT_ROWS } from "./endpoints";
import type { EndpointSpec } from "./endpoints/types";

export type { EndpointSpec, EndpointRow } from "./endpoints/types";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string or form parameter. */
export type ParamValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Every request option understood by {@link SyncClient.request}. */
export interface RequestOptions {
  /** Values substituted into `{Placeholder}` path segments. */
  pathParams?: Record<string, PathValue>;
  /** Query-string parameters. */
  query?: Record<string, ParamValue>;
  /** Form-encoded request body (Twilio uses `application/x-www-form-urlencoded`). */
  body?: Record<string, ParamValue>;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
  /** Caller abort signal. */
  signal?: AbortSignal;
}

/** Constructor options for {@link SyncClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://sync.twilio.com`. */
  baseUrl?: string;
  /** Account SID used for HTTP basic auth. */
  accountSid?: string;
  /** Auth token used for HTTP basic auth. */
  authToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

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

const DEFAULT_BASE_URL = "https://sync.twilio.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM_RE = /\{([^}]+)\}/g;

/** Reject header values that would allow CRLF injection. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject traversal payloads and percent-encode a path parameter. */
export function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f|%5c/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/** Path parameter names of an endpoint, in path order. */
export function pathParamsOf(path: string): readonly string[] {
  const names: string[] = [];
  for (const match of path.matchAll(PATH_PARAM_RE)) {
    const name = match[1];
    if (name && !names.includes(name)) names.push(name);
  }
  return names;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function encodeForm(body: Record<string, ParamValue>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(body)) {
    if (value === undefined || value === null) continue;
    params.set(key, String(value));
  }
  return params.toString();
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    if (ok) throw new ApiError("Malformed JSON response", 200, text);
    return text;
  }
}

/**
 * Typed client for the Twilio Sync REST API.
 *
 * @example
 * const client = new SyncClient({ accountSid, authToken });
 * const services = await client.request("GET", "/v1/Services");
 */
export class SyncClient {
  readonly baseUrl: string;
  private readonly accountSid: string | undefined;
  private readonly authToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accountSid = options.accountSid;
    this.authToken = options.authToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, ParamValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(PATH_PARAM_RE, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) throw new Error(`Missing required path parameter: ${key}`);
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) throw new Error("URL origin mismatch (SSRF blocked)");
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Call one operation by operation id, using the endpoint table. */
  async call(operationId: string, options: RequestOptions = {}): Promise<unknown> {
    const row = ENDPOINT_ROWS.find((entry) => entry[2] === operationId);
    if (!row) throw new Error(`Unknown operation: ${operationId}`);
    return this.request(row[0], row[1], options);
  }

  /** Generic request function shared by every endpoint in the table. */
  async request(method: string, path: string, options: RequestOptions = {}): Promise<unknown> {
    const url = this.buildUrl(path, options.pathParams, options.query);
    const form = options.body ? encodeForm(options.body) : null;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accountSid && this.authToken && !headers.has("Authorization")) {
          const credentials = `${this.accountSid}:${this.authToken}`;
          headers.set("Authorization", `Basic ${btoa(credentials)}`);
        }
        headers.set("Accept", "application/json");
        if (form !== null) headers.set("Content-Type", "application/x-www-form-urlencoded");

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (form !== null && method !== "GET" && method !== "DELETE") init.body = form;

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) return parsed;

        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) throw error;
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) throw lastError;
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new SyncClient(options)`. */
export function createClient(options: ClientOptions = {}): SyncClient {
  return new SyncClient(options);
}
