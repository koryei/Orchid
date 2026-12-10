/**
 * Zero-dependency TypeScript SDK for AWS Data Exchange (2017-07-25).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Requests target
 * `https://dataexchange.{region}.amazonaws.com` and are signed with AWS
 * Signature V4 by the caller (the `Authorization` header is passed in).
 */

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

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link DataExchangeClient}. */
export interface DataExchangeClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class DataExchangeApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "DataExchangeApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";

/** Base URL for the default region. */
export const DEFAULT_BASE_URL = `https://dataexchange.${DEFAULT_REGION}.amazonaws.com`;

/** Map of tag key to tag value. */
export type TagMap = Record<string, string>;

/** Query parameters shared by the paginated list operations. */
export interface PageQuery {
  maxResults?: number;
  nextToken?: string;
  MaxResults?: string;
  NextToken?: string;
}

/** Asset kind stored in a data set. */
export type AssetType =
  | "S3_SNAPSHOT"
  | "REDSHIFT_DATA_SHARE"
  | "API_GATEWAY_API"
  | "S3_DATA_ACCESS"
  | "LAKE_FORMATION_DATA_PERMISSION";

/** Whether a data set is owned by or entitled to the account. */
export type Origin = "OWNED" | "ENTITLED";

/** Lifecycle state of a job. */
export type JobState = "WAITING" | "IN_PROGRESS" | "ERROR" | "COMPLETED" | "CANCELLED" | "TIMED_OUT";

/** Kind of asynchronous import or export job. */
export type JobType =
  | "IMPORT_ASSETS_FROM_S3"
  | "IMPORT_ASSET_FROM_SIGNED_URL"
  | "EXPORT_ASSETS_TO_S3"
  | "EXPORT_ASSET_TO_SIGNED_URL"
  | "EXPORT_REVISIONS_TO_S3"
  | "IMPORT_ASSETS_FROM_REDSHIFT_DATA_SHARES"
  | "IMPORT_ASSET_FROM_API_GATEWAY_API"
  | "CREATE_S3_DATA_ACCESS_FROM_S3_BUCKET"
  | "IMPORT_ASSETS_FROM_LAKE_FORMATION_TAG_POLICY";

/** Code describing why a job failed. */
export type JobErrorCode =
  | "ACCESS_DENIED_EXCEPTION"
  | "INTERNAL_SERVER_EXCEPTION"
  | "MALWARE_DETECTED"
  | "RESOURCE_NOT_FOUND_EXCEPTION"
  | "SERVICE_QUOTA_EXCEEDED_EXCEPTION"
  | "VALIDATION_EXCEPTION"
  | "MALWARE_SCAN_ENCRYPTED_FILE";

/** Server-side encryption mode used for exported objects. */
export type ServerSideEncryptionType = "aws:kms" | "AES256";

/** A data set entry returned by list operations. */
export interface DataSetEntry {
  Arn?: string;
  AssetType?: AssetType;
  CreatedAt?: string;
  Description?: string;
  Id?: string;
  Name?: string;
  Origin?: Origin;
  OriginDetails?: { ProductId?: string };
  SourceId?: string;
  UpdatedAt?: string;
}

/** A revision entry returned by list operations. */
export interface RevisionEntry {
  Arn?: string;
  Comment?: string;
  CreatedAt?: string;
  DataSetId?: string;
  Finalized?: boolean;
  Id?: string;
  SourceId?: string;
  UpdatedAt?: string;
  RevocationComment?: string;
  Revoked?: boolean;
  RevokedAt?: string;
}

/** An asset entry returned by list operations. */
export interface AssetEntry {
  Arn?: string;
  AssetDetails?: JsonObject;
  AssetType?: AssetType;
  CreatedAt?: string;
  DataSetId?: string;
  Id?: string;
  Name?: string;
  RevisionId?: string;
  SourceId?: string;
  UpdatedAt?: string;
}

/** A job entry returned by list operations. */
export interface JobEntry {
  Arn?: string;
  CreatedAt?: string;
  Details?: JsonObject;
  Errors?: JobError[];
  Id?: string;
  State?: JobState;
  Type?: JobType;
  UpdatedAt?: string;
}

