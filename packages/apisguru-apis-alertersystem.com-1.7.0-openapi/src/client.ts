/**
 * Zero-dependency TypeScript SDK for the Alerter System API
 * (`apisguru-apis-alertersystem.com-1.7.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController` and `FormData`.
 */
import { OPERATIONS, type Operation } from "./operations";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map((operation) => ({
  method: operation.method,
  path: operation.path,
  operationId: operation.operationId,
}));

const OPERATION_INDEX: ReadonlyMap<string, Operation> = new Map(
  OPERATIONS.map((operation) => [operation.operationId, operation])
);

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly string[] | null | undefined;

/** Constructor options for {@link AlerterSystemClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth bearer token sent as `Authorization: Bearer <token>`. */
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

/** Per-call input: path parameters, query parameters, body and signal. */
export interface RequestInput {
  /** Values for the `{placeholders}` of the operation path. */
  path?: Record<string, string | number>;
  /** Query parameters declared by the operation. */
  query?: Record<string, QueryValue>;
  /** Request body (JSON value, string, `FormData` or `Blob`). */
  body?: unknown;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
  /** Caller cancellation signal. */
  signal?: AbortSignal;
}

/** Per-call options for the convenience methods. */
export interface RequestOptions {
  signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://www.alertersystem.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_PATH_VALUE = /(?:\.\.|\\|\r|\n)/;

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

/**
 * Substitute `{placeholders}` of an operation path.
 *
 * Every value is percent-encoded, so a slash can never introduce a new path
 * segment. Values containing traversal sequences, backslashes or CRLF are
 * rejected outright.
 *
 * @throws when a placeholder is missing or its value could escape the path.
 */
export function resolvePath(template: string, params: Record<string, string | number> = {}): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const raw = params[name];
    if (raw === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    const value = String(raw);
    if (UNSAFE_PATH_VALUE.test(value)) {
      throw new Error(`Unsafe path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

interface BuiltBody {
  readonly body: BodyInit;
  readonly headers: Record<string, string>;
}

function buildBody(operation: Operation, payload: unknown): BuiltBody {
  const contentType = operation.bodyContentType ?? "application/json";
  if (contentType.startsWith("multipart/form-data")) {
    if (payload instanceof FormData) {
      return { body: payload, headers: {} };
    }
    if (typeof payload === "object" && payload !== null) {
      const form = new FormData();
      for (const [key, value] of Object.entries(payload)) {
        if (value === undefined || value === null) continue;
        form.append(key, value instanceof Blob ? value : String(value));
      }
      return { body: form, headers: {} };
    }
    throw new Error("multipart body must be an object or FormData");
  }
  if (typeof payload === "string") {
    return { body: payload, headers: { "Content-Type": contentType } };
  }
  return { body: JSON.stringify(payload), headers: { "Content-Type": contentType } };
}

/**
 * Typed client for the Alerter System API.
 *
 * @example
 * const client = new AlerterSystemClient({ token: process.env.ACCESS_TOKEN });
 * const partitions = await client.call("api_partition_get_collection");
 */
export class AlerterSystemClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for an operation path and query parameters. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") continue;
      if (typeof value === "object") {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Look up an operation of the OpenAPI document by id. */
  operation(operationId: string): Operation {
    const found = OPERATION_INDEX.get(operationId);
    if (!found) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return found;
  }

  /** Execute an operation by id. */
  async call<T = unknown>(operationId: string, input: RequestInput = {}): Promise<T> {
    return this.request<T>(this.operation(operationId), input);
  }

  /** Execute an operation descriptor. */
  async request<T = unknown>(operation: Operation, input: RequestInput = {}): Promise<T> {
    const pathParams = input.path ?? {};
    const query = input.query ?? {};
    for (const key of Object.keys(query)) {
      if (!operation.queryParams.includes(key)) {
        throw new Error(`Unknown query parameter "${key}" for ${operation.operationId}`);
      }
    }
    const url = this.buildUrl(resolvePath(operation.path, pathParams), query);
    const built = input.body === undefined ? null : buildBody(operation, input.body);

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      input.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.token !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.token}`));
        }
        for (const [key, value] of Object.entries(input.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(built?.headers ?? {})) {
          headers.set(key, value);
        }

        const init: RequestInit = { method: operation.method, headers, signal: controller.signal };
        if (built !== null) {
          init.body = built.body;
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
        throw new ApiError(
          `HTTP ${response.status} for ${operation.method} ${operation.path}`,
          response.status,
          parsed
        );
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
        input.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${operation.method} ${operation.path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new AlerterSystemClient(options)`. */
export function createClient(options: ClientOptions = {}): AlerterSystemClient {
  return new AlerterSystemClient(options);
}
