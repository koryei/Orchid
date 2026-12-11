/**
 * Zero-dependency TypeScript SDK for the Azure Data Box API
 * (`apisguru-apis-azure.com-databox-2019-09-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUB = "/subscriptions/{subscriptionId}";
const RG = "/resourceGroups/{resourceGroupName}";
const BOX = "/providers/Microsoft.DataBox";
const JOBS = `${BOX}/jobs`;
const LOC = `${BOX}/locations/{location}`;
const SUB_JOBS = SUB + JOBS;
const SUB_LOC = SUB + LOC;
const RG_JOBS = SUB + RG + JOBS;
const RG_JOB = `${RG_JOBS}/{jobName}`;
const RG_LOC = SUB + RG + LOC;
const OPERATIONS = `${BOX}/operations`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = `GET ${OPERATIONS} Operations_List
GET ${SUB_JOBS} Jobs_List
POST ${SUB_LOC}/availableSkus Service_ListAvailableSkus
POST ${SUB_LOC}/regionConfiguration Service_RegionConfiguration
POST ${SUB_LOC}/validateAddress Service_ValidateAddress
POST ${SUB_LOC}/validateInputs Service_ValidateInputs
GET ${RG_JOBS} Jobs_ListByResourceGroup
DELETE ${RG_JOB} Jobs_Delete
GET ${RG_JOB} Jobs_Get
PATCH ${RG_JOB} Jobs_Update
PUT ${RG_JOB} Jobs_Create
POST ${RG_JOB}/bookShipmentPickUp Jobs_BookShipmentPickUp
POST ${RG_JOB}/cancel Jobs_Cancel
POST ${RG_JOB}/listCredentials Jobs_ListCredentials
POST ${RG_LOC}/availableSkus Service_ListAvailableSkusByResourceGroup
POST ${RG_LOC}/validateInputs Service_ValidateInputsByResourceGroup`
  .split("\n")
  .map((row) => {
    const [method, path, operationId] = row.split(" ") as [string, string, string];
    return { method, path, operationId };
  });

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON value accepted in request bodies. */
export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

/** Base shape of every Azure Resource Manager resource. */
export interface ArmResource {
  id?: string;
  name?: string;
  type?: string;
}

/** The sku of a Data Box order. */
export interface Sku {
  displayName?: string;
  family?: string;
  name?: "DataBox" | "DataBoxDisk" | "DataBoxHeavy";
}

/** Display information for an operation. */
export interface OperationDisplay {
  description?: string;
  operation?: string;
  provider?: string;
  resource?: string;
}

/** Operation entity. */
export interface Operation {
  display?: OperationDisplay;
  name?: string;
  origin?: string;
  properties?: Record<string, unknown>;
}

/** Operation collection. */
export interface OperationList {
  nextLink?: string;
  value?: Operation[];
}

/** Top level error for a job. */
export interface ErrorModel {
  code?: string;
  message?: string;
}

/** The error information object. */
export interface CloudError {
  code?: string;
  details?: CloudError[];
  message?: string;
  target?: string;
}

/** Contact details of the order. */
export interface ContactDetails {
  contactName: string;
  emailList: string[];
  mobile?: string;
  notificationPreference?: NotificationPreference[];
  phone: string;
  phoneExtension?: string;
}

/** Notification preference for a job stage. */
export interface NotificationPreference {
  sendNotification: boolean;
  stageName: "DevicePrepared" | "Dispatched" | "Delivered" | "PickedUp" | "AtAzureDC" | "DataCopy";
}

/** Shipping address where the device is delivered. */
export interface ShippingAddress {
  addressType?: "None" | "Residential" | "Commercial";
  city?: string;
  companyName?: string;
  country: string;
  postalCode: string;
  stateOrProvince?: string;
  streetAddress1: string;
  streetAddress2?: string;
  streetAddress3?: string;
  zipExtendedCode?: string;
}

/** Preferences related to the shipment logistics of the sku. */
export interface TransportPreferences {
  preferredShipmentType: "CustomerManaged" | "MicrosoftManaged";
}

/** Preferences related to the order. */
export interface Preferences {
  preferredDataCenterRegion?: string[];
  transportPreferences?: TransportPreferences;
}

/** Additional delivery info. */
export interface JobDeliveryInfo {
  scheduledDateTime?: string;
}

