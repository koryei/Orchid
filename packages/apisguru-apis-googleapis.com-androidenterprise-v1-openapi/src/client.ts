/**
 * Zero-dependency TypeScript SDK for the Google Play EMM API
 * (`apisguru-apis-googleapis.com-androidenterprise-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Hostile input is rejected at the boundary: origin overrides (SSRF), path
 * traversal, prototype pollution, CRLF header injection, oversized or deeply
 * nested payloads, and credential leakage into error messages.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/androidenterprise/v1/enterprises", operationId: "androidenterprise.enterprises.list" },
  {
    method: "POST",
    path: "/androidenterprise/v1/enterprises/acknowledgeNotificationSet",
    operationId: "androidenterprise.enterprises.acknowledgeNotificationSet",
  },
  {
    method: "POST",
    path: "/androidenterprise/v1/enterprises/completeSignup",
    operationId: "androidenterprise.enterprises.completeSignup",
  },
  { method: "POST", path: "/androidenterprise/v1/enterprises/enroll", operationId: "androidenterprise.enterprises.enroll" },
  {
    method: "POST",
    path: "/androidenterprise/v1/enterprises/pullNotificationSet",
    operationId: "androidenterprise.enterprises.pullNotificationSet",
  },
  {
    method: "POST",
    path: "/androidenterprise/v1/enterprises/signupUrl",
    operationId: "androidenterprise.enterprises.generateSignupUrl",
  },
  { method: "GET", path: "/androidenterprise/v1/enterprises/{enterpriseId}", operationId: "androidenterprise.enterprises.get" },
  {
    method: "PUT",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/account",
    operationId: "androidenterprise.enterprises.setAccount",
  },
  {
    method: "POST",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/createEnrollmentToken",
    operationId: "androidenterprise.enterprises.createEnrollmentToken",
  },
  {
    method: "POST",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/createWebToken",
    operationId: "androidenterprise.enterprises.createWebToken",
  },
  {
    method: "GET",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/groupLicenses",
    operationId: "androidenterprise.grouplicenses.list",
  },
  {
    method: "GET",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/groupLicenses/{groupLicenseId}",
    operationId: "androidenterprise.grouplicenses.get",
  },
  {
    method: "GET",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/groupLicenses/{groupLicenseId}/users",
    operationId: "androidenterprise.grouplicenseusers.list",
  },
  {
    method: "GET",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/products",
    operationId: "androidenterprise.products.list",
  },
  {
    method: "GET",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/products/{productId}",
    operationId: "androidenterprise.products.get",
  },
  {
    method: "GET",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/products/{productId}/appRestrictionsSchema",
    operationId: "androidenterprise.products.getAppRestrictionsSchema",
  },
  {
    method: "POST",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/products/{productId}/approve",
    operationId: "androidenterprise.products.approve",
  },
  {
    method: "POST",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/products/{productId}/generateApprovalUrl",
    operationId: "androidenterprise.products.generateApprovalUrl",
  },
  {
    method: "GET",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/products/{productId}/managedConfigurationsSettings",
    operationId: "androidenterprise.managedconfigurationssettings.list",
  },
  {
    method: "GET",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/products/{productId}/permissions",
    operationId: "androidenterprise.products.getPermissions",
  },
  {
    method: "POST",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/products/{productId}/unapprove",
    operationId: "androidenterprise.products.unapprove",
  },
  {
    method: "POST",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/sendTestPushNotification",
    operationId: "androidenterprise.enterprises.sendTestPushNotification",
  },
  {
    method: "GET",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/serviceAccount",
    operationId: "androidenterprise.enterprises.getServiceAccount",
  },
  {
    method: "GET",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/serviceAccountKeys",
    operationId: "androidenterprise.serviceaccountkeys.list",
  },
  {
    method: "POST",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/serviceAccountKeys",
    operationId: "androidenterprise.serviceaccountkeys.insert",
  },
  {
    method: "DELETE",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/serviceAccountKeys/{keyId}",
    operationId: "androidenterprise.serviceaccountkeys.delete",
  },
  {
    method: "GET",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/storeLayout",
    operationId: "androidenterprise.enterprises.getStoreLayout",
  },
  {
    method: "PUT",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/storeLayout",
    operationId: "androidenterprise.enterprises.setStoreLayout",
  },
  {
    method: "GET",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/storeLayout/pages",
    operationId: "androidenterprise.storelayoutpages.list",
  },
  {
    method: "POST",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/storeLayout/pages",
    operationId: "androidenterprise.storelayoutpages.insert",
  },
  {
    method: "DELETE",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/storeLayout/pages/{pageId}",
    operationId: "androidenterprise.storelayoutpages.delete",
  },
  {
    method: "GET",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/storeLayout/pages/{pageId}",
    operationId: "androidenterprise.storelayoutpages.get",
  },
  {
    method: "PUT",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/storeLayout/pages/{pageId}",
    operationId: "androidenterprise.storelayoutpages.update",
  },
  {
    method: "GET",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/storeLayout/pages/{pageId}/clusters",
    operationId: "androidenterprise.storelayoutclusters.list",
  },
  {
    method: "POST",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/storeLayout/pages/{pageId}/clusters",
    operationId: "androidenterprise.storelayoutclusters.insert",
  },
  {
    method: "DELETE",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/storeLayout/pages/{pageId}/clusters/{clusterId}",
    operationId: "androidenterprise.storelayoutclusters.delete",
  },
  {
    method: "GET",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/storeLayout/pages/{pageId}/clusters/{clusterId}",
    operationId: "androidenterprise.storelayoutclusters.get",
  },
  {
    method: "PUT",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/storeLayout/pages/{pageId}/clusters/{clusterId}",
    operationId: "androidenterprise.storelayoutclusters.update",
  },
  {
    method: "POST",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/unenroll",
    operationId: "androidenterprise.enterprises.unenroll",
  },
  { method: "GET", path: "/androidenterprise/v1/enterprises/{enterpriseId}/users", operationId: "androidenterprise.users.list" },
  { method: "POST", path: "/androidenterprise/v1/enterprises/{enterpriseId}/users", operationId: "androidenterprise.users.insert" },
  {
    method: "DELETE",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}",
    operationId: "androidenterprise.users.delete",
  },
  {
    method: "GET",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}",
    operationId: "androidenterprise.users.get",
  },
  {
    method: "PUT",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}",
    operationId: "androidenterprise.users.update",
  },
  {
    method: "POST",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/authenticationToken",
    operationId: "androidenterprise.users.generateAuthenticationToken",
  },
  {
    method: "GET",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/availableProductSet",
    operationId: "androidenterprise.users.getAvailableProductSet",
  },
  {
    method: "PUT",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/availableProductSet",
    operationId: "androidenterprise.users.setAvailableProductSet",
  },
  {
    method: "DELETE",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/deviceAccess",
    operationId: "androidenterprise.users.revokeDeviceAccess",
  },
  {
    method: "GET",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices",
    operationId: "androidenterprise.devices.list",
  },
  {
    method: "GET",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices/{deviceId}",
    operationId: "androidenterprise.devices.get",
  },
  {
    method: "PUT",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices/{deviceId}",
    operationId: "androidenterprise.devices.update",
  },
  {
    method: "POST",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices/{deviceId}/forceReportUpload",
    operationId: "androidenterprise.devices.forceReportUpload",
  },
  {
    method: "GET",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices/{deviceId}/installs",
    operationId: "androidenterprise.installs.list",
  },
  {
    method: "DELETE",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices/{deviceId}/installs/{installId}",
    operationId: "androidenterprise.installs.delete",
  },
  {
    method: "GET",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices/{deviceId}/installs/{installId}",
    operationId: "androidenterprise.installs.get",
  },
  {
    method: "PUT",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices/{deviceId}/installs/{installId}",
    operationId: "androidenterprise.installs.update",
  },
  {
    method: "GET",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices/{deviceId}/managedConfigurationsForDevice",
    operationId: "androidenterprise.managedconfigurationsfordevice.list",
  },
  {
    method: "DELETE",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices/{deviceId}/managedConfigurationsForDevice/{managedConfigurationForDeviceId}",
    operationId: "androidenterprise.managedconfigurationsfordevice.delete",
  },
  {
    method: "GET",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices/{deviceId}/managedConfigurationsForDevice/{managedConfigurationForDeviceId}",
    operationId: "androidenterprise.managedconfigurationsfordevice.get",
  },
  {
    method: "PUT",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices/{deviceId}/managedConfigurationsForDevice/{managedConfigurationForDeviceId}",
    operationId: "androidenterprise.managedconfigurationsfordevice.update",
  },
  {
    method: "GET",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices/{deviceId}/state",
    operationId: "androidenterprise.devices.getState",
  },
  {
    method: "PUT",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices/{deviceId}/state",
    operationId: "androidenterprise.devices.setState",
  },
  {
    method: "GET",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/entitlements",
    operationId: "androidenterprise.entitlements.list",
  },
  {
    method: "DELETE",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/entitlements/{entitlementId}",
    operationId: "androidenterprise.entitlements.delete",
  },
  {
    method: "GET",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/entitlements/{entitlementId}",
    operationId: "androidenterprise.entitlements.get",
  },
  {
    method: "PUT",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/entitlements/{entitlementId}",
    operationId: "androidenterprise.entitlements.update",
  },
  {
    method: "GET",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/managedConfigurationsForUser",
    operationId: "androidenterprise.managedconfigurationsforuser.list",
  },
  {
    method: "DELETE",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/managedConfigurationsForUser/{managedConfigurationForUserId}",
    operationId: "androidenterprise.managedconfigurationsforuser.delete",
  },
  {
    method: "GET",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/managedConfigurationsForUser/{managedConfigurationForUserId}",
    operationId: "androidenterprise.managedconfigurationsforuser.get",
  },
  {
    method: "PUT",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/managedConfigurationsForUser/{managedConfigurationForUserId}",
    operationId: "androidenterprise.managedconfigurationsforuser.update",
  },
  {
    method: "GET",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/webApps",
    operationId: "androidenterprise.webapps.list",
  },
  {
    method: "POST",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/webApps",
    operationId: "androidenterprise.webapps.insert",
  },
  {
    method: "DELETE",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/webApps/{webAppId}",
    operationId: "androidenterprise.webapps.delete",
  },
  {
    method: "GET",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/webApps/{webAppId}",
    operationId: "androidenterprise.webapps.get",
  },
  {
    method: "PUT",
    path: "/androidenterprise/v1/enterprises/{enterpriseId}/webApps/{webAppId}",
    operationId: "androidenterprise.webapps.update",
  },
  {
    method: "GET",
    path: "/androidenterprise/v1/permissions/{permissionId}",
    operationId: "androidenterprise.permissions.get",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Loose JSON shape returned by the Google Play EMM API. */
