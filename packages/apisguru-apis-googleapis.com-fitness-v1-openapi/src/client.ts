/**
 * Zero-dependency TypeScript SDK for the Fitness API
 * (`apisguru-apis-googleapis.com-fitness-v1-openapi`).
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
  { method: "GET", path: "/{userId}/dataSources", operationId: "fitness.users.dataSources.list" },
  { method: "POST", path: "/{userId}/dataSources", operationId: "fitness.users.dataSources.create" },
  { method: "DELETE", path: "/{userId}/dataSources/{dataSourceId}", operationId: "fitness.users.dataSources.delete" },
  { method: "GET", path: "/{userId}/dataSources/{dataSourceId}", operationId: "fitness.users.dataSources.get" },
  { method: "PUT", path: "/{userId}/dataSources/{dataSourceId}", operationId: "fitness.users.dataSources.update" },
  {
    method: "GET",
    path: "/{userId}/dataSources/{dataSourceId}/dataPointChanges",
    operationId: "fitness.users.dataSources.dataPointChanges.list",
  },
  {
    method: "DELETE",
    path: "/{userId}/dataSources/{dataSourceId}/datasets/{datasetId}",
    operationId: "fitness.users.dataSources.datasets.delete",
  },
  {
    method: "GET",
    path: "/{userId}/dataSources/{dataSourceId}/datasets/{datasetId}",
    operationId: "fitness.users.dataSources.datasets.get",
  },
  {
    method: "PATCH",
    path: "/{userId}/dataSources/{dataSourceId}/datasets/{datasetId}",
    operationId: "fitness.users.dataSources.datasets.patch",
  },
  { method: "POST", path: "/{userId}/dataset:aggregate", operationId: "fitness.users.dataset.aggregate" },
  { method: "GET", path: "/{userId}/sessions", operationId: "fitness.users.sessions.list" },
  { method: "DELETE", path: "/{userId}/sessions/{sessionId}", operationId: "fitness.users.sessions.delete" },
  { method: "PUT", path: "/{userId}/sessions/{sessionId}", operationId: "fitness.users.sessions.update" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Scalar accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query parameter that may repeat (OpenAPI `explode: true`). */
export type QueryParam = QueryValue | readonly (string | number)[];

