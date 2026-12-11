import {
  assertSafeHeaderName,
  assertSafeHeaderValue,
  assertSafeJson,
  assertSafePathParam,
  redactSecrets,
} from "./security";

/**
 * Zero-dependency TypeScript SDK for the Microsoft Intune Resource Management API
 * (`apisguru-apis-azure.com-intune-2015-01-14-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ROOT = "/providers/Microsoft.Intune/locations";
const TENANT = `${ROOT}/{hostName}`;
const ANDROID = `${TENANT}/androidPolicies`;
const ANDROID_APPS = `${TENANT}/AndroidPolicies`;
const IOS = `${TENANT}/iosPolicies`;
const POLICY = "{policyName}";
const APP = "{appName}";
const GROUP = "{groupId}";
const DEVICES = `${TENANT}/users/{userName}/devices`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: ROOT, operationId: "GetLocations" },
  { method: "GET", path: `${ROOT}/hostName`, operationId: "GetLocationByHostName" },
  { method: "GET", path: `${ANDROID_APPS}/${POLICY}/apps`, operationId: "Android_GetAppForMAMPolicy" },
  { method: "GET", path: ANDROID, operationId: "Android_GetMAMPolicies" },
  { method: "DELETE", path: `${ANDROID}/${POLICY}`, operationId: "Android_DeleteMAMPolicy" },
  { method: "GET", path: `${ANDROID}/${POLICY}`, operationId: "Android_GetMAMPolicyByName" },
  { method: "PATCH", path: `${ANDROID}/${POLICY}`, operationId: "Android_PatchMAMPolicy" },
  { method: "PUT", path: `${ANDROID}/${POLICY}`, operationId: "Android_CreateOrUpdateMAMPolicy" },
  { method: "DELETE", path: `${ANDROID}/${POLICY}/apps/${APP}`, operationId: "Android_DeleteAppForMAMPolicy" },
  { method: "PUT", path: `${ANDROID}/${POLICY}/apps/${APP}`, operationId: "Android_AddAppForMAMPolicy" },
  { method: "GET", path: `${ANDROID}/${POLICY}/groups`, operationId: "Android_GetGroupsForMAMPolicy" },
  { method: "DELETE", path: `${ANDROID}/${POLICY}/groups/${GROUP}`, operationId: "Android_DeleteGroupForMAMPolicy" },
  { method: "PUT", path: `${ANDROID}/${POLICY}/groups/${GROUP}`, operationId: "Android_AddGroupForMAMPolicy" },
  { method: "GET", path: `${TENANT}/apps`, operationId: "GetApps" },
  { method: "GET", path: `${TENANT}/flaggedUsers`, operationId: "GetMAMFlaggedUsers" },
  { method: "GET", path: `${TENANT}/flaggedUsers/{userName}`, operationId: "GetMAMFlaggedUserByName" },
  {
    method: "GET",
    path: `${TENANT}/flaggedUsers/{userName}/flaggedEnrolledApps`,
    operationId: "GetMAMUserFlaggedEnrolledApps",
  },
  { method: "GET", path: IOS, operationId: "Ios_GetMAMPolicies" },
  { method: "DELETE", path: `${IOS}/${POLICY}`, operationId: "Ios_DeleteMAMPolicy" },
  { method: "GET", path: `${IOS}/${POLICY}`, operationId: "Ios_GetMAMPolicyByName" },
  { method: "PATCH", path: `${IOS}/${POLICY}`, operationId: "Ios_PatchMAMPolicy" },
  { method: "PUT", path: `${IOS}/${POLICY}`, operationId: "Ios_CreateOrUpdateMAMPolicy" },
  { method: "GET", path: `${IOS}/${POLICY}/apps`, operationId: "Ios_GetAppForMAMPolicy" },
  { method: "DELETE", path: `${IOS}/${POLICY}/apps/${APP}`, operationId: "Ios_DeleteAppForMAMPolicy" },
  { method: "PUT", path: `${IOS}/${POLICY}/apps/${APP}`, operationId: "Ios_AddAppForMAMPolicy" },
  { method: "GET", path: `${IOS}/${POLICY}/groups`, operationId: "Ios_GetGroupsForMAMPolicy" },
  { method: "DELETE", path: `${IOS}/${POLICY}/groups/${GROUP}`, operationId: "Ios_DeleteGroupForMAMPolicy" },
  { method: "PUT", path: `${IOS}/${POLICY}/groups/${GROUP}`, operationId: "Ios_AddGroupForMAMPolicy" },
  { method: "GET", path: `${TENANT}/operationResults`, operationId: "GetOperationResults" },
  { method: "GET", path: `${TENANT}/statuses/default`, operationId: "GetMAMStatuses" },
  { method: "GET", path: DEVICES, operationId: "GetMAMUserDevices" },
  { method: "GET", path: `${DEVICES}/{deviceName}`, operationId: "GetMAMUserDeviceByDeviceName" },
  { method: "POST", path: `${DEVICES}/{deviceName}/wipe`, operationId: "WipeMAMUserDevice" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Azure resource envelope shared by every Intune entity. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Paged collection envelope (`value` + `nextlink`). */
