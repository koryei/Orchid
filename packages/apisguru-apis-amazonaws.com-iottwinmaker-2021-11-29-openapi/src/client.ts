/**
 * Zero-dependency TypeScript SDK for AWS IoT TwinMaker (2021-11-29).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is described by the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-iottwinmaker-2021-11-29-openapi.json`.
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

/** A query string value; arrays expand to repeated parameters. */
export type QueryValue = string | number | boolean | readonly (string | number)[] | undefined;

/**
 * Credential source used by the client.
 *
 * `refreshToken` may be called concurrently by many in-flight requests; the
 * client guarantees at most one refresh call is running at any time
 * (single-flight) and hands the fresh token to every waiter.
 */
export interface TokenProvider {
  /** Returns the cached token, or `null` when none is available yet. */
  getToken(): string | null | Promise<string | null>;
  /** Performs the actual token refresh and resolves with the new token. */
  refreshToken(): Promise<string>;
}

/** Configuration for {@link TwinMakerClient}. */
export interface TwinMakerClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  maxRetryDelayMs?: number;
  auth?: TokenProvider;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class TwinMakerApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "TwinMakerApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://iottwinmaker.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const DEFAULT_MAX_RETRY_DELAY_MS = 2000;

/** Identifier of a workspace, component type, entity or scene. */
export type Id = string;
/** Amazon Resource Name of a TwinMaker resource. */
export type TwinMakerArn = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Maximum number of results returned by a list call. */
export type MaxResults = number;
/** Human readable description. */
export type Description = string;
/** ISO-8601 timestamp. */
export type Timestamp = string;
/** Tag value. */
export type TagValue = string;

/** Lifecycle state of a TwinMaker resource. */
export type State = "CREATING" | "UPDATING" | "DELETING" | "ACTIVE" | "ERROR";

/** Lifecycle state of a SyncJob. */
export type SyncJobState = "CREATING" | "INITIALIZING" | "ACTIVE" | "DELETING" | "ERROR";

/** Pricing mode of the account. */
export type PricingMode = "BASIC" | "STANDARD" | "TIERED_BUNDLE";

/** A key/value map of tags attached to a resource. */
export type TagMap = Record<string, TagValue>;

/** Status of a resource. */
export interface Status {
  state?: State;
  error?: { code?: string; message?: string };
}

/** Summary of a workspace. */
export interface WorkspaceSummary {
  workspaceId?: Id;
  arn?: TwinMakerArn;
  description?: Description;
  creationDateTime?: Timestamp;
  updateDateTime?: Timestamp;
}

/** Summary of an entity. */
export interface EntitySummary {
  entityId?: Id;
  entityName?: string;
  arn?: TwinMakerArn;
  parentEntityId?: string;
  status?: Status;
  description?: Description;
  hasChildEntities?: boolean;
  creationDateTime?: Timestamp;
  updateDateTime?: Timestamp;
}

/** Summary of a scene. */
export interface SceneSummary {
  sceneId?: Id;
  contentLocation?: string;
  arn?: TwinMakerArn;
  creationDateTime?: Timestamp;
  updateDateTime?: Timestamp;
  description?: Description;
}

/** Request body of BatchPutPropertyValues. */
export interface BatchPutPropertyValuesRequest extends JsonObject {
  entries: unknown[];
}

export type BatchPutPropertyValuesResponse = JsonObject;

/** Request body shared by CreateComponentType and UpdateComponentType. */
export interface ComponentTypeBody extends JsonObject {
  isSingleton?: boolean;
  description?: Description;
  propertyDefinitions?: JsonObject;
  extendsFrom?: string[];
  functions?: JsonObject;
  tags?: TagMap;
  propertyGroups?: JsonObject;
  componentTypeName?: string;
}

export type CreateComponentTypeResponse = JsonObject & {
  arn?: TwinMakerArn;
  creationDateTime?: Timestamp;
  state?: State;
};

export type DeleteComponentTypeResponse = JsonObject & { state?: State };

export type GetComponentTypeResponse = JsonObject & {
  workspaceId?: Id;
  componentTypeId?: Id;
  arn?: TwinMakerArn;
  description?: Description;
  creationDateTime?: Timestamp;
  updateDateTime?: Timestamp;
};

