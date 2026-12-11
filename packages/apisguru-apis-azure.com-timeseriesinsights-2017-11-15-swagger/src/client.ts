/**
 * Zero-dependency TypeScript SDK for the Azure Time Series Insights resource
 * manager API (`apisguru-apis-azure.com-timeseriesinsights-2017-11-15-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import {
  assertSafeBaseUrl,
  assertSafeKeys,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePathParam,
} from "./security";
import { createTokenCache } from "./token";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const PROVIDER = "/providers/Microsoft.TimeSeriesInsights";
const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const ENVIRONMENTS_BY_SUBSCRIPTION = `${SUB}/providers/Microsoft.TimeSeriesInsights/environments`;
const ENVIRONMENTS_BY_GROUP = `${RG}/providers/Microsoft.TimeSeriesInsights/environments`;
const ENVIRONMENT = `${ENVIRONMENTS_BY_GROUP}/{environmentName}`;
const ACCESS_POLICIES = `${ENVIRONMENT}/accessPolicies`;
const ACCESS_POLICY = `${ACCESS_POLICIES}/{accessPolicyName}`;
const EVENT_SOURCES = `${ENVIRONMENT}/eventSources`;
const EVENT_SOURCE = `${EVENT_SOURCES}/{eventSourceName}`;
const REFERENCE_DATA_SETS = `${ENVIRONMENT}/referenceDataSets`;
const REFERENCE_DATA_SET = `${REFERENCE_DATA_SETS}/{referenceDataSetName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${PROVIDER}/operations`, operationId: "Operations_List" },
  { method: "GET", path: ENVIRONMENTS_BY_SUBSCRIPTION, operationId: "Environments_ListBySubscription" },
  { method: "GET", path: ENVIRONMENTS_BY_GROUP, operationId: "Environments_ListByResourceGroup" },
  { method: "DELETE", path: ENVIRONMENT, operationId: "Environments_Delete" },
  { method: "GET", path: ENVIRONMENT, operationId: "Environments_Get" },
  { method: "PATCH", path: ENVIRONMENT, operationId: "Environments_Update" },
  { method: "PUT", path: ENVIRONMENT, operationId: "Environments_CreateOrUpdate" },
  { method: "GET", path: ACCESS_POLICIES, operationId: "AccessPolicies_ListByEnvironment" },
  { method: "DELETE", path: ACCESS_POLICY, operationId: "AccessPolicies_Delete" },
  { method: "GET", path: ACCESS_POLICY, operationId: "AccessPolicies_Get" },
  { method: "PATCH", path: ACCESS_POLICY, operationId: "AccessPolicies_Update" },
  { method: "PUT", path: ACCESS_POLICY, operationId: "AccessPolicies_CreateOrUpdate" },
  { method: "GET", path: EVENT_SOURCES, operationId: "EventSources_ListByEnvironment" },
  { method: "DELETE", path: EVENT_SOURCE, operationId: "EventSources_Delete" },
  { method: "GET", path: EVENT_SOURCE, operationId: "EventSources_Get" },
  { method: "PATCH", path: EVENT_SOURCE, operationId: "EventSources_Update" },
  { method: "PUT", path: EVENT_SOURCE, operationId: "EventSources_CreateOrUpdate" },
  { method: "GET", path: REFERENCE_DATA_SETS, operationId: "ReferenceDataSets_ListByEnvironment" },
  { method: "DELETE", path: REFERENCE_DATA_SET, operationId: "ReferenceDataSets_Delete" },
  { method: "GET", path: REFERENCE_DATA_SET, operationId: "ReferenceDataSets_Get" },
  { method: "PATCH", path: REFERENCE_DATA_SET, operationId: "ReferenceDataSets_Update" },
  { method: "PUT", path: REFERENCE_DATA_SET, operationId: "ReferenceDataSets_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Provisioning state of a Time Series Insights resource. */
export type ProvisioningState = "Accepted" | "Creating" | "Updating" | "Succeeded" | "Failed" | "Deleting";

/** Pricing tier of an environment SKU. */
export type SkuName = "S1" | "S2";