export interface Collection<T> {
  readonly nextlink?: string;
  readonly value: T[];
}

/** Properties shared by Android and iOS MAM policies. */
export interface MamPolicyProperties {
  readonly friendlyName?: string;
  readonly description?: string;
  readonly pin?: string;
  readonly pinNumRetry?: number;
  readonly clipboardSharingLevel?: string;
  readonly appSharingFromLevel?: string;
  readonly appSharingToLevel?: string;
  readonly fileSharingSaveAs?: string;
  readonly authentication?: string;
  readonly dataBackup?: string;
  readonly managedBrowser?: string;
  readonly deviceCompliance?: string;
  readonly numOfApps?: number;
  readonly groupStatus?: string;
  readonly lastModifiedTime?: string;
  readonly offlineWipeTimeout?: string;
  readonly accessRecheckOnlineTimeout?: string;
  readonly accessRecheckOfflineTimeout?: string;
}

/** Android MAM policy entity. */
export interface AndroidMamPolicy extends Resource {
  readonly properties?: MamPolicyProperties & {
    readonly fileEncryption?: string;
    readonly screenCapture?: string;
  };
}

/** iOS MAM policy entity. */
export interface IosMamPolicy extends Resource {
  readonly properties?: MamPolicyProperties & {
    readonly fileEncryptionLevel?: string;
    readonly touchId?: string;
  };
}

/** Tenant location entity. */
export interface LocationResource extends Resource {
  readonly properties?: { readonly hostName: string };
}

/** Manageable application entity. */
export interface Application extends Resource {
  readonly properties?: {
    readonly appId?: string;
    readonly friendlyName: string;
    readonly platform: string;
  };
}

/** Group entity targeted by a policy. */
export interface GroupItem extends Resource {
  readonly properties?: { readonly friendlyName: string };
}

/** Enrolled device entity. */
export interface Device extends Resource {
  readonly properties?: {
    readonly userId: string;
    readonly friendlyName: string;
    readonly platform: string;
    readonly platformVersion: string;
    readonly deviceType: string;
  };
}

/** Flagged user entity. */
export interface FlaggedUser extends Resource {
  readonly properties?: { readonly errorCount?: number; readonly friendlyName?: string };
}

/** Flagged enrolled application entity. */
export interface FlaggedEnrolledApp extends Resource {
  readonly properties?: {
    readonly deviceType?: string;
    readonly friendlyName?: string;
    readonly lastModifiedTime?: string;
    readonly platform?: string;
    readonly errors?: readonly { readonly errorCode?: string; readonly severity?: string }[];
  };
}

/** Long-running operation result entity. */
export interface OperationResult extends Resource {
  readonly properties?: {
    readonly category?: string;
    readonly friendlyName: string;
    readonly lastModifiedTime?: string;
    readonly state?: string;
    readonly operationMetadata: readonly { readonly name: string; readonly value: string }[];
  };
}

