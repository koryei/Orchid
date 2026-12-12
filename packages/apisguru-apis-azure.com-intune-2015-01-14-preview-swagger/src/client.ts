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

/** Query-string family accepted by an operation. */
type QueryKind = "v" | "l" | "s";

/** Compact route record: method, path template, query family, operation id, body flag. */
type Route = readonly [method: string, path: string, query: QueryKind, operationId: string, body?: boolean];

/**
 * Single source of truth for every OpenAPI operation: the SDK methods, the
 * endpoint manifest and the MCP tool catalogue are all derived from it.
 */
const ROUTES: Readonly<Record<string, Route>> = {
  getLocations: ["GET", ROOT, "l", "GetLocations"],
  getLocationByHostName: ["GET", `${ROOT}/hostName`, "v", "GetLocationByHostName"],
  androidGetAppsForPolicy: ["GET", `${ANDROID_APPS}/${POLICY}/apps`, "l", "Android_GetAppForMAMPolicy"],
  androidGetPolicies: ["GET", ANDROID, "l", "Android_GetMAMPolicies"],
  androidDeletePolicy: ["DELETE", `${ANDROID}/${POLICY}`, "v", "Android_DeleteMAMPolicy"],
  androidGetPolicyByName: ["GET", `${ANDROID}/${POLICY}`, "s", "Android_GetMAMPolicyByName"],
  androidPatchPolicy: ["PATCH", `${ANDROID}/${POLICY}`, "v", "Android_PatchMAMPolicy", true],
  androidCreateOrUpdatePolicy: ["PUT", `${ANDROID}/${POLICY}`, "v", "Android_CreateOrUpdateMAMPolicy", true],
  androidDeleteApp: ["DELETE", `${ANDROID}/${POLICY}/apps/${APP}`, "v", "Android_DeleteAppForMAMPolicy"],
  androidAddApp: ["PUT", `${ANDROID}/${POLICY}/apps/${APP}`, "v", "Android_AddAppForMAMPolicy", true],
  androidGetGroups: ["GET", `${ANDROID}/${POLICY}/groups`, "v", "Android_GetGroupsForMAMPolicy"],
  androidDeleteGroup: ["DELETE", `${ANDROID}/${POLICY}/groups/${GROUP}`, "v", "Android_DeleteGroupForMAMPolicy"],
  androidAddGroup: ["PUT", `${ANDROID}/${POLICY}/groups/${GROUP}`, "v", "Android_AddGroupForMAMPolicy", true],
  getApps: ["GET", `${TENANT}/apps`, "l", "GetApps"],
  getFlaggedUsers: ["GET", `${TENANT}/flaggedUsers`, "l", "GetMAMFlaggedUsers"],
  getFlaggedUserByName: ["GET", `${TENANT}/flaggedUsers/{userName}`, "s", "GetMAMFlaggedUserByName"],
  getFlaggedEnrolledApps: [
    "GET",
    `${TENANT}/flaggedUsers/{userName}/flaggedEnrolledApps`,
    "l",
    "GetMAMUserFlaggedEnrolledApps",
  ],
  iosGetPolicies: ["GET", IOS, "l", "Ios_GetMAMPolicies"],
  iosDeletePolicy: ["DELETE", `${IOS}/${POLICY}`, "v", "Ios_DeleteMAMPolicy"],
  iosGetPolicyByName: ["GET", `${IOS}/${POLICY}`, "s", "Ios_GetMAMPolicyByName"],
  iosPatchPolicy: ["PATCH", `${IOS}/${POLICY}`, "v", "Ios_PatchMAMPolicy", true],
  iosCreateOrUpdatePolicy: ["PUT", `${IOS}/${POLICY}`, "v", "Ios_CreateOrUpdateMAMPolicy", true],
  iosGetAppsForPolicy: ["GET", `${IOS}/${POLICY}/apps`, "l", "Ios_GetAppForMAMPolicy"],
  iosDeleteApp: ["DELETE", `${IOS}/${POLICY}/apps/${APP}`, "v", "Ios_DeleteAppForMAMPolicy"],
  iosAddApp: ["PUT", `${IOS}/${POLICY}/apps/${APP}`, "v", "Ios_AddAppForMAMPolicy", true],
  iosGetGroups: ["GET", `${IOS}/${POLICY}/groups`, "v", "Ios_GetGroupsForMAMPolicy"],
  iosDeleteGroup: ["DELETE", `${IOS}/${POLICY}/groups/${GROUP}`, "v", "Ios_DeleteGroupForMAMPolicy"],
  iosAddGroup: ["PUT", `${IOS}/${POLICY}/groups/${GROUP}`, "v", "Ios_AddGroupForMAMPolicy", true],
  getOperationResults: ["GET", `${TENANT}/operationResults`, "l", "GetOperationResults"],
  getStatuses: ["GET", `${TENANT}/statuses/default`, "v", "GetMAMStatuses"],
  getUserDevices: ["GET", DEVICES, "l", "GetMAMUserDevices"],
  getUserDeviceByName: ["GET", `${DEVICES}/{deviceName}`, "s", "GetMAMUserDeviceByDeviceName"],
  wipeUserDevice: ["POST", `${DEVICES}/{deviceName}/wipe`, "v", "WipeMAMUserDevice"],
};

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = Object.values(ROUTES).map(
  ([method, path, , operationId]) => ({ method, path, operationId })
);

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

