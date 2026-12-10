/**
 * Zero-dependency TypeScript SDK for the Microsoft Intune Resource Management API
 * (`apisguru-apis-azure.com-intune-2015-01-14-privatepreview-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.Intune/locations", operationId: "GetLocations" },
  { method: "GET", path: "/providers/Microsoft.Intune/locations/hostName", operationId: "GetLocationByHostName" },
  {
    method: "GET",
    path: "/providers/Microsoft.Intune/locations/{hostName}/AndroidPolicies/{policyName}/apps",
    operationId: "Android_GetAppForMAMPolicy",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Intune/locations/{hostName}/androidPolicies",
    operationId: "Android_GetMAMPolicies",
  },
  {
    method: "DELETE",
    path: "/providers/Microsoft.Intune/locations/{hostName}/androidPolicies/{policyName}",
    operationId: "Android_DeleteMAMPolicy",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Intune/locations/{hostName}/androidPolicies/{policyName}",
    operationId: "Android_GetMAMPolicyByName",
  },
  {
    method: "PATCH",
    path: "/providers/Microsoft.Intune/locations/{hostName}/androidPolicies/{policyName}",
    operationId: "Android_PatchMAMPolicy",
  },
  {
    method: "PUT",
    path: "/providers/Microsoft.Intune/locations/{hostName}/androidPolicies/{policyName}",
    operationId: "Android_CreateOrUpdateMAMPolicy",
  },
  {
    method: "DELETE",
    path: "/providers/Microsoft.Intune/locations/{hostName}/androidPolicies/{policyName}/apps/{appName}",
    operationId: "Android_DeleteAppForMAMPolicy",
  },
  {
    method: "PUT",
    path: "/providers/Microsoft.Intune/locations/{hostName}/androidPolicies/{policyName}/apps/{appName}",
    operationId: "Android_AddAppForMAMPolicy",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Intune/locations/{hostName}/androidPolicies/{policyName}/groups",
    operationId: "Android_GetGroupsForMAMPolicy",
  },
  {
    method: "DELETE",
    path: "/providers/Microsoft.Intune/locations/{hostName}/androidPolicies/{policyName}/groups/{groupId}",
    operationId: "Android_DeleteGroupForMAMPolicy",
  },
  {
    method: "PUT",
    path: "/providers/Microsoft.Intune/locations/{hostName}/androidPolicies/{policyName}/groups/{groupId}",
    operationId: "Android_AddGroupForMAMPolicy",
  },
  { method: "GET", path: "/providers/Microsoft.Intune/locations/{hostName}/apps", operationId: "GetApps" },
  {
    method: "GET",
    path: "/providers/Microsoft.Intune/locations/{hostName}/flaggedUsers",
    operationId: "GetMAMFlaggedUsers",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Intune/locations/{hostName}/flaggedUsers/{userName}",
    operationId: "GetMAMFlaggedUserByName",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Intune/locations/{hostName}/flaggedUsers/{userName}/flaggedEnrolledApps",
    operationId: "GetMAMUserFlaggedEnrolledApps",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Intune/locations/{hostName}/iosPolicies",
    operationId: "Ios_GetMAMPolicies",
  },
  {
    method: "DELETE",
    path: "/providers/Microsoft.Intune/locations/{hostName}/iosPolicies/{policyName}",
    operationId: "Ios_DeleteMAMPolicy",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Intune/locations/{hostName}/iosPolicies/{policyName}",
    operationId: "Ios_GetMAMPolicyByName",
  },
  {
    method: "PATCH",
    path: "/providers/Microsoft.Intune/locations/{hostName}/iosPolicies/{policyName}",
    operationId: "Ios_PatchMAMPolicy",
  },
  {
    method: "PUT",
    path: "/providers/Microsoft.Intune/locations/{hostName}/iosPolicies/{policyName}",
    operationId: "Ios_CreateOrUpdateMAMPolicy",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Intune/locations/{hostName}/iosPolicies/{policyName}/apps",
    operationId: "Ios_GetAppForMAMPolicy",
  },
  {
    method: "DELETE",
    path: "/providers/Microsoft.Intune/locations/{hostName}/iosPolicies/{policyName}/apps/{appName}",
    operationId: "Ios_DeleteAppForMAMPolicy",
  },
  {
    method: "PUT",
    path: "/providers/Microsoft.Intune/locations/{hostName}/iosPolicies/{policyName}/apps/{appName}",
    operationId: "Ios_AddAppForMAMPolicy",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Intune/locations/{hostName}/iosPolicies/{policyName}/groups",
    operationId: "Ios_GetGroupsForMAMPolicy",
  },
  {
    method: "DELETE",
    path: "/providers/Microsoft.Intune/locations/{hostName}/iosPolicies/{policyName}/groups/{groupId}",
    operationId: "Ios_DeleteGroupForMAMPolicy",
  },
  {
    method: "PUT",
    path: "/providers/Microsoft.Intune/locations/{hostName}/iosPolicies/{policyName}/groups/{groupId}",
    operationId: "Ios_AddGroupForMAMPolicy",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Intune/locations/{hostName}/operationResults",
    operationId: "GetOperationResults",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Intune/locations/{hostName}/statuses/default",
    operationId: "GetMAMStatuses",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Intune/locations/{hostName}/users/{userName}/devices",
    operationId: "GetMAMUserDevices",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Intune/locations/{hostName}/users/{userName}/devices/{deviceName}",
    operationId: "GetMAMUserDeviceByDeviceName",
  },
  {
    method: "POST",
    path: "/providers/Microsoft.Intune/locations/{hostName}/users/{userName}/devices/{deviceName}/wipe",
    operationId: "WipeMAMUserDevice",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Base shape of every Azure Resource Manager resource. */