/** Behaviour when the environment capacity is exceeded. */
export type StorageLimitExceededBehavior = "PurgeOldData" | "PauseIngress";

/** Role granted to a principal on an environment. */
export type AccessPolicyRole = "Reader" | "Contributor";

/** State of the ingress pipeline of an environment. */
export type IngressState = "Disabled" | "Ready" | "Running" | "Paused" | "Unknown";

/** Kind discriminator of an event source. */
export type EventSourceKind = "Microsoft.EventHub" | "Microsoft.IoTHub";

/** Type of a reference data set key property. */
export type ReferenceDataKeyPropertyType = "String" | "Double" | "Bool" | "DateTime";

/** Key comparison behaviour of a reference data set. */
export type DataStringComparisonBehavior = "Ordinal" | "OrdinalIgnoreCase";

/** Format of the local timestamp property. */
export type LocalTimestampFormat = "Embedded" | "Iana" | "TimeSpan";

/** Time Series Insights resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Time Series Insights resource tracked by Azure Resource Manager. */
export interface TrackedResource extends Resource {
  readonly location: string;
  readonly tags?: Record<string, string>;
}

/** Properties shared by all tracked resources. */
export interface ResourceProperties {
  readonly creationTime?: string;
  readonly provisioningState?: ProvisioningState;
}

/** Properties required to create or update any tracked resource. */
export interface CreateOrUpdateTrackedResourceProperties {
  readonly location: string;
  readonly tags?: Record<string, string>;
}

/** The SKU determines capacity, SLA and billing rate of an environment. */
export interface Sku {
  readonly name: SkuName;
  readonly capacity: number;
}

/** One partition key property of an environment. */
export interface PartitionKeyProperty {
  readonly name?: string;
  readonly type?: "String";
}

/** Properties used to create an environment. */
export interface EnvironmentCreationProperties {
  readonly dataRetentionTime: string;
  readonly partitionKeyProperties?: readonly PartitionKeyProperty[];
  readonly storageLimitExceededBehavior?: StorageLimitExceededBehavior;
}

/** Mutable environment properties. */
export interface EnvironmentMutableProperties {
  readonly dataRetentionTime?: string;
  readonly partitionKeyProperties?: readonly PartitionKeyProperty[];
  readonly storageLimitExceededBehavior?: StorageLimitExceededBehavior;
}

/** Detail about the state an environment is in. */
export interface EnvironmentStateDetails {
  readonly code?: string;
  readonly message?: string;
}

/** Status of ingress on an environment. */
export interface IngressEnvironmentStatus {
  readonly state?: IngressState;
  readonly stateDetails?: EnvironmentStateDetails;
}

/** Status of an environment and its internal state. */
export interface EnvironmentStatus {
  readonly ingress?: IngressEnvironmentStatus;
}

/** Properties of an environment resource. */
export interface EnvironmentResourceProperties extends EnvironmentCreationProperties, ResourceProperties {
  readonly dataAccessFqdn?: string;
  readonly dataAccessId?: string;
  readonly status?: EnvironmentStatus;
}

/** An environment: a set of time-series data available for query. */
export interface EnvironmentResource extends TrackedResource {
  readonly sku?: Sku;
  readonly properties?: EnvironmentResourceProperties;
}

/** Response of the List Environments operation. */
export interface EnvironmentListResponse {
  readonly value?: readonly EnvironmentResource[];
}

/** Parameters supplied to create or update an environment. */
export interface EnvironmentCreateOrUpdateParameters extends CreateOrUpdateTrackedResourceProperties {
  readonly sku: Sku;
  readonly properties: EnvironmentCreationProperties;
}

/** Parameters supplied to update an environment. */
export interface EnvironmentUpdateParameters {
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
  readonly properties?: EnvironmentMutableProperties;
}

/** Properties of an access policy resource. */
export interface AccessPolicyResourceProperties {
  readonly description?: string;
  readonly principalObjectId?: string;
  readonly roles?: readonly AccessPolicyRole[];
}

/** Mutable access policy properties. */
export interface AccessPolicyMutableProperties {
  readonly description?: string;
  readonly roles?: readonly AccessPolicyRole[];
}