/** Typed operation surface, generated at runtime from the route table. */
export interface IntuneClient {
  getLocations(options?: ListOptions, call?: RequestOptions): Promise<Collection<LocationResource>>;
  getLocationByHostName(options?: ApiVersionOptions, call?: RequestOptions): Promise<LocationResource>;
  androidGetAppsForPolicy(
    hostName: string,
    policyName: string,
    options?: ListOptions,
    call?: RequestOptions
  ): Promise<Collection<Application>>;
  androidGetPolicies(hostName: string, options?: ListOptions, call?: RequestOptions): Promise<Collection<AndroidMamPolicy>>;
  androidDeletePolicy(hostName: string, policyName: string, options?: ApiVersionOptions, call?: RequestOptions): Promise<void>;
  androidGetPolicyByName(
    hostName: string,
    policyName: string,
    options?: SelectOptions,
    call?: RequestOptions
  ): Promise<AndroidMamPolicy>;
  androidPatchPolicy(
    hostName: string,
    policyName: string,
    body: AndroidMamPolicy,
    options?: ApiVersionOptions,
    call?: RequestOptions
  ): Promise<AndroidMamPolicy>;
  androidCreateOrUpdatePolicy(
    hostName: string,
    policyName: string,
    body: AndroidMamPolicy,
    options?: ApiVersionOptions,
    call?: RequestOptions
  ): Promise<AndroidMamPolicy>;
  androidDeleteApp(
    hostName: string,
    policyName: string,
    appName: string,
    options?: ApiVersionOptions,
    call?: RequestOptions
  ): Promise<void>;
  androidAddApp(
    hostName: string,
    policyName: string,
    appName: string,
    body: MamPolicyAppOrGroupIdPayload,
    options?: ApiVersionOptions,
    call?: RequestOptions
  ): Promise<void>;
  androidGetGroups(
    hostName: string,
    policyName: string,
    options?: ApiVersionOptions,
    call?: RequestOptions
  ): Promise<Collection<GroupItem>>;
  androidDeleteGroup(
    hostName: string,
    policyName: string,
    groupId: string,
    options?: ApiVersionOptions,
    call?: RequestOptions
  ): Promise<void>;
  androidAddGroup(
    hostName: string,
    policyName: string,
    groupId: string,
    body: MamPolicyAppOrGroupIdPayload,
    options?: ApiVersionOptions,
    call?: RequestOptions
  ): Promise<void>;
  getApps(hostName: string, options?: ListOptions, call?: RequestOptions): Promise<Collection<Application>>;
  getFlaggedUsers(hostName: string, options?: ListOptions, call?: RequestOptions): Promise<Collection<FlaggedUser>>;
  getFlaggedUserByName(
    hostName: string,
    userName: string,
    options?: SelectOptions,
    call?: RequestOptions
  ): Promise<FlaggedUser>;
  getFlaggedEnrolledApps(
    hostName: string,
    userName: string,
    options?: ListOptions,
    call?: RequestOptions
  ): Promise<Collection<FlaggedEnrolledApp>>;
  iosGetPolicies(hostName: string, options?: ListOptions, call?: RequestOptions): Promise<Collection<IosMamPolicy>>;
  iosDeletePolicy(hostName: string, policyName: string, options?: ApiVersionOptions, call?: RequestOptions): Promise<void>;
  iosGetPolicyByName(
    hostName: string,
    policyName: string,
    options?: SelectOptions,
    call?: RequestOptions
  ): Promise<IosMamPolicy>;
  iosPatchPolicy(
    hostName: string,
    policyName: string,
    body: IosMamPolicy,
    options?: ApiVersionOptions,
    call?: RequestOptions
  ): Promise<IosMamPolicy>;
  iosCreateOrUpdatePolicy(
    hostName: string,
    policyName: string,
    body: IosMamPolicy,
    options?: ApiVersionOptions,
    call?: RequestOptions
  ): Promise<IosMamPolicy>;
  iosGetAppsForPolicy(
    hostName: string,
    policyName: string,
    options?: ListOptions,
    call?: RequestOptions
  ): Promise<Collection<Application>>;
  iosDeleteApp(
    hostName: string,
    policyName: string,
    appName: string,
    options?: ApiVersionOptions,
    call?: RequestOptions
  ): Promise<void>;
  iosAddApp(
    hostName: string,
    policyName: string,
    appName: string,
    body: MamPolicyAppOrGroupIdPayload,
    options?: ApiVersionOptions,
    call?: RequestOptions
  ): Promise<void>;
  iosGetGroups(
    hostName: string,
    policyName: string,
    options?: ApiVersionOptions,
    call?: RequestOptions
  ): Promise<Collection<GroupItem>>;
  iosDeleteGroup(
    hostName: string,
    policyName: string,
    groupId: string,
    options?: ApiVersionOptions,
    call?: RequestOptions
  ): Promise<void>;
  iosAddGroup(
    hostName: string,
    policyName: string,
    groupId: string,
    body: MamPolicyAppOrGroupIdPayload,
    options?: ApiVersionOptions,
    call?: RequestOptions
  ): Promise<void>;
  getOperationResults(
    hostName: string,
    options?: ListOptions,
    call?: RequestOptions
  ): Promise<Collection<OperationResult>>;
  getStatuses(hostName: string, options?: ApiVersionOptions, call?: RequestOptions): Promise<StatusesDefault>;
  getUserDevices(
    hostName: string,
    userName: string,
    options?: ListOptions,
    call?: RequestOptions
  ): Promise<Collection<Device>>;
  getUserDeviceByName(
    hostName: string,
    userName: string,
    deviceName: string,
    options?: SelectOptions,
    call?: RequestOptions
  ): Promise<Device>;
  wipeUserDevice(
    hostName: string,
    userName: string,
    deviceName: string,
    options?: ApiVersionOptions,
    call?: RequestOptions
  ): Promise<WipeDeviceOperationResult>;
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

  static {
    const surface = IntuneClient.prototype as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>;
    for (const [name, [method, path, kind, , hasBody]] of Object.entries(ROUTES)) {
      const placeholders = [...path.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? "");
      surface[name] = function (this: IntuneClient, ...args: unknown[]): Promise<unknown> {
        const params: Record<string, string> = {};
        for (const key of placeholders) {
          params[key] = args.shift() as string;
        }
        const body = hasBody ? args.shift() : undefined;
        const options = (args.shift() ?? {}) as ListOptions;
        const call = (args.shift() ?? {}) as RequestOptions;
        return this.send(method, fill(path, params), this.query(kind, options), body, call);
      };
    }
  }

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

  /** Query string for a route family (`v` version, `s` select, `l` list). */
  private query(kind: QueryKind, options: ListOptions): Record<string, QueryValue> {
    const query: Record<string, QueryValue> = { "api-version": options.apiVersion ?? this.apiVersion };
    if (kind !== "v") {
      query["$select"] = options.select;
      if (kind === "l") {
        query["$filter"] = options.filter;
        query["$top"] = options.top;
      }
    }
    return query;
  }

  /** Execute one route with retries, timeouts and abort forwarding. */
  private async send<T>(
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
