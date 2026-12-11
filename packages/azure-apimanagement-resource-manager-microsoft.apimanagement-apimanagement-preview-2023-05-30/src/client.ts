/**
 * Zero-dependency TypeScript SDK for the Azure API Management resource
 * manager API (`2023-05-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is described once in the endpoint table and dispatched
 * through a single generic request function.
 */
import { ENDPOINT_TABLE, type EndpointRow } from "./endpoints";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_TABLE.map(
  ([method, path, operationId]): EndpointSpec => ({ method, path, operationId })
);

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameter values keyed by the OpenAPI template name. */
export type PathParams = Record<string, string | number>;

/** Query parameter values keyed by the OpenAPI query name. */
export type QueryParams = Record<string, QueryValue>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** API version sent as the `api-version` query parameter. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  token?: string;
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

/** Per-call options. */
export interface RequestOptions {
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
  /** Request body; objects are JSON encoded. */
  body?: unknown;
  /** Query parameters for this call only. */
  query?: QueryParams;
  /** Caller cancellation signal. */
  signal?: AbortSignal;
}

/** Arguments accepted by {@link OrchidClient.request}. */
export interface CallArgs extends RequestOptions {
  /** Values substituted into `{placeholder}` segments of the path. */
  pathParams?: PathParams;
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
const DEFAULT_API_VERSION = "2023-05-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const CRLF = /[\r\n]/;

function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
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

/** Placeholder names of an OpenAPI path template, in order of appearance. */
export function pathParamNames(path: string): readonly string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^{}/]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}

/** Fill `{placeholder}` segments, rejecting missing or traversal-prone values. */
export function fillPath(path: string, params: PathParams): string {
  return path.replace(/\{([^{}/]+)\}/g, (_match, rawName: string): string => {
    const value = params[rawName];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing path parameter: ${rawName}`);
    }
    const text = String(value);
    if (text.includes("/") || text.includes("..") || CRLF.test(text)) {
      throw new Error(`Unsafe path parameter: ${rawName}`);
    }
    return encodeURIComponent(text);
  });
}

/** Query keys embedded in the path template itself (`...?export=true`). */
function splitPath(path: string): { pathname: string; query: QueryParams } {
  const index = path.indexOf("?");
  if (index < 0) {
    return { pathname: path, query: {} };
  }
  const query: Record<string, string> = {};
  for (const pair of path.slice(index + 1).split("&")) {
    const [key, value = ""] = pair.split("=");
    if (key) {
      query[key] = value;
    }
  }
  return { pathname: path.slice(0, index), query };
}

/**
 * Typed, table-driven client for the Azure API Management REST API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const apis = await client.call("Api_ListByService", {
 *   pathParams: { subscriptionId, resourceGroupName, serviceName },
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly byId: ReadonlyMap<string, EndpointRow>;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.byId = new Map(ENDPOINT_TABLE.map((row) => [row[2], row]));
  }

  /** Operation ids known to this client. */
  endpointIds(): readonly string[] {
    return ENDPOINT_TABLE.map((row) => row[2]);
  }

  /** Build a same-origin URL for a path template and its parameters. */
  buildUrl(path: string, params: PathParams = {}, query: QueryParams = {}): URL {
    const { pathname, query: embedded } = splitPath(path);
    const url = new URL(`${this.baseUrl}${fillPath(pathname, params)}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(this.baseUrl).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries({ ...embedded, ...query })) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Invoke an operation by its OpenAPI `operationId`. */
  async call<T = unknown>(operationId: string, args: CallArgs = {}): Promise<T> {
    const row = this.byId.get(operationId);
    if (!row) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.request<T>(row[0], row[1], args);
  }

  /** Generic request used by every operation. */
  async request<T>(method: string, path: string, args: CallArgs = {}): Promise<T> {
    const url = this.buildUrl(path, args.pathParams, { ...args.query, "api-version": this.apiVersion });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      args.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...args.headers })) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.token !== undefined && !headers.has("Authorization")) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (args.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = typeof args.body === "string" ? args.body : JSON.stringify(args.body);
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
        args.signal?.removeEventListener("abort", forwardAbort);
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
