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

/**
 * Compact route table: `[method, path template]`.
 *
 * Every typed method dispatches through this table by index, so each path
 * template exists exactly once in the bundle and the operation id is derived
 * from the pair instead of being stored as a literal.
 */
const ROUTES: readonly (readonly [string, string])[] = [
  ["PUT", "/portals/{portalArn}/browserSettings#browserSettingsArn"],
  ["PUT", "/portals/{portalArn}/ipAccessSettings#ipAccessSettingsArn"],
  ["PUT", "/portals/{portalArn}/networkSettings#networkSettingsArn"],
  ["PUT", "/portals/{portalArn}/trustStores#trustStoreArn"],
  ["PUT", "/portals/{portalArn}/userAccessLoggingSettings#userAccessLoggingSettingsArn"],
  ["PUT", "/portals/{portalArn}/userSettings#userSettingsArn"],
  ["POST", "/browserSettings"],
  ["GET", "/browserSettings"],
  ["POST", "/identityProviders"],
  ["POST", "/ipAccessSettings"],
  ["GET", "/ipAccessSettings"],
  ["POST", "/networkSettings"],
  ["GET", "/networkSettings"],
  ["POST", "/portals"],
  ["GET", "/portals"],
  ["POST", "/trustStores"],
  ["GET", "/trustStores"],
  ["POST", "/userAccessLoggingSettings"],
  ["GET", "/userAccessLoggingSettings"],
  ["POST", "/userSettings"],
  ["GET", "/userSettings"],
  ["DELETE", "/browserSettings/{browserSettingsArn}"],
  ["GET", "/browserSettings/{browserSettingsArn}"],
  ["PATCH", "/browserSettings/{browserSettingsArn}"],
  ["DELETE", "/identityProviders/{identityProviderArn}"],
  ["GET", "/identityProviders/{identityProviderArn}"],
  ["PATCH", "/identityProviders/{identityProviderArn}"],
  ["DELETE", "/ipAccessSettings/{ipAccessSettingsArn}"],
  ["GET", "/ipAccessSettings/{ipAccessSettingsArn}"],
  ["PATCH", "/ipAccessSettings/{ipAccessSettingsArn}"],
  ["DELETE", "/networkSettings/{networkSettingsArn}"],
  ["GET", "/networkSettings/{networkSettingsArn}"],
  ["PATCH", "/networkSettings/{networkSettingsArn}"],
  ["DELETE", "/portals/{portalArn}"],
  ["GET", "/portals/{portalArn}"],
  ["PUT", "/portals/{portalArn}"],
  ["DELETE", "/trustStores/{trustStoreArn}"],
  ["GET", "/trustStores/{trustStoreArn}"],
  ["PATCH", "/trustStores/{trustStoreArn}"],
  ["DELETE", "/userAccessLoggingSettings/{userAccessLoggingSettingsArn}"],
  ["GET", "/userAccessLoggingSettings/{userAccessLoggingSettingsArn}"],
  ["PATCH", "/userAccessLoggingSettings/{userAccessLoggingSettingsArn}"],
  ["DELETE", "/userSettings/{userSettingsArn}"],
  ["GET", "/userSettings/{userSettingsArn}"],
  ["PATCH", "/userSettings/{userSettingsArn}"],
  ["DELETE", "/portals/{portalArn}/browserSettings"],
  ["DELETE", "/portals/{portalArn}/ipAccessSettings"],
  ["DELETE", "/portals/{portalArn}/networkSettings"],
  ["DELETE", "/portals/{portalArn}/trustStores"],
  ["DELETE", "/portals/{portalArn}/userAccessLoggingSettings"],
  ["DELETE", "/portals/{portalArn}/userSettings"],
  ["GET", "/portalIdp/{portalArn}"],
  ["GET", "/trustStores/{trustStoreArn}/certificate#thumbprint"],
  ["GET", "/portals/{portalArn}/identityProviders"],
  ["GET", "/tags/{resourceArn}"],
  ["POST", "/tags/{resourceArn}"],
  ["GET", "/trustStores/{trustStoreArn}/certificates"],
  ["DELETE", "/tags/{resourceArn}#tagKeys"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path]) => ({
  method,
  path,
  operationId: `${method}:${path}`,
}));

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

