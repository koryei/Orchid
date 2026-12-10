/**
 * Zero-dependency TypeScript SDK for the Azure Data Box Edge management API
 * (`apisguru-apis-azure.com-databoxedge-2019-08-01-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`. No runtime npm dependency of any kind is imported here.
 * Credentials are never stored by the SDK: callers pass a bearer token or
 * custom headers per client instance.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the (METHOD, path) pairs defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.DataBoxEdge/operations", operationId: "Operations_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices", operationId: "Devices_ListBySubscription" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.DataBoxEdge/skus", operationId: "Skus_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices", operationId: "Devices_ListByResourceGroup" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}", operationId: "Devices_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}", operationId: "Devices_Get" },
  { method: "PATCH", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}", operationId: "Devices_Update" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}", operationId: "Devices_CreateOrUpdate" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/alerts", operationId: "Alerts_ListByDataBoxEdgeDevice" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/alerts/{name}", operationId: "Alerts_Get" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/bandwidthSchedules", operationId: "BandwidthSchedules_ListByDataBoxEdgeDevice" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/bandwidthSchedules/{name}", operationId: "BandwidthSchedules_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/bandwidthSchedules/{name}", operationId: "BandwidthSchedules_Get" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/bandwidthSchedules/{name}", operationId: "BandwidthSchedules_CreateOrUpdate" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/downloadUpdates", operationId: "Devices_DownloadUpdates" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/getExtendedInformation", operationId: "Devices_GetExtendedInformation" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/installUpdates", operationId: "Devices_InstallUpdates" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/jobs/{name}", operationId: "Jobs_Get" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/networkSettings/default", operationId: "Devices_GetNetworkSettings" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/nodes", operationId: "Nodes_ListByDataBoxEdgeDevice" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/operationsStatus/{name}", operationId: "OperationsStatus_Get" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/orders", operationId: "Orders_ListByDataBoxEdgeDevice" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/orders/default", operationId: "Orders_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/orders/default", operationId: "Orders_Get" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/orders/default", operationId: "Orders_CreateOrUpdate" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/roles", operationId: "Roles_ListByDataBoxEdgeDevice" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/roles/{name}", operationId: "Roles_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/roles/{name}", operationId: "Roles_Get" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/roles/{name}", operationId: "Roles_CreateOrUpdate" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/scanForUpdates", operationId: "Devices_ScanForUpdates" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/securitySettings/default/update", operationId: "Devices_CreateOrUpdateSecuritySettings" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/shares", operationId: "Shares_ListByDataBoxEdgeDevice" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/shares/{name}", operationId: "Shares_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/shares/{name}", operationId: "Shares_Get" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/shares/{name}", operationId: "Shares_CreateOrUpdate" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/shares/{name}/refresh", operationId: "Shares_Refresh" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/storageAccountCredentials", operationId: "StorageAccountCredentials_ListByDataBoxEdgeDevice" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/storageAccountCredentials/{name}", operationId: "StorageAccountCredentials_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/storageAccountCredentials/{name}", operationId: "StorageAccountCredentials_Get" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/storageAccountCredentials/{name}", operationId: "StorageAccountCredentials_CreateOrUpdate" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/storageAccounts", operationId: "StorageAccounts_ListByDataBoxEdgeDevice" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/storageAccounts/{storageAccountName}", operationId: "StorageAccounts_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/storageAccounts/{storageAccountName}", operationId: "StorageAccounts_Get" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/storageAccounts/{storageAccountName}", operationId: "StorageAccounts_CreateOrUpdate" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/storageAccounts/{storageAccountName}/containers", operationId: "Containers_ListByStorageAccount" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/storageAccounts/{storageAccountName}/containers/{containerName}", operationId: "Containers_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/storageAccounts/{storageAccountName}/containers/{containerName}", operationId: "Containers_Get" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/storageAccounts/{storageAccountName}/containers/{containerName}", operationId: "Containers_CreateOrUpdate" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/storageAccounts/{storageAccountName}/containers/{containerName}/refresh", operationId: "Containers_Refresh" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/triggers", operationId: "Triggers_ListByDataBoxEdgeDevice" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/triggers/{name}", operationId: "Triggers_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/triggers/{name}", operationId: "Triggers_Get" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/triggers/{name}", operationId: "Triggers_CreateOrUpdate" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/updateSummary/default", operationId: "Devices_GetUpdateSummary" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/uploadCertificate", operationId: "Devices_UploadCertificate" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/users", operationId: "Users_ListByDataBoxEdgeDevice" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/users/{name}", operationId: "Users_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/users/{name}", operationId: "Users_Get" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/{deviceName}/users/{name}", operationId: "Users_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  /** Caller-provided cancellation signal, forwarded to the request. */
  signal?: AbortSignal;
}

