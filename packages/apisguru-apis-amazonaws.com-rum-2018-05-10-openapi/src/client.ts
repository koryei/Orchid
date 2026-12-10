/**
 * Zero-dependency TypeScript SDK for the Amazon CloudWatch RUM API
 * (2018-05-10).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a thin typed wrapper over one shared
 * transport that resolves the OpenAPI path template, query parameters and
 * optional JSON body described by
 * `specs/valid/apisguru-apis-amazonaws.com-rum-2018-05-10-openapi.json`.
 */
import { appendQuery, fillPath, resolveSameOrigin, splitTemplate, type QueryParams } from "./url";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link RumClient}. */
export interface RumClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class RumApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "RumApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://rum.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** App monitor name, matching `^(?!\.)[\.\-_#A-Za-z0-9]+$`. */
export type AppMonitorName = string;
/** App monitor ID (UUID form). */
export type AppMonitorId = string;
/** Amazon resource name of a RUM resource. */
export type ResourceArn = string;
/** Opaque pagination token. */
export type Token = string;
/** ISO-8601 timestamp. */
export type Timestamp = string;

/** Metric destination: CloudWatch or an Evidently experiment. */
export type MetricDestination = "CloudWatch" | "Evidently";
/** Telemetry kinds an app monitor can collect. */
export type Telemetry = "errors" | "performance" | "http";
/** Custom events toggle. */
export type CustomEventsStatus = "ENABLED" | "DISABLED";
/** Lifecycle state of an app monitor. */
export type StateEnum = "CREATED" | "DELETING" | "ACTIVE";

/** Map of tag key to tag value. */
export type TagMap = Record<string, string>;

/** CloudWatch RUM app monitor configuration. */
export interface AppMonitorConfiguration {
  AllowCookies?: boolean;
  EnableXRay?: boolean;
  ExcludedPages?: string[];
  FavoritePages?: string[];
  GuestRoleArn?: string;
  IdentityPoolId?: string;
  IncludedPages?: string[];
  SessionSampleRate?: number;
  Telemetries?: Telemetry[];
}

/** Custom events configuration. */
export interface CustomEvents {
  Status?: CustomEventsStatus;
}

/** CloudWatch Logs copy configuration. */
export interface DataStorage {
  CwLog?: { CwLogEnabled?: boolean; CwLogGroup?: string };
}

/** Full app monitor record. */
export interface AppMonitor {
  AppMonitorConfiguration?: AppMonitorConfiguration;
  Created?: Timestamp;
  CustomEvents?: CustomEvents;
  DataStorage?: DataStorage;
  Domain?: string;
  Id?: AppMonitorId;
  LastModified?: Timestamp;
  Name?: AppMonitorName;
  State?: StateEnum;
  Tags?: TagMap;
}

/** Short description of one app monitor. */
export interface AppMonitorSummary {
  Created?: Timestamp;
  Id?: AppMonitorId;
  LastModified?: Timestamp;
  Name?: AppMonitorName;
  State?: StateEnum;
}

/** One metric definition that RUM sends to a destination. */
export interface MetricDefinition {
  DimensionKeys?: Record<string, string>;
  EventPattern?: string;
  MetricDefinitionId?: string;
  Name: string;
  Namespace?: string;
  UnitLabel?: string;
  ValueKey?: string;
}

/** One metric definition supplied in a write request. */
export interface MetricDefinitionRequest {
  DimensionKeys?: Record<string, string>;
  EventPattern?: string;
  Name: string;
  Namespace?: string;
  UnitLabel?: string;
  ValueKey?: string;
}

/** Summary of one extended metrics destination. */
export interface MetricDestinationSummary {
  Destination?: MetricDestination;
  DestinationArn?: string;
  IamRoleArn?: string;
}

/** Filter applied when querying raw app monitor events. */
export interface QueryFilter {
  Name?: string;
  Values?: string[];
}

/** Time range applied when querying raw app monitor events. */
export interface TimeRange {
  After: number;
  Before?: number;
}

/** One telemetry event sent by the RUM web client. */
export interface RumEvent {
  details: string;
  id: string;
  metadata?: string;
  timestamp: string;
  type: string;
}

/** Details about the app monitor that produced a batch of events. */
export interface AppMonitorDetails {
  id?: string;
  name?: string;
  version?: string;
}

