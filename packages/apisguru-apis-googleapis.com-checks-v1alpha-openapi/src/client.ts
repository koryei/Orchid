/**
 * Zero-dependency TypeScript SDK for the Google Checks API (`v1alpha`).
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
  { method: "DELETE", path: "/v1alpha/{name}", operationId: "checks.accounts.apps.operations.delete" },
  { method: "GET", path: "/v1alpha/{name}", operationId: "checks.accounts.apps.reports.get" },
  { method: "GET", path: "/v1alpha/{name}/operations", operationId: "checks.accounts.apps.operations.list" },
  { method: "POST", path: "/v1alpha/{name}:cancel", operationId: "checks.accounts.apps.operations.cancel" },
  { method: "POST", path: "/v1alpha/{name}:wait", operationId: "checks.accounts.apps.operations.wait" },
  { method: "GET", path: "/v1alpha/{parent}/apps", operationId: "checks.accounts.apps.list" },
  { method: "GET", path: "/v1alpha/{parent}/reports", operationId: "checks.accounts.apps.reports.list" },
  { method: "POST", path: "/v1alpha/{parent}/reports:analyzeUpload", operationId: "checks.media.upload" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The eleven query parameters shared by every operation of this API. */
export interface CommonParams {
  /** V1 error format (`1` or `2`). */
  xgafv?: "1" | "2";
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for the response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns the response with indentation and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary string used for quota purposes (max 40 characters). */
  quotaUser?: string;
  /** Upload protocol (`raw` or `multipart`). */
  uploadProtocol?: string;
  /** Legacy upload protocol (`media` or `multipart`). */
  uploadType?: string;
}

/** The request message for `Operations.CancelOperation`. */
export interface CancelOperationRequest {
  readonly [key: string]: never;
}

/** The request message for `Operations.WaitOperation`. */
export interface WaitOperationRequest {
  /** Maximum duration to wait, as a `google-duration` string (e.g. `30s`). */
  readonly timeout?: string;
}

/** The request message for `ReportService.AnalyzeUpload`. */
export interface AnalyzeUploadRequest {
  /** Type of the uploaded app binary. */
  readonly appBinaryFileType?:
    | "APP_BINARY_FILE_TYPE_UNSPECIFIED"
    | "ANDROID_APK"
    | "ANDROID_AAB"
    | "IOS_IPA";
  /** Git commit hash or changelist number associated with the upload. */
  readonly codeReferenceId?: string;
}

/** The `Status` type defines a logical error model for RPC APIs. */
export interface Status {
  readonly code?: number;
  readonly details?: readonly Record<string, unknown>[];
  readonly message?: string;
}

/** This resource represents a long-running operation. */
export interface Operation {
  readonly done?: boolean;
  readonly error?: Status;
  readonly metadata?: Record<string, unknown>;
  readonly name?: string;
  readonly response?: Record<string, unknown>;
}

/** The response message for `Operations.ListOperations`. */
export interface ListOperationsResponse {
  readonly nextPageToken?: string;
  readonly operations?: readonly Operation[];
}

/** A generic empty message. */
export interface Empty {
  readonly [key: string]: never;
}

/** Represents an app in Checks. */
export interface AccountApp {
  readonly name?: string;
  readonly title?: string;
}

/** The response message for `AccountService.ListApps`. */
export interface ListAppsResponse {
  readonly apps?: readonly AccountApp[];
  readonly nextPageToken?: string;
}

/** Privacy report. */
export interface Report {
  readonly appBundle?: Record<string, unknown>;
  readonly checks?: readonly Record<string, unknown>[];
  readonly dataMonitoring?: Record<string, unknown>;
  readonly name?: string;
  readonly resultsUri?: string;
}

/** The response message for `ReportService.ListReports`. */
export interface ListReportsResponse {
  readonly nextPageToken?: string;
  readonly reports?: readonly Report[];
}

/** Parameters accepted by operation `delete`, `get` or `listOperations`. */
export interface OperationPathParams extends CommonParams {
  /** Required. Resource name of the operation, e.g. `accounts/1/apps/2/operations/3`. */
  name: string;
}

/** Parameters accepted by `getReport`. */
export interface GetReportParams extends OperationPathParams {
  /** Optional. An AIP-160 filter for checks within the report, e.g. `state = FAILED`. */
  checksFilter?: string;
}

/** Parameters accepted by `listOperations`. */
export interface ListOperationsParams extends OperationPathParams {
  /** The standard list filter. */
  filter?: string;
  /** The standard list page size. */
  pageSize?: number;
  /** The standard list page token. */
  pageToken?: string;
}

/** Parameters accepted by `listApps`. */
export interface ListAppsParams extends CommonParams {
  /** Required. The parent account, e.g. `accounts/123`. */
  parent: string;
  /** Optional. Maximum number of results to return. */
  pageSize?: number;
  /** Optional. Page token from a previous `ListApps` call. */
  pageToken?: string;
}

/** Parameters accepted by `listReports`. */
export interface ListReportsParams extends ListAppsParams {
  /** Optional. AIP-160 filter for checks within reports. */
  checksFilter?: string;
  /** Optional. AIP-160 filter for reports, e.g. `appBundle.releaseType = PRE_RELEASE`. */
  filter?: string;
}

