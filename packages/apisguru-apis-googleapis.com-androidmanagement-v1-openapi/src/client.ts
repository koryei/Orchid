/**
 * Zero-dependency TypeScript SDK for the Android Management API
 * (`apisguru-apis-googleapis.com-androidmanagement-v1-openapi`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every outbound request is hardened against SSRF origin overrides, path
 * traversal, prototype pollution, CRLF header injection and token leakage.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v1/enterprises", operationId: "androidmanagement.enterprises.list" },
  { method: "POST", path: "/v1/enterprises", operationId: "androidmanagement.enterprises.create" },
  { method: "POST", path: "/v1/signupUrls", operationId: "androidmanagement.signupUrls.create" },
  { method: "DELETE", path: "/v1/{name}", operationId: "androidmanagement.enterprises.webApps.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "androidmanagement.provisioningInfo.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "androidmanagement.enterprises.webApps.patch" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "androidmanagement.enterprises.devices.operations.cancel" },
  { method: "POST", path: "/v1/{name}:issueCommand", operationId: "androidmanagement.enterprises.devices.issueCommand" },
  { method: "GET", path: "/v1/{parent}/devices", operationId: "androidmanagement.enterprises.devices.list" },
  { method: "GET", path: "/v1/{parent}/enrollmentTokens", operationId: "androidmanagement.enterprises.enrollmentTokens.list" },
  { method: "POST", path: "/v1/{parent}/enrollmentTokens", operationId: "androidmanagement.enterprises.enrollmentTokens.create" },
  { method: "GET", path: "/v1/{parent}/migrationTokens", operationId: "androidmanagement.enterprises.migrationTokens.list" },
  { method: "POST", path: "/v1/{parent}/migrationTokens", operationId: "androidmanagement.enterprises.migrationTokens.create" },
  { method: "GET", path: "/v1/{parent}/policies", operationId: "androidmanagement.enterprises.policies.list" },
  { method: "GET", path: "/v1/{parent}/webApps", operationId: "androidmanagement.enterprises.webApps.list" },
  { method: "POST", path: "/v1/{parent}/webApps", operationId: "androidmanagement.enterprises.webApps.create" },
  { method: "POST", path: "/v1/{parent}/webTokens", operationId: "androidmanagement.enterprises.webTokens.create" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly (string | number)[] | null | undefined;

/** A Google API error payload. */
export interface Status {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly Record<string, unknown>[];
}

/** A long-running operation. */
export interface Operation {
  readonly name?: string;
  readonly done?: boolean;
  readonly error?: Status;
  readonly metadata?: Record<string, unknown>;
  readonly response?: Record<string, unknown>;
}

/** A user-facing message with optional localizations. */
export interface UserFacingMessage {
  readonly defaultMessage?: string;
  readonly localizedMessages?: Record<string, string>;
}

/** Contact details for managed Google Play enterprises. */
export interface ContactInfo {
  readonly contactEmail?: string;
  readonly dataProtectionOfficerEmail?: string;
  readonly dataProtectionOfficerName?: string;
  readonly dataProtectionOfficerPhone?: string;
  readonly euRepresentativeEmail?: string;
  readonly euRepresentativeName?: string;
  readonly euRepresentativePhone?: string;
}

/** Data hosted at an external location and verified against a hash. */
export interface ExternalData {
  readonly url?: string;
  readonly sha256Hash?: string;
}

/** Terms and conditions page shown during provisioning. */
export interface TermsAndConditions {
  readonly content?: UserFacingMessage;
  readonly header?: UserFacingMessage;
}

/** Sign-in details of an enterprise. */
export interface SigninDetail {
  readonly allowPersonalUsage?: "ALLOW_PERSONAL_USAGE_UNSPECIFIED" | "PERSONAL_USAGE_ALLOWED" | "PERSONAL_USAGE_DISALLOWED";
  readonly qrCode?: string;
  readonly signinEnrollmentToken?: string;
  readonly signinUrl?: string;
  readonly tokenTag?: string;
}

/** The configuration applied to an enterprise. */
export interface Enterprise {
  readonly name?: string;
  readonly enterpriseDisplayName?: string;
  readonly appAutoApprovalEnabled?: boolean;
  readonly primaryColor?: number;
  readonly pubsubTopic?: string;
  readonly enabledNotificationTypes?: readonly string[];
  readonly contactInfo?: ContactInfo;
  readonly logo?: ExternalData;
  readonly signinDetails?: readonly SigninDetail[];
  readonly termsAndConditions?: readonly TermsAndConditions[];
}