/** Identity of the user session that produced a batch of events. */
export interface UserDetails {
  sessionId?: string;
  userId?: string;
}

/** One error returned for an individual metric definition. */
export interface BatchMetricError {
  ErrorCode: string;
  ErrorMessage: string;
  MetricDefinition?: MetricDefinitionRequest;
  MetricDefinitionId?: string;
}

/** Batch create response. */
export interface BatchCreateRumMetricDefinitionsResponse {
  Errors: BatchMetricError[];
  MetricDefinitions?: MetricDefinition[];
}

/** Batch delete response. */
export interface BatchDeleteRumMetricDefinitionsResponse {
  Errors: BatchMetricError[];
  MetricDefinitionIds?: string[];
}

/** Batch get response. */
export interface BatchGetRumMetricDefinitionsResponse {
  MetricDefinitions?: MetricDefinition[];
  NextToken?: Token;
}

/** Create app monitor response. */
export interface CreateAppMonitorResponse {
  Id?: AppMonitorId;
}

/** Get app monitor response. */
export interface GetAppMonitorResponse {
  AppMonitor?: AppMonitor;
}

/** Get app monitor data response. */
export interface GetAppMonitorDataResponse {
  Events?: string[];
  NextToken?: Token;
}

/** List app monitors response. */
export interface ListAppMonitorsResponse {
  AppMonitorSummaries?: AppMonitorSummary[];
  NextToken?: Token;
}

/** List metrics destinations response. */
export interface ListRumMetricsDestinationsResponse {
  Destinations?: MetricDestinationSummary[];
  NextToken?: Token;
}

/** List tags response. */
export interface ListTagsForResourceResponse {
  ResourceArn: ResourceArn;
  Tags: TagMap;
}

interface CallOptions {
  pathParams?: Record<string, string | number | boolean | undefined>;
  query?: QueryParams;
  body?: JsonObject;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/rummetrics/{AppMonitorName}/metrics", operationId: "BatchCreateRumMetricDefinitions" },
  { method: "PATCH", path: "/rummetrics/{AppMonitorName}/metrics", operationId: "UpdateRumMetricDefinition" },
  {
    method: "DELETE",
    path: "/rummetrics/{AppMonitorName}/metrics#destination&metricDefinitionIds",
    operationId: "BatchDeleteRumMetricDefinitions",
  },
  {
    method: "GET",
    path: "/rummetrics/{AppMonitorName}/metrics#destination",
    operationId: "BatchGetRumMetricDefinitions",
  },
  { method: "POST", path: "/appmonitor", operationId: "CreateAppMonitor" },
  { method: "DELETE", path: "/appmonitor/{Name}", operationId: "DeleteAppMonitor" },
  { method: "GET", path: "/appmonitor/{Name}", operationId: "GetAppMonitor" },
  { method: "PATCH", path: "/appmonitor/{Name}", operationId: "UpdateAppMonitor" },
  {
    method: "DELETE",
    path: "/rummetrics/{AppMonitorName}/metricsdestination#destination",
    operationId: "DeleteRumMetricsDestination",
  },
  { method: "POST", path: "/appmonitor/{Name}/data", operationId: "GetAppMonitorData" },
  { method: "POST", path: "/appmonitors", operationId: "ListAppMonitors" },
  {
    method: "GET",
    path: "/rummetrics/{AppMonitorName}/metricsdestination",
    operationId: "ListRumMetricsDestinations",
  },
  {
    method: "POST",
    path: "/rummetrics/{AppMonitorName}/metricsdestination",
    operationId: "PutRumMetricsDestination",
  },
  { method: "GET", path: "/tags/{ResourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{ResourceArn}", operationId: "TagResource" },
  { method: "POST", path: "/appmonitors/{Id}/", operationId: "PutRumEvents" },
  { method: "DELETE", path: "/tags/{ResourceArn}#tagKeys", operationId: "UntagResource" },
];

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for the Amazon CloudWatch RUM API.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place so each endpoint method stays a thin, typed
 * wrapper.
 */
