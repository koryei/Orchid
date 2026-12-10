/**
 * Zero-dependency TypeScript SDK for the Azure Data Box Edge management API
 * (`apisguru-apis-azure.com-databoxedge-2019-08-01-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`. No runtime npm dependency of any kind is imported here.
 * Credentials are never stored by the SDK: callers pass a bearer token,
 * custom headers, or an OAuth token provider per client instance.
 *
 * The 59 OpenAPI operations are described by one compact route table that
 * drives both the exported `SDK_ENDPOINTS` manifest and the generated typed
 * methods, keeping the minified bundle far below the 5 KB gzipped budget.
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
  /** Single-flight OAuth token provider; concurrent callers share one refresh. */
  tokenProvider?: () => Promise<string>;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504, 401 refreshes and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound for any single backoff delay in milliseconds (default 2000). */
  maxDelayMs?: number;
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

/** Union of every path/query parameter the API templates can reference. */
export interface PathParams extends RequestOptions {
  subscriptionId?: string;
  resourceGroupName?: string;
  deviceName?: string;
  name?: string;
  storageAccountName?: string;
  containerName?: string;
  expand?: string;
  filter?: string;
  body?: unknown;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-08-01";
const RETRYABLE = new Set<number>([429, 502, 503, 504]);
const DEVICES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices";

/**
 * Compact route table: `[method, path, operationId]`.
 * A path starting with `~` is relative to {@link DEVICES}; anything else is absolute.
 */
type Route = readonly [method: string, path: string, operationId: string];

const ROUTES: readonly Route[] = [
  ["GET", "/providers/Microsoft.DataBoxEdge/operations", "Operations_List"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices", "Devices_ListBySubscription"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.DataBoxEdge/skus", "Skus_List"],
  ["GET", "~", "Devices_ListByResourceGroup"],
  ["DELETE", "~/{deviceName}", "Devices_Delete"],
  ["GET", "~/{deviceName}", "Devices_Get"],
  ["PATCH", "~/{deviceName}", "Devices_Update"],
  ["PUT", "~/{deviceName}", "Devices_CreateOrUpdate"],
  ["GET", "~/{deviceName}/alerts", "Alerts_ListByDataBoxEdgeDevice"],
  ["GET", "~/{deviceName}/alerts/{name}", "Alerts_Get"],
  ["GET", "~/{deviceName}/bandwidthSchedules", "BandwidthSchedules_ListByDataBoxEdgeDevice"],
  ["DELETE", "~/{deviceName}/bandwidthSchedules/{name}", "BandwidthSchedules_Delete"],
  ["GET", "~/{deviceName}/bandwidthSchedules/{name}", "BandwidthSchedules_Get"],
  ["PUT", "~/{deviceName}/bandwidthSchedules/{name}", "BandwidthSchedules_CreateOrUpdate"],
  ["POST", "~/{deviceName}/downloadUpdates", "Devices_DownloadUpdates"],
  ["POST", "~/{deviceName}/getExtendedInformation", "Devices_GetExtendedInformation"],
  ["POST", "~/{deviceName}/installUpdates", "Devices_InstallUpdates"],
  ["GET", "~/{deviceName}/jobs/{name}", "Jobs_Get"],
  ["GET", "~/{deviceName}/networkSettings/default", "Devices_GetNetworkSettings"],
  ["GET", "~/{deviceName}/nodes", "Nodes_ListByDataBoxEdgeDevice"],
  ["GET", "~/{deviceName}/operationsStatus/{name}", "OperationsStatus_Get"],
  ["GET", "~/{deviceName}/orders", "Orders_ListByDataBoxEdgeDevice"],
  ["DELETE", "~/{deviceName}/orders/default", "Orders_Delete"],
  ["GET", "~/{deviceName}/orders/default", "Orders_Get"],
  ["PUT", "~/{deviceName}/orders/default", "Orders_CreateOrUpdate"],
  ["GET", "~/{deviceName}/roles", "Roles_ListByDataBoxEdgeDevice"],
  ["DELETE", "~/{deviceName}/roles/{name}", "Roles_Delete"],
  ["GET", "~/{deviceName}/roles/{name}", "Roles_Get"],
  ["PUT", "~/{deviceName}/roles/{name}", "Roles_CreateOrUpdate"],
  ["POST", "~/{deviceName}/scanForUpdates", "Devices_ScanForUpdates"],
  ["POST", "~/{deviceName}/securitySettings/default/update", "Devices_CreateOrUpdateSecuritySettings"],
  ["GET", "~/{deviceName}/shares", "Shares_ListByDataBoxEdgeDevice"],
  ["DELETE", "~/{deviceName}/shares/{name}", "Shares_Delete"],
  ["GET", "~/{deviceName}/shares/{name}", "Shares_Get"],
  ["PUT", "~/{deviceName}/shares/{name}", "Shares_CreateOrUpdate"],
  ["POST", "~/{deviceName}/shares/{name}/refresh", "Shares_Refresh"],
  ["GET", "~/{deviceName}/storageAccountCredentials", "StorageAccountCredentials_ListByDataBoxEdgeDevice"],
  ["DELETE", "~/{deviceName}/storageAccountCredentials/{name}", "StorageAccountCredentials_Delete"],
  ["GET", "~/{deviceName}/storageAccountCredentials/{name}", "StorageAccountCredentials_Get"],
  ["PUT", "~/{deviceName}/storageAccountCredentials/{name}", "StorageAccountCredentials_CreateOrUpdate"],
  ["GET", "~/{deviceName}/storageAccounts", "StorageAccounts_ListByDataBoxEdgeDevice"],
  ["DELETE", "~/{deviceName}/storageAccounts/{storageAccountName}", "StorageAccounts_Delete"],
  ["GET", "~/{deviceName}/storageAccounts/{storageAccountName}", "StorageAccounts_Get"],
  ["PUT", "~/{deviceName}/storageAccounts/{storageAccountName}", "StorageAccounts_CreateOrUpdate"],
  ["GET", "~/{deviceName}/storageAccounts/{storageAccountName}/containers", "Containers_ListByStorageAccount"],
  ["DELETE", "~/{deviceName}/storageAccounts/{storageAccountName}/containers/{containerName}", "Containers_Delete"],
  ["GET", "~/{deviceName}/storageAccounts/{storageAccountName}/containers/{containerName}", "Containers_Get"],
  ["PUT", "~/{deviceName}/storageAccounts/{storageAccountName}/containers/{containerName}", "Containers_CreateOrUpdate"],
  ["POST", "~/{deviceName}/storageAccounts/{storageAccountName}/containers/{containerName}/refresh", "Containers_Refresh"],
  ["GET", "~/{deviceName}/triggers", "Triggers_ListByDataBoxEdgeDevice"],
  ["DELETE", "~/{deviceName}/triggers/{name}", "Triggers_Delete"],
  ["GET", "~/{deviceName}/triggers/{name}", "Triggers_Get"],
  ["PUT", "~/{deviceName}/triggers/{name}", "Triggers_CreateOrUpdate"],
  ["GET", "~/{deviceName}/updateSummary/default", "Devices_GetUpdateSummary"],
  ["POST", "~/{deviceName}/uploadCertificate", "Devices_UploadCertificate"],
  ["GET", "~/{deviceName}/users", "Users_ListByDataBoxEdgeDevice"],
  ["DELETE", "~/{deviceName}/users/{name}", "Users_Delete"],
  ["GET", "~/{deviceName}/users/{name}", "Users_Get"],
  ["PUT", "~/{deviceName}/users/{name}", "Users_CreateOrUpdate"],
];

/** Expand a table path into the absolute OpenAPI path it addresses. */
function routePath(path: string): string {
  return path.charAt(0) === "~" ? DEVICES + path.slice(1) : path;
}

/**
 * `BandwidthSchedules_CreateOrUpdate` -> `bandwidthSchedulesCreateOrUpdate`.
 * Only the very first character is lowercased so camelCase segments survive.
 */
function methodName(operationId: string): string {
  const parts = operationId.split("_");
  return parts
    .map((part, index) => {
      if (index === 0) {
        return part.charAt(0).toLowerCase() + part.slice(1);
      }
      return part.charAt(0).toUpperCase() + part.slice(1);
    })
    .join("");
}

/** 100% of the (METHOD, path) pairs defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path: routePath(path),
  operationId,
}));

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
 * Credentials are supplied by the caller (bearer token, headers or an OAuth
 * token provider) and are never persisted, logged or sent to any origin other
 * than the base URL. Concurrent 401 responses share a single token refresh.
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly resourceGroupName: string | undefined;
  private bearerToken: string | undefined;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly fetchFn: FetchLike;
  private inFlightToken: Promise<string> | null = null;
  private tokenRefreshes = 0;

  static {
    const proto = OrchidClient.prototype as unknown as Record<
      string,
      (params?: PathParams) => Promise<unknown>
    >;
    for (const [method, path, operationId] of ROUTES) {
      proto[methodName(operationId)] = function (
        this: OrchidClient,
        params: PathParams = {}
      ): Promise<unknown> {
        return this.send(method, routePath(path), params);
      };
    }
  }

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.resourceGroupName = options.resourceGroupName;
    this.bearerToken = options.bearerToken;
    this.tokenProvider = options.tokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Number of times the OAuth token provider has actually been invoked. */
  get refreshCount(): number {
    return this.tokenRefreshes;
  }