export type UpdateComponentTypeResponse = JsonObject & {
  workspaceId?: Id;
  arn?: TwinMakerArn;
  componentTypeId?: Id;
  state?: State;
};

/** Request body of CreateEntity. */
export interface CreateEntityRequest extends JsonObject {
  entityId?: Id;
  entityName: string;
  description?: Description;
  components?: JsonObject;
  parentEntityId?: string;
  tags?: TagMap;
}

export type CreateEntityResponse = JsonObject & {
  entityId?: Id;
  arn?: TwinMakerArn;
  creationDateTime?: Timestamp;
  state?: State;
};

/** Request body of CreateScene. */
export interface CreateSceneRequest extends JsonObject {
  sceneId: Id;
  contentLocation: string;
  description?: Description;
  capabilities?: string[];
  tags?: TagMap;
  sceneMetadata?: Record<string, string>;
}

export type CreateSceneResponse = JsonObject & {
  arn?: TwinMakerArn;
  creationDateTime?: Timestamp;
};

/** Request body of CreateSyncJob. */
export interface CreateSyncJobRequest extends JsonObject {
  syncRole: string;
  tags?: TagMap;
}

export type CreateSyncJobResponse = JsonObject & {
  arn?: TwinMakerArn;
  creationDateTime?: Timestamp;
  state?: SyncJobState;
};

export type DeleteSyncJobResponse = JsonObject & { state?: SyncJobState };

/** Request body of CreateWorkspace. */
export interface CreateWorkspaceRequest extends JsonObject {
  description?: Description;
  s3Location: string;
  role: string;
  tags?: TagMap;
}

export type CreateWorkspaceResponse = JsonObject & {
  arn?: TwinMakerArn;
  creationDateTime?: Timestamp;
};

export type DeleteWorkspaceResponse = JsonObject;

export type GetWorkspaceResponse = JsonObject & {
  workspaceId?: Id;
  arn?: TwinMakerArn;
  description?: Description;
  s3Location?: string;
  role?: string;
  creationDateTime?: Timestamp;
  updateDateTime?: Timestamp;
};

/** Request body of UpdateWorkspace. */
export interface UpdateWorkspaceRequest extends JsonObject {
  description?: Description;
  role?: string;
}

export type UpdateWorkspaceResponse = JsonObject & { updateDateTime?: Timestamp };

export type DeleteEntityResponse = JsonObject & { state?: State };

export type GetEntityResponse = JsonObject & {
  entityId?: Id;
  entityName?: string;
  arn?: TwinMakerArn;
  status?: Status;
  workspaceId?: Id;
  description?: Description;
  parentEntityId?: string;
  hasChildEntities?: boolean;
  creationDateTime?: Timestamp;
  updateDateTime?: Timestamp;
};

/** Request body of UpdateEntity. */
export interface UpdateEntityRequest extends JsonObject {
  entityName?: string;
  description?: Description;
  componentUpdates?: JsonObject;
  parentEntityUpdate?: JsonObject;
}

export type UpdateEntityResponse = JsonObject & {
  updateDateTime?: Timestamp;
  state?: State;
};

export type DeleteSceneResponse = JsonObject;

export type GetSceneResponse = JsonObject & {
  workspaceId?: Id;
  sceneId?: Id;
  contentLocation?: string;
  arn?: TwinMakerArn;
  creationDateTime?: Timestamp;
  updateDateTime?: Timestamp;
  description?: Description;
  capabilities?: string[];
};

/** Request body of UpdateScene. */
export interface UpdateSceneRequest extends JsonObject {
  contentLocation?: string;
  description?: Description;
  capabilities?: string[];
  sceneMetadata?: Record<string, string>;
}

export type UpdateSceneResponse = JsonObject & { updateDateTime?: Timestamp };

/** Request body of ExecuteQuery. */
export interface ExecuteQueryRequest extends JsonObject {
  workspaceId: Id;
  queryStatement: string;
  maxResults?: MaxResults;
  nextToken?: NextToken;
}

export type ExecuteQueryResponse = JsonObject;