/** Parameters shared by every Google-style operation. */
export interface CommonParams {
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key identifying the calling project. */
  key?: string;
  /** Return the response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary quota-tracking identity, at most 40 characters. */
  quotaUser?: string;
  /** Response data format. */
  alt?: "json" | "media" | "proto";
  /** OAuth access token. */
  accessToken?: string;
  /** JSONP callback name. */
  callback?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Legacy upload protocol (`media`, `multipart`). */
  uploadType?: string;
  /** Upload protocol (`raw`, `multipart`). */
  uploadProtocol?: string;
  /** V1 error format. */
  xgafv?: "1" | "2";
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link FitnessClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional bearer token sent as the `Authorization` header. */
  accessToken?: string;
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

/** Application that feeds data into the platform. */
export interface Application {
  detailsUrl?: string;
  name?: string;
  packageName?: string;
  version?: string;
}

/** One dimension of a data type. */
export interface DataTypeField {
  format?: "integer" | "floatPoint" | "string" | "map" | "integerList" | "floatList" | "blob";
  name?: string;
  optional?: boolean;
}

/** Schema of a stream of data. */
export interface DataType {
  field?: DataTypeField[];
  name?: string;
}

/** Hardware that produced a data source. */
export interface Device {
  manufacturer?: string;
  model?: string;
  type?: "unknown" | "phone" | "tablet" | "watch" | "chestStrap" | "scale" | "headMounted" | "smartDisplay";
  uid?: string;
  version?: string;
}

/** Definition of a unique source of sensor data. */
export interface DataSource {
  application?: Application;
  dataQualityStandard?: string[];
  dataStreamId?: string;
  dataStreamName?: string;
  dataType?: DataType;
  device?: Device;
  name?: string;
  type?: "raw" | "derived";
}

/** One field value of a data point. */
export interface Value {
  fpVal?: number;
  intVal?: number;
  mapVal?: { key?: string; value?: { fpVal?: number } }[];
  stringVal?: string;
}

/** A single measurement of a data source. */
export interface DataPoint {
  computationTimeMillis?: string;
  dataTypeName?: string;
  endTimeNanos?: string;
  modifiedTimeMillis?: string;
  originDataSourceId?: string;
  rawTimestampNanos?: string;
  startTimeNanos?: string;
  value?: Value[];
}

/** Projection container for data points of one data source. */
export interface Dataset {
  dataSourceId?: string;
  maxEndTimeNs?: string;
  minStartTimeNs?: string;
  nextPageToken?: string;
  point?: DataPoint[];
}

/** Session metadata with a time interval. */
export interface Session {
  activeTimeMillis?: string;
  activityType?: number;
  application?: Application;
  description?: string;
  endTimeMillis?: string;
  id?: string;
  modifiedTimeMillis?: string;
  name?: string;
  startTimeMillis?: string;
}

/** Specification of which data to aggregate. */
export interface AggregateBy {
  dataSourceId?: string;
  dataTypeName?: string;
}

/** Bucketing criteria for one aggregation bucket family. */
export interface AggregateBucket {
  activity?: number;
  dataset?: Dataset[];
  endTimeMillis?: string;
  session?: Session;
  startTimeMillis?: string;
  type?: "unknown" | "time" | "session" | "activityType" | "activitySegment";
}

/** Aggregation request body. */
export interface AggregateRequest {
  aggregateBy?: AggregateBy[];
  bucketByActivitySegment?: { activityDataSourceId?: string; minDurationMillis?: string };
  bucketByActivityType?: { activityDataSourceId?: string; minDurationMillis?: string };
  bucketBySession?: { minDurationMillis?: string };
  bucketByTime?: {
    durationMillis?: string;
    period?: { timeZoneId?: string; type?: "day" | "week" | "month"; value?: number };
  };
  endTimeMillis?: string;
  filteredDataQualityStandard?: string[];
  startTimeMillis?: string;
}

/** Aggregation response body. */
export interface AggregateResponse {
  bucket?: AggregateBucket[];
}

/** Response of `GET /{userId}/dataSources`. */
export interface ListDataSourcesResponse {
  dataSource?: DataSource[];
}

/** Response of `GET /{userId}/dataSources/{dataSourceId}/dataPointChanges`. */
export interface ListDataPointChangesResponse {
  dataSourceId?: string;
  deletedDataPoint?: DataPoint[];
  insertedDataPoint?: DataPoint[];
  nextPageToken?: string;
}

/** Response of `GET /{userId}/sessions`. */
export interface ListSessionsResponse {
  deletedSession?: Session[];
  hasMoreData?: boolean;
  nextPageToken?: string;
  session?: Session[];
}

const DEFAULT_BASE_URL = "https://fitness.googleapis.com/fitness/v1/users";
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

function commonQuery(params: CommonParams): Record<string, QueryParam> {
  return {
    "fields": params.fields,
    "key": params.key,
    "prettyPrint": params.prettyPrint,
    "quotaUser": params.quotaUser,
    "alt": params.alt,
    "access_token": params.accessToken,
    "callback": params.callback,
    "oauth_token": params.oauthToken,
    "uploadType": params.uploadType,
    "upload_protocol": params.uploadProtocol,
    "$.xgafv": params.xgafv,
  };
}

/**
 * Percent-encode a single path segment. The colon is preserved because Google
 * data stream and dataset identifiers embed it (`raw:com.google.step_count`,
 * `dataset:aggregate`); slashes and other separators stay encoded.
 */
function encodeSegment(value: string): string {
  return encodeURIComponent(value).replace(/%3A/gi, ":");
}

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = values[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeSegment(value);
  });
}

function applyQuery(url: URL, query: Record<string, QueryParam>): void {
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      const items: readonly (string | number)[] = value;
      for (const item of items) {
        url.searchParams.append(key, String(item));
      }
    } else {
      url.searchParams.set(key, String(value));
    }
  }
}

