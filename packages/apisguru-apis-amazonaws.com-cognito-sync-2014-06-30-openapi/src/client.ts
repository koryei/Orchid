/**
 * Zero-dependency TypeScript SDK for the Amazon Cognito Sync API
 * (`apisguru-apis-amazonaws.com-cognito-sync-2014-06-30-openapi`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/identitypools/{IdentityPoolId}/bulkpublish", operationId: "BulkPublish" },
  {
    method: "DELETE",
    path: "/identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets/{DatasetName}",
    operationId: "DeleteDataset",
  },
  {
    method: "GET",
    path: "/identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets/{DatasetName}",
    operationId: "DescribeDataset",
  },
  {
    method: "POST",
    path: "/identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets/{DatasetName}",
    operationId: "UpdateRecords",
  },
  { method: "GET", path: "/identitypools/{IdentityPoolId}", operationId: "DescribeIdentityPoolUsage" },
  {
    method: "GET",
    path: "/identitypools/{IdentityPoolId}/identities/{IdentityId}",
    operationId: "DescribeIdentityUsage",
  },
  {
    method: "POST",
    path: "/identitypools/{IdentityPoolId}/getBulkPublishDetails",
    operationId: "GetBulkPublishDetails",
  },
  { method: "GET", path: "/identitypools/{IdentityPoolId}/events", operationId: "GetCognitoEvents" },
  { method: "POST", path: "/identitypools/{IdentityPoolId}/events", operationId: "SetCognitoEvents" },
  {
    method: "GET",
    path: "/identitypools/{IdentityPoolId}/configuration",
    operationId: "GetIdentityPoolConfiguration",
  },
  {
    method: "POST",
    path: "/identitypools/{IdentityPoolId}/configuration",
    operationId: "SetIdentityPoolConfiguration",
  },
  {
    method: "GET",
    path: "/identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets",
    operationId: "ListDatasets",
  },
  { method: "GET", path: "/identitypools", operationId: "ListIdentityPoolUsage" },
  {
    method: "GET",
    path: "/identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets/{DatasetName}/records",
    operationId: "ListRecords",
  },
  {
    method: "POST",
    path: "/identitypools/{IdentityPoolId}/identity/{IdentityId}/device",
    operationId: "RegisterDevice",
  },
  {
    method: "POST",
    path: "/identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets/{DatasetName}/subscriptions/{DeviceId}",
    operationId: "SubscribeToDataset",
  },
  {
    method: "DELETE",
    path: "/identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets/{DatasetName}/subscriptions/{DeviceId}",
    operationId: "UnsubscribeFromDataset",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The data structure of a dataset. */
export interface Dataset {
  readonly IdentityId?: string;
  readonly DatasetName?: string;
  readonly CreationDate?: string;
  readonly LastModifiedDate?: string;
  readonly LastModifiedBy?: string;
  readonly DataStorage?: number;
  readonly NumRecords?: number;
}

/** The basic data structure of a dataset record. */
export interface SyncRecord {
  readonly Key?: string;
  readonly Value?: string;
  readonly SyncCount?: number;
  readonly LastModifiedDate?: string;
  readonly LastModifiedBy?: string;
  readonly DeviceLastModifiedDate?: string;
}

/** An update operation for a record. */
export interface RecordPatch {
  readonly Op: "replace" | "remove";
  readonly Key: string;
  readonly Value?: string;
  readonly SyncCount: number;
  readonly DeviceLastModifiedDate?: string;
}

/** Usage information for an identity pool. */
export interface IdentityPoolUsage {
  readonly IdentityPoolId?: string;
  readonly SyncSessionsCount?: number;
  readonly DataStorage?: number;
  readonly LastModifiedDate?: string;
}

/** Usage information for an identity. */
export interface IdentityUsage {
  readonly IdentityId?: string;
  readonly IdentityPoolId?: string;
  readonly LastModifiedDate?: string;
  readonly DatasetCount?: number;
  readonly DataStorage?: number;
}

/** Configuration options to be applied to an identity pool for push sync. */
export interface PushSync {
  readonly ApplicationArns?: readonly string[];
  readonly RoleArn?: string;
}

