/**
 * Zero-dependency TypeScript SDK for the Azure Time Series Insights management
 * API (`apisguru-apis-azure.com-timeseriesinsights-2018-08-15-preview-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.TimeSeriesInsights/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.TimeSeriesInsights/environments",
    operationId: "Environments_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments",
    operationId: "Environments_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}",
    operationId: "Environments_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}",
    operationId: "Environments_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}",
    operationId: "Environments_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}",
    operationId: "Environments_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/accessPolicies",
    operationId: "AccessPolicies_ListByEnvironment",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/accessPolicies/{accessPolicyName}",
    operationId: "AccessPolicies_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/accessPolicies/{accessPolicyName}",
    operationId: "AccessPolicies_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/accessPolicies/{accessPolicyName}",
    operationId: "AccessPolicies_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/accessPolicies/{accessPolicyName}",
    operationId: "AccessPolicies_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/eventSources",
    operationId: "EventSources_ListByEnvironment",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/eventSources/{eventSourceName}",
    operationId: "EventSources_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/eventSources/{eventSourceName}",
    operationId: "EventSources_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/eventSources/{eventSourceName}",
    operationId: "EventSources_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/eventSources/{eventSourceName}",
    operationId: "EventSources_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/referenceDataSets",
    operationId: "ReferenceDataSets_ListByEnvironment",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/referenceDataSets/{referenceDataSetName}",
    operationId: "ReferenceDataSets_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/referenceDataSets/{referenceDataSetName}",
    operationId: "ReferenceDataSets_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/referenceDataSets/{referenceDataSetName}",
    operationId: "ReferenceDataSets_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/referenceDataSets/{referenceDataSetName}",
    operationId: "ReferenceDataSets_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Provisioning state of a resource. */
export type ProvisioningState = "Accepted" | "Creating" | "Updating" | "Succeeded" | "Failed" | "Deleting";

/** The kind of an environment. */
export type EnvironmentKind = "Standard" | "LongTerm";

/** The kind of an event source. */
export type EventSourceKind = "Microsoft.EventHub" | "Microsoft.IoTHub";

/** A role granted to a principal on an environment. */
export type AccessPolicyRole = "Reader" | "Contributor";

/** An Azure resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** A resource tracked by Azure Resource Manager. */
export interface TrackedResource extends Resource {
  readonly location: string;
  readonly tags?: Record<string, string>;
}

/** Properties common to all tracked resources. */
export interface ResourceProperties {
  readonly creationTime?: string;
  readonly provisioningState?: ProvisioningState;
}

/** The sku of a Time Series Insights resource. */
export interface Sku {
  readonly capacity: number;
  readonly name: "S1" | "S2" | "P1" | "L1";
}

/** One property of a time series id or partition key. */
export interface TimeSeriesIdProperty {
  readonly name?: string;
  readonly type?: "String";
}

/** Warm store configuration of an environment. */
export interface WarmStoreConfigurationProperties {
  readonly dataRetention: string;
}

/** Long-term storage configuration supplied on create/update. */
export interface LongTermStorageConfigurationInput {
  readonly accountName: string;
  readonly managementKey: string;
}

/** Long-term storage configuration returned by the service. */
export interface LongTermStorageConfigurationOutput {
  readonly accountName: string;
}

/** Mutable long-term storage configuration. */
export interface LongTermStorageConfigurationMutableProperties {
  readonly managementKey: string;
}

/** Details about an environment state. */
export interface EnvironmentStateDetails {
  readonly code?: string;
  readonly message?: string;
}

/** Ingress status of an environment. */
export interface IngressEnvironmentStatus {
  readonly state?: "Disabled" | "Ready" | "Running" | "Paused" | "Unknown";
  readonly stateDetails?: EnvironmentStateDetails;
}

/** Warm storage properties usage details. */
export interface WarmStoragePropertiesUsageStateDetails {
  readonly currentCount?: number;
  readonly maxCount?: number;
}

/** Warm storage properties usage. */
export interface WarmStoragePropertiesUsage {
  readonly state?: "Ok" | "Error" | "Unknown";
  readonly stateDetails?: WarmStoragePropertiesUsageStateDetails;
}

/** Warm storage status of an environment. */
export interface WarmStorageEnvironmentStatus {
  readonly propertiesUsage?: WarmStoragePropertiesUsage;
}

/** Status of an environment. */
export interface EnvironmentStatus {
  readonly ingress?: IngressEnvironmentStatus;
  readonly warmStorage?: WarmStorageEnvironmentStatus;
}

