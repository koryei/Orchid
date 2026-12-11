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

const S = "/subscriptions/{subscriptionId}";
const P = `${S}/providers/Microsoft.AppPlatform`;
const R = `${S}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform`;
const V = `${R}/Spring/{serviceName}`;
const A = `${V}/apps/{appName}`;
const D = `${A}/deployments/{deploymentName}`;
const B = `${A}/bindings/{bindingName}`;

const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", "/providers/Microsoft.AppPlatform/operations", "Operations_List"],
  ["GET", `${S}/providers/Microsoft.AppPlatform/Spring`, "Services_ListBySubscription"],
  ["POST", `${P}/locations/{location}/checkNameAvailability`, "Services_CheckNameAvailability"],
  ["GET", `${R}/Spring`, "Services_List"],
  ["DELETE", V, "Services_Delete"],
  ["GET", V, "Services_Get"],
  ["PATCH", V, "Services_Update"],
  ["PUT", V, "Services_CreateOrUpdate"],
  ["GET", `${V}/apps`, "Apps_List"],
  ["DELETE", A, "Apps_Delete"],
  ["GET", A, "Apps_Get"],
  ["PATCH", A, "Apps_Update"],
  ["PUT", A, "Apps_CreateOrUpdate"],
  ["GET", `${A}/bindings`, "Bindings_List"],
  ["DELETE", B, "Bindings_Delete"],
  ["GET", B, "Bindings_Get"],
  ["PATCH", B, "Bindings_Update"],
  ["PUT", B, "Bindings_CreateOrUpdate"],
  ["GET", `${A}/deployments`, "Deployments_List"],
  ["DELETE", D, "Deployments_Delete"],
  ["GET", D, "Deployments_Get"],
  ["PATCH", D, "Deployments_Update"],
  ["PUT", D, "Deployments_CreateOrUpdate"],
  ["POST", `${D}/getLogFileUrl`, "Deployments_GetLogFileUrl"],
  ["POST", `${D}/restart`, "Deployments_Restart"],
  ["POST", `${D}/start`, "Deployments_Start"],
  ["POST", `${D}/stop`, "Deployments_Stop"],
  ["POST", `${A}/getResourceUploadUrl`, "Apps_GetResourceUploadUrl"],
  ["GET", `${V}/deployments`, "Deployments_ListClusterAllDeployments"],
  ["POST", `${V}/disableTestEndpoint`, "Services_DisableTestEndpoint"],
  ["POST", `${V}/enableTestEndpoint`, "Services_EnableTestEndpoint"],
  ["POST", `${V}/listTestKeys`, "Services_ListTestKeys"],
  ["POST", `${V}/regenerateTestKey`, "Services_RegenerateTestKey"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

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
    this.status = status;
    this.body = body;
  }
}

