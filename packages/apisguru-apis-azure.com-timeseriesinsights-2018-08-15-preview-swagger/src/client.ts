/**
 * Zero-dependency TypeScript SDK for the Azure Time Series Insights management
 * API. Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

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
  /** Upper bound for any single backoff delay in milliseconds (default 2000). */
  maxDelayMs?: number;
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

/** Default API root taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Default `api-version` query parameter value. */
export const DEFAULT_API_VERSION = "2018-08-15-preview";

const TS = "/providers/Microsoft.TimeSeriesInsights";
const SUB = "/subscriptions/{subscriptionId}";
const RG = "/resourceGroups/{resourceGroupName}";
const ENVS = `${SUB}${RG}${TS}/environments`;
const ENV = `${ENVS}/{environmentName}`;
const APS = `${ENV}/accessPolicies`;
const AP = `${APS}/{accessPolicyName}`;
const ESS = `${ENV}/eventSources`;
const ES = `${ESS}/{eventSourceName}`;
const RDSS = `${ENV}/referenceDataSets`;
const RDS = `${RDSS}/{referenceDataSetName}`;

/** Status codes that are retried with exponential backoff. */
const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${TS}/operations`, operationId: "Operations_List" },
  { method: "GET", path: `${SUB}${TS}/environments`, operationId: "Environments_ListBySubscription" },
  { method: "GET", path: ENVS, operationId: "Environments_ListByResourceGroup" },
  { method: "DELETE", path: ENV, operationId: "Environments_Delete" },
  { method: "GET", path: ENV, operationId: "Environments_Get" },
  { method: "PATCH", path: ENV, operationId: "Environments_Update" },
  { method: "PUT", path: ENV, operationId: "Environments_CreateOrUpdate" },
  { method: "GET", path: APS, operationId: "AccessPolicies_ListByEnvironment" },
  { method: "DELETE", path: AP, operationId: "AccessPolicies_Delete" },
  { method: "GET", path: AP, operationId: "AccessPolicies_Get" },
  { method: "PATCH", path: AP, operationId: "AccessPolicies_Update" },
  { method: "PUT", path: AP, operationId: "AccessPolicies_CreateOrUpdate" },
  { method: "GET", path: ESS, operationId: "EventSources_ListByEnvironment" },
  { method: "DELETE", path: ES, operationId: "EventSources_Delete" },
  { method: "GET", path: ES, operationId: "EventSources_Get" },
  { method: "PATCH", path: ES, operationId: "EventSources_Update" },
  { method: "PUT", path: ES, operationId: "EventSources_CreateOrUpdate" },
  { method: "GET", path: RDSS, operationId: "ReferenceDataSets_ListByEnvironment" },
  { method: "DELETE", path: RDS, operationId: "ReferenceDataSets_Delete" },
  { method: "GET", path: RDS, operationId: "ReferenceDataSets_Get" },
  { method: "PATCH", path: RDS, operationId: "ReferenceDataSets_Update" },
  { method: "PUT", path: RDS, operationId: "ReferenceDataSets_CreateOrUpdate" },
];

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = `${value}`;
  if (/\.\.|[/\\]/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new ApiError("Request aborted", 0, undefined));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    if (signal?.aborted) {
      onAbort();
      return;
    }
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Parse a `Retry-After` header expressed either as delta-seconds or as an HTTP
 * date into a bounded millisecond delay. Returns `undefined` when unusable.
 */
export function parseRetryAfter(header: string | null, maxDelayMs: number, now = Date.now()): number | undefined {
  const raw = header?.trim() ?? "";
  if (raw === "") {
    return undefined;
  }
  if (/^-?\d+(?:\.\d+)?$/.test(raw)) {
    const seconds = Number(raw);
    return seconds >= 0 ? Math.min(Math.round(seconds * 1000), maxDelayMs) : undefined;
  }
  const date = Date.parse(raw);
  if (Number.isNaN(date)) {
    return undefined;
  }
  return Math.min(Math.max(date - now, 0), maxDelayMs);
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

/** Error thrown for non-2xx responses, timeouts, aborts or malformed payloads. */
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
  private readonly maxDelayMs: number;
  private readonly fetchFn: FetchLike;
  private tokenFlight: Promise<string> | null = null;
  private tokenGeneration = 0;

  constructor(options: ClientOptions & { subscriptionId?: string } = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (!/^https?:$/.test(base.protocol)) {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const prefix = `${base.origin}${base.pathname.replace(/\/+$/, "")}`;
    const url = new URL(`${prefix}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, `${value}`);
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.TimeSeriesInsights/operations` — list provider operations. */
  listOperations(o: RequestOptions = {}): Promise<OperationListResult> {
    return this.request("GET", `${TS}/operations`, {}, undefined, o);
  }

  /** `GET .../subscriptions/{subscriptionId}/.../environments` — list environments in a subscription. */
  listEnvironmentsBySubscription(o: RequestOptions = {}): Promise<EnvironmentListResponse> {
    return this.request("GET", `${SUB}${TS}/environments`, {}, undefined, o);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../environments` — list environments in a resource group. */
  listEnvironmentsByResourceGroup(rg: string, o: RequestOptions = {}): Promise<EnvironmentListResponse> {
    return this.request("GET", ENVS, { resourceGroupName: rg }, undefined, o);
  }

  /** `GET .../environments/{environmentName}` — get one environment. */
  getEnvironment(p: EnvironmentParams, expand?: string, o: RequestOptions = {}): Promise<EnvironmentResource> {
    return this.request("GET", ENV, { ...p }, undefined, o, { $expand: expand });
  }

  /** `PUT .../environments/{environmentName}` — create or update an environment (long running). */
  createOrUpdateEnvironment(
    p: EnvironmentParams,
    body: StandardEnvironmentCreateOrUpdateParameters | LongTermEnvironmentCreateOrUpdateParameters,
    o: RequestOptions = {}
  ): Promise<EnvironmentResource> {
    return this.request("PUT", ENV, { ...p }, body, o);
  }

  /** `PATCH .../environments/{environmentName}` — update an environment (long running). */
  updateEnvironment(
    p: EnvironmentParams,
    body: StandardEnvironmentUpdateParameters | LongTermEnvironmentUpdateParameters,
    o: RequestOptions = {}
  ): Promise<EnvironmentResource> {
    return this.request("PATCH", ENV, { ...p }, body, o);
  }

  /** `DELETE .../environments/{environmentName}` — delete an environment. */
  async deleteEnvironment(p: EnvironmentParams, o: RequestOptions = {}): Promise<void> {
    await this.request("DELETE", ENV, { ...p }, undefined, o);
  }

  /** `GET .../environments/{environmentName}/accessPolicies` — list access policies. */
  listAccessPolicies(p: EnvironmentParams, o: RequestOptions = {}): Promise<AccessPolicyListResponse> {
    return this.request("GET", APS, { ...p }, undefined, o);
  }

  /** `GET .../accessPolicies/{accessPolicyName}` — get one access policy. */
  getAccessPolicy(p: AccessPolicyParams, o: RequestOptions = {}): Promise<AccessPolicyResource> {
    return this.request("GET", AP, { ...p }, undefined, o);
  }

  /** `PUT .../accessPolicies/{accessPolicyName}` — create or update an access policy. */
  createOrUpdateAccessPolicy(
    p: AccessPolicyParams,
    body: AccessPolicyCreateOrUpdateParameters,
    o: RequestOptions = {}
  ): Promise<AccessPolicyResource> {
    return this.request("PUT", AP, { ...p }, body, o);
  }

  /** `PATCH .../accessPolicies/{accessPolicyName}` — update an access policy. */
  updateAccessPolicy(
    p: AccessPolicyParams,
    body: AccessPolicyUpdateParameters,
    o: RequestOptions = {}
  ): Promise<AccessPolicyResource> {
    return this.request("PATCH", AP, { ...p }, body, o);
  }

  /** `DELETE .../accessPolicies/{accessPolicyName}` — delete an access policy. */
  async deleteAccessPolicy(p: AccessPolicyParams, o: RequestOptions = {}): Promise<void> {
    await this.request("DELETE", AP, { ...p }, undefined, o);
  }

  /** `GET .../environments/{environmentName}/eventSources` — list event sources. */
  listEventSources(p: EnvironmentParams, o: RequestOptions = {}): Promise<EventSourceListResponse> {
    return this.request("GET", ESS, { ...p }, undefined, o);
  }

  /** `GET .../eventSources/{eventSourceName}` — get one event source. */
  getEventSource(p: EventSourceParams, o: RequestOptions = {}): Promise<EventSourceResource> {
    return this.request("GET", ES, { ...p }, undefined, o);
  }

  /** `PUT .../eventSources/{eventSourceName}` — create or update an event source. */
  createOrUpdateEventSource(
    p: EventSourceParams,
    body: EventHubEventSourceCreateOrUpdateParameters | IoTHubEventSourceCreateOrUpdateParameters,
    o: RequestOptions = {}
  ): Promise<EventSourceResource> {
    return this.request("PUT", ES, { ...p }, body, o);
  }

  /** `PATCH .../eventSources/{eventSourceName}` — update an event source. */
  updateEventSource(
    p: EventSourceParams,
    body: EventHubEventSourceUpdateParameters | IoTHubEventSourceUpdateParameters,
    o: RequestOptions = {}
  ): Promise<EventSourceResource> {
    return this.request("PATCH", ES, { ...p }, body, o);
  }

  /** `DELETE .../eventSources/{eventSourceName}` — delete an event source. */
  async deleteEventSource(p: EventSourceParams, o: RequestOptions = {}): Promise<void> {
    await this.request("DELETE", ES, { ...p }, undefined, o);
  }

  /** `GET .../environments/{environmentName}/referenceDataSets` — list reference data sets. */
  listReferenceDataSets(p: EnvironmentParams, o: RequestOptions = {}): Promise<ReferenceDataSetListResponse> {
    return this.request("GET", RDSS, { ...p }, undefined, o);
  }

  /** `GET .../referenceDataSets/{referenceDataSetName}` — get one reference data set. */
  getReferenceDataSet(p: ReferenceDataSetParams, o: RequestOptions = {}): Promise<ReferenceDataSetResource> {
    return this.request("GET", RDS, { ...p }, undefined, o);
  }

  /** `PUT .../referenceDataSets/{referenceDataSetName}` — create or update a reference data set. */
  createOrUpdateReferenceDataSet(
    p: ReferenceDataSetParams,
    body: ReferenceDataSetCreateOrUpdateParameters,
    o: RequestOptions = {}
  ): Promise<ReferenceDataSetResource> {
    return this.request("PUT", RDS, { ...p }, body, o);
  }

  /** `PATCH .../referenceDataSets/{referenceDataSetName}` — update a reference data set. */
  updateReferenceDataSet(
    p: ReferenceDataSetParams,
    body: ReferenceDataSetUpdateParameters,
    o: RequestOptions = {}
  ): Promise<ReferenceDataSetResource> {
    return this.request("PATCH", RDS, { ...p }, body, o);
  }

  /** `DELETE .../referenceDataSets/{referenceDataSetName}` — delete a reference data set. */
  async deleteReferenceDataSet(p: ReferenceDataSetParams, o: RequestOptions = {}): Promise<void> {
    await this.request("DELETE", RDS, { ...p }, undefined, o);
  }

  /**
   * Resolve the bearer token, single-flighting concurrent OAuth refreshes so a
   * burst of parallel requests performs at most one refresh per generation.
   */
  private resolveToken(): Promise<string> | undefined {
    const source = this.accessToken;
    if (source === undefined) {
      return undefined;
    }
    if (typeof source === "string") {
      return Promise.resolve(source);
    }
    if (this.tokenFlight === null) {
      const flight: Promise<string> = Promise.resolve()
        .then(() => source())
        .then((token) => {
          return token;
        })
        .catch((error: unknown) => {
          if (this.tokenFlight === flight) {
            this.tokenFlight = null;
          }
          throw error;
        });
      this.tokenFlight = flight;
    }
    return this.tokenFlight;
  }

  /** Drop the cached token so the next request triggers a fresh OAuth refresh. */
  private invalidateToken(): void {
    this.tokenFlight = null;
    this.tokenGeneration += 1;
  }

  private retryDelay(retryAfter: string | null, attempt: number): number {
    const parsed = parseRetryAfter(retryAfter, this.maxDelayMs);
    if (parsed !== undefined) {
      return parsed;
    }
    return Math.min(this.baseDelayMs * attempt, this.maxDelayMs);
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    o: RequestOptions,
    query: Record<string, QueryValue> = {}
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, { ...query, "api-version": o.apiVersion ?? this.apiVersion });
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let attempt = 0;
    let refreshed = false;
    for (;;) {
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forward = (): void => controller.abort();
      o.signal?.addEventListener("abort", forward, { once: true });
      try {
        if (o.signal?.aborted) {
          throw new ApiError("Request aborted", 0, undefined);
        }
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const generation = this.tokenGeneration;
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok, response.status);
        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && !refreshed && typeof this.accessToken === "function") {
          refreshed = true;
          if (generation === this.tokenGeneration) {
            this.invalidateToken();
          }
          continue;
        }
        const retryable = RETRYABLE_STATUS.has(response.status) || response.status >= 500;
        if (!retryable || attempt >= this.maxRetries) {
          throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
        }
        attempt += 1;
        await sleep(this.retryDelay(response.headers.get("Retry-After"), attempt), o.signal);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (timedOut) {
          throw new ApiError(`Request timed out after ${this.timeoutMs}ms`, 408, undefined);
        }
        if (o.signal?.aborted) {
          throw new ApiError("Request aborted", 0, undefined);
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        attempt += 1;
        await sleep(Math.min(this.baseDelayMs * attempt, this.maxDelayMs), o.signal);
      } finally {
        clearTimeout(timer);
        o.signal?.removeEventListener("abort", forward);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}