/** Options for list operations exposing the OData `$expand` query parameter. */
export interface ExpandListOptions extends RequestOptions {
  expand?: string;
}

/** Options for list operations exposing the OData `$filter` query parameter. */
export interface FilterListOptions extends RequestOptions {
  filter?: string;
}

/** Common ARM envelope fields. */
export interface ArmResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Generic ARM collection envelope. */
export interface ListResult<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** SKU of a Data Box Edge device. */
export interface Sku {
  name?: string;
  tier?: string;
}

/** Mutable and read-only properties of a Data Box Edge device. */
export interface DeviceProperties {
  configuredRoleTypes?: readonly string[];
  readonly culture?: string;
  dataBoxEdgeDeviceStatus?: string;
  description?: string;
  readonly deviceHcsVersion?: string;
  readonly deviceLocalCapacity?: number;
  readonly deviceModel?: string;
  readonly deviceSoftwareVersion?: string;
  readonly deviceType?: string;
  friendlyName?: string;
  modelDescription?: string;
  readonly nodeCount?: number;
  readonly serialNumber?: string;
  readonly timeZone?: string;
}

/** A Data Box Edge / Data Box Gateway device. */
export interface DataBoxEdgeDevice extends ArmResource {
  location: string;
  etag?: string;
  sku?: Sku;
  tags?: Record<string, string>;
  properties?: DeviceProperties;
}

/** Patch payload for a device (tags only). */
export interface DataBoxEdgeDevicePatch {
  tags?: Record<string, string>;
}

/** Extended information about a device, including the encryption key. */
export interface DataBoxEdgeDeviceExtendedInfo extends ArmResource {
  properties?: {
    encryptionKey?: string;
    encryptionKeyThumbprint?: string;
    readonly resourceKey?: string;
  };
}

/** A device alert. */
export interface Alert extends ArmResource {
  properties?: {
    readonly alertType?: string;
    readonly appearedAtDateTime?: string;
    readonly detailedInformation?: Record<string, string>;
    readonly recommendation?: string;
    readonly severity?: string;
    readonly title?: string;
  };
}

/** Bandwidth schedule properties. */
export interface BandwidthScheduleProperties {
  days: readonly string[];
  rateInMbps: number;
  start: string;
  stop: string;
}

/** A bandwidth schedule of a device. */
export interface BandwidthSchedule extends ArmResource {
  properties: BandwidthScheduleProperties;
}

/** Contact details of the customer placing an order. */
export interface ContactDetails {
  companyName: string;
  contactPerson: string;
  emailList: readonly string[];
  phone: string;
}

/** Shipping address of an order. */
export interface Address {
  addressLine1: string;
  addressLine2?: string;
  addressLine3?: string;
  city: string;
  country: string;
  postalCode: string;
  state: string;
}

/** A single status change of an order. */
export interface OrderStatus {
  readonly additionalOrderDetails?: Record<string, string>;
  comments?: string;
  status: string;
  readonly updateDateTime?: string;
}

/** An order placed for a device. */
export interface Order extends ArmResource {
  properties?: {
    contactInformation?: ContactDetails;
    readonly currentStatus?: OrderStatus;
    readonly deliveryTrackingInfo?: readonly unknown[];
    readonly orderHistory?: readonly OrderStatus[];
    readonly returnTrackingInfo?: readonly unknown[];
    readonly serialNumber?: string;
    shippingAddress?: Address;
  };
}

/** A compute role running on the device. */
export interface Role extends ArmResource {
  kind: string;
  properties?: Record<string, unknown>;
}

/** A share exported by the device. */
export interface Share extends ArmResource {
  properties: {
    accessProtocol: string;
    azureContainerInfo?: Record<string, unknown>;
    clientAccessRights?: readonly unknown[];
    dataPolicy?: string;
    description?: string;
    monitoringStatus: string;
    refreshDetails?: Record<string, unknown>;
    readonly shareMappings?: readonly unknown[];
    shareStatus: string;
    userAccessRights?: readonly unknown[];
  };
}

/** Fields tracking a refresh job on a share or container. */
export interface RefreshDetails {
  errorManifestFile?: string;
  inProgressRefreshJobId?: string;
  lastCompletedRefreshJobTimeInUTC?: string;
  lastJob?: string;
}