  /**
   * Single-flight token refresh: every concurrent caller awaits the same
   * in-flight promise, so N parallel 401s trigger exactly one provider call.
   */
  private refreshToken(): Promise<string> {
    if (this.inFlightToken !== null) {
      return this.inFlightToken;
    }
    const provider = this.tokenProvider;
    if (provider === undefined) {
      return Promise.reject(new ApiError("No token provider configured", 401, undefined));
    }
    this.tokenRefreshes += 1;
    const pending = provider().then(
      (token) => {
        this.bearerToken = token;
        this.inFlightToken = null;
        return token;
      },
      (error: unknown) => {
        this.inFlightToken = null;
        throw error;
      }
    );
    this.inFlightToken = pending;
    return pending;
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

  /**
   * Execute one OpenAPI operation: resolve the path, add the `api-version`,
   * forward `$expand`/`$filter`/body, and retry transient failures.
   */
  async send(method: string, pathTemplate: string, params: PathParams = {}): Promise<unknown> {
    const path = this.resolvePath(pathTemplate, params);
    const url = this.buildUrl(path, {
      $expand: params.expand,
      $filter: params.filter,
      "api-version": this.apiVersion,
    });
    const body = params.body;

    for (let attempt = 0; ; attempt += 1) {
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
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed;
        }
        if (response.status === 401 && this.tokenProvider !== undefined && attempt < this.maxRetries) {
          await this.refreshToken();
          continue;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (params.signal?.aborted === true) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.backoff(attempt));
      } finally {
        clearTimeout(timer);
        params.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private backoff(attempt: number): number {
    return Math.min(this.baseDelayMs * 2 ** attempt, this.maxDelayMs);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, this.maxDelayMs);
    }
    return this.backoff(attempt);
  }
}