/** An enterprise signup URL. */
export interface SignupUrl {
  readonly name?: string;
  readonly url?: string;
}

/** An icon for a web app. */
export interface WebAppIcon {
  readonly imageData?: string;
}

/** A web app. */
export interface WebApp {
  readonly name?: string;
  readonly title?: string;
  readonly startUrl?: string;
  readonly displayMode?: "DISPLAY_MODE_UNSPECIFIED" | "MINIMAL_UI" | "STANDALONE" | "FULL_SCREEN";
  readonly versionCode?: string;
  readonly icons?: readonly WebAppIcon[];
}

/** A user belonging to an enterprise. */
export interface User {
  readonly accountIdentifier?: string;
}

/** An enrollment token. */
export interface EnrollmentToken {
  readonly name?: string;
  readonly value?: string;
  readonly qrCode?: string;
  readonly duration?: string;
  readonly expirationTimestamp?: string;
  readonly additionalData?: string;
  readonly oneTimeOnly?: boolean;
  readonly policyName?: string;
  readonly allowPersonalUsage?: "ALLOW_PERSONAL_USAGE_UNSPECIFIED" | "PERSONAL_USAGE_ALLOWED" | "PERSONAL_USAGE_DISALLOWED";
  readonly user?: User;
}

/** A migration token. */
export interface MigrationToken {
  readonly name?: string;
  readonly value?: string;
  readonly device?: string;
  readonly createTime?: string;
  readonly expireTime?: string;
  readonly additionalData?: string;
  readonly deviceId?: string;
  readonly userId?: string;
  readonly policy?: string;
  readonly ttl?: string;
  readonly managementMode?:
    | "MANAGEMENT_MODE_UNSPECIFIED"
    | "WORK_PROFILE_PERSONALLY_OWNED"
    | "WORK_PROFILE_COMPANY_OWNED"
    | "FULLY_MANAGED";
}

/** A web token used to access the managed Google Play iframe. */
export interface WebToken {
  readonly name?: string;
  readonly value?: string;
  readonly parentFrameUrl?: string;
  readonly permissions?: readonly string[];
  readonly enabledFeatures?: readonly string[];
}

/** A policy resource governing a managed device and its apps. */
export interface Policy {
  readonly name?: string;
  readonly version?: string;
  readonly applications?: readonly ApplicationPolicy[];
  readonly passwordPolicies?: readonly PasswordRequirements[];
  readonly defaultPermissionPolicy?: "PERMISSION_POLICY_UNSPECIFIED" | "PROMPT" | "GRANT" | "DENY";
  readonly cameraDisabled?: boolean;
  readonly cameraAccess?: "CAMERA_ACCESS_UNSPECIFIED" | "CAMERA_ACCESS_USER_CHOICE" | "CAMERA_ACCESS_DISABLED" | "CAMERA_ACCESS_ENFORCED";
  readonly debuggingFeaturesAllowed?: boolean;
  readonly keyguardDisabled?: boolean;
  readonly screenCaptureDisabled?: boolean;
  readonly playStoreMode?: "PLAY_STORE_MODE_UNSPECIFIED" | "WHITELIST" | "BLACKLIST";
  readonly stayOnPluggedModes?: readonly string[];
  readonly statusReportingSettings?: StatusReportingSettings;
  readonly alwaysOnVpnPackage?: AlwaysOnVpnPackage;
  readonly advancedSecurityOverrides?: AdvancedSecurityOverrides;
  readonly personalUsagePolicies?: PersonalUsagePolicies;
}

/** Policy for an individual app. */
export interface ApplicationPolicy {
  readonly packageName?: string;
  readonly installType?: string;
  readonly autoUpdateMode?: string;
  readonly defaultPermissionPolicy?: string;
  readonly disabled?: boolean;
  readonly minimumVersionCode?: number;
  readonly workProfileWidgets?: string;
}

/** Password requirements for unlocking a device. */
export interface PasswordRequirements {
  readonly passwordQuality?: string;
  readonly passwordMinimumLength?: number;
  readonly passwordHistoryLength?: number;
  readonly passwordExpirationTimeout?: string;
  readonly maximumFailedPasswordsForWipe?: number;
  readonly passwordScope?: "SCOPE_UNSPECIFIED" | "SCOPE_DEVICE" | "SCOPE_PROFILE";
}