/** An asymmetric encrypted secret. */
export interface AsymmetricEncryptedSecret {
  encryptionAlgorithm: string;
  encryptionCertThumbprint?: string;
  value: string;
}

/** A storage account credential of the device. */
export interface StorageAccountCredential extends ArmResource {
  properties: {
    accountKey?: AsymmetricEncryptedSecret;
    accountType: string;
    alias: string;
    blobDomainName?: string;
    connectionString?: string;
    sslStatus: string;
    storageAccountId?: string;
    userName?: string;
  };
}

/** A storage account registered on the device. */
export interface StorageAccount extends ArmResource {
  properties: {
    readonly blobEndpoint?: string;
    readonly containerCount?: number;
    dataPolicy?: string;
    description?: string;
    storageAccountCredentialId?: string;
    storageAccountStatus?: string;
  };
}

/** A blob/Azure Files container inside a storage account. */
export interface Container extends ArmResource {
  properties: {
    readonly containerStatus?: string;
    readonly createdDateTime?: string;
    dataFormat: string;
    refreshDetails?: RefreshDetails;
  };
}

/** An event trigger configured on the device. */
export interface Trigger extends ArmResource {
  kind: string;
  properties?: Record<string, unknown>;
}

/** A user with access to shares on the device. */
export interface User extends ArmResource {
  properties: {
    encryptedPassword?: AsymmetricEncryptedSecret;
    shareAccessRights?: readonly unknown[];
    userType: string;
  };
}

/** A physical node of a Data Box Edge cluster. */
export interface Node extends ArmResource {
  properties?: {
    readonly nodeChassisSerialNumber?: string;
    readonly nodeDisplayName?: string;
    readonly nodeFriendlySoftwareVersion?: string;
    readonly nodeHcsVersion?: string;
    readonly nodeInstanceId?: string;
    readonly nodeSerialNumber?: string;
    readonly nodeStatus?: string;
  };
}

/** Network settings of a device. */
export interface NetworkSettings extends ArmResource {
  properties?: {
    readonly networkAdapters?: readonly unknown[];
  };
}

/** Job status document returned by job and operations-status endpoints. */
export interface Job {
  readonly endTime?: string;
  readonly error?: Record<string, unknown>;
  readonly id?: string;
  readonly name?: string;
  readonly percentComplete?: number;
  readonly properties?: Record<string, unknown>;
  readonly startTime?: string;
  readonly status?: string;
  readonly type?: string;
}

/** Update summary of a device. */
export interface UpdateSummary extends ArmResource {
  properties?: Record<string, unknown>;
}

/** Security settings payload (device admin password rotation). */
export interface SecuritySettings extends ArmResource {
  properties: {
    deviceAdminPassword: AsymmetricEncryptedSecret;
  };
}

/** Raw certificate data used for registration. */
export interface RawCertificateData {
  authenticationType?: string;
  certificate: string;
}

/** Upload registration certificate request. */
export interface UploadCertificateRequest {
  properties: RawCertificateData;
}

/** Upload registration certificate response. */
export interface UploadCertificateResponse {
  readonly aadAudience?: string;
  readonly aadAuthority?: string;
  readonly aadTenantId?: string;
  authType?: string;
  readonly azureManagementEndpointAudience?: string;
  readonly resourceId?: string;
  readonly servicePrincipalClientId?: string;
  readonly servicePrincipalObjectId?: string;
}

/** A supported ARM operation. */
export interface Operation {
  display?: {
    description?: string;
    operation?: string;
    provider?: string;
    resource?: string;
  };
  name?: string;
  origin?: string;
  properties?: Record<string, unknown>;
}

