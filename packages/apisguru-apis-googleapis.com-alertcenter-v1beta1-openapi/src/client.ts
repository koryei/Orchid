/**
 * Zero-dependency TypeScript SDK for the Google Workspace Alert Center API
 * (`apisguru-apis-googleapis.com-alertcenter-v1beta1-openapi`).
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
  { method: "GET", path: "/v1beta1/alerts", operationId: "alertcenter.alerts.list" },
  { method: "DELETE", path: "/v1beta1/alerts/{alertId}", operationId: "alertcenter.alerts.delete" },
  { method: "GET", path: "/v1beta1/alerts/{alertId}", operationId: "alertcenter.alerts.get" },
  { method: "GET", path: "/v1beta1/alerts/{alertId}/feedback", operationId: "alertcenter.alerts.feedback.list" },
  { method: "POST", path: "/v1beta1/alerts/{alertId}/feedback", operationId: "alertcenter.alerts.feedback.create" },
  { method: "GET", path: "/v1beta1/alerts/{alertId}/metadata", operationId: "alertcenter.alerts.getMetadata" },
  { method: "POST", path: "/v1beta1/alerts/{alertId}:undelete", operationId: "alertcenter.alerts.undelete" },
  { method: "POST", path: "/v1beta1/alerts:batchDelete", operationId: "alertcenter.alerts.batchDelete" },
  { method: "POST", path: "/v1beta1/alerts:batchUndelete", operationId: "alertcenter.alerts.batchUndelete" },
  { method: "GET", path: "/v1beta1/settings", operationId: "alertcenter.getSettings" },
  { method: "PATCH", path: "/v1beta1/settings", operationId: "alertcenter.updateSettings" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameter values keyed by the OpenAPI template name. */
export type PathParams = Readonly<Record<string, string>>;

/** An alert affecting a customer. */
export interface Alert {
  readonly alertId?: string;
  readonly createTime?: string;
  readonly customerId?: string;
  readonly data?: Readonly<Record<string, unknown>>;
  readonly deleted?: boolean;
  readonly endTime?: string;
  readonly etag?: string;
  readonly metadata?: AlertMetadata;
  readonly securityInvestigationToolLink?: string;
  readonly source?: string;
  readonly startTime?: string;
  readonly type?: string;
  readonly updateTime?: string;
}

/** An alert metadata. */
export interface AlertMetadata {
  readonly alertId?: string;
  readonly assignee?: string;
  readonly customerId?: string;
  readonly etag?: string;
  readonly severity?: string;
  readonly status?: string;
  readonly updateTime?: string;
}

/** A customer feedback about an alert. */
export interface AlertFeedback {
  readonly alertId?: string;
  readonly createTime?: string;
  readonly customerId?: string;
  readonly email?: string;
  readonly feedbackId?: string;
  readonly type?: "ALERT_FEEDBACK_TYPE_UNSPECIFIED" | "NOT_USEFUL" | "SOMEWHAT_USEFUL" | "VERY_USEFUL";
}

/** Response message for an alert listing request. */
export interface ListAlertsResponse {
  readonly alerts?: readonly Alert[];
  readonly nextPageToken?: string;
}

/** Response message for an alert feedback listing request. */
export interface ListAlertFeedbackResponse {
  readonly feedback?: readonly AlertFeedback[];
}

/** Settings for callback notifications. */
export interface Notification {
  readonly cloudPubsubTopic?: {
    readonly payloadFormat?: "PAYLOAD_FORMAT_UNSPECIFIED" | "JSON";
    readonly topicName?: string;
  };
}

/** Customer-level settings. */
export interface Settings {
  readonly notifications?: readonly Notification[];
}

/** A request to undelete a specific alert that was marked for deletion. */
export interface UndeleteAlertRequest {
  readonly customerId?: string;
}

/** A request to perform batch delete on alerts. */
export interface BatchDeleteAlertsRequest {
  readonly alertId?: readonly string[];
  readonly customerId?: string;
}

/** Response to batch delete operation on alerts. */
export interface BatchDeleteAlertsResponse {
  readonly failedAlertStatus?: Readonly<Record<string, Status>>;
  readonly successAlertIds?: readonly string[];
}

/** A request to perform batch undelete on alerts. */
export interface BatchUndeleteAlertsRequest {
  readonly alertId?: readonly string[];
  readonly customerId?: string;
}

/** Response to batch undelete operation on alerts. */
export interface BatchUndeleteAlertsResponse {
  readonly failedAlertStatus?: Readonly<Record<string, Status>>;
  readonly successAlertIds?: readonly string[];
}

/** The `Status` type defines a logical error model. */
export interface Status {
  readonly code?: number;
  readonly details?: readonly Readonly<Record<string, unknown>>[];
  readonly message?: string;
}

/** A generic empty message. */
export interface Empty {
  readonly [key: string]: never;
}

/** Common query parameters accepted by every operation. */
export interface CommonParams {
  readonly customerId?: string;
  readonly fields?: string;
  readonly key?: string;
  readonly prettyPrint?: boolean;
  readonly quotaUser?: string;
  readonly alt?: "json" | "media" | "proto";
  readonly callback?: string;
  readonly xgafv?: "1" | "2";
  readonly uploadType?: string;
  readonly uploadProtocol?: string;
}