const DEFAULT_REGION = "us-east-1";
const RETRYABLE = new Set<number>([429, 500, 502, 503, 504]);
const CTRL = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/;
const UNSAFE = new Set(["__proto__", "constructor", "prototype"]);
const SLOT = /\{([^}]+)\}/;

interface SendOptions {
  readonly pathParams?: Readonly<Record<string, PathParam>>;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: unknown;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
}

function headerValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CTRL.test(value)) {
    throw new Error("Bad character in header value");
  }
  return value;
}

function headerName(name: string): string {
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

function pathSegment(value: PathParam): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (CTRL.test(raw)) {
    throw new Error("Bad character in path parameter");
  }
  if (
    raw.startsWith(".") ||
    raw.includes("..") ||
    raw.includes("\\") ||
    decodeFully(raw).split(/[/\\]/).some((part) => part === "..")
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sanitizeBody(value: unknown, depth = 0): unknown {
  if (depth > 16) {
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
    if (!UNSAFE.has(key)) {
      target[key] = sanitizeBody(source[key], depth + 1);
    }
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
  const record = (body ?? {}) as Record<string, unknown>;
  const value = record.__type ?? record.code ?? record.Code;
  return typeof value === "string" ? value : "";
}

function page(input: Pagination): Readonly<Record<string, QueryValue>> {
  return { maxResults: input.maxResults, nextToken: input.nextToken };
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
    this.baseUrl = options.baseUrl ?? `https://workspaces-web.${this.region}.amazonaws.com`;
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
      return pathSegment(value);
    });
    const hashIndex = resolved.indexOf("#");
    const pathPart = hashIndex >= 0 ? resolved.slice(0, hashIndex) : resolved;
    const hashPart = hashIndex >= 0 ? resolved.slice(hashIndex + 1) : "";
    if (pathPart.includes("\\") || decodeFully(pathPart).split("/").includes("..")) {
      throw new Error(`Unsafe path template: ${pathTemplate}`);
    }
    const url = new URL(origin.origin);
    url.pathname = `${origin.pathname.replace(/\/+$/, "")}${pathPart.startsWith("/") ? pathPart : `/${pathPart}`}`;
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
      if (UNSAFE.has(key)) {
        throw new Error(`Unsafe query parameter name: ${key}`);
      }
      for (const item of Array.isArray(value) ? value.map(String) : [String(value)]) {
        if (CTRL.test(key) || CTRL.test(item)) {
          throw new Error("Bad character in query parameter");
        }
        url.searchParams.append(key, item);
      }
    }
    return url;
  }

  /** `AssociateBrowserSettings` - associates a browser settings resource with a web portal. */
  associateBrowserSettings(
    input: { readonly portalArn: string; readonly browserSettingsArn: string },
    options: RequestOptions = {}
  ): Promise<AssociateResponse> {
    return this.call(0, input.portalArn, { browserSettingsArn: input.browserSettingsArn }, undefined, options);
  }

  /** `AssociateIpAccessSettings` - associates an IP access settings resource with a web portal. */
  associateIpAccessSettings(
    input: { readonly portalArn: string; readonly ipAccessSettingsArn: string },
    options: RequestOptions = {}
  ): Promise<AssociateResponse> {
    return this.call(1, input.portalArn, { ipAccessSettingsArn: input.ipAccessSettingsArn }, undefined, options);
  }

  /** `AssociateNetworkSettings` - associates a network settings resource with a web portal. */
  associateNetworkSettings(
    input: { readonly portalArn: string; readonly networkSettingsArn: string },
    options: RequestOptions = {}
  ): Promise<AssociateResponse> {
    return this.call(2, input.portalArn, { networkSettingsArn: input.networkSettingsArn }, undefined, options);
  }

  /** `AssociateTrustStore` - associates a trust store with a web portal. */
  associateTrustStore(
    input: { readonly portalArn: string; readonly trustStoreArn: string },
    options: RequestOptions = {}
  ): Promise<AssociateResponse> {
    return this.call(3, input.portalArn, { trustStoreArn: input.trustStoreArn }, undefined, options);
  }

  /** `AssociateUserAccessLoggingSettings` - associates user access logging settings with a web portal. */
  associateUserAccessLoggingSettings(
    input: { readonly portalArn: string; readonly userAccessLoggingSettingsArn: string },
    options: RequestOptions = {}
  ): Promise<AssociateResponse> {
    return this.call(
      4,
      input.portalArn,
      { userAccessLoggingSettingsArn: input.userAccessLoggingSettingsArn },
      undefined,
      options
    );
  }

  /** `AssociateUserSettings` - associates a user settings resource with a web portal. */
  associateUserSettings(
    input: { readonly portalArn: string; readonly userSettingsArn: string },
    options: RequestOptions = {}
  ): Promise<AssociateResponse> {
    return this.call(5, input.portalArn, { userSettingsArn: input.userSettingsArn }, undefined, options);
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
    return this.call(6, undefined, undefined, input, options);
  }

  /** `ListBrowserSettings` - retrieves a list of browser settings. */
  listBrowserSettings(
    input: Pagination = {},
    options: RequestOptions = {}
  ): Promise<{ readonly browserSettings?: readonly BrowserSettingsSummary[]; readonly nextToken?: string }> {
    return this.call(7, undefined, page(input), undefined, options);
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
    return this.call(8, undefined, undefined, input, options);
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
    return this.call(9, undefined, undefined, input, options);
  }

  /** `ListIpAccessSettings` - retrieves a list of IP access settings. */
  listIpAccessSettings(
    input: Pagination = {},
    options: RequestOptions = {}
  ): Promise<{ readonly ipAccessSettings?: readonly IpAccessSettingsSummary[]; readonly nextToken?: string }> {
    return this.call(10, undefined, page(input), undefined, options);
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
    return this.call(11, undefined, undefined, input, options);
  }

  /** `ListNetworkSettings` - retrieves a list of network settings. */
  listNetworkSettings(
    input: Pagination = {},
    options: RequestOptions = {}
  ): Promise<{ readonly networkSettings?: readonly NetworkSettingsSummary[]; readonly nextToken?: string }> {
    return this.call(12, undefined, page(input), undefined, options);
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
    return this.call(13, undefined, undefined, input, options);
  }

  /** `ListPortals` - retrieves a list of web portals. */
  listPortals(
    input: Pagination = {},
    options: RequestOptions = {}
  ): Promise<{ readonly portals?: readonly PortalSummary[]; readonly nextToken?: string }> {
    return this.call(14, undefined, page(input), undefined, options);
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
    return this.call(15, undefined, undefined, input, options);
  }

  /** `ListTrustStores` - retrieves a list of trust stores. */
  listTrustStores(
    input: Pagination = {},
    options: RequestOptions = {}
  ): Promise<{ readonly trustStores?: readonly TrustStoreSummary[]; readonly nextToken?: string }> {
    return this.call(16, undefined, page(input), undefined, options);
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
    return this.call(17, undefined, undefined, input, options);
  }

  /** `ListUserAccessLoggingSettings` - retrieves a list of user access logging settings. */
  listUserAccessLoggingSettings(
    input: Pagination = {},
    options: RequestOptions = {}
  ): Promise<{
    readonly userAccessLoggingSettings?: readonly UserAccessLoggingSettingsSummary[];
    readonly nextToken?: string;
  }> {
    return this.call(18, undefined, page(input), undefined, options);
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
    return this.call(19, undefined, undefined, input, options);
  }

  /** `ListUserSettings` - retrieves a list of user settings. */
  listUserSettings(
    input: Pagination = {},
    options: RequestOptions = {}
  ): Promise<{ readonly userSettings?: readonly UserSettingsSummary[]; readonly nextToken?: string }> {
    return this.call(20, undefined, page(input), undefined, options);
  }

  /** `DeleteBrowserSettings` - deletes browser settings. */
  deleteBrowserSettings(
    input: { readonly browserSettingsArn: string },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call(21, input.browserSettingsArn, undefined, undefined, options);
  }

  /** `GetBrowserSettings` - gets browser settings. */
  getBrowserSettings(
    input: { readonly browserSettingsArn: string },
    options: RequestOptions = {}
  ): Promise<{ readonly browserSettings?: BrowserSettings }> {
    return this.call(22, input.browserSettingsArn, undefined, undefined, options);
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
    return this.call(
      23,
      input.browserSettingsArn,
      undefined,
      { browserPolicy: input.browserPolicy, clientToken: input.clientToken },
      options
    );
  }

  /** `DeleteIdentityProvider` - deletes the identity provider. */
  deleteIdentityProvider(
    input: { readonly identityProviderArn: string },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call(24, input.identityProviderArn, undefined, undefined, options);
  }

  /** `GetIdentityProvider` - gets the identity provider. */
  getIdentityProvider(
    input: { readonly identityProviderArn: string },
    options: RequestOptions = {}
  ): Promise<{ readonly identityProvider?: IdentityProvider }> {
    return this.call(25, input.identityProviderArn, undefined, undefined, options);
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
    return this.call(
      26,
      input.identityProviderArn,
      undefined,
      {
        clientToken: input.clientToken,
        identityProviderDetails: input.identityProviderDetails,
        identityProviderName: input.identityProviderName,
        identityProviderType: input.identityProviderType,
      },
      options
    );
  }

  /** `DeleteIpAccessSettings` - deletes IP access settings. */
  deleteIpAccessSettings(
    input: { readonly ipAccessSettingsArn: string },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call(27, input.ipAccessSettingsArn, undefined, undefined, options);
  }

  /** `GetIpAccessSettings` - gets the IP access settings. */
  getIpAccessSettings(
    input: { readonly ipAccessSettingsArn: string },
    options: RequestOptions = {}
  ): Promise<{ readonly ipAccessSettings?: IpAccessSettings }> {
    return this.call(28, input.ipAccessSettingsArn, undefined, undefined, options);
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
    return this.call(
      29,
      input.ipAccessSettingsArn,
      undefined,
      {
        clientToken: input.clientToken,
        description: input.description,
        displayName: input.displayName,
        ipRules: input.ipRules,
      },
      options
    );
  }

  /** `DeleteNetworkSettings` - deletes network settings. */
  deleteNetworkSettings(
    input: { readonly networkSettingsArn: string },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call(30, input.networkSettingsArn, undefined, undefined, options);
  }

  /** `GetNetworkSettings` - gets the network settings. */
  getNetworkSettings(
    input: { readonly networkSettingsArn: string },
    options: RequestOptions = {}
  ): Promise<{ readonly networkSettings?: NetworkSettings }> {
    return this.call(31, input.networkSettingsArn, undefined, undefined, options);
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
    return this.call(
      32,
      input.networkSettingsArn,
      undefined,
      {
        clientToken: input.clientToken,
        securityGroupIds: input.securityGroupIds,
        subnetIds: input.subnetIds,
        vpcId: input.vpcId,
      },
      options
    );
  }

  /** `DeletePortal` - deletes a web portal. */
  deletePortal(input: { readonly portalArn: string }, options: RequestOptions = {}): Promise<void> {
    return this.call(33, input.portalArn, undefined, undefined, options);
  }

  /** `GetPortal` - gets the web portal. */
  getPortal(
    input: { readonly portalArn: string },
    options: RequestOptions = {}
  ): Promise<{ readonly portal?: Portal }> {
    return this.call(34, input.portalArn, undefined, undefined, options);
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
    return this.call(
      35,
      input.portalArn,
      undefined,
      { authenticationType: input.authenticationType, displayName: input.displayName },
      options
    );
  }

  /** `DeleteTrustStore` - deletes the trust store. */
  deleteTrustStore(
    input: { readonly trustStoreArn: string },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call(36, input.trustStoreArn, undefined, undefined, options);
  }

  /** `GetTrustStore` - gets the trust store. */
  getTrustStore(
    input: { readonly trustStoreArn: string },
    options: RequestOptions = {}
  ): Promise<{ readonly trustStore?: TrustStore }> {
    return this.call(37, input.trustStoreArn, undefined, undefined, options);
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
    return this.call(
      38,
      input.trustStoreArn,
      undefined,
      {
        certificatesToAdd: input.certificatesToAdd,
        certificatesToDelete: input.certificatesToDelete,
        clientToken: input.clientToken,
      },
      options
    );
  }

  /** `DeleteUserAccessLoggingSettings` - deletes user access logging settings. */
  deleteUserAccessLoggingSettings(
    input: { readonly userAccessLoggingSettingsArn: string },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call(39, input.userAccessLoggingSettingsArn, undefined, undefined, options);
  }

  /** `GetUserAccessLoggingSettings` - gets user access logging settings. */
  getUserAccessLoggingSettings(
    input: { readonly userAccessLoggingSettingsArn: string },
    options: RequestOptions = {}
  ): Promise<{ readonly userAccessLoggingSettings?: UserAccessLoggingSettings }> {
    return this.call(40, input.userAccessLoggingSettingsArn, undefined, undefined, options);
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
    return this.call(
      41,
      input.userAccessLoggingSettingsArn,
      undefined,
      { clientToken: input.clientToken, kinesisStreamArn: input.kinesisStreamArn },
      options
    );
  }

  /** `DeleteUserSettings` - deletes user settings. */
  deleteUserSettings(
    input: { readonly userSettingsArn: string },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call(42, input.userSettingsArn, undefined, undefined, options);
  }

  /** `GetUserSettings` - gets user settings. */
  getUserSettings(
    input: { readonly userSettingsArn: string },
    options: RequestOptions = {}
  ): Promise<{ readonly userSettings?: UserSettings }> {
    return this.call(43, input.userSettingsArn, undefined, undefined, options);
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
    return this.call(
      44,
      input.userSettingsArn,
      undefined,
      {
        clientToken: input.clientToken,
        copyAllowed: input.copyAllowed,
        disconnectTimeoutInMinutes: input.disconnectTimeoutInMinutes,
        downloadAllowed: input.downloadAllowed,
        idleDisconnectTimeoutInMinutes: input.idleDisconnectTimeoutInMinutes,
        pasteAllowed: input.pasteAllowed,
        printAllowed: input.printAllowed,
        uploadAllowed: input.uploadAllowed,
      },
      options
    );
  }

  /** `DisassociateBrowserSettings` - disassociates browser settings from a web portal. */
  disassociateBrowserSettings(
    input: { readonly portalArn: string },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call(45, input.portalArn, undefined, undefined, options);
  }

  /** `DisassociateIpAccessSettings` - disassociates IP access settings from a web portal. */
  disassociateIpAccessSettings(
    input: { readonly portalArn: string },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call(46, input.portalArn, undefined, undefined, options);
  }

  /** `DisassociateNetworkSettings` - disassociates network settings from a web portal. */
  disassociateNetworkSettings(
    input: { readonly portalArn: string },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call(47, input.portalArn, undefined, undefined, options);
  }

  /** `DisassociateTrustStore` - disassociates a trust store from a web portal. */
  disassociateTrustStore(
    input: { readonly portalArn: string },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call(48, input.portalArn, undefined, undefined, options);
  }

  /** `DisassociateUserAccessLoggingSettings` - disassociates user access logging settings from a web portal. */
  disassociateUserAccessLoggingSettings(
    input: { readonly portalArn: string },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call(49, input.portalArn, undefined, undefined, options);
  }

  /** `DisassociateUserSettings` - disassociates user settings from a web portal. */
  disassociateUserSettings(
    input: { readonly portalArn: string },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call(50, input.portalArn, undefined, undefined, options);
  }

  /** `GetPortalServiceProviderMetadata` - gets the service provider metadata. */
  getPortalServiceProviderMetadata(
    input: { readonly portalArn: string },
    options: RequestOptions = {}
  ): Promise<{ readonly portalArn?: string; readonly serviceProviderSamlMetadata?: string }> {
    return this.call(51, input.portalArn, undefined, undefined, options);
  }

  /** `GetTrustStoreCertificate` - gets the trust store certificate. */
  getTrustStoreCertificate(
    input: { readonly trustStoreArn: string; readonly thumbprint: string },
    options: RequestOptions = {}
  ): Promise<{ readonly certificate?: Certificate; readonly trustStoreArn?: string }> {
    return this.call(52, input.trustStoreArn, { thumbprint: input.thumbprint }, undefined, options);
  }

  /** `ListIdentityProviders` - retrieves a list of identity providers for a web portal. */
  listIdentityProviders(
    input: { readonly portalArn: string } & Pagination,
    options: RequestOptions = {}
  ): Promise<{ readonly identityProviders?: readonly IdentityProviderSummary[]; readonly nextToken?: string }> {
    return this.call(53, input.portalArn, page(input), undefined, options);
  }

  /** `ListTagsForResource` - retrieves a list of tags for a resource. */
  listTagsForResource(
    input: { readonly resourceArn: string },
    options: RequestOptions = {}
  ): Promise<{ readonly tags?: readonly Tag[] }> {
    return this.call(54, input.resourceArn, undefined, undefined, options);
  }

  /** `TagResource` - adds or overwrites one or more tags for the specified resource. */
  tagResource(
    input: { readonly resourceArn: string; readonly tags: readonly Tag[]; readonly clientToken?: string },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call(
      55,
      input.resourceArn,
      undefined,
      { tags: input.tags, clientToken: input.clientToken },
      options
    );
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
    return this.call(56, input.trustStoreArn, page(input), undefined, options);
  }

  /** `UntagResource` - removes one or more tags from the specified resource. */
  untagResource(
    input: { readonly resourceArn: string; readonly tagKeys: readonly string[] },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call(57, input.resourceArn, { tagKeys: input.tagKeys }, undefined, options);
  }

  private call<T>(
    route: number,
    pathValue?: PathParam,
    query?: Readonly<Record<string, QueryValue>>,
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<T> {
    const [method = "", path = ""] = ROUTES[route] ?? [];
    const key = pathValue === undefined ? undefined : SLOT.exec(path)?.[1];
    return this.send<T>(method, path, {
      pathParams: key === undefined || pathValue === undefined ? undefined : { [key]: pathValue },
      query,
      body,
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
    const payload = init.body === undefined ? undefined : JSON.stringify(sanitizeBody(init.body));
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
          if (UNSAFE.has(key)) {
            throw new Error(`Unsafe header name: ${key}`);
          }
          const value = merged[key];
          if (value === undefined) {
            continue;
          }
          headers.set(headerName(key), headerValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const auth = await this.authHeader();
        if (auth) {
          headers.set("Authorization", headerValue(auth));
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        const code = errorCode(parsed);
        throw new ApiError(
          redactSecrets(`${method} ${path} failed with HTTP ${response.status}${code ? ` (${code})` : ""}`),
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
