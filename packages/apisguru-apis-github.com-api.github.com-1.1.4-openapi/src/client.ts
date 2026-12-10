/**
 * Zero-dependency TypeScript SDK for the GitHub v3 REST API
 * (`apisguru-apis-github.com-api.github.com-1.1.4-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { ENDPOINT_TABLE, type OperationId } from "./endpoints";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

function parseEndpointTable(table: string): EndpointSpec[] {
  const specs: EndpointSpec[] = [];
  for (const row of table.split("\n")) {
    const sep = row.indexOf("|");
    if (sep < 0) {
      continue;
    }
    const head = row.slice(0, sep);
    const space = head.indexOf(" ");
    if (space < 0) {
      continue;
    }
    specs.push({
      method: head.slice(0, space),
      path: head.slice(space + 1),
      operationId: row.slice(sep + 1),
    });
  }
  return specs;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = parseEndpointTable(ENDPOINT_TABLE);

const ENDPOINTS_BY_ID: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((spec) => [spec.operationId, spec])
);

/** Names of the `{param}` segments of an OpenAPI path template. */
export function pathParameterNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document (`https://api.github.com`). */
  baseUrl?: string;
  /** Bearer token sent in the `Authorization` header. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Arguments accepted by {@link OrchidClient.call}. */
export interface CallOptions {
  /** Values for the `{param}` segments of the path template. */
  path?: Record<string, string | number>;
  /** Query-string parameters; `undefined`, `null` and `""` are dropped. */
  query?: Record<string, QueryValue>;
  /** JSON request body (ignored for GET/HEAD/DELETE without a body). */
  body?: unknown;
  /** Extra per-call headers. */
  headers?: Record<string, string>;
  /** Caller abort signal. */
  signal?: AbortSignal;
}

/** Per-call options for the typed helpers. */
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

const DEFAULT_BASE_URL = "https://api.github.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const BODYLESS_METHODS = new Set<string>(["GET", "HEAD", "DELETE", "OPTIONS"]);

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
 * Typed client for the GitHub v3 REST API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.GITHUB_TOKEN });
 * const me = await client.call("users/get-authenticated");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly endpoints: readonly EndpointSpec[] = SDK_ENDPOINTS;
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Look up an operation by its OpenAPI `operationId`. */
  endpoint(operationId: OperationId | string): EndpointSpec {
    const spec = ENDPOINTS_BY_ID.get(operationId);
    if (!spec) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return spec;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    template: string,
    pathParams: Record<string, string | number> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base).origin;
    const filled = template.replace(/\{([^}]+)\}/g, (_match, rawName: string) => {
      const value = pathParams[rawName];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${rawName}`);
      }
      return encodeURIComponent(String(value));
    });
    const relative = filled.startsWith("/") ? filled : `/${filled}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Invoke one OpenAPI operation by its `operationId`. */
  async call(operationId: OperationId | string, options: CallOptions = {}): Promise<unknown> {
    const spec = this.endpoint(operationId);
    return this.request(spec.method, spec.path, options);
  }

  /** Invoke a raw method/path pair (the path may contain `{param}` segments). */
  async request(
    method: string,
    template: string,
    options: CallOptions = {}
  ): Promise<unknown> {
    const upper = method.toUpperCase();
    const url = this.buildUrl(template, options.path, options.query);
    const payload =
      options.body === undefined || BODYLESS_METHODS.has(upper)
        ? undefined
        : JSON.stringify(options.body);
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
        if (this.token !== undefined && !headers.has("Authorization")) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.token}`));
        }
        headers.set("Accept", "application/vnd.github+json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method: upper,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${upper} ${template}`, response.status, parsed);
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
    throw new Error(`Request failed: ${upper} ${template}`);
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

export type { OperationId };