export interface Resource {
  id?: string;
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
}

/** Properties of a tenant location. */
export interface LocationProperties {
  hostName?: string;
}

/** A tenant location entity. */
export interface Location extends Resource {
  properties?: LocationProperties;
}

/** A page of tenant locations. */
export interface LocationCollection {
  nextlink?: string;
  value: Location[];
}

/** Properties of an Intune manageable application. */
export interface ApplicationProperties {
  appId?: string;
  friendlyName?: string;
  platform?: string;
}

/** An Intune manageable application. */
export interface Application extends Resource {
  properties?: ApplicationProperties;
}

/** A page of applications. */
export interface ApplicationCollection {
  nextlink?: string;
  value: Application[];
}

/** Shared MAM policy properties. */
export interface MAMPolicyProperties {
  accessRecheckOfflineTimeout?: string;
  accessRecheckOnlineTimeout?: string;
  appSharingFromLevel?: string;
  appSharingToLevel?: string;
  authentication?: string;
  clipboardSharingLevel?: string;
  dataBackup?: string;
  description?: string;
  deviceCompliance?: string;
  fileSharingSaveAs?: string;
  friendlyName?: string;
  groupStatus?: string;
  lastModifiedTime?: string;
  managedBrowser?: string;
  numOfApps?: number;
  offlineWipeTimeout?: string;
  pin?: string;
  pinNumRetry?: number;
}

/** Android specific MAM policy properties. */
export interface AndroidMAMPolicyProperties extends MAMPolicyProperties {
  fileEncryption?: string;
  screenCapture?: string;
}

/** An Android MAM policy. */
export interface AndroidMAMPolicy extends Resource {
  properties?: AndroidMAMPolicyProperties;
}

/** A page of Android MAM policies. */
export interface AndroidMAMPolicyCollection {
  nextlink?: string;
  value: AndroidMAMPolicy[];
}

/** iOS specific MAM policy properties. */
export interface iOSMAMPolicyProperties extends MAMPolicyProperties {
  fileEncryptionLevel?: string;
  touchId?: string;
}

/** An iOS MAM policy. */
export interface iOSMAMPolicy extends Resource {
  properties?: iOSMAMPolicyProperties;
}