/** Parameters accepted by `analyzeUpload`. */
export interface AnalyzeUploadParams extends CommonParams {
  /** Required. Resource name of the app, e.g. `accounts/123/apps/456`. */
  parent: string;
  /** The uploaded app binary payload. */
  body: Uint8Array | ArrayBuffer | Blob | string;
  /** Content type of the upload (defaults to `application/octet-stream`). */
  contentType?: string;
}

/** Constructor options for {@link ChecksClient}. */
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

const DEFAULT_BASE_URL = "https://checks.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const COMMON_KEYS = [
  ["$.xgafv", "xgafv"],
  ["access_token", "accessToken"],
  ["alt", "alt"],
  ["callback", "callback"],
  ["fields", "fields"],
  ["key", "key"],
  ["oauth_token", "oauthToken"],
  ["prettyPrint", "prettyPrint"],
  ["quotaUser", "quotaUser"],
  ["upload_protocol", "uploadProtocol"],
  ["uploadType", "uploadType"],
] as const;

function commonQuery(params: CommonParams): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [wire, local] of COMMON_KEYS) {
    out[wire] = params[local];
  }
  return out;
}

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

function encodeResourceName(value: string): string {
  if (value.length === 0) {
    throw new Error("Resource name must not be empty");
  }
  if (value.includes("..")) {
    throw new Error("Path traversal segments are not allowed");
  }
  return value
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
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
 * Typed client for the Google Checks API (`v1alpha`).
 *
 * @example
 * const client = new ChecksClient({ key: "API_KEY" });
 * const apps = await client.listApps({ parent: "accounts/123" });
 */
export class ChecksClient {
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

  /** `DELETE /v1alpha/{name}` — delete a long-running operation. */
  async deleteOperation(params: OperationPathParams, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>("DELETE", `/v1alpha/${encodeResourceName(params.name)}`, commonQuery(params), options);
  }

  /** `GET /v1alpha/{name}` — get a privacy report. */
  async getReport(params: GetReportParams, options: RequestOptions = {}): Promise<Report> {
    return this.request<Report>("GET", `/v1alpha/${encodeResourceName(params.name)}`, {
      ...commonQuery(params),
      checksFilter: params.checksFilter,
    }, options);
  }

  /** `GET /v1alpha/{name}/operations` — list operations matching a filter. */
  async listOperations(
    params: ListOperationsParams,
    options: RequestOptions = {}
  ): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>(
      "GET",
      `/v1alpha/${encodeResourceName(params.name)}/operations`,
      { ...commonQuery(params), filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
      options
    );
  }

  /** `POST /v1alpha/{name}:cancel` — start asynchronous cancellation of an operation. */
  async cancelOperation(
    params: OperationPathParams,
    body: CancelOperationRequest = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>(
      "POST",
      `/v1alpha/${encodeResourceName(params.name)}:cancel`,
      commonQuery(params),
      options,
      body
    );
  }

  /** `POST /v1alpha/{name}:wait` — wait for an operation to finish. */
  async waitOperation(
    params: OperationPathParams,
    body: WaitOperationRequest = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      `/v1alpha/${encodeResourceName(params.name)}:wait`,
      commonQuery(params),
      options,
      body
    );
  }

  /** `GET /v1alpha/{parent}/apps` — list the apps under an account. */
  async listApps(params: ListAppsParams, options: RequestOptions = {}): Promise<ListAppsResponse> {
    return this.request<ListAppsResponse>("GET", `/v1alpha/${encodeResourceName(params.parent)}/apps`, {
      ...commonQuery(params),
      pageSize: params.pageSize,
      pageToken: params.pageToken,
    }, options);
  }

  /** `GET /v1alpha/{parent}/reports` — list reports for an app. */
  async listReports(params: ListReportsParams, options: RequestOptions = {}): Promise<ListReportsResponse> {
    return this.request<ListReportsResponse>("GET", `/v1alpha/${encodeResourceName(params.parent)}/reports`, {
      ...commonQuery(params),
      checksFilter: params.checksFilter,
      filter: params.filter,
      pageSize: params.pageSize,
      pageToken: params.pageToken,
    }, options);
  }

  /** `POST /v1alpha/{parent}/reports:analyzeUpload` — analyze an uploaded app bundle. */
  async analyzeUpload(params: AnalyzeUploadParams, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      `/v1alpha/${encodeResourceName(params.parent)}/reports:analyzeUpload`,
      commonQuery(params),
      options,
      params.body,
      params.contentType ?? "application/octet-stream"
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown,
    contentType?: string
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
        let payload: BodyInit | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", contentType ?? "application/json");
          payload =
            typeof body === "string" || body instanceof Uint8Array || body instanceof ArrayBuffer || body instanceof Blob
              ? (body as BodyInit)
              : JSON.stringify(body);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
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

/** Convenience factory mirroring `new ChecksClient(options)`. */
export function createClient(options: ClientOptions = {}): ChecksClient {
  return new ChecksClient(options);
}