/** An access policy granting a principal access to an environment. */
export interface AccessPolicyResource extends Resource {
  readonly properties?: AccessPolicyResourceProperties;
}

/** Response of the List access policies operation. */
export interface AccessPolicyListResponse {
  readonly value?: readonly AccessPolicyResource[];
}

/** Parameters supplied to create or update an access policy. */
export interface AccessPolicyCreateOrUpdateParameters {
  readonly properties: AccessPolicyResourceProperties;
}

/** Parameters supplied to update an access policy. */
export interface AccessPolicyUpdateParameters {
  readonly properties?: AccessPolicyMutableProperties;
}

/** Offset information for a non-embedded local timestamp format. */
export interface LocalTimestampTimeZoneOffset {
  readonly propertyName?: string;
}

/** Local timestamp property of an event source. */
export interface LocalTimestamp {
  readonly format?: LocalTimestampFormat;
  readonly timeZoneOffset?: LocalTimestampTimeZoneOffset;
}

/** Mutable event source properties. */
export interface EventSourceMutableProperties {
  readonly localTimestamp?: LocalTimestamp;
  readonly timestampPropertyName?: string;
}

/** Properties common to every event source. */
export interface EventSourceCommonProperties extends ResourceProperties {
  readonly timestampPropertyName?: string;
}

/** Properties of an event source reading from an Azure broker. */
export interface AzureEventSourceProperties extends EventSourceCommonProperties {
  readonly eventSourceResourceId: string;
}

/** Common EventHub event source properties. */
export interface EventHubEventSourceCommonProperties extends AzureEventSourceProperties {
  readonly serviceBusNamespace: string;
  readonly eventHubName: string;
  readonly consumerGroupName: string;
  readonly keyName: string;
}

/** Common IoTHub event source properties. */
export interface IoTHubEventSourceCommonProperties extends AzureEventSourceProperties {
  readonly iotHubName: string;
  readonly consumerGroupName: string;
  readonly keyName: string;
}

/** EventHub creation properties. */
export interface EventHubEventSourceCreationProperties extends EventHubEventSourceCommonProperties {
  readonly sharedAccessKey: string;
}

/** IoTHub creation properties. */
export interface IoTHubEventSourceCreationProperties extends IoTHubEventSourceCommonProperties {
  readonly sharedAccessKey: string;
}

/** EventHub resource properties. */
export type EventHubEventSourceResourceProperties = EventHubEventSourceCommonProperties;

/** IoTHub resource properties. */
export type IoTHubEventSourceResourceProperties = IoTHubEventSourceCommonProperties;

/** Mutable EventHub properties. */
export interface EventHubEventSourceMutableProperties extends EventSourceMutableProperties {
  readonly sharedAccessKey?: string;
}

/** Mutable IoTHub properties. */
export interface IoTHubEventSourceMutableProperties extends EventSourceMutableProperties {
  readonly sharedAccessKey?: string;
}

/** An event source resource. */
export interface EventSourceResource extends TrackedResource {
  readonly kind: EventSourceKind;
}

/** An event source fed by an Azure EventHub. */
export interface EventHubEventSourceResource extends EventSourceResource {
  readonly properties: EventHubEventSourceResourceProperties;
}

/** An event source fed by an Azure IoTHub. */
export interface IoTHubEventSourceResource extends EventSourceResource {
  readonly properties: IoTHubEventSourceResourceProperties;
}

/** Response of the List EventSources operation. */
export interface EventSourceListResponse {
  readonly value?: readonly EventSourceResource[];
}

/** Parameters supplied to create or update an event source. */
export interface EventSourceCreateOrUpdateParameters extends CreateOrUpdateTrackedResourceProperties {
  readonly kind: EventSourceKind;
}

/** Create or update payload of an EventHub event source. */
export interface EventHubEventSourceCreateOrUpdateParameters extends EventSourceCreateOrUpdateParameters {
  readonly properties: EventHubEventSourceCreationProperties;
}

/** Create or update payload of an IoTHub event source. */
export interface IoTHubEventSourceCreateOrUpdateParameters extends EventSourceCreateOrUpdateParameters {
  readonly properties: IoTHubEventSourceCreationProperties;
}