/** An error that occurred while running a job. */
export interface JobError {
  Code?: JobErrorCode;
  Details?: JsonObject;
  LimitName?: string;
  LimitValue?: number;
  Message?: string;
  ResourceId?: string;
  ResourceType?: "REVISION" | "ASSET" | "DATA_SET";
}

/** An event action entry returned by list operations. */
export interface EventActionEntry {
  Action?: JsonObject;
  Arn?: string;
  CreatedAt?: string;
  Event?: JsonObject;
  Id?: string;
  UpdatedAt?: string;
}

/** Request body for {@link DataExchangeClient.createDataSet}. */
export interface CreateDataSetRequest {
  AssetType: AssetType;
  Description: string;
  Name: string;
  Tags?: TagMap;
}

/** Request body for {@link DataExchangeClient.updateDataSet}. */
export interface UpdateDataSetRequest {
  Description?: string;
  Name?: string;
}

/** Request body for {@link DataExchangeClient.createRevision}. */
export interface CreateRevisionRequest {
  Comment?: string;
  Tags?: TagMap;
}

/** Request body for {@link DataExchangeClient.updateRevision}. */
export interface UpdateRevisionRequest {
  Comment?: string;
  Finalized?: boolean;
}

/** Request body for {@link DataExchangeClient.updateAsset}. */
export interface UpdateAssetRequest {
  Name: string;
}

/** Request body for {@link DataExchangeClient.revokeRevision}. */
export interface RevokeRevisionRequest {
  RevocationComment: string;
}

/** Request body for {@link DataExchangeClient.createEventAction}. */
export interface CreateEventActionRequest {
  Action: JsonObject;
  Event: JsonObject;
}

/** Request body for {@link DataExchangeClient.updateEventAction}. */
export interface UpdateEventActionRequest {
  Action?: JsonObject;
}

/** Request body for {@link DataExchangeClient.createJob}. */
export interface CreateJobRequest {
  Details: JsonObject;
  Type: JobType;
}

/** Request body for {@link DataExchangeClient.tagResource}. */
export interface TagResourceRequest {
  tags: TagMap;
}

/** Request body for {@link DataExchangeClient.sendApiAsset}. */
export interface SendApiAssetRequest {
  Body?: string;
  RequestHeaders?: TagMap;
}

/** Response body of the API asset proxy operation. */
export interface SendApiAssetResponse {
  Body?: string;
  ResponseHeaders?: TagMap;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "DELETE", path: "/v1/jobs/{JobId}", operationId: "CancelJob" },
  { method: "GET", path: "/v1/jobs/{JobId}", operationId: "GetJob" },
  { method: "PATCH", path: "/v1/jobs/{JobId}", operationId: "StartJob" },
  { method: "POST", path: "/v1/data-sets", operationId: "CreateDataSet" },
  { method: "GET", path: "/v1/data-sets", operationId: "ListDataSets" },
  { method: "POST", path: "/v1/event-actions", operationId: "CreateEventAction" },
  { method: "GET", path: "/v1/event-actions", operationId: "ListEventActions" },
  { method: "POST", path: "/v1/jobs", operationId: "CreateJob" },
  { method: "GET", path: "/v1/jobs", operationId: "ListJobs" },
  { method: "POST", path: "/v1/data-sets/{DataSetId}/revisions", operationId: "CreateRevision" },
  { method: "GET", path: "/v1/data-sets/{DataSetId}/revisions", operationId: "ListDataSetRevisions" },
  {
    method: "DELETE",
    path: "/v1/data-sets/{DataSetId}/revisions/{RevisionId}/assets/{AssetId}",
    operationId: "DeleteAsset",
  },
  {
    method: "GET",
    path: "/v1/data-sets/{DataSetId}/revisions/{RevisionId}/assets/{AssetId}",
    operationId: "GetAsset",
  },
  {
    method: "PATCH",
    path: "/v1/data-sets/{DataSetId}/revisions/{RevisionId}/assets/{AssetId}",
    operationId: "UpdateAsset",
  },
  { method: "DELETE", path: "/v1/data-sets/{DataSetId}", operationId: "DeleteDataSet" },
  { method: "GET", path: "/v1/data-sets/{DataSetId}", operationId: "GetDataSet" },
  { method: "PATCH", path: "/v1/data-sets/{DataSetId}", operationId: "UpdateDataSet" },
  { method: "DELETE", path: "/v1/event-actions/{EventActionId}", operationId: "DeleteEventAction" },
  { method: "GET", path: "/v1/event-actions/{EventActionId}", operationId: "GetEventAction" },
  { method: "PATCH", path: "/v1/event-actions/{EventActionId}", operationId: "UpdateEventAction" },
  {
    method: "DELETE",
    path: "/v1/data-sets/{DataSetId}/revisions/{RevisionId}",
    operationId: "DeleteRevision",
  },
  {
    method: "GET",
    path: "/v1/data-sets/{DataSetId}/revisions/{RevisionId}",
    operationId: "GetRevision",
  },
  {
    method: "PATCH",
    path: "/v1/data-sets/{DataSetId}/revisions/{RevisionId}",
    operationId: "UpdateRevision",
  },
  {
    method: "GET",
    path: "/v1/data-sets/{DataSetId}/revisions/{RevisionId}/assets",
    operationId: "ListRevisionAssets",
  },
  { method: "GET", path: "/tags/{ResourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{ResourceArn}", operationId: "TagResource" },
  {
    method: "POST",
    path: "/v1/data-sets/{DataSetId}/revisions/{RevisionId}/revoke",
    operationId: "RevokeRevision",
  },
  {
    method: "POST",
    path: "/v1#x-amzn-dataexchange-asset-id&x-amzn-dataexchange-data-set-id&x-amzn-dataexchange-revision-id",
    operationId: "SendApiAsset",
  },
  { method: "DELETE", path: "/tags/{ResourceArn}#tagKeys", operationId: "UntagResource" },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