/** SKU information with regional availability. */
export interface SkuInformation {
  readonly apiVersions?: readonly string[];
  readonly costs?: readonly { readonly extendedUnit?: string; readonly meterId?: string; readonly quantity?: number }[];
  readonly family?: string;
  readonly kind?: string;
  readonly locationInfo?: readonly { readonly location?: string; readonly sites?: readonly string[]; readonly zones?: readonly string[] }[];
  readonly locations?: readonly string[];
  readonly name?: string;
  readonly resourceType?: string;
  readonly restrictions?: readonly unknown[];
  readonly tier?: string;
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

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root; defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure resource-manager API version (default `2019-08-01`). */
  apiVersion?: string;
  /** Default subscription id substituted into path templates. */
  subscriptionId?: string;
  /** Default resource group substituted into path templates. */
  resourceGroupName?: string;
  /** OAuth2 bearer token sent as the `Authorization` header. */
  bearerToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Path and query parameters addressing a subscription-scoped endpoint. */
export interface SubscriptionParams extends RequestOptions {
  subscriptionId?: string;
}

/** Path and query parameters addressing a resource-group-scoped endpoint. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName?: string;
}

/** Path parameters addressing a single device. */
export interface DeviceParams extends ResourceGroupParams {
  deviceName: string;
}

/** Path parameters addressing a named child resource of a device. */
export interface NamedDeviceParams extends DeviceParams {
  name: string;
}

/** Path parameters addressing a storage account of a device. */
export interface StorageAccountParams extends DeviceParams {
  storageAccountName: string;
}

/** Path parameters addressing a container inside a storage account. */
export interface ContainerParams extends StorageAccountParams {
  containerName: string;
}

/** Union of every path parameter the API templates can reference. */
export type PathParams = Partial<NamedDeviceParams &
  Partial<StorageAccountParams> &
  Partial<ContainerParams>> &
  RequestOptions & {
    subscriptionId?: string;
    resourceGroupName?: string;
  };

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const DEVICES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices";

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
 * Typed client for the Azure Data Box Edge management API.
 *
 * Credentials are supplied by the caller (bearer token or headers) and are
 * never persisted, logged or sent to any origin other than the base URL.
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly resourceGroupName: string | undefined;
  private readonly bearerToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.resourceGroupName = options.resourceGroupName;
    this.bearerToken = options.bearerToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build an absolute URL for a resolved path plus query values. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Substitute `{placeholders}` in a path template with URI-encoded values. */
  resolvePath(template: string, params: PathParams): string {
    const values: Record<string, string | undefined> = {
      subscriptionId: params.subscriptionId ?? this.subscriptionId,
      resourceGroupName: params.resourceGroupName ?? this.resourceGroupName,
      deviceName: params.deviceName,
      name: params.name,
      storageAccountName: params.storageAccountName,
      containerName: params.containerName,
    };
    return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, key: string) => {
      const value = values[key];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
  }

