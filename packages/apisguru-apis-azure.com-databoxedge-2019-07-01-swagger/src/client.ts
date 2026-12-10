/**
 * Zero-dependency TypeScript SDK for the Azure Data Box Edge / Data Box Gateway
 * management API (`Microsoft.DataBoxEdge`, api-version `2019-07-01`).
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const OPERATIONS = "/providers/Microsoft.DataBoxEdge/operations";
const SUBSCRIPTION_DEVICES =
  "/subscriptions/{subscriptionId}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices";
const DEVICES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices";
const DEVICE = `${DEVICES}/{deviceName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: OPERATIONS, operationId: "Operations_List" },
  { method: "GET", path: SUBSCRIPTION_DEVICES, operationId: "Devices_ListBySubscription" },
  { method: "GET", path: DEVICES, operationId: "Devices_ListByResourceGroup" },
  { method: "DELETE", path: DEVICE, operationId: "Devices_Delete" },
  { method: "GET", path: DEVICE, operationId: "Devices_Get" },
  { method: "PATCH", path: DEVICE, operationId: "Devices_Update" },
  { method: "PUT", path: DEVICE, operationId: "Devices_CreateOrUpdate" },
  { method: "GET", path: `${DEVICE}/alerts`, operationId: "Alerts_ListByDataBoxEdgeDevice" },
  { method: "GET", path: `${DEVICE}/alerts/{name}`, operationId: "Alerts_Get" },
  {
    method: "GET",
    path: `${DEVICE}/bandwidthSchedules`,
    operationId: "BandwidthSchedules_ListByDataBoxEdgeDevice",
  },
  { method: "DELETE", path: `${DEVICE}/bandwidthSchedules/{name}`, operationId: "BandwidthSchedules_Delete" },
  { method: "GET", path: `${DEVICE}/bandwidthSchedules/{name}`, operationId: "BandwidthSchedules_Get" },
  {
    method: "PUT",
    path: `${DEVICE}/bandwidthSchedules/{name}`,
    operationId: "BandwidthSchedules_CreateOrUpdate",
  },
  { method: "POST", path: `${DEVICE}/downloadUpdates`, operationId: "Devices_DownloadUpdates" },
  { method: "POST", path: `${DEVICE}/getExtendedInformation`, operationId: "Devices_GetExtendedInformation" },
  { method: "POST", path: `${DEVICE}/installUpdates`, operationId: "Devices_InstallUpdates" },
  { method: "GET", path: `${DEVICE}/jobs/{name}`, operationId: "Jobs_Get" },
  { method: "GET", path: `${DEVICE}/networkSettings/default`, operationId: "Devices_GetNetworkSettings" },
  { method: "GET", path: `${DEVICE}/nodes`, operationId: "Nodes_ListByDataBoxEdgeDevice" },
  { method: "GET", path: `${DEVICE}/operationsStatus/{name}`, operationId: "OperationsStatus_Get" },
  { method: "GET", path: `${DEVICE}/orders`, operationId: "Orders_ListByDataBoxEdgeDevice" },
  { method: "DELETE", path: `${DEVICE}/orders/default`, operationId: "Orders_Delete" },
  { method: "GET", path: `${DEVICE}/orders/default`, operationId: "Orders_Get" },
  { method: "PUT", path: `${DEVICE}/orders/default`, operationId: "Orders_CreateOrUpdate" },
  { method: "GET", path: `${DEVICE}/roles`, operationId: "Roles_ListByDataBoxEdgeDevice" },
  { method: "DELETE", path: `${DEVICE}/roles/{name}`, operationId: "Roles_Delete" },
  { method: "GET", path: `${DEVICE}/roles/{name}`, operationId: "Roles_Get" },
  { method: "PUT", path: `${DEVICE}/roles/{name}`, operationId: "Roles_CreateOrUpdate" },
  { method: "POST", path: `${DEVICE}/scanForUpdates`, operationId: "Devices_ScanForUpdates" },
  {
    method: "POST",
    path: `${DEVICE}/securitySettings/default/update`,
    operationId: "Devices_CreateOrUpdateSecuritySettings",
  },
  { method: "GET", path: `${DEVICE}/shares`, operationId: "Shares_ListByDataBoxEdgeDevice" },
  { method: "DELETE", path: `${DEVICE}/shares/{name}`, operationId: "Shares_Delete" },
  { method: "GET", path: `${DEVICE}/shares/{name}`, operationId: "Shares_Get" },
  { method: "PUT", path: `${DEVICE}/shares/{name}`, operationId: "Shares_CreateOrUpdate" },
  { method: "POST", path: `${DEVICE}/shares/{name}/refresh`, operationId: "Shares_Refresh" },
  {
    method: "GET",
    path: `${DEVICE}/storageAccountCredentials`,
    operationId: "StorageAccountCredentials_ListByDataBoxEdgeDevice",
  },
  {
    method: "DELETE",
    path: `${DEVICE}/storageAccountCredentials/{name}`,
    operationId: "StorageAccountCredentials_Delete",
  },
  {
    method: "GET",
    path: `${DEVICE}/storageAccountCredentials/{name}`,
    operationId: "StorageAccountCredentials_Get",
  },
  {
    method: "PUT",
    path: `${DEVICE}/storageAccountCredentials/{name}`,
    operationId: "StorageAccountCredentials_CreateOrUpdate",
  },
  { method: "GET", path: `${DEVICE}/triggers`, operationId: "Triggers_ListByDataBoxEdgeDevice" },
  { method: "DELETE", path: `${DEVICE}/triggers/{name}`, operationId: "Triggers_Delete" },
  { method: "GET", path: `${DEVICE}/triggers/{name}`, operationId: "Triggers_Get" },
  { method: "PUT", path: `${DEVICE}/triggers/{name}`, operationId: "Triggers_CreateOrUpdate" },
  { method: "GET", path: `${DEVICE}/updateSummary/default`, operationId: "Devices_GetUpdateSummary" },
  { method: "POST", path: `${DEVICE}/uploadCertificate`, operationId: "Devices_UploadCertificate" },
  { method: "GET", path: `${DEVICE}/users`, operationId: "Users_ListByDataBoxEdgeDevice" },
  { method: "DELETE", path: `${DEVICE}/users/{name}`, operationId: "Users_Delete" },
  { method: "GET", path: `${DEVICE}/users/{name}`, operationId: "Users_Get" },
  { method: "PUT", path: `${DEVICE}/users/{name}`, operationId: "Users_CreateOrUpdate" },
];

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A JSON object sent as a request body. */
export type JsonObject = Readonly<Record<string, unknown>>;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server declared by the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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

