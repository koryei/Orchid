/**
 * Zero-dependency TypeScript SDK for the Azure Machine Learning Model
 * Management Service (`apisguru-apis-azure.com-machinelearningservices-modelmanagement-2019-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const WS_TEMPLATE =
  "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}" +
  "/providers/Microsoft.MachineLearningServices/workspaces/{workspace}";

const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", "/assets", "Assets_ListQuery"],
  ["POST", "/assets", "Assets_Create"],
  ["DELETE", "/assets/{id}", "Assets_Delete"],
  ["GET", "/assets/{id}", "Assets_QueryById"],
  ["PATCH", "/assets/{id}", "Assets_Patch"],
  ["GET", "/images/{imageId}/profiles", "Profiles_ListQuery"],
  ["POST", "/images/{imageId}/profiles", "Profiles_Create"],
  ["GET", "/images/{imageId}/profiles/{id}", "Profiles_QueryById"],
  ["GET", "/models", "MLModels_ListQuery"],
  ["POST", "/models", "MLModels_Register"],
  ["DELETE", "/models/{id}", "MLModels_Delete"],
  ["GET", "/models/{id}", "MLModels_QueryById"],
  ["PATCH", "/models/{id}", "MLModels_Patch"],
  ["GET", "/models/{id}/metrics", "MLModels_GetMetrics"],
  ["GET", "/operations/{id}", "Operations_Get"],
  ["GET", "/services", "Services_ListQuery"],
  ["POST", "/services", "Services_Create"],
  ["DELETE", "/services/{id}", "Services_Delete"],
  ["GET", "/services/{id}", "Services_QueryById"],
  ["PATCH", "/services/{id}", "Services_Patch"],
  ["POST", "/services/{id}/listkeys", "Services_ListServiceKeys"],
  ["POST", "/services/{id}/regenerateKeys", "Services_RegenerateServiceKeys"],
  ["POST", "/services/{id}/token", "Services_GetServiceToken"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path: WS_TEMPLATE + path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** String dictionary used by tags, properties and metadata. */
export type StringDictionary = Record<string, string>;

/** Ordering options shared by the paginated list operations. */
export type OrderBy = "CreatedAtDesc" | "CreatedAtAsc" | "UpdatedAtDesc" | "UpdatedAtAsc";

/** Compute environment type of a service. */
export type ComputeEnvironmentType = "ACI" | "AKS" | "AMLCOMPUTE" | "IOT" | "AKSENDPOINT" | "UNKNOWN";

/** Deployment type of a service. */
export type DeploymentType = "GRPCRealtimeEndpoint" | "HttpRealtimeEndpoint" | "Batch";

/** Current state of a service. */
export type WebServiceState = "Transitioning" | "Healthy" | "Unhealthy" | "Failed";

/** State of an asynchronous operation. */
export type AsyncOperationState =
  | "NotStarted"
  | "Running"
  | "Cancelled"
  | "Succeeded"
  | "Failed"
  | "TimedOut";

/** Error detail entry. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** The Model Management Service Error object. */
export interface ModelErrorResponse {
  readonly code?: string;
  readonly details?: readonly ErrorDetails[];
  readonly message?: string;
  readonly statusCode?: number;
}

/** A JSON Patch operation (`application/json-patch+json`). */
export interface JsonPatchOperation {
  readonly from?: string;
  readonly op?: string;
  readonly path?: string;
  readonly value?: unknown;
}

/** Child artifact of an Asset. */
export interface ArtifactDetails {
  readonly id?: string;
  readonly prefix?: string;
}

/** The Asset definition. */
export interface Asset {
  readonly artifacts?: readonly ArtifactDetails[];
  readonly createdTime?: string;
  readonly description?: string;
  readonly id?: string;
  readonly kvTags?: StringDictionary;
  readonly meta?: StringDictionary;
  readonly name: string;
  readonly properties?: StringDictionary;
  readonly runid?: string;
}