/** Properties of an environment. */
export interface EnvironmentResourceProperties extends ResourceProperties {
  readonly dataAccessFqdn?: string;
  readonly dataAccessId?: string;
  readonly status?: EnvironmentStatus;
}

/** Standard environment creation properties. */
export interface StandardEnvironmentCreationProperties {
  readonly dataRetentionTime: string;
  readonly partitionKeyProperties?: readonly TimeSeriesIdProperty[];
  readonly storageLimitExceededBehavior?: "PurgeOldData" | "PauseIngress";
}

/** Mutable standard environment properties. */
export interface StandardEnvironmentMutableProperties {
  readonly dataRetentionTime?: string;
  readonly partitionKeyProperties?: readonly TimeSeriesIdProperty[];
  readonly storageLimitExceededBehavior?: "PurgeOldData" | "PauseIngress";
}

/** Standard environment resource properties. */
export interface StandardEnvironmentResourceProperties
  extends StandardEnvironmentCreationProperties,
    EnvironmentResourceProperties {}

/** Long-term environment creation properties. */
export interface LongTermEnvironmentCreationProperties {
  readonly storageConfiguration: LongTermStorageConfigurationInput;
  readonly timeSeriesIdProperties: readonly TimeSeriesIdProperty[];
  readonly warmStoreConfiguration?: WarmStoreConfigurationProperties;
}

/** Mutable long-term environment properties. */
export interface LongTermEnvironmentMutableProperties {
  readonly storageConfiguration?: LongTermStorageConfigurationMutableProperties;
  readonly warmStoreConfiguration?: WarmStoreConfigurationProperties;
}

/** Long-term environment resource properties. */
export interface LongTermEnvironmentResourceProperties extends EnvironmentResourceProperties {
  readonly storageConfiguration: LongTermStorageConfigurationOutput;
  readonly timeSeriesIdProperties: readonly TimeSeriesIdProperty[];
  readonly warmStoreConfiguration?: WarmStoreConfigurationProperties;
}

/** An environment resource. */
export interface EnvironmentResource extends TrackedResource {
  readonly kind: EnvironmentKind;
  readonly sku: Sku;
  readonly properties?: StandardEnvironmentResourceProperties | LongTermEnvironmentResourceProperties;
}

/** Base environment create/update parameters. */
export interface EnvironmentCreateOrUpdateParameters {
  readonly location: string;
  readonly tags?: Record<string, string>;
  readonly kind: EnvironmentKind;
  readonly sku: Sku;
}

/** Standard environment create/update parameters. */
export interface StandardEnvironmentCreateOrUpdateParameters extends EnvironmentCreateOrUpdateParameters {
  readonly properties: StandardEnvironmentCreationProperties;
}

/** Long-term environment create/update parameters. */
export interface LongTermEnvironmentCreateOrUpdateParameters extends EnvironmentCreateOrUpdateParameters {
  readonly properties: LongTermEnvironmentCreationProperties;
}

/** Base environment update parameters. */
export interface EnvironmentUpdateParameters {
  readonly tags?: Record<string, string>;
}

/** Standard environment update parameters. */
export interface StandardEnvironmentUpdateParameters extends EnvironmentUpdateParameters {
  readonly properties?: StandardEnvironmentMutableProperties;
  readonly sku?: Sku;
}

/** Long-term environment update parameters. */
export interface LongTermEnvironmentUpdateParameters extends EnvironmentUpdateParameters {
  readonly properties?: LongTermEnvironmentMutableProperties;
}

/** The response of the List Environments operation. */
export interface EnvironmentListResponse {
  readonly value?: readonly EnvironmentResource[];
}

/** Mutable access policy properties. */
export interface AccessPolicyMutableProperties {
  readonly description?: string;
  readonly roles?: readonly AccessPolicyRole[];
}

/** Access policy resource properties. */
export interface AccessPolicyResourceProperties extends AccessPolicyMutableProperties {
  readonly principalObjectId?: string;
}

/** An access policy resource. */
export interface AccessPolicyResource extends Resource {
  readonly properties?: AccessPolicyResourceProperties;
}

/** Parameters used to create an access policy. */
export interface AccessPolicyCreateOrUpdateParameters {
  readonly properties: AccessPolicyResourceProperties;
}

/** Parameters used to update an access policy. */
export interface AccessPolicyUpdateParameters {
  readonly properties?: AccessPolicyMutableProperties;
}

/** The response of the List access policies operation. */
export interface AccessPolicyListResponse {
  readonly value?: readonly AccessPolicyResource[];
}