/** A page of iOS MAM policies. */
export interface IOSMAMPolicyCollection {
  nextlink?: string;
  value: iOSMAMPolicy[];
}

/** Properties of a targeted group. */
export interface GroupProperties {
  friendlyName?: string;
}

/** A group entity for Intune MAM. */
export interface GroupItem extends Resource {
  properties?: GroupProperties;
}

/** A page of groups. */
export interface GroupsCollection {
  nextlink?: string;
  value: GroupItem[];
}

/** Payload selecting an app or group by URL. */
export interface MAMPolicyAppOrGroupIdProperties {
  url?: string;
}

/** Request body for app/group targeting operations. */
export interface MAMPolicyAppIdOrGroupIdPayload {
  properties?: MAMPolicyAppOrGroupIdProperties;
}

/** Properties of a flagged user. */
export interface FlaggedUserProperties {
  errorCount?: number;
  friendlyName?: string;
}

/** A flagged user entity. */
export interface FlaggedUser extends Resource {
  properties?: FlaggedUserProperties;
}

/** A page of flagged users. */
export interface FlaggedUserCollection {
  nextlink?: string;
  value: FlaggedUser[];
}

/** An error attached to a flagged enrolled app. */
export interface FlaggedEnrolledAppError {
  errorCode?: string;
  severity?: string;
}

/** Properties of a flagged enrolled app. */
export interface FlaggedEnrolledAppProperties {
  deviceType?: string;
  errors?: FlaggedEnrolledAppError[];
  friendlyName?: string;
  lastModifiedTime?: string;
  platform?: string;
}

/** A flagged enrolled app entity. */
export interface FlaggedEnrolledApp extends Resource {
  properties?: FlaggedEnrolledAppProperties;
}

/** A page of flagged enrolled apps. */
export interface FlaggedEnrolledAppCollection {
  nextlink?: string;
  value: FlaggedEnrolledApp[];
}

/** Properties of a managed device. */
export interface DeviceProperties {
  deviceType?: string;
  friendlyName?: string;
  platform?: string;
  platformVersion?: string;
  userId?: string;
}

/** A managed device entity. */
export interface Device extends Resource {
  properties?: DeviceProperties;
}

/** A page of devices. */
export interface DeviceCollection {
  nextlink?: string;
  value: Device[];
}

/** A single operation metadata entry. */
export interface OperationMetadataProperties {
  name?: string;
  value?: string;
}

/** Properties of a long running operation result. */
export interface OperationResultProperties {
  category?: string;
  friendlyName?: string;
  lastModifiedTime?: string;
  operationMetadata?: OperationMetadataProperties[];
  state?: string;
}

/** A long running operation result entity. */
export interface OperationResult extends Resource {
  properties?: OperationResultProperties;
}

/** A page of operation results. */
export interface OperationResultCollection {
  nextlink?: string;
  value: OperationResult[];
}

/** Tenant level status counters. */
export interface StatusesProperties {
  deployedPolicies?: number;
  enrolledUsers?: number;
  flaggedUsers?: number;
  lastModifiedTime?: string;
  policyAppliedUsers?: number;
  status?: string;
  wipeFailedApps?: number;
  wipePendingApps?: number;
  wipeSucceededApps?: number;
}

/** Default statuses entity for a tenant. */
export interface StatusesDefault extends Resource {
  properties?: StatusesProperties;
}

/** Properties of a device wipe operation result. */
export interface WipeDeviceOperationResultProperties {
  value?: string;
}

/** Result of a device wipe operation. */
export interface WipeDeviceOperationResult extends Resource {
  properties?: WipeDeviceOperationResultProperties;
}

/** The error body returned by the Intune resource provider. */
export interface IntuneError {
  code?: string;
  message?: string;
}

/** OData query options supported by the collection endpoints. */
export interface ODataParams {
  filter?: string;
  top?: number;
  select?: string;
}