/** A paginated list of Assets. */
export interface PaginatedAssetList {
  readonly nextLink?: string;
  readonly value?: readonly Asset[];
}

/** An Azure Machine Learning Model. */
export interface Model {
  readonly createdTime?: string;
  readonly datasets?: readonly DatasetReference[];
  readonly description?: string;
  readonly experimentName?: string;
  readonly framework?: string;
  readonly frameworkVersion?: string;
  readonly id?: string;
  readonly kvTags?: StringDictionary;
  readonly mimeType: string;
  readonly modifiedTime?: string;
  readonly name: string;
  readonly parentModelId?: string;
  readonly properties?: StringDictionary;
  readonly runId?: string;
  readonly unpack?: boolean;
  readonly url: string;
  readonly version?: number;
}

/** The dataset reference object. */
export interface DatasetReference {
  readonly id?: string;
  readonly name?: string;
}

/** A paginated list of Models. */
export interface PaginatedModelList {
  readonly nextLink?: string;
  readonly value?: readonly Model[];
}

/** The request for creating a profile. */
export interface ProfileRequestBase {
  readonly description?: string;
  readonly inputData?: string;
  readonly kvTags?: StringDictionary;
  readonly name: string;
  readonly properties?: StringDictionary;
}

/** The profile response. */
export interface ProfileResponse {
  readonly createdTime?: string;
  readonly description?: string;
  readonly error?: ModelErrorResponse;
  readonly imageId?: string;
  readonly inputData?: string;
  readonly kvTags?: StringDictionary;
  readonly name?: string;
  readonly profileRunResult?: string;
  readonly profilingErrorLogs?: string;
  readonly properties?: StringDictionary;
  readonly recommendationLatencyInMs?: number;
  readonly recommendedCpu?: number;
  readonly recommendedMemoryInGB?: number;
  readonly state?: string;
}

/** A paginated list of ProfileResponses. */
export interface PaginatedProfileResponseList {
  readonly nextLink?: string;
  readonly value?: readonly ProfileResponse[];
}

/** The base service response. */
export interface ServiceResponseBase {
  readonly computeType: ComputeEnvironmentType;
  readonly createdTime?: string;
  readonly deploymentType?: DeploymentType;
  readonly description?: string;
  readonly error?: ModelErrorResponse;
  readonly id?: string;
  readonly kvTags?: StringDictionary;
  readonly name?: string;
  readonly operationId?: string;
  readonly properties?: StringDictionary;
  readonly state?: WebServiceState;
  readonly updatedTime?: string;
}

/** A paginated list of Services. */
export interface PaginatedServiceList {
  readonly nextLink?: string;
  readonly value?: readonly ServiceResponseBase[];
}

/** The base class for creating a service. */
export interface CreateServiceRequest {
  readonly computeType: ComputeEnvironmentType;
  readonly deploymentType?: DeploymentType;
  readonly description?: string;
  readonly environmentImageRequest?: EnvironmentImageRequest;
  readonly imageId?: string;
  readonly keys?: AuthKeys;
  readonly kvTags?: StringDictionary;
  readonly location?: string;
  readonly name: string;
  readonly properties?: StringDictionary;
}

/** Request to create a Docker image based on an Environment. */
export interface EnvironmentImageRequest {
  readonly assets?: readonly EnvironmentImageAsset[];
  readonly driverProgram?: string;
  readonly environment?: ModelEnvironmentDefinition;
  readonly modelIds?: readonly string[];
}

/** An Image asset. */
export interface EnvironmentImageAsset {
  readonly id?: string;
  readonly mimeType?: string;
  readonly unpack?: boolean;
  readonly url?: string;
}

/** Environment definition used by image requests. */
export interface ModelEnvironmentDefinition {
  readonly docker?: ModelDockerSection;
  readonly environmentVariables?: StringDictionary;
  readonly inferencingStackVersion?: string;
  readonly name?: string;
  readonly python?: ModelPythonSection;
  readonly spark?: ModelSparkSection;
  readonly version?: string;
}