/** Configuration options for Cognito streams. */
export interface CognitoStreams {
  readonly StreamName?: string;
  readonly RoleArn?: string;
  readonly StreamingStatus?: "ENABLED" | "DISABLED";
}

/** SNS platform types accepted by `RegisterDevice`. */
export type Platform = "APNS" | "APNS_SANDBOX" | "GCM" | "ADM";

/** Status of the last bulk publish operation. */
export type BulkPublishStatus = "NOT_STARTED" | "IN_PROGRESS" | "FAILED" | "SUCCEEDED";

/** Map of Cognito event names to Lambda function ARNs. */
export type Events = Readonly<Record<string, string>>;

/** Query parameters shared by the paginated operations. */
export interface PaginationQuery {
  readonly nextToken?: string;
  readonly maxResults?: number;
}

/** `BulkPublish` response. */
export interface BulkPublishResponse {
  readonly IdentityPoolId?: string;
}

/** `GetBulkPublishDetails` response. */
export interface GetBulkPublishDetailsResponse {
  readonly IdentityPoolId?: string;
  readonly BulkPublishStartTime?: string;
  readonly BulkPublishCompleteTime?: string;
  readonly BulkPublishStatus?: BulkPublishStatus;
  readonly FailureMessage?: string;
}

/** `DeleteDataset` / `DescribeDataset` response. */
export interface DatasetResponse {
  readonly Dataset?: Dataset;
}

/** `DescribeIdentityPoolUsage` response. */
export interface DescribeIdentityPoolUsageResponse {
  readonly IdentityPoolUsage?: IdentityPoolUsage;
}

/** `DescribeIdentityUsage` response. */
export interface DescribeIdentityUsageResponse {
  readonly IdentityUsage?: IdentityUsage;
}

/** `GetCognitoEvents` response. */
export interface GetCognitoEventsResponse {
  readonly Events?: Events;
}

/** `GetIdentityPoolConfiguration` / `SetIdentityPoolConfiguration` response. */
export interface IdentityPoolConfigurationResponse {
  readonly IdentityPoolId?: string;
  readonly PushSync?: PushSync;
  readonly CognitoStreams?: CognitoStreams;
}

/** `ListDatasets` response. */
export interface ListDatasetsResponse {
  readonly Datasets?: readonly Dataset[];
  readonly Count?: number;
  readonly NextToken?: string;
}

/** `ListIdentityPoolUsage` response. */
export interface ListIdentityPoolUsageResponse {
  readonly IdentityPoolUsages?: readonly IdentityPoolUsage[];
  readonly MaxResults?: number;
  readonly Count?: number;
  readonly NextToken?: string;
}

/** `ListRecords` response. */
export interface ListRecordsResponse {
  readonly Records?: readonly SyncRecord[];
  readonly NextToken?: string;
  readonly Count?: number;
  readonly DatasetSyncCount?: number;
  readonly LastModifiedBy?: string;
  readonly MergedDatasetNames?: readonly string[];
  readonly DatasetExists?: boolean;
  readonly DatasetDeletedAfterRequestedSyncCount?: boolean;
  readonly SyncSessionToken?: string;
}

/** `RegisterDevice` response. */
export interface RegisterDeviceResponse {
  readonly DeviceId?: string;
}

/** `UpdateRecords` response. */
export interface UpdateRecordsResponse {
  readonly Records?: readonly SyncRecord[];
}

/** `UpdateRecords` request body. */
export interface UpdateRecordsRequest {
  readonly DeviceId?: string;
  readonly RecordPatches?: readonly RecordPatch[];
  readonly SyncSessionToken: string;
}

/** `SetIdentityPoolConfiguration` request body. */
export interface SetIdentityPoolConfigurationRequest {
  readonly PushSync?: PushSync;
  readonly CognitoStreams?: CognitoStreams;
}

/** `SetCognitoEvents` request body. */
export interface SetCognitoEventsRequest {
  readonly Events: Events;
}

/** `RegisterDevice` request body. */
export interface RegisterDeviceRequest {
  readonly Platform: Platform;
  readonly Token: string;
}