export type GetPricingPlanResponse = JsonObject;

/** Request body of UpdatePricingPlan. */
export interface UpdatePricingPlanRequest extends JsonObject {
  pricingMode: PricingMode;
  bundleNames?: string[];
}

export type UpdatePricingPlanResponse = JsonObject;

/** Request body of GetPropertyValue. */
export interface GetPropertyValueRequest extends JsonObject {
  componentName?: string;
  componentTypeId?: Id;
  entityId?: Id;
  selectedProperties: string[];
  maxResults?: MaxResults;
  nextToken?: NextToken;
  propertyGroupName?: string;
  tabularConditions?: JsonObject;
}

export type GetPropertyValueResponse = JsonObject;

/** Request body of GetPropertyValueHistory. */
export interface GetPropertyValueHistoryRequest extends JsonObject {
  entityId?: Id;
  componentName?: string;
  componentTypeId?: Id;
  selectedProperties: string[];
  propertyFilters?: unknown[];
  startDateTime?: Timestamp;
  endDateTime?: Timestamp;
  interpolation?: JsonObject;
  nextToken?: NextToken;
  maxResults?: MaxResults;
  orderByTime?: "ASCENDING" | "DESCENDING";
  startTime?: string;
  endTime?: string;
}

export type GetPropertyValueHistoryResponse = JsonObject;

export type GetSyncJobResponse = JsonObject;

/** Request body of ListComponentTypes. */
export interface ListComponentTypesRequest extends JsonObject {
  filters?: unknown[];
  nextToken?: NextToken;
  maxResults?: MaxResults;
}

export type ListComponentTypesResponse = JsonObject;

/** Request body of ListEntities. */
export interface ListEntitiesRequest extends JsonObject {
  filters?: unknown[];
  maxResults?: MaxResults;
  nextToken?: NextToken;
}

export type ListEntitiesResponse = JsonObject;

/** Request body of ListScenes. */
export interface ListScenesRequest extends JsonObject {
  maxResults?: MaxResults;
  nextToken?: NextToken;
}

export type ListScenesResponse = JsonObject;

/** Request body of ListSyncJobs. */
export interface ListSyncJobsRequest extends JsonObject {
  maxResults?: MaxResults;
  nextToken?: NextToken;
}

export type ListSyncJobsResponse = JsonObject;

/** Request body of ListSyncResources. */
export interface ListSyncResourcesRequest extends JsonObject {
  filters?: unknown[];
  maxResults?: MaxResults;
  nextToken?: NextToken;
}

export type ListSyncResourcesResponse = JsonObject;

/** Request body of ListTagsForResource. */
export interface ListTagsForResourceRequest extends JsonObject {
  resourceARN: TwinMakerArn;
  maxResults?: MaxResults;
  nextToken?: NextToken;
}

export type ListTagsForResourceResponse = JsonObject;

/** Request body of ListWorkspaces. */
export interface ListWorkspacesRequest extends JsonObject {
  maxResults?: MaxResults;
  nextToken?: NextToken;
}

export type ListWorkspacesResponse = JsonObject;

/** Request body of TagResource. */
export interface TagResourceRequest extends JsonObject {
  resourceARN: TwinMakerArn;
  tags: TagMap;
}

export type TagResourceResponse = JsonObject;

export type UntagResourceResponse = JsonObject;

/** Query parameters of UntagResource. */
export interface UntagResourceQuery {
  resourceARN: string;
  tagKeys: readonly string[];
}

