/**
 * Zero-dependency TypeScript SDK for the AWS IoT SiteWise API (2019-12-02).
 *
 * Only Web Standards are used at runtime: fetch, URL, URLSearchParams, Headers
 * and AbortController. Every operation is described once by a compact route
 * table and funnelled through a single request function, so there is no
 * per-endpoint boilerplate to keep in sync.
 */
import {
  asPathParam,
  buildUrl,
  pathParamNames,
  splitTemplate,
  type PathParamValue,
  type QueryParams,
} from "./url";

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

/** `[method, path template, operationId, request mode]`. */
type Route = readonly [string, string, string, number?];

/** Request mode: query parameters first, only `clientToken` goes in the body. */
const QUERY_WITH_TOKEN_BODY = 1;

const ROUTES: readonly Route[] = [
  ["POST", "/assets/{assetId}/associate", "AssociateAssets"],
  ["POST", "/timeseries/associate/#alias&assetId&propertyId", "AssociateTimeSeriesToAssetProperty"],
  ["POST", "/projects/{projectId}/assets/associate", "BatchAssociateProjectAssets"],
  ["POST", "/projects/{projectId}/assets/disassociate", "BatchDisassociateProjectAssets"],
  ["POST", "/properties/batch/aggregates", "BatchGetAssetPropertyAggregates"],
  ["POST", "/properties/batch/latest", "BatchGetAssetPropertyValue"],
  ["POST", "/properties/batch/history", "BatchGetAssetPropertyValueHistory"],
  ["POST", "/properties", "BatchPutAssetPropertyValue"],
  ["POST", "/access-policies", "CreateAccessPolicy"],
  ["GET", "/access-policies", "ListAccessPolicies"],
  ["POST", "/assets", "CreateAsset"],
  ["GET", "/assets", "ListAssets"],
  ["POST", "/asset-models", "CreateAssetModel"],
  ["GET", "/asset-models", "ListAssetModels"],
  ["POST", "/jobs", "CreateBulkImportJob"],
  ["GET", "/jobs", "ListBulkImportJobs"],
  ["POST", "/dashboards", "CreateDashboard"],
  ["POST", "/20200301/gateways", "CreateGateway"],
  ["GET", "/20200301/gateways", "ListGateways"],
  ["POST", "/portals", "CreatePortal"],
  ["GET", "/portals", "ListPortals"],
  ["POST", "/projects", "CreateProject"],
  ["DELETE", "/access-policies/{accessPolicyId}", "DeleteAccessPolicy"],
  ["GET", "/access-policies/{accessPolicyId}", "DescribeAccessPolicy"],
  ["PUT", "/access-policies/{accessPolicyId}", "UpdateAccessPolicy"],
  ["DELETE", "/assets/{assetId}", "DeleteAsset"],
  ["GET", "/assets/{assetId}", "DescribeAsset"],
  ["PUT", "/assets/{assetId}", "UpdateAsset"],
  ["DELETE", "/asset-models/{assetModelId}", "DeleteAssetModel"],
  ["GET", "/asset-models/{assetModelId}", "DescribeAssetModel"],
  ["PUT", "/asset-models/{assetModelId}", "UpdateAssetModel"],
  ["DELETE", "/dashboards/{dashboardId}", "DeleteDashboard"],
  ["GET", "/dashboards/{dashboardId}", "DescribeDashboard"],
  ["PUT", "/dashboards/{dashboardId}", "UpdateDashboard"],
  ["DELETE", "/20200301/gateways/{gatewayId}", "DeleteGateway"],
  ["GET", "/20200301/gateways/{gatewayId}", "DescribeGateway"],
  ["PUT", "/20200301/gateways/{gatewayId}", "UpdateGateway"],
  ["DELETE", "/portals/{portalId}", "DeletePortal"],
  ["GET", "/portals/{portalId}", "DescribePortal"],
  ["PUT", "/portals/{portalId}", "UpdatePortal"],
  ["DELETE", "/projects/{projectId}", "DeleteProject"],
  ["GET", "/projects/{projectId}", "DescribeProject"],
  ["PUT", "/projects/{projectId}", "UpdateProject"],
  ["POST", "/timeseries/delete/", "DeleteTimeSeries", QUERY_WITH_TOKEN_BODY],
  ["GET", "/assets/{assetId}/properties/{propertyId}", "DescribeAssetProperty"],
  ["PUT", "/assets/{assetId}/properties/{propertyId}", "UpdateAssetProperty"],
  ["GET", "/jobs/{jobId}", "DescribeBulkImportJob"],
  ["GET", "/configuration/account/encryption", "DescribeDefaultEncryptionConfiguration"],
  ["POST", "/configuration/account/encryption", "PutDefaultEncryptionConfiguration"],
  [
    "GET",
    "/20200301/gateways/{gatewayId}/capability/{capabilityNamespace}",
    "DescribeGatewayCapabilityConfiguration",
  ],
  ["GET", "/logging", "DescribeLoggingOptions"],
  ["PUT", "/logging", "PutLoggingOptions"],
  ["GET", "/configuration/account/storage", "DescribeStorageConfiguration"],
  ["POST", "/configuration/account/storage", "PutStorageConfiguration"],
  ["GET", "/timeseries/describe/", "DescribeTimeSeries"],
  ["POST", "/assets/{assetId}/disassociate", "DisassociateAssets"],
  ["POST", "/timeseries/disassociate/#alias&assetId&propertyId", "DisassociateTimeSeriesFromAssetProperty"],
  ["GET", "/properties/aggregates#aggregateTypes&resolution&startDate&endDate", "GetAssetPropertyAggregates"],
  ["GET", "/properties/latest", "GetAssetPropertyValue"],
  ["GET", "/properties/history", "GetAssetPropertyValueHistory"],
  [
    "GET",
    "/properties/interpolated#startTimeInSeconds&endTimeInSeconds&quality&intervalInSeconds&type",
    "GetInterpolatedAssetPropertyValues",
  ],
  ["GET", "/asset-models/{assetModelId}/properties", "ListAssetModelProperties"],
  ["GET", "/assets/{assetId}/properties", "ListAssetProperties"],
  ["GET", "/assets/{assetId}/assetRelationships#traversalType", "ListAssetRelationships"],
  ["GET", "/assets/{assetId}/hierarchies", "ListAssociatedAssets"],
  ["GET", "/dashboards#projectId", "ListDashboards"],
  ["GET", "/projects/{projectId}/assets", "ListProjectAssets"],
  ["GET", "/projects#portalId", "ListProjects"],
  ["GET", "/tags#resourceArn", "ListTagsForResource"],
  ["POST", "/tags#resourceArn", "TagResource"],
  ["GET", "/timeseries/", "ListTimeSeries"],
  ["DELETE", "/tags#resourceArn&tagKeys", "UntagResource"],
  ["POST", "/20200301/gateways/{gatewayId}/capability", "UpdateGatewayCapabilityConfiguration"],
];

