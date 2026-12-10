/**
 * Zero-dependency TypeScript SDK for the Bare Metal Solution API
 * (`apisguru-apis-googleapis.com-baremetalsolution-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "DELETE", path: "/v1/{name}", operationId: "baremetalsolution.operations.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "baremetalsolution.operations.list" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "baremetalsolution.operations.cancel" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form JSON object used for Google API payloads. */
export type JsonObject = Record<string, unknown>;

/** The generic empty response body used by Google APIs. */
export type Empty = JsonObject;

/** The request message for `Operations.CancelOperation`. */
export type CancelOperationRequest = JsonObject;

/** A logical error model as returned by Google APIs. */
export interface Status {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly JsonObject[];
}

/** A long-running operation returned by the API. */
export interface Operation {
  readonly name?: string;
  readonly done?: boolean;
  readonly error?: Status;
  readonly metadata?: JsonObject;
  readonly response?: JsonObject;
}

/** The response message for `Operations.ListOperations`. */
export interface ListOperationsResponse {
  readonly nextPageToken?: string;
  readonly operations?: readonly Operation[];
}

/** Parameters accepted by {@link OrchidClient.listOperations}. */
export interface ListOperationsParams {
  /** The name of the operation's parent resource, e.g. `operations`. */
  name: string;
  /** The standard list filter. */
  filter?: string;
  /** The standard list page size. */
  pageSize?: number;
  /** The standard list page token. */
  pageToken?: string;
  /** API key sent as the `key` query parameter. */
  key?: string;
}

/** Parameters accepted by {@link OrchidClient.cancelOperation}. */
export interface CancelOperationParams {
  /** The name of the operation resource to be cancelled. */
  name: string;
  /** Optional cancellation payload. */
  body?: CancelOperationRequest;
  /** API key sent as the `key` query parameter. */
  key?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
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

const DEFAULT_BASE_URL = "https://baremetalsolution.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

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
    return ok ? {} : undefined;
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

/** Encode a Google resource name, preserving `/` separators safely. */
function encodeResourceName(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in path parameter");
  }
  return value
    .split("/")
    .map((segment: string): string => {
      if (segment === "." || segment === "..") {
        throw new Error("Path traversal segment rejected");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

/** Substitute `{param}` placeholders of an OpenAPI path template. */
function expandPath(template: string, values: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
    const raw = values[key];
    if (raw === undefined || raw.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeResourceName(raw);
  });
}

/**
 * Typed client for the Bare Metal Solution API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const page = await client.listOperations({ name: "operations" });
 */
export class OrchidClient {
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

  /** Build a same-origin URL for a known endpoint path. */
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
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `DELETE /v1/{name}` — delete a long-running operation. */
  async deleteOperation(
    name: string,
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>(
      "DELETE",
      expandPath("/v1/{name}", { name }),
      { key: this.apiKey },
      undefined,
      options
    );
  }

  /** `GET /v1/{name}` — list operations matching the given filter. */
  async listOperations(
    params: ListOperationsParams,
    options: RequestOptions = {}
  ): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>(
      "GET",
      expandPath("/v1/{name}", { name: params.name }),
      {
        filter: params.filter,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        key: params.key ?? this.apiKey,
      },
      undefined,
      options
    );
  }

  /** `POST /v1/{name}:cancel` — start asynchronous cancellation of an operation. */
  async cancelOperation(
    params: CancelOperationParams,
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>(
      "POST",
      expandPath("/v1/{name}:cancel", { name: params.name }),
      { key: params.key ?? this.apiKey },
      params.body ?? {},
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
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
