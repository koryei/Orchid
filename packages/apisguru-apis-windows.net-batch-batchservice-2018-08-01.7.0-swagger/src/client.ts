/**
 * Zero-dependency TypeScript SDK for the Azure Batch service API
 * (`apisguru-apis-windows.net-batch-batchservice-2018-08-01.7.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { OPERATIONS, expandPath, type Operation } from "./operations";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map((op) => ({
  method: op.method,
  path: op.path,
  operationId: op.operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a header parameter. */
export type HeaderValue = string | number | boolean | null | undefined;

/** Decoded outcome of a single API call. */
export interface ApiResponse<T = unknown> {
  /** HTTP status code of the response. */
  readonly status: number;
  /** Response headers, keyed case-insensitively. */
  readonly headers: Headers;
  /** Parsed JSON body, raw text body, or `undefined` for empty bodies. */
  readonly body: T;
}

/** Per-call options shared by every generated method. */
export interface RequestOptions {
  /** Query-string parameters (`$filter`, `timeout`, `maxresults`, ...). */
  query?: Readonly<Record<string, QueryValue>>;
  /** Extra request headers merged after the client defaults. */
  headers?: Readonly<Record<string, HeaderValue>>;
  /** Values for the templated path parameters of the operation. */
  pathParams?: Readonly<Record<string, string | number | boolean>>;
  /** JSON request body for operations that accept one. */
  body?: unknown;
  /** Caller cancellation signal. */
  signal?: AbortSignal;
}

/** Constructor options for {@link BatchClient}. */
export interface ClientOptions {
  /** Service root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Credential used to sign requests (shared key name or bearer token). */
  apiKey?: string;
  /** Required `api-version` query parameter, defaults to the spec version. */
  apiVersion?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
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

/** Default service root taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://batch.core.windows.net";

/** API version declared by the OpenAPI document. */
export const DEFAULT_API_VERSION = "2018-08-01.7.0";

const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);
const OPERATION_INDEX: ReadonlyMap<string, Operation> = new Map(
  OPERATIONS.map((op) => [`${op.method} ${op.path}`, op])
);

function sanitize(value: string): string {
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
      return text;
    }
    return text;
  }
}

/**
 * Typed client for the Azure Batch service API.
 *
 * @example
 * const client = new BatchClient({ apiKey: process.env.BATCH_KEY });
 * const apps = await client.call("GET", "/applications");
 */
export class BatchClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Look up a static method for an operation, throwing when the pair is unknown. */
  methodFor(operationId: string): (options?: RequestOptions) => Promise<ApiResponse> {
    const op = OPERATIONS.find((entry) => entry.operationId === operationId);
    if (!op) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return (options: RequestOptions = {}) => this.call(op.method, op.path, options);
  }

  /**
   * Execute any operation of the OpenAPI document by `(method, path)`.
   *
   * Path templates are expanded from `options.pathParams`, query parameters
   * are appended from `options.query`, and `options.body` is JSON encoded.
   */
  async call(
    method: string,
    path: string,
    options: RequestOptions = {}
  ): Promise<ApiResponse> {
    const upper = method.toUpperCase();
    const op = OPERATION_INDEX.get(`${upper} ${path}`);
    if (!op) {
      throw new Error(`Unknown endpoint: ${upper} ${path}`);
    }
    return this.execute(op, options);
  }

  /** Execute an operation selected by its `operationId`. */
  async callOperation(operationId: string, options: RequestOptions = {}): Promise<ApiResponse> {
    const op = OPERATIONS.find((entry) => entry.operationId === operationId);
    if (!op) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.execute(op, options);
  }

  private async execute(op: Operation, options: RequestOptions): Promise<ApiResponse> {
    const pathParams = options.pathParams ?? {};
    for (const name of op.pathParams) {
      if (pathParams[name] === undefined) {
        throw new Error(`Missing required path parameter: ${name}`);
      }
    }
    const resolvedPath = expandPath(op.path, pathParams);
    const url = this.buildUrl(resolvedPath, options.query);
    const hasBody = options.body !== undefined;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitize(value));
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          if (value !== undefined && value !== null) {
            headers.set(key, sanitize(String(value)));
          }
        }
        if (this.apiKey !== undefined && !headers.has("Authorization")) {
          headers.set("Authorization", sanitize(this.apiKey));
        }
        headers.set("Accept", "application/json");
        if (hasBody) {
          headers.set("Content-Type", "application/json; odata=minimalmetadata");
        }

        const init: RequestInit = { method: op.method, headers, signal: controller.signal };
        if (hasBody) {
          init.body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, body: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${op.method} ${op.path}`,
          response.status,
          parsed
        );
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
    throw new Error(`Request failed: ${op.method} ${op.path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new BatchClient(options)`. */
export function createClient(options: ClientOptions = {}): BatchClient {
  return new BatchClient(options);
}
