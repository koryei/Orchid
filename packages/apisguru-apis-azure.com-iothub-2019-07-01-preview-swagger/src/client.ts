/**
 * Zero-dependency TypeScript SDK for the Azure IoT Hub resource provider
 * (`Microsoft.Devices`, api-version 2019-07-01-preview).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

import {
  assertSafeHeaderName,
  assertSafePathTemplate,
  isUnsafeKey,
  redactSecrets,
  sanitizeHeaderValue,
  sanitizeJson,
  sanitizePathParam,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Subscription scoped base for the IotHubs collection. */
const SUB_HUBS = "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/IotHubs";
/** Resource group scoped base for the IotHubs collection. */
const RG_HUBS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs";
/** Single hub addressed by its `resourceName` path parameter. */
const HUB = `${RG_HUBS}/{resourceName}`;
/** Single hub addressed by its `iotHubName` path parameter. */
const NAMED_HUB = `${RG_HUBS}/{iotHubName}`;
/** Certificate collection of a hub. */
const CERTS = `${HUB}/certificates`;
/** Single certificate of a hub. */
const CERT = `${CERTS}/{certificateName}`;
/** Event Hub-compatible consumer group collection of a hub. */
const CONSUMER_GROUPS = `${HUB}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups`;
/** Single Event Hub-compatible consumer group. */
const CONSUMER_GROUP = `${CONSUMER_GROUPS}/{name}`;
/** Job collection of a hub. */
const JOBS = `${HUB}/jobs`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.Devices/operations", operationId: "Operations_List" },
  { method: "GET", path: SUB_HUBS, operationId: "IotHubResource_ListBySubscription" },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkNameAvailability",
    operationId: "IotHubResource_CheckNameAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/usages",
    operationId: "ResourceProviderCommon_GetSubscriptionQuota",
  },
  { method: "GET", path: RG_HUBS, operationId: "IotHubResource_ListByResourceGroup" },
  { method: "POST", path: `${NAMED_HUB}/failover`, operationId: "IotHub_ManualFailover" },
  { method: "POST", path: `${NAMED_HUB}/routing/routes/$testall`, operationId: "IotHubResource_TestAllRoutes" },
  { method: "POST", path: `${NAMED_HUB}/routing/routes/$testnew`, operationId: "IotHubResource_TestRoute" },
  { method: "GET", path: `${NAMED_HUB}/routingEndpointsHealth`, operationId: "IotHubResource_GetEndpointHealth" },
  { method: "DELETE", path: HUB, operationId: "IotHubResource_Delete" },
  { method: "GET", path: HUB, operationId: "IotHubResource_Get" },
  { method: "PATCH", path: HUB, operationId: "IotHubResource_Update" },
  { method: "PUT", path: HUB, operationId: "IotHubResource_CreateOrUpdate" },
  {
    method: "POST",
    path: `${HUB}/IotHubKeys/{keyName}/listkeys`,
    operationId: "IotHubResource_GetKeysForKeyName",
  },
  { method: "GET", path: `${HUB}/IotHubStats`, operationId: "IotHubResource_GetStats" },
  { method: "GET", path: CERTS, operationId: "Certificates_ListByIotHub" },
  { method: "DELETE", path: CERT, operationId: "Certificates_Delete" },
  { method: "GET", path: CERT, operationId: "Certificates_Get" },
  { method: "PUT", path: CERT, operationId: "Certificates_CreateOrUpdate" },
  { method: "POST", path: `${CERT}/generateVerificationCode`, operationId: "Certificates_GenerateVerificationCode" },
  { method: "POST", path: `${CERT}/verify`, operationId: "Certificates_Verify" },
  { method: "GET", path: CONSUMER_GROUPS, operationId: "IotHubResource_ListEventHubConsumerGroups" },
  { method: "DELETE", path: CONSUMER_GROUP, operationId: "IotHubResource_DeleteEventHubConsumerGroup" },
  { method: "GET", path: CONSUMER_GROUP, operationId: "IotHubResource_GetEventHubConsumerGroup" },
  { method: "PUT", path: CONSUMER_GROUP, operationId: "IotHubResource_CreateEventHubConsumerGroup" },
  { method: "POST", path: `${HUB}/exportDevices`, operationId: "IotHubResource_ExportDevices" },
  { method: "POST", path: `${HUB}/importDevices`, operationId: "IotHubResource_ImportDevices" },
  { method: "GET", path: JOBS, operationId: "IotHubResource_ListJobs" },
  { method: "GET", path: `${JOBS}/{jobId}`, operationId: "IotHubResource_GetJob" },
  { method: "POST", path: `${HUB}/listkeys`, operationId: "IotHubResource_ListKeys" },
  { method: "GET", path: `${HUB}/quotaMetrics`, operationId: "IotHubResource_GetQuotaMetrics" },
  { method: "GET", path: `${HUB}/skus`, operationId: "IotHubResource_GetValidSkus" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** Free-form JSON object used for loosely typed resource properties. */
export type JsonObject = Record<string, unknown>;

/** Display metadata of an IoT Hub REST API operation. */
export interface OperationDisplay {
  readonly provider?: string;
  readonly resource?: string;
  readonly operation?: string;
  readonly description?: string;
}

/** IoT Hub REST API operation. */
export interface Operation {
  readonly name?: string;
  readonly display?: OperationDisplay;
}

/** Result of the request to list IoT Hub operations. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** Error details returned by the resource provider. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
  readonly details?: string;
  readonly httpStatusCode?: string;
}

/** Information about the SKU of the IoT hub. */
export interface IotHubSkuInfo {
  readonly name: string;
  readonly tier?: string;
  readonly capacity?: number;
}

/** Properties of an IoT hub. */
export interface IotHubProperties {
  readonly hostName?: string;
  readonly provisioningState?: string;
  readonly state?: string;
  readonly eventHubEndpoints?: Record<string, JsonObject>;
  readonly routing?: JsonObject;
  readonly cloudToDevice?: JsonObject;
  readonly messagingEndpoints?: Record<string, JsonObject>;
  readonly storageEndpoints?: Record<string, JsonObject>;
  readonly enableFileUploadNotifications?: boolean;
  readonly comments?: string;
  readonly features?: string;
  readonly locations?: readonly { readonly location?: string; readonly role?: string }[];
  readonly ipFilterRules?: readonly JsonObject[];
  readonly authorizationPolicies?: readonly SharedAccessSignatureAuthorizationRule[];
}

/** The description of the IoT hub. */
export interface IotHubDescription {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly etag?: string;
  readonly sku?: IotHubSkuInfo;
  readonly properties?: IotHubProperties;
}

/** The JSON-serialized array of IotHubDescription objects with a next link. */
export interface IotHubDescriptionListResult {
  readonly value?: readonly IotHubDescription[];
  readonly nextLink?: string;
}

/** Input values for the name availability check. */
export interface OperationInputs {
  readonly name: string;
}

/** The properties indicating whether a given IoT hub name is available. */
export interface IotHubNameAvailabilityInfo {
  readonly nameAvailable?: boolean;
  readonly reason?: string;
  readonly message?: string;
}

/** User subscription quota response entry. */
export interface UserSubscriptionQuota {
  readonly id?: string;
  readonly type?: string;
  readonly unit?: string;
  readonly currentValue?: number;
  readonly limit?: number;
  readonly name?: { readonly value?: string; readonly localizedValue?: string };
}

/** JSON-serialized array of user subscription quota responses. */
export interface UserSubscriptionQuotaListResult {
  readonly value?: readonly UserSubscriptionQuota[];
  readonly nextLink?: string;
}

/** Use to provide failover region when requesting manual failover for a hub. */
export interface FailoverInput {
  readonly failoverRegion: string;
}

/** Routing message accepted by the route test operations. */
export interface RoutingMessage {
  readonly body?: string;
  readonly appProperties?: Record<string, string>;
  readonly systemProperties?: Record<string, string>;
}

/** Twin reference input parameter. */
export interface RoutingTwin {
  readonly tags?: JsonObject;
  readonly properties?: JsonObject;
}

/** Input for testing all routes. */
export interface TestAllRoutesInput {
  readonly routingSource?: string;
  readonly message?: RoutingMessage;
  readonly twin?: RoutingTwin;
}

/** Result of testing all routes. */
export interface TestAllRoutesResult {
  readonly routes?: readonly JsonObject[];
}

/** The properties of a routing rule. */
export interface RouteProperties {
  readonly name: string;
  readonly source: string;
  readonly endpointNames: readonly string[];
  readonly isEnabled: boolean;
  readonly condition?: string;
}

/** Input for testing a single route. */
export interface TestRouteInput {
  readonly route: RouteProperties;
  readonly message?: RoutingMessage;
  readonly twin?: RoutingTwin;
}

/** Result of testing one route. */
export interface TestRouteResult {
  readonly result?: string;
  readonly details?: JsonObject;
}

/** The health data for an endpoint. */
export interface EndpointHealthData {
  readonly endpointId?: string;
  readonly healthStatus?: string;
}

/** JSON-serialized array of endpoint health data objects with a next link. */
export interface EndpointHealthDataListResult {
  readonly value?: readonly EndpointHealthData[];
  readonly nextLink?: string;
}

/** The properties of an IoT hub shared access policy. */
export interface SharedAccessSignatureAuthorizationRule {
  readonly keyName: string;
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
  readonly rights: string;
}

/** The list of shared access policies with a next link. */
export interface SharedAccessSignatureAuthorizationRuleListResult {
  readonly value?: readonly SharedAccessSignatureAuthorizationRule[];
  readonly nextLink?: string;
}

/** Identity registry statistics. */
export interface RegistryStatistics {
  readonly totalDeviceCount?: number;
  readonly enabledDeviceCount?: number;
  readonly disabledDeviceCount?: number;
}

/** The X509 Certificate. */
export interface CertificateDescription {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly etag?: string;
  readonly properties?: JsonObject;
}

/** The JSON-serialized array of Certificate objects. */
export interface CertificateListDescription {
  readonly value?: readonly CertificateDescription[];
}

/** The X509 Certificate including the challenge nonce. */
export interface CertificateWithNonceDescription {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly etag?: string;
  readonly properties?: JsonObject;
}

/** The JSON-serialized X509 Certificate body. */
export interface CertificateBodyDescription {
  readonly certificate?: string;
}

/** The JSON-serialized leaf certificate. */
export interface CertificateVerificationDescription {
  readonly certificate?: string;
}

/** The properties of the EventHubConsumerGroupInfo object. */
export interface EventHubConsumerGroupInfo {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: Record<string, string>;
}

/** JSON-serialized array of Event Hub-compatible consumer group names with a next link. */
export interface EventHubConsumerGroupsListResult {
  readonly value?: readonly EventHubConsumerGroupInfo[];
  readonly nextLink?: string;
}

/** Use to provide parameters when requesting an export of all devices in the hub. */
export interface ExportDevicesRequest {
  readonly exportBlobContainerUri: string;
  readonly excludeKeys: boolean;
}

/** Use to provide parameters when requesting an import of all devices in the hub. */
export interface ImportDevicesRequest {
  readonly inputBlobContainerUri: string;
  readonly outputBlobContainerUri: string;
}

/** The properties of the Job Response object. */
export interface JobResponse {
  readonly jobId?: string;
  readonly startTimeUtc?: string;
  readonly endTimeUtc?: string;
  readonly type?: string;
  readonly status?: string;
  readonly failureReason?: string;
  readonly statusMessage?: string;
  readonly parentJobId?: string;
}

/** JSON-serialized array of JobResponse objects with a next link. */
export interface JobResponseListResult {
  readonly value?: readonly JobResponse[];
  readonly nextLink?: string;
}

/** Quota metrics properties. */
export interface IotHubQuotaMetricInfo {
  readonly name?: string;
  readonly currentValue?: number;
  readonly maxValue?: number;
}

/** JSON-serialized array of IotHubQuotaMetricInfo objects with a next link. */
export interface IotHubQuotaMetricInfoListResult {
  readonly value?: readonly IotHubQuotaMetricInfo[];
  readonly nextLink?: string;
}

/** SKU properties for an existing IoT hub. */
export interface IotHubSkuDescription {
  readonly resourceType?: string;
  readonly sku?: IotHubSkuInfo;
  readonly capacity?: JsonObject;
}

/** JSON-serialized array of IotHubSkuDescription objects with a next link. */
export interface IotHubSkuDescriptionListResult {
  readonly value?: readonly IotHubSkuDescription[];
  readonly nextLink?: string;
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

/** Subscription scoped parameters. */
export interface SubscriptionParams {
  readonly subscriptionId: string;
}

/** Subscription + resource group scoped parameters. */
export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

/** Hub parameters addressed through `{resourceName}`. */
export interface HubParams extends ResourceGroupParams {
  readonly resourceName: string;
}

/** Hub parameters addressed through `{iotHubName}`. */
export interface NamedHubParams extends ResourceGroupParams {
  readonly iotHubName: string;
}

/** Certificate scoped parameters. */
export interface CertificateParams extends HubParams {
  readonly certificateName: string;
}

/** Shared access policy key scoped parameters. */
export interface KeyParams extends HubParams {
  readonly keyName: string;
}

/** Job scoped parameters. */
export interface JobParams extends HubParams {
  readonly jobId: string;
}

/** Event Hub-compatible endpoint scoped parameters. */
export interface EventHubEndpointParams extends HubParams {
  readonly eventHubEndpointName: string;
}

/** Consumer group scoped parameters. */
export interface ConsumerGroupParams extends EventHubEndpointParams {
  readonly consumerGroupName: string;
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
const DEFAULT_API_VERSION = "2019-07-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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
 * Typed client for the Azure IoT Hub resource provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const hubs = await client.iotHubResourceListBySubscription({ subscriptionId });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private pendingToken: Promise<string | undefined> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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
    if (base.username !== "" || base.password !== "") {
      throw new Error("Credentials in base URL are not allowed");
    }
    assertSafePathTemplate(pathTemplate);
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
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
      if (isUnsafeKey(key)) {
        throw new Error(`Unsafe query parameter name: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.Devices/operations` — list the available IoT Hub REST API operations. */
  async operationsList(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", "/providers/Microsoft.Devices/operations", {}, options);
  }

  /** `GET .../providers/Microsoft.Devices/IotHubs` — list all IoT hubs in a subscription. */
  async iotHubResourceListBySubscription(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<IotHubDescriptionListResult> {
    return this.request<IotHubDescriptionListResult>("GET", SUB_HUBS, { subscriptionId: params.subscriptionId }, options);
  }

  /** `POST .../providers/Microsoft.Devices/checkNameAvailability` — check if an IoT hub name is available. */
  async iotHubResourceCheckNameAvailability(
    params: SubscriptionParams,
    body: OperationInputs,
    options: RequestOptions = {}
  ): Promise<IotHubNameAvailabilityInfo> {
    return this.request<IotHubNameAvailabilityInfo>(
      "POST",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkNameAvailability",
      { subscriptionId: params.subscriptionId },
      options,
      body
    );
  }

  /** `GET .../providers/Microsoft.Devices/usages` — count of free and paid hubs in the subscription. */
  async resourceProviderCommonGetSubscriptionQuota(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<UserSubscriptionQuotaListResult> {
    return this.request<UserSubscriptionQuotaListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/usages",
      { subscriptionId: params.subscriptionId },
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs` — list hubs in a group. */
  async iotHubResourceListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<IotHubDescriptionListResult> {
    return this.request<IotHubDescriptionListResult>("GET", RG_HUBS, groupParams(params), options);
  }

  /** `POST .../IotHubs/{iotHubName}/failover` — perform a manual fail over of the given hub. */
  async iotHubManualFailover(
    params: NamedHubParams,
    body: FailoverInput,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("POST", `${NAMED_HUB}/failover`, namedHubParams(params), options, body);
  }

  /** `POST .../IotHubs/{iotHubName}/routing/routes/$testall` — test all routes configured in the hub. */
  async iotHubResourceTestAllRoutes(
    params: NamedHubParams,
    body: TestAllRoutesInput,
    options: RequestOptions = {}
  ): Promise<TestAllRoutesResult> {
    return this.request<TestAllRoutesResult>(
      "POST",
      `${NAMED_HUB}/routing/routes/$testall`,
      namedHubParams(params),
      options,
      body
    );
  }

  /** `POST .../IotHubs/{iotHubName}/routing/routes/$testnew` — test a new route for the hub. */
  async iotHubResourceTestRoute(
    params: NamedHubParams,
    body: TestRouteInput,
    options: RequestOptions = {}
  ): Promise<TestRouteResult> {
    return this.request<TestRouteResult>(
      "POST",
      `${NAMED_HUB}/routing/routes/$testnew`,
      namedHubParams(params),
      options,
      body
    );
  }

  /** `GET .../IotHubs/{iotHubName}/routingEndpointsHealth` — health of the routing endpoints. */
  async iotHubResourceGetEndpointHealth(
    params: NamedHubParams,
    options: RequestOptions = {}
  ): Promise<EndpointHealthDataListResult> {
    return this.request<EndpointHealthDataListResult>(
      "GET",
      `${NAMED_HUB}/routingEndpointsHealth`,
      namedHubParams(params),
      options
    );
  }

  /** `DELETE .../IotHubs/{resourceName}` — delete an IoT hub. */
  async iotHubResourceDelete(params: HubParams, options: RequestOptions = {}): Promise<IotHubDescription | undefined> {
    return this.request<IotHubDescription | undefined>("DELETE", HUB, hubParams(params), options);
  }

  /** `GET .../IotHubs/{resourceName}` — non-security metadata of a hub. */
  async iotHubResourceGet(params: HubParams, options: RequestOptions = {}): Promise<IotHubDescription> {
    return this.request<IotHubDescription>("GET", HUB, hubParams(params), options);
  }

  /** `PATCH .../IotHubs/{resourceName}` — update the tags of an existing hub. */
  async iotHubResourceUpdate(
    params: HubParams,
    body: { readonly tags?: Record<string, string> },
    options: RequestOptions = {}
  ): Promise<IotHubDescription> {
    return this.request<IotHubDescription>("PATCH", HUB, hubParams(params), options, body);
  }

  /** `PUT .../IotHubs/{resourceName}` — create or update the metadata of a hub. */
  async iotHubResourceCreateOrUpdate(
    params: HubParams,
    body: IotHubDescription,
    options: RequestOptions = {},
    ifMatch?: string
  ): Promise<IotHubDescription> {
    return this.request<IotHubDescription>(
      "PUT",
      HUB,
      hubParams(params),
      options,
      body,
      ifMatch ? { "If-Match": ifMatch } : {}
    );
  }

  /** `POST .../IotHubs/{resourceName}/IotHubKeys/{keyName}/listkeys` — get a shared access policy by name. */
  async iotHubResourceGetKeysForKeyName(
    params: KeyParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessSignatureAuthorizationRule> {
    return this.request<SharedAccessSignatureAuthorizationRule>(
      "POST",
      `${HUB}/IotHubKeys/{keyName}/listkeys`,
      { ...hubParams(params), keyName: params.keyName },
      options
    );
  }

  /** `GET .../IotHubs/{resourceName}/IotHubStats` — statistics from a hub. */
  async iotHubResourceGetStats(params: HubParams, options: RequestOptions = {}): Promise<RegistryStatistics> {
    return this.request<RegistryStatistics>("GET", `${HUB}/IotHubStats`, hubParams(params), options);
  }

  /** `GET .../IotHubs/{resourceName}/certificates` — list the certificates. */
  async certificatesListByIotHub(
    params: HubParams,
    options: RequestOptions = {}
  ): Promise<CertificateListDescription> {
    return this.request<CertificateListDescription>("GET", CERTS, hubParams(params), options);
  }

  /** `DELETE .../certificates/{certificateName}` — delete an X509 certificate. */
  async certificatesDelete(
    params: CertificateParams,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      CERT,
      certificateParams(params),
      options,
      undefined,
      { "If-Match": ifMatch }
    );
  }

  /** `GET .../certificates/{certificateName}` — returns the certificate. */
  async certificatesGet(
    params: CertificateParams,
    options: RequestOptions = {}
  ): Promise<CertificateDescription> {
    return this.request<CertificateDescription>("GET", CERT, certificateParams(params), options);
  }

  /** `PUT .../certificates/{certificateName}` — add new or replace existing certificate. */
  async certificatesCreateOrUpdate(
    params: CertificateParams,
    body: CertificateBodyDescription,
    options: RequestOptions = {},
    ifMatch?: string
  ): Promise<CertificateDescription> {
    return this.request<CertificateDescription>(
      "PUT",
      CERT,
      certificateParams(params),
      options,
      body,
      ifMatch ? { "If-Match": ifMatch } : {}
    );
  }

  /** `POST .../certificates/{certificateName}/generateVerificationCode` — proof of possession code. */
  async certificatesGenerateVerificationCode(
    params: CertificateParams,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<CertificateWithNonceDescription> {
    return this.request<CertificateWithNonceDescription>(
      "POST",
      `${CERT}/generateVerificationCode`,
      certificateParams(params),
      options,
      undefined,
      { "If-Match": ifMatch }
    );
  }

  /** `POST .../certificates/{certificateName}/verify` — verify certificate private key possession. */
  async certificatesVerify(
    params: CertificateParams,
    body: CertificateVerificationDescription,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<CertificateDescription> {
    return this.request<CertificateDescription>(
      "POST",
      `${CERT}/verify`,
      certificateParams(params),
      options,
      body,
      { "If-Match": ifMatch }
    );
  }

  /** `GET .../eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups` — list consumer groups. */
  async iotHubResourceListEventHubConsumerGroups(
    params: EventHubEndpointParams,
    options: RequestOptions = {}
  ): Promise<EventHubConsumerGroupsListResult> {
    return this.request<EventHubConsumerGroupsListResult>(
      "GET",
      CONSUMER_GROUPS,
      eventHubParams(params),
      options
    );
  }

  /** `DELETE .../ConsumerGroups/{name}` — delete a consumer group. */
  async iotHubResourceDeleteEventHubConsumerGroup(
    params: ConsumerGroupParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", CONSUMER_GROUP, consumerGroupParams(params), options);
  }

  /** `GET .../ConsumerGroups/{name}` — get a consumer group. */
  async iotHubResourceGetEventHubConsumerGroup(
    params: ConsumerGroupParams,
    options: RequestOptions = {}
  ): Promise<EventHubConsumerGroupInfo> {
    return this.request<EventHubConsumerGroupInfo>("GET", CONSUMER_GROUP, consumerGroupParams(params), options);
  }

  /** `PUT .../ConsumerGroups/{name}` — add a consumer group. */
  async iotHubResourceCreateEventHubConsumerGroup(
    params: ConsumerGroupParams,
    options: RequestOptions = {}
  ): Promise<EventHubConsumerGroupInfo> {
    return this.request<EventHubConsumerGroupInfo>("PUT", CONSUMER_GROUP, consumerGroupParams(params), options);
  }

  /** `POST .../IotHubs/{resourceName}/exportDevices` — export device identities to a blob container. */
  async iotHubResourceExportDevices(
    params: HubParams,
    body: ExportDevicesRequest,
    options: RequestOptions = {}
  ): Promise<JobResponse> {
    return this.request<JobResponse>("POST", `${HUB}/exportDevices`, hubParams(params), options, body);
  }

  /** `POST .../IotHubs/{resourceName}/importDevices` — import, update or delete device identities. */
  async iotHubResourceImportDevices(
    params: HubParams,
    body: ImportDevicesRequest,
    options: RequestOptions = {}
  ): Promise<JobResponse> {
    return this.request<JobResponse>("POST", `${HUB}/importDevices`, hubParams(params), options, body);
  }

  /** `GET .../IotHubs/{resourceName}/jobs` — list all jobs in a hub. */
  async iotHubResourceListJobs(
    params: HubParams,
    options: RequestOptions = {}
  ): Promise<JobResponseListResult> {
    return this.request<JobResponseListResult>("GET", JOBS, hubParams(params), options);
  }

  /** `GET .../IotHubs/{resourceName}/jobs/{jobId}` — details of a job. */
  async iotHubResourceGetJob(params: JobParams, options: RequestOptions = {}): Promise<JobResponse> {
    return this.request<JobResponse>(
      "GET",
      `${JOBS}/{jobId}`,
      { ...hubParams(params), jobId: params.jobId },
      options
    );
  }

  /** `POST .../IotHubs/{resourceName}/listkeys` — security metadata of a hub. */
  async iotHubResourceListKeys(
    params: HubParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessSignatureAuthorizationRuleListResult> {
    return this.request<SharedAccessSignatureAuthorizationRuleListResult>(
      "POST",
      `${HUB}/listkeys`,
      hubParams(params),
      options
    );
  }

  /** `GET .../IotHubs/{resourceName}/quotaMetrics` — quota metrics for a hub. */
  async iotHubResourceGetQuotaMetrics(
    params: HubParams,
    options: RequestOptions = {}
  ): Promise<IotHubQuotaMetricInfoListResult> {
    return this.request<IotHubQuotaMetricInfoListResult>("GET", `${HUB}/quotaMetrics`, hubParams(params), options);
  }

  /** `GET .../IotHubs/{resourceName}/skus` — valid SKUs for a hub. */
  async iotHubResourceGetValidSkus(
    params: HubParams,
    options: RequestOptions = {}
  ): Promise<IotHubSkuDescriptionListResult> {
    return this.request<IotHubSkuDescriptionListResult>("GET", `${HUB}/skus`, hubParams(params), options);
  }

  /**
   * Resolve the bearer token with a single-flight guard so that concurrent
   * requests never trigger overlapping refresh calls (OAuth refresh mutex).
   */
  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken !== "function") {
      return this.accessToken;
    }
    if (this.pendingToken === null) {
      this.pendingToken = Promise.resolve()
        .then(() => (this.accessToken as () => string | Promise<string>)())
        .finally(() => {
          this.pendingToken = null;
        });
    }
    return this.pendingToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    options: RequestOptions,
    body?: unknown,
    extraHeaders: Record<string, string> = {}
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      let token: string | undefined;
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(assertSafeHeaderName(key), sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(assertSafeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(sanitizeJson(body));
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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
        const message = error instanceof Error ? error.message : "Request failed";
        throw new Error(redactSecrets(message, token));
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

function groupParams(params: ResourceGroupParams): Record<string, PathValue> {
  return { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName };
}

function hubParams(params: HubParams): Record<string, PathValue> {
  return { ...groupParams(params), resourceName: params.resourceName };
}

function namedHubParams(params: NamedHubParams): Record<string, PathValue> {
  return { ...groupParams(params), iotHubName: params.iotHubName };
}

function certificateParams(params: CertificateParams): Record<string, PathValue> {
  return { ...hubParams(params), certificateName: params.certificateName };
}

function eventHubParams(params: EventHubEndpointParams): Record<string, PathValue> {
  return { ...hubParams(params), eventHubEndpointName: params.eventHubEndpointName };
}

function consumerGroupParams(params: ConsumerGroupParams): Record<string, PathValue> {
  return { ...eventHubParams(params), name: params.consumerGroupName };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
