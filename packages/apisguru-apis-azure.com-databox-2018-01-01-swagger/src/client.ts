/**
 * Zero-dependency TypeScript SDK for the Azure Data Box management API
 * (`apisguru-apis-azure.com-databox-2018-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Data Box OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.DataBox/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DataBox/jobs",
    operationId: "Jobs_List",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DataBox/locations/{location}/availableSkus",
    operationId: "Service_ListAvailableSkus",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DataBox/locations/{location}/validateAddress",
    operationId: "Service_ValidateAddress",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs",
    operationId: "Jobs_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}",
    operationId: "Jobs_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}",
    operationId: "Jobs_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}",
    operationId: "Jobs_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}",
    operationId: "Jobs_Create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}/bookShipmentPickUp",
    operationId: "Jobs_BookShipmentPickUp",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}/cancel",
    operationId: "Jobs_Cancel",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}/listCredentials",
    operationId: "Jobs_ListCredentials",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Base class for objects returned by the Azure Resource Manager. */
export interface ArmBaseObject {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Display information of an operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Operation properties. */
export interface OperationProperties {
  readonly [key: string]: unknown;
}

/** Operation entity. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
  readonly origin?: string;
  readonly properties?: OperationProperties;
}

/** Operation collection. */
export interface OperationList {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** The sku of a Data Box order. */
export interface Sku {
  readonly displayName?: string;
  readonly family?: string;
  readonly name?: string;
}

/** Shipping address of the customer. */
export interface ShippingAddress {
  readonly addressType?: string;
  readonly city?: string;
  readonly companyName?: string;
  readonly country?: string;
  readonly postalCode?: string;
  readonly stateOrProvince?: string;
  readonly streetAddress1?: string;
  readonly streetAddress2?: string;
  readonly streetAddress3?: string;
  readonly zipExtendedCode?: string;
}

/** Notification preference for a job stage. */
export interface NotificationPreference {
  readonly sendNotification: boolean;
  readonly stageName: string;
}

/** Contact details of the person responsible for the order. */
export interface ContactDetails {
  readonly contactName: string;
  readonly emailList: readonly string[];
  readonly mobile?: string;
  readonly notificationPreference?: readonly NotificationPreference[];
  readonly phone: string;
  readonly phoneExtension?: string;
}

/** Shipping details of a package. */
export interface PackageShippingDetails {
  readonly carrierName?: string;
  readonly trackingId?: string;
  readonly trackingUrl?: string;
}

/** Job error details. */
export interface JobErrorDetails {
  readonly errorCode?: number;
  readonly errorMessage?: string;
  readonly exceptionMessage?: string;
  readonly recommendedAction?: string;
}

/** Job stage. */
export interface JobStages {
  readonly displayName?: string;
  readonly errorDetails?: readonly JobErrorDetails[];
  readonly jobStageDetails?: Readonly<Record<string, unknown>>;
  readonly stageName?: string;
  readonly stageStatus?: string;
  readonly stageTime?: string;
}

/** Preferences related to the order. */
export interface Preferences {
  readonly preferredDataCenterRegion?: readonly string[];
}

/** Details of the destination of the data. */
export interface DestinationAccountDetails {
  readonly accountId?: string;
  readonly dataDestinationType: string;
}

/** Copy log details. */
export interface CopyLogDetails {
  readonly copyLogDetailsType?: string;
}

/** Job details. */
export interface JobDetails {
  readonly chainOfCustodySasKey?: string;
  readonly contactDetails: ContactDetails;
  readonly copyLogDetails?: readonly CopyLogDetails[];
  readonly deliveryPackage?: PackageShippingDetails;
  readonly destinationAccountDetails: readonly DestinationAccountDetails[];
  readonly errorDetails?: readonly JobErrorDetails[];
  readonly expectedDataSizeInTeraBytes?: number;
  readonly jobDetailsType: string;
  readonly jobStages?: readonly JobStages[];
  readonly preferences?: Preferences;
  readonly returnPackage?: PackageShippingDetails;
  readonly reverseShipmentLabelSasKey?: string;
  readonly shippingAddress: ShippingAddress;
}

/** Top level error for a job. */
export interface ErrorDetail {
  readonly code?: string;
  readonly message?: string;
}

/** Job properties. */
export interface JobProperties {
  readonly cancellationReason?: string;
  readonly details?: JobDetails;
  readonly error?: ErrorDetail;
  readonly isCancellable?: boolean;
  readonly isDeletable?: boolean;
  readonly isShippingAddressEditable?: boolean;
  readonly startTime?: string;
  readonly status?: string;
}

/** Model of an Azure resource. */
export interface Resource {
  readonly location: string;
  readonly sku: Sku;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Job resource. */
export interface JobResource extends Resource {
  readonly id?: string;
  readonly name?: string;
  readonly properties: JobProperties;
  readonly type?: string;
}

/** Job resource collection. */
export interface JobResourceList {
  readonly nextLink?: string;
  readonly value?: readonly JobResource[];
}

/** Job details for update. */
export interface UpdateJobDetails {
  readonly contactDetails?: ContactDetails;
  readonly shippingAddress?: ShippingAddress;
}

/** Job properties for update. */
export interface UpdateJobProperties {
  readonly destinationAccountDetails?: readonly DestinationAccountDetails[];
  readonly details?: UpdateJobDetails;
}

/** The job resource update parameter. */
export interface JobResourceUpdateParameter {
  readonly properties?: UpdateJobProperties;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Filters for showing the available skus. */
export interface AvailableSkuRequest {
  readonly country: string;
  readonly location: string;
  readonly skuNames?: readonly string[];
  readonly transferType: string;
}

/** Map of destination location to service location. */
export interface DestinationToServiceLocationMap {
  readonly destinationLocation?: string;
  readonly serviceLocation?: string;
}

/** Capacity of the sku. */
export interface SkuCapacity {
  readonly maximum?: string;
  readonly usable?: string;
}

/** Describes metadata for retrieving price info. */
export interface SkuCost {
  readonly meterId?: string;
  readonly meterType?: string;
}

/** Properties of the sku. */
export interface SkuProperties {
  readonly apiVersions?: readonly string[];
  readonly capacity?: SkuCapacity;
  readonly costs?: readonly SkuCost[];
  readonly destinationToServiceLocationMap?: readonly DestinationToServiceLocationMap[];
  readonly disabledReason?: string;
  readonly disabledReasonMessage?: string;
  readonly requiredFeature?: string;
}

/** Information of the sku. */
export interface SkuInformation {
  readonly enabled?: boolean;
  readonly properties?: SkuProperties;
  readonly sku?: Sku;
}

/** The available skus operation response. */
export interface AvailableSkusResult {
  readonly nextLink?: string;
  readonly value?: readonly SkuInformation[];
}

/** The address validation request. */
export interface ValidateAddress {
  readonly deviceType?: string;
  readonly shippingAddress: ShippingAddress;
}

/** The address validation output properties. */
export interface AddressValidationProperties {
  readonly alternateAddresses?: readonly ShippingAddress[];
  readonly validationStatus?: string;
}

/** Output of the address validation api. */
export interface AddressValidationOutput {
  readonly properties?: AddressValidationProperties;
}

/** Shipment pick up request details. */
export interface ShipmentPickUpRequest {
  readonly endTime: string;
  readonly shipmentLocation: string;
  readonly startTime: string;
}

/** Shipment pick up response. */
export interface ShipmentPickUpResponse {
  readonly confirmationNumber?: string;
  readonly readyByTime?: string;
}

/** Reason for cancellation. */
export interface CancellationReason {
  readonly reason: string;
}

/** Base class for the secrets. */
export interface JobSecrets {
  readonly jobSecretsType?: string;
}

/** Unencrypted credentials for accessing a device. */
export interface UnencryptedCredentials {
  readonly jobName?: string;
  readonly jobSecrets?: JobSecrets;
}

/** List of unencrypted credentials for accessing a device. */
export interface UnencryptedCredentialsList {
  readonly nextLink?: string;
  readonly value?: readonly UnencryptedCredentials[];
}

/** Constructor options for {@link DataBoxClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-01-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
const DEFAULT_API_VERSION = "2018-01-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

function sanitizeHeaderValue(value: string): string {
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

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
  });
  return filled.replace(/\/{2,}/g, "/");
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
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

/**
 * Typed client for the Azure Data Box management API.
 *
 * @example
 * const client = new DataBoxClient({ token: process.env.AZURE_TOKEN });
 * const jobs = await client.listJobs(subscriptionId);
 */
export class DataBoxClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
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