const BASE_URL = "https://management.azure.com";
const API_VERSION = "2019-05-01-preview";
const RETRYABLE: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function cleanHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function cleanPathValue(value: PathValue): string {
  const raw = String(value);
  if (/\.\.|\/|\\/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (!text) {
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
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    template: string,
    params: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    const protocol = base.protocol;
    if (protocol !== "https:" && protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${protocol}`);
    }
    const path = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = params[key] ?? (key === "subscriptionId" ? this.subscriptionId : undefined);
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return cleanPathValue(value);
    });
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}/${path.replace(/^\//, "")}`);
    if (url.origin !== base.origin) {
      throw new Error("Origin mismatch");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.AppPlatform/operations` — list provider operations. */
  operationsList(o?: RequestOptions): Promise<AvailableOperations> {
    return this.request("GET", "/providers/Microsoft.AppPlatform/operations", {}, undefined, o);
  }

  /** `GET .../providers/Microsoft.AppPlatform/Spring` — list Services in a subscription. */
  servicesListBySubscription(p: SubscriptionParams, o?: RequestOptions): Promise<ServiceResourceList> {
    return this.request("GET", `${S}/providers/Microsoft.AppPlatform/Spring`, { ...p }, undefined, o);
  }

  /** `POST .../locations/{location}/checkNameAvailability` — check a Service name. */
  servicesCheckNameAvailability(
    p: SubscriptionParams & { location: string },
    body: NameAvailabilityParameters,
    o?: RequestOptions
  ): Promise<NameAvailability> {
    return this.request("POST", `${P}/locations/{location}/checkNameAvailability`, { ...p }, body, o);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring` — list in a group. */
  servicesList(p: ResourceGroupParams, o?: RequestOptions): Promise<ServiceResourceList> {
    return this.request("GET", `${R}/Spring`, { ...p }, undefined, o);
  }

  /** `GET .../Spring/{serviceName}` — get one Service. */
  servicesGet(p: ServiceParams, o?: RequestOptions): Promise<ServiceResource> {
    return this.request("GET", V, { ...p }, undefined, o);
  }

  /** `PUT .../Spring/{serviceName}` — create or update a Service (long running). */
  servicesCreateOrUpdate(p: ServiceParams, body: ResourceWrite, o?: RequestOptions): Promise<ServiceResource> {
    return this.request("PUT", V, { ...p }, body, o);
  }

  /** `PATCH .../Spring/{serviceName}` — update an existing Service (long running). */
  servicesUpdate(p: ServiceParams, body: ResourceWrite, o?: RequestOptions): Promise<ServiceResource> {
    return this.request("PATCH", V, { ...p }, body, o);
  }

  /** `DELETE .../Spring/{serviceName}` — delete a Service (long running). */
  servicesDelete(p: ServiceParams, o?: RequestOptions): Promise<void> {
    return this.request("DELETE", V, { ...p }, undefined, o);
  }

  /** `POST .../Spring/{serviceName}/listTestKeys` — list test keys of a Service. */
  servicesListTestKeys(p: ServiceParams, o?: RequestOptions): Promise<TestKeys> {
    return this.request("POST", `${V}/listTestKeys`, { ...p }, undefined, o);
  }

  /** `POST .../Spring/{serviceName}/enableTestEndpoint` — enable the test endpoint. */
  servicesEnableTestEndpoint(p: ServiceParams, o?: RequestOptions): Promise<TestKeys> {
    return this.request("POST", `${V}/enableTestEndpoint`, { ...p }, undefined, o);
  }

  /** `POST .../Spring/{serviceName}/disableTestEndpoint` — disable the test endpoint. */
  servicesDisableTestEndpoint(p: ServiceParams, o?: RequestOptions): Promise<void> {
    return this.request("POST", `${V}/disableTestEndpoint`, { ...p }, undefined, o);
  }

  /** `POST .../Spring/{serviceName}/regenerateTestKey` — regenerate one test key. */
  servicesRegenerateTestKey(
    p: ServiceParams,
    body: RegenerateTestKeyRequestPayload,
    o?: RequestOptions
  ): Promise<TestKeys> {
    return this.request("POST", `${V}/regenerateTestKey`, { ...p }, body, o);
  }

  /** `GET .../apps` — list Apps of a Service. */
  appsList(p: ServiceParams, o?: RequestOptions): Promise<AppResourceCollection> {
    return this.request("GET", `${V}/apps`, { ...p }, undefined, o);
  }

  /** `GET .../apps/{appName}` — get one App (optional `syncStatus` query). */
  appsGet(
    p: AppParams,
    query: { readonly syncStatus?: string } = {},
    o?: RequestOptions
  ): Promise<AppResource> {
    return this.request("GET", A, { ...p }, undefined, o, { syncStatus: query.syncStatus });
  }

  /** `PUT .../apps/{appName}` — create or update an App (long running). */
  appsCreateOrUpdate(p: AppParams, body: ResourceWrite, o?: RequestOptions): Promise<AppResource> {
    return this.request("PUT", A, { ...p }, body, o);
  }

  /** `PATCH .../apps/{appName}` — update an App (long running). */
  appsUpdate(p: AppParams, body: ResourceWrite, o?: RequestOptions): Promise<AppResource> {
    return this.request("PATCH", A, { ...p }, body, o);
  }

  /** `DELETE .../apps/{appName}` — delete an App. */
  appsDelete(p: AppParams, o?: RequestOptions): Promise<void> {
    return this.request("DELETE", A, { ...p }, undefined, o);
  }

  /** `POST .../apps/{appName}/getResourceUploadUrl` — get an upload URL for App artifacts. */
  appsGetResourceUploadUrl(p: AppParams, o?: RequestOptions): Promise<ResourceUploadDefinition> {
    return this.request("POST", `${A}/getResourceUploadUrl`, { ...p }, undefined, o);
  }

  /** `GET .../apps/{appName}/bindings` — list Bindings of an App. */
  bindingsList(p: AppParams, o?: RequestOptions): Promise<BindingResourceCollection> {
    return this.request("GET", `${A}/bindings`, { ...p }, undefined, o);
  }

  /** `GET .../bindings/{bindingName}` — get one Binding. */
  bindingsGet(p: BindingParams, o?: RequestOptions): Promise<BindingResource> {
    return this.request("GET", B, { ...p }, undefined, o);
  }

  /** `PUT .../bindings/{bindingName}` — create or update a Binding. */
  bindingsCreateOrUpdate(p: BindingParams, body: ResourceWrite, o?: RequestOptions): Promise<BindingResource> {
    return this.request("PUT", B, { ...p }, body, o);
  }

  /** `PATCH .../bindings/{bindingName}` — update a Binding. */
  bindingsUpdate(p: BindingParams, body: ResourceWrite, o?: RequestOptions): Promise<BindingResource> {
    return this.request("PATCH", B, { ...p }, body, o);
  }

  /** `DELETE .../bindings/{bindingName}` — delete a Binding. */
  bindingsDelete(p: BindingParams, o?: RequestOptions): Promise<void> {
    return this.request("DELETE", B, { ...p }, undefined, o);
  }

  /** `GET .../deployments` — list Deployments of an App (optional `version` filter). */
  deploymentsList(
    p: AppParams,
    query: { readonly version?: readonly string[] } = {},
    o?: RequestOptions
  ): Promise<DeploymentResourceCollection> {
    return this.request("GET", `${A}/deployments`, { ...p }, undefined, o, { version: query.version });
  }

  /** `GET .../deployments/{deploymentName}` — get one Deployment. */
  deploymentsGet(p: DeploymentParams, o?: RequestOptions): Promise<DeploymentResource> {
    return this.request("GET", D, { ...p }, undefined, o);
  }

  /** `PUT .../deployments/{deploymentName}` — create or update a Deployment (long running). */
  deploymentsCreateOrUpdate(
    p: DeploymentParams,
    body: ResourceWrite,
    o?: RequestOptions
  ): Promise<DeploymentResource> {
    return this.request("PUT", D, { ...p }, body, o);
  }

  /** `PATCH .../deployments/{deploymentName}` — update a Deployment (long running). */
  deploymentsUpdate(p: DeploymentParams, body: ResourceWrite, o?: RequestOptions): Promise<DeploymentResource> {
    return this.request("PATCH", D, { ...p }, body, o);
  }

  /** `DELETE .../deployments/{deploymentName}` — delete a Deployment. */
  deploymentsDelete(p: DeploymentParams, o?: RequestOptions): Promise<void> {
    return this.request("DELETE", D, { ...p }, undefined, o);
  }

  /** `POST .../deployments/{deploymentName}/getLogFileUrl` — get the deployment log file URL. */
  deploymentsGetLogFileUrl(p: DeploymentParams, o?: RequestOptions): Promise<LogFileUrlResponse> {
    return this.request("POST", `${D}/getLogFileUrl`, { ...p }, undefined, o);
  }

  /** `POST .../deployments/{deploymentName}/restart` — restart a Deployment (long running). */
  deploymentsRestart(p: DeploymentParams, o?: RequestOptions): Promise<void> {
    return this.request("POST", `${D}/restart`, { ...p }, undefined, o);
  }

  /** `POST .../deployments/{deploymentName}/start` — start a Deployment (long running). */
  deploymentsStart(p: DeploymentParams, o?: RequestOptions): Promise<void> {
    return this.request("POST", `${D}/start`, { ...p }, undefined, o);
  }

  /** `POST .../deployments/{deploymentName}/stop` — stop a Deployment (long running). */
  deploymentsStop(p: DeploymentParams, o?: RequestOptions): Promise<void> {
    return this.request("POST", `${D}/stop`, { ...p }, undefined, o);
  }

  /** `GET .../Spring/{serviceName}/deployments` — list every Deployment in a Service. */
  deploymentsListClusterAllDeployments(
    p: ServiceParams,
    query: { readonly version?: readonly string[] } = {},
    o?: RequestOptions
  ): Promise<DeploymentResourceCollection> {
    return this.request("GET", `${V}/deployments`, { ...p }, undefined, o, { version: query.version });
  }

  private async resolveToken(): Promise<string | undefined> {
    return typeof this.accessToken === "function" ? await this.accessToken() : this.accessToken;
  }

  private async request<T>(
    method: string,
    path: string,
    params: Record<string, PathValue>,
    body?: unknown,
    o: RequestOptions = {},
    query: Record<string, QueryValue> = {}
  ): Promise<T> {
    const url = this.buildUrl(path, params, { ...query, "api-version": o.apiVersion ?? this.apiVersion });
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const retries = this.maxRetries;
    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      o.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, cleanHeader(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", cleanHeader(`Bearer ${token}`));
        }
        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok, response.status);
        if (response.ok) {
          return parsed as T;
        }
        if (!RETRYABLE.has(response.status) || attempt >= retries) {
          throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
        }
        await sleep(this.retryDelay(response, attempt));
      } catch (error) {
        if (error instanceof ApiError || attempt >= retries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        o.signal?.removeEventListener("abort", forward);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    return Number.isFinite(retryAfter) && retryAfter > 0
      ? Math.min(retryAfter * 1000, 2_000)
      : this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}