/** Shipping details. */
export interface PackageShippingDetails {
  carrierName?: string;
  trackingId?: string;
  trackingUrl?: string;
}

/** Error details for a job stage. */
export interface JobErrorDetails {
  errorCode?: number;
  errorMessage?: string;
  exceptionMessage?: string;
  recommendedAction?: string;
}

/** Job stages. */
export interface JobStages {
  displayName?: string;
  errorDetails?: JobErrorDetails[];
  jobStageDetails?: Record<string, unknown>;
  stageName?: string;
  stageStatus?: string;
  stageTime?: string;
}

/** Details of a destination account. */
export interface DestinationAccountDetails {
  accountId?: string;
  dataDestinationType: "StorageAccount" | "ManagedDisk";
  sharePassword?: string;
}

/** Destination storage account details. */
export interface DestinationStorageAccountDetails extends DestinationAccountDetails {
  storageAccountId: string;
}

/** Copy progress of an account. */
export interface CopyProgress {
  accountId?: string;
  bytesSentToCloud?: number;
  dataDestinationType?: "StorageAccount" | "ManagedDisk";
  filesErroredOut?: number;
  filesProcessed?: number;
  invalidFileBytesUploaded?: number;
  invalidFilesProcessed?: number;
  renamedContainerCount?: number;
  storageAccountName?: string;
  totalBytesToProcess?: number;
  totalFilesToProcess?: number;
}

/** Copy log details. */
export interface CopyLogDetails {
  copyLogDetailsType: "DataBox" | "DataBoxDisk" | "DataBoxHeavy";
}

/** Job details. */
export interface JobDetails {
  chainOfCustodySasKey?: string;
  contactDetails: ContactDetails;
  copyLogDetails?: CopyLogDetails[];
  deliveryPackage?: PackageShippingDetails;
  destinationAccountDetails: DestinationAccountDetails[];
  errorDetails?: JobErrorDetails[];
  expectedDataSizeInTerabytes?: number;
  jobDetailsType: "DataBox" | "DataBoxDisk" | "DataBoxHeavy";
  jobStages?: JobStages[];
  preferences?: Preferences;
  returnPackage?: PackageShippingDetails;
  reverseShipmentLabelSasKey?: string;
  shippingAddress: ShippingAddress;
}

/** Job properties. */
export interface JobProperties {
  cancellationReason?: string;
  deliveryInfo?: JobDeliveryInfo;
  deliveryType?: "NonScheduled" | "Scheduled";
  details?: JobDetails;
  error?: ErrorModel;
  isCancellable?: boolean;
  isCancellableWithoutFee?: boolean;
  isDeletable?: boolean;
  isShippingAddressEditable?: boolean;
  startTime?: string;
  status?: string;
}

/** Job Resource. */
export interface JobResource extends ArmResource {
  location?: string;
  properties: JobProperties;
  sku?: Sku;
  tags?: Record<string, string>;
}

/** Job Resource Collection. */
export interface JobResourceList {
  nextLink?: string;
  value?: JobResource[];
}

/** Job details for update. */
export interface UpdateJobDetails {
  contactDetails?: ContactDetails;
  shippingAddress?: ShippingAddress;
}

/** Job properties for update. */
export interface UpdateJobProperties {
  destinationAccountDetails?: DestinationAccountDetails[];
  details?: UpdateJobDetails;
}

/** The JobResourceUpdateParameter. */
export interface JobResourceUpdateParameter {
  properties?: UpdateJobProperties;
  tags?: Record<string, string>;
}

/** Capacity of the sku. */
export interface SkuCapacity {
  maximum?: string;
  usable?: string;
}

/** Describes metadata for retrieving price info. */
export interface SkuCost {
  meterId?: string;
  meterType?: string;
}

/** Map of destination location to service location. */
export interface DestinationToServiceLocationMap {
  destinationLocation?: string;
  serviceLocation?: string;
}

/** Properties of the sku. */
export interface SkuProperties {
  apiVersions?: string[];
  capacity?: SkuCapacity;
  costs?: SkuCost[];
  destinationToServiceLocationMap?: DestinationToServiceLocationMap[];
  disabledReason?: string;
  disabledReasonMessage?: string;
  requiredFeature?: string;
}