/** Settings controlling the behavior of status reports. */
export interface StatusReportingSettings {
  readonly applicationReportsEnabled?: boolean;
  readonly deviceSettingsEnabled?: boolean;
  readonly softwareInfoEnabled?: boolean;
  readonly networkInfoEnabled?: boolean;
  readonly memoryInfoEnabled?: boolean;
  readonly hardwareStatusEnabled?: boolean;
  readonly displayInfoEnabled?: boolean;
  readonly powerManagementEventsEnabled?: boolean;
  readonly systemPropertiesEnabled?: boolean;
  readonly commonCriteriaModeEnabled?: boolean;
  readonly applicationReportingSettings?: { readonly includeRemovedApps?: boolean };
}

/** Configuration for an always-on VPN connection. */
export interface AlwaysOnVpnPackage {
  readonly packageName?: string;
  readonly lockdownEnabled?: boolean;
}

/** Advanced security settings. */
export interface AdvancedSecurityOverrides {
  readonly commonCriteriaMode?: string;
  readonly developerSettings?: string;
  readonly googlePlayProtectVerifyApps?: string;
  readonly mtePolicy?: string;
  readonly untrustedAppsPolicy?: string;
  readonly personalAppsThatCanReadWorkNotifications?: readonly string[];
}

/** Policies controlling personal usage on a company-owned device. */
export interface PersonalUsagePolicies {
  readonly cameraDisabled?: boolean;
  readonly screenCaptureDisabled?: boolean;
  readonly maxDaysWithWorkOff?: number;
  readonly personalPlayStoreMode?: string;
  readonly accountTypesWithManagementDisabled?: readonly string[];
  readonly personalApplications?: readonly { readonly packageName?: string; readonly installType?: string }[];
}

/** A device owned by an enterprise. */
export interface Device {
  readonly name?: string;
  readonly state?: string;
  readonly appliedState?: string;
  readonly appliedPolicyName?: string;
  readonly appliedPolicyVersion?: string;
  readonly policyName?: string;
  readonly policyCompliant?: boolean;
  readonly managementMode?: string;
  readonly ownership?: string;
  readonly apiLevel?: number;
  readonly enrollmentTime?: string;
  readonly lastPolicySyncTime?: string;
  readonly lastStatusReportTime?: string;
  readonly userName?: string;
  readonly hardwareInfo?: Record<string, unknown>;
  readonly softwareInfo?: Record<string, unknown>;
  readonly memoryInfo?: Record<string, unknown>;
  readonly networkInfo?: Record<string, unknown>;
  readonly disabledReason?: UserFacingMessage;
  readonly nonComplianceDetails?: readonly Record<string, unknown>[];
  readonly applicationReports?: readonly Record<string, unknown>[];
}

/** Information about a device that is available during setup. */
export interface ProvisioningInfo {
  readonly name?: string;
  readonly enterprise?: string;
  readonly brand?: string;
  readonly model?: string;
  readonly apiLevel?: number;
  readonly managementMode?: "MANAGEMENT_MODE_UNSPECIFIED" | "DEVICE_OWNER" | "PROFILE_OWNER";
  readonly ownership?: "OWNERSHIP_UNSPECIFIED" | "COMPANY_OWNED" | "PERSONALLY_OWNED";
}

/** A command issued to a device. */
export interface Command {
  readonly type?: string;
  readonly createTime?: string;
  readonly duration?: string;
  readonly userName?: string;
  readonly newPassword?: string;
  readonly errorCode?: string;
  readonly resetPasswordFlags?: readonly string[];
  readonly clearAppsDataParams?: { readonly packageNames?: readonly string[] };
  readonly startLostModeParams?: Record<string, unknown>;
  readonly stopLostModeParams?: Record<string, unknown>;
}

/** Response to a request to list enterprises. */
export interface ListEnterprisesResponse {
  readonly enterprises?: readonly Enterprise[];
  readonly nextPageToken?: string;
}

/** Response to a request to list devices. */
export interface ListDevicesResponse {
  readonly devices?: readonly Device[];
  readonly nextPageToken?: string;
}

/** Response to a request to list enrollment tokens. */
export interface ListEnrollmentTokensResponse {
  readonly enrollmentTokens?: readonly EnrollmentToken[];
  readonly nextPageToken?: string;
}