  /** `GET /providers/Microsoft.DataBoxEdge/operations` (Operations_List). */
  operationsList(options: RequestOptions = {}): Promise<ListResult<Operation>> {
    return this.request("GET", "/providers/Microsoft.DataBoxEdge/operations", options, {});
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices` (Devices_ListBySubscription). */
  devicesListBySubscription(
    params: SubscriptionParams & ExpandListOptions = {}
  ): Promise<ListResult<DataBoxEdgeDevice>> {
    return this.request(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices",
      params,
      { $expand: params.expand }
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.DataBoxEdge/skus` (Skus_List). */
  skusList(params: SubscriptionParams & FilterListOptions = {}): Promise<ListResult<SkuInformation>> {
    return this.request("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.DataBoxEdge/skus", params, {
      $filter: params.filter,
    });
  }

  /** `GET .../dataBoxEdgeDevices` (Devices_ListByResourceGroup). */
  devicesListByResourceGroup(
    params: ResourceGroupParams & ExpandListOptions
  ): Promise<ListResult<DataBoxEdgeDevice>> {
    return this.request("GET", DEVICES, params, { $expand: params.expand });
  }

  /** `DELETE .../dataBoxEdgeDevices/{deviceName}` (Devices_Delete). */
  async devicesDelete(params: DeviceParams): Promise<void> {
    await this.request("DELETE", `${DEVICES}/{deviceName}`, params, {});
  }

  /** `GET .../dataBoxEdgeDevices/{deviceName}` (Devices_Get). */
  devicesGet(params: DeviceParams): Promise<DataBoxEdgeDevice> {
    return this.request("GET", `${DEVICES}/{deviceName}`, params, {});
  }

  /** `PATCH .../dataBoxEdgeDevices/{deviceName}` (Devices_Update). */
  devicesUpdate(params: DeviceParams & { body: DataBoxEdgeDevicePatch }): Promise<DataBoxEdgeDevice> {
    return this.request("PATCH", `${DEVICES}/{deviceName}`, params, {}, params.body);
  }

  /** `PUT .../dataBoxEdgeDevices/{deviceName}` (Devices_CreateOrUpdate). */
  devicesCreateOrUpdate(params: DeviceParams & { body: DataBoxEdgeDevice }): Promise<DataBoxEdgeDevice> {
    return this.request("PUT", `${DEVICES}/{deviceName}`, params, {}, params.body);
  }

  /** `POST .../dataBoxEdgeDevices/{deviceName}/downloadUpdates` (Devices_DownloadUpdates). */
  async devicesDownloadUpdates(params: DeviceParams): Promise<void> {
    await this.request("POST", `${DEVICES}/{deviceName}/downloadUpdates`, params, {});
  }

  /** `POST .../dataBoxEdgeDevices/{deviceName}/getExtendedInformation` (Devices_GetExtendedInformation). */
  devicesGetExtendedInformation(params: DeviceParams): Promise<DataBoxEdgeDeviceExtendedInfo> {
    return this.request("POST", `${DEVICES}/{deviceName}/getExtendedInformation`, params, {});
  }

  /** `POST .../dataBoxEdgeDevices/{deviceName}/installUpdates` (Devices_InstallUpdates). */
  async devicesInstallUpdates(params: DeviceParams): Promise<void> {
    await this.request("POST", `${DEVICES}/{deviceName}/installUpdates`, params, {});
  }

  /** `GET .../dataBoxEdgeDevices/{deviceName}/networkSettings/default` (Devices_GetNetworkSettings). */
  devicesGetNetworkSettings(params: DeviceParams): Promise<NetworkSettings> {
    return this.request("GET", `${DEVICES}/{deviceName}/networkSettings/default`, params, {});
  }

  /** `POST .../dataBoxEdgeDevices/{deviceName}/scanForUpdates` (Devices_ScanForUpdates). */
  async devicesScanForUpdates(params: DeviceParams): Promise<void> {
    await this.request("POST", `${DEVICES}/{deviceName}/scanForUpdates`, params, {});
  }

  /** `POST .../dataBoxEdgeDevices/{deviceName}/securitySettings/default/update` (Devices_CreateOrUpdateSecuritySettings). */
  async devicesCreateOrUpdateSecuritySettings(params: DeviceParams & { body: SecuritySettings }): Promise<void> {
    await this.request("POST", `${DEVICES}/{deviceName}/securitySettings/default/update`, params, {}, params.body);
  }

  /** `GET .../dataBoxEdgeDevices/{deviceName}/updateSummary/default` (Devices_GetUpdateSummary). */
  devicesGetUpdateSummary(params: DeviceParams): Promise<UpdateSummary> {
    return this.request("GET", `${DEVICES}/{deviceName}/updateSummary/default`, params, {});
  }

  /** `POST .../dataBoxEdgeDevices/{deviceName}/uploadCertificate` (Devices_UploadCertificate). */
  devicesUploadCertificate(
    params: DeviceParams & { body: UploadCertificateRequest }
  ): Promise<UploadCertificateResponse> {
    return this.request("POST", `${DEVICES}/{deviceName}/uploadCertificate`, params, {}, params.body);
  }

  /** `GET .../dataBoxEdgeDevices/{deviceName}/alerts` (Alerts_ListByDataBoxEdgeDevice). */
  alertsListByDataBoxEdgeDevice(params: DeviceParams): Promise<ListResult<Alert>> {
    return this.request("GET", `${DEVICES}/{deviceName}/alerts`, params, {});
  }

  /** `GET .../dataBoxEdgeDevices/{deviceName}/alerts/{name}` (Alerts_Get). */
  alertsGet(params: NamedDeviceParams): Promise<Alert> {
    return this.request("GET", `${DEVICES}/{deviceName}/alerts/{name}`, params, {});
  }

  /** `GET .../dataBoxEdgeDevices/{deviceName}/bandwidthSchedules` (BandwidthSchedules_ListByDataBoxEdgeDevice). */
  bandwidthSchedulesListByDataBoxEdgeDevice(params: DeviceParams): Promise<ListResult<BandwidthSchedule>> {
    return this.request("GET", `${DEVICES}/{deviceName}/bandwidthSchedules`, params, {});
  }

  /** `DELETE .../dataBoxEdgeDevices/{deviceName}/bandwidthSchedules/{name}` (BandwidthSchedules_Delete). */
  async bandwidthSchedulesDelete(params: NamedDeviceParams): Promise<void> {
    await this.request("DELETE", `${DEVICES}/{deviceName}/bandwidthSchedules/{name}`, params, {});
  }

  /** `GET .../dataBoxEdgeDevices/{deviceName}/bandwidthSchedules/{name}` (BandwidthSchedules_Get). */
  bandwidthSchedulesGet(params: NamedDeviceParams): Promise<BandwidthSchedule> {
    return this.request("GET", `${DEVICES}/{deviceName}/bandwidthSchedules/{name}`, params, {});
  }

  /** `PUT .../dataBoxEdgeDevices/{deviceName}/bandwidthSchedules/{name}` (BandwidthSchedules_CreateOrUpdate). */
  bandwidthSchedulesCreateOrUpdate(
    params: NamedDeviceParams & { body: BandwidthSchedule }
  ): Promise<BandwidthSchedule> {
    return this.request("PUT", `${DEVICES}/{deviceName}/bandwidthSchedules/{name}`, params, {}, params.body);
  }

  /** `GET .../dataBoxEdgeDevices/{deviceName}/jobs/{name}` (Jobs_Get). */
  jobsGet(params: NamedDeviceParams): Promise<Job> {
    return this.request("GET", `${DEVICES}/{deviceName}/jobs/{name}`, params, {});
  }

  /** `GET .../dataBoxEdgeDevices/{deviceName}/operationsStatus/{name}` (OperationsStatus_Get). */
  operationsStatusGet(params: NamedDeviceParams): Promise<Job> {
    return this.request("GET", `${DEVICES}/{deviceName}/operationsStatus/{name}`, params, {});
  }

  /** `GET .../dataBoxEdgeDevices/{deviceName}/nodes` (Nodes_ListByDataBoxEdgeDevice). */
  nodesListByDataBoxEdgeDevice(params: DeviceParams): Promise<ListResult<Node>> {
    return this.request("GET", `${DEVICES}/{deviceName}/nodes`, params, {});
  }

  /** `GET .../dataBoxEdgeDevices/{deviceName}/orders` (Orders_ListByDataBoxEdgeDevice). */
  ordersListByDataBoxEdgeDevice(params: DeviceParams): Promise<ListResult<Order>> {
    return this.request("GET", `${DEVICES}/{deviceName}/orders`, params, {});
  }

  /** `DELETE .../dataBoxEdgeDevices/{deviceName}/orders/default` (Orders_Delete). */
  async ordersDelete(params: DeviceParams): Promise<void> {
    await this.request("DELETE", `${DEVICES}/{deviceName}/orders/default`, params, {});
  }

  /** `GET .../dataBoxEdgeDevices/{deviceName}/orders/default` (Orders_Get). */
  ordersGet(params: DeviceParams): Promise<Order> {
    return this.request("GET", `${DEVICES}/{deviceName}/orders/default`, params, {});
  }

  /** `PUT .../dataBoxEdgeDevices/{deviceName}/orders/default` (Orders_CreateOrUpdate). */
  ordersCreateOrUpdate(params: DeviceParams & { body: Order }): Promise<Order> {
    return this.request("PUT", `${DEVICES}/{deviceName}/orders/default`, params, {}, params.body);
  }

  /** `GET .../dataBoxEdgeDevices/{deviceName}/roles` (Roles_ListByDataBoxEdgeDevice). */
  rolesListByDataBoxEdgeDevice(params: DeviceParams): Promise<ListResult<Role>> {
    return this.request("GET", `${DEVICES}/{deviceName}/roles`, params, {});
  }

  /** `DELETE .../dataBoxEdgeDevices/{deviceName}/roles/{name}` (Roles_Delete). */
  async rolesDelete(params: NamedDeviceParams): Promise<void> {
    await this.request("DELETE", `${DEVICES}/{deviceName}/roles/{name}`, params, {});
  }

  /** `GET .../dataBoxEdgeDevices/{deviceName}/roles/{name}` (Roles_Get). */
  rolesGet(params: NamedDeviceParams): Promise<Role> {
    return this.request("GET", `${DEVICES}/{deviceName}/roles/{name}`, params, {});
  }

  /** `PUT .../dataBoxEdgeDevices/{deviceName}/roles/{name}` (Roles_CreateOrUpdate). */
  rolesCreateOrUpdate(params: NamedDeviceParams & { body: Role }): Promise<Role> {
    return this.request("PUT", `${DEVICES}/{deviceName}/roles/{name}`, params, {}, params.body);
  }

  /** `GET .../dataBoxEdgeDevices/{deviceName}/shares` (Shares_ListByDataBoxEdgeDevice). */
  sharesListByDataBoxEdgeDevice(params: DeviceParams): Promise<ListResult<Share>> {
    return this.request("GET", `${DEVICES}/{deviceName}/shares`, params, {});
  }

  /** `DELETE .../dataBoxEdgeDevices/{deviceName}/shares/{name}` (Shares_Delete). */
  async sharesDelete(params: NamedDeviceParams): Promise<void> {
    await this.request("DELETE", `${DEVICES}/{deviceName}/shares/{name}`, params, {});
  }

  /** `GET .../dataBoxEdgeDevices/{deviceName}/shares/{name}` (Shares_Get). */
  sharesGet(params: NamedDeviceParams): Promise<Share> {
    return this.request("GET", `${DEVICES}/{deviceName}/shares/{name}`, params, {});
  }

  /** `PUT .../dataBoxEdgeDevices/{deviceName}/shares/{name}` (Shares_CreateOrUpdate). */
  sharesCreateOrUpdate(params: NamedDeviceParams & { body: Share }): Promise<Share> {
    return this.request("PUT", `${DEVICES}/{deviceName}/shares/{name}`, params, {}, params.body);
  }

  /** `POST .../dataBoxEdgeDevices/{deviceName}/shares/{name}/refresh` (Shares_Refresh). */
  async sharesRefresh(params: NamedDeviceParams): Promise<void> {
    await this.request("POST", `${DEVICES}/{deviceName}/shares/{name}/refresh`, params, {});
  }

  /** `GET .../dataBoxEdgeDevices/{deviceName}/storageAccountCredentials` (StorageAccountCredentials_ListByDataBoxEdgeDevice). */
  storageAccountCredentialsListByDataBoxEdgeDevice(
    params: DeviceParams
  ): Promise<ListResult<StorageAccountCredential>> {
    return this.request("GET", `${DEVICES}/{deviceName}/storageAccountCredentials`, params, {});
  }

  /** `DELETE .../dataBoxEdgeDevices/{deviceName}/storageAccountCredentials/{name}` (StorageAccountCredentials_Delete). */
  async storageAccountCredentialsDelete(params: NamedDeviceParams): Promise<void> {
    await this.request("DELETE", `${DEVICES}/{deviceName}/storageAccountCredentials/{name}`, params, {});
  }

  /** `GET .../dataBoxEdgeDevices/{deviceName}/storageAccountCredentials/{name}` (StorageAccountCredentials_Get). */
  storageAccountCredentialsGet(params: NamedDeviceParams): Promise<StorageAccountCredential> {
    return this.request("GET", `${DEVICES}/{deviceName}/storageAccountCredentials/{name}`, params, {});
  }

  /** `PUT .../dataBoxEdgeDevices/{deviceName}/storageAccountCredentials/{name}` (StorageAccountCredentials_CreateOrUpdate). */
  storageAccountCredentialsCreateOrUpdate(
    params: NamedDeviceParams & { body: StorageAccountCredential }
  ): Promise<StorageAccountCredential> {
    return this.request(
      "PUT",
      `${DEVICES}/{deviceName}/storageAccountCredentials/{name}`,
      params,
      {},
      params.body
    );
  }

  /** `GET .../dataBoxEdgeDevices/{deviceName}/storageAccounts` (StorageAccounts_ListByDataBoxEdgeDevice). */
  storageAccountsListByDataBoxEdgeDevice(params: DeviceParams): Promise<ListResult<StorageAccount>> {
    return this.request("GET", `${DEVICES}/{deviceName}/storageAccounts`, params, {});
  }

  /** `DELETE .../dataBoxEdgeDevices/{deviceName}/storageAccounts/{storageAccountName}` (StorageAccounts_Delete). */
  async storageAccountsDelete(params: StorageAccountParams): Promise<void> {
    await this.request("DELETE", `${DEVICES}/{deviceName}/storageAccounts/{storageAccountName}`, params, {});
  }

  /** `GET .../dataBoxEdgeDevices/{deviceName}/storageAccounts/{storageAccountName}` (StorageAccounts_Get). */
  storageAccountsGet(params: StorageAccountParams): Promise<StorageAccount> {
    return this.request("GET", `${DEVICES}/{deviceName}/storageAccounts/{storageAccountName}`, params, {});
  }

  /** `PUT .../dataBoxEdgeDevices/{deviceName}/storageAccounts/{storageAccountName}` (StorageAccounts_CreateOrUpdate). */
  storageAccountsCreateOrUpdate(
    params: StorageAccountParams & { body: StorageAccount }
  ): Promise<StorageAccount> {
    return this.request(
      "PUT",
      `${DEVICES}/{deviceName}/storageAccounts/{storageAccountName}`,
      params,
      {},
      params.body
    );
  }

  /** `GET .../storageAccounts/{storageAccountName}/containers` (Containers_ListByStorageAccount). */
  containersListByStorageAccount(params: StorageAccountParams): Promise<ListResult<Container>> {
    return this.request(
      "GET",
      `${DEVICES}/{deviceName}/storageAccounts/{storageAccountName}/containers`,
      params,
      {}
    );
  }

  /** `DELETE .../storageAccounts/{storageAccountName}/containers/{containerName}` (Containers_Delete). */
  async containersDelete(params: ContainerParams): Promise<void> {
    await this.request(
      "DELETE",
      `${DEVICES}/{deviceName}/storageAccounts/{storageAccountName}/containers/{containerName}`,
      params,
      {}
    );
  }

  /** `GET .../storageAccounts/{storageAccountName}/containers/{containerName}` (Containers_Get). */
  containersGet(params: ContainerParams): Promise<Container> {
    return this.request(
      "GET",
      `${DEVICES}/{deviceName}/storageAccounts/{storageAccountName}/containers/{containerName}`,
      params,
      {}
    );
  }

  /** `PUT .../storageAccounts/{storageAccountName}/containers/{containerName}` (Containers_CreateOrUpdate). */
  containersCreateOrUpdate(params: ContainerParams & { body: Container }): Promise<Container> {
    return this.request(
      "PUT",
      `${DEVICES}/{deviceName}/storageAccounts/{storageAccountName}/containers/{containerName}`,
      params,
      {},
      params.body
    );
  }

  /** `POST .../storageAccounts/{storageAccountName}/containers/{containerName}/refresh` (Containers_Refresh). */
  async containersRefresh(params: ContainerParams): Promise<void> {
    await this.request(
      "POST",
      `${DEVICES}/{deviceName}/storageAccounts/{storageAccountName}/containers/{containerName}/refresh`,
      params,
      {}
    );
  }

  /** `GET .../dataBoxEdgeDevices/{deviceName}/triggers` (Triggers_ListByDataBoxEdgeDevice). */
  triggersListByDataBoxEdgeDevice(
    params: DeviceParams & FilterListOptions
  ): Promise<ListResult<Trigger>> {
    return this.request("GET", `${DEVICES}/{deviceName}/triggers`, params, { $filter: params.filter });
  }

  /** `DELETE .../dataBoxEdgeDevices/{deviceName}/triggers/{name}` (Triggers_Delete). */
  async triggersDelete(params: NamedDeviceParams): Promise<void> {
    await this.request("DELETE", `${DEVICES}/{deviceName}/triggers/{name}`, params, {});
  }

  /** `GET .../dataBoxEdgeDevices/{deviceName}/triggers/{name}` (Triggers_Get). */
  triggersGet(params: NamedDeviceParams): Promise<Trigger> {
    return this.request("GET", `${DEVICES}/{deviceName}/triggers/{name}`, params, {});
  }

  /** `PUT .../dataBoxEdgeDevices/{deviceName}/triggers/{name}` (Triggers_CreateOrUpdate). */
  triggersCreateOrUpdate(params: NamedDeviceParams & { body: Trigger }): Promise<Trigger> {
    return this.request("PUT", `${DEVICES}/{deviceName}/triggers/{name}`, params, {}, params.body);
  }

  /** `GET .../dataBoxEdgeDevices/{deviceName}/users` (Users_ListByDataBoxEdgeDevice). */
  usersListByDataBoxEdgeDevice(params: DeviceParams & FilterListOptions): Promise<ListResult<User>> {
    return this.request("GET", `${DEVICES}/{deviceName}/users`, params, { $filter: params.filter });
  }

  /** `DELETE .../dataBoxEdgeDevices/{deviceName}/users/{name}` (Users_Delete). */
  async usersDelete(params: NamedDeviceParams): Promise<void> {
    await this.request("DELETE", `${DEVICES}/{deviceName}/users/{name}`, params, {});
  }

  /** `GET .../dataBoxEdgeDevices/{deviceName}/users/{name}` (Users_Get). */
  usersGet(params: NamedDeviceParams): Promise<User> {
    return this.request("GET", `${DEVICES}/{deviceName}/users/{name}`, params, {});
  }

  /** `PUT .../dataBoxEdgeDevices/{deviceName}/users/{name}` (Users_CreateOrUpdate). */
  usersCreateOrUpdate(params: NamedDeviceParams & { body: User }): Promise<User> {
    return this.request("PUT", `${DEVICES}/{deviceName}/users/{name}`, params, {}, params.body);
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    params: PathParams,
    query: Record<string, QueryValue>,
    body?: unknown
  ): Promise<T> {
    const path = this.resolvePath(pathTemplate, params);
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      params.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.bearerToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.bearerToken)}`);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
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
        params.signal?.removeEventListener("abort", forwardAbort);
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
