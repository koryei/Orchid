/**
 * Zero-dependency TypeScript SDK for the Azure Spring Cloud management API
 * (`AppPlatformManagementClient`, api-version `2019-05-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}";
const PROVIDER_PATH = `${SUBSCRIPTION_PATH}/providers/Microsoft.AppPlatform`;
const RESOURCE_GROUP_PATH = `${SUBSCRIPTION_PATH}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform`;
const SERVICE_PATH = `${RESOURCE_GROUP_PATH}/Spring/{serviceName}`;
const APP_PATH = `${SERVICE_PATH}/apps/{appName}`;
const DEPLOYMENT_PATH = `${APP_PATH}/deployments/{deploymentName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.AppPlatform/operations", operationId: "Operations_List" },
  { method: "GET", path: `${SUBSCRIPTION_PATH}/providers/Microsoft.AppPlatform/Spring`, operationId: "Services_ListBySubscription" },
  { method: "POST", path: `${PROVIDER_PATH}/locations/{location}/checkNameAvailability`, operationId: "Services_CheckNameAvailability" },
  { method: "GET", path: `${RESOURCE_GROUP_PATH}/Spring`, operationId: "Services_List" },
  { method: "DELETE", path: SERVICE_PATH, operationId: "Services_Delete" },
  { method: "GET", path: SERVICE_PATH, operationId: "Services_Get" },
  { method: "PATCH", path: SERVICE_PATH, operationId: "Services_Update" },
  { method: "PUT", path: SERVICE_PATH, operationId: "Services_CreateOrUpdate" },
  { method: "GET", path: `${SERVICE_PATH}/apps`, operationId: "Apps_List" },
  { method: "DELETE", path: APP_PATH, operationId: "Apps_Delete" },
  { method: "GET", path: APP_PATH, operationId: "Apps_Get" },
  { method: "PATCH", path: APP_PATH, operationId: "Apps_Update" },
  { method: "PUT", path: APP_PATH, operationId: "Apps_CreateOrUpdate" },
  { method: "GET", path: `${APP_PATH}/bindings`, operationId: "Bindings_List" },
  { method: "DELETE", path: `${APP_PATH}/bindings/{bindingName}`, operationId: "Bindings_Delete" },
  { method: "GET", path: `${APP_PATH}/bindings/{bindingName}`, operationId: "Bindings_Get" },
  { method: "PATCH", path: `${APP_PATH}/bindings/{bindingName}`, operationId: "Bindings_Update" },
  { method: "PUT", path: `${APP_PATH}/bindings/{bindingName}`, operationId: "Bindings_CreateOrUpdate" },
  { method: "GET", path: `${APP_PATH}/deployments`, operationId: "Deployments_List" },
  { method: "DELETE", path: DEPLOYMENT_PATH, operationId: "Deployments_Delete" },
  { method: "GET", path: DEPLOYMENT_PATH, operationId: "Deployments_Get" },
  { method: "PATCH", path: DEPLOYMENT_PATH, operationId: "Deployments_Update" },
  { method: "PUT", path: DEPLOYMENT_PATH, operationId: "Deployments_CreateOrUpdate" },
  { method: "POST", path: `${DEPLOYMENT_PATH}/getLogFileUrl`, operationId: "Deployments_GetLogFileUrl" },
  { method: "POST", path: `${DEPLOYMENT_PATH}/restart`, operationId: "Deployments_Restart" },
  { method: "POST", path: `${DEPLOYMENT_PATH}/start`, operationId: "Deployments_Start" },
  { method: "POST", path: `${DEPLOYMENT_PATH}/stop`, operationId: "Deployments_Stop" },
  { method: "POST", path: `${APP_PATH}/getResourceUploadUrl`, operationId: "Apps_GetResourceUploadUrl" },
  { method: "GET", path: `${SERVICE_PATH}/deployments`, operationId: "Deployments_ListClusterAllDeployments" },
  { method: "POST", path: `${SERVICE_PATH}/disableTestEndpoint`, operationId: "Services_DisableTestEndpoint" },
  { method: "POST", path: `${SERVICE_PATH}/enableTestEndpoint`, operationId: "Services_EnableTestEndpoint" },
  { method: "POST", path: `${SERVICE_PATH}/listTestKeys`, operationId: "Services_ListTestKeys" },
  { method: "POST", path: `${SERVICE_PATH}/regenerateTestKey`, operationId: "Services_RegenerateTestKey" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter (arrays repeat the key). */