/** Parameters accepted by {@link OrchidClient.alertsList}. */
export interface AlertsListParams extends CommonParams {
  readonly filter?: string;
  readonly orderBy?: string;
  readonly pageSize?: number;
  readonly pageToken?: string;
}

/** Constructor options for {@link OrchidClient}. */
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

const DEFAULT_BASE_URL = "https://alertcenter.googleapis.com";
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

/**
 * Typed client for the Google Workspace Alert Center API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.ACCESS_TOKEN });
 * const page = await client.alertsList({ pageSize: 10 });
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

  /** `GET /v1beta1/alerts` — lists the alerts. */
  async alertsList(params: AlertsListParams = {}, options: RequestOptions = {}): Promise<ListAlertsResponse> {
    return this.request<ListAlertsResponse>("GET", "/v1beta1/alerts", { ...this.commonQuery(params), ...params }, options);
  }

  /** `DELETE /v1beta1/alerts/{alertId}` — marks the specified alert for deletion. */
  async alertsDelete(
    alertId: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>(
      "DELETE",
      "/v1beta1/alerts/{alertId}",
      this.commonQuery(params),
      options,
      { alertId }
    );
  }

  /** `GET /v1beta1/alerts/{alertId}` — gets the specified alert. */
  async alertsGet(alertId: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<Alert> {
    return this.request<Alert>("GET", "/v1beta1/alerts/{alertId}", this.commonQuery(params), options, {
      alertId,
    });
  }

  /** `GET /v1beta1/alerts/{alertId}/feedback` — lists all the feedback for an alert. */
  async feedbackList(
    alertId: string,
    params: CommonParams & { readonly filter?: string } = {},
    options: RequestOptions = {}
  ): Promise<ListAlertFeedbackResponse> {
    return this.request<ListAlertFeedbackResponse>(
      "GET",
      "/v1beta1/alerts/{alertId}/feedback",
      { ...this.commonQuery(params), filter: params.filter },
      options,
      { alertId }
    );
  }

  /** `POST /v1beta1/alerts/{alertId}/feedback` — creates new feedback for an alert. */
  async feedbackCreate(
    alertId: string,
    body: AlertFeedback,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<AlertFeedback> {
    return this.request<AlertFeedback>(
      "POST",
      "/v1beta1/alerts/{alertId}/feedback",
      this.commonQuery(params),
      options,
      { alertId },
      body
    );
  }

  /** `GET /v1beta1/alerts/{alertId}/metadata` — returns the metadata of an alert. */
  async getMetadata(
    alertId: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<AlertMetadata> {
    return this.request<AlertMetadata>(
      "GET",
      "/v1beta1/alerts/{alertId}/metadata",
      this.commonQuery(params),
      options,
      { alertId }
    );
  }

  /** `POST /v1beta1/alerts/{alertId}:undelete` — restores an alert marked for deletion. */
  async undelete(
    alertId: string,
    body: UndeleteAlertRequest = {},
    options: RequestOptions = {}
  ): Promise<Alert> {
    return this.request<Alert>(
      "POST",
      "/v1beta1/alerts/{alertId}:undelete",
      {},
      options,
      { alertId },
      body
    );
  }

  /** `POST /v1beta1/alerts:batchDelete` — performs batch delete operation on alerts. */
  async batchDelete(
    body: BatchDeleteAlertsRequest,
    options: RequestOptions = {}
  ): Promise<BatchDeleteAlertsResponse> {
    return this.request<BatchDeleteAlertsResponse>(
      "POST",
      "/v1beta1/alerts:batchDelete",
      {},
      options,
      {},
      body
    );
  }

  /** `POST /v1beta1/alerts:batchUndelete` — performs batch undelete operation on alerts. */
  async batchUndelete(
    body: BatchUndeleteAlertsRequest,
    options: RequestOptions = {}
  ): Promise<BatchUndeleteAlertsResponse> {
    return this.request<BatchUndeleteAlertsResponse>(
      "POST",
      "/v1beta1/alerts:batchUndelete",
      {},
      options,
      {},
      body
    );
  }

  /** `GET /v1beta1/settings` — returns customer-level settings. */
  async getSettings(params: CommonParams = {}, options: RequestOptions = {}): Promise<Settings> {
    return this.request<Settings>("GET", "/v1beta1/settings", this.commonQuery(params), options);
  }

  /** `PATCH /v1beta1/settings` — updates the customer-level settings. */
  async updateSettings(
    body: Settings,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Settings> {
    return this.request<Settings>("PATCH", "/v1beta1/settings", this.commonQuery(params), options, {}, body);
  }

  private commonQuery(params: CommonParams): Record<string, QueryValue> {
    return {
      "customerId": params.customerId,
      "fields": params.fields,
      "key": params.key ?? this.apiKey,
      "prettyPrint": params.prettyPrint,
      "quotaUser": params.quotaUser,
      "alt": params.alt,
      "callback": params.callback,
      "$.xgafv": params.xgafv,
      "uploadType": params.uploadType,
      "upload_protocol": params.uploadProtocol,
    };
  }

  private expandPath(path: string, pathParams: PathParams): string {
    return path.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = pathParams[name];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(value);
    });
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    pathParams: PathParams = {},
    body?: unknown
  ): Promise<T> {
    const path = this.expandPath(pathTemplate, pathParams);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          ...(payload === undefined ? {} : { body: payload }),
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
