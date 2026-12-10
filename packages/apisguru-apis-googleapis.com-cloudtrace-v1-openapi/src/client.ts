/**
 * Zero-dependency TypeScript SDK for the Google Cloud Trace API v1
 * (`apisguru-apis-googleapis.com-cloudtrace-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Cloud Trace OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/v1/projects/{projectId}/traces",
    operationId: "cloudtrace.projects.traces.list",
  },
  {
    method: "PATCH",
    path: "/v1/projects/{projectId}/traces",
    operationId: "cloudtrace.projects.patchTraces",
  },
  {
    method: "GET",
    path: "/v1/projects/{projectId}/traces/{traceId}",
    operationId: "cloudtrace.projects.traces.get",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameter values keyed by their OpenAPI template name. */
export type PathParams = Readonly<Record<string, string | number>>;

/** View selector accepted by the `traces.list` operation. */
export type TraceView = "VIEW_TYPE_UNSPECIFIED" | "MINIMAL" | "ROOTSPAN" | "COMPLETE";

/** Kind of a span inside a trace. */
export type SpanKind = "SPAN_KIND_UNSPECIFIED" | "RPC_SERVER" | "RPC_CLIENT";

/** A single timed event within a trace. */
export interface TraceSpan {
  readonly name?: string;
  readonly spanId?: string;
  readonly parentSpanId?: string;
  readonly kind?: SpanKind | string;
  readonly startTime?: string;
  readonly endTime?: string;
  readonly labels?: Readonly<Record<string, string>>;
}

/** A trace: a set of spans describing one operation. */
export interface Trace {
  readonly projectId?: string;
  readonly traceId?: string;
  readonly spans?: readonly TraceSpan[];
}

/** Wrapper accepted by `PATCH /v1/projects/{projectId}/traces`. */
export interface Traces {
  readonly traces?: readonly Trace[];
}

/** Response of `GET /v1/projects/{projectId}/traces`. */
export interface ListTracesResponse {
  readonly nextPageToken?: string;
  readonly traces?: readonly Trace[];
}

/** Google's generic empty message. */
export interface Empty {
  readonly [field: string]: unknown;
}

/** Google common query parameters shared by every operation. */
export interface GoogleQueryParams {
  /** V1 error format ("1" or "2"), sent as `$.xgafv`. */
  xgafv?: "1" | "2";
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for the response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns the response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket for the request. */
  quotaUser?: string;
  /** Upload protocol ("raw" or "multipart"). */
  uploadProtocol?: string;
  /** Legacy upload protocol ("media" or "multipart"). */
  uploadType?: string;
}

/** Parameters of {@link CloudTraceClient.listTraces}. */
export interface ListTracesParams extends GoogleQueryParams {
  /** Required. ID of the Cloud project where the trace data is stored. */
  projectId: string;
  /** End of the time interval (inclusive) of collected trace data. */
  endTime?: string;
  /** Filter expression against labels, spans, latency and methods. */
  filter?: string;
  /** Sort field: `trace_id`, `name`, `duration` or `start` (append `desc`). */
  orderBy?: string;
  /** Maximum number of traces to return. */
  pageSize?: number;
  /** Token from a previous `nextPageToken`. */
  pageToken?: string;
  /** Start of the time interval (inclusive) of collected trace data. */
  startTime?: string;
  /** Type of data returned for traces in the list. Defaults to `MINIMAL`. */
  view?: TraceView;
}

/** Parameters of {@link CloudTraceClient.getTrace}. */
export interface GetTraceParams extends GoogleQueryParams {
  /** Required. ID of the Cloud project where the trace data is stored. */
  projectId: string;
  /** Required. ID of the trace to return. */
  traceId: string;
}

/** Parameters of {@link CloudTraceClient.patchTraces}. */
export interface PatchTracesParams extends GoogleQueryParams {
  /** Required. ID of the Cloud project where the trace data is stored. */
  projectId: string;
  /** New or updated traces to send. */
  body: Traces;
}

/** Constructor options for {@link CloudTraceClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional OAuth 2.0 access token sent as a bearer header. */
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
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

function toQuery(params: Record<string, QueryValue>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) {
      out[key] = value;
    }
  }
  return out;
}

/** Map the SDK-level Google query parameter names onto their wire names. */
function commonQuery(params: GoogleQueryParams): Record<string, QueryValue> {
  return {
    "$.xgafv": params.xgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

/**
 * Typed client for the Google Cloud Trace API v1.
 *
 * @example
 * const client = new CloudTraceClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const traces = await client.listTraces({ projectId: "my-project", view: "COMPLETE" });
 */
export class CloudTraceClient {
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

  /** `GET /v1/projects/{projectId}/traces` — list traces matching a filter. */
  async listTraces(params: ListTracesParams, options: RequestOptions = {}): Promise<ListTracesResponse> {
    const path = fillPath("/v1/projects/{projectId}/traces", { projectId: params.projectId });
    const query = toQuery({
      ...commonQuery(params),
      key: params.key ?? this.apiKey,
      endTime: params.endTime,
      filter: params.filter,
      orderBy: params.orderBy,
      pageSize: params.pageSize,
      pageToken: params.pageToken,
      startTime: params.startTime,
      view: params.view,
    });
    return this.request<ListTracesResponse>("GET", path, query, undefined, options);
  }

  /** `GET /v1/projects/{projectId}/traces/{traceId}` — get one trace by ID. */
  async getTrace(params: GetTraceParams, options: RequestOptions = {}): Promise<Trace> {
    const path = fillPath("/v1/projects/{projectId}/traces/{traceId}", {
      projectId: params.projectId,
      traceId: params.traceId,
    });
    const query = toQuery({ ...commonQuery(params), key: params.key ?? this.apiKey });
    return this.request<Trace>("GET", path, query, undefined, options);
  }

  /** `PATCH /v1/projects/{projectId}/traces` — send new or updated traces. */
  async patchTraces(params: PatchTracesParams, options: RequestOptions = {}): Promise<Empty> {
    const path = fillPath("/v1/projects/{projectId}/traces", { projectId: params.projectId });
    const query = toQuery({ ...commonQuery(params), key: params.key ?? this.apiKey });
    return this.request<Empty>("PATCH", path, query, params.body, options);
  }

  private authHeader(): Record<string, string> {
    return this.accessToken ? { Authorization: `Bearer ${this.accessToken}` } : {};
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
        for (const [key, value] of Object.entries({ ...this.headers, ...this.authHeader() })) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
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

/** Convenience factory mirroring `new CloudTraceClient(options)`. */
export function createClient(options: ClientOptions = {}): CloudTraceClient {
  return new CloudTraceClient(options);
}