/** Information of the sku. */
export interface SkuInformation {
  enabled?: boolean;
  properties?: SkuProperties;
  sku?: Sku;
}

/** The available skus operation response. */
export interface AvailableSkusResult {
  nextLink?: string;
  value?: SkuInformation[];
}

/** The filters for showing the available skus. */
export interface AvailableSkuRequest {
  country: string;
  location: string;
  skuNames?: ("DataBox" | "DataBoxDisk" | "DataBoxHeavy")[];
  transferType: "ImportToAzure";
}

/** Request body to get the availability for scheduling orders. */
export interface ScheduleAvailabilityRequest {
  skuName: "DataBox" | "DataBoxDisk" | "DataBoxHeavy";
  storageLocation: string;
}

/** Request body to get the transport availability for a sku. */
export interface TransportAvailabilityRequest {
  skuName?: "DataBox" | "DataBoxDisk" | "DataBoxHeavy";
}

/** Request body to get the configuration for the region. */
export interface RegionConfigurationRequest {
  scheduleAvailabilityRequest?: ScheduleAvailabilityRequest;
  transportAvailabilityRequest?: TransportAvailabilityRequest;
}

/** Schedule availability response for a sku in a region. */
export interface ScheduleAvailabilityResponse {
  availableDates?: string[];
}

/** Transport options available for a sku in a region. */
export interface TransportAvailabilityDetails {
  shipmentType?: "CustomerManaged" | "MicrosoftManaged";
}

/** Transport options available for a sku in a region. */
export interface TransportAvailabilityResponse {
  transportAvailabilityDetails?: TransportAvailabilityDetails[];
}

/** Configuration response specific to a region. */
export interface RegionConfigurationResponse {
  scheduleAvailabilityResponse?: ScheduleAvailabilityResponse;
  transportAvailabilityResponse?: TransportAvailabilityResponse;
}

/** Minimum fields that must be present in any type of validation request. */
export interface ValidationInputRequest {
  validationType:
    | "ValidateAddress"
    | "ValidateDataDestinationDetails"
    | "ValidateSubscriptionIsAllowedToCreateJob"
    | "ValidatePreferences"
    | "ValidateCreateOrderLimit"
    | "ValidateSkuAvailability";
}

/** The requirements to validate a customer address. */
export interface ValidateAddress extends ValidationInputRequest {
  deviceType: "DataBox" | "DataBoxDisk" | "DataBoxHeavy";
  shippingAddress: ShippingAddress;
  transportPreferences?: TransportPreferences;
}

/** Input request for all pre job creation validation. */
export interface ValidationRequest {
  individualRequestDetails: ValidationInputRequest[];
  validationCategory: "JobCreationValidation";
}

/** Minimum properties of an individual validation response. */
export interface ValidationInputResponse {
  error?: ErrorModel;
  validationType: string;
}

/** Properties of pre job creation validation response. */
export interface ValidationResponseProperties {
  individualResponseDetails?: ValidationInputResponse[];
  status?: "AllValidToProceed" | "InputsRevisitRequired" | "CertainInputValidationsSkipped";
}

/** Response of pre job creation validations. */
export interface ValidationResponse {
  properties?: ValidationResponseProperties;
}

/** Output of the address validation api. */
export interface AddressValidationOutput {
  properties?: {
    alternateAddresses?: ShippingAddress[];
    validationStatus?: "Valid" | "Invalid" | "Ambiguous";
    validationType?: string;
  };
}

/** Shipment pick up request details. */
export interface ShipmentPickUpRequest {
  endTime: string;
  shipmentLocation: string;
  startTime: string;
}

/** Shipment pick up response. */
export interface ShipmentPickUpResponse {
  confirmationNumber?: string;
  readyByTime?: string;
}

/** Reason for cancellation. */
export interface CancellationReason {
  reason: string;
}

/** Dc access security code for a device. */
export interface DcAccessSecurityCode {
  forwardDcAccessCode?: string;
  reverseDcAccessCode?: string;
}

/** Base class for the secrets. */
export interface JobSecrets {
  dcAccessSecurityCode?: DcAccessSecurityCode;
  jobSecretsType: "DataBox" | "DataBoxDisk" | "DataBoxHeavy";
}

