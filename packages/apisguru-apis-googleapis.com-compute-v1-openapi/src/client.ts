/**
 * Zero-dependency TypeScript SDK for the Compute Engine API
 * (`apisguru-apis-googleapis.com-compute-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is described by one short row of the endpoint table and
 * served by a single generic request function, which keeps the bundle small.
 */
import { ENDPOINT_ROWS } from "./endpoints/index";
import { parseRows } from "./parse-rows.fragment";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query parameters keyed by OpenAPI parameter name. */
export type QueryParams = Record<string, QueryValue>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional OAuth bearer token sent as `Authorization`. */
  token?: string;
  /** Optional API key sent as the `key` query parameter. */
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Arguments of {@link OrchidClient.call}. */
export interface CallArgs {
  /** Path parameters, substituted into `{name}` placeholders. */
  pathParams?: Record<string, string | number>;
  /** Query-string parameters. */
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

const DEFAULT_BASE_URL = "https://compute.googleapis.com/compute/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const BODYLESS_METHODS = new Set<string>(["GET", "HEAD"]);

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = parseRows(ENDPOINT_ROWS);

const ENDPOINT_BY_ID = new Map<string, EndpointSpec>(
  SDK_ENDPOINTS.map((spec) => [spec.operationId, spec] as const)
);

/** Names of the `{name}` placeholders of an OpenAPI path template. */
export function pathParamNames(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => String(match[1]));
}

/** Look up an endpoint by its OpenAPI `operationId`. */
export function endpointById(operationId: string): EndpointSpec | undefined {
  return ENDPOINT_BY_ID.get(operationId);
}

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

function encodePathParam(name: string, value: string): string {
  const encoded = encodeURIComponent(value);
  if (encoded.includes("..") || encoded.includes("/") || encoded.includes("\\")) {
    throw new Error(`Unsafe path parameter value for "${name}"`);
  }
  return encoded;
}

/**
 * Typed client for the Compute Engine API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.ACCESS_TOKEN });
 * const project = await client.call("compute.projects.get", { pathParams: { project: "demo" } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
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

  /** Fill `{name}` placeholders of a path template. */
  expandPath(path: string, pathParams: Record<string, string | number> = {}): string {
    return path.replace(/\{([^}]+)\}/g, (_whole, name: string) => {
      const value = pathParams[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter "${name}"`);
      }
      return encodePathParam(name, String(value));
    });
  }

  /** Invoke any operation of the API by its OpenAPI `operationId`. */
  async call<T = unknown>(operationId: string, args: CallArgs = {}): Promise<T> {
    const spec = endpointById(operationId);
    if (!spec) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.send<T>(
      spec.method,
      this.expandPath(spec.path, args.pathParams),
      args.query ?? {},
      args.body,
      args.options ?? {}
    );
  }

  private async send<T>(
    method: string,
    path: string,
    query: QueryParams,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const params: QueryParams = { ...query };
    if (this.apiKey !== undefined && params["key"] === undefined) {
      params["key"] = this.apiKey;
    }
    const url = this.buildUrl(path, params);
    const payload = body === undefined || BODYLESS_METHODS.has(method) ? undefined : JSON.stringify(body);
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
        headers.set("Accept", "application/json");
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
