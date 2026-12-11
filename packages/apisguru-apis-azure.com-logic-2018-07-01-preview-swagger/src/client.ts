/**
 * Zero-dependency TypeScript SDK for the Azure Logic Apps management API
 * (`apisguru-apis-azure.com-logic-2018-07-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation of the OpenAPI document is one row of the endpoint table,
 * so the whole surface is driven by a single generic request function.
 */
import { ENDPOINT_TABLE, pathParamNames, type EndpointRow } from "./endpoints";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_TABLE.map((row) => ({
  method: row[0],
  path: row[1],
  operationId: row[2],
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters keyed by their OpenAPI placeholder name. */
export type PathParams = Readonly<Record<string, string | number>>;

/** Query parameters keyed by their OpenAPI name (e.g. `api-version`, `$top`). */
export type QueryParams = Readonly<Record<string, QueryValue>>;

/** Per-call options shared by every operation. */
export interface RequestOptions {
  /** Path parameters substituted into `{placeholder}` segments. */
  pathParams?: PathParams;
  /** Extra query parameters merged with the client defaults. */
  query?: QueryParams;
  /** JSON request body for POST/PUT/PATCH operations. */
  body?: unknown;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
  /** Caller abort signal forwarded to the underlying `fetch`. */
  signal?: AbortSignal;
}

/** Constructor options for {@link LogicClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Static query parameters sent with every request (e.g. `api-version`). */
  query?: QueryParams;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const BODY_METHODS = new Set<string>(["POST", "PUT", "PATCH"]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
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
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/** Look up a table row by its OpenAPI `operationId`. */
export function findEndpoint(operationId: string): EndpointRow | undefined {
  return ENDPOINT_TABLE.find((row) => row[2] === operationId);
}

/**
 * Typed, table-driven client for the Azure Logic Apps management API.
 *
 * @example
 * const client = new LogicClient({ query: { "api-version": "2018-07-01-preview" } });
 * const workflows = await client.call("Workflows_ListByResourceGroup", {
 *   pathParams: { subscriptionId: "sub", resourceGroupName: "rg" },
 * });
 */
export class LogicClient {
  readonly baseUrl: string;
  private readonly defaultQuery: QueryParams;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.defaultQuery = options.query ?? {};
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Fill `{name}` placeholders of a path template, rejecting missing values. */
  resolvePath(template: string, params: PathParams = {}): string {
    const segments = template.split("/").map((segment) => {
      const names = pathParamNames(segment);
      const name = names[0];
      if (name === undefined || segment !== `{${name}}`) {
        return segment;
      }
      const value = params[name];
      if (value === undefined || String(value).length === 0) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(String(value));
    });
    return segments.join("/");
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: QueryParams = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const source of [this.defaultQuery, query]) {
      for (const [key, value] of Object.entries(source)) {
        if (value !== undefined && value !== null && value !== "") {
          url.searchParams.set(key, String(value));
        }
      }
    }
    return url;
  }

  /** Execute any operation of the table by its OpenAPI `operationId`. */
  async call<T = unknown>(operationId: string, options: RequestOptions = {}): Promise<T> {
    const row = findEndpoint(operationId);
    if (!row) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.request<T>(row[0], row[1], options);
  }

  private async request<T>(method: string, template: string, options: RequestOptions): Promise<T> {
    const path = this.resolvePath(template, options.pathParams);
    const url = this.buildUrl(path, options.query);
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
        headers.set("Accept", "application/json");
        let payload: string | undefined;
        if (options.body !== undefined && BODY_METHODS.has(method)) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(options.body);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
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
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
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

/** Convenience factory mirroring `new LogicClient(options)`. */
export function createClient(options: ClientOptions = {}): LogicClient {
  return new LogicClient(options);
}
