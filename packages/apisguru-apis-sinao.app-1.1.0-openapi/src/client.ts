/**
 * Zero-dependency TypeScript SDK for the Sinao API
 * (`apisguru-apis-sinao.app-1.1.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation of the OpenAPI document is described by one row of the
 * endpoint table and dispatched through the single generic request function.
 */
import { ENDPOINT_ROWS } from "./endpoints/index";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query string parameters of one call. */
export type QueryParams = Readonly<Record<string, QueryValue>>;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Constructor options for {@link SinaoClient}. */
export interface ClientOptions {
  /** API root, defaults to the production server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent in the `Authorization` header. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Readonly<Record<string, string>>;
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
  /** Caller cancellation, forwarded to the request `AbortController`. */
  signal?: AbortSignal;
  /** Extra headers for this call only. */
  headers?: Readonly<Record<string, string>>;
}

/** Arguments of one generic SDK call. */
export interface CallArgs {
  /** Values substituted into `{placeholder}` path segments. */
  pathParams?: Readonly<Record<string, string | number>>;
  /** Query string parameters. */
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

/** Default API root (first server of the OpenAPI document). */
export const DEFAULT_BASE_URL = "https://api.sinao.app/v1";

const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const PATH_PARAM_RE = /\{([^}]+)\}/g;

/** `operationId` derived from a method and path, matching the OpenAPI document. */
export function operationIdFor(method: string, path: string): string {
  const slug = path
    .replace(/\{([^}]+)\}/g, "$1")
    .split("/")
    .filter((part) => part.length > 0)
    .join(".");
  return `${method.toLowerCase()}.${slug}`;
}

/** Expand the compact `"METHOD[,METHOD] /path"` rows into endpoint specs. */
export function expandEndpointRows(rows: readonly string[]): EndpointSpec[] {
  const specs: EndpointSpec[] = [];
  for (const row of rows) {
    const sep = row.indexOf(" ");
    if (sep < 0) {
      continue;
    }
    const path = row.slice(sep + 1);
    for (const method of row.slice(0, sep).split(",")) {
      specs.push({ method, path, operationId: operationIdFor(method, path) });
    }
  }
  return specs;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = expandEndpointRows(ENDPOINT_ROWS);

const ENDPOINT_INDEX: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((spec) => [`${spec.method} ${spec.path}`, spec])
);

/** Look up one endpoint by method and OpenAPI path. */
export function findEndpoint(method: string, path: string): EndpointSpec | undefined {
  return ENDPOINT_INDEX.get(`${method.toUpperCase()} ${path}`);
}

function sanitizeHeaderValue(name: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in header ${name}`);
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
      return text;
    }
    return text;
  }
}

/**
 * Typed client for the Sinao API.
 *
 * @example
 * const client = new SinaoClient({ apiKey: process.env.SINAO_TOKEN });
 * const me = await client.call("GET", "/me");
 */
export class SinaoClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for an endpoint path, substituting path parameters. */
  buildUrl(
    path: string,
    pathParams: Readonly<Record<string, string | number>> = {},
    query: QueryParams = {}
  ): URL {
    const filled = path.replace(PATH_PARAM_RE, (_match, name: string) => {
      const value = pathParams[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(String(value));
    });
    if (filled.includes("{") || filled.includes("}")) {
      throw new Error(`Unresolved path parameter in ${path}`);
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${filled.startsWith("/") ? filled : `/${filled}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      url.searchParams.set(key, typeof value === "object" ? JSON.stringify(value) : String(value));
    }
    return url;
  }

  /** Dispatch one OpenAPI operation through the generic request function. */
  async call<T = unknown>(method: string, path: string, args: CallArgs = {}): Promise<T> {
    const spec = findEndpoint(method, path);
    if (!spec) {
      throw new Error(`Unknown endpoint: ${method.toUpperCase()} ${path}`);
    }
    return this.request<T>(spec.method, spec.path, args);
  }

  /** Call an operation by its OpenAPI `operationId`. */
  async callOperation<T = unknown>(operationId: string, args: CallArgs = {}): Promise<T> {
    const spec = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!spec) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.request<T>(spec.method, spec.path, args);
  }

  private async request<T>(method: string, path: string, args: CallArgs): Promise<T> {
    const url = this.buildUrl(path, args.pathParams ?? {}, args.query ?? {});
    const options = args.options ?? {};
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(key, value));
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(key, value));
        }
        if (this.apiKey !== undefined && !headers.has("Authorization")) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue("Authorization", this.apiKey)}`);
        }
        headers.set("Accept", "application/json");

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (args.body !== undefined && method !== "GET" && method !== "HEAD") {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(args.body);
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

/** Convenience factory mirroring `new SinaoClient(options)`. */
export function createClient(options: ClientOptions = {}): SinaoClient {
  return new SinaoClient(options);
}
