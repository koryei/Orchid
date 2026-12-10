/**
 * Zero-dependency TypeScript SDK for the Azure IoT Hub REST API (2018-01-22).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Resource {
  id?: string;
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
}

export interface OperationDisplay {
  operation?: string;
  provider?: string;
  resource?: string;
}

export interface Operation {
  display?: OperationDisplay;
  name?: string;
}

export interface OperationListResult {
  nextLink?: string;
  value?: Operation[];
}

export interface IotHubSkuInfo {
  capacity?: number;
  name?: "F1" | "S1" | "S2" | "S3";
  tier?: "Free" | "Standard";
}

export interface IotHubDescription extends Resource {
  etag?: string;
  properties?: IotHubProperties;
  sku?: IotHubSkuInfo;
}

export interface IotHubProperties {
  authorizationPolicies?: SharedAccessSignatureAuthorizationRule[];
  comments?: string;
  enableFileUploadNotifications?: boolean;
  features?: "None" | "DeviceManagement";
  hostName?: string;
  provisioningState?: string;
  state?: string;
  [key: string]: unknown;
}

export interface IotHubDescriptionListResult {
  nextLink?: string;
  value?: IotHubDescription[];
}

export interface IotHubNameAvailabilityInfo {
  message?: string;
  nameAvailable?: boolean;
  reason?: "Invalid" | "AlreadyExists";
}

export interface OperationInputs {
  name: string;
}

export interface TagsResource {
  tags?: Record<string, string>;
}

export interface SharedAccessSignatureAuthorizationRule {
  keyName?: string;
  primaryKey?: string;
  rights?: string;
  secondaryKey?: string;
}

export interface SharedAccessSignatureAuthorizationRuleListResult {
  nextLink?: string;
  value?: SharedAccessSignatureAuthorizationRule[];
}

export interface RegistryStatistics {
  disabledDeviceCount?: number;
  enabledDeviceCount?: number;
  totalDeviceCount?: number;
}

export interface CertificateProperties {
  created?: string;
  expiry?: string;
  isVerified?: boolean;
  subject?: string;
  thumbprint?: string;
  updated?: string;
  verificationCode?: string;
}

export interface CertificateDescription extends Resource {
  etag?: string;
  properties?: CertificateProperties;
}

export interface CertificateListDescription {
  value?: CertificateDescription[];
}

export interface CertificateWithNonceDescription extends Resource {
  etag?: string;
  properties?: CertificateProperties;
}

export interface CertificateBodyDescription {
  certificate?: string;
}

export interface CertificateVerificationDescription {
  certificate?: string;
}

export interface EventHubConsumerGroupInfo extends Resource {
  etag?: string;
  properties?: Record<string, string>;
}

export interface EventHubConsumerGroupsListResult {
  nextLink?: string;
  value?: EventHubConsumerGroupInfo[];
}

export interface ExportDevicesRequest {
  excludeKeys: boolean;
  exportBlobContainerUri: string;
}

export interface ImportDevicesRequest {
  inputBlobContainerUri: string;
  outputBlobContainerUri: string;
}

export interface JobResponse {
  endTimeUtc?: string;
  failureReason?: string;
  jobId?: string;
  parentJobId?: string;
  startTimeUtc?: string;
  status?: "unknown" | "enqueued" | "running" | "completed" | "failed" | "cancelled";
  statusMessage?: string;
  type?: string;
}

export interface JobResponseListResult {
  nextLink?: string;
  value?: JobResponse[];
}

export interface IotHubQuotaMetricInfo {
  currentValue?: number;
  maxValue?: number;
  name?: string;
}

export interface IotHubQuotaMetricInfoListResult {
  nextLink?: string;
  value?: IotHubQuotaMetricInfo[];
}

export interface IotHubCapacity {
  default?: number;
  maximum?: number;
  minimum?: number;
  scaleType?: "Automatic" | "Manual" | "None";
}

export interface IotHubSkuDescription {
  capacity?: IotHubCapacity;
  resourceType?: string;
  sku?: IotHubSkuInfo;
}

export interface IotHubSkuDescriptionListResult {
  nextLink?: string;
  value?: IotHubSkuDescription[];
}

export interface ErrorDetails {
  code?: string;
  details?: string;
  httpStatusCode?: string;
  message?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiVersion?: string;
}

export interface SubscriptionScope {
  subscriptionId: string;
}

export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

export interface HubScope extends ResourceGroupScope {
  resourceName: string;
}

export interface CertificateScope extends HubScope {
  certificateName: string;
}

export interface ConsumerGroupScope extends HubScope {
  eventHubEndpointName: string;
  name: string;
}

export interface ListByResourceGroupParams extends ResourceGroupScope {
  top?: number;
}

export interface CreateOrUpdateHubParams extends HubScope {
  body: IotHubDescription;
  ifMatch?: string;
}

export interface UpdateHubParams extends HubScope {
  body: TagsResource;
}

export interface CheckNameAvailabilityParams extends SubscriptionScope {
  body: OperationInputs;
}

export interface GetKeysForKeyNameParams extends HubScope {
  keyName: string;
}

export interface CreateCertificateParams extends CertificateScope {
  body: CertificateBodyDescription;
  ifMatch?: string;
}

export interface DeleteCertificateParams extends CertificateScope {
  ifMatch: string;
}

export interface GenerateVerificationCodeParams extends CertificateScope {
  ifMatch: string;
}

export interface VerifyCertificateParams extends CertificateScope {
  body: CertificateVerificationDescription;
  ifMatch: string;
}

export interface ExportDevicesParams extends HubScope {
  body: ExportDevicesRequest;
}

export interface ImportDevicesParams extends HubScope {
  body: ImportDevicesRequest;
}

export interface GetJobParams extends HubScope {
  jobId: string;
}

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

const OPS = "/providers/Microsoft.Devices/operations";
const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const GROUP = `${RG}/providers/Microsoft.Devices/IotHubs`;
const HUB = `${GROUP}/{resourceName}`;
const CERT = `${HUB}/certificates/{certificateName}`;
const CONSUMERS = `${HUB}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups`;
const SUB_HUBS = `${SUB}/providers/Microsoft.Devices/IotHubs`;
const AVAILABILITY = `${SUB}/providers/Microsoft.Devices/checkNameAvailability`;
const HUB_SCOPE = ["subscriptionId", "resourceGroupName", "resourceName"] as const;
const CERT_SCOPE = [...HUB_SCOPE, "certificateName"] as const;
const CONSUMER_SCOPE = [...HUB_SCOPE, "eventHubEndpointName", "name"] as const;

const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", OPS, "Operations_List"],
  ["GET", SUB_HUBS, "IotHubResource_ListBySubscription"],
  ["POST", AVAILABILITY, "IotHubResource_CheckNameAvailability"],
  ["GET", GROUP, "IotHubResource_ListByResourceGroup"],
  ["DELETE", HUB, "IotHubResource_Delete"],
  ["GET", HUB, "IotHubResource_Get"],
  ["PATCH", HUB, "IotHubResource_Update"],
  ["PUT", HUB, "IotHubResource_CreateOrUpdate"],
  ["POST", `${HUB}/IotHubKeys/{keyName}/listkeys`, "IotHubResource_GetKeysForKeyName"],
  ["GET", `${HUB}/IotHubStats`, "IotHubResource_GetStats"],
  ["GET", `${HUB}/certificates`, "Certificates_ListByIotHub"],
  ["DELETE", CERT, "Certificates_Delete"],
  ["GET", CERT, "Certificates_Get"],
  ["PUT", CERT, "Certificates_CreateOrUpdate"],
  ["POST", `${CERT}/generateVerificationCode`, "Certificates_GenerateVerificationCode"],
  ["POST", `${CERT}/verify`, "Certificates_Verify"],
  ["GET", CONSUMERS, "IotHubResource_ListEventHubConsumerGroups"],
  ["DELETE", `${CONSUMERS}/{name}`, "IotHubResource_DeleteEventHubConsumerGroup"],
  ["GET", `${CONSUMERS}/{name}`, "IotHubResource_GetEventHubConsumerGroup"],
  ["PUT", `${CONSUMERS}/{name}`, "IotHubResource_CreateEventHubConsumerGroup"],
  ["POST", `${HUB}/exportDevices`, "IotHubResource_ExportDevices"],
  ["POST", `${HUB}/importDevices`, "IotHubResource_ImportDevices"],
  ["GET", `${HUB}/jobs`, "IotHubResource_ListJobs"],
  ["GET", `${HUB}/jobs/{jobId}`, "IotHubResource_GetJob"],
  ["POST", `${HUB}/listkeys`, "IotHubResource_ListKeys"],
  ["GET", `${HUB}/quotaMetrics`, "IotHubResource_GetQuotaMetrics"],
  ["GET", `${HUB}/skus`, "IotHubResource_GetValidSkus"],
];

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-01-22";

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (!raw || /\.\.|\\|[\r\n\u0000]|%2e/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template
    .replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    })
    .replace(/\/{2,}/g, "/");
  return resolved.startsWith("/") ? resolved : `/${resolved}`;
}

function requireValue(name: string, value: unknown): string {
  if (typeof value !== "string" || !value) {
    throw new Error(`${name} is required`);
  }
  return value;
}

const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

type Query = Record<string, string | number | undefined>;

interface SendOptions {
  query?: Query;
  body?: boolean;
  ifMatch?: "required" | "optional";
}

export class IotHubClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
  }

  private buildUrl(path: string, query: Query): string {
    const base = new URL(this.baseUrl);
    if (!/^https?:$/.test(base.protocol)) {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value != null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private async request<T>(
    method: string,
    path: string,
    query: Query,
    body?: unknown,
    extraHeaders?: Record<string, string>
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const headers = new Headers();
    for (const [key, value] of Object.entries({ ...this.headers, ...extraHeaders })) {
      if (/[\r\n]/.test(value)) {
        throw new Error("Invalid CRLF sequence in header value");
      }
      headers.set(key, value);
    }
    if (payload !== undefined) {
      headers.set("Content-Type", "application/json");
    }

    for (let attempt = 0; ; attempt++) {
      const backoff = this.baseDelayMs * (attempt + 1);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: payload,
        });
        const text = await response.text();
        let parsed: unknown;
        if (text) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const status = response.status;
        if (attempt < this.maxRetries && (status === 429 || status === 502 || status === 503 || status === 504)) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await delay(retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : backoff);
          continue;
        }
        throw new ApiError(`HTTP ${status}`, status, parsed);
      } catch (error) {
        if (attempt < this.maxRetries && !(error instanceof ApiError && error.status < 500 && error.status !== 429)) {
          await delay(backoff);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
  }

  private async send<T>(
    method: string,
    template: string,
    keys: readonly string[],
    source: object,
    options: SendOptions = {}
  ): Promise<T> {
    const values = source as Record<string, unknown>;
    const params: Record<string, string> = {};
    for (const key of keys) {
      params[key] = requireValue(key, values[key]);
    }
    const body = values.body;
    if (options.body && body == null) {
      throw new Error("body is required");
    }
    const extra: Record<string, string> = {};
    if (options.ifMatch) {
      const etag = options.ifMatch === "required" ? requireValue("ifMatch", values.ifMatch) : values.ifMatch;
      if (typeof etag === "string" && etag) {
        extra["If-Match"] = etag;
      }
    }
    return this.request<T>(method, buildPath(template, params), options.query ?? {}, body, extra);
  }

  /** Lists all of the available IoT Hub REST API operations. */
  listOperations(): Promise<OperationListResult | undefined> {
    return this.send("GET", OPS, [], {});
  }

  /** Get all the IoT hubs in a subscription. */
  listBySubscription(params: SubscriptionScope): Promise<IotHubDescriptionListResult | undefined> {
    return this.send("GET", SUB_HUBS, ["subscriptionId"], params);
  }

  /** Check if an IoT hub name is available. */
  checkNameAvailability(
    params: CheckNameAvailabilityParams
  ): Promise<IotHubNameAvailabilityInfo | undefined> {
    return this.send("POST", AVAILABILITY, ["subscriptionId"], params, { body: true });
  }

  /** Get all the IoT hubs in a resource group. */
  listByResourceGroup(
    params: ListByResourceGroupParams
  ): Promise<IotHubDescriptionListResult | undefined> {
    return this.send("GET", GROUP, ["subscriptionId", "resourceGroupName"], params, {
      query: { top: params.top },
    });
  }

  /** Delete an IoT hub. */
  deleteHub(params: HubScope): Promise<IotHubDescription | undefined> {
    return this.send("DELETE", HUB, HUB_SCOPE, params);
  }

  /** Get the non-security related metadata of an IoT hub. */
  getHub(params: HubScope): Promise<IotHubDescription | undefined> {
    return this.send("GET", HUB, HUB_SCOPE, params);
  }

  /** Update an existing IoT Hub tags. To update other fields use createOrUpdateHub. */
  updateHub(params: UpdateHubParams): Promise<IotHubDescription | undefined> {
    return this.send("PATCH", HUB, HUB_SCOPE, params, { body: true });
  }

  /** Create or update the metadata of an IoT hub. */
  createOrUpdateHub(params: CreateOrUpdateHubParams): Promise<IotHubDescription | undefined> {
    return this.send("PUT", HUB, HUB_SCOPE, params, { body: true, ifMatch: "optional" });
  }

  /** Get a shared access policy by name from an IoT hub. */
  getKeysForKeyName(
    params: GetKeysForKeyNameParams
  ): Promise<SharedAccessSignatureAuthorizationRule | undefined> {
    return this.send("POST", `${HUB}/IotHubKeys/{keyName}/listkeys`, [...HUB_SCOPE, "keyName"], params);
  }

  /** Get the statistics from an IoT hub. */
  getStats(params: HubScope): Promise<RegistryStatistics | undefined> {
    return this.send("GET", `${HUB}/IotHubStats`, HUB_SCOPE, params);
  }

  /** Returns the list of certificates. */
  listCertificates(params: HubScope): Promise<CertificateListDescription | undefined> {
    return this.send("GET", `${HUB}/certificates`, HUB_SCOPE, params);
  }

  /** Deletes an existing X509 certificate or does nothing if it does not exist. */
  async deleteCertificate(params: DeleteCertificateParams): Promise<void> {
    await this.send("DELETE", CERT, CERT_SCOPE, params, { ifMatch: "required" });
  }

  /** Returns the certificate. */
  getCertificate(params: CertificateScope): Promise<CertificateDescription | undefined> {
    return this.send("GET", CERT, CERT_SCOPE, params);
  }

  /** Adds new or replaces existing certificate. */
  createOrUpdateCertificate(
    params: CreateCertificateParams
  ): Promise<CertificateDescription | undefined> {
    return this.send("PUT", CERT, CERT_SCOPE, params, { body: true, ifMatch: "optional" });
  }

  /** Generates a verification code for proof of possession flow. */
  generateVerificationCode(
    params: GenerateVerificationCodeParams
  ): Promise<CertificateWithNonceDescription | undefined> {
    return this.send("POST", `${CERT}/generateVerificationCode`, CERT_SCOPE, params, {
      ifMatch: "required",
    });
  }

  /** Verifies the certificate's private key possession. */
  verifyCertificate(params: VerifyCertificateParams): Promise<CertificateDescription | undefined> {
    return this.send("POST", `${CERT}/verify`, CERT_SCOPE, params, {
      body: true,
      ifMatch: "required",
    });
  }

  /** Get a list of the consumer groups in the Event Hub-compatible endpoint in an IoT hub. */
  listEventHubConsumerGroups(
    params: HubScope & { eventHubEndpointName: string }
  ): Promise<EventHubConsumerGroupsListResult | undefined> {
    return this.send("GET", CONSUMERS, [...HUB_SCOPE, "eventHubEndpointName"], params);
  }

  /** Delete a consumer group from an Event Hub-compatible endpoint in an IoT hub. */
  async deleteEventHubConsumerGroup(params: ConsumerGroupScope): Promise<void> {
    await this.send("DELETE", `${CONSUMERS}/{name}`, CONSUMER_SCOPE, params);
  }

  /** Get a consumer group from the Event Hub-compatible endpoint for an IoT hub. */
  getEventHubConsumerGroup(
    params: ConsumerGroupScope
  ): Promise<EventHubConsumerGroupInfo | undefined> {
    return this.send("GET", `${CONSUMERS}/{name}`, CONSUMER_SCOPE, params);
  }

  /** Add a consumer group to an Event Hub-compatible endpoint in an IoT hub. */
  createEventHubConsumerGroup(
    params: ConsumerGroupScope
  ): Promise<EventHubConsumerGroupInfo | undefined> {
    return this.send("PUT", `${CONSUMERS}/{name}`, CONSUMER_SCOPE, params);
  }

  /** Exports all the device identities in the IoT hub identity registry to an Azure Storage blob container. */
  exportDevices(params: ExportDevicesParams): Promise<JobResponse | undefined> {
    return this.send("POST", `${HUB}/exportDevices`, HUB_SCOPE, params, { body: true });
  }

  /** Import, update, or delete device identities in the IoT hub identity registry from a blob. */
  importDevices(params: ImportDevicesParams): Promise<JobResponse | undefined> {
    return this.send("POST", `${HUB}/importDevices`, HUB_SCOPE, params, { body: true });
  }

  /** Get a list of all the jobs in an IoT hub. */
  listJobs(params: HubScope): Promise<JobResponseListResult | undefined> {
    return this.send("GET", `${HUB}/jobs`, HUB_SCOPE, params);
  }

  /** Get the details of a job from an IoT hub. */
  getJob(params: GetJobParams): Promise<JobResponse | undefined> {
    return this.send("GET", `${HUB}/jobs/{jobId}`, [...HUB_SCOPE, "jobId"], params);
  }

  /** Get the security metadata for an IoT hub. */
  listKeys(
    params: HubScope
  ): Promise<SharedAccessSignatureAuthorizationRuleListResult | undefined> {
    return this.send("POST", `${HUB}/listkeys`, HUB_SCOPE, params);
  }

  /** Get the quota metrics for an IoT hub. */
  getQuotaMetrics(params: HubScope): Promise<IotHubQuotaMetricInfoListResult | undefined> {
    return this.send("GET", `${HUB}/quotaMetrics`, HUB_SCOPE, params);
  }

  /** Get the list of valid SKUs for an IoT hub. */
  getValidSkus(params: HubScope): Promise<IotHubSkuDescriptionListResult | undefined> {
    return this.send("GET", `${HUB}/skus`, HUB_SCOPE, params);
  }
}

export function createClient(options: ClientOptions = {}): IotHubClient {
  return new IotHubClient(options);
}