export type JsonObject = Record<string, unknown>;

/** A request body accepted by an operation that defines one. */
export type RequestBody = JsonObject | undefined;

/** Path parameters substituted into an endpoint path template. */
export type PathParams = Record<string, string | number>;

/** Query parameters for a single call. */
export type QueryParams = Record<string, QueryValue>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional OAuth access token sent as a bearer credential. */
  accessToken?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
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
  /**
   * Async credential source. Concurrent requests share a single in-flight
   * refresh promise, so a token race can never issue duplicate refreshes.
   */
  accessTokenProvider?: () => Promise<string>;
  /** Maximum accepted JSON body nesting depth (default 32). */
  maxBodyDepth?: number;
  /** Maximum accepted JSON body node count (default 20000). */
  maxBodyNodes?: number;
  /** Maximum accepted serialized body size in bytes (default 1048576). */
  maxBodyBytes?: number;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Arguments accepted by {@link OrchidClient.call}. */
export interface CallArgs {
  pathParams?: PathParams;
  query?: QueryParams;
  body?: RequestBody;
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

const DEFAULT_BASE_URL = "https://androidenterprise.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const HTTP_METHODS = new Set<string>(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]);
const FORBIDDEN_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const TRAVERSAL = /(?:^|[\\/])\.\.(?:[\\/]|$)|%2e|%2f|%5c|%00/i;
const DOT_SEGMENT = /(?:^|\/)\.\.(?:\/|$)/;
const MAX_HEADER_VALUE = 8192;
const MAX_PATH_PARAM = 1024;
const REDACTED = "[REDACTED]";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (value.length > MAX_HEADER_VALUE) {
    throw new Error("Header value exceeds maximum length");
  }
  return value;
}