/** An object representing the local timestamp property. */
export interface LocalTimestamp {
  readonly format?: "Embedded" | "Iana" | "TimeSpan";
  readonly timeZoneOffset?: { readonly propertyName?: string };
}

/** Properties common to event sources. */
export interface EventSourceCommonProperties extends ResourceProperties {
  readonly timestampPropertyName?: string;
}

/** Properties of an Azure event source. */
export interface AzureEventSourceProperties extends EventSourceCommonProperties {
  readonly eventSourceResourceId: string;
}

/** Common properties of an Event Hub event source. */
export interface EventHubEventSourceCommonProperties extends AzureEventSourceProperties {
  readonly consumerGroupName: string;
  readonly eventHubName: string;
  readonly keyName: string;
  readonly serviceBusNamespace: string;
}

/** Creation properties of an Event Hub event source. */
export interface EventHubEventSourceCreationProperties extends EventHubEventSourceCommonProperties {
  readonly sharedAccessKey: string;
}

/** Resource properties of an Event Hub event source. */
export interface EventHubEventSourceResourceProperties extends EventHubEventSourceCommonProperties {}

/** Mutable Event Hub event source properties. */
export interface EventHubEventSourceMutableProperties extends EventSourceMutableProperties {
  readonly sharedAccessKey?: string;
}

/** Common properties of an IoT Hub event source. */
export interface IoTHubEventSourceCommonProperties extends AzureEventSourceProperties {
  readonly consumerGroupName: string;
  readonly iotHubName: string;
  readonly keyName: string;
}

/** Creation properties of an IoT Hub event source. */
export interface IoTHubEventSourceCreationProperties extends IoTHubEventSourceCommonProperties {
  readonly sharedAccessKey: string;
}

/** Resource properties of an IoT Hub event source. */
export interface IoTHubEventSourceResourceProperties extends IoTHubEventSourceCommonProperties {}

/** Mutable IoT Hub event source properties. */
export interface IoTHubEventSourceMutableProperties extends EventSourceMutableProperties {
  readonly sharedAccessKey?: string;
}

/** Mutable event source properties. */
export interface EventSourceMutableProperties {
  readonly localTimestamp?: LocalTimestamp;
  readonly timestampPropertyName?: string;
}

/** An event source resource. */
export interface EventSourceResource extends TrackedResource {
  readonly kind: EventSourceKind;
}

/** Base event source create/update parameters. */
export interface EventSourceCreateOrUpdateParameters {
  readonly location: string;
  readonly tags?: Record<string, string>;
  readonly kind: EventSourceKind;
}

/** Event Hub event source create/update parameters. */
export interface EventHubEventSourceCreateOrUpdateParameters extends EventSourceCreateOrUpdateParameters {
  readonly properties: EventHubEventSourceCreationProperties;
}

/** IoT Hub event source create/update parameters. */
export interface IoTHubEventSourceCreateOrUpdateParameters extends EventSourceCreateOrUpdateParameters {
  readonly properties: IoTHubEventSourceCreationProperties;
}

/** Base event source update parameters. */
export interface EventSourceUpdateParameters {
  readonly tags?: Record<string, string>;
}

/** Event Hub event source update parameters. */
export interface EventHubEventSourceUpdateParameters extends EventSourceUpdateParameters {
  readonly properties?: EventHubEventSourceMutableProperties;
}

/** IoT Hub event source update parameters. */
export interface IoTHubEventSourceUpdateParameters extends EventSourceUpdateParameters {
  readonly properties?: IoTHubEventSourceMutableProperties;
}

/** The response of the List EventSources operation. */
export interface EventSourceListResponse {
  readonly value?: readonly EventSourceResource[];
}

/** A key property of a reference data set. */
export interface ReferenceDataSetKeyProperty {
  readonly name?: string;
  readonly type?: "String" | "Double" | "Bool" | "DateTime";
}

/** Creation properties of a reference data set. */
export interface ReferenceDataSetCreationProperties {
  readonly dataStringComparisonBehavior?: "Ordinal" | "OrdinalIgnoreCase";
  readonly keyProperties: readonly ReferenceDataSetKeyProperty[];
}

/** Reference data set resource properties. */
export interface ReferenceDataSetResourceProperties
  extends ReferenceDataSetCreationProperties,
    ResourceProperties {}

/** A reference data set resource. */
export interface ReferenceDataSetResource extends TrackedResource {
  readonly properties?: ReferenceDataSetResourceProperties;
}