/** Unencrypted credentials for accessing a device. */
export interface UnencryptedCredentials {
  jobName?: string;
  jobSecrets?: JobSecrets;
}

/** List of unencrypted credentials for accessing a device. */
export interface UnencryptedCredentialsList {
  nextLink?: string;
  value?: UnencryptedCredentials[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2019-09-01`. */
  apiVersion?: string;
  /** Default subscription id used by subscription-scoped operations. */
  subscriptionId?: string;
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

/** Options accepted by the job listing operations. */
export interface ListJobsParams {
  subscriptionId?: string;
  skipToken?: string;
}

/** Options accepted by the resource-group job listing operation. */
export interface ListJobsByResourceGroupParams {
  resourceGroupName: string;
  subscriptionId?: string;
  skipToken?: string;
}

/** Options accepted by `Jobs_Get`. */
export interface GetJobParams {
  resourceGroupName: string;
  jobName: string;
  subscriptionId?: string;
  expand?: string;
}

/** Options accepted by `Jobs_Create`. */
export interface CreateJobParams {
  resourceGroupName: string;
  jobName: string;
  body: JobResource;
  subscriptionId?: string;
}

/** Options accepted by `Jobs_Update`. */
export interface UpdateJobParams {
  resourceGroupName: string;
  jobName: string;
  body: JobResourceUpdateParameter;
  subscriptionId?: string;
  ifMatch?: string;
}

/** Options accepted by `Jobs_Delete`. */
export interface DeleteJobParams {
  resourceGroupName: string;
  jobName: string;
  subscriptionId?: string;
}

/** Options accepted by `Jobs_BookShipmentPickUp`. */
export interface BookShipmentPickUpParams {
  resourceGroupName: string;
  jobName: string;
  body: ShipmentPickUpRequest;
  subscriptionId?: string;
}

/** Options accepted by `Jobs_Cancel`. */
export interface CancelJobParams {
  resourceGroupName: string;
  jobName: string;
  body: CancellationReason;
  subscriptionId?: string;
}

/** Options accepted by `Jobs_ListCredentials`. */
export interface ListCredentialsParams {
  resourceGroupName: string;
  jobName: string;
  subscriptionId?: string;
}

/** Options accepted by `Service_ListAvailableSkus`. */
export interface ListAvailableSkusParams {
  location: string;
  body: AvailableSkuRequest;
  subscriptionId?: string;
}

/** Options accepted by `Service_ListAvailableSkusByResourceGroup`. */
export interface ListAvailableSkusByResourceGroupParams extends ListAvailableSkusParams {
  resourceGroupName: string;
}

/** Options accepted by `Service_RegionConfiguration`. */
export interface RegionConfigurationParams {
  location: string;
  body: RegionConfigurationRequest;
  subscriptionId?: string;
}

/** Options accepted by `Service_ValidateAddress`. */
export interface ValidateAddressParams {
  location: string;
  body: ValidateAddress;
  subscriptionId?: string;
}

/** Options accepted by `Service_ValidateInputs`. */
export interface ValidateInputsParams {
  location: string;
  body: ValidationRequest;
  subscriptionId?: string;
}

/** Options accepted by `Service_ValidateInputsByResourceGroup`. */
export interface ValidateInputsByResourceGroupParams extends ValidateInputsParams {
  resourceGroupName: string;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body: unknown
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const BASE_URL = "https://management.azure.com";
const API_VERSION = "2019-09-01";
const RETRYABLE = new Set([429, 502, 503, 504]);

/** Call-site bag: path parameters plus optional query, body and If-Match values. */
interface CallParams {
  body?: unknown;
  skipToken?: string;
  expand?: string;
  ifMatch?: string;
}

function clean(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence");
  }
  if (value.includes("..") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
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
 * Typed client for the Azure Data Box API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID });
 * const jobs = await client.listJobs({ skipToken: "next" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const url = new URL(path, this.baseUrl);
    if (!/^https?:$/.test(url.protocol)) {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(this.baseUrl).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private path(template: string, params: object): string {
    const values: Record<string, unknown> = { subscriptionId: this.subscriptionId };
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined) {
        values[key] = value;
      }
    }
    return template.replace(/\{(\w+)\}/g, (_, key: string) => {
      const value = values[key];
      if (typeof value !== "string" || value.length === 0) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeURIComponent(clean(value));
    });
  }

  /** `GET /providers/Microsoft.DataBox/operations` — list supported operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationList> {
    return this.send("GET", OPERATIONS, {}, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.DataBox/jobs` — list jobs in a subscription. */
  async listJobs(params: ListJobsParams = {}, options: RequestOptions = {}): Promise<JobResourceList> {
    return this.send("GET", SUB_JOBS, params, options);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.DataBox/locations/{location}/availableSkus`. */
  async listAvailableSkus(params: ListAvailableSkusParams, options: RequestOptions = {}): Promise<AvailableSkusResult> {
    return this.send("POST", `${SUB_LOC}/availableSkus`, params, options);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.DataBox/locations/{location}/regionConfiguration`. */
  async regionConfiguration(
    params: RegionConfigurationParams,
    options: RequestOptions = {}
  ): Promise<RegionConfigurationResponse> {
    return this.send("POST", `${SUB_LOC}/regionConfiguration`, params, options);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.DataBox/locations/{location}/validateAddress`. */
  async validateAddress(params: ValidateAddressParams, options: RequestOptions = {}): Promise<AddressValidationOutput> {
    return this.send("POST", `${SUB_LOC}/validateAddress`, params, options);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.DataBox/locations/{location}/validateInputs`. */
  async validateInputs(params: ValidateInputsParams, options: RequestOptions = {}): Promise<ValidationResponse> {
    return this.send("POST", `${SUB_LOC}/validateInputs`, params, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs`. */
  async listJobsByResourceGroup(
    params: ListJobsByResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<JobResourceList> {
    return this.send("GET", RG_JOBS, params, options);
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}`. */
  async deleteJob(params: DeleteJobParams, options: RequestOptions = {}): Promise<void> {
    await this.send("DELETE", RG_JOB, params, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}`. */
  async getJob(params: GetJobParams, options: RequestOptions = {}): Promise<JobResource> {
    return this.send("GET", RG_JOB, params, options);
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}`. */
  async updateJob(params: UpdateJobParams, options: RequestOptions = {}): Promise<JobResource> {
    return this.send("PATCH", RG_JOB, params, options);
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}`. */
  async createJob(params: CreateJobParams, options: RequestOptions = {}): Promise<JobResource> {
    return this.send("PUT", RG_JOB, params, options);
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}/bookShipmentPickUp`. */
  async bookShipmentPickUp(
    params: BookShipmentPickUpParams,
    options: RequestOptions = {}
  ): Promise<ShipmentPickUpResponse> {
    return this.send("POST", `${RG_JOB}/bookShipmentPickUp`, params, options);
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}/cancel`. */
  async cancelJob(params: CancelJobParams, options: RequestOptions = {}): Promise<void> {
    await this.send("POST", `${RG_JOB}/cancel`, params, options);
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/jobs/{jobName}/listCredentials`. */
  async listCredentials(params: ListCredentialsParams, options: RequestOptions = {}): Promise<UnencryptedCredentialsList> {
    return this.send("POST", `${RG_JOB}/listCredentials`, params, options);
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/locations/{location}/availableSkus`. */
  async listAvailableSkusByResourceGroup(
    params: ListAvailableSkusByResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<AvailableSkusResult> {
    return this.send("POST", `${RG_LOC}/availableSkus`, params, options);
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBox/locations/{location}/validateInputs`. */
  async validateInputsByResourceGroup(
    params: ValidateInputsByResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ValidationResponse> {
    return this.send("POST", `${RG_LOC}/validateInputs`, params, options);
  }

  private async send<T>(method: string, template: string, params: object, options: RequestOptions): Promise<T> {
    const { body, skipToken, expand, ifMatch } = params as CallParams;
    const path = this.path(template, params);
    const url = this.buildUrl(path, {
      $skipToken: skipToken,
      $expand: expand,
      "api-version": this.apiVersion,
    });

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const relay = (): void => controller.abort();
      options.signal?.addEventListener("abort", relay, { once: true });
      try {
        const headers = new Headers();
        const merged = { ...this.headers, Accept: "application/json", ...(ifMatch ? { "If-Match": ifMatch } : {}) };
        for (const [key, value] of Object.entries(merged)) {
          headers.set(key, clean(value));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await sleep(retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", relay);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
