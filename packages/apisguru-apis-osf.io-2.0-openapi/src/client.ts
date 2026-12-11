/**
 * Zero-dependency TypeScript SDK for the OSF APIv2
 * (`apisguru-apis-osf.io-2.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`,
 * and refuses hostile input (SSRF, path traversal, prototype pollution,
 * header injection, oversized payloads) before a request leaves the process.
 */
import { ENDPOINT_ROWS } from "./endpoints";

/** HTTP methods described by the OpenAPI document. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_ROWS;

/** Every operation id exposed by {@link SDK_ENDPOINTS}. */
export type OperationId = (typeof ENDPOINT_ROWS)[number]["operationId"];

/** Value accepted as a query-string parameter. */
export type QueryScalar = string | number | boolean | null | undefined;

/** Query parameters, optionally repeated for list values. */
export type QueryParams = Record<string, QueryScalar | readonly QueryScalar[]>;

/** Parameters accepted by every SDK operation. */
export interface RequestParams {
  /** Values for the `{placeholder}` segments of the operation path. */
  path?: Record<string, string>;
  /** Query-string parameters, e.g. `{ "filter[title]": "repro", page: 2 }`. */
  query?: QueryParams;
  /** JSON request body for operations that accept one. */
  body?: unknown;
  /** Extra headers merged into this request only. */
  headers?: Record<string, string>;
  /** Caller abort signal. */
  signal?: AbortSignal;
}

/** A JSON-API resource object. */
export interface JsonApiResource {
  readonly id?: string;
  readonly type?: string;
  readonly attributes?: Record<string, unknown>;
  readonly relationships?: Record<string, unknown>;
  readonly links?: Record<string, unknown>;
  readonly embeds?: Record<string, unknown>;
}

/** A JSON-API error object. */
export interface JsonApiError {
  readonly detail?: string;
  readonly status?: string;
  readonly source?: Record<string, unknown>;
  readonly meta?: Record<string, unknown>;
}

/** A JSON-API document returned by the OSF API. */
export interface JsonApiResponse {
  readonly data?: JsonApiResource | readonly JsonApiResource[] | null;
  readonly errors?: readonly JsonApiError[];
  readonly links?: Record<string, unknown>;
  readonly meta?: Record<string, unknown>;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Typed method generated for every operation of {@link SDK_ENDPOINTS}. */
export type OperationMethods = {
  readonly [Id in OperationId]: (params?: RequestParams) => Promise<JsonApiResponse>;
};

/** Obtains fresh auth headers; runs at most once per concurrent 401 burst. */
export type RefreshAuth = () => Promise<Record<string, string>> | Record<string, string>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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
  /** Optional OAuth-style refresh hook, de-duplicated across concurrent calls. */
  refreshAuth?: RefreshAuth;
  /** Secret values that must never appear in a surfaced error message. */
  secrets?: readonly string[];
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

const DEFAULT_BASE_URL = "https://api.test.osf.io/v2";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PLACEHOLDER = /\{([^}]+)\}/g;
const UNSAFE = /[\/\\\u0000-\u001f\u007f]/;
const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME = /^[\w!#$%&'*+.^`|~-]+$/;

/** Deepest JSON nesting accepted by the client and the MCP schemas. */
export const MAX_DEPTH = 32;
/** Longest string accepted in a body, query or header value. */
export const MAX_STRING = 1_000_000;

function sanitizeHeaderValue(name: string, value: string): string {
  if (/[\r\n\0]/.test(value) || !HEADER_NAME.test(name) || /[\r\n\0]/.test(name)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Request failed";
}

function sanitizeHeaders(headers: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    out[key] = sanitizeHeaderValue(key, value);
  }
  return out;
}

/** Decodes percent escapes repeatedly so double encoding cannot hide `..`. */
function fullyDecoded(value: string): string {
  let probe = value;
  for (let i = 0; i < 3; i += 1) {
    let next = probe;
    try {
      next = decodeURIComponent(probe);
    } catch {
      break;
    }
    if (next === probe) {
      break;
    }
    probe = next;
  }
  return probe;
}

/**
 * Copies plain data, dropping `__proto__`, `constructor` and `prototype`
 * keys and refusing excessive depth or oversized strings.
 */
export function safePayload(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    throw new Error(`Payload nesting exceeds ${MAX_DEPTH} levels`);
  }
  if (typeof value === "string") {
    if (value.length > MAX_STRING) {
      throw new Error("Payload string exceeds the size limit");
    }
    return value;
  }
  if (value === null || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => safePayload(item, depth + 1));
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (DANGEROUS_KEYS.has(key)) {
        continue;
      }
      out[key] = safePayload(item, depth + 1);
    }
    return out;
  }
  return undefined;
}