/** Parameters supplied to update an event source. */
export interface EventSourceUpdateParameters {
  readonly tags?: Record<string, string>;
}

/** Update payload of an EventHub event source. */
export interface EventHubEventSourceUpdateParameters extends EventSourceUpdateParameters {
  readonly properties?: EventHubEventSourceMutableProperties;
}

/** Update payload of an IoTHub event source. */
export interface IoTHubEventSourceUpdateParameters extends EventSourceUpdateParameters {
  readonly properties?: IoTHubEventSourceMutableProperties;
}

/** One key property of a reference data set. */
export interface ReferenceDataSetKeyProperty {
  readonly name?: string;
  readonly type?: ReferenceDataKeyPropertyType;
}

/** Properties used to create a reference data set. */
export interface ReferenceDataSetCreationProperties {
  readonly dataStringComparisonBehavior?: DataStringComparisonBehavior;
  readonly keyProperties: readonly ReferenceDataSetKeyProperty[];
}

/** Properties of a reference data set resource. */
export type ReferenceDataSetResourceProperties = ReferenceDataSetCreationProperties & ResourceProperties;

/** A reference data set providing metadata joined with events. */
export interface ReferenceDataSetResource extends TrackedResource {
  readonly properties?: ReferenceDataSetResourceProperties;
}

/** Response of the List Reference Data Sets operation. */
export interface ReferenceDataSetListResponse {
  readonly value?: readonly ReferenceDataSetResource[];
}

/** Parameters supplied to create or update a reference data set. */
export interface ReferenceDataSetCreateOrUpdateParameters extends CreateOrUpdateTrackedResourceProperties {
  readonly properties: ReferenceDataSetCreationProperties;
}

/** Parameters supplied to update a reference data set. */
export interface ReferenceDataSetUpdateParameters {
  readonly tags?: Record<string, string>;
}

/** Localized display information for an operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** A Time Series Insights REST API operation. */
export interface Operation {
  readonly name?: string;
  readonly display?: OperationDisplay;
}

/** Result of a request listing Time Series Insights operations. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** A particular API error with an error code and a message. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: readonly CloudErrorBody[];
}

/** Information about an API error. */
export interface CloudError {
  readonly error?: CloudErrorBody;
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

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default subscription id used when a call omits it. */
  subscriptionId?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token, or an async provider refreshed on demand. */
  accessToken?: string | (() => string | Promise<string>);
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 408/429/5xx and network failures (default 2). */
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
  readonly expand?: string;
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
const DEFAULT_API_VERSION = "2017-11-15";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([408, 429, 500, 502, 503, 504]);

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
      throw new ApiError("Malformed JSON response", status, redactSecrets(text.slice(0, 512)));
    }
    return redactSecrets(text.slice(0, 512));
  }
}