/** Tenant-level status summary. */
export interface StatusesDefault extends Resource {
  readonly nextlink?: string;
  readonly properties?: {
    readonly deployedPolicies?: number;
    readonly enrolledUsers?: number;
    readonly flaggedUsers?: number;
    readonly lastModifiedTime?: string;
    readonly policyAppliedUsers?: number;
    readonly status?: string;
    readonly wipeFailedApps?: number;
    readonly wipePendingApps?: number;
    readonly wipeSucceededApps?: number;
  };
}

/** Result of a remote wipe request. */
export interface WipeDeviceOperationResult extends Resource {
  readonly properties?: { readonly value: string };
}

/** Body accepting an application or group id for a MAM policy. */
export interface MamPolicyAppOrGroupIdPayload {
  readonly properties?: { readonly url: string };
}

/** Structured error payload returned by the service. */
export interface ApiErrorBody {
  readonly code: string;
  readonly message: string;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Options accepted by operations that only take the API version. */
export interface ApiVersionOptions {
  apiVersion?: string;
}

/** Options accepted by collection operations. */
export interface ListOptions extends ApiVersionOptions {
  filter?: string;
  top?: number;
  select?: string;
}

/** Options accepted by single-entity read operations. */
export interface SelectOptions extends ApiVersionOptions {
  select?: string;
}

/** Bearer-token provider consulted before every request attempt. */
export interface TokenProvider {
  /** Return a valid access token, refreshing it at most once per expiry. */
  getToken(): Promise<string>;
  /** Drop a cached token after the service rejected it. */
  invalidate?(token: string): void;
}

/** Constructor options for {@link IntuneClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value. */
  apiVersion?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound applied to `Retry-After` driven delays (default 2000). */
  maxRetryAfterMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
  /** Optional OAuth bearer-token provider (single-flight refresh). */
  tokenProvider?: TokenProvider;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2015-01-14-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ALLOWED_PROTOCOLS = new Set<string>(["https:", "http:"]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Parse a response body.
 *
 * An empty body (204, 205, 304 or a zero-length 2xx) is `undefined`; malformed
 * JSON on a successful response is a hard error, and on an error response the raw
 * text is preserved as the error body.
 */
function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0 || status === 204 || status === 205 || status === 304) {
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

function fill(template: string, params: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_match: string, key: string): string =>
    encodeURIComponent(assertSafePathParam(key, params[key] ?? ""))
  );
}

/** Outcome of a single fetch attempt. */
interface AttemptOutcome<T> {
  readonly value?: T;
  readonly error?: Error;
  readonly retryable: boolean;
  readonly retryAfterMs?: number;
}

/**
 * Typed client for the Microsoft Intune Resource Management API.
 *
 * @example
 * const client = new IntuneClient({ apiVersion: "2015-01-14-preview" });
 * const locations = await client.getLocations();
 */