function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

function sanitizePathValue(name: string, raw: string): string {
  if (raw.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (raw.length > MAX_PATH_PARAM) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (CONTROL_CHARS.test(raw)) {
    throw new Error(`Invalid control character in path parameter: ${name}`);
  }
  if (raw.includes("\\")) {
    throw new Error(`Path traversal blocked in path parameter: ${name}`);
  }
  if (TRAVERSAL.test(raw)) {
    throw new Error(`Path traversal blocked in path parameter: ${name}`);
  }
  return encodeURIComponent(raw);
}

function safeQueryEntries(query: QueryParams | undefined): Array<[string, string]> {
  const entries: Array<[string, string]> = [];
  if (query === undefined) {
    return entries;
  }
  for (const key of Object.keys(query)) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new Error(`Forbidden query parameter name: ${key}`);
    }
    if (CONTROL_CHARS.test(key)) {
      throw new Error("Invalid control character in query parameter name");
    }
    const value = query[key];
    if (value === undefined || value === null || value === "") {
      continue;
    }
    entries.push([key, sanitizeHeaderValue(String(value))]);
  }
  return entries;
}

function assertSafeJson(value: unknown, maxDepth: number, maxNodes: number): void {
  const seen = new Set<object>();
  let nodes = 0;
  const walk = (node: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > maxNodes) {
      throw new Error("JSON body exceeds maximum node count");
    }
    if (depth > maxDepth) {
      throw new Error("JSON body exceeds maximum nesting depth");
    }
    if (node === null || typeof node !== "object") {
      return;
    }
    if (seen.has(node)) {
      throw new Error("JSON body contains a cyclic reference");
    }
    seen.add(node);
    if (Array.isArray(node)) {
      for (const item of node) {
        walk(item, depth + 1);
      }
    } else {
      const record = node as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        if (FORBIDDEN_KEYS.has(key)) {
          throw new Error(`Forbidden JSON key: ${key}`);
        }
        walk(record[key], depth + 1);
      }
    }
    seen.delete(node);
  };
  walk(value, 0);
}

function secretList(...candidates: Array<string | undefined>): string[] {
  const secrets: string[] = [];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.length >= 4) {
      secrets.push(candidate);
    }
  }
  return secrets;
}

function redactText(text: string, secrets: readonly string[]): string {
  let out = text;
  for (const secret of secrets) {
    out = out.split(secret).join(REDACTED);
  }
  return out
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, `$1${REDACTED}`)
    .replace(/([?&](?:key|access_token|token)=)[^&\s]+/gi, `$1${REDACTED}`);
}

function redactValue(value: unknown, secrets: readonly string[], depth = 0): unknown {
  if (depth > 12) {
    return REDACTED;
  }
  if (typeof value === "string") {
    return redactText(value, secrets);
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, secrets, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      if (FORBIDDEN_KEYS.has(key)) {
        continue;
      }
      out[key] = redactValue(item, secrets, depth + 1);
    }
    return out;
  }
  return value;
}

