/**
 * Zero-dependency TypeScript SDK for the Microsoft Intune Resource Management API
 * (`apisguru-apis-azure.com-intune-2015-01-14-privatepreview-swagger`).
 *
 * Every OpenAPI operation is described once in a compact route table, which
 * feeds the `SDK_ENDPOINTS` manifest, the generic `call` dispatcher and the
 * typed convenience methods. Built only on Web Standards: `fetch`, `URL`,
 * `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** API root shared by every Intune resource provider operation. */
const ROOT = "/providers/Microsoft.Intune/locations";

/** Compact route table: `METHOD|path tail|operationId` for every OpenAPI operation. */
const ROUTES =
  "GET||GetLocations;GET|/hostName|GetLocationByHostName;" +
  "GET|/{hostName}/AndroidPolicies/{policyName}/apps|Android_GetAppForMAMPolicy;" +
  "GET|/{hostName}/androidPolicies|Android_GetMAMPolicies;" +
  "DELETE|/{hostName}/androidPolicies/{policyName}|Android_DeleteMAMPolicy;" +
  "GET|/{hostName}/androidPolicies/{policyName}|Android_GetMAMPolicyByName;" +
  "PATCH|/{hostName}/androidPolicies/{policyName}|Android_PatchMAMPolicy;" +
  "PUT|/{hostName}/androidPolicies/{policyName}|Android_CreateOrUpdateMAMPolicy;" +
  "DELETE|/{hostName}/androidPolicies/{policyName}/apps/{appName}|Android_DeleteAppForMAMPolicy;" +
  "PUT|/{hostName}/androidPolicies/{policyName}/apps/{appName}|Android_AddAppForMAMPolicy;" +
  "GET|/{hostName}/androidPolicies/{policyName}/groups|Android_GetGroupsForMAMPolicy;" +
  "DELETE|/{hostName}/androidPolicies/{policyName}/groups/{groupId}|Android_DeleteGroupForMAMPolicy;" +
  "PUT|/{hostName}/androidPolicies/{policyName}/groups/{groupId}|Android_AddGroupForMAMPolicy;" +
  "GET|/{hostName}/apps|GetApps;GET|/{hostName}/flaggedUsers|GetMAMFlaggedUsers;" +
  "GET|/{hostName}/flaggedUsers/{userName}|GetMAMFlaggedUserByName;" +
  "GET|/{hostName}/flaggedUsers/{userName}/flaggedEnrolledApps|GetMAMUserFlaggedEnrolledApps;" +
  "GET|/{hostName}/iosPolicies|Ios_GetMAMPolicies;" +
  "DELETE|/{hostName}/iosPolicies/{policyName}|Ios_DeleteMAMPolicy;" +
  "GET|/{hostName}/iosPolicies/{policyName}|Ios_GetMAMPolicyByName;" +
  "PATCH|/{hostName}/iosPolicies/{policyName}|Ios_PatchMAMPolicy;" +
  "PUT|/{hostName}/iosPolicies/{policyName}|Ios_CreateOrUpdateMAMPolicy;" +
  "GET|/{hostName}/iosPolicies/{policyName}/apps|Ios_GetAppForMAMPolicy;" +
  "DELETE|/{hostName}/iosPolicies/{policyName}/apps/{appName}|Ios_DeleteAppForMAMPolicy;" +
  "PUT|/{hostName}/iosPolicies/{policyName}/apps/{appName}|Ios_AddAppForMAMPolicy;" +
  "GET|/{hostName}/iosPolicies/{policyName}/groups|Ios_GetGroupsForMAMPolicy;" +
  "DELETE|/{hostName}/iosPolicies/{policyName}/groups/{groupId}|Ios_DeleteGroupForMAMPolicy;" +
  "PUT|/{hostName}/iosPolicies/{policyName}/groups/{groupId}|Ios_AddGroupForMAMPolicy;" +
  "GET|/{hostName}/operationResults|GetOperationResults;" +
  "GET|/{hostName}/statuses/default|GetMAMStatuses;" +
  "GET|/{hostName}/users/{userName}/devices|GetMAMUserDevices;" +
  "GET|/{hostName}/users/{userName}/devices/{deviceName}|GetMAMUserDeviceByDeviceName;" +
  "POST|/{hostName}/users/{userName}/devices/{deviceName}/wipe|WipeMAMUserDevice";

