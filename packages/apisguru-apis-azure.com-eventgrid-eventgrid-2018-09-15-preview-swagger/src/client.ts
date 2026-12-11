/**
 * Zero-dependency TypeScript SDK for the Azure EventGrid management API
 * (`apisguru-apis-azure.com-eventgrid-eventgrid-2018-09-15-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation of the OpenAPI document is described by one short row of the
 * table in `./endpoints`, and one generic request function executes them all.
 */
import { ENDPOINT_ROWS } from "./endpoints/index";
import { pathParamNames } from "./endpoints/types";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path template values keyed by parameter name. */
export type PathParams = Readonly<Record<string, string>>;

/** Query string values keyed by parameter name. */
export type QueryParams = Readonly<Record<string, QueryValue>>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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
  signal?: AbortSignal;
}

/** Arguments of one generic operation call. */
export interface CallParams {
  /** Path template values, e.g. `{ subscriptionId: "..." }`. */
  path?: PathParams;
  /** Extra query parameters (merged with the default `api-version`). */
  query?: QueryParams;
  /** JSON request body. */
  body?: unknown;
  /** Per-call options. */
  options?: RequestOptions;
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
const DEFAULT_API_VERSION = "2018-09-15-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ENDPOINT_INDEX: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [`${endpoint.method} ${endpoint.path}`, endpoint])
);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Fill `{name}` placeholders of a path template, percent-encoding each value. */
export function fillPath(template: string, params: PathParams = {}): string {
  return template.replace(/\{([^}]+)\}/g, (_match, raw: string) => {
    const value = params[raw];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${raw}`);
    }
    return encodeURIComponent(value);
  });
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

/**
 * Table-driven client for the Azure EventGrid management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const topics = await client.call("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topics", {
 *   path: { subscriptionId: "sub" },
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Every operation known to this SDK. */
  get endpoints(): readonly EndpointSpec[] {
    return SDK_ENDPOINTS;
  }

  /** Look up an operation row by operation id. */
  operation(operationId: string): EndpointSpec {
    const found = SDK_ENDPOINTS.find((endpoint) => endpoint.operationId === operationId);
    if (!found) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return found;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: QueryParams): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute one OpenAPI operation identified by `METHOD` and path template. */
  async call<T = unknown>(method: string, template: string, params: CallParams = {}): Promise<T> {
    const key = `${method.toUpperCase()} ${template}`;
    if (!ENDPOINT_INDEX.has(key)) {
      throw new Error(`Unknown endpoint: ${key}`);
    }
    const path = fillPath(template, params.path);
    const query: Record<string, QueryValue> = {
      "api-version": this.apiVersion,
      ...(params.query ?? {}),
    };
    return this.request<T>(method.toUpperCase(), path, query, params.body, params.options ?? {});
  }

  /** Execute one OpenAPI operation by its `operationId`. */
  async callOperation<T = unknown>(operationId: string, params: CallParams = {}): Promise<T> {
    const endpoint = this.operation(operationId);
    return this.call<T>(endpoint.method, endpoint.path, params);
  }

  /** Path parameter names required by an operation's path template. */
  requiredPathParams(template: string): readonly string[] {
    return pathParamNames(template);
  }

  private async request<T>(
    method: string,
    path: string,
    query: QueryParams,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);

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
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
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
