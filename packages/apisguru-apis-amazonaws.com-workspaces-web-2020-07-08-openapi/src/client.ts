/**
 * Zero-dependency TypeScript SDK for Amazon WorkSpaces Web
 * (`apisguru-apis-amazonaws.com-workspaces-web-2020-07-08-openapi`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "PUT", path: "/portals/{portalArn}/browserSettings#browserSettingsArn", operationId: "AssociateBrowserSettings" },
  { method: "PUT", path: "/portals/{portalArn}/ipAccessSettings#ipAccessSettingsArn", operationId: "AssociateIpAccessSettings" },
  { method: "PUT", path: "/portals/{portalArn}/networkSettings#networkSettingsArn", operationId: "AssociateNetworkSettings" },
  { method: "PUT", path: "/portals/{portalArn}/trustStores#trustStoreArn", operationId: "AssociateTrustStore" },
  { method: "PUT", path: "/portals/{portalArn}/userAccessLoggingSettings#userAccessLoggingSettingsArn", operationId: "AssociateUserAccessLoggingSettings" },
  { method: "PUT", path: "/portals/{portalArn}/userSettings#userSettingsArn", operationId: "AssociateUserSettings" },
  { method: "POST", path: "/browserSettings", operationId: "CreateBrowserSettings" },
  { method: "GET", path: "/browserSettings", operationId: "ListBrowserSettings" },
  { method: "POST", path: "/identityProviders", operationId: "CreateIdentityProvider" },
  { method: "POST", path: "/ipAccessSettings", operationId: "CreateIpAccessSettings" },
  { method: "GET", path: "/ipAccessSettings", operationId: "ListIpAccessSettings" },
  { method: "POST", path: "/networkSettings", operationId: "CreateNetworkSettings" },
  { method: "GET", path: "/networkSettings", operationId: "ListNetworkSettings" },
  { method: "POST", path: "/portals", operationId: "CreatePortal" },
  { method: "GET", path: "/portals", operationId: "ListPortals" },
  { method: "POST", path: "/trustStores", operationId: "CreateTrustStore" },
  { method: "GET", path: "/trustStores", operationId: "ListTrustStores" },
  { method: "POST", path: "/userAccessLoggingSettings", operationId: "CreateUserAccessLoggingSettings" },
  { method: "GET", path: "/userAccessLoggingSettings", operationId: "ListUserAccessLoggingSettings" },
  { method: "POST", path: "/userSettings", operationId: "CreateUserSettings" },
  { method: "GET", path: "/userSettings", operationId: "ListUserSettings" },
  { method: "DELETE", path: "/browserSettings/{browserSettingsArn}", operationId: "DeleteBrowserSettings" },
  { method: "GET", path: "/browserSettings/{browserSettingsArn}", operationId: "GetBrowserSettings" },
  { method: "PATCH", path: "/browserSettings/{browserSettingsArn}", operationId: "UpdateBrowserSettings" },
  { method: "DELETE", path: "/identityProviders/{identityProviderArn}", operationId: "DeleteIdentityProvider" },
  { method: "GET", path: "/identityProviders/{identityProviderArn}", operationId: "GetIdentityProvider" },
  { method: "PATCH", path: "/identityProviders/{identityProviderArn}", operationId: "UpdateIdentityProvider" },
  { method: "DELETE", path: "/ipAccessSettings/{ipAccessSettingsArn}", operationId: "DeleteIpAccessSettings" },
  { method: "GET", path: "/ipAccessSettings/{ipAccessSettingsArn}", operationId: "GetIpAccessSettings" },
  { method: "PATCH", path: "/ipAccessSettings/{ipAccessSettingsArn}", operationId: "UpdateIpAccessSettings" },
  { method: "DELETE", path: "/networkSettings/{networkSettingsArn}", operationId: "DeleteNetworkSettings" },
  { method: "GET", path: "/networkSettings/{networkSettingsArn}", operationId: "GetNetworkSettings" },
  { method: "PATCH", path: "/networkSettings/{networkSettingsArn}", operationId: "UpdateNetworkSettings" },
  { method: "DELETE", path: "/portals/{portalArn}", operationId: "DeletePortal" },
  { method: "GET", path: "/portals/{portalArn}", operationId: "GetPortal" },
  { method: "PUT", path: "/portals/{portalArn}", operationId: "UpdatePortal" },
  { method: "DELETE", path: "/trustStores/{trustStoreArn}", operationId: "DeleteTrustStore" },
  { method: "GET", path: "/trustStores/{trustStoreArn}", operationId: "GetTrustStore" },
  { method: "PATCH", path: "/trustStores/{trustStoreArn}", operationId: "UpdateTrustStore" },
  { method: "DELETE", path: "/userAccessLoggingSettings/{userAccessLoggingSettingsArn}", operationId: "DeleteUserAccessLoggingSettings" },
  { method: "GET", path: "/userAccessLoggingSettings/{userAccessLoggingSettingsArn}", operationId: "GetUserAccessLoggingSettings" },
  { method: "PATCH", path: "/userAccessLoggingSettings/{userAccessLoggingSettingsArn}", operationId: "UpdateUserAccessLoggingSettings" },
  { method: "DELETE", path: "/userSettings/{userSettingsArn}", operationId: "DeleteUserSettings" },
  { method: "GET", path: "/userSettings/{userSettingsArn}", operationId: "GetUserSettings" },
  { method: "PATCH", path: "/userSettings/{userSettingsArn}", operationId: "UpdateUserSettings" },
  { method: "DELETE", path: "/portals/{portalArn}/browserSettings", operationId: "DisassociateBrowserSettings" },
  { method: "DELETE", path: "/portals/{portalArn}/ipAccessSettings", operationId: "DisassociateIpAccessSettings" },
  { method: "DELETE", path: "/portals/{portalArn}/networkSettings", operationId: "DisassociateNetworkSettings" },
  { method: "DELETE", path: "/portals/{portalArn}/trustStores", operationId: "DisassociateTrustStore" },
  { method: "DELETE", path: "/portals/{portalArn}/userAccessLoggingSettings", operationId: "DisassociateUserAccessLoggingSettings" },
  { method: "DELETE", path: "/portals/{portalArn}/userSettings", operationId: "DisassociateUserSettings" },
  { method: "GET", path: "/portalIdp/{portalArn}", operationId: "GetPortalServiceProviderMetadata" },
  { method: "GET", path: "/trustStores/{trustStoreArn}/certificate#thumbprint", operationId: "GetTrustStoreCertificate" },
  { method: "GET", path: "/portals/{portalArn}/identityProviders", operationId: "ListIdentityProviders" },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "GET", path: "/trustStores/{trustStoreArn}/certificates", operationId: "ListTrustStoreCertificates" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
];

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly string[] | null | undefined;

/** Value accepted inside a URL path template. */
export type PathParam = string | number;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** A tag: a key-value pair used to organize AWS resources. */
export interface Tag {
  readonly Key: string;
  readonly Value: string;
}

