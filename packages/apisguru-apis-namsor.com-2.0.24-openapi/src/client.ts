/**
 * Zero-dependency TypeScript SDK for the NamSor API v2
 * (`apisguru-apis-namsor.com-2.0.24-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation of the OpenAPI document is described by one short row of the
 * table in `./endpoints`, and served by a single generic request function.
 */
import { ENDPOINT_ROWS, fillPath, pathParamNames, type EndpointRow } from "./endpoints";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_ROWS.map((row) => ({
  method: row[0],
  path: row[1],
  operationId: row[2],
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arguments of one generic endpoint call. */
export interface CallOptions {
  /** Values for the `{param}` placeholders of the endpoint path. */
  path?: Record<string, PathValue>;
  /** Query-string parameters (empty strings, null and undefined are dropped). */
  query?: Record<string, QueryValue>;
  /** JSON request body for POST operations. */
  body?: unknown;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
  /** Caller cancellation signal. */
  signal?: AbortSignal;
}

/** Constructor options for {@link NamsorClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `X-API-KEY` header. */
  apiKey?: string;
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

const DEFAULT_BASE_URL = "https://v2.namsor.com/NamSorAPIv2";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ENCODES_BODY = new Set<string>(["POST", "PUT", "PATCH"]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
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

function findEndpoint(method: string, path: string): EndpointSpec {
  const wanted = method.toUpperCase();
  const found = SDK_ENDPOINTS.find((entry) => entry.method === wanted && entry.path === path);
  if (!found) {
    throw new Error(`Unknown endpoint: ${wanted} ${path}`);
  }
  return found;
}

/**
 * Generic client for the NamSor API v2.
 *
 * @example
 * const client = new NamsorClient({ apiKey: process.env.NAMSOR_KEY });
 * const gender = await client.call("GET", "/api2/json/gender/{firstName}/{lastName}", {
 *   path: { firstName: "John", lastName: "Smith" },
 * });
 */
export class NamsorClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    const headers: Record<string, string> = { ...(options.headers ?? {}) };
    if (options.apiKey !== undefined) {
      headers["X-API-KEY"] = options.apiKey;
    }
    this.headers = headers;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const encoded: Record<string, string> = {};
    for (const [key, value] of Object.entries(pathParams)) {
      encoded[key] = sanitizePathParam(value);
    }
    const resolved = fillPath(path, encoded);
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute any operation of the document through the generic request function. */
  async call<T = unknown>(method: string, path: string, options: CallOptions = {}): Promise<T> {
    const endpoint = findEndpoint(method, path);
    const missing = pathParamNames(endpoint.path).filter(
      (name) => options.path?.[name] === undefined
    );
    if (missing.length > 0) {
      throw new Error(`Missing required path parameter: ${missing.join(", ")}`);
    }
    const url = this.buildUrl(endpoint.path, options.path ?? {}, options.query);
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    const hasBody = ENCODES_BODY.has(endpoint.method) && options.body !== undefined;
    const payload = hasBody ? JSON.stringify(options.body) : undefined;
    if (hasBody) {
      headers.set("Content-Type", "application/json");
    }
    return this.send<T>(endpoint, url, headers, payload, options.signal);
  }

  private async send<T>(
    endpoint: EndpointSpec,
    url: URL,
    headers: Headers,
    body: string | undefined,
    signal: AbortSignal | undefined
  ): Promise<T> {
    const label = `${endpoint.method} ${endpoint.path}`;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const init: RequestInit = { method: endpoint.method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = body;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${label}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${label}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new NamsorClient(options)`. */
export function createClient(options: ClientOptions = {}): NamsorClient {
  return new NamsorClient(options);
}

export type { EndpointRow };