export class IntuneClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxRetryAfterMs: number;
  private readonly fetchFn: FetchLike;
  private readonly tokenProvider: TokenProvider | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxRetryAfterMs = options.maxRetryAfterMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.tokenProvider = options.tokenProvider;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    let baseUrl: URL;
    try {
      baseUrl = new URL(base);
    } catch {
      throw new Error("Invalid base URL");
    }
    if (!ALLOWED_PROTOCOLS.has(baseUrl.protocol)) {
      throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    if (/[\\\u0000-\u001f\u007f]/.test(path)) {
      throw new Error("Invalid request path: control or separator characters are not allowed");
    }
    for (const segment of path.split("/")) {
      const normalized = segment.replace(/%[0-9a-f]{2}/gi, "").toLowerCase();
      if (normalized === "." || normalized === ".." || normalized === "%2e") {
        throw new Error("Path traversal blocked");
      }
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (!ALLOWED_PROTOCOLS.has(url.protocol)) {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin || url.hostname !== baseUrl.hostname) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.Intune/locations` */
  getLocations(options: ListOptions = {}, call: RequestOptions = {}): Promise<Collection<LocationResource>> {
    return this.request("GET", ROOT, this.listQuery(options), undefined, call);
  }

  /** `GET /providers/Microsoft.Intune/locations/hostName` */
  getLocationByHostName(options: ApiVersionOptions = {}, call: RequestOptions = {}): Promise<LocationResource> {
    return this.request("GET", `${ROOT}/hostName`, this.versionQuery(options), undefined, call);
  }

  /** `GET .../AndroidPolicies/{policyName}/apps` */
  androidGetAppsForPolicy(
    hostName: string,
    policyName: string,
    options: ListOptions = {},
    call: RequestOptions = {}
  ): Promise<Collection<Application>> {
    return this.request("GET", fill(`${ANDROID_APPS}/${POLICY}/apps`, { hostName, policyName }), this.listQuery(options), undefined, call);
  }

  /** `GET .../androidPolicies` */
  androidGetPolicies(
    hostName: string,
    options: ListOptions = {},
    call: RequestOptions = {}
  ): Promise<Collection<AndroidMamPolicy>> {
    return this.request("GET", fill(ANDROID, { hostName }), this.listQuery(options), undefined, call);
  }

  /** `DELETE .../androidPolicies/{policyName}` */
  androidDeletePolicy(
    hostName: string,
    policyName: string,
    options: ApiVersionOptions = {},
    call: RequestOptions = {}
  ): Promise<void> {
    return this.request("DELETE", fill(`${ANDROID}/${POLICY}`, { hostName, policyName }), this.versionQuery(options), undefined, call);
  }

  /** `GET .../androidPolicies/{policyName}` */
  androidGetPolicyByName(
    hostName: string,
    policyName: string,
    options: SelectOptions = {},
    call: RequestOptions = {}
  ): Promise<AndroidMamPolicy> {
    return this.request("GET", fill(`${ANDROID}/${POLICY}`, { hostName, policyName }), this.selectQuery(options), undefined, call);
  }

  /** `PATCH .../androidPolicies/{policyName}` */
  androidPatchPolicy(
    hostName: string,
    policyName: string,
    body: AndroidMamPolicy,
    options: ApiVersionOptions = {},
    call: RequestOptions = {}
  ): Promise<AndroidMamPolicy> {
    return this.request("PATCH", fill(`${ANDROID}/${POLICY}`, { hostName, policyName }), this.versionQuery(options), body, call);
  }

  /** `PUT .../androidPolicies/{policyName}` */
  androidCreateOrUpdatePolicy(
    hostName: string,
    policyName: string,
    body: AndroidMamPolicy,
    options: ApiVersionOptions = {},
    call: RequestOptions = {}
  ): Promise<AndroidMamPolicy> {
    return this.request("PUT", fill(`${ANDROID}/${POLICY}`, { hostName, policyName }), this.versionQuery(options), body, call);
  }

  /** `DELETE .../androidPolicies/{policyName}/apps/{appName}` */
  androidDeleteApp(
    hostName: string,
    policyName: string,
    appName: string,
    options: ApiVersionOptions = {},
    call: RequestOptions = {}
  ): Promise<void> {
    return this.request(
      "DELETE",
      fill(`${ANDROID}/${POLICY}/apps/${APP}`, { hostName, policyName, appName }),
      this.versionQuery(options),
      undefined,
      call
    );
  }

  /** `PUT .../androidPolicies/{policyName}/apps/{appName}` */
  androidAddApp(
    hostName: string,
    policyName: string,
    appName: string,
    body: MamPolicyAppOrGroupIdPayload,
    options: ApiVersionOptions = {},
    call: RequestOptions = {}
  ): Promise<void> {
    return this.request(
      "PUT",
      fill(`${ANDROID}/${POLICY}/apps/${APP}`, { hostName, policyName, appName }),
      this.versionQuery(options),
      body,
      call
    );
  }

  /** `GET .../androidPolicies/{policyName}/groups` */
  androidGetGroups(
    hostName: string,
    policyName: string,
    options: ApiVersionOptions = {},
    call: RequestOptions = {}
  ): Promise<Collection<GroupItem>> {
    return this.request("GET", fill(`${ANDROID}/${POLICY}/groups`, { hostName, policyName }), this.versionQuery(options), undefined, call);
  }

  /** `DELETE .../androidPolicies/{policyName}/groups/{groupId}` */
  androidDeleteGroup(
    hostName: string,
    policyName: string,
    groupId: string,
    options: ApiVersionOptions = {},
    call: RequestOptions = {}
  ): Promise<void> {
    return this.request(
      "DELETE",
      fill(`${ANDROID}/${POLICY}/groups/${GROUP}`, { hostName, policyName, groupId }),
      this.versionQuery(options),
      undefined,
      call
    );
  }

  /** `PUT .../androidPolicies/{policyName}/groups/{groupId}` */
  androidAddGroup(
    hostName: string,
    policyName: string,
    groupId: string,
    body: MamPolicyAppOrGroupIdPayload,
    options: ApiVersionOptions = {},
    call: RequestOptions = {}
  ): Promise<void> {
    return this.request(
      "PUT",
      fill(`${ANDROID}/${POLICY}/groups/${GROUP}`, { hostName, policyName, groupId }),
      this.versionQuery(options),
      body,
      call
    );
  }

  /** `GET .../apps` */
  getApps(hostName: string, options: ListOptions = {}, call: RequestOptions = {}): Promise<Collection<Application>> {
    return this.request("GET", fill(`${TENANT}/apps`, { hostName }), this.listQuery(options), undefined, call);
  }

  /** `GET .../flaggedUsers` */
  getFlaggedUsers(
    hostName: string,
    options: ListOptions = {},
    call: RequestOptions = {}
  ): Promise<Collection<FlaggedUser>> {
    return this.request("GET", fill(`${TENANT}/flaggedUsers`, { hostName }), this.listQuery(options), undefined, call);
  }

  /** `GET .../flaggedUsers/{userName}` */
  getFlaggedUserByName(
    hostName: string,
    userName: string,
    options: SelectOptions = {},
    call: RequestOptions = {}
  ): Promise<FlaggedUser> {
    return this.request(
      "GET",
      fill(`${TENANT}/flaggedUsers/{userName}`, { hostName, userName }),
      this.selectQuery(options),
      undefined,
      call
    );
  }

  /** `GET .../flaggedUsers/{userName}/flaggedEnrolledApps` */
  getFlaggedEnrolledApps(
    hostName: string,
    userName: string,
    options: ListOptions = {},
    call: RequestOptions = {}
  ): Promise<Collection<FlaggedEnrolledApp>> {
    return this.request(
      "GET",
      fill(`${TENANT}/flaggedUsers/{userName}/flaggedEnrolledApps`, { hostName, userName }),
      this.listQuery(options),
      undefined,
      call
    );
  }

  /** `GET .../iosPolicies` */
  iosGetPolicies(
    hostName: string,
    options: ListOptions = {},
    call: RequestOptions = {}
  ): Promise<Collection<IosMamPolicy>> {
    return this.request("GET", fill(IOS, { hostName }), this.listQuery(options), undefined, call);
  }

  /** `DELETE .../iosPolicies/{policyName}` */
  iosDeletePolicy(
    hostName: string,
    policyName: string,
    options: ApiVersionOptions = {},
    call: RequestOptions = {}
  ): Promise<void> {
    return this.request("DELETE", fill(`${IOS}/${POLICY}`, { hostName, policyName }), this.versionQuery(options), undefined, call);
  }

  /** `GET .../iosPolicies/{policyName}` */
  iosGetPolicyByName(
    hostName: string,
    policyName: string,
    options: SelectOptions = {},
    call: RequestOptions = {}
  ): Promise<IosMamPolicy> {
    return this.request("GET", fill(`${IOS}/${POLICY}`, { hostName, policyName }), this.selectQuery(options), undefined, call);
  }

  /** `PATCH .../iosPolicies/{policyName}` */
  iosPatchPolicy(
    hostName: string,
    policyName: string,
    body: IosMamPolicy,
    options: ApiVersionOptions = {},
    call: RequestOptions = {}
  ): Promise<IosMamPolicy> {
    return this.request("PATCH", fill(`${IOS}/${POLICY}`, { hostName, policyName }), this.versionQuery(options), body, call);
  }

  /** `PUT .../iosPolicies/{policyName}` */
  iosCreateOrUpdatePolicy(
    hostName: string,
    policyName: string,
    body: IosMamPolicy,
    options: ApiVersionOptions = {},
    call: RequestOptions = {}
  ): Promise<IosMamPolicy> {
    return this.request("PUT", fill(`${IOS}/${POLICY}`, { hostName, policyName }), this.versionQuery(options), body, call);
  }

  /** `GET .../iosPolicies/{policyName}/apps` */
  iosGetAppsForPolicy(
    hostName: string,
    policyName: string,
    options: ListOptions = {},
    call: RequestOptions = {}
  ): Promise<Collection<Application>> {
    return this.request("GET", fill(`${IOS}/${POLICY}/apps`, { hostName, policyName }), this.listQuery(options), undefined, call);
  }

  /** `DELETE .../iosPolicies/{policyName}/apps/{appName}` */
  iosDeleteApp(
    hostName: string,
    policyName: string,
    appName: string,
    options: ApiVersionOptions = {},
    call: RequestOptions = {}
  ): Promise<void> {
    return this.request(
      "DELETE",
      fill(`${IOS}/${POLICY}/apps/${APP}`, { hostName, policyName, appName }),
      this.versionQuery(options),
      undefined,
      call
    );
  }

  /** `PUT .../iosPolicies/{policyName}/apps/{appName}` */
  iosAddApp(
    hostName: string,
    policyName: string,
    appName: string,
    body: MamPolicyAppOrGroupIdPayload,
    options: ApiVersionOptions = {},
    call: RequestOptions = {}
  ): Promise<void> {
    return this.request(
      "PUT",
      fill(`${IOS}/${POLICY}/apps/${APP}`, { hostName, policyName, appName }),
      this.versionQuery(options),
      body,
      call
    );
  }

  /** `GET .../iosPolicies/{policyName}/groups` */
  iosGetGroups(
    hostName: string,
    policyName: string,
    options: ApiVersionOptions = {},
    call: RequestOptions = {}
  ): Promise<Collection<GroupItem>> {
    return this.request("GET", fill(`${IOS}/${POLICY}/groups`, { hostName, policyName }), this.versionQuery(options), undefined, call);
  }

  /** `DELETE .../iosPolicies/{policyName}/groups/{groupId}` */
  iosDeleteGroup(
    hostName: string,
    policyName: string,
    groupId: string,
    options: ApiVersionOptions = {},
    call: RequestOptions = {}
  ): Promise<void> {
    return this.request(
      "DELETE",
      fill(`${IOS}/${POLICY}/groups/${GROUP}`, { hostName, policyName, groupId }),
      this.versionQuery(options),
      undefined,
      call
    );
  }

  /** `PUT .../iosPolicies/{policyName}/groups/{groupId}` */
  iosAddGroup(
    hostName: string,
    policyName: string,
    groupId: string,
    body: MamPolicyAppOrGroupIdPayload,
    options: ApiVersionOptions = {},
    call: RequestOptions = {}
  ): Promise<void> {
    return this.request(
      "PUT",
      fill(`${IOS}/${POLICY}/groups/${GROUP}`, { hostName, policyName, groupId }),
      this.versionQuery(options),
      body,
      call
    );
  }

  /** `GET .../operationResults` */
  getOperationResults(
    hostName: string,
    options: ListOptions = {},
    call: RequestOptions = {}
  ): Promise<Collection<OperationResult>> {
    return this.request("GET", fill(`${TENANT}/operationResults`, { hostName }), this.listQuery(options), undefined, call);
  }

  /** `GET .../statuses/default` */
  getStatuses(hostName: string, options: ApiVersionOptions = {}, call: RequestOptions = {}): Promise<StatusesDefault> {
    return this.request("GET", fill(`${TENANT}/statuses/default`, { hostName }), this.versionQuery(options), undefined, call);
  }

  /** `GET .../users/{userName}/devices` */
  getUserDevices(
    hostName: string,
    userName: string,
    options: ListOptions = {},
    call: RequestOptions = {}
  ): Promise<Collection<Device>> {
    return this.request("GET", fill(DEVICES, { hostName, userName }), this.listQuery(options), undefined, call);
  }

  /** `GET .../users/{userName}/devices/{deviceName}` */
  getUserDeviceByName(
    hostName: string,
    userName: string,
    deviceName: string,
    options: SelectOptions = {},
    call: RequestOptions = {}
  ): Promise<Device> {
    return this.request(
      "GET",
      fill(`${DEVICES}/{deviceName}`, { hostName, userName, deviceName }),
      this.selectQuery(options),
      undefined,
      call
    );
  }

  /** `POST .../users/{userName}/devices/{deviceName}/wipe` */
  wipeUserDevice(
    hostName: string,
    userName: string,
    deviceName: string,
    options: ApiVersionOptions = {},
    call: RequestOptions = {}
  ): Promise<WipeDeviceOperationResult> {
    return this.request(
      "POST",
      fill(`${DEVICES}/{deviceName}/wipe`, { hostName, userName, deviceName }),
      this.versionQuery(options),
      undefined,
      call
    );
  }

  private versionQuery(options: ApiVersionOptions): Record<string, QueryValue> {
    return { "api-version": options.apiVersion ?? this.apiVersion };
  }

  private selectQuery(options: SelectOptions): Record<string, QueryValue> {
    return { "api-version": options.apiVersion ?? this.apiVersion, "$select": options.select };
  }

  private listQuery(options: ListOptions): Record<string, QueryValue> {
    return {
      "api-version": options.apiVersion ?? this.apiVersion,
      "$filter": options.filter,
      "$top": options.top,
      "$select": options.select,
    };
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    if (body !== undefined) {
      assertSafeJson(body, "request body");
    }
    const url = this.buildUrl(path, query);
    let outcome = await this.attempt<T>(method, path, url, body, options);
    for (let attempt = 0; attempt < this.maxRetries && outcome.retryable; attempt += 1) {
      await sleep(outcome.retryAfterMs ?? this.baseDelayMs * (attempt + 1));
      outcome = await this.attempt<T>(method, path, url, body, options);
    }
    if (outcome.error) {
      throw outcome.error;
    }
    return outcome.value as T;
  }

  private async attempt<T>(
    method: string,
    path: string,
    url: URL,
    body: unknown,
    options: RequestOptions
  ): Promise<AttemptOutcome<T>> {
    if (options.signal?.aborted) {
      return { error: new Error("The operation was aborted"), retryable: false };
    }
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, this.timeoutMs);
    const forwardAbort = (): void => controller.abort();
    options.signal?.addEventListener("abort", forwardAbort, { once: true });
    try {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(assertSafeHeaderName(key), assertSafeHeaderValue(key, value));
      }
      headers.set("Accept", "application/json");
      if (this.tokenProvider) {
        const token = await this.tokenProvider.getToken();
        headers.set("Authorization", `Bearer ${assertSafeHeaderValue("Authorization", token)}`);
      }
      const init: RequestInit = { method, headers, signal: controller.signal };
      if (body !== undefined) {
        headers.set("Content-Type", "application/json");
        init.body = JSON.stringify(body);
      }

      const response = await this.fetchFn(url, init);
      const text = await response.text();
      const parsed = parseBody(text, response.ok, response.status);
      if (response.ok) {
        return { value: parsed as T, retryable: false };
      }
      const error = new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      if (response.status === 401 && this.tokenProvider) {
        const sent = headers.get("Authorization")?.slice("Bearer ".length);
        if (sent) {
          this.tokenProvider.invalidate?.(sent);
        }
      }
      const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
      return {
        error,
        retryable: RETRYABLE_STATUS.has(response.status),
        retryAfterMs: Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter * 1000, this.maxRetryAfterMs) : undefined,
      };
    } catch (error) {
      if (timedOut) {
        return { error: new Error(`Timeout of ${this.timeoutMs}ms exceeded for ${method} ${path}`), retryable: true };
      }
      if (options.signal?.aborted) {
        return { error: new Error("The operation was aborted"), retryable: false };
      }
      return { error: error instanceof Error ? error : new Error(String(error)), retryable: true };
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", forwardAbort);
    }
  }
}

/** Convenience factory mirroring `new IntuneClient(options)`. */
export function createClient(options: ClientOptions = {}): IntuneClient {
  return new IntuneClient(options);
}