export type QueryValue = string | number | boolean | readonly string[] | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** ARM resource envelope written to the wire by create/update operations. */
export interface ResourceWrite {
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: Record<string, unknown>;
}

/** Generic ARM resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** ARM tracked resource (adds location and tags). */
export interface TrackedResource extends Resource {
  readonly location?: string;
  readonly tags?: Record<string, string>;
}

/** Persistent disk payload. */
export interface PersistentDisk {
  readonly mountPath?: string;
  readonly sizeInGB?: number;
  readonly usedInGB?: number;
}

/** Temporary disk payload. */
export interface TemporaryDisk {
  readonly mountPath?: string;
  readonly sizeInGB?: number;
}

/** App resource properties payload. */
export interface AppResourceProperties {
  readonly activeDeploymentName?: string;
  readonly createdTime?: string;
  readonly persistentDisk?: PersistentDisk;
  readonly provisioningState?: "Succeeded" | "Failed" | "Creating" | "Updating";
  readonly public?: boolean;
  readonly temporaryDisk?: TemporaryDisk;
  readonly url?: string;
}

/** App resource payload. */
export interface AppResource extends Resource {
  readonly properties?: AppResourceProperties;
}

/** Collection of App resources. */
export interface AppResourceCollection {
  readonly nextLink?: string;
  readonly value?: readonly AppResource[];
}

/** Binding resource properties payload. */
export interface BindingResourceProperties {
  readonly bindingParameters?: Record<string, object>;
  readonly createdAt?: string;
  readonly generatedProperties?: string;
  readonly key?: string;
  readonly resourceId?: string;
  readonly resourceName?: string;
  readonly resourceType?: string;
  readonly updatedAt?: string;
}

/** Binding resource payload. */
export interface BindingResource extends Resource {
  readonly properties?: BindingResourceProperties;
}

/** Collection of Binding resources. */
export interface BindingResourceCollection {
  readonly nextLink?: string;
  readonly value?: readonly BindingResource[];
}

/** Deployment instance payload. */
export interface DeploymentInstance {
  readonly discoveryStatus?: string;
  readonly name?: string;
  readonly reason?: string;
  readonly status?: string;
}

/** Deployment settings payload. */
export interface DeploymentSettings {
  readonly cpu?: number;
  readonly environmentVariables?: Record<string, string>;
  readonly instanceCount?: number;
  readonly jvmOptions?: string;
  readonly memoryInGB?: number;
  readonly runtimeVersion?: "Java_8" | "Java_11";
}

/** Source information for a deployment. */
export interface UserSourceInfo {
  readonly artifactSelector?: string;
  readonly relativePath?: string;
  readonly type?: "Jar" | "Source";
  readonly version?: string;
}

/** Deployment resource properties payload. */
export interface DeploymentResourceProperties {
  readonly active?: boolean;
  readonly appName?: string;
  readonly createdTime?: string;
  readonly deploymentSettings?: DeploymentSettings;
  readonly instances?: readonly DeploymentInstance[];
  readonly provisioningState?: "Creating" | "Updating" | "Succeeded" | "Failed";
  readonly source?: UserSourceInfo;
  readonly status?: "Unknown" | "Stopped" | "Running" | "Failed" | "Allocating" | "Upgrading" | "Compiling";
}

/** Deployment resource payload. */
export interface DeploymentResource extends Resource {
  readonly properties?: DeploymentResourceProperties;
}

/** Collection of Deployment resources. */
export interface DeploymentResourceCollection {
  readonly nextLink?: string;
  readonly value?: readonly DeploymentResource[];
}

/** Config server git repository pattern payload. */
export interface GitPatternRepository {
  readonly hostKey?: string;
  readonly hostKeyAlgorithm?: string;
  readonly label?: string;
  readonly name: string;
  readonly password?: string;
  readonly pattern?: readonly string[];
  readonly privateKey?: string;
  readonly searchPaths?: readonly string[];
  readonly strictHostKeyChecking?: boolean;
  readonly uri: string;
  readonly username?: string;
}