/** Pagination query parameters shared by the list operations. */
export interface PaginationQuery {
  maxResults?: string;
  nextToken?: string;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/workspaces/{workspaceId}/entity-properties", operationId: "BatchPutPropertyValues" },
  { method: "POST", path: "/workspaces/{workspaceId}/component-types/{componentTypeId}", operationId: "CreateComponentType" },
  { method: "DELETE", path: "/workspaces/{workspaceId}/component-types/{componentTypeId}", operationId: "DeleteComponentType" },
  { method: "GET", path: "/workspaces/{workspaceId}/component-types/{componentTypeId}", operationId: "GetComponentType" },
  { method: "PUT", path: "/workspaces/{workspaceId}/component-types/{componentTypeId}", operationId: "UpdateComponentType" },
  { method: "POST", path: "/workspaces/{workspaceId}/entities", operationId: "CreateEntity" },
  { method: "POST", path: "/workspaces/{workspaceId}/scenes", operationId: "CreateScene" },
  { method: "POST", path: "/workspaces/{workspaceId}/sync-jobs/{syncSource}", operationId: "CreateSyncJob" },
  { method: "DELETE", path: "/workspaces/{workspaceId}/sync-jobs/{syncSource}", operationId: "DeleteSyncJob" },
  { method: "POST", path: "/workspaces/{workspaceId}", operationId: "CreateWorkspace" },
  { method: "DELETE", path: "/workspaces/{workspaceId}", operationId: "DeleteWorkspace" },
  { method: "GET", path: "/workspaces/{workspaceId}", operationId: "GetWorkspace" },
  { method: "PUT", path: "/workspaces/{workspaceId}", operationId: "UpdateWorkspace" },
  { method: "DELETE", path: "/workspaces/{workspaceId}/entities/{entityId}", operationId: "DeleteEntity" },
  { method: "GET", path: "/workspaces/{workspaceId}/entities/{entityId}", operationId: "GetEntity" },
  { method: "PUT", path: "/workspaces/{workspaceId}/entities/{entityId}", operationId: "UpdateEntity" },
  { method: "DELETE", path: "/workspaces/{workspaceId}/scenes/{sceneId}", operationId: "DeleteScene" },
  { method: "GET", path: "/workspaces/{workspaceId}/scenes/{sceneId}", operationId: "GetScene" },
  { method: "PUT", path: "/workspaces/{workspaceId}/scenes/{sceneId}", operationId: "UpdateScene" },
  { method: "POST", path: "/queries/execution", operationId: "ExecuteQuery" },
  { method: "GET", path: "/pricingplan", operationId: "GetPricingPlan" },
  { method: "POST", path: "/pricingplan", operationId: "UpdatePricingPlan" },
  { method: "POST", path: "/workspaces/{workspaceId}/entity-properties/value", operationId: "GetPropertyValue" },
  { method: "POST", path: "/workspaces/{workspaceId}/entity-properties/history", operationId: "GetPropertyValueHistory" },
  { method: "GET", path: "/sync-jobs/{syncSource}", operationId: "GetSyncJob" },
  { method: "POST", path: "/workspaces/{workspaceId}/component-types-list", operationId: "ListComponentTypes" },
  { method: "POST", path: "/workspaces/{workspaceId}/entities-list", operationId: "ListEntities" },
  { method: "POST", path: "/workspaces/{workspaceId}/scenes-list", operationId: "ListScenes" },
  { method: "POST", path: "/workspaces/{workspaceId}/sync-jobs-list", operationId: "ListSyncJobs" },
  { method: "POST", path: "/workspaces/{workspaceId}/sync-jobs/{syncSource}/resources-list", operationId: "ListSyncResources" },
  { method: "POST", path: "/tags-list", operationId: "ListTagsForResource" },
  { method: "POST", path: "/workspaces-list", operationId: "ListWorkspaces" },
  { method: "POST", path: "/tags", operationId: "TagResource" },
  { method: "DELETE", path: "/tags#resourceARN&tagKeys", operationId: "UntagResource" },
];

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** Percent-encodes one path parameter so it can never traverse the path. */
export function segment(value: string): string {
  if (value.length === 0) {
    throw new Error("path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin (SSRF guard).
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

/** Appends query parameters to `path`, keeping any fragment at the end. */
export function appendQuery(path: string, params: Record<string, QueryValue>): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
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
 * Parses an HTTP `Retry-After` header (delta-seconds or an HTTP date) into a
 * delay in milliseconds. Returns `null` when the header is absent or invalid.
 */
export function parseRetryAfter(value: string | null): number | null {
  if (value === null) {
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds)) {
    return seconds >= 0 ? seconds * 1000 : null;
  }
  const at = Date.parse(trimmed);
  if (Number.isNaN(at)) {
    return null;
  }
  return Math.max(0, at - Date.now());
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
  if (ms <= 0) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(
  attempt: number,
  baseDelayMs: number,
  retryAfterMs: number | null,
  capMs: number
): number {
  if (retryAfterMs !== null) {
    return Math.min(retryAfterMs, capMs);
  }
  return Math.min(baseDelayMs * 2 ** attempt, capMs);
}

/**
 * Client for AWS IoT TwinMaker.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff, OAuth token
 * refresh) live in one place so each endpoint method stays a thin, typed
 * wrapper.
 */
export class TwinMakerClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly maxRetryDelayMs: number;
  private readonly auth: TokenProvider | undefined;
  private readonly signal: AbortSignal | undefined;
  private refreshInFlight: Promise<string> | null = null;

  constructor(config: TwinMakerClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://iottwinmaker.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.maxRetryDelayMs = config.maxRetryDelayMs ?? DEFAULT_MAX_RETRY_DELAY_MS;
    this.auth = config.auth;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async currentToken(): Promise<string | null> {
    if (this.auth === undefined) {
      return null;
    }
    return this.auth.getToken();
  }

  /**
   * Single-flight refresh: concurrent 401s share one refresh call instead of
   * stampeding the identity provider.
   */
  private refreshTokenOnce(): Promise<string> {
    const auth = this.auth;
    if (auth === undefined) {
      return Promise.reject(new Error("no token provider configured"));
    }
    if (this.refreshInFlight === null) {
      const pending = auth.refreshToken().finally(() => {
        if (this.refreshInFlight === pending) {
          this.refreshInFlight = null;
        }
      });
      this.refreshInFlight = pending;
    }
    return this.refreshInFlight;
  }

  private async request<T>(
    method: string,
    operationId: string,
    path: string,
    body?: JsonObject,
    query?: Record<string, QueryValue>,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(query === undefined ? path : appendQuery(path, query));
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let attempt = 0;
    let refreshed = false;

    for (;;) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const token = await this.currentToken();
        if (token !== null && !headers.has("Authorization")) {
          headers.set("Authorization", `Bearer ${token}`);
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
        if (response.status === 401 && this.auth !== undefined && !refreshed) {
          refreshed = true;
          await this.refreshTokenOnce();
          continue;
        }
        const aborted = external?.aborted === true;
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries && !aborted) {
          const delay = backoffMs(
            attempt,
            50,
            parseRetryAfter(response.headers.get("Retry-After")),
            this.maxRetryDelayMs
          );
          attempt += 1;
          await sleep(delay);
          continue;
        }
        throw new TwinMakerApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof TwinMakerApiError) {
          throw error;
        }
        if (external?.aborted === true) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          const delay = backoffMs(attempt, 50, null, this.maxRetryDelayMs);
          attempt += 1;
          await sleep(delay);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
  }

  /** Sets values for multiple time series properties. */
  batchPutPropertyValues(
    workspaceId: string,
    body: BatchPutPropertyValuesRequest,
    options?: RequestOptions
  ): Promise<BatchPutPropertyValuesResponse> {
    return this.request(
      "POST",
      "BatchPutPropertyValues",
      `/workspaces/${segment(workspaceId)}/entity-properties`,
      body,
      undefined,
      options
    );
  }

  /** Creates a component type. */
  createComponentType(
    workspaceId: string,
    componentTypeId: string,
    body: ComponentTypeBody,
    options?: RequestOptions
  ): Promise<CreateComponentTypeResponse> {
    return this.request(
      "POST",
      "CreateComponentType",
      `/workspaces/${segment(workspaceId)}/component-types/${segment(componentTypeId)}`,
      body,
      undefined,
      options
    );
  }

  /** Deletes a component type. */
  deleteComponentType(
    workspaceId: string,
    componentTypeId: string,
    options?: RequestOptions
  ): Promise<DeleteComponentTypeResponse> {
    return this.request(
      "DELETE",
      "DeleteComponentType",
      `/workspaces/${segment(workspaceId)}/component-types/${segment(componentTypeId)}`,
      undefined,
      undefined,
      options
    );
  }

  /** Retrieves information about a component type. */
  getComponentType(
    workspaceId: string,
    componentTypeId: string,
    options?: RequestOptions
  ): Promise<GetComponentTypeResponse> {
    return this.request(
      "GET",
      "GetComponentType",
      `/workspaces/${segment(workspaceId)}/component-types/${segment(componentTypeId)}`,
      undefined,
      undefined,
      options
    );
  }

  /** Updates information in a component type. */
  updateComponentType(
    workspaceId: string,
    componentTypeId: string,
    body: ComponentTypeBody,
    options?: RequestOptions
  ): Promise<UpdateComponentTypeResponse> {
    return this.request(
      "PUT",
      "UpdateComponentType",
      `/workspaces/${segment(workspaceId)}/component-types/${segment(componentTypeId)}`,
      body,
      undefined,
      options
    );
  }

  /** Creates an entity. */
  createEntity(
    workspaceId: string,
    body: CreateEntityRequest,
    options?: RequestOptions
  ): Promise<CreateEntityResponse> {
    return this.request(
      "POST",
      "CreateEntity",
      `/workspaces/${segment(workspaceId)}/entities`,
      body,
      undefined,
      options
    );
  }

  /** Creates a scene. */
  createScene(
    workspaceId: string,
    body: CreateSceneRequest,
    options?: RequestOptions
  ): Promise<CreateSceneResponse> {
    return this.request(
      "POST",
      "CreateScene",
      `/workspaces/${segment(workspaceId)}/scenes`,
      body,
      undefined,
      options
    );
  }

  /** Creates a SyncJob. */
  createSyncJob(
    workspaceId: string,
    syncSource: string,
    body: CreateSyncJobRequest,
    options?: RequestOptions
  ): Promise<CreateSyncJobResponse> {
    return this.request(
      "POST",
      "CreateSyncJob",
      `/workspaces/${segment(workspaceId)}/sync-jobs/${segment(syncSource)}`,
      body,
      undefined,
      options
    );
  }

  /** Deletes a SyncJob. */
  deleteSyncJob(
    workspaceId: string,
    syncSource: string,
    options?: RequestOptions
  ): Promise<DeleteSyncJobResponse> {
    return this.request(
      "DELETE",
      "DeleteSyncJob",
      `/workspaces/${segment(workspaceId)}/sync-jobs/${segment(syncSource)}`,
      undefined,
      undefined,
      options
    );
  }

  /** Creates a workspace. */
  createWorkspace(
    workspaceId: string,
    body: CreateWorkspaceRequest,
    options?: RequestOptions
  ): Promise<CreateWorkspaceResponse> {
    return this.request(
      "POST",
      "CreateWorkspace",
      `/workspaces/${segment(workspaceId)}`,
      body,
      undefined,
      options
    );
  }

  /** Deletes a workspace. */
  deleteWorkspace(workspaceId: string, options?: RequestOptions): Promise<DeleteWorkspaceResponse> {
    return this.request(
      "DELETE",
      "DeleteWorkspace",
      `/workspaces/${segment(workspaceId)}`,
      undefined,
      undefined,
      options
    );
  }

  /** Retrieves information about a workspace. */
  getWorkspace(workspaceId: string, options?: RequestOptions): Promise<GetWorkspaceResponse> {
    return this.request(
      "GET",
      "GetWorkspace",
      `/workspaces/${segment(workspaceId)}`,
      undefined,
      undefined,
      options
    );
  }

  /** Updates a workspace. */
  updateWorkspace(
    workspaceId: string,
    body: UpdateWorkspaceRequest,
    options?: RequestOptions
  ): Promise<UpdateWorkspaceResponse> {
    return this.request(
      "PUT",
      "UpdateWorkspace",
      `/workspaces/${segment(workspaceId)}`,
      body,
      undefined,
      options
    );
  }

  /** Deletes an entity. */
  deleteEntity(
    workspaceId: string,
    entityId: string,
    query?: { isRecursive?: boolean },
    options?: RequestOptions
  ): Promise<DeleteEntityResponse> {
    return this.request(
      "DELETE",
      "DeleteEntity",
      `/workspaces/${segment(workspaceId)}/entities/${segment(entityId)}`,
      undefined,
      { isRecursive: query?.isRecursive },
      options
    );
  }

  /** Retrieves information about an entity. */
  getEntity(
    workspaceId: string,
    entityId: string,
    options?: RequestOptions
  ): Promise<GetEntityResponse> {
    return this.request(
      "GET",
      "GetEntity",
      `/workspaces/${segment(workspaceId)}/entities/${segment(entityId)}`,
      undefined,
      undefined,
      options
    );
  }

  /** Updates an entity. */
  updateEntity(
    workspaceId: string,
    entityId: string,
    body: UpdateEntityRequest,
    options?: RequestOptions
  ): Promise<UpdateEntityResponse> {
    return this.request(
      "PUT",
      "UpdateEntity",
      `/workspaces/${segment(workspaceId)}/entities/${segment(entityId)}`,
      body,
      undefined,
      options
    );
  }

  /** Deletes a scene. */
  deleteScene(
    workspaceId: string,
    sceneId: string,
    options?: RequestOptions
  ): Promise<DeleteSceneResponse> {
    return this.request(
      "DELETE",
      "DeleteScene",
      `/workspaces/${segment(workspaceId)}/scenes/${segment(sceneId)}`,
      undefined,
      undefined,
      options
    );
  }

  /** Retrieves information about a scene. */
  getScene(workspaceId: string, sceneId: string, options?: RequestOptions): Promise<GetSceneResponse> {
    return this.request(
      "GET",
      "GetScene",
      `/workspaces/${segment(workspaceId)}/scenes/${segment(sceneId)}`,
      undefined,
      undefined,
      options
    );
  }

  /** Updates a scene. */
  updateScene(
    workspaceId: string,
    sceneId: string,
    body: UpdateSceneRequest,
    options?: RequestOptions
  ): Promise<UpdateSceneResponse> {
    return this.request(
      "PUT",
      "UpdateScene",
      `/workspaces/${segment(workspaceId)}/scenes/${segment(sceneId)}`,
      body,
      undefined,
      options
    );
  }

  /** Runs a query against the knowledge graph of entities. */
  executeQuery(
    body: ExecuteQueryRequest,
    query?: PaginationQuery,
    options?: RequestOptions
  ): Promise<ExecuteQueryResponse> {
    return this.request(
      "POST",
      "ExecuteQuery",
      "/queries/execution",
      body,
      { maxResults: query?.maxResults, nextToken: query?.nextToken },
      options
    );
  }

  /** Gets the pricing plan. */
  getPricingPlan(options?: RequestOptions): Promise<GetPricingPlanResponse> {
    return this.request("GET", "GetPricingPlan", "/pricingplan", undefined, undefined, options);
  }

  /** Updates the pricing plan. */
  updatePricingPlan(
    body: UpdatePricingPlanRequest,
    options?: RequestOptions
  ): Promise<UpdatePricingPlanResponse> {
    return this.request("POST", "UpdatePricingPlan", "/pricingplan", body, undefined, options);
  }

  /** Gets property values for a component, component type, entity or workspace. */
  getPropertyValue(
    workspaceId: string,
    body: GetPropertyValueRequest,
    query?: PaginationQuery,
    options?: RequestOptions
  ): Promise<GetPropertyValueResponse> {
    return this.request(
      "POST",
      "GetPropertyValue",
      `/workspaces/${segment(workspaceId)}/entity-properties/value`,
      body,
      { maxResults: query?.maxResults, nextToken: query?.nextToken },
      options
    );
  }

  /** Retrieves the history of a time series property value. */
  getPropertyValueHistory(
    workspaceId: string,
    body: GetPropertyValueHistoryRequest,
    query?: PaginationQuery,
    options?: RequestOptions
  ): Promise<GetPropertyValueHistoryResponse> {
    return this.request(
      "POST",
      "GetPropertyValueHistory",
      `/workspaces/${segment(workspaceId)}/entity-properties/history`,
      body,
      { maxResults: query?.maxResults, nextToken: query?.nextToken },
      options
    );
  }

  /** Gets a SyncJob. */
  getSyncJob(
    syncSource: string,
    query?: { workspace?: string },
    options?: RequestOptions
  ): Promise<GetSyncJobResponse> {
    return this.request(
      "GET",
      "GetSyncJob",
      `/sync-jobs/${segment(syncSource)}`,
      undefined,
      { workspace: query?.workspace },
      options
    );
  }

  /** Lists all component types in a workspace. */
  listComponentTypes(
    workspaceId: string,
    body: ListComponentTypesRequest = {},
    query?: PaginationQuery,
    options?: RequestOptions
  ): Promise<ListComponentTypesResponse> {
    return this.request(
      "POST",
      "ListComponentTypes",
      `/workspaces/${segment(workspaceId)}/component-types-list`,
      body,
      { maxResults: query?.maxResults, nextToken: query?.nextToken },
      options
    );
  }

  /** Lists all entities in a workspace. */
  listEntities(
    workspaceId: string,
    body: ListEntitiesRequest = {},
    query?: PaginationQuery,
    options?: RequestOptions
  ): Promise<ListEntitiesResponse> {
    return this.request(
      "POST",
      "ListEntities",
      `/workspaces/${segment(workspaceId)}/entities-list`,
      body,
      { maxResults: query?.maxResults, nextToken: query?.nextToken },
      options
    );
  }

  /** Lists all scenes in a workspace. */
  listScenes(
    workspaceId: string,
    body: ListScenesRequest = {},
    query?: PaginationQuery,
    options?: RequestOptions
  ): Promise<ListScenesResponse> {
    return this.request(
      "POST",
      "ListScenes",
      `/workspaces/${segment(workspaceId)}/scenes-list`,
      body,
      { maxResults: query?.maxResults, nextToken: query?.nextToken },
      options
    );
  }

  /** Lists all SyncJobs in a workspace. */
  listSyncJobs(
    workspaceId: string,
    body: ListSyncJobsRequest = {},
    query?: PaginationQuery,
    options?: RequestOptions
  ): Promise<ListSyncJobsResponse> {
    return this.request(
      "POST",
      "ListSyncJobs",
      `/workspaces/${segment(workspaceId)}/sync-jobs-list`,
      body,
      { maxResults: query?.maxResults, nextToken: query?.nextToken },
      options
    );
  }

  /** Lists the sync resources of a SyncJob. */
  listSyncResources(
    workspaceId: string,
    syncSource: string,
    body: ListSyncResourcesRequest = {},
    query?: PaginationQuery,
    options?: RequestOptions
  ): Promise<ListSyncResourcesResponse> {
    return this.request(
      "POST",
      "ListSyncResources",
      `/workspaces/${segment(workspaceId)}/sync-jobs/${segment(syncSource)}/resources-list`,
      body,
      { maxResults: query?.maxResults, nextToken: query?.nextToken },
      options
    );
  }

  /** Lists all tags associated with a resource. */
  listTagsForResource(
    body: ListTagsForResourceRequest,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.request("POST", "ListTagsForResource", "/tags-list", body, undefined, options);
  }

  /** Retrieves information about workspaces in the current account. */
  listWorkspaces(
    body: ListWorkspacesRequest = {},
    query?: PaginationQuery,
    options?: RequestOptions
  ): Promise<ListWorkspacesResponse> {
    return this.request(
      "POST",
      "ListWorkspaces",
      "/workspaces-list",
      body,
      { maxResults: query?.maxResults, nextToken: query?.nextToken },
      options
    );
  }

  /** Adds tags to a resource. */
  tagResource(body: TagResourceRequest, options?: RequestOptions): Promise<TagResourceResponse> {
    return this.request("POST", "TagResource", "/tags", body, undefined, options);
  }

  /** Removes tags from a resource. */
  untagResource(
    query: UntagResourceQuery,
    options?: RequestOptions
  ): Promise<UntagResourceResponse> {
    return this.request(
      "DELETE",
      "UntagResource",
      "/tags#resourceARN&tagKeys",
      undefined,
      { resourceARN: query.resourceARN, tagKeys: query.tagKeys },
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: TwinMakerClientConfig = {}): TwinMakerClient {
  return new TwinMakerClient(config);
}
