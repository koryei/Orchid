/**
 * Zero-dependency TypeScript SDK for the JSON storage API
 * (`apisguru-apis-extendsclass.com-json-storage-0.1-openapi`).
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
  { method: "POST", path: "/bin", operationId: "createBin" },
  { method: "GET", path: "/bin/{id}", operationId: "getBin" },
  { method: "PUT", path: "/bin/{id}", operationId: "updateBin" },
  { method: "PATCH", path: "/bin/{id}", operationId: "patchBin" },
  { method: "DELETE", path: "/bin/{id}", operationId: "deleteBin" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A JSON object as stored in a bin. */
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

/** Any JSON value accepted by the storage API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | JsonObject;

/** Response of `POST /bin` (id and URL of the created bin). */
export interface CreateStatus {
  readonly id?: string;
  readonly status?: number;
  readonly uri?: string;
}

/** Response of `PUT /bin/{id}` and `PATCH /bin/{id}`. */
export interface UpdateStatus {
  readonly data?: JsonObject;
  readonly status?: number;
}

/** Response of `DELETE /bin/{id}`. */
export interface DeleteStatus {
  readonly status?: number;
}

/** Error envelope returned by the API for failed operations. */
export interface ApiErrorBody {
  readonly message?: string;
  readonly status?: number;
}

/** Parameters accepted by every bin operation. */
export interface BinKeyParams {
  /** Security key protecting a private bin. */
  key?: string;
}

/** Input of `POST /bin`. */
export interface CreateBinInput extends BinKeyParams {
  /** JSON document to store. */
  data: JsonValue;
}

/** Input of `PUT /bin/{id}` and `PATCH /bin/{id}`. */
export interface BinWriteInput extends BinKeyParams {
  /** JSON document (or JSON merge patch) applied to the bin. */
  data: JsonValue;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

const DEFAULT_BASE_URL = "https://extendsclass.com/api/json-storage";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const BIN_ID_PATTERN = /^[A-Za-z0-9._~-]+$/;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function assertBinId(id: string): string {
  if (!BIN_ID_PATTERN.test(id) || id === "." || id === "..") {
    throw new Error(`Invalid bin id: ${JSON.stringify(id)}`);
  }
  return id;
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
 * Typed client for the JSON storage API.
 *
 * @example
 * const client = new OrchidClient();
 * const created = await client.createBin({ data: { hello: "world" } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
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

  /** `POST /bin` - create a JSON bin, optionally protected by a security key. */
  async createBin(input: CreateBinInput, options: RequestOptions = {}): Promise<CreateStatus> {
    return this.request<CreateStatus>("POST", "/bin", { key: input.key }, input.data, options);
  }

  /** `GET /bin/{id}` - read the JSON document stored in a bin. */
  async getBin(id: string, params: BinKeyParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", this.binPath(id), { key: params.key }, undefined, options);
  }

  /** `PUT /bin/{id}` - replace the JSON document stored in a bin. */
  async updateBin(id: string, input: BinWriteInput, options: RequestOptions = {}): Promise<UpdateStatus> {
    return this.request<UpdateStatus>("PUT", this.binPath(id), { key: input.key }, input.data, options);
  }

  /** `PATCH /bin/{id}` - partially update a bin using JSON Merge Patch. */
  async patchBin(id: string, input: BinWriteInput, options: RequestOptions = {}): Promise<UpdateStatus> {
    return this.request<UpdateStatus>("PATCH", this.binPath(id), { key: input.key }, input.data, options);
  }

  /** `DELETE /bin/{id}` - delete a bin. */
  async deleteBin(id: string, params: BinKeyParams = {}, options: RequestOptions = {}): Promise<DeleteStatus> {
    return this.request<DeleteStatus>("DELETE", this.binPath(id), { key: params.key }, undefined, options);
  }

  private binPath(id: string): string {
    return `/bin/${encodeURIComponent(assertBinId(id))}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: JsonValue | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        const payload = body === undefined ? undefined : JSON.stringify(body);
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