/** Response to a request to list migration tokens. */
export interface ListMigrationTokensResponse {
  readonly migrationTokens?: readonly MigrationToken[];
  readonly nextPageToken?: string;
}

/** Response to a request to list policies. */
export interface ListPoliciesResponse {
  readonly policies?: readonly Policy[];
  readonly nextPageToken?: string;
}

/** Response to a request to list web apps. */
export interface ListWebAppsResponse {
  readonly webApps?: readonly WebApp[];
  readonly nextPageToken?: string;
}

/** A generic empty response body. */
export type Empty = Record<string, unknown>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth access token sent as `Authorization: Bearer`. */
  accessToken?: string;
  /** Single-flight OAuth token provider used when no static token is supplied. */
  getAccessToken?: () => Promise<string> | string;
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

/** Query parameters shared by every Google API method. */
export interface StandardParams {
  xgafv?: "1" | "2";
  accessToken?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
}

/** Pagination parameters shared by list methods. */
export interface PageParams {
  pageSize?: number;
  pageToken?: string;
}

/** Parameters of `enterprises.list`. */
export interface EnterprisesListParams extends StandardParams, PageParams {
  projectId?: string;
  view?: "ENTERPRISE_VIEW_UNSPECIFIED" | "BASIC";
}

/** Parameters of `enterprises.create`. */
export interface EnterprisesCreateParams extends StandardParams {
  agreementAccepted?: boolean;
  enterpriseToken?: string;
  projectId?: string;
  signupUrlName?: string;
}

/** Parameters of `signupUrls.create`. */
export interface SignupUrlsCreateParams extends StandardParams {
  callbackUrl?: string;
  projectId?: string;
}

/** Parameters of `enterprises.webApps.delete`. */
export interface WebAppsDeleteParams extends StandardParams {
  wipeDataFlags?: readonly ("WIPE_DATA_FLAG_UNSPECIFIED" | "PRESERVE_RESET_PROTECTION_DATA" | "WIPE_EXTERNAL_STORAGE")[];
  wipeReasonMessage?: string;
}

/** Parameters of `provisioningInfo.get`. */
export interface ProvisioningInfoGetParams extends StandardParams, PageParams {
  filter?: string;
}

/** Parameters of `enterprises.webApps.patch`. */
export interface WebAppsPatchParams extends StandardParams {
  updateMask?: string;
}

/** Parameters of `enterprises.devices.issueCommand`. */
export type DevicesIssueCommandParams = StandardParams;

/** Parameters of `enterprises.devices.operations.cancel`. */
export type OperationsCancelParams = StandardParams;

/** Parameters of `enterprises.devices.list`. */
export type DevicesListParams = StandardParams & PageParams;

/** Parameters of `enterprises.enrollmentTokens.list`. */
export type EnrollmentTokensListParams = StandardParams & PageParams;

/** Parameters of `enterprises.enrollmentTokens.create`. */
export type EnrollmentTokensCreateParams = StandardParams;

/** Parameters of `enterprises.migrationTokens.list`. */
export type MigrationTokensListParams = StandardParams & PageParams;

/** Parameters of `enterprises.migrationTokens.create`. */
export type MigrationTokensCreateParams = StandardParams;

/** Parameters of `enterprises.policies.list`. */
export type PoliciesListParams = StandardParams & PageParams;

/** Parameters of `enterprises.webApps.list`. */
export type WebAppsListParams = StandardParams & PageParams;

/** Parameters of `enterprises.webApps.create`. */
export type WebAppsCreateParams = StandardParams;

/** Parameters of `enterprises.webTokens.create`. */
export type WebTokensCreateParams = StandardParams;

const DEFAULT_BASE_URL = "https://androidmanagement.googleapis.com/";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set<string>(["__proto__", "prototype", "constructor"]);
const ALLOWED_PROTOCOLS: ReadonlySet<string> = new Set<string>(["https:", "http:"]);
const MAX_HEADER_LENGTH = 8192;
const MAX_PATH_PARAM_LENGTH = 1024;