/** Map of string keys to string values (encryption context, provider details). */
export type StringMap = Readonly<Record<string, string>>;

/** Whether a user settings capability is enabled. */
export type EnabledType = "Disabled" | "Enabled";

/** The status of a web portal. */
export type PortalStatus = "Incomplete" | "Pending" | "Active";

/** The authentication integration points used when signing into a web portal. */
export type AuthenticationType = "Standard" | "IAM_Identity_Center";

/** The browser that users see when using a streaming session. */
export type BrowserType = "Chrome";

/** The renderer used in streaming sessions. */
export type RendererType = "AppStream";

/** The identity provider type. */
export type IdentityProviderType =
  | "SAML"
  | "Facebook"
  | "Google"
  | "LoginWithAmazon"
  | "SignInWithApple"
  | "OIDC";

/** An IP rule: a single IP address or an IP range in CIDR notation. */
export interface IpRule {
  readonly ipRange: string;
  readonly description?: string;
}

/** The browser settings resource that can be associated with a web portal. */
export interface BrowserSettings {
  readonly browserSettingsArn?: string;
  readonly browserPolicy?: string;
  readonly associatedPortalArns?: readonly string[];
}

/** The IP access settings resource that can be associated with a web portal. */
export interface IpAccessSettings {
  readonly ipAccessSettingsArn?: string;
  readonly displayName?: string;
  readonly description?: string;
  readonly creationDate?: string;
  readonly ipRules?: readonly IpRule[];
  readonly associatedPortalArns?: readonly string[];
}

/** The network settings resource that can be associated with a web portal. */
export interface NetworkSettings {
  readonly networkSettingsArn?: string;
  readonly vpcId?: string;
  readonly subnetIds?: readonly string[];
  readonly securityGroupIds?: readonly string[];
  readonly associatedPortalArns?: readonly string[];
}

/** A trust store holding certificate authority certificates. */
export interface TrustStore {
  readonly trustStoreArn?: string;
  readonly associatedPortalArns?: readonly string[];
}

/** The user access logging settings resource. */
export interface UserAccessLoggingSettings {
  readonly userAccessLoggingSettingsArn?: string;
  readonly kinesisStreamArn?: string;
  readonly associatedPortalArns?: readonly string[];
}

/** The user settings resource. */
export interface UserSettings {
  readonly userSettingsArn?: string;
  readonly copyAllowed?: EnabledType;
  readonly disconnectTimeoutInMinutes?: number;
  readonly downloadAllowed?: EnabledType;
  readonly idleDisconnectTimeoutInMinutes?: number;
  readonly pasteAllowed?: EnabledType;
  readonly printAllowed?: EnabledType;
  readonly uploadAllowed?: EnabledType;
  readonly associatedPortalArns?: readonly string[];
}

/** The web portal. */
export interface Portal {
  readonly portalArn?: string;
  readonly portalEndpoint?: string;
  readonly displayName?: string;
  readonly portalStatus?: PortalStatus;
  readonly authenticationType?: AuthenticationType;
  readonly browserType?: BrowserType;
  readonly rendererType?: RendererType;
  readonly statusReason?: string;
  readonly creationDate?: string;
  readonly browserSettingsArn?: string;
  readonly ipAccessSettingsArn?: string;
  readonly networkSettingsArn?: string;
  readonly trustStoreArn?: string;
  readonly userAccessLoggingSettingsArn?: string;
  readonly userSettingsArn?: string;
}

/** The identity provider resource. */
export interface IdentityProvider {
  readonly identityProviderArn?: string;
  readonly identityProviderName?: string;
  readonly identityProviderType?: IdentityProviderType;
  readonly identityProviderDetails?: StringMap;
}

/** The certificate stored in a trust store. */
export interface Certificate {
  readonly body?: string;
  readonly issuer?: string;
  readonly notValidAfter?: string;
  readonly notValidBefore?: string;
  readonly subject?: string;
  readonly thumbprint?: string;
}

/** Summary shapes returned by the list operations. */
export type BrowserSettingsSummary = Pick<BrowserSettings, "browserSettingsArn">;
export type PortalSummary = Pick<
  Portal,
  | "portalArn"
  | "portalEndpoint"
  | "displayName"
  | "portalStatus"
  | "authenticationType"
  | "browserType"
  | "rendererType"
  | "creationDate"
  | "browserSettingsArn"
  | "ipAccessSettingsArn"
  | "networkSettingsArn"
  | "trustStoreArn"
  | "userAccessLoggingSettingsArn"
  | "userSettingsArn"