/**
 * Typed client for the Azure Time Series Insights resource manager API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken: token });
 * const environments = await client.environmentsListBySubscription();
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
  private readonly tokenCache: ReturnType<typeof createTokenCache> | null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const source = typeof options.accessToken === "function" ? options.accessToken : null;
    this.tokenCache = source === null ? null : createTokenCache(() => Promise.resolve(source()));
  }

  /**
   * Build a same-origin URL for a known endpoint path template.
   *
   * Path parameters are refused when they contain traversal, encoded slashes
   * or control characters, the origin of the result must match the configured
   * base URL, and query values are refused when they contain CR/LF.
   */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = assertSafeBaseUrl(this.baseUrl);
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
    if (url.origin !== base.origin || url.host !== base.host) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        sanitizeHeaderName(key);
        url.searchParams.set(key, sanitizeHeaderValue(String(value)));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.TimeSeriesInsights/operations` — list provider operations. */
  async operationsList(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", `${PROVIDER}/operations`, {}, undefined, options);
  }

  /** `GET .../subscriptions/{id}/providers/Microsoft.TimeSeriesInsights/environments`. */
  async environmentsListBySubscription(options: RequestOptions = {}): Promise<EnvironmentListResponse> {
    return this.request<EnvironmentListResponse>("GET", ENVIRONMENTS_BY_SUBSCRIPTION, {}, undefined, options);
  }

  /** `GET .../resourceGroups/{rg}/providers/Microsoft.TimeSeriesInsights/environments`. */
  async environmentsListByResourceGroup(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<EnvironmentListResponse> {
    return this.request<EnvironmentListResponse>(
      "GET",
      ENVIRONMENTS_BY_GROUP,
      { resourceGroupName },
      undefined,
      options
    );
  }

  /** `GET .../environments/{environmentName}` — read one environment. */
  async environmentsGet(params: EnvironmentParams, options: RequestOptions = {}): Promise<EnvironmentResource> {
    return this.request<EnvironmentResource>("GET", ENVIRONMENT, { ...params }, undefined, {
      ...options,
      expand: options.expand,
    });
  }

  /** `PUT .../environments/{environmentName}` — create or update an environment. */
  async environmentsCreateOrUpdate(
    params: EnvironmentParams,
    body: EnvironmentCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<EnvironmentResource> {
    return this.request<EnvironmentResource>("PUT", ENVIRONMENT, { ...params }, body, options);
  }

  /** `PATCH .../environments/{environmentName}` — update an environment. */
  async environmentsUpdate(
    params: EnvironmentParams,
    body: EnvironmentUpdateParameters,
    options: RequestOptions = {}
  ): Promise<EnvironmentResource> {
    return this.request<EnvironmentResource>("PATCH", ENVIRONMENT, { ...params }, body, options);
  }

  /** `DELETE .../environments/{environmentName}` — delete an environment. */
  async environmentsDelete(params: EnvironmentParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", ENVIRONMENT, { ...params }, undefined, options);
  }

  /** `GET .../environments/{environmentName}/accessPolicies`. */
  async accessPoliciesListByEnvironment(
    params: EnvironmentParams,
    options: RequestOptions = {}
  ): Promise<AccessPolicyListResponse> {
    return this.request<AccessPolicyListResponse>("GET", ACCESS_POLICIES, { ...params }, undefined, options);
  }

  /** `GET .../accessPolicies/{accessPolicyName}`. */
  async accessPoliciesGet(params: AccessPolicyParams, options: RequestOptions = {}): Promise<AccessPolicyResource> {
    return this.request<AccessPolicyResource>("GET", ACCESS_POLICY, { ...params }, undefined, options);
  }

  /** `PUT .../accessPolicies/{accessPolicyName}`. */
  async accessPoliciesCreateOrUpdate(
    params: AccessPolicyParams,
    body: AccessPolicyCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<AccessPolicyResource> {
    return this.request<AccessPolicyResource>("PUT", ACCESS_POLICY, { ...params }, body, options);
  }

  /** `PATCH .../accessPolicies/{accessPolicyName}`. */
  async accessPoliciesUpdate(
    params: AccessPolicyParams,
    body: AccessPolicyUpdateParameters,
    options: RequestOptions = {}
  ): Promise<AccessPolicyResource> {
    return this.request<AccessPolicyResource>("PATCH", ACCESS_POLICY, { ...params }, body, options);
  }

  /** `DELETE .../accessPolicies/{accessPolicyName}`. */
  async accessPoliciesDelete(params: AccessPolicyParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", ACCESS_POLICY, { ...params }, undefined, options);
  }

  /** `GET .../environments/{environmentName}/eventSources`. */
  async eventSourcesListByEnvironment(
    params: EnvironmentParams,
    options: RequestOptions = {}
  ): Promise<EventSourceListResponse> {
    return this.request<EventSourceListResponse>("GET", EVENT_SOURCES, { ...params }, undefined, options);
  }

  /** `GET .../eventSources/{eventSourceName}`. */
  async eventSourcesGet(params: EventSourceParams, options: RequestOptions = {}): Promise<EventSourceResource> {
    return this.request<EventSourceResource>("GET", EVENT_SOURCE, { ...params }, undefined, options);
  }

  /** `PUT .../eventSources/{eventSourceName}`. */
  async eventSourcesCreateOrUpdate(
    params: EventSourceParams,
    body: EventSourceCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<EventSourceResource> {
    return this.request<EventSourceResource>("PUT", EVENT_SOURCE, { ...params }, body, options);
  }

  /** `PATCH .../eventSources/{eventSourceName}`. */
  async eventSourcesUpdate(
    params: EventSourceParams,
    body: EventSourceUpdateParameters,
    options: RequestOptions = {}
  ): Promise<EventSourceResource> {
    return this.request<EventSourceResource>("PATCH", EVENT_SOURCE, { ...params }, body, options);
  }

  /** `DELETE .../eventSources/{eventSourceName}`. */
  async eventSourcesDelete(params: EventSourceParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", EVENT_SOURCE, { ...params }, undefined, options);
  }

  /** `GET .../environments/{environmentName}/referenceDataSets`. */
  async referenceDataSetsListByEnvironment(
    params: EnvironmentParams,
    options: RequestOptions = {}
  ): Promise<ReferenceDataSetListResponse> {
    return this.request<ReferenceDataSetListResponse>("GET", REFERENCE_DATA_SETS, { ...params }, undefined, options);
  }

  /** `GET .../referenceDataSets/{referenceDataSetName}`. */
  async referenceDataSetsGet(
    params: ReferenceDataSetParams,
    options: RequestOptions = {}
  ): Promise<ReferenceDataSetResource> {
    return this.request<ReferenceDataSetResource>("GET", REFERENCE_DATA_SET, { ...params }, undefined, options);
  }

  /** `PUT .../referenceDataSets/{referenceDataSetName}`. */
  async referenceDataSetsCreateOrUpdate(
    params: ReferenceDataSetParams,
    body: ReferenceDataSetCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<ReferenceDataSetResource> {
    return this.request<ReferenceDataSetResource>("PUT", REFERENCE_DATA_SET, { ...params }, body, options);
  }

  /** `PATCH .../referenceDataSets/{referenceDataSetName}`. */
  async referenceDataSetsUpdate(
    params: ReferenceDataSetParams,
    body: ReferenceDataSetUpdateParameters,
    options: RequestOptions = {}
  ): Promise<ReferenceDataSetResource> {
    return this.request<ReferenceDataSetResource>("PATCH", REFERENCE_DATA_SET, { ...params }, body, options);
  }

  /** `DELETE .../referenceDataSets/{referenceDataSetName}`. */
  async referenceDataSetsDelete(params: ReferenceDataSetParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", REFERENCE_DATA_SET, { ...params }, undefined, options);
  }

  /**
   * Resolve the bearer token, sharing one refresh between concurrent requests
   * so a rotated token can never leak into an error message.
   */
  private async resolveToken(): Promise<string | undefined> {
    if (this.tokenCache !== null) {
      return this.tokenCache.get();
    }
    return this.accessToken as string | undefined;
  }

  /** Drop the cached token so the next request performs a fresh refresh. */
  invalidateToken(): void {
    this.tokenCache?.invalidate();
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      "api-version": options.apiVersion ?? this.apiVersion,
      $expand: options.expand,
    });
    if (body !== undefined) {
      assertSafeKeys(body);
    }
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
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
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
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/** A token provider that refreshes at most once at a time and can be invalidated. */
export interface RefreshableTokenSource {
  (): Promise<string>;
  /** Drop the cached token; an in-flight refresh no longer caches its result. */
  invalidate(): void;
}

/**
 * Wrap an OAuth refresh function in a single-flight, generation-aware cache.
 *
 * Concurrent callers share one in-flight refresh, a failed refresh is never
 * cached, and a token that resolves after {@link RefreshableTokenSource.invalidate}
 * is handed to the callers that were already waiting but is not stored, so a
 * rotated or revoked token can never be reinstated.
 *
 * @example
 * const token = createRefreshableTokenSource(fetchAccessToken);
 * const client = new OrchidClient({ accessToken: token });
 * token.invalidate();
 */
export function createRefreshableTokenSource(refresh: () => Promise<string>): RefreshableTokenSource {
  const cache = createTokenCache(refresh);
  const source = (): Promise<string> => cache.get();
  source.invalidate = (): void => {
    cache.invalidate();
  };
  return source;
}