function appendQuery(url: URL, query: QueryParams): void {
  for (const [key, value] of Object.entries(query)) {
    if (DANGEROUS_KEYS.has(key) || /[\r\n\0]/.test(key) || key.length > 256) {
      throw new Error(`Invalid query parameter: ${key.slice(0, 32)}`);
    }
    const values = Array.isArray(value) ? value : [value];
    for (const item of values) {
      if (item === undefined || item === null || item === "") {
        continue;
      }
      const text = String(item);
      if (text.length > MAX_STRING || /[\r\n\0]/.test(text)) {
        throw new Error(`Invalid query parameter: ${key.slice(0, 32)}`);
      }
      if (Array.isArray(value)) {
        url.searchParams.append(key, text);
      } else {
        url.searchParams.set(key, text);
      }
    }
  }
}

/**
 * Typed client for the OSF APIv2.
 *
 * @example
 * const client = new OrchidClient({ headers: { Authorization: "Bearer <token>" } });
 * const me = await client.ops.users_read({ path: { user_id: "me" } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  /** One typed method per operation of {@link SDK_ENDPOINTS}. */
  readonly ops: OperationMethods;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly refreshAuth?: RefreshAuth;
  private readonly secrets: readonly string[];
  private refreshing: Promise<Record<string, string>> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.refreshAuth = options.refreshAuth;
    this.secrets = options.secrets ?? [];
    this.ops = this.buildOperations();
  }

  private buildOperations(): OperationMethods {
    const operations: Record<string, (params?: RequestParams) => Promise<JsonApiResponse>> = {};
    for (const endpoint of SDK_ENDPOINTS) {
      operations[endpoint.operationId] = (params: RequestParams = {}) =>
        this.request(endpoint.method, endpoint.path, params);
    }
    return operations as unknown as OperationMethods;
  }

  /** Substitutes `{placeholders}` in a path template, rejecting hostile values. */
  static fillPath(template: string, values: Record<string, string> = {}): string {
    return template.replace(PLACEHOLDER, (_match, rawName: string) => {
      const name = rawName.trim();
      const value = values[name];
      if (value === undefined || value === null || value === "") {
        throw new Error(`Missing path parameter: ${name}`);
      }
      if (typeof value !== "string" || value.length > 512) {
        throw new Error(`Invalid path parameter: ${name}`);
      }
      const probe = fullyDecoded(value);
      if (
        value === "." ||
        value === ".." ||
        UNSAFE.test(value) ||
        probe === "." ||
        probe === ".." ||
        probe.includes("..") ||
        UNSAFE.test(probe)
      ) {
        throw new Error(`Invalid path parameter: ${name}`);
      }
      return encodeURIComponent(value);
    });
  }

  /** Builds a same-origin URL for an endpoint path. */
  buildUrl(path: string, pathParams: Record<string, string> = {}, query: QueryParams = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base).origin;
    const filled = OrchidClient.fillPath(path, pathParams);
    const relative = filled.startsWith("/") ? filled : `/${filled}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin || url.username !== "" || url.password !== "") {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query);
    return url;
  }

  /**
   * Runs at most one concurrent auth refresh and shares its result with every
   * caller waiting on the same 401 burst.
   */
  refresh(): Promise<Record<string, string>> {
    const refreshAuth = this.refreshAuth;
    if (!refreshAuth) {
      return Promise.resolve({});
    }
    if (!this.refreshing) {
      this.refreshing = (async () => {
        try {
          return sanitizeHeaders(await refreshAuth());
        } finally {
          this.refreshing = null;
        }
      })();
    }
    return this.refreshing;
  }

  /** Removes known secret header values (and their token parts) from a message. */
  redact(message: string): string {
    const candidates: string[] = [];
    for (const value of [...Object.values(this.headers), ...this.secrets]) {
      candidates.push(value);
      for (const part of value.split(/[\s,;]+/)) {
        if (part.length >= 8) {
          candidates.push(part);
        }
      }
    }
    let out = message;
    for (const value of candidates.sort((a, b) => b.length - a.length)) {
      if (value.length >= 4 && out.includes(value)) {
        out = out.split(value).join("[redacted]");
      }
    }
    return out;
  }

  /** Executes a raw operation by HTTP method and path template. */
  async request(method: string, path: string, params: RequestParams = {}): Promise<JsonApiResponse> {
    const url = this.buildUrl(path, params.path, params.query);
    const hasBody = params.body !== undefined && method !== "GET" && method !== "HEAD";
    const payload = hasBody ? safePayload(params.body) : undefined;
    let extraHeaders: Record<string, string> = {};
    let refreshed = false;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      params.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        const merged = { ...this.headers, ...extraHeaders, ...(params.headers ?? {}) };
        for (const [key, value] of Object.entries(merged)) {
          headers.set(key, sanitizeHeaderValue(key, value));
        }
        headers.set("Accept", "application/vnd.api+json");
        if (hasBody) {
          headers.set("Content-Type", "application/vnd.api+json");
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (hasBody) {
          init.body = JSON.stringify(payload);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return (parsed ?? {}) as JsonApiResponse;
        }
        if (response.status === 401 && this.refreshAuth && !refreshed) {
          refreshed = true;
          extraHeaders = await this.refresh();
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new Error(this.redact(errorMessage(error)));
      } finally {
        clearTimeout(timer);
        params.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(this.redact(errorMessage(lastError ?? `Request failed: ${method} ${path}`)));
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