/** Query options supported by the single-entity endpoints. */
export interface SelectParams {
  select?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2015-01-14-privatepreview`. */
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2015-01-14-privatepreview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (raw.includes("..") || raw.includes("\\") || raw.includes("/")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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

function odataQuery(params: ODataParams | SelectParams | undefined): Record<string, QueryValue> {
  if (!params) {
    return {};
  }
  const query: Record<string, QueryValue> = {};
  if ("filter" in params) {
    query["$filter"] = params.filter;
  }
  if ("top" in params) {
    query["$top"] = params.top;
  }
  query["$select"] = params.select;
  return query;
}

/**
 * Typed client for the Microsoft Intune Resource Management API.
 *
 * @example
 * const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
 * const locations = await client.getLocations();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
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

  private policyPath(hostName: string, policyName: string, kind: "androidPolicies" | "iosPolicies"): string {
    return `/providers/Microsoft.Intune/locations/${encodeSegment(hostName)}/${kind}/${encodeSegment(policyName)}`;
  }

  /** `GET /providers/Microsoft.Intune/locations` — returns location for user tenant. */
  async getLocations(options: RequestOptions = {}): Promise<LocationCollection> {
    return this.request<LocationCollection>("GET", "/providers/Microsoft.Intune/locations", {}, undefined, options);
  }

  /** `GET /providers/Microsoft.Intune/locations/hostName` — returns location for given tenant. */
  async getLocationByHostName(options: RequestOptions = {}): Promise<Location> {
    return this.request<Location>(
      "GET",
      "/providers/Microsoft.Intune/locations/hostName",
      {},
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.Intune/locations/{hostName}/AndroidPolicies/{policyName}/apps`. */
  async androidGetAppForMAMPolicy(
    hostName: string,
    policyName: string,
    params: ODataParams = {},
    options: RequestOptions = {}
  ): Promise<ApplicationCollection> {
    return this.request<ApplicationCollection>(
      "GET",
      `${this.policyPath(hostName, policyName, "androidPolicies")}/apps`,
      odataQuery(params),
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.Intune/locations/{hostName}/androidPolicies`. */
  async androidGetMAMPolicies(
    hostName: string,
    params: ODataParams = {},
    options: RequestOptions = {}
  ): Promise<AndroidMAMPolicyCollection> {
    return this.request<AndroidMAMPolicyCollection>(
      "GET",
      `/providers/Microsoft.Intune/locations/${encodeSegment(hostName)}/androidPolicies`,
      odataQuery(params),
      undefined,
      options
    );
  }

  /** `DELETE /providers/Microsoft.Intune/locations/{hostName}/androidPolicies/{policyName}`. */
  async androidDeleteMAMPolicy(
    hostName: string,
    policyName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.policyPath(hostName, policyName, "androidPolicies"),
      {},
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.Intune/locations/{hostName}/androidPolicies/{policyName}`. */
  async androidGetMAMPolicyByName(
    hostName: string,
    policyName: string,
    params: SelectParams = {},
    options: RequestOptions = {}
  ): Promise<AndroidMAMPolicy> {
    return this.request<AndroidMAMPolicy>(
      "GET",
      this.policyPath(hostName, policyName, "androidPolicies"),
      odataQuery(params),
      undefined,
      options
    );
  }

  /** `PATCH /providers/Microsoft.Intune/locations/{hostName}/androidPolicies/{policyName}`. */
  async androidPatchMAMPolicy(
    hostName: string,
    policyName: string,
    body: AndroidMAMPolicy,
    options: RequestOptions = {}
  ): Promise<AndroidMAMPolicy> {
    return this.request<AndroidMAMPolicy>(
      "PATCH",
      this.policyPath(hostName, policyName, "androidPolicies"),
      {},
      body,
      options
    );
  }

  /** `PUT /providers/Microsoft.Intune/locations/{hostName}/androidPolicies/{policyName}`. */
  async androidCreateOrUpdateMAMPolicy(
    hostName: string,
    policyName: string,
    body: AndroidMAMPolicy,
    options: RequestOptions = {}
  ): Promise<AndroidMAMPolicy> {
    return this.request<AndroidMAMPolicy>(
      "PUT",
      this.policyPath(hostName, policyName, "androidPolicies"),
      {},
      body,
      options
    );
  }

  /** `DELETE /providers/Microsoft.Intune/locations/{hostName}/androidPolicies/{policyName}/apps/{appName}`. */
  async androidDeleteAppForMAMPolicy(
    hostName: string,
    policyName: string,
    appName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `${this.policyPath(hostName, policyName, "androidPolicies")}/apps/${encodeSegment(appName)}`,
      {},
      undefined,
      options
    );
  }

  /** `PUT /providers/Microsoft.Intune/locations/{hostName}/androidPolicies/{policyName}/apps/{appName}`. */
  async androidAddAppForMAMPolicy(
    hostName: string,
    policyName: string,
    appName: string,
    body: MAMPolicyAppIdOrGroupIdPayload,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "PUT",
      `${this.policyPath(hostName, policyName, "androidPolicies")}/apps/${encodeSegment(appName)}`,
      {},
      body,
      options
    );
  }

