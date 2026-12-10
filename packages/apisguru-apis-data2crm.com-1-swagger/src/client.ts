/**
 * Zero-dependency TypeScript SDK for the Data2CRM.API
 * (`apisguru-apis-data2crm.com-1-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { ENDPOINT_ROWS, PATHS, TAGS } from "./endpoints";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_ROWS.map(
  ([method, pathIndex, operationId]) => ({ method, path: PATHS[pathIndex] ?? "", operationId })
);

/** 100% of the resources (OpenAPI tags) defined in the OpenAPI document. */
export const SDK_TAGS: readonly string[] = TAGS;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Parameters accepted by every endpoint method. */
export interface CallParams {
  readonly path?: Readonly<Record<string, string | number>>;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: unknown;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the Data2CRM.API production origin. */
  baseUrl?: string;
  /** Sent as the `X-API2CRM-USER-KEY` header. */
  userKey?: string;
  /** Sent as the `X-API2CRM-APPLICATION-KEY` header. */
  applicationKey?: string;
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

const DEFAULT_BASE_URL = "https://app.api2crm.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([^}]+)\}/g;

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

/** Names of the `{placeholder}` segments of a path template. */
export function pathParamNames(template: string): string[] {
  return [...template.matchAll(PATH_PARAM)]
    .map((match) => match[1] ?? "")
    .filter((name) => name.length > 0);
}

/**
 * Typed client for the Data2CRM.API.
 *
 * @example
 * const client = new OrchidClient({ userKey, applicationKey });
 * const accounts = await client.call("getAccountCollection", { query: { page: 1 } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly userKey: string | undefined;
  private readonly applicationKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.userKey = options.userKey;
    this.applicationKey = options.applicationKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a path template, substituting path parameters. */
  buildUrl(
    template: string,
    pathParams: Readonly<Record<string, string | number>> = {},
    query: Readonly<Record<string, QueryValue>> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const resolved = template.replace(PATH_PARAM, (_match, rawName: string) => {
      const name = rawName;
      const value = pathParams[name];
      if (value === undefined || value === null || String(value).length === 0) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(String(value));
    });
    if (resolved.includes("{") || resolved.includes("}")) {
      throw new Error(`Unresolved path parameter in ${template}`);
    }
    const url = new URL(`${base}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Invoke an operation by its OpenAPI `operationId`. */
  async call<T = unknown>(operationId: string, params: CallParams = {}): Promise<T> {
    const row = ENDPOINT_ROWS.find((entry) => entry[2] === operationId);
    if (!row) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.invoke<T>(row[0], PATHS[row[1]] ?? "", params);
  }

  /** Invoke an operation by HTTP method and path template. */
  async invoke<T = unknown>(method: string, template: string, params: CallParams = {}): Promise<T> {
    const url = this.buildUrl(template, params.path, params.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      params.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(params.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.userKey !== undefined) headers.set("X-API2CRM-USER-KEY", sanitizeHeaderValue(this.userKey));
        if (this.applicationKey !== undefined) {
          headers.set("X-API2CRM-APPLICATION-KEY", sanitizeHeaderValue(this.applicationKey));
        }
        headers.set("Accept", "application/json");

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (params.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = typeof params.body === "string" ? params.body : JSON.stringify(params.body);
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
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
        params.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${template}`);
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