function redactError(error: unknown, secrets: readonly string[]): unknown {
  if (error instanceof ApiError) {
    return new ApiError(redactText(error.message, secrets), error.status, redactValue(error.body, secrets));
  }
  if (error instanceof Error) {
    const safe = new Error(redactText(error.message, secrets));
    safe.name = error.name;
    return safe;
  }
  return error;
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

function fillPath(template: string, params: PathParams | undefined): string {
  if (CONTROL_CHARS.test(template)) {
    throw new Error("Invalid control character in request path");
  }
  const placeholders = template.match(/\{[^{}]+\}/g) ?? [];
  let resolved = template;
  for (const placeholder of placeholders) {
    const name = placeholder.slice(1, -1);
    const value = params?.[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    resolved = resolved.replace(placeholder, sanitizePathValue(name, String(value)));
  }
  if (!resolved.startsWith("/")) {
    throw new Error("Request path must be absolute");
  }
  if (resolved.includes("//") || DOT_SEGMENT.test(resolved)) {
    throw new Error("Path traversal blocked in request path");
  }
  return resolved;
}

/**
 * Typed client for the Google Play EMM API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.TOKEN });
 * const enterprises = await client.androidenterpriseEnterprisesList({ domain: "example.com" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly origin: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxBodyDepth: number;
  private readonly maxBodyNodes: number;
  private readonly maxBodyBytes: number;
  private readonly fetchFn: FetchLike;
  private cachedToken: string | undefined;
  private refreshPromise: Promise<string> | undefined;

  constructor(options: ClientOptions = {}) {
    const rawBase = options.baseUrl ?? DEFAULT_BASE_URL;
    const parsed = new URL(rawBase);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${parsed.protocol}`);
    }
    if (parsed.username !== "" || parsed.password !== "") {
      throw new Error("Base URL must not contain credentials");
    }
    this.baseUrl = rawBase.endsWith("/") ? rawBase.slice(0, -1) : rawBase;
    this.origin = parsed.origin;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    this.tokenProvider = options.accessTokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = Number.isFinite(options.timeoutMs) && (options.timeoutMs ?? 0) > 0 ? (options.timeoutMs as number) : 15_000;
    this.maxRetries = Math.max(0, Math.min(Math.trunc(options.maxRetries ?? 2), 5));
    this.baseDelayMs = Math.max(0, Math.min(options.baseDelayMs ?? 50, 5_000));
    this.maxBodyDepth = Math.max(1, Math.trunc(options.maxBodyDepth ?? 32));
    this.maxBodyNodes = Math.max(1, Math.trunc(options.maxBodyNodes ?? 20_000));
    this.maxBodyBytes = Math.max(1, Math.trunc(options.maxBodyBytes ?? 1_048_576));
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: QueryParams): URL {
    if (CONTROL_CHARS.test(path)) {
      throw new Error("Invalid control character in request path");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${this.baseUrl}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== this.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("URL must not contain credentials (SSRF blocked)");
    }
    if (DOT_SEGMENT.test(url.pathname)) {
      throw new Error("Path traversal blocked in request path");
    }
    for (const [key, value] of safeQueryEntries(query)) {
      url.searchParams.set(key, value);
    }
    return url;
  }

  /** Execute any endpoint of {@link SDK_ENDPOINTS} by method and path template. */
  async call<T = unknown>(method: string, path: string, args: CallArgs = {}): Promise<T> {
    const upper = method.toUpperCase();
    if (!HTTP_METHODS.has(upper)) {
      throw new Error(`Unsupported HTTP method: ${method}`);
    }
    const query: QueryParams = Object.create(null) as QueryParams;
    for (const [key, value] of safeQueryEntries(args.query)) {
      query[key] = value;
    }
    if (this.apiKey !== undefined && query.key === undefined) {
      query.key = this.apiKey;
    }
    if (args.body !== undefined) {
      assertSafeJson(args.body, this.maxBodyDepth, this.maxBodyNodes);
    }
    return this.request<T>(upper, fillPath(path, args.pathParams), query, args.body, args.options ?? {});
  }

  /** Single-flight credential resolution shared by all concurrent requests. */
  private async currentToken(): Promise<string | undefined> {
    if (this.tokenProvider === undefined) {
      return this.accessToken;
    }
    if (this.cachedToken !== undefined) {
      return this.cachedToken;
    }
    if (this.refreshPromise === undefined) {
      this.refreshPromise = this.tokenProvider()
        .then((token) => {
          this.cachedToken = token;
          return token;
        })
        .finally(() => {
          this.refreshPromise = undefined;
        });
    }
    return this.refreshPromise;
  }

  /** `GET /androidenterprise/v1/enterprises` */
  androidenterpriseEnterprisesList(
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "/androidenterprise/v1/enterprises", { query, options });
  }

  /** `POST /androidenterprise/v1/enterprises/acknowledgeNotificationSet` */
  androidenterpriseEnterprisesAcknowledgeNotificationSet(
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "/androidenterprise/v1/enterprises/acknowledgeNotificationSet", {
      query,
      options,
    });
  }

  /** `POST /androidenterprise/v1/enterprises/completeSignup` */
  androidenterpriseEnterprisesCompleteSignup(query: QueryParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "/androidenterprise/v1/enterprises/completeSignup", { query, options });
  }

  /** `POST /androidenterprise/v1/enterprises/enroll` */
  androidenterpriseEnterprisesEnroll(
    query: QueryParams = {},
    body: RequestBody = undefined,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "/androidenterprise/v1/enterprises/enroll", { query, body, options });
  }

  /** `POST /androidenterprise/v1/enterprises/pullNotificationSet` */
  androidenterpriseEnterprisesPullNotificationSet(
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "/androidenterprise/v1/enterprises/pullNotificationSet", { query, options });
  }

  /** `POST /androidenterprise/v1/enterprises/signupUrl` */
  androidenterpriseEnterprisesGenerateSignupUrl(
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "/androidenterprise/v1/enterprises/signupUrl", { query, options });
  }

  /** `GET /androidenterprise/v1/enterprises/{enterpriseId}` */
  androidenterpriseEnterprisesGet(enterpriseId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "/androidenterprise/v1/enterprises/{enterpriseId}", {
      pathParams: { enterpriseId },
      options,
    });
  }

  /** `PUT /androidenterprise/v1/enterprises/{enterpriseId}/account` */
  androidenterpriseEnterprisesSetAccount(
    enterpriseId: string,
    body: RequestBody = undefined,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("PUT", "/androidenterprise/v1/enterprises/{enterpriseId}/account", {
      pathParams: { enterpriseId },
      body,
      options,
    });
  }

  /** `POST /androidenterprise/v1/enterprises/{enterpriseId}/createEnrollmentToken` */
  androidenterpriseEnterprisesCreateEnrollmentToken(
    enterpriseId: string,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "/androidenterprise/v1/enterprises/{enterpriseId}/createEnrollmentToken", {
      pathParams: { enterpriseId },
      query,
      options,
    });
  }

  /** `POST /androidenterprise/v1/enterprises/{enterpriseId}/createWebToken` */
  androidenterpriseEnterprisesCreateWebToken(
    enterpriseId: string,
    body: RequestBody = undefined,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "/androidenterprise/v1/enterprises/{enterpriseId}/createWebToken", {
      pathParams: { enterpriseId },
      body,
      options,
    });
  }

  /** `GET /androidenterprise/v1/enterprises/{enterpriseId}/groupLicenses` */
  androidenterpriseGrouplicensesList(enterpriseId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "/androidenterprise/v1/enterprises/{enterpriseId}/groupLicenses", {
      pathParams: { enterpriseId },
      options,
    });
  }

  /** `GET /androidenterprise/v1/enterprises/{enterpriseId}/groupLicenses/{groupLicenseId}` */
  androidenterpriseGrouplicensesGet(
    enterpriseId: string,
    groupLicenseId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      "/androidenterprise/v1/enterprises/{enterpriseId}/groupLicenses/{groupLicenseId}",
      { pathParams: { enterpriseId, groupLicenseId }, options }
    );
  }

  /** `GET /androidenterprise/v1/enterprises/{enterpriseId}/groupLicenses/{groupLicenseId}/users` */
  androidenterpriseGrouplicenseusersList(
    enterpriseId: string,
    groupLicenseId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      "/androidenterprise/v1/enterprises/{enterpriseId}/groupLicenses/{groupLicenseId}/users",
      { pathParams: { enterpriseId, groupLicenseId }, options }
    );
  }

  /** `GET /androidenterprise/v1/enterprises/{enterpriseId}/products` */
  androidenterpriseProductsList(
    enterpriseId: string,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "/androidenterprise/v1/enterprises/{enterpriseId}/products", {
      pathParams: { enterpriseId },
      query,
      options,
    });
  }

  /** `GET /androidenterprise/v1/enterprises/{enterpriseId}/products/{productId}` */
  androidenterpriseProductsGet(
    enterpriseId: string,
    productId: string,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "/androidenterprise/v1/enterprises/{enterpriseId}/products/{productId}", {
      pathParams: { enterpriseId, productId },
      query,
      options,
    });
  }

  /** `GET /androidenterprise/v1/enterprises/{enterpriseId}/products/{productId}/appRestrictionsSchema` */
  androidenterpriseProductsGetAppRestrictionsSchema(
    enterpriseId: string,
    productId: string,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      "/androidenterprise/v1/enterprises/{enterpriseId}/products/{productId}/appRestrictionsSchema",
      { pathParams: { enterpriseId, productId }, query, options }
    );
  }

  /** `POST /androidenterprise/v1/enterprises/{enterpriseId}/products/{productId}/approve` */
  androidenterpriseProductsApprove(
    enterpriseId: string,
    productId: string,
    body: RequestBody = undefined,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "/androidenterprise/v1/enterprises/{enterpriseId}/products/{productId}/approve", {
      pathParams: { enterpriseId, productId },
      body,
      options,
    });
  }

  /** `POST /androidenterprise/v1/enterprises/{enterpriseId}/products/{productId}/generateApprovalUrl` */
  androidenterpriseProductsGenerateApprovalUrl(
    enterpriseId: string,
    productId: string,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "POST",
      "/androidenterprise/v1/enterprises/{enterpriseId}/products/{productId}/generateApprovalUrl",
      { pathParams: { enterpriseId, productId }, query, options }
    );
  }

  /** `GET /androidenterprise/v1/enterprises/{enterpriseId}/products/{productId}/managedConfigurationsSettings` */
  androidenterpriseManagedconfigurationssettingsList(
    enterpriseId: string,
    productId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      "/androidenterprise/v1/enterprises/{enterpriseId}/products/{productId}/managedConfigurationsSettings",
      { pathParams: { enterpriseId, productId }, options }
    );
  }

  /** `GET /androidenterprise/v1/enterprises/{enterpriseId}/products/{productId}/permissions` */
  androidenterpriseProductsGetPermissions(
    enterpriseId: string,
    productId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      "/androidenterprise/v1/enterprises/{enterpriseId}/products/{productId}/permissions",
      { pathParams: { enterpriseId, productId }, options }
    );
  }

  /** `POST /androidenterprise/v1/enterprises/{enterpriseId}/products/{productId}/unapprove` */
  androidenterpriseProductsUnapprove(
    enterpriseId: string,
    productId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "POST",
      "/androidenterprise/v1/enterprises/{enterpriseId}/products/{productId}/unapprove",
      { pathParams: { enterpriseId, productId }, options }
    );
  }

  /** `POST /androidenterprise/v1/enterprises/{enterpriseId}/sendTestPushNotification` */
  androidenterpriseEnterprisesSendTestPushNotification(
    enterpriseId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "/androidenterprise/v1/enterprises/{enterpriseId}/sendTestPushNotification", {
      pathParams: { enterpriseId },
      options,
    });
  }

  /** `GET /androidenterprise/v1/enterprises/{enterpriseId}/serviceAccount` */
  androidenterpriseEnterprisesGetServiceAccount(
    enterpriseId: string,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "/androidenterprise/v1/enterprises/{enterpriseId}/serviceAccount", {
      pathParams: { enterpriseId },
      query,
      options,
    });
  }

  /** `GET /androidenterprise/v1/enterprises/{enterpriseId}/serviceAccountKeys` */
  androidenterpriseServiceaccountkeysList(enterpriseId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "/androidenterprise/v1/enterprises/{enterpriseId}/serviceAccountKeys", {
      pathParams: { enterpriseId },
      options,
    });
  }

  /** `POST /androidenterprise/v1/enterprises/{enterpriseId}/serviceAccountKeys` */
  androidenterpriseServiceaccountkeysInsert(
    enterpriseId: string,
    body: RequestBody = undefined,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "/androidenterprise/v1/enterprises/{enterpriseId}/serviceAccountKeys", {
      pathParams: { enterpriseId },
      body,
      options,
    });
  }

  /** `DELETE /androidenterprise/v1/enterprises/{enterpriseId}/serviceAccountKeys/{keyId}` */
  androidenterpriseServiceaccountkeysDelete(
    enterpriseId: string,
    keyId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "DELETE",
      "/androidenterprise/v1/enterprises/{enterpriseId}/serviceAccountKeys/{keyId}",
      { pathParams: { enterpriseId, keyId }, options }
    );
  }

  /** `GET /androidenterprise/v1/enterprises/{enterpriseId}/storeLayout` */
  androidenterpriseEnterprisesGetStoreLayout(enterpriseId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "/androidenterprise/v1/enterprises/{enterpriseId}/storeLayout", {
      pathParams: { enterpriseId },
      options,
    });
  }

  /** `PUT /androidenterprise/v1/enterprises/{enterpriseId}/storeLayout` */
  androidenterpriseEnterprisesSetStoreLayout(
    enterpriseId: string,
    body: RequestBody = undefined,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("PUT", "/androidenterprise/v1/enterprises/{enterpriseId}/storeLayout", {
      pathParams: { enterpriseId },
      body,
      options,
    });
  }

  /** `GET /androidenterprise/v1/enterprises/{enterpriseId}/storeLayout/pages` */
  androidenterpriseStorelayoutpagesList(enterpriseId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "/androidenterprise/v1/enterprises/{enterpriseId}/storeLayout/pages", {
      pathParams: { enterpriseId },
      options,
    });
  }

  /** `POST /androidenterprise/v1/enterprises/{enterpriseId}/storeLayout/pages` */
  androidenterpriseStorelayoutpagesInsert(
    enterpriseId: string,
    body: RequestBody = undefined,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "/androidenterprise/v1/enterprises/{enterpriseId}/storeLayout/pages", {
      pathParams: { enterpriseId },
      body,
      options,
    });
  }

  /** `DELETE /androidenterprise/v1/enterprises/{enterpriseId}/storeLayout/pages/{pageId}` */
  androidenterpriseStorelayoutpagesDelete(
    enterpriseId: string,
    pageId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("DELETE", "/androidenterprise/v1/enterprises/{enterpriseId}/storeLayout/pages/{pageId}", {
      pathParams: { enterpriseId, pageId },
      options,
    });
  }

  /** `GET /androidenterprise/v1/enterprises/{enterpriseId}/storeLayout/pages/{pageId}` */
  androidenterpriseStorelayoutpagesGet(
    enterpriseId: string,
    pageId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "/androidenterprise/v1/enterprises/{enterpriseId}/storeLayout/pages/{pageId}", {
      pathParams: { enterpriseId, pageId },
      options,
    });
  }

  /** `PUT /androidenterprise/v1/enterprises/{enterpriseId}/storeLayout/pages/{pageId}` */
  androidenterpriseStorelayoutpagesUpdate(
    enterpriseId: string,
    pageId: string,
    body: RequestBody = undefined,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("PUT", "/androidenterprise/v1/enterprises/{enterpriseId}/storeLayout/pages/{pageId}", {
      pathParams: { enterpriseId, pageId },
      body,
      options,
    });
  }

  /** `GET /androidenterprise/v1/enterprises/{enterpriseId}/storeLayout/pages/{pageId}/clusters` */
  androidenterpriseStorelayoutclustersList(
    enterpriseId: string,
    pageId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      "/androidenterprise/v1/enterprises/{enterpriseId}/storeLayout/pages/{pageId}/clusters",
      { pathParams: { enterpriseId, pageId }, options }
    );
  }

  /** `POST /androidenterprise/v1/enterprises/{enterpriseId}/storeLayout/pages/{pageId}/clusters` */
  androidenterpriseStorelayoutclustersInsert(
    enterpriseId: string,
    pageId: string,
    body: RequestBody = undefined,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "POST",
      "/androidenterprise/v1/enterprises/{enterpriseId}/storeLayout/pages/{pageId}/clusters",
      { pathParams: { enterpriseId, pageId }, body, options }
    );
  }

  /** `DELETE /androidenterprise/v1/enterprises/{enterpriseId}/storeLayout/pages/{pageId}/clusters/{clusterId}` */
  androidenterpriseStorelayoutclustersDelete(
    enterpriseId: string,
    pageId: string,
    clusterId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "DELETE",
      "/androidenterprise/v1/enterprises/{enterpriseId}/storeLayout/pages/{pageId}/clusters/{clusterId}",
      { pathParams: { enterpriseId, pageId, clusterId }, options }
    );
  }

  /** `GET /androidenterprise/v1/enterprises/{enterpriseId}/storeLayout/pages/{pageId}/clusters/{clusterId}` */
  androidenterpriseStorelayoutclustersGet(
    enterpriseId: string,
    pageId: string,
    clusterId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      "/androidenterprise/v1/enterprises/{enterpriseId}/storeLayout/pages/{pageId}/clusters/{clusterId}",
      { pathParams: { enterpriseId, pageId, clusterId }, options }
    );
  }

  /** `PUT /androidenterprise/v1/enterprises/{enterpriseId}/storeLayout/pages/{pageId}/clusters/{clusterId}` */
  androidenterpriseStorelayoutclustersUpdate(
    enterpriseId: string,
    pageId: string,
    clusterId: string,
    body: RequestBody = undefined,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "PUT",
      "/androidenterprise/v1/enterprises/{enterpriseId}/storeLayout/pages/{pageId}/clusters/{clusterId}",
      { pathParams: { enterpriseId, pageId, clusterId }, body, options }
    );
  }

  /** `POST /androidenterprise/v1/enterprises/{enterpriseId}/unenroll` */
  androidenterpriseEnterprisesUnenroll(enterpriseId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "/androidenterprise/v1/enterprises/{enterpriseId}/unenroll", {
      pathParams: { enterpriseId },
      options,
    });
  }

  /** `GET /androidenterprise/v1/enterprises/{enterpriseId}/users` */
  androidenterpriseUsersList(
    enterpriseId: string,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "/androidenterprise/v1/enterprises/{enterpriseId}/users", {
      pathParams: { enterpriseId },
      query,
      options,
    });
  }

  /** `POST /androidenterprise/v1/enterprises/{enterpriseId}/users` */
  androidenterpriseUsersInsert(
    enterpriseId: string,
    body: RequestBody = undefined,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "/androidenterprise/v1/enterprises/{enterpriseId}/users", {
      pathParams: { enterpriseId },
      body,
      options,
    });
  }

  /** `DELETE /androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}` */
  androidenterpriseUsersDelete(enterpriseId: string, userId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("DELETE", "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}", {
      pathParams: { enterpriseId, userId },
      options,
    });
  }

  /** `GET /androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}` */
  androidenterpriseUsersGet(enterpriseId: string, userId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}", {
      pathParams: { enterpriseId, userId },
      options,
    });
  }

  /** `PUT /androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}` */
  androidenterpriseUsersUpdate(
    enterpriseId: string,
    userId: string,
    body: RequestBody = undefined,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("PUT", "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}", {
      pathParams: { enterpriseId, userId },
      body,
      options,
    });
  }

  /** `POST /androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/authenticationToken` */
  androidenterpriseUsersGenerateAuthenticationToken(
    enterpriseId: string,
    userId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "POST",
      "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/authenticationToken",
      { pathParams: { enterpriseId, userId }, options }
    );
  }

  /** `GET /androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/availableProductSet` */
  androidenterpriseUsersGetAvailableProductSet(
    enterpriseId: string,
    userId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/availableProductSet",
      { pathParams: { enterpriseId, userId }, options }
    );
  }

  /** `PUT /androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/availableProductSet` */
  androidenterpriseUsersSetAvailableProductSet(
    enterpriseId: string,
    userId: string,
    body: RequestBody = undefined,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "PUT",
      "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/availableProductSet",
      { pathParams: { enterpriseId, userId }, body, options }
    );
  }

  /** `DELETE /androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/deviceAccess` */
  androidenterpriseUsersRevokeDeviceAccess(
    enterpriseId: string,
    userId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("DELETE", "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/deviceAccess", {
      pathParams: { enterpriseId, userId },
      options,
    });
  }

  /** `GET /androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices` */
  androidenterpriseDevicesList(enterpriseId: string, userId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices", {
      pathParams: { enterpriseId, userId },
      options,
    });
  }

  /** `GET /androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices/{deviceId}` */
  androidenterpriseDevicesGet(
    enterpriseId: string,
    userId: string,
    deviceId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices/{deviceId}",
      { pathParams: { enterpriseId, userId, deviceId }, options }
    );
  }

  /** `PUT /androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices/{deviceId}` */
  androidenterpriseDevicesUpdate(
    enterpriseId: string,
    userId: string,
    deviceId: string,
    query: QueryParams = {},
    body: RequestBody = undefined,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "PUT",
      "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices/{deviceId}",
      { pathParams: { enterpriseId, userId, deviceId }, query, body, options }
    );
  }

  /** `POST /androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices/{deviceId}/forceReportUpload` */
  androidenterpriseDevicesForceReportUpload(
    enterpriseId: string,
    userId: string,
    deviceId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "POST",
      "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices/{deviceId}/forceReportUpload",
      { pathParams: { enterpriseId, userId, deviceId }, options }
    );
  }

  /** `GET /androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices/{deviceId}/installs` */
  androidenterpriseInstallsList(
    enterpriseId: string,
    userId: string,
    deviceId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices/{deviceId}/installs",
      { pathParams: { enterpriseId, userId, deviceId }, options }
    );
  }

  /** `DELETE /androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices/{deviceId}/installs/{installId}` */
  androidenterpriseInstallsDelete(
    enterpriseId: string,
    userId: string,
    deviceId: string,
    installId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "DELETE",
      "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices/{deviceId}/installs/{installId}",
      { pathParams: { enterpriseId, userId, deviceId, installId }, options }
    );
  }

  /** `GET /androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices/{deviceId}/installs/{installId}` */
  androidenterpriseInstallsGet(
    enterpriseId: string,
    userId: string,
    deviceId: string,
    installId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices/{deviceId}/installs/{installId}",
      { pathParams: { enterpriseId, userId, deviceId, installId }, options }
    );
  }

  /** `PUT /androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices/{deviceId}/installs/{installId}` */
  androidenterpriseInstallsUpdate(
    enterpriseId: string,
    userId: string,
    deviceId: string,
    installId: string,
    body: RequestBody = undefined,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "PUT",
      "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices/{deviceId}/installs/{installId}",
      { pathParams: { enterpriseId, userId, deviceId, installId }, body, options }
    );
  }

  /** `GET /androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices/{deviceId}/managedConfigurationsForDevice` */
  androidenterpriseManagedconfigurationsfordeviceList(
    enterpriseId: string,
    userId: string,
    deviceId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices/{deviceId}/managedConfigurationsForDevice",
      { pathParams: { enterpriseId, userId, deviceId }, options }
    );
  }

  /** `DELETE /androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices/{deviceId}/managedConfigurationsForDevice/{managedConfigurationForDeviceId}` */
  androidenterpriseManagedconfigurationsfordeviceDelete(
    enterpriseId: string,
    userId: string,
    deviceId: string,
    managedConfigurationForDeviceId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "DELETE",
      "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices/{deviceId}/managedConfigurationsForDevice/{managedConfigurationForDeviceId}",
      { pathParams: { enterpriseId, userId, deviceId, managedConfigurationForDeviceId }, options }
    );
  }

  /** `GET /androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices/{deviceId}/managedConfigurationsForDevice/{managedConfigurationForDeviceId}` */
  androidenterpriseManagedconfigurationsfordeviceGet(
    enterpriseId: string,
    userId: string,
    deviceId: string,
    managedConfigurationForDeviceId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices/{deviceId}/managedConfigurationsForDevice/{managedConfigurationForDeviceId}",
      { pathParams: { enterpriseId, userId, deviceId, managedConfigurationForDeviceId }, options }
    );
  }

  /** `PUT /androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices/{deviceId}/managedConfigurationsForDevice/{managedConfigurationForDeviceId}` */
  androidenterpriseManagedconfigurationsfordeviceUpdate(
    enterpriseId: string,
    userId: string,
    deviceId: string,
    managedConfigurationForDeviceId: string,
    body: RequestBody = undefined,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "PUT",
      "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices/{deviceId}/managedConfigurationsForDevice/{managedConfigurationForDeviceId}",
      { pathParams: { enterpriseId, userId, deviceId, managedConfigurationForDeviceId }, body, options }
    );
  }

  /** `GET /androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices/{deviceId}/state` */
  androidenterpriseDevicesGetState(
    enterpriseId: string,
    userId: string,
    deviceId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices/{deviceId}/state",
      { pathParams: { enterpriseId, userId, deviceId }, options }
    );
  }

  /** `PUT /androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices/{deviceId}/state` */
  androidenterpriseDevicesSetState(
    enterpriseId: string,
    userId: string,
    deviceId: string,
    body: RequestBody = undefined,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "PUT",
      "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/devices/{deviceId}/state",
      { pathParams: { enterpriseId, userId, deviceId }, body, options }
    );
  }

  /** `GET /androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/entitlements` */
  androidenterpriseEntitlementsList(
    enterpriseId: string,
    userId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/entitlements", {
      pathParams: { enterpriseId, userId },
      options,
    });
  }

  /** `DELETE /androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/entitlements/{entitlementId}` */
  androidenterpriseEntitlementsDelete(
    enterpriseId: string,
    userId: string,
    entitlementId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "DELETE",
      "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/entitlements/{entitlementId}",
      { pathParams: { enterpriseId, userId, entitlementId }, options }
    );
  }

  /** `GET /androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/entitlements/{entitlementId}` */
  androidenterpriseEntitlementsGet(
    enterpriseId: string,
    userId: string,
    entitlementId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/entitlements/{entitlementId}",
      { pathParams: { enterpriseId, userId, entitlementId }, options }
    );
  }

  /** `PUT /androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/entitlements/{entitlementId}` */
  androidenterpriseEntitlementsUpdate(
    enterpriseId: string,
    userId: string,
    entitlementId: string,
    query: QueryParams = {},
    body: RequestBody = undefined,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "PUT",
      "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/entitlements/{entitlementId}",
      { pathParams: { enterpriseId, userId, entitlementId }, query, body, options }
    );
  }

  /** `GET /androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/managedConfigurationsForUser` */
  androidenterpriseManagedconfigurationsforuserList(
    enterpriseId: string,
    userId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/managedConfigurationsForUser",
      { pathParams: { enterpriseId, userId }, options }
    );
  }

  /** `DELETE /androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/managedConfigurationsForUser/{managedConfigurationForUserId}` */
  androidenterpriseManagedconfigurationsforuserDelete(
    enterpriseId: string,
    userId: string,
    managedConfigurationForUserId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "DELETE",
      "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/managedConfigurationsForUser/{managedConfigurationForUserId}",
      { pathParams: { enterpriseId, userId, managedConfigurationForUserId }, options }
    );
  }

  /** `GET /androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/managedConfigurationsForUser/{managedConfigurationForUserId}` */
  androidenterpriseManagedconfigurationsforuserGet(
    enterpriseId: string,
    userId: string,
    managedConfigurationForUserId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/managedConfigurationsForUser/{managedConfigurationForUserId}",
      { pathParams: { enterpriseId, userId, managedConfigurationForUserId }, options }
    );
  }

  /** `PUT /androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/managedConfigurationsForUser/{managedConfigurationForUserId}` */
  androidenterpriseManagedconfigurationsforuserUpdate(
    enterpriseId: string,
    userId: string,
    managedConfigurationForUserId: string,
    body: RequestBody = undefined,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "PUT",
      "/androidenterprise/v1/enterprises/{enterpriseId}/users/{userId}/managedConfigurationsForUser/{managedConfigurationForUserId}",
      { pathParams: { enterpriseId, userId, managedConfigurationForUserId }, body, options }
    );
  }

  /** `GET /androidenterprise/v1/enterprises/{enterpriseId}/webApps` */
  androidenterpriseWebappsList(enterpriseId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "/androidenterprise/v1/enterprises/{enterpriseId}/webApps", {
      pathParams: { enterpriseId },
      options,
    });
  }

  /** `POST /androidenterprise/v1/enterprises/{enterpriseId}/webApps` */
  androidenterpriseWebappsInsert(
    enterpriseId: string,
    body: RequestBody = undefined,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "/androidenterprise/v1/enterprises/{enterpriseId}/webApps", {
      pathParams: { enterpriseId },
      body,
      options,
    });
  }

  /** `DELETE /androidenterprise/v1/enterprises/{enterpriseId}/webApps/{webAppId}` */
  androidenterpriseWebappsDelete(enterpriseId: string, webAppId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("DELETE", "/androidenterprise/v1/enterprises/{enterpriseId}/webApps/{webAppId}", {
      pathParams: { enterpriseId, webAppId },
      options,
    });
  }

  /** `GET /androidenterprise/v1/enterprises/{enterpriseId}/webApps/{webAppId}` */
  androidenterpriseWebappsGet(enterpriseId: string, webAppId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "/androidenterprise/v1/enterprises/{enterpriseId}/webApps/{webAppId}", {
      pathParams: { enterpriseId, webAppId },
      options,
    });
  }

  /** `PUT /androidenterprise/v1/enterprises/{enterpriseId}/webApps/{webAppId}` */
  androidenterpriseWebappsUpdate(
    enterpriseId: string,
    webAppId: string,
    body: RequestBody = undefined,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("PUT", "/androidenterprise/v1/enterprises/{enterpriseId}/webApps/{webAppId}", {
      pathParams: { enterpriseId, webAppId },
      body,
      options,
    });
  }

  /** `GET /androidenterprise/v1/permissions/{permissionId}` */
  androidenterprisePermissionsGet(
    permissionId: string,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "/androidenterprise/v1/permissions/{permissionId}", {
      pathParams: { permissionId },
      query,
      options,
    });
  }

  private async request<T>(
    method: string,
    path: string,
    query: QueryParams,
    body: RequestBody,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const token = await this.currentToken();
    const secrets = secretList(token, this.accessToken, this.apiKey, this.cachedToken);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        if (options.signal?.aborted === true) {
          throw new Error("Request aborted");
        }
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined && !headers.has("Authorization")) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        const payload = body === undefined ? undefined : JSON.stringify(body);
        if (payload !== undefined) {
          if (Buffer.byteLength(payload, "utf8") > this.maxBodyBytes) {
            throw new Error("JSON body exceeds maximum serialized size");
          }
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        if (text.length > this.maxBodyBytes) {
          throw new ApiError("Response body exceeds maximum size", response.status, undefined);
        }
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          redactText(`HTTP ${response.status} for ${method} ${path}`, secrets),
          response.status,
          redactValue(parsed, secrets)
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = redactError(error, secrets);
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw lastError;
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
