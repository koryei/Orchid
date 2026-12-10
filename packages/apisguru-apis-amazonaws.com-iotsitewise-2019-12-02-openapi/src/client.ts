/**
 * Zero-dependency TypeScript SDK for the AWS IoT SiteWise API (2019-12-02).
 *
 * Only Web Standards are used at runtime: fetch, URL, URLSearchParams, Headers
 * and AbortController. Transport concerns (same-origin resolution, header
 * hygiene, timeouts, abort signals, retry with backoff) live in one place, so
 * every operation is a thin typed wrapper over one shared request function.
 */
import { buildUrl, encodePathParam, type QueryParams } from "./url";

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

/** Configuration for {@link IoTSiteWiseClient}. */
export interface IoTSiteWiseClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class IoTSiteWiseApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "IoTSiteWiseApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://iotsitewise.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Some operations in this API return no body at all. */
export interface EmptyResponse {
  [key: string]: unknown;
}

interface CallOptions {
  pathParams?: Record<string, string | number | boolean | undefined>;
  query?: QueryParams;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/assets/{assetId}/associate", operationId: "AssociateAssets" },
  {
    method: "POST",
    path: "/timeseries/associate/#alias&assetId&propertyId",
    operationId: "AssociateTimeSeriesToAssetProperty",
  },
  { method: "POST", path: "/projects/{projectId}/assets/associate", operationId: "BatchAssociateProjectAssets" },
  {
    method: "POST",
    path: "/projects/{projectId}/assets/disassociate",
    operationId: "BatchDisassociateProjectAssets",
  },
  { method: "POST", path: "/properties/batch/aggregates", operationId: "BatchGetAssetPropertyAggregates" },
  { method: "POST", path: "/properties/batch/latest", operationId: "BatchGetAssetPropertyValue" },
  { method: "POST", path: "/properties/batch/history", operationId: "BatchGetAssetPropertyValueHistory" },
  { method: "POST", path: "/properties", operationId: "BatchPutAssetPropertyValue" },
  { method: "POST", path: "/access-policies", operationId: "CreateAccessPolicy" },
  { method: "GET", path: "/access-policies", operationId: "ListAccessPolicies" },
  { method: "POST", path: "/assets", operationId: "CreateAsset" },
  { method: "GET", path: "/assets", operationId: "ListAssets" },
  { method: "POST", path: "/asset-models", operationId: "CreateAssetModel" },
  { method: "GET", path: "/asset-models", operationId: "ListAssetModels" },
  { method: "POST", path: "/jobs", operationId: "CreateBulkImportJob" },
  { method: "GET", path: "/jobs", operationId: "ListBulkImportJobs" },
  { method: "POST", path: "/dashboards", operationId: "CreateDashboard" },
  { method: "POST", path: "/20200301/gateways", operationId: "CreateGateway" },
  { method: "GET", path: "/20200301/gateways", operationId: "ListGateways" },
  { method: "POST", path: "/portals", operationId: "CreatePortal" },
  { method: "GET", path: "/portals", operationId: "ListPortals" },
  { method: "POST", path: "/projects", operationId: "CreateProject" },
  { method: "DELETE", path: "/access-policies/{accessPolicyId}", operationId: "DeleteAccessPolicy" },
  { method: "GET", path: "/access-policies/{accessPolicyId}", operationId: "DescribeAccessPolicy" },
  { method: "PUT", path: "/access-policies/{accessPolicyId}", operationId: "UpdateAccessPolicy" },
  { method: "DELETE", path: "/assets/{assetId}", operationId: "DeleteAsset" },
  { method: "GET", path: "/assets/{assetId}", operationId: "DescribeAsset" },
  { method: "PUT", path: "/assets/{assetId}", operationId: "UpdateAsset" },
  { method: "DELETE", path: "/asset-models/{assetModelId}", operationId: "DeleteAssetModel" },
  { method: "GET", path: "/asset-models/{assetModelId}", operationId: "DescribeAssetModel" },
  { method: "PUT", path: "/asset-models/{assetModelId}", operationId: "UpdateAssetModel" },
  { method: "DELETE", path: "/dashboards/{dashboardId}", operationId: "DeleteDashboard" },
  { method: "GET", path: "/dashboards/{dashboardId}", operationId: "DescribeDashboard" },
  { method: "PUT", path: "/dashboards/{dashboardId}", operationId: "UpdateDashboard" },
  { method: "DELETE", path: "/20200301/gateways/{gatewayId}", operationId: "DeleteGateway" },
  { method: "GET", path: "/20200301/gateways/{gatewayId}", operationId: "DescribeGateway" },
  { method: "PUT", path: "/20200301/gateways/{gatewayId}", operationId: "UpdateGateway" },
  { method: "DELETE", path: "/portals/{portalId}", operationId: "DeletePortal" },
  { method: "GET", path: "/portals/{portalId}", operationId: "DescribePortal" },
  { method: "PUT", path: "/portals/{portalId}", operationId: "UpdatePortal" },
  { method: "DELETE", path: "/projects/{projectId}", operationId: "DeleteProject" },
  { method: "GET", path: "/projects/{projectId}", operationId: "DescribeProject" },
  { method: "PUT", path: "/projects/{projectId}", operationId: "UpdateProject" },
  { method: "POST", path: "/timeseries/delete/", operationId: "DeleteTimeSeries" },
  {
    method: "GET",
    path: "/assets/{assetId}/properties/{propertyId}",
    operationId: "DescribeAssetProperty",
  },
  {
    method: "PUT",
    path: "/assets/{assetId}/properties/{propertyId}",
    operationId: "UpdateAssetProperty",
  },
  { method: "GET", path: "/jobs/{jobId}", operationId: "DescribeBulkImportJob" },
  {
    method: "GET",
    path: "/configuration/account/encryption",
    operationId: "DescribeDefaultEncryptionConfiguration",
  },
  {
    method: "POST",
    path: "/configuration/account/encryption",
    operationId: "PutDefaultEncryptionConfiguration",
  },
  {
    method: "GET",
    path: "/20200301/gateways/{gatewayId}/capability/{capabilityNamespace}",
    operationId: "DescribeGatewayCapabilityConfiguration",
  },
  { method: "GET", path: "/logging", operationId: "DescribeLoggingOptions" },
  { method: "PUT", path: "/logging", operationId: "PutLoggingOptions" },
  { method: "GET", path: "/configuration/account/storage", operationId: "DescribeStorageConfiguration" },
  { method: "POST", path: "/configuration/account/storage", operationId: "PutStorageConfiguration" },
  { method: "GET", path: "/timeseries/describe/", operationId: "DescribeTimeSeries" },
  { method: "POST", path: "/assets/{assetId}/disassociate", operationId: "DisassociateAssets" },
  {
    method: "POST",
    path: "/timeseries/disassociate/#alias&assetId&propertyId",
    operationId: "DisassociateTimeSeriesFromAssetProperty",
  },
  {
    method: "GET",
    path: "/properties/aggregates#aggregateTypes&resolution&startDate&endDate",
    operationId: "GetAssetPropertyAggregates",
  },
  { method: "GET", path: "/properties/latest", operationId: "GetAssetPropertyValue" },
  { method: "GET", path: "/properties/history", operationId: "GetAssetPropertyValueHistory" },
  {
    method: "GET",
    path: "/properties/interpolated#startTimeInSeconds&endTimeInSeconds&quality&intervalInSeconds&type",
    operationId: "GetInterpolatedAssetPropertyValues",
  },
  {
    method: "GET",
    path: "/asset-models/{assetModelId}/properties",
    operationId: "ListAssetModelProperties",
  },
  { method: "GET", path: "/assets/{assetId}/properties", operationId: "ListAssetProperties" },
  {
    method: "GET",
    path: "/assets/{assetId}/assetRelationships#traversalType",
    operationId: "ListAssetRelationships",
  },
  { method: "GET", path: "/assets/{assetId}/hierarchies", operationId: "ListAssociatedAssets" },
  { method: "GET", path: "/dashboards#projectId", operationId: "ListDashboards" },
  { method: "GET", path: "/projects/{projectId}/assets", operationId: "ListProjectAssets" },
  { method: "GET", path: "/projects#portalId", operationId: "ListProjects" },
  { method: "GET", path: "/tags#resourceArn", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags#resourceArn", operationId: "TagResource" },
  { method: "GET", path: "/timeseries/", operationId: "ListTimeSeries" },
  { method: "DELETE", path: "/tags#resourceArn&tagKeys", operationId: "UntagResource" },
  {
    method: "POST",
    path: "/20200301/gateways/{gatewayId}/capability",
    operationId: "UpdateGatewayCapabilityConfiguration",
  },
];

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return {};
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
 * Client for the AWS IoT SiteWise API.
 *
 * Every endpoint method funnels into {@link IoTSiteWiseClient.request}, which
 * handles URL construction, retries, timeouts and error mapping exactly once.
 */
export class IoTSiteWiseClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: IoTSiteWiseClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://iotsitewise.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;
    this.signal = config.signal;
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    return buildUrl(this.baseUrl, path, query);
  }

  private async request<T>(
    method: string,
    operationId: string,
    template: string,
    options: CallOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(template, { ...options.query, ...options.pathParams });
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      if (external?.aborted === true) {
        controller.abort();
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          if (/[\r\n]/.test(value)) {
            throw new Error(`Invalid CRLF sequence in header ${key}`);
          }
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
          await sleep(backoffMs(attempt, this.baseDelayMs, response.headers.get("Retry-After")));
          continue;
        }
        throw new IoTSiteWiseApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof IoTSiteWiseApiError && !RETRYABLE_STATUS.has(error.status)) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, this.baseDelayMs, null));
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

  private call<T>(
    method: string,
    operationId: string,
    template: string,
    input: {
      path?: Record<string, string | number | boolean | undefined>;
      query?: QueryParams;
      body?: unknown;
      headers?: Record<string, string>;
    },
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>(method, operationId, template, {
      pathParams: input.path,
      query: input.query,
      body: input.body,
      headers: { ...input.headers, ...options?.headers },
      signal: options?.signal,
    });
  }

  /** Associates a child asset with a parent asset through a hierarchy. */
  associateAssets(
    input: {
      assetId: string;
      hierarchyId: string;
      childAssetId: string;
      clientToken?: string;
    },
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    const { assetId, ...body } = input;
    return this.call<EmptyResponse>(
      "POST",
      "AssociateAssets",
      "/assets/{assetId}/associate",
      { path: { assetId }, body },
      options
    );
  }

  /** Associates a time series with an asset property. */
  associateTimeSeriesToAssetProperty(
    input: { alias: string; assetId: string; propertyId: string; clientToken?: string },
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    const { alias, assetId, propertyId, clientToken } = input;
    return this.call<EmptyResponse>(
      "POST",
      "AssociateTimeSeriesToAssetProperty",
      "/timeseries/associate/#alias&assetId&propertyId",
      {
        path: { alias, assetId, propertyId },
        body: clientToken === undefined ? undefined : { clientToken },
      },
      options
    );
  }

  /** Associates a group of assets with an IoT SiteWise Monitor project. */
  batchAssociateProjectAssets(
    input: { projectId: string; assetIds: string[]; clientToken?: string },
    options?: RequestOptions
  ): Promise<JsonObject> {
    const { projectId, ...body } = input;
    return this.call<JsonObject>(
      "POST",
      "BatchAssociateProjectAssets",
      "/projects/{projectId}/assets/associate",
      { path: { projectId }, body },
      options
    );
  }

  /** Disassociates a group of assets from an IoT SiteWise Monitor project. */
  batchDisassociateProjectAssets(
    input: { projectId: string; assetIds: string[]; clientToken?: string },
    options?: RequestOptions
  ): Promise<JsonObject> {
    const { projectId, ...body } = input;
    return this.call<JsonObject>(
      "POST",
      "BatchDisassociateProjectAssets",
      "/projects/{projectId}/assets/disassociate",
      { path: { projectId }, body },
      options
    );
  }

  /** Gets aggregated values for one or more asset properties. */
  batchGetAssetPropertyAggregates(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>(
      "POST",
      "BatchGetAssetPropertyAggregates",
      "/properties/batch/aggregates",
      { body: input },
      options
    );
  }

  /** Gets the current value for one or more asset properties. */
  batchGetAssetPropertyValue(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>(
      "POST",
      "BatchGetAssetPropertyValue",
      "/properties/batch/latest",
      { body: input },
      options
    );
  }

  /** Gets the historical values for one or more asset properties. */
  batchGetAssetPropertyValueHistory(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>(
      "POST",
      "BatchGetAssetPropertyValueHistory",
      "/properties/batch/history",
      { body: input },
      options
    );
  }

  /** Sends a list of asset property values to IoT SiteWise. */
  batchPutAssetPropertyValue(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "BatchPutAssetPropertyValue", "/properties", { body: input }, options);
  }

  /** Creates an access policy granting an identity access to a resource. */
  createAccessPolicy(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "CreateAccessPolicy", "/access-policies", { body: input }, options);
  }

  /** Lists access policies for an identity or a Monitor resource. */
  listAccessPolicies(input: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "ListAccessPolicies", "/access-policies", { query: input }, options);
  }

  /** Creates an asset from an existing asset model. */
  createAsset(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "CreateAsset", "/assets", { body: input }, options);
  }

  /** Lists asset summaries, optionally filtered by asset model. */
  listAssets(input: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "ListAssets", "/assets", { query: input }, options);
  }

  /** Creates an asset model from property and hierarchy definitions. */
  createAssetModel(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "CreateAssetModel", "/asset-models", { body: input }, options);
  }

  /** Lists summaries of all asset models. */
  listAssetModels(input: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "ListAssetModels", "/asset-models", { query: input }, options);
  }

  /** Defines a job that ingests data from Amazon S3. */
  createBulkImportJob(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "CreateBulkImportJob", "/jobs", { body: input }, options);
  }

  /** Lists bulk import job requests. */
  listBulkImportJobs(input: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "ListBulkImportJobs", "/jobs", { query: input }, options);
  }

  /** Creates a dashboard in a Monitor project. */
  createDashboard(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "CreateDashboard", "/dashboards", { body: input }, options);
  }

  /** Creates a gateway that delivers industrial data streams. */
  createGateway(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "CreateGateway", "/20200301/gateways", { body: input }, options);
  }

  /** Lists gateways. */
  listGateways(input: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "ListGateways", "/20200301/gateways", { query: input }, options);
  }

  /** Creates a portal that can contain projects and dashboards. */
  createPortal(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "CreatePortal", "/portals", { body: input }, options);
  }

  /** Lists Monitor portals. */
  listPortals(input: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "ListPortals", "/portals", { query: input }, options);
  }

  /** Creates a project in the specified portal. */
  createProject(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "CreateProject", "/projects", { body: input }, options);
  }

  /** Deletes an access policy. */
  deleteAccessPolicy(
    input: { accessPolicyId: string; clientToken?: string },
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    const { accessPolicyId, ...query } = input;
    return this.call<EmptyResponse>(
      "DELETE",
      "DeleteAccessPolicy",
      "/access-policies/{accessPolicyId}",
      { path: { accessPolicyId }, query },
      options
    );
  }

  /** Describes an access policy. */
  describeAccessPolicy(input: { accessPolicyId: string }, options?: RequestOptions): Promise<JsonObject> {
    const { accessPolicyId } = input;
    return this.call<JsonObject>(
      "GET",
      "DescribeAccessPolicy",
      "/access-policies/{accessPolicyId}",
      { path: { accessPolicyId } },
      options
    );
  }

  /** Updates an existing access policy. */
  updateAccessPolicy(input: JsonObject & { accessPolicyId: string }, options?: RequestOptions): Promise<JsonObject> {
    const { accessPolicyId, ...body } = input;
    return this.call<JsonObject>(
      "PUT",
      "UpdateAccessPolicy",
      "/access-policies/{accessPolicyId}",
      { path: { accessPolicyId }, body },
      options
    );
  }

  /** Deletes an asset. */
  deleteAsset(input: { assetId: string; clientToken?: string }, options?: RequestOptions): Promise<JsonObject> {
    const { assetId, ...query } = input;
    return this.call<JsonObject>("DELETE", "DeleteAsset", "/assets/{assetId}", { path: { assetId }, query }, options);
  }

  /** Describes an asset. */
  describeAsset(
    input: { assetId: string; excludeProperties?: boolean },
    options?: RequestOptions
  ): Promise<JsonObject> {
    const { assetId, ...query } = input;
    return this.call<JsonObject>("GET", "DescribeAsset", "/assets/{assetId}", { path: { assetId }, query }, options);
  }

  /** Updates an asset's name and description. */
  updateAsset(input: JsonObject & { assetId: string }, options?: RequestOptions): Promise<JsonObject> {
    const { assetId, ...body } = input;
    return this.call<JsonObject>("PUT", "UpdateAsset", "/assets/{assetId}", { path: { assetId }, body }, options);
  }

  /** Deletes an asset model. */
  deleteAssetModel(
    input: { assetModelId: string; clientToken?: string },
    options?: RequestOptions
  ): Promise<JsonObject> {
    const { assetModelId, ...query } = input;
    return this.call<JsonObject>(
      "DELETE",
      "DeleteAssetModel",
      "/asset-models/{assetModelId}",
      { path: { assetModelId }, query },
      options
    );
  }

  /** Describes an asset model. */
  describeAssetModel(
    input: { assetModelId: string; excludeProperties?: boolean },
    options?: RequestOptions
  ): Promise<JsonObject> {
    const { assetModelId, ...query } = input;
    return this.call<JsonObject>(
      "GET",
      "DescribeAssetModel",
      "/asset-models/{assetModelId}",
      { path: { assetModelId }, query },
      options
    );
  }

  /** Updates an asset model and all assets created from it. */
  updateAssetModel(input: JsonObject & { assetModelId: string }, options?: RequestOptions): Promise<JsonObject> {
    const { assetModelId, ...body } = input;
    return this.call<JsonObject>(
      "PUT",
      "UpdateAssetModel",
      "/asset-models/{assetModelId}",
      { path: { assetModelId }, body },
      options
    );
  }

  /** Deletes a dashboard. */
  deleteDashboard(
    input: { dashboardId: string; clientToken?: string },
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    const { dashboardId, ...query } = input;
    return this.call<EmptyResponse>(
      "DELETE",
      "DeleteDashboard",
      "/dashboards/{dashboardId}",
      { path: { dashboardId }, query },
      options
    );
  }

  /** Describes a dashboard. */
  describeDashboard(input: { dashboardId: string }, options?: RequestOptions): Promise<JsonObject> {
    const { dashboardId } = input;
    return this.call<JsonObject>(
      "GET",
      "DescribeDashboard",
      "/dashboards/{dashboardId}",
      { path: { dashboardId } },
      options
    );
  }

  /** Updates a Monitor dashboard. */
  updateDashboard(input: JsonObject & { dashboardId: string }, options?: RequestOptions): Promise<JsonObject> {
    const { dashboardId, ...body } = input;
    return this.call<JsonObject>(
      "PUT",
      "UpdateDashboard",
      "/dashboards/{dashboardId}",
      { path: { dashboardId }, body },
      options
    );
  }

  /** Deletes a gateway. */
  deleteGateway(input: { gatewayId: string }, options?: RequestOptions): Promise<EmptyResponse> {
    const { gatewayId } = input;
    return this.call<EmptyResponse>(
      "DELETE",
      "DeleteGateway",
      "/20200301/gateways/{gatewayId}",
      { path: { gatewayId } },
      options
    );
  }

  /** Describes a gateway. */
  describeGateway(input: { gatewayId: string }, options?: RequestOptions): Promise<JsonObject> {
    const { gatewayId } = input;
    return this.call<JsonObject>(
      "GET",
      "DescribeGateway",
      "/20200301/gateways/{gatewayId}",
      { path: { gatewayId } },
      options
    );
  }

  /** Updates a gateway's name. */
  updateGateway(
    input: { gatewayId: string; gatewayName: string },
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    const { gatewayId, ...body } = input;
    return this.call<EmptyResponse>(
      "PUT",
      "UpdateGateway",
      "/20200301/gateways/{gatewayId}",
      { path: { gatewayId }, body },
      options
    );
  }

  /** Deletes a portal. */
  deletePortal(input: { portalId: string; clientToken?: string }, options?: RequestOptions): Promise<JsonObject> {
    const { portalId, ...query } = input;
    return this.call<JsonObject>(
      "DELETE",
      "DeletePortal",
      "/portals/{portalId}",
      { path: { portalId }, query },
      options
    );
  }

  /** Describes a portal. */
  describePortal(input: { portalId: string }, options?: RequestOptions): Promise<JsonObject> {
    const { portalId } = input;
    return this.call<JsonObject>("GET", "DescribePortal", "/portals/{portalId}", { path: { portalId } }, options);
  }

  /** Updates a Monitor portal. */
  updatePortal(input: JsonObject & { portalId: string }, options?: RequestOptions): Promise<JsonObject> {
    const { portalId, ...body } = input;
    return this.call<JsonObject>("PUT", "UpdatePortal", "/portals/{portalId}", { path: { portalId }, body }, options);
  }

  /** Deletes a project. */
  deleteProject(
    input: { projectId: string; clientToken?: string },
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    const { projectId, ...query } = input;
    return this.call<EmptyResponse>(
      "DELETE",
      "DeleteProject",
      "/projects/{projectId}",
      { path: { projectId }, query },
      options
    );
  }

  /** Describes a project. */
  describeProject(input: { projectId: string }, options?: RequestOptions): Promise<JsonObject> {
    const { projectId } = input;
    return this.call<JsonObject>("GET", "DescribeProject", "/projects/{projectId}", { path: { projectId } }, options);
  }

  /** Updates a Monitor project. */
  updateProject(input: JsonObject & { projectId: string }, options?: RequestOptions): Promise<JsonObject> {
    const { projectId, ...body } = input;
    return this.call<JsonObject>("PUT", "UpdateProject", "/projects/{projectId}", { path: { projectId }, body }, options);
  }

  /** Deletes a time series (data stream). */
  deleteTimeSeries(
    input: { alias?: string; assetId?: string; propertyId?: string; clientToken?: string } = {},
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    const { clientToken, ...query } = input;
    return this.call<EmptyResponse>(
      "POST",
      "DeleteTimeSeries",
      "/timeseries/delete/",
      { query, body: clientToken === undefined ? undefined : { clientToken } },
      options
    );
  }

  /** Describes one asset property. */
  describeAssetProperty(
    input: { assetId: string; propertyId: string },
    options?: RequestOptions
  ): Promise<JsonObject> {
    const { assetId, propertyId } = input;
    return this.call<JsonObject>(
      "GET",
      "DescribeAssetProperty",
      "/assets/{assetId}/properties/{propertyId}",
      { path: { assetId, propertyId } },
      options
    );
  }

  /** Updates an asset property's alias and notification state. */
  updateAssetProperty(
    input: JsonObject & { assetId: string; propertyId: string },
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    const { assetId, propertyId, ...body } = input;
    return this.call<EmptyResponse>(
      "PUT",
      "UpdateAssetProperty",
      "/assets/{assetId}/properties/{propertyId}",
      { path: { assetId, propertyId }, body },
      options
    );
  }

  /** Describes a bulk import job. */
  describeBulkImportJob(input: { jobId: string }, options?: RequestOptions): Promise<JsonObject> {
    const { jobId } = input;
    return this.call<JsonObject>("GET", "DescribeBulkImportJob", "/jobs/{jobId}", { path: { jobId } }, options);
  }

  /** Describes the default encryption configuration of the account. */
  describeDefaultEncryptionConfiguration(options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      "DescribeDefaultEncryptionConfiguration",
      "/configuration/account/encryption",
      {},
      options
    );
  }

  /** Sets the default encryption configuration of the account. */
  putDefaultEncryptionConfiguration(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>(
      "POST",
      "PutDefaultEncryptionConfiguration",
      "/configuration/account/encryption",
      { body: input },
      options
    );
  }

  /** Describes one gateway capability configuration. */
  describeGatewayCapabilityConfiguration(
    input: { gatewayId: string; capabilityNamespace: string },
    options?: RequestOptions
  ): Promise<JsonObject> {
    const { gatewayId, capabilityNamespace } = input;
    return this.call<JsonObject>(
      "GET",
      "DescribeGatewayCapabilityConfiguration",
      "/20200301/gateways/{gatewayId}/capability/{capabilityNamespace}",
      { path: { gatewayId, capabilityNamespace } },
      options
    );
  }

  /** Describes the current logging options. */
  describeLoggingOptions(options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "DescribeLoggingOptions", "/logging", {}, options);
  }

  /** Sets logging options. */
  putLoggingOptions(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("PUT", "PutLoggingOptions", "/logging", { body: input }, options);
  }

  /** Describes the storage configuration. */
  describeStorageConfiguration(options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "DescribeStorageConfiguration", "/configuration/account/storage", {}, options);
  }

  /** Configures storage settings. */
  putStorageConfiguration(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>(
      "POST",
      "PutStorageConfiguration",
      "/configuration/account/storage",
      { body: input },
      options
    );
  }

  /** Describes a time series. */
  describeTimeSeries(
    input: { alias?: string; assetId?: string; propertyId?: string } = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "DescribeTimeSeries", "/timeseries/describe/", { query: input }, options);
  }

  /** Disassociates a child asset from a parent asset. */
  disassociateAssets(
    input: { assetId: string; hierarchyId: string; childAssetId: string; clientToken?: string },
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    const { assetId, ...body } = input;
    return this.call<EmptyResponse>(
      "POST",
      "DisassociateAssets",
      "/assets/{assetId}/disassociate",
      { path: { assetId }, body },
      options
    );
  }

  /** Disassociates a time series from an asset property. */
  disassociateTimeSeriesFromAssetProperty(
    input: { alias: string; assetId: string; propertyId: string; clientToken?: string },
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    const { alias, assetId, propertyId, clientToken } = input;
    return this.call<EmptyResponse>(
      "POST",
      "DisassociateTimeSeriesFromAssetProperty",
      "/timeseries/disassociate/#alias&assetId&propertyId",
      {
        path: { alias, assetId, propertyId },
        body: clientToken === undefined ? undefined : { clientToken },
      },
      options
    );
  }

  /** Gets aggregated values for an asset property. */
  getAssetPropertyAggregates(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      "GetAssetPropertyAggregates",
      "/properties/aggregates#aggregateTypes&resolution&startDate&endDate",
      { query: input },
      options
    );
  }

  /** Gets an asset property's current value. */
  getAssetPropertyValue(
    input: { assetId?: string; propertyId?: string; propertyAlias?: string } = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "GetAssetPropertyValue", "/properties/latest", { query: input }, options);
  }

  /** Gets the history of an asset property's values. */
  getAssetPropertyValueHistory(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "GetAssetPropertyValueHistory", "/properties/history", { query: input }, options);
  }

  /** Gets interpolated values for an asset property over an interval. */
  getInterpolatedAssetPropertyValues(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      "GetInterpolatedAssetPropertyValues",
      "/properties/interpolated#startTimeInSeconds&endTimeInSeconds&quality&intervalInSeconds&type",
      { query: input },
      options
    );
  }

  /** Lists properties of an asset model. */
  listAssetModelProperties(
    input: { assetModelId: string; nextToken?: string; maxResults?: number; filter?: "ALL" | "BASE" },
    options?: RequestOptions
  ): Promise<JsonObject> {
    const { assetModelId, ...query } = input;
    return this.call<JsonObject>(
      "GET",
      "ListAssetModelProperties",
      "/asset-models/{assetModelId}/properties",
      { path: { assetModelId }, query },
      options
    );
  }

  /** Lists properties of an asset. */
  listAssetProperties(
    input: { assetId: string; nextToken?: string; maxResults?: number; filter?: "ALL" | "BASE" },
    options?: RequestOptions
  ): Promise<JsonObject> {
    const { assetId, ...query } = input;
    return this.call<JsonObject>(
      "GET",
      "ListAssetProperties",
      "/assets/{assetId}/properties",
      { path: { assetId }, query },
      options
    );
  }

  /** Lists asset relationships for an asset. */
  listAssetRelationships(
    input: {
      assetId: string;
      traversalType: "PATH_TO_ROOT";
      nextToken?: string;
      maxResults?: number;
    },
    options?: RequestOptions
  ): Promise<JsonObject> {
    const { assetId, ...query } = input;
    return this.call<JsonObject>(
      "GET",
      "ListAssetRelationships",
      "/assets/{assetId}/assetRelationships#traversalType",
      { path: { assetId }, query },
      options
    );
  }

  /** Lists associated assets of an asset. */
  listAssociatedAssets(
    input: {
      assetId: string;
      hierarchyId?: string;
      traversalDirection?: "PARENT" | "CHILD";
      nextToken?: string;
      maxResults?: number;
    },
    options?: RequestOptions
  ): Promise<JsonObject> {
    const { assetId, ...query } = input;
    return this.call<JsonObject>(
      "GET",
      "ListAssociatedAssets",
      "/assets/{assetId}/hierarchies",
      { path: { assetId }, query },
      options
    );
  }

  /** Lists dashboards of a project. */
  listDashboards(
    input: { projectId: string; nextToken?: string; maxResults?: number },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "ListDashboards", "/dashboards#projectId", { query: input }, options);
  }

  /** Lists assets associated with a project. */
  listProjectAssets(
    input: { projectId: string; nextToken?: string; maxResults?: number },
    options?: RequestOptions
  ): Promise<JsonObject> {
    const { projectId, ...query } = input;
    return this.call<JsonObject>(
      "GET",
      "ListProjectAssets",
      "/projects/{projectId}/assets",
      { path: { projectId }, query },
      options
    );
  }

  /** Lists projects of a portal. */
  listProjects(
    input: { portalId: string; nextToken?: string; maxResults?: number },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "ListProjects", "/projects#portalId", { query: input }, options);
  }

  /** Lists tags of a resource. */
  listTagsForResource(input: { resourceArn: string }, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "ListTagsForResource", "/tags#resourceArn", { query: input }, options);
  }

  /** Adds tags to a resource. */
  tagResource(
    input: { resourceArn: string; tags: Record<string, string> },
    options?: RequestOptions
  ): Promise<JsonObject> {
    const { resourceArn, tags } = input;
    return this.call<JsonObject>(
      "POST",
      "TagResource",
      "/tags#resourceArn",
      { query: { resourceArn }, body: { tags } },
      options
    );
  }

  /** Lists time series (data streams). */
  listTimeSeries(input: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "ListTimeSeries", "/timeseries/", { query: input }, options);
  }

  /** Removes tags from a resource. */
  untagResource(
    input: { resourceArn: string; tagKeys: string[] },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call<JsonObject>("DELETE", "UntagResource", "/tags#resourceArn&tagKeys", { query: input }, options);
  }

  /** Updates a gateway capability configuration. */
  updateGatewayCapabilityConfiguration(
    input: { gatewayId: string; capabilityNamespace: string; capabilityConfiguration: string },
    options?: RequestOptions
  ): Promise<JsonObject> {
    const { gatewayId, ...body } = input;
    return this.call<JsonObject>(
      "POST",
      "UpdateGatewayCapabilityConfiguration",
      "/20200301/gateways/{gatewayId}/capability",
      { path: { gatewayId }, body },
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: IoTSiteWiseClientConfig = {}): IoTSiteWiseClient {
  return new IoTSiteWiseClient(config);
}

/** Re-exported path encoder so callers can pre-validate identifiers. */
export { encodePathParam };
