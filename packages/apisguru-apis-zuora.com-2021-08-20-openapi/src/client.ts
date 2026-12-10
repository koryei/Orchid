/**
 * Zero-dependency TypeScript SDK for the Zuora Billing REST API
 * (`apisguru-apis-zuora.com-2021-08-20-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { ENDPOINT_ROWS } from "./endpoints";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

function parseRows(rows: readonly string[]): readonly EndpointSpec[] {
  return rows.map((row) => {
    const first = row.indexOf(" ");
    const second = row.indexOf(" ", first + 1);
    return {
      method: row.slice(0, first),
      path: row.slice(first + 1, second),
      operationId: row.slice(second + 1),
    };
  });
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = parseRows(ENDPOINT_ROWS);

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query parameters plus an optional JSON request body. */
export interface CallInput {
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: unknown;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** Legacy API user ID sent as `apiAccessKeyId`. */
  apiAccessKeyId?: string;
  /** Legacy API secret sent as `apiSecretAccessKey`. */
  apiSecretAccessKey?: string;
  /** Zuora minor API version sent as `zuora-version`. */
  zuoraVersion?: string;
  /** Multi-entity ID sent as `Zuora-Entity-Ids`. */
  entityIds?: string;
  /** Tracing identifier sent as `Zuora-Track-Id`. */
  trackId?: string;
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
  readonly signal?: AbortSignal;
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

export const DEFAULT_BASE_URL = "https://rest.zuora.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function encodePathValue(value: string | number): string {
  return encodeURIComponent(String(value));
}

/** Typed client for the Zuora Billing REST API. */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiAccessKeyId: string | undefined;
  private readonly apiSecretAccessKey: string | undefined;
  private readonly zuoraVersion: string | undefined;
  private readonly entityIds: string | undefined;
  private readonly trackId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiAccessKeyId = options.apiAccessKeyId;
    this.apiSecretAccessKey = options.apiSecretAccessKey;
    this.zuoraVersion = options.zuoraVersion;
    this.entityIds = options.entityIds;
    this.trackId = options.trackId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams: Readonly<Record<string, string | number>> = {}, query?: Readonly<Record<string, QueryValue>>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = pathParams[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodePathValue(value);
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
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

  /** Execute any operation of {@link SDK_ENDPOINTS} by its operationId. */
  async call<T = unknown>(
    operationId: string,
    pathParams: Readonly<Record<string, string | number>> = {},
    input: CallInput = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!endpoint) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.request<T>(endpoint.method, endpoint.path, pathParams, input, options);
  }

  /** Execute an arbitrary method/path pair, expanding `{param}` placeholders. */
  async send<T = unknown>(
    method: string,
    path: string,
    pathParams: Readonly<Record<string, string | number>> = {},
    input: CallInput = {},
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(method.toUpperCase(), path, pathParams, input, options);
  }

  /** `POST /oauth/token` — generate an OAuth bearer token. */
  async createToken(input: CallInput = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("createToken", {}, input, options);
  }

  private buildHeaders(hasBody: boolean): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    if (this.accessToken) {
      headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
    }
    if (this.apiAccessKeyId) {
      headers.set("apiAccessKeyId", sanitizeHeaderValue(this.apiAccessKeyId));
    }
    if (this.apiSecretAccessKey) {
      headers.set("apiSecretAccessKey", sanitizeHeaderValue(this.apiSecretAccessKey));
    }
    if (this.entityIds) {
      headers.set("Zuora-Entity-Ids", sanitizeHeaderValue(this.entityIds));
    }
    if (this.trackId) {
      headers.set("Zuora-Track-Id", sanitizeHeaderValue(this.trackId));
    }
    if (this.zuoraVersion) {
      headers.set("zuora-version", sanitizeHeaderValue(this.zuoraVersion));
    }
    headers.set("Accept", "application/json");
    if (hasBody) {
      headers.set("Content-Type", "application/json");
    }
    return headers;
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Readonly<Record<string, string | number>>,
    input: CallInput,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, input.query);
    const hasBody = input.body !== undefined;
    const payload = hasBody ? JSON.stringify(input.body) : undefined;

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await this.fetchFn(url, {
          method,
          headers: this.buildHeaders(hasBody),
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