/** Common optional API-version override accepted by every operation. */
export interface ApiVersionParam {
  readonly apiVersion?: string;
}

/** Path parameters shared by subscription-scoped operations. */
export interface SubscriptionParams extends ApiVersionParam {
  readonly subscriptionId: string;
}

/** Path parameters shared by resource-group-scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

/** Path parameters shared by device-scoped operations. */
export interface DeviceParams extends ResourceGroupParams {
  readonly deviceName: string;
}

/** Path parameters shared by device-scoped operations addressing a child resource. */
export interface NamedDeviceParams extends DeviceParams {
  readonly name: string;
}

/** Optional `$expand` / `$skipToken` query parameter of list operations. */
export interface ExpandParam {
  readonly expand?: string;
}

/** A request body carried by one operation. */
export interface BodyParam {
  readonly body: JsonObject;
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
const DEFAULT_API_VERSION = "2019-07-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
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
 * Typed client for the Azure Data Box Edge / gateway management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const devices = await client.devicesListByResourceGroup({ subscriptionId, resourceGroupName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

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

  private devicePath(params: DeviceParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/${encodeSegment(params.deviceName, "deviceName")}`
    );
  }

  private childPath(params: NamedDeviceParams, collection: string): string {
    return `${this.devicePath(params)}/${collection}/${encodeSegment(params.name, "name")}`;
  }

  private async invoke<T>(
    method: string,
    path: string,
    params: ApiVersionParam,
    options: RequestOptions,
    body?: unknown,
    expand?: string
  ): Promise<T> {
    return this.request<T>(
      method,
      path,
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: expand },
      body,
      options
    );
  }

  /** `GET /providers/Microsoft.DataBoxEdge/operations` — list supported operations. */
  async operationsList(params: ApiVersionParam = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.invoke<unknown>("GET", OPERATIONS, params, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/.../dataBoxEdgeDevices` — list devices in a subscription. */
  async devicesListBySubscription(
    params: SubscriptionParams & ExpandParam,
    options: RequestOptions = {}
  ): Promise<unknown> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      "/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices";
    return this.invoke<unknown>("GET", path, params, options, undefined, params.expand);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/.../dataBoxEdgeDevices` — list devices in a group. */
  async devicesListByResourceGroup(
    params: ResourceGroupParams & ExpandParam,
    options: RequestOptions = {}
  ): Promise<unknown> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices";
    return this.invoke<unknown>("GET", path, params, options, undefined, params.expand);
  }

  /** `DELETE .../dataBoxEdgeDevices/{deviceName}` — delete a device. */
  async devicesDelete(params: DeviceParams, options: RequestOptions = {}): Promise<unknown> {
    return this.invoke<unknown>("DELETE", this.devicePath(params), params, options);
  }

  /** `GET .../dataBoxEdgeDevices/{deviceName}` — get a device. */
  async devicesGet(params: DeviceParams, options: RequestOptions = {}): Promise<unknown> {
    return this.invoke<unknown>("GET", this.devicePath(params), params, options);
  }

  /** `PATCH .../dataBoxEdgeDevices/{deviceName}` — update device tags. */
  async devicesUpdate(params: DeviceParams & BodyParam, options: RequestOptions = {}): Promise<unknown> {
    return this.invoke<unknown>("PATCH", this.devicePath(params), params, options, params.body);
  }

  /** `PUT .../dataBoxEdgeDevices/{deviceName}` — create or update a device. */
  async devicesCreateOrUpdate(
    params: DeviceParams & BodyParam,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.invoke<unknown>("PUT", this.devicePath(params), params, options, params.body);
  }

  /** `GET .../dataBoxEdgeDevices/{deviceName}/alerts` — list device alerts. */
  async alertsListByDataBoxEdgeDevice(params: DeviceParams, options: RequestOptions = {}): Promise<unknown> {
    return this.invoke<unknown>("GET", `${this.devicePath(params)}/alerts`, params, options);
  }

  /** `GET .../dataBoxEdgeDevices/{deviceName}/alerts/{name}` — get one alert. */
  async alertsGet(params: NamedDeviceParams, options: RequestOptions = {}): Promise<unknown> {
    return this.invoke<unknown>("GET", this.childPath(params, "alerts"), params, options);
  }

  /** `GET .../dataBoxEdgeDevices/{deviceName}/bandwidthSchedules` — list bandwidth schedules. */
  async bandwidthSchedulesListByDataBoxEdgeDevice(
    params: DeviceParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.invoke<unknown>("GET", `${this.devicePath(params)}/bandwidthSchedules`, params, options);
  }

  /** `DELETE .../bandwidthSchedules/{name}` — delete a bandwidth schedule. */
  async bandwidthSchedulesDelete(params: NamedDeviceParams, options: RequestOptions = {}): Promise<unknown> {
    return this.invoke<unknown>("DELETE", this.childPath(params, "bandwidthSchedules"), params, options);
  }

  /** `GET .../bandwidthSchedules/{name}` — get a bandwidth schedule. */
  async bandwidthSchedulesGet(params: NamedDeviceParams, options: RequestOptions = {}): Promise<unknown> {
    return this.invoke<unknown>("GET", this.childPath(params, "bandwidthSchedules"), params, options);
  }

  /** `PUT .../bandwidthSchedules/{name}` — create or update a bandwidth schedule. */
  async bandwidthSchedulesCreateOrUpdate(
    params: NamedDeviceParams & BodyParam,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.invoke<unknown>(
      "PUT",
      this.childPath(params, "bandwidthSchedules"),
      params,
      options,
      params.body
    );
  }

  /** `POST .../dataBoxEdgeDevices/{deviceName}/downloadUpdates` — download updates on the device. */
  async devicesDownloadUpdates(params: DeviceParams, options: RequestOptions = {}): Promise<unknown> {
    return this.invoke<unknown>("POST", `${this.devicePath(params)}/downloadUpdates`, params, options);
  }

  /** `POST .../dataBoxEdgeDevices/{deviceName}/getExtendedInformation` — extended device info. */
  async devicesGetExtendedInformation(params: DeviceParams, options: RequestOptions = {}): Promise<unknown> {
    return this.invoke<unknown>("POST", `${this.devicePath(params)}/getExtendedInformation`, params, options);
  }

  /** `POST .../dataBoxEdgeDevices/{deviceName}/installUpdates` — install updates on the device. */
  async devicesInstallUpdates(params: DeviceParams, options: RequestOptions = {}): Promise<unknown> {
    return this.invoke<unknown>("POST", `${this.devicePath(params)}/installUpdates`, params, options);
  }

  /** `GET .../dataBoxEdgeDevices/{deviceName}/jobs/{name}` — get a job. */
  async jobsGet(params: NamedDeviceParams, options: RequestOptions = {}): Promise<unknown> {
    return this.invoke<unknown>("GET", this.childPath(params, "jobs"), params, options);
  }

  /** `GET .../dataBoxEdgeDevices/{deviceName}/networkSettings/default` — network settings. */
  async devicesGetNetworkSettings(params: DeviceParams, options: RequestOptions = {}): Promise<unknown> {
    return this.invoke<unknown>("GET", `${this.devicePath(params)}/networkSettings/default`, params, options);
  }

  /** `GET .../dataBoxEdgeDevices/{deviceName}/nodes` — list nodes of the device. */
  async nodesListByDataBoxEdgeDevice(params: DeviceParams, options: RequestOptions = {}): Promise<unknown> {
    return this.invoke<unknown>("GET", `${this.devicePath(params)}/nodes`, params, options);
  }

  /** `GET .../dataBoxEdgeDevices/{deviceName}/operationsStatus/{name}` — operation status. */
  async operationsStatusGet(params: NamedDeviceParams, options: RequestOptions = {}): Promise<unknown> {
    return this.invoke<unknown>("GET", this.childPath(params, "operationsStatus"), params, options);
  }

  /** `GET .../dataBoxEdgeDevices/{deviceName}/orders` — list orders of the device. */
  async ordersListByDataBoxEdgeDevice(params: DeviceParams, options: RequestOptions = {}): Promise<unknown> {
    return this.invoke<unknown>("GET", `${this.devicePath(params)}/orders`, params, options);
  }

  /** `DELETE .../dataBoxEdgeDevices/{deviceName}/orders/default` — delete the order. */
  async ordersDelete(params: DeviceParams, options: RequestOptions = {}): Promise<unknown> {
    return this.invoke<unknown>("DELETE", `${this.devicePath(params)}/orders/default`, params, options);
  }

  /** `GET .../dataBoxEdgeDevices/{deviceName}/orders/default` — get the order. */
  async ordersGet(params: DeviceParams, options: RequestOptions = {}): Promise<unknown> {
    return this.invoke<unknown>("GET", `${this.devicePath(params)}/orders/default`, params, options);
  }

  /** `PUT .../dataBoxEdgeDevices/{deviceName}/orders/default` — create or update the order. */
  async ordersCreateOrUpdate(params: DeviceParams & BodyParam, options: RequestOptions = {}): Promise<unknown> {
    return this.invoke<unknown>(
      "PUT",
      `${this.devicePath(params)}/orders/default`,
      params,
      options,
      params.body
    );
  }

  /** `GET .../dataBoxEdgeDevices/{deviceName}/roles` — list roles of the device. */
  async rolesListByDataBoxEdgeDevice(params: DeviceParams, options: RequestOptions = {}): Promise<unknown> {
    return this.invoke<unknown>("GET", `${this.devicePath(params)}/roles`, params, options);
  }

  /** `DELETE .../roles/{name}` — delete a role. */
  async rolesDelete(params: NamedDeviceParams, options: RequestOptions = {}): Promise<unknown> {
    return this.invoke<unknown>("DELETE", this.childPath(params, "roles"), params, options);
  }

  /** `GET .../roles/{name}` — get a role. */
  async rolesGet(params: NamedDeviceParams, options: RequestOptions = {}): Promise<unknown> {
    return this.invoke<unknown>("GET", this.childPath(params, "roles"), params, options);
  }

  /** `PUT .../roles/{name}` — create or update a role. */
  async rolesCreateOrUpdate(
    params: NamedDeviceParams & BodyParam,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.invoke<unknown>("PUT", this.childPath(params, "roles"), params, options, params.body);
  }

  /** `POST .../dataBoxEdgeDevices/{deviceName}/scanForUpdates` — scan the device for updates. */
  async devicesScanForUpdates(params: DeviceParams, options: RequestOptions = {}): Promise<unknown> {
    return this.invoke<unknown>("POST", `${this.devicePath(params)}/scanForUpdates`, params, options);
  }

  /** `POST .../securitySettings/default/update` — update security settings. */
  async devicesCreateOrUpdateSecuritySettings(
    params: DeviceParams & BodyParam,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.invoke<unknown>(
      "POST",
      `${this.devicePath(params)}/securitySettings/default/update`,
      params,
      options,
      params.body
    );
  }

  /** `GET .../dataBoxEdgeDevices/{deviceName}/shares` — list shares of the device. */
  async sharesListByDataBoxEdgeDevice(params: DeviceParams, options: RequestOptions = {}): Promise<unknown> {
    return this.invoke<unknown>("GET", `${this.devicePath(params)}/shares`, params, options);
  }

  /** `DELETE .../shares/{name}` — delete a share. */
  async sharesDelete(params: NamedDeviceParams, options: RequestOptions = {}): Promise<unknown> {
    return this.invoke<unknown>("DELETE", this.childPath(params, "shares"), params, options);
  }

  /** `GET .../shares/{name}` — get a share. */
  async sharesGet(params: NamedDeviceParams, options: RequestOptions = {}): Promise<unknown> {
    return this.invoke<unknown>("GET", this.childPath(params, "shares"), params, options);
  }

  /** `PUT .../shares/{name}` — create or update a share. */
  async sharesCreateOrUpdate(
    params: NamedDeviceParams & BodyParam,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.invoke<unknown>("PUT", this.childPath(params, "shares"), params, options, params.body);
  }

  /** `POST .../shares/{name}/refresh` — refresh share metadata from the cloud. */
  async sharesRefresh(params: NamedDeviceParams, options: RequestOptions = {}): Promise<unknown> {
    return this.invoke<unknown>(
      "POST",
      `${this.childPath(params, "shares")}/refresh`,
      params,
      options
    );
  }

  /** `GET .../storageAccountCredentials` — list storage account credentials. */
  async storageAccountCredentialsListByDataBoxEdgeDevice(
    params: DeviceParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.invoke<unknown>(
      "GET",
      `${this.devicePath(params)}/storageAccountCredentials`,
      params,
      options
    );
  }

  /** `DELETE .../storageAccountCredentials/{name}` — delete a credential. */
  async storageAccountCredentialsDelete(
    params: NamedDeviceParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.invoke<unknown>(
      "DELETE",
      this.childPath(params, "storageAccountCredentials"),
      params,
      options
    );
  }

  /** `GET .../storageAccountCredentials/{name}` — get a credential. */
  async storageAccountCredentialsGet(
    params: NamedDeviceParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.invoke<unknown>("GET", this.childPath(params, "storageAccountCredentials"), params, options);
  }

  /** `PUT .../storageAccountCredentials/{name}` — create or update a credential. */
  async storageAccountCredentialsCreateOrUpdate(
    params: NamedDeviceParams & BodyParam,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.invoke<unknown>(
      "PUT",
      this.childPath(params, "storageAccountCredentials"),
      params,
      options,
      params.body
    );
  }

  /** `GET .../dataBoxEdgeDevices/{deviceName}/triggers` — list triggers of the device. */
  async triggersListByDataBoxEdgeDevice(
    params: DeviceParams & ExpandParam,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.invoke<unknown>(
      "GET",
      `${this.devicePath(params)}/triggers`,
      params,
      options,
      undefined,
      params.expand
    );
  }

  /** `DELETE .../triggers/{name}` — delete a trigger. */
  async triggersDelete(params: NamedDeviceParams, options: RequestOptions = {}): Promise<unknown> {
    return this.invoke<unknown>("DELETE", this.childPath(params, "triggers"), params, options);
  }

  /** `GET .../triggers/{name}` — get a trigger. */
  async triggersGet(params: NamedDeviceParams, options: RequestOptions = {}): Promise<unknown> {
    return this.invoke<unknown>("GET", this.childPath(params, "triggers"), params, options);
  }

  /** `PUT .../triggers/{name}` — create or update a trigger. */
  async triggersCreateOrUpdate(
    params: NamedDeviceParams & BodyParam,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.invoke<unknown>("PUT", this.childPath(params, "triggers"), params, options, params.body);
  }

  /** `GET .../dataBoxEdgeDevices/{deviceName}/updateSummary/default` — update summary. */
  async devicesGetUpdateSummary(params: DeviceParams, options: RequestOptions = {}): Promise<unknown> {
    return this.invoke<unknown>("GET", `${this.devicePath(params)}/updateSummary/default`, params, options);
  }

  /** `POST .../dataBoxEdgeDevices/{deviceName}/uploadCertificate` — upload a registration certificate. */
  async devicesUploadCertificate(
    params: DeviceParams & BodyParam,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.invoke<unknown>(
      "POST",
      `${this.devicePath(params)}/uploadCertificate`,
      params,
      options,
      params.body
    );
  }

  /** `GET .../dataBoxEdgeDevices/{deviceName}/users` — list users of the device. */
  async usersListByDataBoxEdgeDevice(params: DeviceParams, options: RequestOptions = {}): Promise<unknown> {
    return this.invoke<unknown>("GET", `${this.devicePath(params)}/users`, params, options);
  }

  /** `DELETE .../users/{name}` — delete a user. */
  async usersDelete(params: NamedDeviceParams, options: RequestOptions = {}): Promise<unknown> {
    return this.invoke<unknown>("DELETE", this.childPath(params, "users"), params, options);
  }

  /** `GET .../users/{name}` — get a user. */
  async usersGet(params: NamedDeviceParams, options: RequestOptions = {}): Promise<unknown> {
    return this.invoke<unknown>("GET", this.childPath(params, "users"), params, options);
  }

  /** `PUT .../users/{name}` — create or update a user. */
  async usersCreateOrUpdate(
    params: NamedDeviceParams & BodyParam,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.invoke<unknown>("PUT", this.childPath(params, "users"), params, options, params.body);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