const TEMPLATE_PARAM = /\{([A-Za-z0-9_]+)\}/g;

/**
 * Substitutes `{name}` placeholders in a path template with URL-encoded values.
 *
 * @throws Error when a placeholder has no matching value.
 */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(TEMPLATE_PARAM, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/** A single query parameter value accepted by {@link appendQuery}. */
export type QueryValue = string | number | readonly string[] | undefined;

/**
 * Appends query parameters before the `#fragment` of `path`. `undefined` and
 * empty values are dropped, arrays are repeated.
 */
export function appendQuery<P extends object>(path: string, params: P): string {
  const entries: Array<[string, string]> = [];
  const pairs = Object.entries(params) as Array<[string, unknown]>;
  for (const [key, value] of pairs) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value as readonly unknown[]) {
        entries.push([key, String(item)]);
      }
      continue;
    }
    entries.push([key, String(value)]);
  }
  if (entries.length === 0) {
    return path;
  }
  const qs = new URLSearchParams(entries).toString();
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${qs}${tail}`;
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin (SSRF guard).
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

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

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Parameters for the API asset proxy operation. */
export interface SendApiAssetParams {
  assetId: string;
  dataSetId: string;
  revisionId: string;
  httpMethod?: string;
  path?: string;
  queryStringParameters?: TagMap;
}

/**
 * Client for the AWS Data Exchange API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class DataExchangeClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: DataExchangeClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://dataexchange.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async request<T>(
    method: string,
    path: string,
    body: object | undefined,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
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
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchImpl(url, init);
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new DataExchangeApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof DataExchangeApiError) {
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

  private send<T, Q extends object = Record<string, never>>(
    method: string,
    template: string,
    params: Record<string, string>,
    body: object | undefined,
    query?: Q,
    options?: RequestOptions
  ): Promise<T> {
    const path = appendQuery(fillPath(template, params), query ?? {});
    return this.request<T>(method, path, body, options);
  }

  /** Cancels a job that is still waiting. */
  cancelJob(jobId: string, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("DELETE", "/v1/jobs/{JobId}", { JobId: jobId }, undefined, {}, options);
  }

  /** Returns information about a job. */
  getJob(jobId: string, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("GET", "/v1/jobs/{JobId}", { JobId: jobId }, undefined, {}, options);
  }

  /** Starts a job. */
  startJob(jobId: string, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("PATCH", "/v1/jobs/{JobId}", { JobId: jobId }, undefined, {}, options);
  }

  /** Creates a data set. */
  createDataSet(body: CreateDataSetRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("POST", "/v1/data-sets", {}, body, {}, options);
  }

  /** Lists your data sets. */
  listDataSets(
    query: PageQuery & { origin?: string } = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject, PageQuery & { origin?: string }>(
      "GET",
      "/v1/data-sets",
      {},
      undefined,
      query,
      options
    );
  }

  /** Creates an event action. */
  createEventAction(body: CreateEventActionRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("POST", "/v1/event-actions", {}, body, {}, options);
  }

  /** Lists your event actions. */
  listEventActions(
    query: PageQuery & { eventSourceId?: string } = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject, PageQuery & { eventSourceId?: string }>(
      "GET",
      "/v1/event-actions",
      {},
      undefined,
      query,
      options
    );
  }

  /** Creates a job. */
  createJob(body: CreateJobRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("POST", "/v1/jobs", {}, body, {}, options);
  }

  /** Lists your jobs. */
  listJobs(
    query: PageQuery & { dataSetId?: string; revisionId?: string } = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject, PageQuery & { dataSetId?: string; revisionId?: string }>(
      "GET",
      "/v1/jobs",
      {},
      undefined,
      query,
      options
    );
  }

  /** Creates a revision for a data set. */
  createRevision(
    dataSetId: string,
    body: CreateRevisionRequest = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>(
      "POST",
      "/v1/data-sets/{DataSetId}/revisions",
      { DataSetId: dataSetId },
      body,
      {},
      options
    );
  }

  /** Lists a data set's revisions. */
  listDataSetRevisions(
    dataSetId: string,
    query: PageQuery = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject, PageQuery>(
      "GET",
      "/v1/data-sets/{DataSetId}/revisions",
      { DataSetId: dataSetId },
      undefined,
      query,
      options
    );
  }

  /** Deletes an asset. */
  deleteAsset(
    dataSetId: string,
    revisionId: string,
    assetId: string,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>(
      "DELETE",
      "/v1/data-sets/{DataSetId}/revisions/{RevisionId}/assets/{AssetId}",
      { DataSetId: dataSetId, RevisionId: revisionId, AssetId: assetId },
      undefined,
      {},
      options
    );
  }

  /** Returns information about an asset. */
  getAsset(
    dataSetId: string,
    revisionId: string,
    assetId: string,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>(
      "GET",
      "/v1/data-sets/{DataSetId}/revisions/{RevisionId}/assets/{AssetId}",
      { DataSetId: dataSetId, RevisionId: revisionId, AssetId: assetId },
      undefined,
      {},
      options
    );
  }

  /** Updates an asset. */
  updateAsset(
    dataSetId: string,
    revisionId: string,
    assetId: string,
    body: UpdateAssetRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>(
      "PATCH",
      "/v1/data-sets/{DataSetId}/revisions/{RevisionId}/assets/{AssetId}",
      { DataSetId: dataSetId, RevisionId: revisionId, AssetId: assetId },
      body,
      {},
      options
    );
  }

  /** Deletes a data set. */
  deleteDataSet(dataSetId: string, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>(
      "DELETE",
      "/v1/data-sets/{DataSetId}",
      { DataSetId: dataSetId },
      undefined,
      {},
      options
    );
  }

  /** Returns information about a data set. */
  getDataSet(dataSetId: string, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>(
      "GET",
      "/v1/data-sets/{DataSetId}",
      { DataSetId: dataSetId },
      undefined,
      {},
      options
    );
  }

  /** Updates a data set. */
  updateDataSet(
    dataSetId: string,
    body: UpdateDataSetRequest = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>(
      "PATCH",
      "/v1/data-sets/{DataSetId}",
      { DataSetId: dataSetId },
      body,
      {},
      options
    );
  }

  /** Deletes an event action. */
  deleteEventAction(eventActionId: string, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>(
      "DELETE",
      "/v1/event-actions/{EventActionId}",
      { EventActionId: eventActionId },
      undefined,
      {},
      options
    );
  }

  /** Retrieves information about an event action. */
  getEventAction(eventActionId: string, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>(
      "GET",
      "/v1/event-actions/{EventActionId}",
      { EventActionId: eventActionId },
      undefined,
      {},
      options
    );
  }

  /** Updates an event action. */
  updateEventAction(
    eventActionId: string,
    body: UpdateEventActionRequest = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>(
      "PATCH",
      "/v1/event-actions/{EventActionId}",
      { EventActionId: eventActionId },
      body,
      {},
      options
    );
  }

  /** Deletes a revision. */
  deleteRevision(
    dataSetId: string,
    revisionId: string,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>(
      "DELETE",
      "/v1/data-sets/{DataSetId}/revisions/{RevisionId}",
      { DataSetId: dataSetId, RevisionId: revisionId },
      undefined,
      {},
      options
    );
  }

  /** Returns information about a revision. */
  getRevision(dataSetId: string, revisionId: string, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>(
      "GET",
      "/v1/data-sets/{DataSetId}/revisions/{RevisionId}",
      { DataSetId: dataSetId, RevisionId: revisionId },
      undefined,
      {},
      options
    );
  }

  /** Updates a revision. */
  updateRevision(
    dataSetId: string,
    revisionId: string,
    body: UpdateRevisionRequest = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>(
      "PATCH",
      "/v1/data-sets/{DataSetId}/revisions/{RevisionId}",
      { DataSetId: dataSetId, RevisionId: revisionId },
      body,
      {},
      options
    );
  }

  /** Lists a revision's assets. */
  listRevisionAssets(
    dataSetId: string,
    revisionId: string,
    query: PageQuery = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject, PageQuery>(
      "GET",
      "/v1/data-sets/{DataSetId}/revisions/{RevisionId}/assets",
      { DataSetId: dataSetId, RevisionId: revisionId },
      undefined,
      query,
      options
    );
  }

  /** Lists the tags on a resource. */
  listTagsForResource(resourceArn: string, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>(
      "GET",
      "/tags/{ResourceArn}",
      { ResourceArn: resourceArn },
      undefined,
      {},
      options
    );
  }

  /** Tags a resource. */
  tagResource(
    resourceArn: string,
    body: TagResourceRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>(
      "POST",
      "/tags/{ResourceArn}",
      { ResourceArn: resourceArn },
      body,
      {},
      options
    );
  }

  /** Revokes subscribers' access to a revision. */
  revokeRevision(
    dataSetId: string,
    revisionId: string,
    body: RevokeRevisionRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>(
      "POST",
      "/v1/data-sets/{DataSetId}/revisions/{RevisionId}/revoke",
      { DataSetId: dataSetId, RevisionId: revisionId },
      body,
      {},
      options
    );
  }

  /** Invokes an API Gateway API asset, proxying the request to the provider. */
  sendApiAsset(
    params: SendApiAssetParams,
    body: SendApiAssetRequest = {},
    options?: RequestOptions
  ): Promise<SendApiAssetResponse> {
    const optionalHeaders: Record<string, string> = {};
    if (params.httpMethod !== undefined) {
      optionalHeaders["x-amzn-dataexchange-http-method"] = params.httpMethod;
    }
    if (params.path !== undefined) {
      optionalHeaders["x-amzn-dataexchange-path"] = params.path;
    }
    return this.send<SendApiAssetResponse, TagMap>(
      "POST",
      "/v1#x-amzn-dataexchange-asset-id&x-amzn-dataexchange-data-set-id&x-amzn-dataexchange-revision-id",
      {},
      body,
      params.queryStringParameters ?? {},
      {
        signal: options?.signal,
        headers: {
          "x-amzn-dataexchange-asset-id": params.assetId,
          "x-amzn-dataexchange-data-set-id": params.dataSetId,
          "x-amzn-dataexchange-revision-id": params.revisionId,
          ...optionalHeaders,
          ...options?.headers,
        },
      }
    );
  }

  /** Removes one or more tags from a resource. */
  untagResource(
    resourceArn: string,
    tagKeys: readonly string[],
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject, { tagKeys: readonly string[] }>(
      "DELETE",
      "/tags/{ResourceArn}#tagKeys",
      { ResourceArn: resourceArn },
      undefined,
      { tagKeys },
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: DataExchangeClientConfig = {}): DataExchangeClient {
  return new DataExchangeClient(config);
}