/** Property of git config server. */
export interface ConfigServerGitProperty {
  readonly hostKey?: string;
  readonly hostKeyAlgorithm?: string;
  readonly label?: string;
  readonly password?: string;
  readonly privateKey?: string;
  readonly repositories?: readonly GitPatternRepository[];
  readonly searchPaths?: readonly string[];
  readonly strictHostKeyChecking?: boolean;
  readonly uri: string;
  readonly username?: string;
}

/** The settings of config server. */
export interface ConfigServerSettings {
  readonly gitProperty?: ConfigServerGitProperty;
}

/** The error code compose of code and message. */
export interface Error {
  readonly code?: string;
  readonly message?: string;
}

/** Config server git properties payload. */
export interface ConfigServerProperties {
  readonly configServer?: ConfigServerSettings;
  readonly error?: Error;
  readonly state?: "NotAvailable" | "Deleted" | "Failed" | "Succeeded" | "Updating";
}

/** Trace properties payload. */
export interface TraceProperties {
  readonly appInsightInstrumentationKey?: string;
  readonly enabled?: boolean;
  readonly error?: Error;
  readonly state?: "NotAvailable" | "Failed" | "Succeeded" | "Updating";
}

/** Service properties payload. */
export interface ClusterResourceProperties {
  readonly configServerProperties?: ConfigServerProperties;
  readonly provisioningState?:
    | "Creating"
    | "Updating"
    | "Deleting"
    | "Deleted"
    | "Succeeded"
    | "Failed"
    | "Moving"
    | "Moved"
    | "MoveFailed";
  readonly serviceId?: string;
  readonly trace?: TraceProperties;
  readonly version?: number;
}

/** Service resource. */
export interface ServiceResource extends TrackedResource {
  readonly properties?: ClusterResourceProperties;
}

/** Collection of Service resources. */
export interface ServiceResourceList {
  readonly nextLink?: string;
  readonly value?: readonly ServiceResource[];
}

/** Name availability parameters payload. */
export interface NameAvailabilityParameters {
  readonly name: string;
  readonly type: string;
}

/** Name availability result payload. */
export interface NameAvailability {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
}

/** Resource upload definition payload. */
export interface ResourceUploadDefinition {
  readonly relativePath?: string;
  readonly uploadUrl?: string;
}

/** Log file URL payload. */
export interface LogFileUrlResponse {
  readonly url: string;
}

/** Test keys payload. */
export interface TestKeys {
  readonly enabled?: boolean;
  readonly primaryKey?: string;
  readonly primaryTestEndpoint?: string;
  readonly secondaryKey?: string;
  readonly secondaryTestEndpoint?: string;
}

/** Regenerate test key request payload. */
export interface RegenerateTestKeyRequestPayload {
  readonly keyType: "Primary" | "Secondary";
}

/** Operation display payload. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Specifications of the Log for Azure Monitoring. */
export interface LogSpecification {
  readonly blobDuration?: string;
  readonly displayName?: string;
  readonly name?: string;
}

/** Specifications of the Dimension of metrics. */
export interface MetricDimension {
  readonly displayName?: string;
  readonly name?: string;
}

/** Specifications of the Metrics for Azure Monitoring. */
export interface MetricSpecification {
  readonly aggregationType?: string;
  readonly category?: string;
  readonly dimensions?: readonly MetricDimension[];
  readonly displayDescription?: string;
  readonly displayName?: string;
  readonly fillGapWithZero?: boolean;
  readonly name?: string;
  readonly supportedAggregationTypes?: readonly string[];
  readonly supportedTimeGrainTypes?: readonly string[];
  readonly unit?: string;
}

/** Service specification payload. */
export interface ServiceSpecification {
  readonly logSpecifications?: readonly LogSpecification[];
  readonly metricSpecifications?: readonly MetricSpecification[];
}

/** Extra operation properties. */
export interface OperationProperties {
  readonly serviceSpecification?: ServiceSpecification;
}

