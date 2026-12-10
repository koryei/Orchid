/**
 * Zero-dependency TypeScript SDK for the Cloud Trace API v2beta1
 * (`apisguru-apis-googleapis.com-cloudtrace-v2beta1-openapi`).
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
  { method: "DELETE", path: "/v2beta1/{name}", operationId: "cloudtrace.projects.traceSinks.delete" },
  { method: "GET", path: "/v2beta1/{name}", operationId: "cloudtrace.projects.traceSinks.get" },
  { method: "PATCH", path: "/v2beta1/{name}", operationId: "cloudtrace.projects.traceSinks.patch" },
  { method: "GET", path: "/v2beta1/{parent}/traceSinks", operationId: "cloudtrace.projects.traceSinks.list" },
  { method: "POST", path: "/v2beta1/{parent}/traceSinks", operationId: "cloudtrace.projects.traceSinks.create" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The destination a trace sink writes to. */
export interface OutputConfig {
  /**
   * The destination for writing trace data. Supported formats include:
   * `bigquery.googleapis.com/projects/[PROJECT_ID]/datasets/[DATASET]`.
   */
  destination?: string;
}

/** A sink used to export traces to a BigQuery dataset. */
export interface TraceSink {
  /** Canonical resource name: `projects/[PROJECT_NUMBER]/traceSinks/[SINK_ID]`. */
  name?: string;
  /** Required. The export destination. */
  outputConfig?: OutputConfig;
  /** Output only. Service account used to export the data. */
  writerIdentity?: string;
}

/** Result returned from `ListTraceSinks`. */
export interface ListTraceSinksResponse {
  /** Token for the next page of results, when more pages exist. */
  nextPageToken?: string;
  /** The listed sinks. */
  sinks?: TraceSink[];
}

/** Generic empty response body. */
export type Empty = Record<string, never>;

/** Google common query parameters accepted by every operation. */
export interface CommonParams {
  /** V1 error format (`1` or `2`). */
  dollarXgafv?: "1" | "2";
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response (`json`, `media` or `proto`). */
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
  /** Arbitrary string used for quota purposes. */
  quotaUser?: string;
  /** Upload protocol (`raw` or `multipart`). */
  uploadProtocol?: string;
  /** Legacy upload protocol (`media` or `multipart`). */
  uploadType?: string;
}

/** Parameters for `GET /v2beta1/{parent}/traceSinks`. */
export interface ListTraceSinksParams extends CommonParams {
  /** Maximum number of results to return. */
  pageSize?: number;
  /** Token from a previous `ListTraceSinks` response. */
  pageToken?: string;
}

/** Parameters for `PATCH /v2beta1/{name}`. */
export interface PatchTraceSinkParams extends CommonParams {
  /** Required. Field mask selecting the fields of the sink to update. */
  updateMask?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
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

const DEFAULT_BASE_URL = "https://cloudtrace.googleapis.com";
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

/** Encode each segment of a Google resource path while keeping `/` separators. */
function encodeResourcePath(value: string): string {
  return value
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function commonQuery(common: CommonParams): Record<string, QueryValue> {
  return {
    "$.xgafv": common.dollarXgafv,
    access_token: common.accessToken,
    alt: common.alt,
    callback: common.callback,
    fields: common.fields,
    key: common.key,
    oauth_token: common.oauthToken,
    prettyPrint: common.prettyPrint,
    quotaUser: common.quotaUser,
    upload_protocol: common.uploadProtocol,
    uploadType: common.uploadType,
  };
}

/**
 * Typed client for the Cloud Trace API v2beta1.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.TOKEN });
 * const sinks = await client.listTraceSinks("projects/my-project");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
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

  /** `DELETE /v2beta1/{name}` — deletes a trace sink. */
  async deleteTraceSink(
    name: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>(
      "DELETE",
      `/v2beta1/${encodeResourcePath(name)}`,
      this.mergeCommon(params),
      undefined,
      options
    );
  }

  /** `GET /v2beta1/{name}` — gets a trace sink by resource name. */
  async getTraceSink(
    name: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<TraceSink> {
    return this.request<TraceSink>(
      "GET",
      `/v2beta1/${encodeResourcePath(name)}`,
      this.mergeCommon(params),
      undefined,
      options
    );
  }

  /** `PATCH /v2beta1/{name}` — updates the fields selected by the update mask. */
  async patchTraceSink(
    name: string,
    body: TraceSink,
    params: PatchTraceSinkParams = {},
    options: RequestOptions = {}
  ): Promise<TraceSink> {
    return this.request<TraceSink>(
      "PATCH",
      `/v2beta1/${encodeResourcePath(name)}`,
      { ...this.mergeCommon(params), updateMask: params.updateMask },
      body,
      options
    );
  }

  /** `GET /v2beta1/{parent}/traceSinks` — lists every sink of a parent resource. */
  async listTraceSinks(
    parent: string,
    params: ListTraceSinksParams = {},
    options: RequestOptions = {}
  ): Promise<ListTraceSinksResponse> {
    return this.request<ListTraceSinksResponse>(
      "GET",
      `/v2beta1/${encodeResourcePath(parent)}/traceSinks`,
      { ...this.mergeCommon(params), pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `POST /v2beta1/{parent}/traceSinks` — creates a sink exporting spans to a destination. */
  async createTraceSink(
    parent: string,
    body: TraceSink,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<TraceSink> {
    return this.request<TraceSink>(
      "POST",
      `/v2beta1/${encodeResourcePath(parent)}/traceSinks`,
      this.mergeCommon(params),
      body,
      options
    );
  }

  private mergeCommon(params: CommonParams): Record<string, QueryValue> {
    return commonQuery({
      ...params,
      accessToken: params.accessToken ?? this.accessToken,
      key: params.key ?? this.apiKey,
    });
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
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
        if (this.accessToken !== undefined && !headers.has("Authorization")) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: body === undefined ? undefined : JSON.stringify(body),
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