const ROUTE_BY_ID = new Map(ROUTES.map((route) => [route[2], route]));

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

export type SdkEndpoint = EndpointSpec;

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
 * Every endpoint method funnels into {@link IoTSiteWiseClient.send}, which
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

  /** Performs one request with timeout, retry/backoff and error mapping. */
  async send<T>(
    method: string,
    operationId: string,
    url: string,
    body: unknown,
    options: RequestOptions = {}
  ): Promise<T> {
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options.signal ?? this.signal;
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

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      if (external?.aborted === true) {
        controller.abort();
      }
      try {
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
        if (error instanceof IoTSiteWiseApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(backoffMs(attempt, this.baseDelayMs, null));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
  }
}

/** The typed endpoint surface of {@link IoTSiteWiseClient}. */
export interface IoTSiteWiseApi {
  associateAssets(input?: object, options?: RequestOptions): Promise<JsonObject>;
  associateTimeSeriesToAssetProperty(input?: object, options?: RequestOptions): Promise<JsonObject>;
  batchAssociateProjectAssets(input?: object, options?: RequestOptions): Promise<JsonObject>;
  batchDisassociateProjectAssets(input?: object, options?: RequestOptions): Promise<JsonObject>;
  batchGetAssetPropertyAggregates(input?: object, options?: RequestOptions): Promise<JsonObject>;
  batchGetAssetPropertyValue(input?: object, options?: RequestOptions): Promise<JsonObject>;
  batchGetAssetPropertyValueHistory(input?: object, options?: RequestOptions): Promise<JsonObject>;
  batchPutAssetPropertyValue(input?: object, options?: RequestOptions): Promise<JsonObject>;
  createAccessPolicy(input?: object, options?: RequestOptions): Promise<JsonObject>;
  listAccessPolicies(input?: object, options?: RequestOptions): Promise<JsonObject>;
  createAsset(input?: object, options?: RequestOptions): Promise<JsonObject>;
  listAssets(input?: object, options?: RequestOptions): Promise<JsonObject>;
  createAssetModel(input?: object, options?: RequestOptions): Promise<JsonObject>;
  listAssetModels(input?: object, options?: RequestOptions): Promise<JsonObject>;
  createBulkImportJob(input?: object, options?: RequestOptions): Promise<JsonObject>;
  listBulkImportJobs(input?: object, options?: RequestOptions): Promise<JsonObject>;
  createDashboard(input?: object, options?: RequestOptions): Promise<JsonObject>;
  createGateway(input?: object, options?: RequestOptions): Promise<JsonObject>;
  listGateways(input?: object, options?: RequestOptions): Promise<JsonObject>;
  createPortal(input?: object, options?: RequestOptions): Promise<JsonObject>;
  listPortals(input?: object, options?: RequestOptions): Promise<JsonObject>;
  createProject(input?: object, options?: RequestOptions): Promise<JsonObject>;
  deleteAccessPolicy(input?: object, options?: RequestOptions): Promise<EmptyResponse>;
  describeAccessPolicy(input?: object, options?: RequestOptions): Promise<JsonObject>;
  updateAccessPolicy(input?: object, options?: RequestOptions): Promise<JsonObject>;
  deleteAsset(input?: object, options?: RequestOptions): Promise<JsonObject>;
  describeAsset(input?: object, options?: RequestOptions): Promise<JsonObject>;
  updateAsset(input?: object, options?: RequestOptions): Promise<JsonObject>;
  deleteAssetModel(input?: object, options?: RequestOptions): Promise<JsonObject>;
  describeAssetModel(input?: object, options?: RequestOptions): Promise<JsonObject>;
  updateAssetModel(input?: object, options?: RequestOptions): Promise<JsonObject>;
  deleteDashboard(input?: object, options?: RequestOptions): Promise<EmptyResponse>;
  describeDashboard(input?: object, options?: RequestOptions): Promise<JsonObject>;
  updateDashboard(input?: object, options?: RequestOptions): Promise<JsonObject>;
  deleteGateway(input?: object, options?: RequestOptions): Promise<EmptyResponse>;
  describeGateway(input?: object, options?: RequestOptions): Promise<JsonObject>;
  updateGateway(input?: object, options?: RequestOptions): Promise<EmptyResponse>;
  deletePortal(input?: object, options?: RequestOptions): Promise<JsonObject>;
  describePortal(input?: object, options?: RequestOptions): Promise<JsonObject>;
  updatePortal(input?: object, options?: RequestOptions): Promise<JsonObject>;
  deleteProject(input?: object, options?: RequestOptions): Promise<EmptyResponse>;
  describeProject(input?: object, options?: RequestOptions): Promise<JsonObject>;
  updateProject(input?: object, options?: RequestOptions): Promise<JsonObject>;
  deleteTimeSeries(input?: object, options?: RequestOptions): Promise<EmptyResponse>;
  describeAssetProperty(input?: object, options?: RequestOptions): Promise<JsonObject>;
  updateAssetProperty(input?: object, options?: RequestOptions): Promise<EmptyResponse>;
  describeBulkImportJob(input?: object, options?: RequestOptions): Promise<JsonObject>;
  describeDefaultEncryptionConfiguration(options?: RequestOptions): Promise<JsonObject>;
  putDefaultEncryptionConfiguration(input?: object, options?: RequestOptions): Promise<JsonObject>;
  describeGatewayCapabilityConfiguration(input?: object, options?: RequestOptions): Promise<JsonObject>;
  describeLoggingOptions(options?: RequestOptions): Promise<JsonObject>;
  putLoggingOptions(input?: object, options?: RequestOptions): Promise<JsonObject>;
  describeStorageConfiguration(options?: RequestOptions): Promise<JsonObject>;
  putStorageConfiguration(input?: object, options?: RequestOptions): Promise<JsonObject>;
  describeTimeSeries(input?: object, options?: RequestOptions): Promise<JsonObject>;
  disassociateAssets(input?: object, options?: RequestOptions): Promise<EmptyResponse>;
  disassociateTimeSeriesFromAssetProperty(input?: object, options?: RequestOptions): Promise<EmptyResponse>;
  getAssetPropertyAggregates(input?: object, options?: RequestOptions): Promise<JsonObject>;
  getAssetPropertyValue(input?: object, options?: RequestOptions): Promise<JsonObject>;
  getAssetPropertyValueHistory(input?: object, options?: RequestOptions): Promise<JsonObject>;
  getInterpolatedAssetPropertyValues(input?: object, options?: RequestOptions): Promise<JsonObject>;
  listAssetModelProperties(input?: object, options?: RequestOptions): Promise<JsonObject>;
  listAssetProperties(input?: object, options?: RequestOptions): Promise<JsonObject>;
  listAssetRelationships(input?: object, options?: RequestOptions): Promise<JsonObject>;
  listAssociatedAssets(input?: object, options?: RequestOptions): Promise<JsonObject>;
  listDashboards(input?: object, options?: RequestOptions): Promise<JsonObject>;
  listProjectAssets(input?: object, options?: RequestOptions): Promise<JsonObject>;
  listProjects(input?: object, options?: RequestOptions): Promise<JsonObject>;
  listTagsForResource(input?: object, options?: RequestOptions): Promise<JsonObject>;
  tagResource(input?: object, options?: RequestOptions): Promise<JsonObject>;
  listTimeSeries(input?: object, options?: RequestOptions): Promise<JsonObject>;
  untagResource(input?: object, options?: RequestOptions): Promise<JsonObject>;
  updateGatewayCapabilityConfiguration(input?: object, options?: RequestOptions): Promise<JsonObject>;
}

export interface IoTSiteWiseClient extends IoTSiteWiseApi {}

type EndpointMethod = (input?: object, options?: RequestOptions) => Promise<JsonObject>;

function dispatch(
  client: IoTSiteWiseClient,
  route: Route,
  input: object = {},
  options?: RequestOptions
): Promise<JsonObject> {
  const [method, template, operationId, mode] = route;
  const source = input as Record<string, unknown>;
  const names = pathParamNames(template);
  const pathParams: Record<string, PathParamValue | undefined> = {};
  for (const name of names) {
    pathParams[name] = asPathParam(source[name]);
  }
  const { fragmentKeys } = splitTemplate(template);
  const query: QueryParams = {};
  const body: Record<string, unknown> = {};
  const queryOnly = method === "GET" || method === "DELETE";
  for (const [key, value] of Object.entries(source)) {
    if (names.includes(key)) {
      continue;
    }
    if (queryOnly || fragmentKeys.includes(key) || (mode === QUERY_WITH_TOKEN_BODY && key !== "clientToken")) {
      query[key] = value;
    } else if (value !== undefined) {
      body[key] = value;
    }
  }
  return client.send<JsonObject>(
    method,
    operationId,
    client.buildUrl(template, { ...query, ...pathParams }),
    Object.keys(body).length === 0 ? undefined : body,
    options
  );
}

/**
 * Runs one operation, turning synchronous URL validation failures into
 * rejected promises so every endpoint method is uniformly async.
 */
function invoke(
  client: IoTSiteWiseClient,
  route: Route,
  input: object = {},
  options?: RequestOptions
): Promise<JsonObject> {
  try {
    return dispatch(client, route, input, options);
  } catch (error) {
    return Promise.reject(error);
  }
}

const prototype = IoTSiteWiseClient.prototype as unknown as Record<string, EndpointMethod>;

for (const route of ROUTES) {
  const operationId = route[2];
  prototype[operationId.charAt(0).toLowerCase() + operationId.slice(1)] = function (
    this: IoTSiteWiseClient,
    input?: object,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return invoke(this, route, input, options);
  };
}

/** Invokes one operation by its OpenAPI operationId. */
export function callOperation(
  client: IoTSiteWiseClient,
  operationId: string,
  input: object = {},
  options?: RequestOptions
): Promise<JsonObject> {
  const route = ROUTE_BY_ID.get(operationId);
  if (route === undefined) {
    return Promise.reject(new Error(`Unknown operation: ${operationId}`));
  }
  return invoke(client, route, input, options);
}

/** Creates a client with the given configuration. */
export function createClient(config: IoTSiteWiseClientConfig = {}): IoTSiteWiseClient {
  return new IoTSiteWiseClient(config);
}