  /** `GET /providers/Microsoft.DataBox/operations` - gets all the operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationList> {
    return this.send<OperationList>("GET", "/providers/Microsoft.DataBox/operations", {
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.DataBox/jobs` - lists all the jobs under the subscription. */
  async listJobs(
    subscriptionId: string,
    params: { skipToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<JobResourceList> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.DataBox/jobs", { subscriptionId });
    return this.send<JobResourceList>("GET", path, {
      query: { "$skipToken": params.skipToken },
      signal: options.signal,
    });
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.DataBox/locations/{location}/availableSkus`. */
  async listAvailableSkus(
    subscriptionId: string,
    location: string,
    body: AvailableSkuRequest,
    options: RequestOptions = {}
  ): Promise<AvailableSkusResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.DataBox/locations/{location}/availableSkus",
      { subscriptionId, location }
    );
    return this.send<AvailableSkusResult>("POST", path, { body, signal: options.signal });
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.DataBox/locations/{location}/validateAddress`. */
  async validateAddress(
    subscriptionId: string,
    location: string,
    body: ValidateAddress,
    options: RequestOptions = {}
  ): Promise<AddressValidationOutput> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.DataBox/locations/{location}/validateAddress",
      { subscriptionId, location }
    );
    return this.send<AddressValidationOutput>("POST", path, { body, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs`. */
  async listJobsByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    params: { skipToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<JobResourceList> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs",
      { subscriptionId, resourceGroupName }
    );
    return this.send<JobResourceList>("GET", path, {
      query: { "$skipToken": params.skipToken },
      signal: options.signal,
    });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}`. */
  async deleteJob(
    subscriptionId: string,
    resourceGroupName: string,
    jobName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = this.jobPath(subscriptionId, resourceGroupName, jobName);
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}`. */
  async getJob(
    subscriptionId: string,
    resourceGroupName: string,
    jobName: string,
    params: { expand?: string } = {},
    options: RequestOptions = {}
  ): Promise<JobResource> {
    const path = this.jobPath(subscriptionId, resourceGroupName, jobName);
    return this.send<JobResource>("GET", path, {
      query: { "$expand": params.expand },
      signal: options.signal,
    });
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}`. */
  async updateJob(
    subscriptionId: string,
    resourceGroupName: string,
    jobName: string,
    body: JobResourceUpdateParameter,
    params: { ifMatch?: string } = {},
    options: RequestOptions = {}
  ): Promise<JobResource> {
    const path = this.jobPath(subscriptionId, resourceGroupName, jobName);
    return this.send<JobResource>("PATCH", path, {
      body,
      headers: params.ifMatch === undefined ? {} : { "If-Match": params.ifMatch },
      signal: options.signal,
    });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}`. */
  async createJob(
    subscriptionId: string,
    resourceGroupName: string,
    jobName: string,
    body: JobResource,
    options: RequestOptions = {}
  ): Promise<JobResource> {
    const path = this.jobPath(subscriptionId, resourceGroupName, jobName);
    return this.send<JobResource>("PUT", path, { body, signal: options.signal });
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}/bookShipmentPickUp`. */
  async bookShipmentPickUp(
    subscriptionId: string,
    resourceGroupName: string,
    jobName: string,
    body: ShipmentPickUpRequest,
    options: RequestOptions = {}
  ): Promise<ShipmentPickUpResponse> {
    const path = `${this.jobPath(subscriptionId, resourceGroupName, jobName)}/bookShipmentPickUp`;
    return this.send<ShipmentPickUpResponse>("POST", path, { body, signal: options.signal });
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}/cancel`. */
  async cancelJob(
    subscriptionId: string,
    resourceGroupName: string,
    jobName: string,
    body: CancellationReason,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = `${this.jobPath(subscriptionId, resourceGroupName, jobName)}/cancel`;
    await this.sendRaw("POST", path, { body, signal: options.signal });
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}/listCredentials`. */
  async listCredentials(
    subscriptionId: string,
    resourceGroupName: string,
    jobName: string,
    options: RequestOptions = {}
  ): Promise<UnencryptedCredentialsList> {
    const path = `${this.jobPath(subscriptionId, resourceGroupName, jobName)}/listCredentials`;
    return this.send<UnencryptedCredentialsList>("POST", path, { signal: options.signal });
  }

  private jobPath(subscriptionId: string, resourceGroupName: string, jobName: string): string {
    return fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}",
      { subscriptionId, resourceGroupName, jobName }
    );
  }

  private async send<T>(
    method: string,
    path: string,
    options: SendOptions & { headers?: Record<string, string> }
  ): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(
    method: string,
    path: string,
    options: SendOptions & { headers?: Record<string, string> }
  ): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new DataBoxClient(options)`. */
export function createClient(options: ClientOptions = {}): DataBoxClient {
  return new DataBoxClient(options);
}