/** Parameters used to create a reference data set. */
export interface ReferenceDataSetCreateOrUpdateParameters {
  readonly location: string;
  readonly tags?: Record<string, string>;
  readonly properties: ReferenceDataSetCreationProperties;
}

/** Parameters used to update a reference data set. */
export interface ReferenceDataSetUpdateParameters {
  readonly tags?: Record<string, string>;
}

/** The response of the List Reference Data Sets operation. */
export interface ReferenceDataSetListResponse {
  readonly value?: readonly ReferenceDataSetResource[];
}

/** Display information for an operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** A Time Series Insights REST API operation. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
}

/** Result of the request to list Time Series Insights operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** Describes a particular API error. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly details?: readonly CloudErrorBody[];
  readonly message?: string;
  readonly target?: string;
}

/** Contains information about an API error. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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

/** Parameters identifying one environment. */
export interface EnvironmentParams {
  readonly resourceGroupName: string;
  readonly environmentName: string;
}

/** Parameters identifying one access policy. */
export interface AccessPolicyParams extends EnvironmentParams {
  readonly accessPolicyName: string;
}

/** Parameters identifying one event source. */
export interface EventSourceParams extends EnvironmentParams {
  readonly eventSourceName: string;
}

/** Parameters identifying one reference data set. */
export interface ReferenceDataSetParams extends EnvironmentParams {
  readonly referenceDataSetName: string;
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

/** Default API root taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Default `api-version` query parameter value. */
export const DEFAULT_API_VERSION = "2018-08-15-preview";

const PROVIDER_PATH = "/providers/Microsoft.TimeSeriesInsights";
const SUBSCRIPTION_ENVIRONMENTS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.TimeSeriesInsights/environments";
const ENVIRONMENTS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments";
const ENVIRONMENT_PATH = `${ENVIRONMENTS_PATH}/{environmentName}`;
const ACCESS_POLICIES_PATH = `${ENVIRONMENT_PATH}/accessPolicies`;
const ACCESS_POLICY_PATH = `${ACCESS_POLICIES_PATH}/{accessPolicyName}`;
const EVENT_SOURCES_PATH = `${ENVIRONMENT_PATH}/eventSources`;
const EVENT_SOURCE_PATH = `${EVENT_SOURCES_PATH}/{eventSourceName}`;
const REFERENCE_DATA_SETS_PATH = `${ENVIRONMENT_PATH}/referenceDataSets`;
const REFERENCE_DATA_SET_PATH = `${REFERENCE_DATA_SETS_PATH}/{referenceDataSetName}`;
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
 * Typed client for the Azure Time Series Insights management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken, subscriptionId });
 * const environments = await client.listEnvironmentsBySubscription();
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
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.TimeSeriesInsights/operations` — list provider operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      `${PROVIDER_PATH}/operations`,
      {},
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../subscriptions/{subscriptionId}/.../environments` — list environments in a subscription. */
  async listEnvironmentsBySubscription(options: RequestOptions = {}): Promise<EnvironmentListResponse> {
    return this.request<EnvironmentListResponse>(
      "GET",
      SUBSCRIPTION_ENVIRONMENTS_PATH,
      {},
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../environments` — list environments in a resource group. */
  async listEnvironmentsByResourceGroup(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<EnvironmentListResponse> {
    return this.request<EnvironmentListResponse>(
      "GET",
      ENVIRONMENTS_PATH,
      { resourceGroupName },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../environments/{environmentName}` — get one environment. */
  async getEnvironment(
    params: EnvironmentParams,
    expand?: string,
    options: RequestOptions = {}
  ): Promise<EnvironmentResource> {
    return this.request<EnvironmentResource>(
      "GET",
      ENVIRONMENT_PATH,
      { ...params },
      { $expand: expand, "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../environments/{environmentName}` — create or update an environment (long running). */
  async createOrUpdateEnvironment(
    params: EnvironmentParams,
    body: StandardEnvironmentCreateOrUpdateParameters | LongTermEnvironmentCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<EnvironmentResource> {
    return this.request<EnvironmentResource>(
      "PUT",
      ENVIRONMENT_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PATCH .../environments/{environmentName}` — update an environment (long running). */
  async updateEnvironment(
    params: EnvironmentParams,
    body: StandardEnvironmentUpdateParameters | LongTermEnvironmentUpdateParameters,
    options: RequestOptions = {}
  ): Promise<EnvironmentResource> {
    return this.request<EnvironmentResource>(
      "PATCH",
      ENVIRONMENT_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../environments/{environmentName}` — delete an environment. */
  async deleteEnvironment(params: EnvironmentParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      ENVIRONMENT_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../environments/{environmentName}/accessPolicies` — list access policies. */
  async listAccessPolicies(
    params: EnvironmentParams,
    options: RequestOptions = {}
  ): Promise<AccessPolicyListResponse> {
    return this.request<AccessPolicyListResponse>(
      "GET",
      ACCESS_POLICIES_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../accessPolicies/{accessPolicyName}` — get one access policy. */
  async getAccessPolicy(params: AccessPolicyParams, options: RequestOptions = {}): Promise<AccessPolicyResource> {
    return this.request<AccessPolicyResource>(
      "GET",
      ACCESS_POLICY_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../accessPolicies/{accessPolicyName}` — create or update an access policy. */
  async createOrUpdateAccessPolicy(
    params: AccessPolicyParams,
    body: AccessPolicyCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<AccessPolicyResource> {
    return this.request<AccessPolicyResource>(
      "PUT",
      ACCESS_POLICY_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PATCH .../accessPolicies/{accessPolicyName}` — update an access policy. */
  async updateAccessPolicy(
    params: AccessPolicyParams,
    body: AccessPolicyUpdateParameters,
    options: RequestOptions = {}
  ): Promise<AccessPolicyResource> {
    return this.request<AccessPolicyResource>(
      "PATCH",
      ACCESS_POLICY_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../accessPolicies/{accessPolicyName}` — delete an access policy. */
  async deleteAccessPolicy(params: AccessPolicyParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      ACCESS_POLICY_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../environments/{environmentName}/eventSources` — list event sources. */
  async listEventSources(params: EnvironmentParams, options: RequestOptions = {}): Promise<EventSourceListResponse> {
    return this.request<EventSourceListResponse>(
      "GET",
      EVENT_SOURCES_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../eventSources/{eventSourceName}` — get one event source. */
  async getEventSource(params: EventSourceParams, options: RequestOptions = {}): Promise<EventSourceResource> {
    return this.request<EventSourceResource>(
      "GET",
      EVENT_SOURCE_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../eventSources/{eventSourceName}` — create or update an event source. */
  async createOrUpdateEventSource(
    params: EventSourceParams,
    body: EventHubEventSourceCreateOrUpdateParameters | IoTHubEventSourceCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<EventSourceResource> {
    return this.request<EventSourceResource>(
      "PUT",
      EVENT_SOURCE_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PATCH .../eventSources/{eventSourceName}` — update an event source. */
  async updateEventSource(
    params: EventSourceParams,
    body: EventHubEventSourceUpdateParameters | IoTHubEventSourceUpdateParameters,
    options: RequestOptions = {}
  ): Promise<EventSourceResource> {
    return this.request<EventSourceResource>(
      "PATCH",
      EVENT_SOURCE_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../eventSources/{eventSourceName}` — delete an event source. */
  async deleteEventSource(params: EventSourceParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      EVENT_SOURCE_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../environments/{environmentName}/referenceDataSets` — list reference data sets. */
  async listReferenceDataSets(
    params: EnvironmentParams,
    options: RequestOptions = {}
  ): Promise<ReferenceDataSetListResponse> {
    return this.request<ReferenceDataSetListResponse>(
      "GET",
      REFERENCE_DATA_SETS_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../referenceDataSets/{referenceDataSetName}` — get one reference data set. */
  async getReferenceDataSet(
    params: ReferenceDataSetParams,
    options: RequestOptions = {}
  ): Promise<ReferenceDataSetResource> {
    return this.request<ReferenceDataSetResource>(
      "GET",
      REFERENCE_DATA_SET_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../referenceDataSets/{referenceDataSetName}` — create or update a reference data set. */
  async createOrUpdateReferenceDataSet(
    params: ReferenceDataSetParams,
    body: ReferenceDataSetCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<ReferenceDataSetResource> {
    return this.request<ReferenceDataSetResource>(
      "PUT",
      REFERENCE_DATA_SET_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PATCH .../referenceDataSets/{referenceDataSetName}` — update a reference data set. */
  async updateReferenceDataSet(
    params: ReferenceDataSetParams,
    body: ReferenceDataSetUpdateParameters,
    options: RequestOptions = {}
  ): Promise<ReferenceDataSetResource> {
    return this.request<ReferenceDataSetResource>(
      "PATCH",
      REFERENCE_DATA_SET_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../referenceDataSets/{referenceDataSetName}` — delete a reference data set. */
  async deleteReferenceDataSet(params: ReferenceDataSetParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      REFERENCE_DATA_SET_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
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
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, query);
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