  /** `GET /providers/Microsoft.Intune/locations/{hostName}/androidPolicies/{policyName}/groups`. */
  async androidGetGroupsForMAMPolicy(
    hostName: string,
    policyName: string,
    options: RequestOptions = {}
  ): Promise<GroupsCollection> {
    return this.request<GroupsCollection>(
      "GET",
      `${this.policyPath(hostName, policyName, "androidPolicies")}/groups`,
      {},
      undefined,
      options
    );
  }

  /** `DELETE /providers/Microsoft.Intune/locations/{hostName}/androidPolicies/{policyName}/groups/{groupId}`. */
  async androidDeleteGroupForMAMPolicy(
    hostName: string,
    policyName: string,
    groupId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `${this.policyPath(hostName, policyName, "androidPolicies")}/groups/${encodeSegment(groupId)}`,
      {},
      undefined,
      options
    );
  }

  /** `PUT /providers/Microsoft.Intune/locations/{hostName}/androidPolicies/{policyName}/groups/{groupId}`. */
  async androidAddGroupForMAMPolicy(
    hostName: string,
    policyName: string,
    groupId: string,
    body: MAMPolicyAppIdOrGroupIdPayload,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "PUT",
      `${this.policyPath(hostName, policyName, "androidPolicies")}/groups/${encodeSegment(groupId)}`,
      {},
      body,
      options
    );
  }

  /** `GET /providers/Microsoft.Intune/locations/{hostName}/apps` — returns Intune manageable apps. */
  async getApps(
    hostName: string,
    params: ODataParams = {},
    options: RequestOptions = {}
  ): Promise<ApplicationCollection> {
    return this.request<ApplicationCollection>(
      "GET",
      `/providers/Microsoft.Intune/locations/${encodeSegment(hostName)}/apps`,
      odataQuery(params),
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.Intune/locations/{hostName}/flaggedUsers`. */
  async getMAMFlaggedUsers(
    hostName: string,
    params: ODataParams = {},
    options: RequestOptions = {}
  ): Promise<FlaggedUserCollection> {
    return this.request<FlaggedUserCollection>(
      "GET",
      `/providers/Microsoft.Intune/locations/${encodeSegment(hostName)}/flaggedUsers`,
      odataQuery(params),
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.Intune/locations/{hostName}/flaggedUsers/{userName}`. */
  async getMAMFlaggedUserByName(
    hostName: string,
    userName: string,
    params: SelectParams = {},
    options: RequestOptions = {}
  ): Promise<FlaggedUser> {
    return this.request<FlaggedUser>(
      "GET",
      `/providers/Microsoft.Intune/locations/${encodeSegment(hostName)}/flaggedUsers/${encodeSegment(userName)}`,
      odataQuery(params),
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.Intune/locations/{hostName}/flaggedUsers/{userName}/flaggedEnrolledApps`. */
  async getMAMUserFlaggedEnrolledApps(
    hostName: string,
    userName: string,
    params: ODataParams = {},
    options: RequestOptions = {}
  ): Promise<FlaggedEnrolledAppCollection> {
    return this.request<FlaggedEnrolledAppCollection>(
      "GET",
      `/providers/Microsoft.Intune/locations/${encodeSegment(
        hostName
      )}/flaggedUsers/${encodeSegment(userName)}/flaggedEnrolledApps`,
      odataQuery(params),
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.Intune/locations/{hostName}/iosPolicies`. */
  async iosGetMAMPolicies(
    hostName: string,
    params: ODataParams = {},
    options: RequestOptions = {}
  ): Promise<IOSMAMPolicyCollection> {
    return this.request<IOSMAMPolicyCollection>(
      "GET",
      `/providers/Microsoft.Intune/locations/${encodeSegment(hostName)}/iosPolicies`,
      odataQuery(params),
      undefined,
      options
    );
  }

  /** `DELETE /providers/Microsoft.Intune/locations/{hostName}/iosPolicies/{policyName}`. */
  async iosDeleteMAMPolicy(hostName: string, policyName: string, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.policyPath(hostName, policyName, "iosPolicies"),
      {},
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.Intune/locations/{hostName}/iosPolicies/{policyName}`. */
  async iosGetMAMPolicyByName(
    hostName: string,
    policyName: string,
    params: SelectParams = {},
    options: RequestOptions = {}
  ): Promise<iOSMAMPolicy> {
    return this.request<iOSMAMPolicy>(
      "GET",
      this.policyPath(hostName, policyName, "iosPolicies"),
      odataQuery(params),
      undefined,
      options
    );
  }

  /** `PATCH /providers/Microsoft.Intune/locations/{hostName}/iosPolicies/{policyName}`. */
  async iosPatchMAMPolicy(
    hostName: string,
    policyName: string,
    body: iOSMAMPolicy,
    options: RequestOptions = {}
  ): Promise<iOSMAMPolicy> {
    return this.request<iOSMAMPolicy>(
      "PATCH",
      this.policyPath(hostName, policyName, "iosPolicies"),
      {},
      body,
      options
    );
  }

  /** `PUT /providers/Microsoft.Intune/locations/{hostName}/iosPolicies/{policyName}`. */
  async iosCreateOrUpdateMAMPolicy(
    hostName: string,
    policyName: string,
    body: iOSMAMPolicy,
    options: RequestOptions = {}
  ): Promise<iOSMAMPolicy> {
    return this.request<iOSMAMPolicy>(
      "PUT",
      this.policyPath(hostName, policyName, "iosPolicies"),
      {},
      body,
      options
    );
  }

  /** `GET /providers/Microsoft.Intune/locations/{hostName}/iosPolicies/{policyName}/apps`. */
  async iosGetAppForMAMPolicy(
    hostName: string,
    policyName: string,
    params: ODataParams = {},
    options: RequestOptions = {}
  ): Promise<ApplicationCollection> {
    return this.request<ApplicationCollection>(
      "GET",
      `${this.policyPath(hostName, policyName, "iosPolicies")}/apps`,
      odataQuery(params),
      undefined,
      options
    );
  }

  /** `DELETE /providers/Microsoft.Intune/locations/{hostName}/iosPolicies/{policyName}/apps/{appName}`. */
  async iosDeleteAppForMAMPolicy(
    hostName: string,
    policyName: string,
    appName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `${this.policyPath(hostName, policyName, "iosPolicies")}/apps/${encodeSegment(appName)}`,
      {},
      undefined,
      options
    );
  }

  /** `PUT /providers/Microsoft.Intune/locations/{hostName}/iosPolicies/{policyName}/apps/{appName}`. */
  async iosAddAppForMAMPolicy(
    hostName: string,
    policyName: string,
    appName: string,
    body: MAMPolicyAppIdOrGroupIdPayload,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "PUT",
      `${this.policyPath(hostName, policyName, "iosPolicies")}/apps/${encodeSegment(appName)}`,
      {},
      body,
      options
    );
  }

  /** `GET /providers/Microsoft.Intune/locations/{hostName}/iosPolicies/{policyName}/groups`. */
  async iosGetGroupsForMAMPolicy(
    hostName: string,
    policyName: string,
    options: RequestOptions = {}
  ): Promise<GroupsCollection> {
    return this.request<GroupsCollection>(
      "GET",
      `${this.policyPath(hostName, policyName, "iosPolicies")}/groups`,
      {},
      undefined,
      options
    );
  }

  /** `DELETE /providers/Microsoft.Intune/locations/{hostName}/iosPolicies/{policyName}/groups/{groupId}`. */
  async iosDeleteGroupForMAMPolicy(
    hostName: string,
    policyName: string,
    groupId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `${this.policyPath(hostName, policyName, "iosPolicies")}/groups/${encodeSegment(groupId)}`,
      {},
      undefined,
      options
    );
  }

  /** `PUT /providers/Microsoft.Intune/locations/{hostName}/iosPolicies/{policyName}/groups/{groupId}`. */
  async iosAddGroupForMAMPolicy(
    hostName: string,
    policyName: string,
    groupId: string,
    body: MAMPolicyAppIdOrGroupIdPayload,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "PUT",
      `${this.policyPath(hostName, policyName, "iosPolicies")}/groups/${encodeSegment(groupId)}`,
      {},
      body,
      options
    );
  }

  /** `GET /providers/Microsoft.Intune/locations/{hostName}/operationResults`. */
  async getOperationResults(
    hostName: string,
    params: ODataParams = {},
    options: RequestOptions = {}
  ): Promise<OperationResultCollection> {
    return this.request<OperationResultCollection>(
      "GET",
      `/providers/Microsoft.Intune/locations/${encodeSegment(hostName)}/operationResults`,
      odataQuery(params),
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.Intune/locations/{hostName}/statuses/default`. */
  async getMAMStatuses(hostName: string, options: RequestOptions = {}): Promise<StatusesDefault> {
    return this.request<StatusesDefault>(
      "GET",
      `/providers/Microsoft.Intune/locations/${encodeSegment(hostName)}/statuses/default`,
      {},
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.Intune/locations/{hostName}/users/{userName}/devices`. */
  async getMAMUserDevices(
    hostName: string,
    userName: string,
    params: ODataParams = {},
    options: RequestOptions = {}
  ): Promise<DeviceCollection> {
    return this.request<DeviceCollection>(
      "GET",
      `/providers/Microsoft.Intune/locations/${encodeSegment(hostName)}/users/${encodeSegment(userName)}/devices`,
      odataQuery(params),
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.Intune/locations/{hostName}/users/{userName}/devices/{deviceName}`. */
  async getMAMUserDeviceByDeviceName(
    hostName: string,
    userName: string,
    deviceName: string,
    params: SelectParams = {},
    options: RequestOptions = {}
  ): Promise<Device> {
    return this.request<Device>(
      "GET",
      `/providers/Microsoft.Intune/locations/${encodeSegment(hostName)}/users/${encodeSegment(
        userName
      )}/devices/${encodeSegment(deviceName)}`,
      odataQuery(params),
      undefined,
      options
    );
  }

  /** `POST /providers/Microsoft.Intune/locations/{hostName}/users/{userName}/devices/{deviceName}/wipe`. */
  async wipeMAMUserDevice(
    hostName: string,
    userName: string,
    deviceName: string,
    options: RequestOptions = {}
  ): Promise<WipeDeviceOperationResult> {
    return this.request<WipeDeviceOperationResult>(
      "POST",
      `/providers/Microsoft.Intune/locations/${encodeSegment(hostName)}/users/${encodeSegment(
        userName
      )}/devices/${encodeSegment(deviceName)}/wipe`,
      {},
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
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