/** Typed client for the Fitness API. */
export class FitnessClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryParam> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const anchor = new URL(base);
    if (anchor.protocol !== "https:" && anchor.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${anchor.protocol}`);
    }
    const prefix = anchor.pathname.replace(/\/$/, "");
    const url = new URL(`${anchor.origin}${prefix}${relative}`);
    if (url.origin !== anchor.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (!url.pathname.startsWith(prefix)) {
      throw new Error("URL path escapes the API root (path traversal blocked)");
    }
    applyQuery(url, query);
    return url;
  }

  /** `GET /{userId}/dataSources` */
  async listDataSources(
    userId: string,
    params: CommonParams & { dataTypeName?: readonly string[] } = {},
    options: RequestOptions = {}
  ): Promise<ListDataSourcesResponse> {
    return this.request<ListDataSourcesResponse>(
      "GET",
      "/{userId}/dataSources",
      { userId },
      { ...commonQuery(params), dataTypeName: params.dataTypeName },
      undefined,
      options
    );
  }

  /** `POST /{userId}/dataSources` */
  async createDataSource(
    userId: string,
    dataSource: DataSource,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<DataSource> {
    return this.request<DataSource>(
      "POST",
      "/{userId}/dataSources",
      { userId },
      commonQuery(params),
      dataSource,
      options
    );
  }

  /** `DELETE /{userId}/dataSources/{dataSourceId}` */
  async deleteDataSource(
    userId: string,
    dataSourceId: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<DataSource> {
    return this.request<DataSource>(
      "DELETE",
      "/{userId}/dataSources/{dataSourceId}",
      { userId, dataSourceId },
      commonQuery(params),
      undefined,
      options
    );
  }

  /** `GET /{userId}/dataSources/{dataSourceId}` */
  async getDataSource(
    userId: string,
    dataSourceId: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<DataSource> {
    return this.request<DataSource>(
      "GET",
      "/{userId}/dataSources/{dataSourceId}",
      { userId, dataSourceId },
      commonQuery(params),
      undefined,
      options
    );
  }

  /** `PUT /{userId}/dataSources/{dataSourceId}` */
  async updateDataSource(
    userId: string,
    dataSourceId: string,
    dataSource: DataSource,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<DataSource> {
    return this.request<DataSource>(
      "PUT",
      "/{userId}/dataSources/{dataSourceId}",
      { userId, dataSourceId },
      commonQuery(params),
      dataSource,
      options
    );
  }

  /** `GET /{userId}/dataSources/{dataSourceId}/dataPointChanges` */
  async listDataPointChanges(
    userId: string,
    dataSourceId: string,
    params: CommonParams & { limit?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<ListDataPointChangesResponse> {
    return this.request<ListDataPointChangesResponse>(
      "GET",
      "/{userId}/dataSources/{dataSourceId}/dataPointChanges",
      { userId, dataSourceId },
      { ...commonQuery(params), limit: params.limit, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `DELETE /{userId}/dataSources/{dataSourceId}/datasets/{datasetId}` */
  async deleteDataset(
    userId: string,
    dataSourceId: string,
    datasetId: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/{userId}/dataSources/{dataSourceId}/datasets/{datasetId}",
      { userId, dataSourceId, datasetId },
      commonQuery(params),
      undefined,
      options
    );
  }

  /** `GET /{userId}/dataSources/{dataSourceId}/datasets/{datasetId}` */
  async getDataset(
    userId: string,
    dataSourceId: string,
    datasetId: string,
    params: CommonParams & { limit?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<Dataset> {
    return this.request<Dataset>(
      "GET",
      "/{userId}/dataSources/{dataSourceId}/datasets/{datasetId}",
      { userId, dataSourceId, datasetId },
      { ...commonQuery(params), limit: params.limit, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `PATCH /{userId}/dataSources/{dataSourceId}/datasets/{datasetId}` */
  async patchDataset(
    userId: string,
    dataSourceId: string,
    datasetId: string,
    dataset: Dataset,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Dataset> {
    return this.request<Dataset>(
      "PATCH",
      "/{userId}/dataSources/{dataSourceId}/datasets/{datasetId}",
      { userId, dataSourceId, datasetId },
      commonQuery(params),
      dataset,
      options
    );
  }

  /** `POST /{userId}/dataset:aggregate` */
  async aggregateDataset(
    userId: string,
    request: AggregateRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<AggregateResponse> {
    return this.request<AggregateResponse>(
      "POST",
      "/{userId}/dataset:aggregate",
      { userId },
      commonQuery(params),
      request,
      options
    );
  }

  /** `GET /{userId}/sessions` */
  async listSessions(
    userId: string,
    params: CommonParams & {
      activityType?: readonly number[];
      endTime?: string;
      includeDeleted?: boolean;
      pageToken?: string;
      startTime?: string;
    } = {},
    options: RequestOptions = {}
  ): Promise<ListSessionsResponse> {
    return this.request<ListSessionsResponse>(
      "GET",
      "/{userId}/sessions",
      { userId },
      {
        ...commonQuery(params),
        activityType: params.activityType,
        endTime: params.endTime,
        includeDeleted: params.includeDeleted,
        pageToken: params.pageToken,
        startTime: params.startTime,
      },
      undefined,
      options
    );
  }

  /** `DELETE /{userId}/sessions/{sessionId}` */
  async deleteSession(
    userId: string,
    sessionId: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/{userId}/sessions/{sessionId}",
      { userId, sessionId },
      commonQuery(params),
      undefined,
      options
    );
  }

  /** `PUT /{userId}/sessions/{sessionId}` */
  async updateSession(
    userId: string,
    sessionId: string,
    session: Session,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Session> {
    return this.request<Session>(
      "PUT",
      "/{userId}/sessions/{sessionId}",
      { userId, sessionId },
      commonQuery(params),
      session,
      options
    );
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryParam>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(fillPath(pathTemplate, pathParams), {
      ...query,
      key: query.key ?? this.apiKey,
    });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [name, value] of Object.entries(this.headers)) {
          headers.set(name, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const token = this.accessToken;
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url.toString(), {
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

/** Convenience factory mirroring `new FitnessClient(options)`. */
export function createClient(options: ClientOptions = {}): FitnessClient {
  return new FitnessClient(options);
}