export class RumClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: RumClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://rum.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  private async request<T>(
    method: string,
    operationId: string,
    template: string,
    options: CallOptions = {}
  ): Promise<T> {
    const parts = splitTemplate(template);
    const query: QueryParams = { ...options.query };
    for (const key of parts.fragmentKeys) {
      const value = query[key];
      if (value === undefined || value === null) {
        throw new Error(`Missing required query parameter: ${key}`);
      }
    }
    const url = this.buildUrl(fillPath(parts.path, options.pathParams ?? {}), query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new RumApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof RumApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Sends extended metrics and custom metrics to a destination for one app monitor. */
  batchCreateRumMetricDefinitions(
    input: {
      AppMonitorName: AppMonitorName;
      Destination: MetricDestination;
      DestinationArn?: string;
      MetricDefinitions: MetricDefinitionRequest[];
    },
    options?: RequestOptions
  ): Promise<BatchCreateRumMetricDefinitionsResponse> {
    const { AppMonitorName, ...body } = input;
    return this.request("POST", "BatchCreateRumMetricDefinitions", "/rummetrics/{AppMonitorName}/metrics", {
      pathParams: { AppMonitorName },
      body,
      ...options,
    });
  }

  /** Modifies one existing metric definition for an app monitor. */
  updateRumMetricDefinition(
    input: {
      AppMonitorName: AppMonitorName;
      Destination: MetricDestination;
      DestinationArn?: string;
      MetricDefinition: MetricDefinitionRequest;
      MetricDefinitionId: string;
    },
    options?: RequestOptions
  ): Promise<JsonObject> {
    const { AppMonitorName, ...body } = input;
    return this.request("PATCH", "UpdateRumMetricDefinition", "/rummetrics/{AppMonitorName}/metrics", {
      pathParams: { AppMonitorName },
      body,
      ...options,
    });
  }

  /** Stops sending the specified metric definitions to a destination. */
  batchDeleteRumMetricDefinitions(
    input: {
      AppMonitorName: AppMonitorName;
      destination: MetricDestination;
      destinationArn?: string;
      metricDefinitionIds: string[];
    },
    options?: RequestOptions
  ): Promise<BatchDeleteRumMetricDefinitionsResponse> {
    const { AppMonitorName, ...query } = input;
    return this.request(
      "DELETE",
      "BatchDeleteRumMetricDefinitions",
      "/rummetrics/{AppMonitorName}/metrics#destination&metricDefinitionIds",
      { pathParams: { AppMonitorName }, query, ...options }
    );
  }

  /** Lists the metrics and dimensions one app monitor sends to a destination. */
  batchGetRumMetricDefinitions(
    input: {
      AppMonitorName: AppMonitorName;
      destination: MetricDestination;
      destinationArn?: string;
      maxResults?: number;
      nextToken?: Token;
    },
    options?: RequestOptions
  ): Promise<BatchGetRumMetricDefinitionsResponse> {
    const { AppMonitorName, ...query } = input;
    return this.request(
      "GET",
      "BatchGetRumMetricDefinitions",
      "/rummetrics/{AppMonitorName}/metrics#destination",
      { pathParams: { AppMonitorName }, query, ...options }
    );
  }

  /** Creates a CloudWatch RUM app monitor. */
  createAppMonitor(
    input: {
      Domain: string;
      Name: AppMonitorName;
      AppMonitorConfiguration?: AppMonitorConfiguration;
      CustomEvents?: CustomEvents;
      CwLogEnabled?: boolean;
      Tags?: TagMap;
    },
    options?: RequestOptions
  ): Promise<CreateAppMonitorResponse> {
    return this.request("POST", "CreateAppMonitor", "/appmonitor", { body: input, ...options });
  }

  /** Deletes an existing app monitor. */
  deleteAppMonitor(input: { Name: AppMonitorName }, options?: RequestOptions): Promise<JsonObject> {
    return this.request("DELETE", "DeleteAppMonitor", "/appmonitor/{Name}", {
      pathParams: input,
      ...options,
    });
  }

  /** Retrieves the complete configuration of one app monitor. */
  getAppMonitor(
    input: { Name: AppMonitorName },
    options?: RequestOptions
  ): Promise<GetAppMonitorResponse> {
    return this.request("GET", "GetAppMonitor", "/appmonitor/{Name}", {
      pathParams: input,
      ...options,
    });
  }

  /** Updates the configuration of an existing app monitor. */
  updateAppMonitor(
    input: {
      Name: AppMonitorName;
      AppMonitorConfiguration?: AppMonitorConfiguration;
      CustomEvents?: CustomEvents;
      CwLogEnabled?: boolean;
      Domain?: string;
    },
    options?: RequestOptions
  ): Promise<JsonObject> {
    const { Name, ...body } = input;
    return this.request("PATCH", "UpdateAppMonitor", "/appmonitor/{Name}", {
      pathParams: { Name },
      body,
      ...options,
    });
  }

  /** Deletes one extended metrics destination of an app monitor. */
  deleteRumMetricsDestination(
    input: { AppMonitorName: AppMonitorName; destination: MetricDestination; destinationArn?: string },
    options?: RequestOptions
  ): Promise<JsonObject> {
    const { AppMonitorName, ...query } = input;
    return this.request(
      "DELETE",
      "DeleteRumMetricsDestination",
      "/rummetrics/{AppMonitorName}/metricsdestination#destination",
      { pathParams: { AppMonitorName }, query, ...options }
    );
  }

  /** Retrieves raw performance events collected by an app monitor. */
  getAppMonitorData(
    input: {
      Name: AppMonitorName;
      TimeRange: TimeRange;
      Filters?: QueryFilter[];
      MaxResults?: number;
      NextToken?: Token;
    },
    options?: RequestOptions
  ): Promise<GetAppMonitorDataResponse> {
    const { Name, ...body } = input;
    return this.request("POST", "GetAppMonitorData", "/appmonitor/{Name}/data", {
      pathParams: { Name },
      body,
      ...options,
    });
  }

  /** Lists the app monitors in the account. */
  listAppMonitors(
    input: { maxResults?: number; nextToken?: Token } = {},
    options?: RequestOptions
  ): Promise<ListAppMonitorsResponse> {
    return this.request("POST", "ListAppMonitors", "/appmonitors", { query: input, ...options });
  }

  /** Lists extended metrics destinations of one app monitor. */
  listRumMetricsDestinations(
    input: { AppMonitorName: AppMonitorName; maxResults?: number; nextToken?: Token },
    options?: RequestOptions
  ): Promise<ListRumMetricsDestinationsResponse> {
    const { AppMonitorName, ...query } = input;
    return this.request("GET", "ListRumMetricsDestinations", "/rummetrics/{AppMonitorName}/metricsdestination", {
      pathParams: { AppMonitorName },
      query,
      ...options,
    });
  }

  /** Creates or updates one extended metrics destination of an app monitor. */
  putRumMetricsDestination(
    input: {
      AppMonitorName: AppMonitorName;
      Destination: MetricDestination;
      DestinationArn?: string;
      IamRoleArn?: string;
    },
    options?: RequestOptions
  ): Promise<JsonObject> {
    const { AppMonitorName, ...body } = input;
    return this.request("POST", "PutRumMetricsDestination", "/rummetrics/{AppMonitorName}/metricsdestination", {
      pathParams: { AppMonitorName },
      body,
      ...options,
    });
  }

  /** Displays the tags associated with a RUM resource. */
  listTagsForResource(
    input: { ResourceArn: ResourceArn },
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.request("GET", "ListTagsForResource", "/tags/{ResourceArn}", {
      pathParams: input,
      ...options,
    });
  }

  /** Assigns one or more tags to a RUM resource. */
  tagResource(
    input: { ResourceArn: ResourceArn; Tags: TagMap },
    options?: RequestOptions
  ): Promise<JsonObject> {
    const { ResourceArn, ...body } = input;
    return this.request("POST", "TagResource", "/tags/{ResourceArn}", {
      pathParams: { ResourceArn },
      body,
      ...options,
    });
  }

  /** Sends telemetry events about application performance and user behavior to RUM. */
  putRumEvents(
    input: {
      Id: AppMonitorId;
      AppMonitorDetails: AppMonitorDetails;
      BatchId: string;
      RumEvents: RumEvent[];
      UserDetails: UserDetails;
    },
    options?: RequestOptions
  ): Promise<JsonObject> {
    const { Id, ...body } = input;
    return this.request("POST", "PutRumEvents", "/appmonitors/{Id}/", {
      pathParams: { Id },
      body,
      ...options,
    });
  }

  /** Removes one or more tags from a RUM resource. */
  untagResource(
    input: { ResourceArn: ResourceArn; tagKeys: string[] },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("DELETE", "UntagResource", "/tags/{ResourceArn}#tagKeys", {
      pathParams: { ResourceArn: input.ResourceArn },
      query: { tagKeys: input.tagKeys },
      ...options,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: RumClientConfig = {}): RumClient {
  return new RumClient(config);
}