/** Identity pool / identity identifiers shared by many operations. */
export interface IdentityContext {
  readonly IdentityPoolId: string;
  readonly IdentityId: string;
}

/** Dataset identifiers. */
export interface DatasetContext extends IdentityContext {
  readonly DatasetName: string;
}

/** Device subscription identifiers. */
export interface SubscriptionContext extends DatasetContext {
  readonly DeviceId: string;
}

/** Constructor options for {@link CognitoSyncClient}. */
export interface ClientOptions {
  /** API root, defaults to the regional Cognito Sync endpoint. */
  readonly baseUrl?: string;
  /** AWS region used to derive the default base URL (default `us-east-1`). */
  readonly region?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly headers?: Readonly<Record<string, string>>;
}

/** Error thrown for non-2xx responses. */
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

const DEFAULT_REGION = "us-east-1";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);
const MAX_RETRY_DELAY_MS = 2_000;

function defaultBaseUrl(region: string): string {
  return `https://cognito-sync.${region}.amazonaws.com`;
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

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** Narrow a decoded response body to the shape declared for an operation. */
function asResponse<T>(raw: unknown): T {
  const value: unknown = raw === undefined || raw === null ? {} : raw;
  return value as T;
}

/** Arguments for the internal request helper. */
interface CallArgs {
  readonly pathParams?: Readonly<Record<string, string>>;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: unknown;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
}

/**
 * Typed client for the Amazon Cognito Sync API.
 *
 * @example
 * const client = new CognitoSyncClient({ region: "eu-west-1" });
 * await client.listIdentityPoolUsage({ maxResults: 10 });
 */
export class CognitoSyncClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.region = options.region ?? DEFAULT_REGION;
    this.baseUrl = options.baseUrl ?? defaultBaseUrl(this.region);
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const rawPath = path.split("#")[0] ?? path;
    const relative = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;
    const url = new URL(`${base}${relative}`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Render a path template such as `/identitypools/{IdentityPoolId}`. */
  static buildPath(template: string, params: Readonly<Record<string, string>>): string {
    return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = params[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
  }

  /** `POST /identitypools/{IdentityPoolId}/bulkpublish` - initiate a bulk publish. */
  async bulkPublish(
    input: { readonly IdentityPoolId: string },
    options: RequestOptions = {}
  ): Promise<BulkPublishResponse> {
    const raw = await this.call("POST", "/identitypools/{IdentityPoolId}/bulkpublish", {
      pathParams: { IdentityPoolId: input.IdentityPoolId },
      ...options,
    });
    return asResponse<BulkPublishResponse>(raw);
  }

  /** `DELETE /identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets/{DatasetName}`. */
  async deleteDataset(input: DatasetContext, options: RequestOptions = {}): Promise<DatasetResponse> {
    const raw = await this.call(
      "DELETE",
      "/identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets/{DatasetName}",
      { pathParams: datasetParams(input), ...options }
    );
    return asResponse<DatasetResponse>(raw);
  }

  /** `GET /identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets/{DatasetName}`. */
  async describeDataset(input: DatasetContext, options: RequestOptions = {}): Promise<DatasetResponse> {
    const raw = await this.call(
      "GET",
      "/identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets/{DatasetName}",
      { pathParams: datasetParams(input), ...options }
    );
    return asResponse<DatasetResponse>(raw);
  }

  /** `POST /identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets/{DatasetName}`. */
  async updateRecords(
    input: DatasetContext & UpdateRecordsRequest & { readonly clientContext?: string },
    options: RequestOptions = {}
  ): Promise<UpdateRecordsResponse> {
    const raw = await this.call(
      "POST",
      "/identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets/{DatasetName}",
      {
        pathParams: datasetParams(input),
        body: {
          ...(input.DeviceId === undefined ? {} : { DeviceId: input.DeviceId }),
          ...(input.RecordPatches === undefined ? {} : { RecordPatches: input.RecordPatches }),
          SyncSessionToken: input.SyncSessionToken,
        },
        headers:
          input.clientContext === undefined ? {} : { "x-amz-Client-Context": input.clientContext },
        ...options,
      }
    );
    return asResponse<UpdateRecordsResponse>(raw);
  }

  /** `GET /identitypools/{IdentityPoolId}` - usage details of an identity pool. */
  async describeIdentityPoolUsage(
    input: { readonly IdentityPoolId: string },
    options: RequestOptions = {}
  ): Promise<DescribeIdentityPoolUsageResponse> {
    const raw = await this.call("GET", "/identitypools/{IdentityPoolId}", {
      pathParams: { IdentityPoolId: input.IdentityPoolId },
      ...options,
    });
    return asResponse<DescribeIdentityPoolUsageResponse>(raw);
  }

  /** `GET /identitypools/{IdentityPoolId}/identities/{IdentityId}` - usage of an identity. */
  async describeIdentityUsage(
    input: IdentityContext,
    options: RequestOptions = {}
  ): Promise<DescribeIdentityUsageResponse> {
    const raw = await this.call("GET", "/identitypools/{IdentityPoolId}/identities/{IdentityId}", {
      pathParams: identityParams(input),
      ...options,
    });
    return asResponse<DescribeIdentityUsageResponse>(raw);
  }

  /** `POST /identitypools/{IdentityPoolId}/getBulkPublishDetails`. */
  async getBulkPublishDetails(
    input: { readonly IdentityPoolId: string },
    options: RequestOptions = {}
  ): Promise<GetBulkPublishDetailsResponse> {
    const raw = await this.call("POST", "/identitypools/{IdentityPoolId}/getBulkPublishDetails", {
      pathParams: { IdentityPoolId: input.IdentityPoolId },
      ...options,
    });
    return asResponse<GetBulkPublishDetailsResponse>(raw);
  }

  /** `GET /identitypools/{IdentityPoolId}/events` - Lambda triggers of a pool. */
  async getCognitoEvents(
    input: { readonly IdentityPoolId: string },
    options: RequestOptions = {}
  ): Promise<GetCognitoEventsResponse> {
    const raw = await this.call("GET", "/identitypools/{IdentityPoolId}/events", {
      pathParams: { IdentityPoolId: input.IdentityPoolId },
      ...options,
    });
    return asResponse<GetCognitoEventsResponse>(raw);
  }

  /** `POST /identitypools/{IdentityPoolId}/events` - configure Lambda triggers. */
  async setCognitoEvents(
    input: { readonly IdentityPoolId: string } & SetCognitoEventsRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call("POST", "/identitypools/{IdentityPoolId}/events", {
      pathParams: { IdentityPoolId: input.IdentityPoolId },
      body: { Events: input.Events },
      ...options,
    });
  }

  /** `GET /identitypools/{IdentityPoolId}/configuration`. */
  async getIdentityPoolConfiguration(
    input: { readonly IdentityPoolId: string },
    options: RequestOptions = {}
  ): Promise<IdentityPoolConfigurationResponse> {
    const raw = await this.call("GET", "/identitypools/{IdentityPoolId}/configuration", {
      pathParams: { IdentityPoolId: input.IdentityPoolId },
      ...options,
    });
    return asResponse<IdentityPoolConfigurationResponse>(raw);
  }

  /** `POST /identitypools/{IdentityPoolId}/configuration`. */
  async setIdentityPoolConfiguration(
    input: { readonly IdentityPoolId: string } & SetIdentityPoolConfigurationRequest,
    options: RequestOptions = {}
  ): Promise<IdentityPoolConfigurationResponse> {
    const raw = await this.call("POST", "/identitypools/{IdentityPoolId}/configuration", {
      pathParams: { IdentityPoolId: input.IdentityPoolId },
      body: {
        ...(input.PushSync === undefined ? {} : { PushSync: input.PushSync }),
        ...(input.CognitoStreams === undefined ? {} : { CognitoStreams: input.CognitoStreams }),
      },
      ...options,
    });
    return asResponse<IdentityPoolConfigurationResponse>(raw);
  }

  /** `GET /identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets`. */
  async listDatasets(
    input: IdentityContext & PaginationQuery,
    options: RequestOptions = {}
  ): Promise<ListDatasetsResponse> {
    const raw = await this.call(
      "GET",
      "/identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets",
      { pathParams: identityParams(input), query: paginationQuery(input), ...options }
    );
    return asResponse<ListDatasetsResponse>(raw);
  }

  /** `GET /identitypools` - identity pools registered with Cognito. */
  async listIdentityPoolUsage(
    input: PaginationQuery = {},
    options: RequestOptions = {}
  ): Promise<ListIdentityPoolUsageResponse> {
    const raw = await this.call("GET", "/identitypools", {
      query: paginationQuery(input),
      ...options,
    });
    return asResponse<ListIdentityPoolUsageResponse>(raw);
  }

  /** `GET /identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets/{DatasetName}/records`. */
  async listRecords(
    input: DatasetContext & PaginationQuery & {
      readonly lastSyncCount?: number;
      readonly syncSessionToken?: string;
    },
    options: RequestOptions = {}
  ): Promise<ListRecordsResponse> {
    const raw = await this.call(
      "GET",
      "/identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets/{DatasetName}/records",
      {
        pathParams: datasetParams(input),
        query: {
          lastSyncCount: input.lastSyncCount,
          syncSessionToken: input.syncSessionToken,
          ...paginationQuery(input),
        },
        ...options,
      }
    );
    return asResponse<ListRecordsResponse>(raw);
  }

  /** `POST /identitypools/{IdentityPoolId}/identity/{IdentityId}/device`. */
  async registerDevice(
    input: IdentityContext & RegisterDeviceRequest,
    options: RequestOptions = {}
  ): Promise<RegisterDeviceResponse> {
    const raw = await this.call("POST", "/identitypools/{IdentityPoolId}/identity/{IdentityId}/device", {
      pathParams: identityParams(input),
      body: { Platform: input.Platform, Token: input.Token },
      ...options,
    });
    return asResponse<RegisterDeviceResponse>(raw);
  }

  /** `POST /identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets/{DatasetName}/subscriptions/{DeviceId}`. */
  async subscribeToDataset(
    input: SubscriptionContext,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call(
      "POST",
      "/identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets/{DatasetName}/subscriptions/{DeviceId}",
      { pathParams: subscriptionParams(input), ...options }
    );
  }

  /** `DELETE /identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets/{DatasetName}/subscriptions/{DeviceId}`. */
  async unsubscribeFromDataset(
    input: SubscriptionContext,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call(
      "DELETE",
      "/identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets/{DatasetName}/subscriptions/{DeviceId}",
      { pathParams: subscriptionParams(input), ...options }
    );
  }

  private async call(method: string, template: string, args: CallArgs = {}): Promise<unknown> {
    const path = CognitoSyncClient.buildPath(template, args.pathParams ?? {});
    const url = this.buildUrl(path, args.query);
    const payload = args.body === undefined ? undefined : JSON.stringify(args.body);
    const extraHeaders = args.headers ?? {};
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      args.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...extraHeaders })) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text);

        if (response.ok) {
          return parsed;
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
        args.signal?.removeEventListener("abort", forwardAbort);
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
      return Math.min(retryAfter * 1000, MAX_RETRY_DELAY_MS);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

function identityParams(input: IdentityContext): Record<string, string> {
  return { IdentityPoolId: input.IdentityPoolId, IdentityId: input.IdentityId };
}

function datasetParams(input: DatasetContext): Record<string, string> {
  return { ...identityParams(input), DatasetName: input.DatasetName };
}

function subscriptionParams(input: SubscriptionContext): Record<string, string> {
  return { ...datasetParams(input), DeviceId: input.DeviceId };
}

function paginationQuery(input: PaginationQuery): Record<string, QueryValue> {
  return { nextToken: input.nextToken, maxResults: input.maxResults };
}

/** Convenience factory mirroring `new CognitoSyncClient(options)`. */
export function createClient(options: ClientOptions = {}): CognitoSyncClient {
  return new CognitoSyncClient(options);
}