/** Redact bearer tokens and OAuth query credentials from diagnostic text. */
export function redactSecrets(text: string): string {
  return text
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, "$1[REDACTED]")
    .replace(/((?:access_token|oauth_token|key|token)=)[^&\s"']+/gi, "$1[REDACTED]");
}

/** Reject CRLF, control characters and oversized values before they reach `Headers`. */
export function sanitizeHeaderValue(value: string): string {
  if (value.length > MAX_HEADER_LENGTH) {
    throw new Error("Header value exceeds the maximum permitted length");
  }
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value.trim();
}

/** Reject CRLF and NUL bytes inside a header name. */
export function sanitizeHeaderName(name: string): string {
  if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Deep-copy a JSON value while dropping prototype-polluting keys and cycles. */
export function sanitizePayload<T>(value: T, depth = 0, seen: ReadonlySet<object> = new Set<object>()): T {
  if (depth > 64) {
    throw new Error("Payload nesting depth exceeded");
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (seen.has(value as object)) {
    throw new Error("Cyclic payload rejected");
  }
  const nextSeen = new Set<object>(seen).add(value as object);
  if (Array.isArray(value)) {
    const list = value.map((item) => sanitizePayload(item, depth + 1, nextSeen));
    return list as unknown as T;
  }
  const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.has(key)) {
      continue;
    }
    out[key] = sanitizePayload(entry, depth + 1, nextSeen);
  }
  return out as T;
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

/** Join an API root with a concrete path, refusing cross-origin results. */
export function joinUrl(baseUrl: string, path: string): URL {
  const base = new URL(baseUrl);
  if (!ALLOWED_PROTOCOLS.has(base.protocol)) {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username !== "" || base.password !== "") {
    throw new Error("Credentials embedded in base URL are rejected");
  }
  if (path.startsWith("//") || path.includes("\\") || /[\r\n\u0000]/.test(path)) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  return url;
}

/** Substitute `{param}` placeholders, rejecting traversal sequences. */
export function expandPath(template: string, params: Record<string, string | number | boolean | undefined>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const raw = Object.prototype.hasOwnProperty.call(params, key) ? params[key] : undefined;
    if (raw === undefined || raw === "") {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    const text = String(raw);
    if (text.length > MAX_PATH_PARAM_LENGTH) {
      throw new Error(`Path parameter too long: ${key}`);
    }
    if (/[\u0000-\u001f\u007f\\\r\n]/.test(text)) {
      throw new Error(`Unsafe path parameter: ${key}`);
    }
    const segments = text.split("/");
    for (const segment of segments) {
      const decoded = decodeURIComponent(segment).replace(/%2e/gi, ".").replace(/%2f/gi, "/").replace(/%5c/gi, "\\");
      if (segment === "" || decoded === "." || decoded === ".." || /[\\/]/.test(decoded)) {
        throw new Error(`Unsafe path parameter: ${key}`);
      }
    }
    return segments.map((segment) => encodeURIComponent(segment)).join("/");
  });
}

function appendQuery(url: URL, query: Record<string, QueryValue>): void {
  for (const [key, value] of Object.entries(query)) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new Error(`Unsafe query parameter: ${key}`);
    }
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        url.searchParams.append(key, String(item));
      }
    } else {
      url.searchParams.set(key, String(value));
    }
  }
}

