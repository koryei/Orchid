/**
 * Zero-dependency TypeScript SDK for the Google Genomics API (v2alpha1)
 * (`apisguru-apis-googleapis.com-genomics-v2alpha1-openapi`).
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
  { method: "POST", path: "/v2alpha1/pipelines:run", operationId: "genomics.pipelines.run" },
  { method: "POST", path: "/v2alpha1/workers/{id}:checkIn", operationId: "genomics.workers.checkIn" },
  { method: "POST", path: "/v2alpha1/{id}:checkIn", operationId: "genomics.projects.workers.checkIn" },
  { method: "GET", path: "/v2alpha1/{name}", operationId: "genomics.projects.operations.list" },
  { method: "POST", path: "/v2alpha1/{name}:cancel", operationId: "genomics.projects.operations.cancel" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON object payloads exchanged with the Genomics API. */
export type JsonObject = Record<string, unknown>;

/** Standard Google API system parameters accepted by every operation. */
export interface GoogleSystemParams {
  /** V1 error format: "1" or "2". */
  xgafv?: "1" | "2";
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary string for quota purposes (max 40 characters). */
  quotaUser?: string;
  /** Upload protocol for media ("raw", "multipart"). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media ("media", "multipart"). */
  uploadType?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions extends GoogleSystemParams {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent in the `Authorization` header. */
  authToken?: string;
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
export interface RequestOptions extends GoogleSystemParams {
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

const DEFAULT_BASE_URL = "https://genomics.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("\\") || /%2e/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  const segments = raw.split("/");
  for (const segment of segments) {
    if (segment === "" || segment === "." || segment === "..") {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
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

function systemQuery(...sources: readonly (GoogleSystemParams | undefined)[]): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  for (const source of sources) {
    if (!source) continue;
    query["$.xgafv"] = source.xgafv ?? query["$.xgafv"];
    query.access_token = source.accessToken ?? query.access_token;
    query.alt = source.alt ?? query.alt;
    query.callback = source.callback ?? query.callback;
    query.fields = source.fields ?? query.fields;
    query.key = source.key ?? query.key;
    query.oauth_token = source.oauthToken ?? query.oauth_token;
    query.prettyPrint = source.prettyPrint ?? query.prettyPrint;
    query.quotaUser = source.quotaUser ?? query.quotaUser;
    query.upload_protocol = source.uploadProtocol ?? query.upload_protocol;
    query.uploadType = source.uploadType ?? query.uploadType;
  }
  return query;
}

/** Request body for `POST /v2alpha1/pipelines:run`. */
export interface RunPipelineRequest {
  /** User-defined labels associated with the returned operation. */
  labels?: Record<string, string>;
  /** Required. The description of the pipeline to run. */
  pipeline?: JsonObject;
  /** Existing Pub/Sub topic notified on operation status changes. */
  pubSubTopic?: string;
}

/** Request body for the worker `checkIn` operations. */
export interface CheckInRequest {
  /** The deadline has expired and the worker needs more time. */
  deadlineExpired?: JsonObject;
  /** A workflow specific event occurred. */
  event?: JsonObject;
  /** A list of timestamped events. */
  events?: JsonObject[];
  /** The operation has finished with the given result. */
  result?: JsonObject;
  /** An SOS report for an unexpected VM failure (base64). */
  sosReport?: string;
  /** Data about the status of the worker VM. */
  workerStatus?: JsonObject;
}

/** Response of the worker `checkIn` operations. */
export interface CheckInResponse {
  deadline?: string;
  features?: JsonObject;
  metadata?: JsonObject;
}

/** A long-running operation returned by the Genomics API. */
export interface Operation {
  done?: boolean;
  error?: JsonObject;
  metadata?: JsonObject;
  name?: string;
  response?: JsonObject;
}

/** Response of `GET /v2alpha1/{name}`. */
export interface ListOperationsResponse {
  nextPageToken?: string;
  operations?: Operation[];
}

/** Query parameters for `GET /v2alpha1/{name}`. */
export interface ListOperationsParams extends RequestOptions {
  /** A string for filtering operations. */
  filter?: string;
  /** The maximum number of results to return (max 256). */
  pageSize?: number;
  /** The standard list page token. */
  pageToken?: string;
}

/** Body for `POST /v2alpha1/{name}:cancel`. */
export interface CancelOperationRequest extends JsonObject {
  /** The request message for Operations.CancelOperation. */
  name?: string;
}

/**
 * Typed client for the Google Genomics API.
 *
 * @example
 * const client = new OrchidClient({ authToken: process.env.GENOMICS_TOKEN });
 * const operations = await client.listOperations("projects/my-project/operations");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly options: ClientOptions;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.options = options;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams?: Record<string, string>,
    query?: Record<string, QueryValue>
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const originUrl = new URL(base);
    if (originUrl.protocol !== "https:" && originUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${originUrl.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${originUrl.origin}${originUrl.pathname.replace(/\/+$/, "")}${relative}`);
    if (url.origin !== originUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /v2alpha1/pipelines:run` — run a pipeline. */
  async runPipeline(
    body: RunPipelineRequest = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v2alpha1/pipelines:run",
      undefined,
      systemQuery(this.options, options),
      body,
      options
    );
  }

  /** `POST /v2alpha1/workers/{id}:checkIn` — worker check-in. */
  async workersCheckIn(
    id: string,
    body: CheckInRequest = {},
    options: RequestOptions = {}
  ): Promise<CheckInResponse> {
    return this.request<CheckInResponse>(
      "POST",
      "/v2alpha1/workers/{id}:checkIn",
      { id },
      systemQuery(this.options, options),
      body,
      options
    );
  }

  /** `POST /v2alpha1/{id}:checkIn` — project worker check-in. */
  async projectsWorkersCheckIn(
    id: string,
    body: CheckInRequest = {},
    options: RequestOptions = {}
  ): Promise<CheckInResponse> {
    return this.request<CheckInResponse>(
      "POST",
      "/v2alpha1/{id}:checkIn",
      { id },
      systemQuery(this.options, options),
      body,
      options
    );
  }

  /** `GET /v2alpha1/{name}` — list operations matching a filter. */
  async listOperations(name: string, params: ListOperationsParams = {}): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>(
      "GET",
      "/v2alpha1/{name}",
      { name },
      {
        ...systemQuery(this.options, params),
        filter: params.filter,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
      undefined,
      params
    );
  }

  /** `POST /v2alpha1/{name}:cancel` — cancel a long-running operation. */
  async cancelOperation(
    name: string,
    body: CancelOperationRequest = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v2alpha1/{name}:cancel",
      { name },
      systemQuery(this.options, options),
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string> | undefined,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, query);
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
        const token = options.accessToken ?? this.options.accessToken;
        if (this.options.authToken) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.options.authToken}`));
        } else if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