>;
export type IpAccessSettingsSummary = Pick<
  IpAccessSettings,
  "ipAccessSettingsArn" | "displayName" | "description" | "creationDate"
>;
export type NetworkSettingsSummary = Pick<NetworkSettings, "networkSettingsArn" | "vpcId">;
export type TrustStoreSummary = Pick<TrustStore, "trustStoreArn">;
export type UserAccessLoggingSettingsSummary = Pick<
  UserAccessLoggingSettings,
  "userAccessLoggingSettingsArn" | "kinesisStreamArn"
>;
export type UserSettingsSummary = Pick<
  UserSettings,
  | "userSettingsArn"
  | "copyAllowed"
  | "disconnectTimeoutInMinutes"
  | "downloadAllowed"
  | "idleDisconnectTimeoutInMinutes"
  | "pasteAllowed"
  | "printAllowed"
  | "uploadAllowed"
>;
export type IdentityProviderSummary = Pick<
  IdentityProvider,
  "identityProviderArn" | "identityProviderName" | "identityProviderType"
>;
export type CertificateSummary = Omit<Certificate, "body">;

/** Envelope returned by every associate operation. */
export interface AssociateResponse {
  readonly portalArn?: string;
  readonly browserSettingsArn?: string;
  readonly ipAccessSettingsArn?: string;
  readonly networkSettingsArn?: string;
  readonly trustStoreArn?: string;
  readonly userAccessLoggingSettingsArn?: string;
  readonly userSettingsArn?: string;
}

/** Envelope returned by the create operations: the ARN of the new resource. */
export interface CreatedResource {
  readonly browserSettingsArn?: string;
  readonly identityProviderArn?: string;
  readonly ipAccessSettingsArn?: string;
  readonly networkSettingsArn?: string;
  readonly portalArn?: string;
  readonly portalEndpoint?: string;
  readonly trustStoreArn?: string;
  readonly userAccessLoggingSettingsArn?: string;
  readonly userSettingsArn?: string;
}

/** Pagination parameters shared by the list operations. */
export interface Pagination {
  readonly maxResults?: number;
  readonly nextToken?: string;
}