function standardQuery(params: StandardParams): Record<string, QueryValue> {
  return {
    "$.xgafv": params.xgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

interface RequestConfig {
  pathParams?: Record<string, string | number | boolean | undefined>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  signal?: AbortSignal;
}

/**
 * Typed client for the Android Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.ACCESS_TOKEN });
 * const policies = await client.policiesList("enterprises/LC0123456");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly tokenProvider: (() => Promise<string> | string) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private inFlightToken: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    for (const [name, value] of Object.entries(options.headers ?? {})) {
      sanitizeHeaderName(name);
      sanitizeHeaderValue(value);
    }
    if (options.accessToken !== undefined) {
      sanitizeHeaderValue(options.accessToken);
    }
    this.accessToken = options.accessToken;
    this.tokenProvider = options.getAccessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Resolve the bearer token, collapsing concurrent refreshes into one flight. */
  private async resolveToken(): Promise<string | undefined> {
    if (this.accessToken !== undefined) {
      return this.accessToken;
    }
    const provider = this.tokenProvider;
    if (!provider) {
      return undefined;
    }
    if (this.inFlightToken === null) {
      this.inFlightToken = Promise.resolve()
        .then(() => provider())
        .then((token) => {
          if (typeof token !== "string" || token.length === 0) {
            throw new Error("OAuth token provider returned an empty token");
          }
          return token;
        })
        .finally(() => {
          this.inFlightToken = null;
        });
    }
    return this.inFlightToken;
  }

  /** Build a fully-qualified URL for a path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string | number | boolean | undefined> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const url = joinUrl(this.baseUrl, expandPath(pathTemplate, pathParams));
    appendQuery(url, query);
    return url;
  }

  /** `GET /v1/enterprises` - lists EMM-managed enterprises. */
  async enterprisesList(params: EnterprisesListParams = {}, options: RequestOptions = {}): Promise<ListEnterprisesResponse> {
    return this.request<ListEnterprisesResponse>("GET", "/v1/enterprises", {
      query: { ...standardQuery(params), pageSize: params.pageSize, pageToken: params.pageToken, projectId: params.projectId, view: params.view },
      signal: options.signal,
    });
  }

  /** `POST /v1/enterprises` - creates an enterprise. */
  async enterprisesCreate(body: Enterprise, params: EnterprisesCreateParams = {}, options: RequestOptions = {}): Promise<Enterprise> {
    return this.request<Enterprise>("POST", "/v1/enterprises", {
      query: {
        ...standardQuery(params),
        agreementAccepted: params.agreementAccepted,
        enterpriseToken: params.enterpriseToken,
        projectId: params.projectId,
        signupUrlName: params.signupUrlName,
      },
      body,
      signal: options.signal,
    });
  }

  /** `POST /v1/signupUrls` - creates an enterprise signup URL. */
  async signupUrlsCreate(params: SignupUrlsCreateParams = {}, options: RequestOptions = {}): Promise<SignupUrl> {
    return this.request<SignupUrl>("POST", "/v1/signupUrls", {
      query: { ...standardQuery(params), callbackUrl: params.callbackUrl, projectId: params.projectId },
      signal: options.signal,
    });
  }

  /** `DELETE /v1/{name}` - deletes a web app. */
  async webAppsDelete(name: string, params: WebAppsDeleteParams = {}, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1/{name}", {
      pathParams: { name },
      query: { ...standardQuery(params), wipeDataFlags: params.wipeDataFlags, wipeReasonMessage: params.wipeReasonMessage },
      signal: options.signal,
    });
  }

  /** `GET /v1/{name}` - gets device provisioning information. */
  async provisioningInfoGet(name: string, params: ProvisioningInfoGetParams = {}, options: RequestOptions = {}): Promise<ProvisioningInfo> {
    return this.request<ProvisioningInfo>("GET", "/v1/{name}", {
      pathParams: { name },
      query: { ...standardQuery(params), filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
      signal: options.signal,
    });
  }

  /** `PATCH /v1/{name}` - updates a web app. */
  async webAppsPatch(name: string, body: WebApp, params: WebAppsPatchParams = {}, options: RequestOptions = {}): Promise<WebApp> {
    return this.request<WebApp>("PATCH", "/v1/{name}", {
      pathParams: { name },
      query: { ...standardQuery(params), updateMask: params.updateMask },
      body,
      signal: options.signal,
    });
  }

  /** `POST /v1/{name}:cancel` - cancels a long-running operation. */
  async operationsCancel(name: string, params: OperationsCancelParams = {}, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>("POST", "/v1/{name}:cancel", {
      pathParams: { name },
      query: { ...standardQuery(params) },
      signal: options.signal,
    });
  }

  /** `POST /v1/{name}:issueCommand` - issues a command to a device. */
  async devicesIssueCommand(
    name: string,
    body: Command,
    params: DevicesIssueCommandParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{name}:issueCommand", {
      pathParams: { name },
      query: { ...standardQuery(params) },
      body,
      signal: options.signal,
    });
  }

  /** `GET /v1/{parent}/devices` - lists devices for an enterprise. */
  async devicesList(parent: string, params: DevicesListParams = {}, options: RequestOptions = {}): Promise<ListDevicesResponse> {
    return this.request<ListDevicesResponse>("GET", "/v1/{parent}/devices", {
      pathParams: { parent },
      query: { ...standardQuery(params), pageSize: params.pageSize, pageToken: params.pageToken },
      signal: options.signal,
    });
  }

  /** `GET /v1/{parent}/enrollmentTokens` - lists enrollment tokens. */
  async enrollmentTokensList(
    parent: string,
    params: EnrollmentTokensListParams = {},
    options: RequestOptions = {}
  ): Promise<ListEnrollmentTokensResponse> {
    return this.request<ListEnrollmentTokensResponse>("GET", "/v1/{parent}/enrollmentTokens", {
      pathParams: { parent },
      query: { ...standardQuery(params), pageSize: params.pageSize, pageToken: params.pageToken },
      signal: options.signal,
    });
  }

  /** `POST /v1/{parent}/enrollmentTokens` - creates an enrollment token. */
  async enrollmentTokensCreate(
    parent: string,
    body: EnrollmentToken,
    params: EnrollmentTokensCreateParams = {},
    options: RequestOptions = {}
  ): Promise<EnrollmentToken> {
    return this.request<EnrollmentToken>("POST", "/v1/{parent}/enrollmentTokens", {
      pathParams: { parent },
      query: { ...standardQuery(params) },
      body,
      signal: options.signal,
    });
  }

  /** `GET /v1/{parent}/migrationTokens` - lists migration tokens. */
  async migrationTokensList(
    parent: string,
    params: MigrationTokensListParams = {},
    options: RequestOptions = {}
  ): Promise<ListMigrationTokensResponse> {
    return this.request<ListMigrationTokensResponse>("GET", "/v1/{parent}/migrationTokens", {
      pathParams: { parent },
      query: { ...standardQuery(params), pageSize: params.pageSize, pageToken: params.pageToken },
      signal: options.signal,
    });
  }

  /** `POST /v1/{parent}/migrationTokens` - creates a migration token. */
  async migrationTokensCreate(
    parent: string,
    body: MigrationToken,
    params: MigrationTokensCreateParams = {},
    options: RequestOptions = {}
  ): Promise<MigrationToken> {
    return this.request<MigrationToken>("POST", "/v1/{parent}/migrationTokens", {
      pathParams: { parent },
      query: { ...standardQuery(params) },
      body,
      signal: options.signal,
    });
  }

  /** `GET /v1/{parent}/policies` - lists policies for an enterprise. */
  async policiesList(parent: string, params: PoliciesListParams = {}, options: RequestOptions = {}): Promise<ListPoliciesResponse> {
    return this.request<ListPoliciesResponse>("GET", "/v1/{parent}/policies", {
      pathParams: { parent },
      query: { ...standardQuery(params), pageSize: params.pageSize, pageToken: params.pageToken },
      signal: options.signal,
    });
  }

  /** `GET /v1/{parent}/webApps` - lists web apps for an enterprise. */
  async webAppsList(parent: string, params: WebAppsListParams = {}, options: RequestOptions = {}): Promise<ListWebAppsResponse> {
    return this.request<ListWebAppsResponse>("GET", "/v1/{parent}/webApps", {
      pathParams: { parent },
      query: { ...standardQuery(params), pageSize: params.pageSize, pageToken: params.pageToken },
      signal: options.signal,
    });
  }

  /** `POST /v1/{parent}/webApps` - creates a web app. */
  async webAppsCreate(parent: string, body: WebApp, params: WebAppsCreateParams = {}, options: RequestOptions = {}): Promise<WebApp> {
    return this.request<WebApp>("POST", "/v1/{parent}/webApps", {
      pathParams: { parent },
      query: { ...standardQuery(params) },
      body,
      signal: options.signal,
    });
  }

  /** `POST /v1/{parent}/webTokens` - creates a web token. */
  async webTokensCreate(parent: string, body: WebToken, params: WebTokensCreateParams = {}, options: RequestOptions = {}): Promise<WebToken> {
    return this.request<WebToken>("POST", "/v1/{parent}/webTokens", {
      pathParams: { parent },
      query: { ...standardQuery(params) },
      body,
      signal: options.signal,
    });
  }

  private async request<T>(method: string, pathTemplate: string, config: RequestConfig = {}): Promise<T> {
    const url = this.buildUrl(pathTemplate, config.pathParams ?? {}, config.query ?? {});
    const payload = config.body === undefined ? undefined : JSON.stringify(sanitizePayload(config.body));
    const token = await this.resolveToken();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (config.signal?.aborted) {
        throw new Error("Request aborted by caller");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      config.signal?.addEventListener("abort", forwardAbort, { once: true });
      if (config.signal?.aborted) {
        controller.abort();
      }
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(redactSecrets(`HTTP ${response.status} for ${method} ${pathTemplate}`), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (config.signal?.aborted) {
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
        config.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