/** Docker settings of an environment. */
export interface ModelDockerSection {
  readonly arguments?: readonly string[];
  readonly baseDockerfile?: string;
  readonly baseImage?: string;
  readonly baseImageRegistry?: ContainerRegistry;
  readonly enabled?: boolean;
  readonly gpuSupport?: boolean;
  readonly sharedVolumes?: boolean;
  readonly shmSize?: string;
}

/** Container registry credentials reference. */
export interface ContainerRegistry {
  readonly address?: string;
  readonly password?: string;
  readonly username?: string;
}

/** Python settings of an environment. */
export interface ModelPythonSection {
  readonly baseCondaEnvironment?: string;
  readonly condaDependencies?: Record<string, unknown>;
  readonly interpreterPath?: string;
  readonly userManagedDependencies?: boolean;
}

/** Spark settings of an environment. */
export interface ModelSparkSection {
  readonly packages?: readonly SparkMavenPackage[];
  readonly precachePackages?: boolean;
  readonly repositories?: readonly string[];
}

/** A Spark Maven package coordinate. */
export interface SparkMavenPackage {
  readonly artifact?: string;
  readonly group?: string;
  readonly version?: string;
}

/** Service authentication keys. */
export interface AuthKeys {
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
}

/** Service access token. */
export interface AuthToken {
  readonly accessToken?: string;
  readonly expiryOn?: number;
  readonly refreshAfter?: number;
  readonly tokenType?: string;
}

/** Payload used to regenerate service keys. */
export interface RegenerateServiceKeysRequest {
  readonly keyType?: number;
  readonly keyValue?: string;
}

/** Deployment summary of a model. */
export interface DeploymentSummary {
  readonly successfulDeployments?: number;
  readonly unsuccessfulDeployments?: number;
}

/** The operational state of the Model. */
export interface ModelOperationalState {
  readonly deploymentSummary?: DeploymentSummary;
  readonly endTime?: string;
  readonly startTime?: string;
}

/** The async operation details. */
export interface AsyncOperationDetails {
  readonly subOperationState?: string;
  readonly subOperationType?: string;
}

/** The async operation status. */
export interface AsyncOperationStatus {
  readonly createdTime?: string;
  readonly endTime?: string;
  readonly error?: ModelErrorResponse;
  readonly id?: string;
  readonly operationDetails?: AsyncOperationDetails;
  readonly operationLog?: string;
  readonly operationType?: string;
  readonly parentRequestId?: string;
  readonly resourceLocation?: string;
  readonly state?: AsyncOperationState;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as an `Authorization` header. */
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Scope shared by every operation: subscription, resource group and workspace. */
export interface WorkspaceScope {
  subscriptionId: string;
  resourceGroup: string;
  workspace: string;
}

/** Scope plus the id of the addressed resource. */
export interface ResourceScope extends WorkspaceScope {
  id: string;
}

/** Scope plus the image id addressing a profile collection. */
export interface ImageScope extends WorkspaceScope {
  imageId: string;
}

/** Scope plus image and profile ids. */
export interface ProfileScope extends ImageScope {
  id: string;
}

/** Query filters for `assetsListQuery`. */
export interface AssetsListQueryParams extends WorkspaceScope {
  runId?: string;
  name?: string;
  count?: number;
  skipToken?: string;
  tags?: string;
  properties?: string;
  orderby?: OrderBy;
}

/** Query filters for `mlModelsListQuery`. */
export interface MlModelsListQueryParams extends WorkspaceScope {
  name?: string;
  framework?: string;
  description?: string;
  count?: number;
  skipToken?: string;
  tags?: string;
  properties?: string;
  runId?: string;
  orderBy?: OrderBy;
}

/** Query filters for `profilesListQuery`. */
export interface ProfilesListQueryParams extends ImageScope {
  name?: string;
  description?: string;
  tags?: string;
  properties?: string;
  count?: number;
  skipToken?: string;
  orderBy?: OrderBy;
}

/** Query filters for `servicesListQuery`. */
export interface ServicesListQueryParams extends WorkspaceScope {
  imageId?: string;
  imageName?: string;
  modelId?: string;
  modelName?: string;
  name?: string;
  count?: number;
  computeType?: string;
  skipToken?: string;
  tags?: string;
  properties?: string;
  expand?: boolean;
  orderby?: OrderBy;
}

/** Query filters for `servicesQueryById`. */
export interface ServiceQueryByIdParams extends ResourceScope {
  expand?: boolean;
}

/** Query filters for `mlModelsGetMetrics`. */
export interface ModelMetricsParams extends ResourceScope {
  startDate?: string;
  endDate?: string;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly body: unknown) {
    super(message);
    this.name = "ApiError";
  }
}