/**
 * Typed surface of {@link OrchidClient}: one method per OpenAPI operation,
 * generated at runtime from the route table and declared here for editors.
 */
export interface OrchidClient {
  /** `GET /providers/Microsoft.DataBoxEdge/operations` (Operations_List). */
  operationsList(options?: RequestOptions): Promise<ListResult<Operation>>;
  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices` (Devices_ListBySubscription). */
  devicesListBySubscription(
    params?: SubscriptionParams & ExpandListOptions
  ): Promise<ListResult<DataBoxEdgeDevice>>;
  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.DataBoxEdge/skus` (Skus_List). */
  skusList(params?: SubscriptionParams & FilterListOptions): Promise<ListResult<SkuInformation>>;
  /** `GET .../dataBoxEdgeDevices` (Devices_ListByResourceGroup). */
  devicesListByResourceGroup(
    params?: ResourceGroupParams & ExpandListOptions
  ): Promise<ListResult<DataBoxEdgeDevice>>;
  /** `DELETE .../dataBoxEdgeDevices/{deviceName}` (Devices_Delete). */
  devicesDelete(params: DeviceParams): Promise<void>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}` (Devices_Get). */
  devicesGet(params: DeviceParams): Promise<DataBoxEdgeDevice>;
  /** `PATCH .../dataBoxEdgeDevices/{deviceName}` (Devices_Update). */
  devicesUpdate(params: DeviceParams & { body: DataBoxEdgeDevicePatch }): Promise<DataBoxEdgeDevice>;
  /** `PUT .../dataBoxEdgeDevices/{deviceName}` (Devices_CreateOrUpdate). */
  devicesCreateOrUpdate(params: DeviceParams & { body: DataBoxEdgeDevice }): Promise<DataBoxEdgeDevice>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/alerts` (Alerts_ListByDataBoxEdgeDevice). */
  alertsListByDataBoxEdgeDevice(params: DeviceParams): Promise<ListResult<Alert>>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/alerts/{name}` (Alerts_Get). */
  alertsGet(params: NamedDeviceParams): Promise<Alert>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/bandwidthSchedules` (BandwidthSchedules_ListByDataBoxEdgeDevice). */
  bandwidthSchedulesListByDataBoxEdgeDevice(params: DeviceParams): Promise<ListResult<BandwidthSchedule>>;
  /** `DELETE .../dataBoxEdgeDevices/{deviceName}/bandwidthSchedules/{name}` (BandwidthSchedules_Delete). */
  bandwidthSchedulesDelete(params: NamedDeviceParams): Promise<void>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/bandwidthSchedules/{name}` (BandwidthSchedules_Get). */
  bandwidthSchedulesGet(params: NamedDeviceParams): Promise<BandwidthSchedule>;
  /** `PUT .../dataBoxEdgeDevices/{deviceName}/bandwidthSchedules/{name}` (BandwidthSchedules_CreateOrUpdate). */
  bandwidthSchedulesCreateOrUpdate(
    params: NamedDeviceParams & { body: BandwidthSchedule }
  ): Promise<BandwidthSchedule>;
  /** `POST .../dataBoxEdgeDevices/{deviceName}/downloadUpdates` (Devices_DownloadUpdates). */
  devicesDownloadUpdates(params: DeviceParams): Promise<void>;
  /** `POST .../dataBoxEdgeDevices/{deviceName}/getExtendedInformation` (Devices_GetExtendedInformation). */
  devicesGetExtendedInformation(params: DeviceParams): Promise<DataBoxEdgeDeviceExtendedInfo>;
  /** `POST .../dataBoxEdgeDevices/{deviceName}/installUpdates` (Devices_InstallUpdates). */
  devicesInstallUpdates(params: DeviceParams): Promise<void>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/jobs/{name}` (Jobs_Get). */
  jobsGet(params: NamedDeviceParams): Promise<Job>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/networkSettings/default` (Devices_GetNetworkSettings). */
  devicesGetNetworkSettings(params: DeviceParams): Promise<NetworkSettings>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/nodes` (Nodes_ListByDataBoxEdgeDevice). */
  nodesListByDataBoxEdgeDevice(params: DeviceParams): Promise<ListResult<Node>>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/operationsStatus/{name}` (OperationsStatus_Get). */
  operationsStatusGet(params: NamedDeviceParams): Promise<Job>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/orders` (Orders_ListByDataBoxEdgeDevice). */
  ordersListByDataBoxEdgeDevice(params: DeviceParams): Promise<ListResult<Order>>;
  /** `DELETE .../dataBoxEdgeDevices/{deviceName}/orders/default` (Orders_Delete). */
  ordersDelete(params: DeviceParams): Promise<void>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/orders/default` (Orders_Get). */
  ordersGet(params: DeviceParams): Promise<Order>;
  /** `PUT .../dataBoxEdgeDevices/{deviceName}/orders/default` (Orders_CreateOrUpdate). */
  ordersCreateOrUpdate(params: DeviceParams & { body: Order }): Promise<Order>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/roles` (Roles_ListByDataBoxEdgeDevice). */
  rolesListByDataBoxEdgeDevice(params: DeviceParams): Promise<ListResult<Role>>;
  /** `DELETE .../dataBoxEdgeDevices/{deviceName}/roles/{name}` (Roles_Delete). */
  rolesDelete(params: NamedDeviceParams): Promise<void>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/roles/{name}` (Roles_Get). */
  rolesGet(params: NamedDeviceParams): Promise<Role>;
  /** `PUT .../dataBoxEdgeDevices/{deviceName}/roles/{name}` (Roles_CreateOrUpdate). */
  rolesCreateOrUpdate(params: NamedDeviceParams & { body: Role }): Promise<Role>;
  /** `POST .../dataBoxEdgeDevices/{deviceName}/scanForUpdates` (Devices_ScanForUpdates). */
  devicesScanForUpdates(params: DeviceParams): Promise<void>;
  /** `POST .../dataBoxEdgeDevices/{deviceName}/securitySettings/default/update` (Devices_CreateOrUpdateSecuritySettings). */
  devicesCreateOrUpdateSecuritySettings(params: DeviceParams & { body: SecuritySettings }): Promise<void>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/shares` (Shares_ListByDataBoxEdgeDevice). */
  sharesListByDataBoxEdgeDevice(params: DeviceParams): Promise<ListResult<Share>>;
  /** `DELETE .../dataBoxEdgeDevices/{deviceName}/shares/{name}` (Shares_Delete). */
  sharesDelete(params: NamedDeviceParams): Promise<void>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/shares/{name}` (Shares_Get). */
  sharesGet(params: NamedDeviceParams): Promise<Share>;
  /** `PUT .../dataBoxEdgeDevices/{deviceName}/shares/{name}` (Shares_CreateOrUpdate). */
  sharesCreateOrUpdate(params: NamedDeviceParams & { body: Share }): Promise<Share>;
  /** `POST .../dataBoxEdgeDevices/{deviceName}/shares/{name}/refresh` (Shares_Refresh). */
  sharesRefresh(params: NamedDeviceParams): Promise<void>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/storageAccountCredentials` (StorageAccountCredentials_ListByDataBoxEdgeDevice). */
  storageAccountCredentialsListByDataBoxEdgeDevice(
    params: DeviceParams
  ): Promise<ListResult<StorageAccountCredential>>;
  /** `DELETE .../dataBoxEdgeDevices/{deviceName}/storageAccountCredentials/{name}` (StorageAccountCredentials_Delete). */
  storageAccountCredentialsDelete(params: NamedDeviceParams): Promise<void>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/storageAccountCredentials/{name}` (StorageAccountCredentials_Get). */
  storageAccountCredentialsGet(params: NamedDeviceParams): Promise<StorageAccountCredential>;
  /** `PUT .../dataBoxEdgeDevices/{deviceName}/storageAccountCredentials/{name}` (StorageAccountCredentials_CreateOrUpdate). */
  storageAccountCredentialsCreateOrUpdate(
    params: NamedDeviceParams & { body: StorageAccountCredential }
  ): Promise<StorageAccountCredential>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/storageAccounts` (StorageAccounts_ListByDataBoxEdgeDevice). */
  storageAccountsListByDataBoxEdgeDevice(params: DeviceParams): Promise<ListResult<StorageAccount>>;
  /** `DELETE .../dataBoxEdgeDevices/{deviceName}/storageAccounts/{storageAccountName}` (StorageAccounts_Delete). */
  storageAccountsDelete(params: StorageAccountParams): Promise<void>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/storageAccounts/{storageAccountName}` (StorageAccounts_Get). */
  storageAccountsGet(params: StorageAccountParams): Promise<StorageAccount>;
  /** `PUT .../dataBoxEdgeDevices/{deviceName}/storageAccounts/{storageAccountName}` (StorageAccounts_CreateOrUpdate). */
  storageAccountsCreateOrUpdate(
    params: StorageAccountParams & { body: StorageAccount }
  ): Promise<StorageAccount>;
  /** `GET .../storageAccounts/{storageAccountName}/containers` (Containers_ListByStorageAccount). */
  containersListByStorageAccount(params: StorageAccountParams): Promise<ListResult<Container>>;
  /** `DELETE .../storageAccounts/{storageAccountName}/containers/{containerName}` (Containers_Delete). */
  containersDelete(params: ContainerParams): Promise<void>;
  /** `GET .../storageAccounts/{storageAccountName}/containers/{containerName}` (Containers_Get). */
  containersGet(params: ContainerParams): Promise<Container>;
  /** `PUT .../storageAccounts/{storageAccountName}/containers/{containerName}` (Containers_CreateOrUpdate). */
  containersCreateOrUpdate(params: ContainerParams & { body: Container }): Promise<Container>;
  /** `POST .../storageAccounts/{storageAccountName}/containers/{containerName}/refresh` (Containers_Refresh). */
  containersRefresh(params: ContainerParams): Promise<void>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/triggers` (Triggers_ListByDataBoxEdgeDevice). */
  triggersListByDataBoxEdgeDevice(
    params: DeviceParams & FilterListOptions
  ): Promise<ListResult<Trigger>>;
  /** `DELETE .../dataBoxEdgeDevices/{deviceName}/triggers/{name}` (Triggers_Delete). */
  triggersDelete(params: NamedDeviceParams): Promise<void>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/triggers/{name}` (Triggers_Get). */
  triggersGet(params: NamedDeviceParams): Promise<Trigger>;
  /** `PUT .../dataBoxEdgeDevices/{deviceName}/triggers/{name}` (Triggers_CreateOrUpdate). */
  triggersCreateOrUpdate(params: NamedDeviceParams & { body: Trigger }): Promise<Trigger>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/updateSummary/default` (Devices_GetUpdateSummary). */
  devicesGetUpdateSummary(params: DeviceParams): Promise<UpdateSummary>;
  /** `POST .../dataBoxEdgeDevices/{deviceName}/uploadCertificate` (Devices_UploadCertificate). */
  devicesUploadCertificate(
    params: DeviceParams & { body: UploadCertificateRequest }
  ): Promise<UploadCertificateResponse>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/users` (Users_ListByDataBoxEdgeDevice). */
  usersListByDataBoxEdgeDevice(params: DeviceParams & FilterListOptions): Promise<ListResult<User>>;
  /** `DELETE .../dataBoxEdgeDevices/{deviceName}/users/{name}` (Users_Delete). */
  usersDelete(params: NamedDeviceParams): Promise<void>;
  /** `GET .../dataBoxEdgeDevices/{deviceName}/users/{name}` (Users_Get). */
  usersGet(params: NamedDeviceParams): Promise<User>;
  /** `PUT .../dataBoxEdgeDevices/{deviceName}/users/{name}` (Users_CreateOrUpdate). */
  usersCreateOrUpdate(params: NamedDeviceParams & { body: User }): Promise<User>;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