const ROUTE_LIST = ROUTES.split(";");

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTE_LIST.map((route) => {
  const [method, tail, operationId] = route.split("|");
  return { method: method ?? "", path: `${ROOT}${tail ?? ""}`, operationId: operationId ?? "" };
});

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

/** Arguments accepted by {@link OrchidClient.call}. */
export interface CallArgs {
  /** Values for the `{placeholder}` segments of the route path. */
  path?: Record<string, string>;
  /** Query-string parameters (OData options included). */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
  /** Abort signal for the whole call. */
  options?: RequestOptions;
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

function checkLine(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence");
  }
  return value;
}

function encodeSegment(value: string | number | boolean): string {
  const raw = checkLine(String(value));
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

function odataQuery(params: ODataParams | SelectParams = {}): Record<string, QueryValue> {
  return {
    $select: params.select,
    $filter: "filter" in params ? params.filter : undefined,
    $top: "top" in params ? params.top : undefined,
  };
}

function findRoute(operationId: string): [string, string] {
  for (const route of ROUTE_LIST) {
    const [method, tail, id] = route.split("|");
    if (id === operationId) {
      return [method ?? "GET", `${ROOT}${tail ?? ""}`];
    }
  }
  throw new Error(`Unknown operationId: ${operationId}`);
}

/** Typed client surface: one method per OpenAPI operation. */
export interface OrchidClient {
  /** `GET /providers/Microsoft.Intune/locations` — returns location for user tenant. */
  getLocations(params?: SelectParams, options?: RequestOptions): Promise<LocationCollection>;
  /** `GET /providers/Microsoft.Intune/locations/hostName` — returns location for given tenant. */
  getLocationByHostName(params?: SelectParams, options?: RequestOptions): Promise<Location>;
  /** `GET /providers/Microsoft.Intune/locations/{hostName}/AndroidPolicies/{policyName}/apps`. */
  androidGetAppForMAMPolicy(
    hostName: string,
    policyName: string,
    params?: ODataParams,
    options?: RequestOptions
  ): Promise<ApplicationCollection>;
  /** `GET /providers/Microsoft.Intune/locations/{hostName}/androidPolicies`. */
  androidGetMAMPolicies(
    hostName: string,
    params?: ODataParams,
    options?: RequestOptions
  ): Promise<AndroidMAMPolicyCollection>;
  /** `DELETE /providers/Microsoft.Intune/locations/{hostName}/androidPolicies/{policyName}`. */
  androidDeleteMAMPolicy(hostName: string, policyName: string, options?: RequestOptions): Promise<void>;
  /** `GET /providers/Microsoft.Intune/locations/{hostName}/androidPolicies/{policyName}`. */
  androidGetMAMPolicyByName(
    hostName: string,
    policyName: string,
    params?: SelectParams,
    options?: RequestOptions
  ): Promise<AndroidMAMPolicy>;
  /** `PATCH /providers/Microsoft.Intune/locations/{hostName}/androidPolicies/{policyName}`. */
  androidPatchMAMPolicy(
    hostName: string,
    policyName: string,
    body: AndroidMAMPolicy,
    options?: RequestOptions
  ): Promise<AndroidMAMPolicy>;
  /** `PUT /providers/Microsoft.Intune/locations/{hostName}/androidPolicies/{policyName}`. */
  androidCreateOrUpdateMAMPolicy(
    hostName: string,
    policyName: string,
    body: AndroidMAMPolicy,
    options?: RequestOptions
  ): Promise<AndroidMAMPolicy>;
  /** `DELETE /providers/Microsoft.Intune/locations/{hostName}/androidPolicies/{policyName}/apps/{appName}`. */
  androidDeleteAppForMAMPolicy(
    hostName: string,
    policyName: string,
    appName: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `PUT /providers/Microsoft.Intune/locations/{hostName}/androidPolicies/{policyName}/apps/{appName}`. */
  androidAddAppForMAMPolicy(
    hostName: string,
    policyName: string,
    appName: string,
    body: MAMPolicyAppIdOrGroupIdPayload,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET /providers/Microsoft.Intune/locations/{hostName}/androidPolicies/{policyName}/groups`. */
  androidGetGroupsForMAMPolicy(
    hostName: string,
    policyName: string,
    params?: SelectParams,
    options?: RequestOptions
  ): Promise<GroupsCollection>;
  /** `DELETE /providers/Microsoft.Intune/locations/{hostName}/androidPolicies/{policyName}/groups/{groupId}`. */
  androidDeleteGroupForMAMPolicy(
    hostName: string,
    policyName: string,
    groupId: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `PUT /providers/Microsoft.Intune/locations/{hostName}/androidPolicies/{policyName}/groups/{groupId}`. */
  androidAddGroupForMAMPolicy(
    hostName: string,
    policyName: string,
    groupId: string,
    body: MAMPolicyAppIdOrGroupIdPayload,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET /providers/Microsoft.Intune/locations/{hostName}/apps` — returns Intune manageable apps. */
  getApps(hostName: string, params?: ODataParams, options?: RequestOptions): Promise<ApplicationCollection>;
  /** `GET /providers/Microsoft.Intune/locations/{hostName}/flaggedUsers`. */
  getMAMFlaggedUsers(
    hostName: string,
    params?: ODataParams,
    options?: RequestOptions
  ): Promise<FlaggedUserCollection>;
  /** `GET /providers/Microsoft.Intune/locations/{hostName}/flaggedUsers/{userName}`. */
  getMAMFlaggedUserByName(
    hostName: string,
    userName: string,
    params?: SelectParams,
    options?: RequestOptions
  ): Promise<FlaggedUser>;
  /** `GET /providers/Microsoft.Intune/locations/{hostName}/flaggedUsers/{userName}/flaggedEnrolledApps`. */
  getMAMUserFlaggedEnrolledApps(
    hostName: string,
    userName: string,
    params?: ODataParams,
    options?: RequestOptions
  ): Promise<FlaggedEnrolledAppCollection>;
  /** `GET /providers/Microsoft.Intune/locations/{hostName}/iosPolicies`. */
  iosGetMAMPolicies(
    hostName: string,
    params?: ODataParams,
    options?: RequestOptions
  ): Promise<IOSMAMPolicyCollection>;
  /** `DELETE /providers/Microsoft.Intune/locations/{hostName}/iosPolicies/{policyName}`. */
  iosDeleteMAMPolicy(hostName: string, policyName: string, options?: RequestOptions): Promise<void>;
  /** `GET /providers/Microsoft.Intune/locations/{hostName}/iosPolicies/{policyName}`. */
  iosGetMAMPolicyByName(
    hostName: string,
    policyName: string,
    params?: SelectParams,
    options?: RequestOptions
  ): Promise<iOSMAMPolicy>;
  /** `PATCH /providers/Microsoft.Intune/locations/{hostName}/iosPolicies/{policyName}`. */
  iosPatchMAMPolicy(
    hostName: string,
    policyName: string,
    body: iOSMAMPolicy,
    options?: RequestOptions
  ): Promise<iOSMAMPolicy>;
  /** `PUT /providers/Microsoft.Intune/locations/{hostName}/iosPolicies/{policyName}`. */
  iosCreateOrUpdateMAMPolicy(
    hostName: string,
    policyName: string,
    body: iOSMAMPolicy,
    options?: RequestOptions
  ): Promise<iOSMAMPolicy>;
  /** `GET /providers/Microsoft.Intune/locations/{hostName}/iosPolicies/{policyName}/apps`. */
  iosGetAppForMAMPolicy(
    hostName: string,
    policyName: string,
    params?: ODataParams,
    options?: RequestOptions
  ): Promise<ApplicationCollection>;
  /** `DELETE /providers/Microsoft.Intune/locations/{hostName}/iosPolicies/{policyName}/apps/{appName}`. */
  iosDeleteAppForMAMPolicy(
    hostName: string,
    policyName: string,
    appName: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `PUT /providers/Microsoft.Intune/locations/{hostName}/iosPolicies/{policyName}/apps/{appName}`. */
  iosAddAppForMAMPolicy(
    hostName: string,
    policyName: string,
    appName: string,
    body: MAMPolicyAppIdOrGroupIdPayload,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET /providers/Microsoft.Intune/locations/{hostName}/iosPolicies/{policyName}/groups`. */
  iosGetGroupsForMAMPolicy(
    hostName: string,
    policyName: string,
    params?: SelectParams,
    options?: RequestOptions
  ): Promise<GroupsCollection>;
  /** `DELETE /providers/Microsoft.Intune/locations/{hostName}/iosPolicies/{policyName}/groups/{groupId}`. */
  iosDeleteGroupForMAMPolicy(
    hostName: string,
    policyName: string,
    groupId: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `PUT /providers/Microsoft.Intune/locations/{hostName}/iosPolicies/{policyName}/groups/{groupId}`. */
  iosAddGroupForMAMPolicy(
    hostName: string,
    policyName: string,
    groupId: string,
    body: MAMPolicyAppIdOrGroupIdPayload,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET /providers/Microsoft.Intune/locations/{hostName}/operationResults`. */
  getOperationResults(
    hostName: string,
    params?: ODataParams,
    options?: RequestOptions
  ): Promise<OperationResultCollection>;
  /** `GET /providers/Microsoft.Intune/locations/{hostName}/statuses/default`. */
  getMAMStatuses(hostName: string, params?: SelectParams, options?: RequestOptions): Promise<StatusesDefault>;
  /** `GET /providers/Microsoft.Intune/locations/{hostName}/users/{userName}/devices`. */
  getMAMUserDevices(
    hostName: string,
    userName: string,
    params?: ODataParams,
    options?: RequestOptions
  ): Promise<DeviceCollection>;
  /** `GET /providers/Microsoft.Intune/locations/{hostName}/users/{userName}/devices/{deviceName}`. */
  getMAMUserDeviceByDeviceName(
    hostName: string,
    userName: string,
    deviceName: string,
    params?: SelectParams,
    options?: RequestOptions
  ): Promise<Device>;
  /** `POST /providers/Microsoft.Intune/locations/{hostName}/users/{userName}/devices/{deviceName}/wipe`. */
  wipeMAMUserDevice(
    hostName: string,
    userName: string,
    deviceName: string,
    options?: RequestOptions
  ): Promise<WipeDeviceOperationResult>;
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
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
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

  /**
   * Invoke any OpenAPI operation by `operationId`.
   *
   * Path placeholders are filled from `path`, OData options come from `query`,
   * and `body` is serialized as JSON when defined.
   */
  async call<T = unknown>(operationId: string, args: CallArgs = {}): Promise<T> {
    const [method, path] = findRoute(operationId);
    const values = args.path ?? {};
    const resolved = path.replace(/\{(\w+)\}/g, (_, key: string) => {
      const value = values[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeSegment(value);
    });
    return this.request<T>(method, resolved, args.query, args.body, args.options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue> | undefined,
    body: unknown,
    options: RequestOptions | undefined
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options?.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, checkLine(value));
        }
        headers.set("Accept", "application/json");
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
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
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
        options?.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}

/** Convenience method implementations, derived from the route table. */
const prototype = OrchidClient.prototype as unknown as Record<
  string,
  (this: OrchidClient, ...args: unknown[]) => Promise<unknown>
>;

for (const route of ROUTE_LIST) {
  const [verb, , operationId] = route.split("|");
  const id = operationId ?? "";
  const method = verb ?? "GET";
  const keys = (route.match(/\{(\w+)\}/g) ?? []).map((key) => key.slice(1, -1));
  const takesQuery = method === "GET";
  const takesBody = method === "PUT" || method === "PATCH";
  const name = id
    .replace(/_(\w)/g, (_, char: string) => char.toUpperCase())
    .replace(/^./, (char) => char.toLowerCase());
  prototype[name] = function (this: OrchidClient, ...args: unknown[]): Promise<unknown> {
    const path: Record<string, string> = {};
    for (const key of keys) {
      path[key] = String(args.shift());
    }
    const options = args.length > (takesQuery || takesBody ? 1 : 0) ? (args.pop() as RequestOptions) : undefined;
    const extra = args.shift();
    if (takesBody) {
      return this.call(id, { path, body: extra, options });
    }
    return this.call(id, {
      path,
      query: takesQuery ? odataQuery(extra as ODataParams) : undefined,
      options,
    });
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