/** Operation detail payload. */
export interface OperationDetail {
  readonly dataAction?: boolean;
  readonly display?: OperationDisplay;
  readonly name?: string;
  readonly origin?: string;
  readonly properties?: OperationProperties;
}

/** Available operations of the service. */
export interface AvailableOperations {
  readonly nextLink?: string;
  readonly value?: readonly OperationDetail[];
}

/** The error response from the service. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly details?: readonly CloudErrorBody[];
  readonly message?: string;
  readonly target?: string;
}

/** An error response from the service. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  readonly apiVersion?: string;
}

/** Parameters addressing one Subscription-level collection. */
export interface SubscriptionParams {
  readonly subscriptionId: string;
}

/** Parameters addressing one resource group. */
export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

/** Parameters addressing one Spring Cloud Service. */
export interface ServiceParams extends ResourceGroupParams {
  readonly serviceName: string;
}

/** Parameters addressing one App of a Service. */
export interface AppParams extends ServiceParams {
  readonly appName: string;
}

/** Parameters addressing one Deployment of an App. */
export interface DeploymentParams extends AppParams {
  readonly deploymentName: string;
}

/** Parameters addressing one Binding of an App. */
export interface BindingParams extends AppParams {
  readonly bindingName: string;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-05-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Spring Cloud management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken, subscriptionId });
 * const services = await client.servicesListBySubscription({ subscriptionId });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions & { subscriptionId?: string } = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
        continue;
      }
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** `GET /providers/Microsoft.AppPlatform/operations` — list provider operations. */
  async operationsList(options: RequestOptions = {}): Promise<AvailableOperations> {
    return this.request<AvailableOperations>("GET", "/providers/Microsoft.AppPlatform/operations", {}, undefined, options);
  }

  /** `GET .../providers/Microsoft.AppPlatform/Spring` — list Services in a subscription. */
  async servicesListBySubscription(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ServiceResourceList> {
    return this.request<ServiceResourceList>(
      "GET",
      `${SUBSCRIPTION_PATH}/providers/Microsoft.AppPlatform/Spring`,
      { subscriptionId: params.subscriptionId },
      undefined,
      options
    );
  }

  /** `POST .../locations/{location}/checkNameAvailability` — check a Service name. */
  async servicesCheckNameAvailability(
    params: SubscriptionParams & { location: string },
    body: NameAvailabilityParameters,
    options: RequestOptions = {}
  ): Promise<NameAvailability> {
    return this.request<NameAvailability>(
      "POST",
      `${PROVIDER_PATH}/locations/{location}/checkNameAvailability`,
      { subscriptionId: params.subscriptionId, location: params.location },
      body,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring` — list in a group. */
  async servicesList(params: ResourceGroupParams, options: RequestOptions = {}): Promise<ServiceResourceList> {
    return this.request<ServiceResourceList>(
      "GET",
      `${RESOURCE_GROUP_PATH}/Spring`,
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
      undefined,
      options
    );
  }

  /** `GET .../Spring/{serviceName}` — get one Service. */
  async servicesGet(params: ServiceParams, options: RequestOptions = {}): Promise<ServiceResource> {
    return this.request<ServiceResource>("GET", SERVICE_PATH, { ...params }, undefined, options);
  }

  /** `PUT .../Spring/{serviceName}` — create or update a Service (long running). */
  async servicesCreateOrUpdate(
    params: ServiceParams,
    body: ResourceWrite,
    options: RequestOptions = {}
  ): Promise<ServiceResource> {
    return this.request<ServiceResource>("PUT", SERVICE_PATH, { ...params }, body, options);
  }

  /** `PATCH .../Spring/{serviceName}` — update an existing Service (long running). */
  async servicesUpdate(
    params: ServiceParams,
    body: ResourceWrite,
    options: RequestOptions = {}
  ): Promise<ServiceResource> {
    return this.request<ServiceResource>("PATCH", SERVICE_PATH, { ...params }, body, options);
  }

  /** `DELETE .../Spring/{serviceName}` — delete a Service (long running). */
  async servicesDelete(params: ServiceParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", SERVICE_PATH, { ...params }, undefined, options);
  }

  /** `POST .../Spring/{serviceName}/listTestKeys` — list test keys of a Service. */
  async servicesListTestKeys(params: ServiceParams, options: RequestOptions = {}): Promise<TestKeys> {
    return this.request<TestKeys>("POST", `${SERVICE_PATH}/listTestKeys`, { ...params }, undefined, options);
  }

  /** `POST .../Spring/{serviceName}/enableTestEndpoint` — enable the test endpoint. */
  async servicesEnableTestEndpoint(params: ServiceParams, options: RequestOptions = {}): Promise<TestKeys> {
    return this.request<TestKeys>("POST", `${SERVICE_PATH}/enableTestEndpoint`, { ...params }, undefined, options);
  }

  /** `POST .../Spring/{serviceName}/disableTestEndpoint` — disable the test endpoint. */
  async servicesDisableTestEndpoint(params: ServiceParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", `${SERVICE_PATH}/disableTestEndpoint`, { ...params }, undefined, options);
  }

  /** `POST .../Spring/{serviceName}/regenerateTestKey` — regenerate one test key. */
  async servicesRegenerateTestKey(
    params: ServiceParams,
    body: RegenerateTestKeyRequestPayload,
    options: RequestOptions = {}
  ): Promise<TestKeys> {
    return this.request<TestKeys>("POST", `${SERVICE_PATH}/regenerateTestKey`, { ...params }, body, options);
  }

  /** `GET .../apps` — list Apps of a Service. */
  async appsList(params: ServiceParams, options: RequestOptions = {}): Promise<AppResourceCollection> {
    return this.request<AppResourceCollection>("GET", `${SERVICE_PATH}/apps`, { ...params }, undefined, options);
  }

  /** `GET .../apps/{appName}` — get one App (optional `syncStatus` query). */
  async appsGet(
    params: AppParams,
    query: { readonly syncStatus?: string } = {},
    options: RequestOptions = {}
  ): Promise<AppResource> {
    return this.request<AppResource>(
      "GET",
      APP_PATH,
      { ...params },
      undefined,
      options,
      { syncStatus: query.syncStatus }
    );
  }

  /** `PUT .../apps/{appName}` — create or update an App (long running). */
  async appsCreateOrUpdate(
    params: AppParams,
    body: ResourceWrite,
    options: RequestOptions = {}
  ): Promise<AppResource> {
    return this.request<AppResource>("PUT", APP_PATH, { ...params }, body, options);
  }

  /** `PATCH .../apps/{appName}` — update an App (long running). */
  async appsUpdate(params: AppParams, body: ResourceWrite, options: RequestOptions = {}): Promise<AppResource> {
    return this.request<AppResource>("PATCH", APP_PATH, { ...params }, body, options);
  }

  /** `DELETE .../apps/{appName}` — delete an App. */
  async appsDelete(params: AppParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", APP_PATH, { ...params }, undefined, options);
  }

  /** `POST .../apps/{appName}/getResourceUploadUrl` — get an upload URL for App artifacts. */
  async appsGetResourceUploadUrl(params: AppParams, options: RequestOptions = {}): Promise<ResourceUploadDefinition> {
    return this.request<ResourceUploadDefinition>(
      "POST",
      `${APP_PATH}/getResourceUploadUrl`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../apps/{appName}/bindings` — list Bindings of an App. */
  async bindingsList(params: AppParams, options: RequestOptions = {}): Promise<BindingResourceCollection> {
    return this.request<BindingResourceCollection>("GET", `${APP_PATH}/bindings`, { ...params }, undefined, options);
  }

  /** `GET .../bindings/{bindingName}` — get one Binding. */
  async bindingsGet(params: BindingParams, options: RequestOptions = {}): Promise<BindingResource> {
    return this.request<BindingResource>(
      "GET",
      `${APP_PATH}/bindings/{bindingName}`,
      { ...params },
      undefined,
      options
    );
  }

  /** `PUT .../bindings/{bindingName}` — create or update a Binding. */
  async bindingsCreateOrUpdate(
    params: BindingParams,
    body: ResourceWrite,
    options: RequestOptions = {}
  ): Promise<BindingResource> {
    return this.request<BindingResource>(
      "PUT",
      `${APP_PATH}/bindings/{bindingName}`,
      { ...params },
      body,
      options
    );
  }

  /** `PATCH .../bindings/{bindingName}` — update a Binding. */
  async bindingsUpdate(
    params: BindingParams,
    body: ResourceWrite,
    options: RequestOptions = {}
  ): Promise<BindingResource> {
    return this.request<BindingResource>(
      "PATCH",
      `${APP_PATH}/bindings/{bindingName}`,
      { ...params },
      body,
      options
    );
  }

  /** `DELETE .../bindings/{bindingName}` — delete a Binding. */
  async bindingsDelete(params: BindingParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `${APP_PATH}/bindings/{bindingName}`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../deployments` — list Deployments of an App (optional `version` filter). */
  async deploymentsList(
    params: AppParams,
    query: { readonly version?: readonly string[] } = {},
    options: RequestOptions = {}
  ): Promise<DeploymentResourceCollection> {
    return this.request<DeploymentResourceCollection>(
      "GET",
      `${APP_PATH}/deployments`,
      { ...params },
      undefined,
      options,
      { version: query.version }
    );
  }

  /** `GET .../deployments/{deploymentName}` — get one Deployment. */
  async deploymentsGet(params: DeploymentParams, options: RequestOptions = {}): Promise<DeploymentResource> {
    return this.request<DeploymentResource>("GET", DEPLOYMENT_PATH, { ...params }, undefined, options);
  }

  /** `PUT .../deployments/{deploymentName}` — create or update a Deployment (long running). */
  async deploymentsCreateOrUpdate(
    params: DeploymentParams,
    body: ResourceWrite,
    options: RequestOptions = {}
  ): Promise<DeploymentResource> {
    return this.request<DeploymentResource>("PUT", DEPLOYMENT_PATH, { ...params }, body, options);
  }

  /** `PATCH .../deployments/{deploymentName}` — update a Deployment (long running). */
  async deploymentsUpdate(
    params: DeploymentParams,
    body: ResourceWrite,
    options: RequestOptions = {}
  ): Promise<DeploymentResource> {
    return this.request<DeploymentResource>("PATCH", DEPLOYMENT_PATH, { ...params }, body, options);
  }

  /** `DELETE .../deployments/{deploymentName}` — delete a Deployment. */
  async deploymentsDelete(params: DeploymentParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", DEPLOYMENT_PATH, { ...params }, undefined, options);
  }

  /** `POST .../deployments/{deploymentName}/getLogFileUrl` — get the deployment log file URL. */
  async deploymentsGetLogFileUrl(
    params: DeploymentParams,
    options: RequestOptions = {}
  ): Promise<LogFileUrlResponse> {
    return this.request<LogFileUrlResponse>(
      "POST",
      `${DEPLOYMENT_PATH}/getLogFileUrl`,
      { ...params },
      undefined,
      options
    );
  }

  /** `POST .../deployments/{deploymentName}/restart` — restart a Deployment (long running). */
  async deploymentsRestart(params: DeploymentParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", `${DEPLOYMENT_PATH}/restart`, { ...params }, undefined, options);
  }

  /** `POST .../deployments/{deploymentName}/start` — start a Deployment (long running). */
  async deploymentsStart(params: DeploymentParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", `${DEPLOYMENT_PATH}/start`, { ...params }, undefined, options);
  }

  /** `POST .../deployments/{deploymentName}/stop` — stop a Deployment (long running). */
  async deploymentsStop(params: DeploymentParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", `${DEPLOYMENT_PATH}/stop`, { ...params }, undefined, options);
  }

  /** `GET .../Spring/{serviceName}/deployments` — list every Deployment in a Service. */
  async deploymentsListClusterAllDeployments(
    params: ServiceParams,
    query: { readonly version?: readonly string[] } = {},
    options: RequestOptions = {}
  ): Promise<DeploymentResourceCollection> {
    return this.request<DeploymentResourceCollection>(
      "GET",
      `${SERVICE_PATH}/deployments`,
      { ...params },
      undefined,
      options,
      { version: query.version }
    );
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions,
    extraQuery: Record<string, QueryValue> = {}
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...extraQuery,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}