/** Constructor options for {@link WorkSpacesWebClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://workspaces-web.{region}.amazonaws.com`. */
  readonly baseUrl?: string;
  /** AWS region used to derive the default base URL (default `us-east-1`). */
  readonly region?: string;
  /** Extra headers merged into every request (for example cached SigV4 headers). */
  readonly headers?: Readonly<Record<string, string>>;
  /** Optional hook returning a fresh `Authorization` header per attempt. */
  readonly getAuthHeader?: () => string | undefined | Promise<string | undefined>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
}

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  /** Per-call headers, typically the `X-Amz-*` SigV4 values. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Caller-owned abort signal. */
  readonly signal?: AbortSignal;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string;

  constructor(message: string, status: number, body: unknown, code = "") {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

interface SendOptions {
  readonly pathParams?: Readonly<Record<string, PathParam>>;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: unknown;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
}

const DEFAULT_REGION = "us-east-1";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/;
const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const MAX_BODY_DEPTH = 16;

function defaultBaseUrl(region: string): string {
  return `https://workspaces-web.${region}.amazonaws.com`;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

function sanitizeHeaderName(name: string): string {
  if (/[\s\r\n]/.test(name) || !/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 32)}`);
  }
  return name;
}

function decodeFully(value: string): string {
  let current = value;
  for (let pass = 0; pass < 3; pass += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

function hasTraversal(value: string): boolean {
  if (value.includes("..") || value.includes("\\")) {
    return true;
  }
  return decodeFully(value).split(/[/\\]/).some((segment) => segment === "..");
}

function encodePathParam(value: PathParam): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (CONTROL_CHARS.test(raw)) {
    throw new Error("Invalid control character in path parameter");
  }
  if (hasTraversal(raw) || raw.startsWith(".")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sanitizeQueryKey(key: string): string {
  if (UNSAFE_KEYS.has(key)) {
    throw new Error(`Unsafe query parameter name: ${key}`);
  }
  if (CONTROL_CHARS.test(key)) {
    throw new Error("Invalid control character in query parameter name");
  }
  return key;
}

function sanitizeQueryValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in query parameter value");
  }
  return value;
}

function sanitizeBody(value: unknown, depth = 0): unknown {
  if (depth > MAX_BODY_DEPTH) {
    throw new Error("Request body nesting too deep");
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeBody(item, depth + 1));
  }
  const source = value as Record<string, unknown>;
  const target: Record<string, unknown> = {};
  for (const key of Object.keys(source)) {
    if (UNSAFE_KEYS.has(key)) {
      continue;
    }
    target[key] = sanitizeBody(source[key], depth + 1);
  }
  return target;
}

function redactSecrets(text: string): string {
  return text
    .replace(/(Authorization|X-Amz-Security-Token|X-Amz-Credential)(\s*[:=]\s*)\S+/gi, "$1$2[REDACTED]")
    .replace(/\b(AKIA|ASIA)[A-Z0-9]{12,}\b/g, "[REDACTED]")
    .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]");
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

function errorCode(body: unknown): string {
  if (body && typeof body === "object") {
    const record = body as Record<string, unknown>;
    for (const key of ["__type", "code", "Code"]) {
      const value = record[key];
      if (typeof value === "string" && value.length > 0) {
        return value;
      }
    }
  }
  return "";
}

/**
 * Typed client for Amazon WorkSpaces Web.
 *
 * All request material is validated before it reaches `fetch`: path
 * parameters are single-segment encoded, header names/values reject CRLF and
 * control characters, query keys reject prototype-pollution names, bodies are
 * rebuilt as plain objects dropping unsafe keys, and the request origin is
 * pinned to the configured API root (SSRF).
 *
 * @example
 * const client = new WorkSpacesWebClient({ region: "eu-west-1" });
 * const { portalArn } = await client.createPortal({ displayName: "support" });
 */
export class WorkSpacesWebClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly getAuthHeader:
    | (() => string | undefined | Promise<string | undefined>)
    | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private authInFlight: Promise<string | undefined> | null = null;

  constructor(options: ClientOptions = {}) {
    this.region = options.region ?? DEFAULT_REGION;
    this.baseUrl = options.baseUrl ?? defaultBaseUrl(this.region);
    this.headers = options.headers ?? {};
    this.getAuthHeader = options.getAuthHeader;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    pathTemplate: string,
    pathParams: Readonly<Record<string, PathParam>> = {},
    query: Readonly<Record<string, QueryValue>> = {}
  ): URL {
    const origin = new URL(this.baseUrl);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    if (origin.username || origin.password) {
      throw new Error("Credentials in base URL are not allowed");
    }
    if (/^[a-z][a-z0-9+.-]*:/i.test(pathTemplate) || pathTemplate.startsWith("//")) {
      throw new Error(`Unsafe path template: ${pathTemplate}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathParam(value);
    });
    const hashIndex = resolved.indexOf("#");
    const pathPart = hashIndex >= 0 ? resolved.slice(0, hashIndex) : resolved;
    const hashPart = hashIndex >= 0 ? resolved.slice(hashIndex + 1) : "";
    if (pathPart.includes("\\") || decodeFully(pathPart).split("/").includes("..")) {
      throw new Error(`Unsafe path template: ${pathTemplate}`);
    }
    const basePath = origin.pathname.replace(/\/+$/, "");
    const url = new URL(origin.origin);
    url.pathname = `${basePath}${pathPart.startsWith("/") ? pathPart : `/${pathPart}`}`;
    if (hashPart.length > 0) {
      url.hash = hashPart;
    }
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      const safeKey = sanitizeQueryKey(key);
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(safeKey, sanitizeQueryValue(String(item)));
        }
      } else {
        url.searchParams.set(safeKey, sanitizeQueryValue(String(value)));
      }
    }
    return url;
  }

  /** `AssociateBrowserSettings` - associates a browser settings resource with a web portal. */
  associateBrowserSettings(
    input: { readonly portalArn: string; readonly browserSettingsArn: string },
    options: RequestOptions = {}
  ): Promise<AssociateResponse> {
    return this.send("PUT", "/portals/{portalArn}/browserSettings#browserSettingsArn", {
      pathParams: { portalArn: input.portalArn },
      query: { browserSettingsArn: input.browserSettingsArn },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `AssociateIpAccessSettings` - associates an IP access settings resource with a web portal. */
  associateIpAccessSettings(
    input: { readonly portalArn: string; readonly ipAccessSettingsArn: string },
    options: RequestOptions = {}
  ): Promise<AssociateResponse> {
    return this.send("PUT", "/portals/{portalArn}/ipAccessSettings#ipAccessSettingsArn", {
      pathParams: { portalArn: input.portalArn },
      query: { ipAccessSettingsArn: input.ipAccessSettingsArn },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `AssociateNetworkSettings` - associates a network settings resource with a web portal. */
  associateNetworkSettings(
    input: { readonly portalArn: string; readonly networkSettingsArn: string },
    options: RequestOptions = {}
  ): Promise<AssociateResponse> {
    return this.send("PUT", "/portals/{portalArn}/networkSettings#networkSettingsArn", {
      pathParams: { portalArn: input.portalArn },
      query: { networkSettingsArn: input.networkSettingsArn },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `AssociateTrustStore` - associates a trust store with a web portal. */
  associateTrustStore(
    input: { readonly portalArn: string; readonly trustStoreArn: string },
    options: RequestOptions = {}
  ): Promise<AssociateResponse> {
    return this.send("PUT", "/portals/{portalArn}/trustStores#trustStoreArn", {
      pathParams: { portalArn: input.portalArn },
      query: { trustStoreArn: input.trustStoreArn },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `AssociateUserAccessLoggingSettings` - associates user access logging settings with a web portal. */
  associateUserAccessLoggingSettings(
    input: { readonly portalArn: string; readonly userAccessLoggingSettingsArn: string },
    options: RequestOptions = {}
  ): Promise<AssociateResponse> {
    return this.send(
      "PUT",
      "/portals/{portalArn}/userAccessLoggingSettings#userAccessLoggingSettingsArn",
      {
        pathParams: { portalArn: input.portalArn },
        query: { userAccessLoggingSettingsArn: input.userAccessLoggingSettingsArn },
        headers: options.headers,
        signal: options.signal,
      }
    );
  }

  /** `AssociateUserSettings` - associates a user settings resource with a web portal. */
  associateUserSettings(
    input: { readonly portalArn: string; readonly userSettingsArn: string },
    options: RequestOptions = {}
  ): Promise<AssociateResponse> {
    return this.send("PUT", "/portals/{portalArn}/userSettings#userSettingsArn", {
      pathParams: { portalArn: input.portalArn },
      query: { userSettingsArn: input.userSettingsArn },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `CreateBrowserSettings` - creates a browser settings resource. */
  createBrowserSettings(
    input: {
      readonly browserPolicy: string;
      readonly additionalEncryptionContext?: StringMap;
      readonly clientToken?: string;
      readonly customerManagedKey?: string;
      readonly tags?: readonly Tag[];
    },
    options: RequestOptions = {}
  ): Promise<CreatedResource> {
    return this.send("POST", "/browserSettings", {
      body: input,
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `ListBrowserSettings` - retrieves a list of browser settings. */
  listBrowserSettings(
    input: Pagination = {},
    options: RequestOptions = {}
  ): Promise<{ readonly browserSettings?: readonly BrowserSettingsSummary[]; readonly nextToken?: string }> {
    return this.send("GET", "/browserSettings", {
      query: { maxResults: input.maxResults, nextToken: input.nextToken },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `CreateIdentityProvider` - creates an identity provider resource. */
  createIdentityProvider(
    input: {
      readonly identityProviderDetails: StringMap;
      readonly identityProviderName: string;
      readonly identityProviderType: IdentityProviderType;
      readonly portalArn: string;
      readonly clientToken?: string;
    },
    options: RequestOptions = {}
  ): Promise<CreatedResource> {
    return this.send("POST", "/identityProviders", {
      body: input,
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `CreateIpAccessSettings` - creates an IP access settings resource. */
  createIpAccessSettings(
    input: {
      readonly ipRules: readonly IpRule[];
      readonly additionalEncryptionContext?: StringMap;
      readonly clientToken?: string;
      readonly customerManagedKey?: string;
      readonly description?: string;
      readonly displayName?: string;
      readonly tags?: readonly Tag[];
    },
    options: RequestOptions = {}
  ): Promise<CreatedResource> {
    return this.send("POST", "/ipAccessSettings", {
      body: input,
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `ListIpAccessSettings` - retrieves a list of IP access settings. */
  listIpAccessSettings(
    input: Pagination = {},
    options: RequestOptions = {}
  ): Promise<{ readonly ipAccessSettings?: readonly IpAccessSettingsSummary[]; readonly nextToken?: string }> {
    return this.send("GET", "/ipAccessSettings", {
      query: { maxResults: input.maxResults, nextToken: input.nextToken },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `CreateNetworkSettings` - creates a network settings resource. */
  createNetworkSettings(
    input: {
      readonly securityGroupIds: readonly string[];
      readonly subnetIds: readonly string[];
      readonly vpcId: string;
      readonly clientToken?: string;
      readonly tags?: readonly Tag[];
    },
    options: RequestOptions = {}
  ): Promise<CreatedResource> {
    return this.send("POST", "/networkSettings", {
      body: input,
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `ListNetworkSettings` - retrieves a list of network settings. */
  listNetworkSettings(
    input: Pagination = {},
    options: RequestOptions = {}
  ): Promise<{ readonly networkSettings?: readonly NetworkSettingsSummary[]; readonly nextToken?: string }> {
    return this.send("GET", "/networkSettings", {
      query: { maxResults: input.maxResults, nextToken: input.nextToken },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `CreatePortal` - creates a web portal. */
  createPortal(
    input: {
      readonly additionalEncryptionContext?: StringMap;
      readonly authenticationType?: AuthenticationType;
      readonly clientToken?: string;
      readonly customerManagedKey?: string;
      readonly displayName?: string;
      readonly tags?: readonly Tag[];
    } = {},
    options: RequestOptions = {}
  ): Promise<CreatedResource> {
    return this.send("POST", "/portals", {
      body: input,
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `ListPortals` - retrieves a list of web portals. */
  listPortals(
    input: Pagination = {},
    options: RequestOptions = {}
  ): Promise<{ readonly portals?: readonly PortalSummary[]; readonly nextToken?: string }> {
    return this.send("GET", "/portals", {
      query: { maxResults: input.maxResults, nextToken: input.nextToken },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `CreateTrustStore` - creates a trust store holding CA certificates. */
  createTrustStore(
    input: {
      readonly certificateList: readonly string[];
      readonly clientToken?: string;
      readonly tags?: readonly Tag[];
    },
    options: RequestOptions = {}
  ): Promise<CreatedResource> {
    return this.send("POST", "/trustStores", {
      body: input,
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `ListTrustStores` - retrieves a list of trust stores. */
  listTrustStores(
    input: Pagination = {},
    options: RequestOptions = {}
  ): Promise<{ readonly trustStores?: readonly TrustStoreSummary[]; readonly nextToken?: string }> {
    return this.send("GET", "/trustStores", {
      query: { maxResults: input.maxResults, nextToken: input.nextToken },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `CreateUserAccessLoggingSettings` - creates a user access logging settings resource. */
  createUserAccessLoggingSettings(
    input: {
      readonly kinesisStreamArn: string;
      readonly clientToken?: string;
      readonly tags?: readonly Tag[];
    },
    options: RequestOptions = {}
  ): Promise<CreatedResource> {
    return this.send("POST", "/userAccessLoggingSettings", {
      body: input,
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `ListUserAccessLoggingSettings` - retrieves a list of user access logging settings. */
  listUserAccessLoggingSettings(
    input: Pagination = {},
    options: RequestOptions = {}
  ): Promise<{
    readonly userAccessLoggingSettings?: readonly UserAccessLoggingSettingsSummary[];
    readonly nextToken?: string;
  }> {
    return this.send("GET", "/userAccessLoggingSettings", {
      query: { maxResults: input.maxResults, nextToken: input.nextToken },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `CreateUserSettings` - creates a user settings resource. */
  createUserSettings(
    input: {
      readonly copyAllowed: EnabledType;
      readonly downloadAllowed: EnabledType;
      readonly pasteAllowed: EnabledType;
      readonly printAllowed: EnabledType;
      readonly uploadAllowed: EnabledType;
      readonly clientToken?: string;
      readonly disconnectTimeoutInMinutes?: number;
      readonly idleDisconnectTimeoutInMinutes?: number;
      readonly tags?: readonly Tag[];
    },
    options: RequestOptions = {}
  ): Promise<CreatedResource> {
    return this.send("POST", "/userSettings", {
      body: input,
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `ListUserSettings` - retrieves a list of user settings. */
  listUserSettings(
    input: Pagination = {},
    options: RequestOptions = {}
  ): Promise<{ readonly userSettings?: readonly UserSettingsSummary[]; readonly nextToken?: string }> {
    return this.send("GET", "/userSettings", {
      query: { maxResults: input.maxResults, nextToken: input.nextToken },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `DeleteBrowserSettings` - deletes browser settings. */
  async deleteBrowserSettings(
    input: { readonly browserSettingsArn: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("DELETE", "/browserSettings/{browserSettingsArn}", {
      pathParams: { browserSettingsArn: input.browserSettingsArn },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `GetBrowserSettings` - gets browser settings. */
  getBrowserSettings(
    input: { readonly browserSettingsArn: string },
    options: RequestOptions = {}
  ): Promise<{ readonly browserSettings?: BrowserSettings }> {
    return this.send("GET", "/browserSettings/{browserSettingsArn}", {
      pathParams: { browserSettingsArn: input.browserSettingsArn },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `UpdateBrowserSettings` - updates browser settings. */
  updateBrowserSettings(
    input: {
      readonly browserSettingsArn: string;
      readonly browserPolicy?: string;
      readonly clientToken?: string;
    },
    options: RequestOptions = {}
  ): Promise<{ readonly browserSettings?: BrowserSettings }> {
    const { browserSettingsArn, ...body } = input;
    return this.send("PATCH", "/browserSettings/{browserSettingsArn}", {
      pathParams: { browserSettingsArn },
      body,
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `DeleteIdentityProvider` - deletes the identity provider. */
  async deleteIdentityProvider(
    input: { readonly identityProviderArn: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("DELETE", "/identityProviders/{identityProviderArn}", {
      pathParams: { identityProviderArn: input.identityProviderArn },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `GetIdentityProvider` - gets the identity provider. */
  getIdentityProvider(
    input: { readonly identityProviderArn: string },
    options: RequestOptions = {}
  ): Promise<{ readonly identityProvider?: IdentityProvider }> {
    return this.send("GET", "/identityProviders/{identityProviderArn}", {
      pathParams: { identityProviderArn: input.identityProviderArn },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `UpdateIdentityProvider` - updates the identity provider. */
  updateIdentityProvider(
    input: {
      readonly identityProviderArn: string;
      readonly clientToken?: string;
      readonly identityProviderDetails?: StringMap;
      readonly identityProviderName?: string;
      readonly identityProviderType?: IdentityProviderType;
    },
    options: RequestOptions = {}
  ): Promise<{ readonly identityProvider?: IdentityProvider }> {
    const { identityProviderArn, ...body } = input;
    return this.send("PATCH", "/identityProviders/{identityProviderArn}", {
      pathParams: { identityProviderArn },
      body,
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `DeleteIpAccessSettings` - deletes IP access settings. */
  async deleteIpAccessSettings(
    input: { readonly ipAccessSettingsArn: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("DELETE", "/ipAccessSettings/{ipAccessSettingsArn}", {
      pathParams: { ipAccessSettingsArn: input.ipAccessSettingsArn },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `GetIpAccessSettings` - gets the IP access settings. */
  getIpAccessSettings(
    input: { readonly ipAccessSettingsArn: string },
    options: RequestOptions = {}
  ): Promise<{ readonly ipAccessSettings?: IpAccessSettings }> {
    return this.send("GET", "/ipAccessSettings/{ipAccessSettingsArn}", {
      pathParams: { ipAccessSettingsArn: input.ipAccessSettingsArn },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `UpdateIpAccessSettings` - updates IP access settings. */
  updateIpAccessSettings(
    input: {
      readonly ipAccessSettingsArn: string;
      readonly clientToken?: string;
      readonly description?: string;
      readonly displayName?: string;
      readonly ipRules?: readonly IpRule[];
    },
    options: RequestOptions = {}
  ): Promise<{ readonly ipAccessSettings?: IpAccessSettings }> {
    const { ipAccessSettingsArn, ...body } = input;
    return this.send("PATCH", "/ipAccessSettings/{ipAccessSettingsArn}", {
      pathParams: { ipAccessSettingsArn },
      body,
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `DeleteNetworkSettings` - deletes network settings. */
  async deleteNetworkSettings(
    input: { readonly networkSettingsArn: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("DELETE", "/networkSettings/{networkSettingsArn}", {
      pathParams: { networkSettingsArn: input.networkSettingsArn },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `GetNetworkSettings` - gets the network settings. */
  getNetworkSettings(
    input: { readonly networkSettingsArn: string },
    options: RequestOptions = {}
  ): Promise<{ readonly networkSettings?: NetworkSettings }> {
    return this.send("GET", "/networkSettings/{networkSettingsArn}", {
      pathParams: { networkSettingsArn: input.networkSettingsArn },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `UpdateNetworkSettings` - updates network settings. */
  updateNetworkSettings(
    input: {
      readonly networkSettingsArn: string;
      readonly clientToken?: string;
      readonly securityGroupIds?: readonly string[];
      readonly subnetIds?: readonly string[];
      readonly vpcId?: string;
    },
    options: RequestOptions = {}
  ): Promise<{ readonly networkSettings?: NetworkSettings }> {
    const { networkSettingsArn, ...body } = input;
    return this.send("PATCH", "/networkSettings/{networkSettingsArn}", {
      pathParams: { networkSettingsArn },
      body,
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `DeletePortal` - deletes a web portal. */
  async deletePortal(
    input: { readonly portalArn: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("DELETE", "/portals/{portalArn}", {
      pathParams: { portalArn: input.portalArn },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `GetPortal` - gets the web portal. */
  getPortal(
    input: { readonly portalArn: string },
    options: RequestOptions = {}
  ): Promise<{ readonly portal?: Portal }> {
    return this.send("GET", "/portals/{portalArn}", {
      pathParams: { portalArn: input.portalArn },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `UpdatePortal` - updates a web portal. */
  updatePortal(
    input: {
      readonly portalArn: string;
      readonly authenticationType?: AuthenticationType;
      readonly displayName?: string;
    },
    options: RequestOptions = {}
  ): Promise<{ readonly portal?: Portal }> {
    const { portalArn, ...body } = input;
    return this.send("PUT", "/portals/{portalArn}", {
      pathParams: { portalArn },
      body,
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `DeleteTrustStore` - deletes the trust store. */
  async deleteTrustStore(
    input: { readonly trustStoreArn: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("DELETE", "/trustStores/{trustStoreArn}", {
      pathParams: { trustStoreArn: input.trustStoreArn },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `GetTrustStore` - gets the trust store. */
  getTrustStore(
    input: { readonly trustStoreArn: string },
    options: RequestOptions = {}
  ): Promise<{ readonly trustStore?: TrustStore }> {
    return this.send("GET", "/trustStores/{trustStoreArn}", {
      pathParams: { trustStoreArn: input.trustStoreArn },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `UpdateTrustStore` - updates the trust store. */
  updateTrustStore(
    input: {
      readonly trustStoreArn: string;
      readonly certificatesToAdd?: readonly string[];
      readonly certificatesToDelete?: readonly string[];
      readonly clientToken?: string;
    },
    options: RequestOptions = {}
  ): Promise<{ readonly trustStoreArn?: string }> {
    const { trustStoreArn, ...body } = input;
    return this.send("PATCH", "/trustStores/{trustStoreArn}", {
      pathParams: { trustStoreArn },
      body,
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `DeleteUserAccessLoggingSettings` - deletes user access logging settings. */
  async deleteUserAccessLoggingSettings(
    input: { readonly userAccessLoggingSettingsArn: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("DELETE", "/userAccessLoggingSettings/{userAccessLoggingSettingsArn}", {
      pathParams: { userAccessLoggingSettingsArn: input.userAccessLoggingSettingsArn },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `GetUserAccessLoggingSettings` - gets user access logging settings. */
  getUserAccessLoggingSettings(
    input: { readonly userAccessLoggingSettingsArn: string },
    options: RequestOptions = {}
  ): Promise<{ readonly userAccessLoggingSettings?: UserAccessLoggingSettings }> {
    return this.send("GET", "/userAccessLoggingSettings/{userAccessLoggingSettingsArn}", {
      pathParams: { userAccessLoggingSettingsArn: input.userAccessLoggingSettingsArn },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `UpdateUserAccessLoggingSettings` - updates the user access logging settings. */
  updateUserAccessLoggingSettings(
    input: {
      readonly userAccessLoggingSettingsArn: string;
      readonly clientToken?: string;
      readonly kinesisStreamArn?: string;
    },
    options: RequestOptions = {}
  ): Promise<{ readonly userAccessLoggingSettings?: UserAccessLoggingSettings }> {
    const { userAccessLoggingSettingsArn, ...body } = input;
    return this.send("PATCH", "/userAccessLoggingSettings/{userAccessLoggingSettingsArn}", {
      pathParams: { userAccessLoggingSettingsArn },
      body,
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `DeleteUserSettings` - deletes user settings. */
  async deleteUserSettings(
    input: { readonly userSettingsArn: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("DELETE", "/userSettings/{userSettingsArn}", {
      pathParams: { userSettingsArn: input.userSettingsArn },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `GetUserSettings` - gets user settings. */
  getUserSettings(
    input: { readonly userSettingsArn: string },
    options: RequestOptions = {}
  ): Promise<{ readonly userSettings?: UserSettings }> {
    return this.send("GET", "/userSettings/{userSettingsArn}", {
      pathParams: { userSettingsArn: input.userSettingsArn },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `UpdateUserSettings` - updates the user settings. */
  updateUserSettings(
    input: {
      readonly userSettingsArn: string;
      readonly clientToken?: string;
      readonly copyAllowed?: EnabledType;
      readonly disconnectTimeoutInMinutes?: number;
      readonly downloadAllowed?: EnabledType;
      readonly idleDisconnectTimeoutInMinutes?: number;
      readonly pasteAllowed?: EnabledType;
      readonly printAllowed?: EnabledType;
      readonly uploadAllowed?: EnabledType;
    },
    options: RequestOptions = {}
  ): Promise<{ readonly userSettings?: UserSettings }> {
    const { userSettingsArn, ...body } = input;
    return this.send("PATCH", "/userSettings/{userSettingsArn}", {
      pathParams: { userSettingsArn },
      body,
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `DisassociateBrowserSettings` - disassociates browser settings from a web portal. */
  async disassociateBrowserSettings(
    input: { readonly portalArn: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("DELETE", "/portals/{portalArn}/browserSettings", {
      pathParams: { portalArn: input.portalArn },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `DisassociateIpAccessSettings` - disassociates IP access settings from a web portal. */
  async disassociateIpAccessSettings(
    input: { readonly portalArn: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("DELETE", "/portals/{portalArn}/ipAccessSettings", {
      pathParams: { portalArn: input.portalArn },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `DisassociateNetworkSettings` - disassociates network settings from a web portal. */
  async disassociateNetworkSettings(
    input: { readonly portalArn: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("DELETE", "/portals/{portalArn}/networkSettings", {
      pathParams: { portalArn: input.portalArn },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `DisassociateTrustStore` - disassociates a trust store from a web portal. */
  async disassociateTrustStore(
    input: { readonly portalArn: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("DELETE", "/portals/{portalArn}/trustStores", {
      pathParams: { portalArn: input.portalArn },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `DisassociateUserAccessLoggingSettings` - disassociates user access logging settings from a web portal. */
  async disassociateUserAccessLoggingSettings(
    input: { readonly portalArn: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("DELETE", "/portals/{portalArn}/userAccessLoggingSettings", {
      pathParams: { portalArn: input.portalArn },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `DisassociateUserSettings` - disassociates user settings from a web portal. */
  async disassociateUserSettings(
    input: { readonly portalArn: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("DELETE", "/portals/{portalArn}/userSettings", {
      pathParams: { portalArn: input.portalArn },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `GetPortalServiceProviderMetadata` - gets the service provider metadata. */
  getPortalServiceProviderMetadata(
    input: { readonly portalArn: string },
    options: RequestOptions = {}
  ): Promise<{ readonly portalArn?: string; readonly serviceProviderSamlMetadata?: string }> {
    return this.send("GET", "/portalIdp/{portalArn}", {
      pathParams: { portalArn: input.portalArn },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `GetTrustStoreCertificate` - gets the trust store certificate. */
  getTrustStoreCertificate(
    input: { readonly trustStoreArn: string; readonly thumbprint: string },
    options: RequestOptions = {}
  ): Promise<{ readonly certificate?: Certificate; readonly trustStoreArn?: string }> {
    return this.send("GET", "/trustStores/{trustStoreArn}/certificate#thumbprint", {
      pathParams: { trustStoreArn: input.trustStoreArn },
      query: { thumbprint: input.thumbprint },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `ListIdentityProviders` - retrieves a list of identity providers for a web portal. */
  listIdentityProviders(
    input: { readonly portalArn: string } & Pagination,
    options: RequestOptions = {}
  ): Promise<{ readonly identityProviders?: readonly IdentityProviderSummary[]; readonly nextToken?: string }> {
    return this.send("GET", "/portals/{portalArn}/identityProviders", {
      pathParams: { portalArn: input.portalArn },
      query: { maxResults: input.maxResults, nextToken: input.nextToken },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `ListTagsForResource` - retrieves a list of tags for a resource. */
  listTagsForResource(
    input: { readonly resourceArn: string },
    options: RequestOptions = {}
  ): Promise<{ readonly tags?: readonly Tag[] }> {
    return this.send("GET", "/tags/{resourceArn}", {
      pathParams: { resourceArn: input.resourceArn },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `TagResource` - adds or overwrites one or more tags for the specified resource. */
  async tagResource(
    input: { readonly resourceArn: string; readonly tags: readonly Tag[]; readonly clientToken?: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("POST", "/tags/{resourceArn}", {
      pathParams: { resourceArn: input.resourceArn },
      body: { tags: input.tags, clientToken: input.clientToken },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `ListTrustStoreCertificates` - retrieves a list of trust store certificates. */
  listTrustStoreCertificates(
    input: { readonly trustStoreArn: string } & Pagination,
    options: RequestOptions = {}
  ): Promise<{
    readonly certificateList?: readonly CertificateSummary[];
    readonly nextToken?: string;
    readonly trustStoreArn?: string;
  }> {
    return this.send("GET", "/trustStores/{trustStoreArn}/certificates", {
      pathParams: { trustStoreArn: input.trustStoreArn },
      query: { maxResults: input.maxResults, nextToken: input.nextToken },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `UntagResource` - removes one or more tags from the specified resource. */
  async untagResource(
    input: { readonly resourceArn: string; readonly tagKeys: readonly string[] },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("DELETE", "/tags/{resourceArn}#tagKeys", {
      pathParams: { resourceArn: input.resourceArn },
      query: { tagKeys: input.tagKeys },
      headers: options.headers,
      signal: options.signal,
    });
  }

  private async authHeader(): Promise<string | undefined> {
    if (!this.getAuthHeader) {
      return undefined;
    }
    if (!this.authInFlight) {
      this.authInFlight = Promise.resolve()
        .then(() => this.getAuthHeader?.())
        .finally(() => {
          this.authInFlight = null;
        });
    }
    return this.authInFlight;
  }

  private async send<T>(method: string, path: string, init: SendOptions = {}): Promise<T> {
    const url = this.buildUrl(path, init.pathParams, init.query);
    const payload =
      init.body === undefined ? undefined : JSON.stringify(sanitizeBody(init.body));
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        const merged: Record<string, string> = { ...this.headers, ...(init.headers ?? {}) };
        for (const key of Object.keys(merged)) {
          if (UNSAFE_KEYS.has(key)) {
            throw new Error(`Unsafe header name: ${key}`);
          }
          const value = merged[key];
          if (value === undefined) {
            continue;
          }
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const auth = await this.authHeader();
        if (auth) {
          headers.set("Authorization", sanitizeHeaderValue(auth));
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
        const code = errorCode(parsed);
        throw new ApiError(
          redactSecrets(
            `${method} ${path} failed with HTTP ${response.status}${code ? ` (${code})` : ""}`
          ),
          response.status,
          parsed,
          code
        );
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
        init.signal?.removeEventListener("abort", forwardAbort);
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

/** Convenience factory mirroring `new WorkSpacesWebClient(options)`. */
export function createClient(options: ClientOptions = {}): WorkSpacesWebClient {
  return new WorkSpacesWebClient(options);
}