const DEFAULT_BASE_URL = "https://azure.local";
const WS_HEAD = "/modelmanagement/v1.0/subscriptions/";
const WS_MID = "/resourceGroups/";
const WS_TAIL = "/providers/Microsoft.MachineLearningServices/workspaces/";
const JSON_TYPE = "application/json";
const PATCH_TYPE = "application/json-patch+json";

function seg(value: string): string {
  if (!value) {
    throw new Error("Missing required path parameter");
  }
  return encodeURIComponent(value);
}

function safeHeader(value: string): string {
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
  if (!text) {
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

function retryDelay(response: Response, attempt: number, base: number): number {
  const after = Number(response.headers.get("Retry-After") ?? 0);
  return after > 0 ? Math.min(after * 1000, 2000) : base * (attempt + 1);
}

/**
 * Typed client for the Azure Machine Learning Model Management Service.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const models = await client.mlModelsListQuery({ subscriptionId: "sub", resourceGroup: "rg", workspace: "ws" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly extra: Readonly<Record<string, string>>;
  private readonly timeout: number;
  private readonly retries: number;
  private readonly backoff: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.accessToken;
    this.extra = options.headers ?? {};
    this.timeout = options.timeoutMs ?? 15_000;
    this.retries = options.maxRetries ?? 2;
    this.backoff = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl;
    const url = new URL(base.replace(/\/$/, "") + (path.startsWith("/") ? path : "/" + path));
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error("Unsupported protocol: " + url.protocol);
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

  /** Workspace root path for a scope. */
  workspacePath(scope: WorkspaceScope): string {
    return (
      WS_HEAD +
      seg(scope.subscriptionId) +
      WS_MID +
      seg(scope.resourceGroup) +
      WS_TAIL +
      seg(scope.workspace)
    );
  }

  /** `GET .../assets` — query the list of Assets in a workspace. */
  assetsListQuery(
    params: AssetsListQueryParams,
    options: RequestOptions = {}
  ): Promise<PaginatedAssetList> {
    return this.request("GET", this.workspacePath(params) + "/assets", options, {
      runId: params.runId,
      name: params.name,
      count: params.count,
      $skipToken: params.skipToken,
      tags: params.tags,
      properties: params.properties,
      orderby: params.orderby,
    });
  }

  /** `POST .../assets` — create an Asset from the provided payload. */
  assetsCreate(params: WorkspaceScope & { body: Asset }, options: RequestOptions = {}): Promise<Asset> {
    return this.request("POST", this.workspacePath(params) + "/assets", options, undefined, params.body);
  }

  /** `DELETE .../assets/{id}` — delete the specified Asset. */
  assetsDelete(params: ResourceScope, options: RequestOptions = {}): Promise<void> {
    return this.request("DELETE", this.workspacePath(params) + "/assets/" + seg(params.id), options);
  }

  /** `GET .../assets/{id}` — get an Asset by Id. */
  assetsQueryById(params: ResourceScope, options: RequestOptions = {}): Promise<Asset> {
    return this.request("GET", this.workspacePath(params) + "/assets/" + seg(params.id), options);
  }

  /** `PATCH .../assets/{id}` — patch a specific Asset. */
  assetsPatch(
    params: ResourceScope & { body: readonly JsonPatchOperation[] },
    options: RequestOptions = {}
  ): Promise<Asset> {
    return this.request(
      "PATCH",
      this.workspacePath(params) + "/assets/" + seg(params.id),
      options,
      undefined,
      params.body,
      PATCH_TYPE
    );
  }

  /** `GET .../images/{imageId}/profiles` — list Image Profiles. */
  profilesListQuery(
    params: ProfilesListQueryParams,
    options: RequestOptions = {}
  ): Promise<PaginatedProfileResponseList> {
    return this.request(
      "GET",
      this.workspacePath(params) + "/images/" + seg(params.imageId) + "/profiles",
      options,
      {
        name: params.name,
        description: params.description,
        tags: params.tags,
        properties: params.properties,
        count: params.count,
        $skipToken: params.skipToken,
        orderBy: params.orderBy,
      }
    );
  }

  /** `POST .../images/{imageId}/profiles` — create a Profile for an Image. */
  profilesCreate(
    params: ImageScope & { body: ProfileRequestBase },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request(
      "POST",
      this.workspacePath(params) + "/images/" + seg(params.imageId) + "/profiles",
      options,
      undefined,
      params.body
    );
  }

  /** `GET .../images/{imageId}/profiles/{id}` — get the Profile for an Image. */
  profilesQueryById(params: ProfileScope, options: RequestOptions = {}): Promise<ProfileResponse> {
    return this.request(
      "GET",
      this.workspacePath(params) + "/images/" + seg(params.imageId) + "/profiles/" + seg(params.id),
      options
    );
  }

  /** `GET .../models` — query the list of Models in a workspace. */
  mlModelsListQuery(
    params: MlModelsListQueryParams,
    options: RequestOptions = {}
  ): Promise<PaginatedModelList> {
    return this.request("GET", this.workspacePath(params) + "/models", options, {
      name: params.name,
      framework: params.framework,
      description: params.description,
      count: params.count,
      $skipToken: params.skipToken,
      tags: params.tags,
      properties: params.properties,
      runId: params.runId,
      orderBy: params.orderBy,
    });
  }

  /** `POST .../models` — register a model. */
  mlModelsRegister(params: WorkspaceScope & { body: Model }, options: RequestOptions = {}): Promise<Model> {
    return this.request("POST", this.workspacePath(params) + "/models", options, undefined, params.body);
  }

  /** `DELETE .../models/{id}` — delete the specified Model. */
  mlModelsDelete(params: ResourceScope, options: RequestOptions = {}): Promise<void> {
    return this.request("DELETE", this.workspacePath(params) + "/models/" + seg(params.id), options);
  }

  /** `GET .../models/{id}` — gets a model by id. */
  mlModelsQueryById(params: ResourceScope, options: RequestOptions = {}): Promise<Model> {
    return this.request("GET", this.workspacePath(params) + "/models/" + seg(params.id), options);
  }

  /** `PATCH .../models/{id}` — patch a specific model. */
  mlModelsPatch(
    params: ResourceScope & { body: readonly JsonPatchOperation[] },
    options: RequestOptions = {}
  ): Promise<Model> {
    return this.request(
      "PATCH",
      this.workspacePath(params) + "/models/" + seg(params.id),
      options,
      undefined,
      params.body,
      PATCH_TYPE
    );
  }

  /** `GET .../models/{id}/metrics` — retrieve the metrics for a Model. */
  mlModelsGetMetrics(
    params: ModelMetricsParams,
    options: RequestOptions = {}
  ): Promise<ModelOperationalState> {
    return this.request("GET", this.workspacePath(params) + "/models/" + seg(params.id) + "/metrics", options, {
      startDate: params.startDate,
      endDate: params.endDate,
    });
  }

  /** `GET .../operations/{id}` — get the status of an async operation. */
  operationsGet(params: ResourceScope, options: RequestOptions = {}): Promise<AsyncOperationStatus> {
    return this.request("GET", this.workspacePath(params) + "/operations/" + seg(params.id), options);
  }

  /** `GET .../services` — query the list of Services in a workspace. */
  servicesListQuery(
    params: ServicesListQueryParams,
    options: RequestOptions = {}
  ): Promise<PaginatedServiceList> {
    return this.request("GET", this.workspacePath(params) + "/services", options, {
      imageId: params.imageId,
      imageName: params.imageName,
      modelId: params.modelId,
      modelName: params.modelName,
      name: params.name,
      count: params.count,
      computeType: params.computeType,
      $skipToken: params.skipToken,
      tags: params.tags,
      properties: params.properties,
      expand: params.expand,
      orderby: params.orderby,
    });
  }

  /** `POST .../services` — create a Service with the specified payload. */
  servicesCreate(
    params: WorkspaceScope & { body: CreateServiceRequest },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request("POST", this.workspacePath(params) + "/services", options, undefined, params.body);
  }

  /** `DELETE .../services/{id}` — delete a specific Service. */
  servicesDelete(params: ResourceScope, options: RequestOptions = {}): Promise<void> {
    return this.request("DELETE", this.workspacePath(params) + "/services/" + seg(params.id), options);
  }

  /** `GET .../services/{id}` — get a Service by Id. */
  servicesQueryById(
    params: ServiceQueryByIdParams,
    options: RequestOptions = {}
  ): Promise<ServiceResponseBase> {
    return this.request("GET", this.workspacePath(params) + "/services/" + seg(params.id), options, {
      expand: params.expand,
    });
  }

  /** `PATCH .../services/{id}` — patch a specific Service. */
  servicesPatch(
    params: ResourceScope & { body: readonly JsonPatchOperation[] },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request(
      "PATCH",
      this.workspacePath(params) + "/services/" + seg(params.id),
      options,
      undefined,
      params.body,
      PATCH_TYPE
    );
  }

  /** `POST .../services/{id}/listkeys` — gets a list of Service keys. */
  servicesListServiceKeys(params: ResourceScope, options: RequestOptions = {}): Promise<AuthKeys> {
    return this.request("POST", this.workspacePath(params) + "/services/" + seg(params.id) + "/listkeys", options);
  }

  /** `POST .../services/{id}/regenerateKeys` — regenerate and return the Service keys. */
  servicesRegenerateServiceKeys(
    params: ResourceScope & { body: RegenerateServiceKeysRequest },
    options: RequestOptions = {}
  ): Promise<AuthKeys> {
    return this.request(
      "POST",
      this.workspacePath(params) + "/services/" + seg(params.id) + "/regenerateKeys",
      options,
      undefined,
      params.body
    );
  }

  /** `POST .../services/{id}/token` — gets an access token for calling the service. */
  servicesGetServiceToken(params: ResourceScope, options: RequestOptions = {}): Promise<AuthToken> {
    return this.request("POST", this.workspacePath(params) + "/services/" + seg(params.id) + "/token", options);
  }

  private async request<T>(
    method: string,
    path: string,
    options: RequestOptions = {},
    query?: Record<string, QueryValue>,
    body?: unknown,
    contentType = JSON_TYPE
  ): Promise<T> {
    const url = this.buildUrl(path, query);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeout);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.extra)) {
          headers.set(key, safeHeader(value));
        }
        headers.set("Accept", JSON_TYPE);
        if (this.token !== undefined) {
          headers.set("Authorization", "Bearer " + safeHeader(this.token));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", contentType);
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        const status = response.status;
        const retryable = status === 429 || (status > 501 && status < 505);
        if (retryable && attempt < this.retries) {
          await sleep(retryDelay(response, attempt, this.backoff));
          continue;
        }
        throw new ApiError("HTTP " + status + " for " + method + " " + path, status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.retries) {
          await sleep(this.backoff * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
