/**
 * Zero-dependency TypeScript SDK for Amazon WorkSpaces Web
 * (`apisguru-apis-amazonaws.com-workspaces-web-2020-07-08-openapi`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is one row of the route table below and dispatches through a
 * single generic request function: the method, the path template and the
 * `#`-suffixed query slot of a row fully describe how the call is shaped, so no
 * per-endpoint request code is needed and the bundle stays small.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/**
 * Route table: `[method, path template]`.
 *
 * A `#name` suffix marks a path whose `name` value travels as a query
 * parameter (the documented AWS shape for ARN-carrying query slots).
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

/**
 * Operation input: the attribute map of the request, which must also carry the
 * path parameter named by the method signature.
 */
export type Input<K extends string = never> = Readonly<Record<string, unknown>> &
  ([K] extends [never] ? object : { readonly [P in K]: string });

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
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const SECRETS = /(Authorization|X-Amz-Security-Token|X-Amz-Credential)(\s*[:=]\s*)\S+/gi;
const KEY_ID = /\b(AKIA|ASIA)[A-Z0-9]{12,}\b/g;
const BEARER = /\bBearer\s+[A-Za-z0-9._~+/=-]+/gi;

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
  if (/[\s\r\n]/.test(name) || !HEADER_NAME.test(name)) {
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
  return text.replace(SECRETS, "$1$2[REDACTED]").replace(KEY_ID, "[REDACTED]").replace(BEARER, "Bearer [REDACTED]");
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

/** Pagination query of the list operations, from the input attributes. */
function page(input: Readonly<Record<string, unknown>>): Readonly<Record<string, QueryValue>> {
  return {
    maxResults: input.maxResults as QueryValue,
    nextToken: input.nextToken as QueryValue,
  };
}

/** Copy of the input attributes without the path parameter. */
function rest(input: Readonly<Record<string, unknown>>, key: string | undefined): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const name of Object.keys(input)) {
    if (name !== key) {
      out[name] = input[name];
    }
  }
  return out;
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
  associateBrowserSettings(i: Input<"portalArn">, o: RequestOptions = {}): Promise<AssociateResponse> {
    return this.call(0, "portalArn", i, o);
  }

  /** `AssociateIpAccessSettings` - associates an IP access settings resource with a web portal. */
  associateIpAccessSettings(i: Input<"portalArn">, o: RequestOptions = {}): Promise<AssociateResponse> {
    return this.call(1, "portalArn", i, o);
  }

  /** `AssociateNetworkSettings` - associates a network settings resource with a web portal. */
  associateNetworkSettings(i: Input<"portalArn">, o: RequestOptions = {}): Promise<AssociateResponse> {
    return this.call(2, "portalArn", i, o);
  }

  /** `AssociateTrustStore` - associates a trust store with a web portal. */
  associateTrustStore(i: Input<"portalArn">, o: RequestOptions = {}): Promise<AssociateResponse> {
    return this.call(3, "portalArn", i, o);
  }

  /** `AssociateUserAccessLoggingSettings` - associates user access logging settings with a web portal. */
  associateUserAccessLoggingSettings(
    i: Input<"portalArn">,
    o: RequestOptions = {}
  ): Promise<AssociateResponse> {
    return this.call(4, "portalArn", i, o);
  }

  /** `AssociateUserSettings` - associates a user settings resource with a web portal. */
  associateUserSettings(i: Input<"portalArn">, o: RequestOptions = {}): Promise<AssociateResponse> {
    return this.call(5, "portalArn", i, o);
  }

  /** `CreateBrowserSettings` - creates a browser settings resource. */
  createBrowserSettings(i: Input = {}, o: RequestOptions = {}): Promise<CreatedResource> {
    return this.call(6, undefined, i, o);
  }

  /** `ListBrowserSettings` - retrieves a list of browser settings. */
  listBrowserSettings(
    i: Input = {},
    o: RequestOptions = {}
  ): Promise<{ browserSettings?: readonly BrowserSettingsSummary[]; nextToken?: string }> {
    return this.call(7, undefined, i, o);
  }

  /** `CreateIdentityProvider` - creates an identity provider resource. */
  createIdentityProvider(i: Input, o: RequestOptions = {}): Promise<CreatedResource> {
    return this.call(8, undefined, i, o);
  }

  /** `CreateIpAccessSettings` - creates an IP access settings resource. */
  createIpAccessSettings(i: Input, o: RequestOptions = {}): Promise<CreatedResource> {
    return this.call(9, undefined, i, o);
  }

  /** `ListIpAccessSettings` - retrieves a list of IP access settings. */
  listIpAccessSettings(
    i: Input = {},
    o: RequestOptions = {}
  ): Promise<{ ipAccessSettings?: readonly IpAccessSettingsSummary[]; nextToken?: string }> {
    return this.call(10, undefined, i, o);
  }

  /** `CreateNetworkSettings` - creates a network settings resource. */
  createNetworkSettings(i: Input, o: RequestOptions = {}): Promise<CreatedResource> {
    return this.call(11, undefined, i, o);
  }

  /** `ListNetworkSettings` - retrieves a list of network settings. */
  listNetworkSettings(
    i: Input = {},
    o: RequestOptions = {}
  ): Promise<{ networkSettings?: readonly NetworkSettingsSummary[]; nextToken?: string }> {
    return this.call(12, undefined, i, o);
  }

  /** `CreatePortal` - creates a web portal. */
  createPortal(i: Input = {}, o: RequestOptions = {}): Promise<CreatedResource> {
    return this.call(13, undefined, i, o);
  }

  /** `ListPortals` - retrieves a list of web portals. */
  listPortals(
    i: Input = {},
    o: RequestOptions = {}
  ): Promise<{ portals?: readonly PortalSummary[]; nextToken?: string }> {
    return this.call(14, undefined, i, o);
  }

  /** `CreateTrustStore` - creates a trust store holding CA certificates. */
  createTrustStore(i: Input, o: RequestOptions = {}): Promise<CreatedResource> {
    return this.call(15, undefined, i, o);
  }

  /** `ListTrustStores` - retrieves a list of trust stores. */
  listTrustStores(
    i: Input = {},
    o: RequestOptions = {}
  ): Promise<{ trustStores?: readonly TrustStoreSummary[]; nextToken?: string }> {
    return this.call(16, undefined, i, o);
  }

  /** `CreateUserAccessLoggingSettings` - creates a user access logging settings resource. */
  createUserAccessLoggingSettings(i: Input, o: RequestOptions = {}): Promise<CreatedResource> {
    return this.call(17, undefined, i, o);
  }

  /** `ListUserAccessLoggingSettings` - retrieves a list of user access logging settings. */
  listUserAccessLoggingSettings(
    i: Input = {},
    o: RequestOptions = {}
  ): Promise<{ userAccessLoggingSettings?: readonly UserAccessLoggingSettingsSummary[]; nextToken?: string }> {
    return this.call(18, undefined, i, o);
  }

  /** `CreateUserSettings` - creates a user settings resource. */
  createUserSettings(i: Input, o: RequestOptions = {}): Promise<CreatedResource> {
    return this.call(19, undefined, i, o);
  }

  /** `ListUserSettings` - retrieves a list of user settings. */
  listUserSettings(
    i: Input = {},
    o: RequestOptions = {}
  ): Promise<{ userSettings?: readonly UserSettingsSummary[]; nextToken?: string }> {
    return this.call(20, undefined, i, o);
  }

  /** `DeleteBrowserSettings` - deletes browser settings. */
  deleteBrowserSettings(i: Input<"browserSettingsArn">, o: RequestOptions = {}): Promise<void> {
    return this.call(21, "browserSettingsArn", i, o);
  }

  /** `GetBrowserSettings` - gets browser settings. */
  getBrowserSettings(
    i: Input<"browserSettingsArn">,
    o: RequestOptions = {}
  ): Promise<{ browserSettings?: BrowserSettings }> {
    return this.call(22, "browserSettingsArn", i, o);
  }

  /** `UpdateBrowserSettings` - updates browser settings. */
  updateBrowserSettings(
    i: Input<"browserSettingsArn">,
    o: RequestOptions = {}
  ): Promise<{ browserSettings?: BrowserSettings }> {
    return this.call(23, "browserSettingsArn", i, o);
  }

  /** `DeleteIdentityProvider` - deletes the identity provider. */
  deleteIdentityProvider(i: Input<"identityProviderArn">, o: RequestOptions = {}): Promise<void> {
    return this.call(24, "identityProviderArn", i, o);
  }

  /** `GetIdentityProvider` - gets the identity provider. */
  getIdentityProvider(
    i: Input<"identityProviderArn">,
    o: RequestOptions = {}
  ): Promise<{ identityProvider?: IdentityProvider }> {
    return this.call(25, "identityProviderArn", i, o);
  }

  /** `UpdateIdentityProvider` - updates the identity provider. */
  updateIdentityProvider(
    i: Input<"identityProviderArn">,
    o: RequestOptions = {}
  ): Promise<{ identityProvider?: IdentityProvider }> {
    return this.call(26, "identityProviderArn", i, o);
  }

  /** `DeleteIpAccessSettings` - deletes IP access settings. */
  deleteIpAccessSettings(i: Input<"ipAccessSettingsArn">, o: RequestOptions = {}): Promise<void> {
    return this.call(27, "ipAccessSettingsArn", i, o);
  }

  /** `GetIpAccessSettings` - gets the IP access settings. */
  getIpAccessSettings(
    i: Input<"ipAccessSettingsArn">,
    o: RequestOptions = {}
  ): Promise<{ ipAccessSettings?: IpAccessSettings }> {
    return this.call(28, "ipAccessSettingsArn", i, o);
  }

  /** `UpdateIpAccessSettings` - updates IP access settings. */
  updateIpAccessSettings(
    i: Input<"ipAccessSettingsArn">,
    o: RequestOptions = {}
  ): Promise<{ ipAccessSettings?: IpAccessSettings }> {
    return this.call(29, "ipAccessSettingsArn", i, o);
  }

  /** `DeleteNetworkSettings` - deletes network settings. */
  deleteNetworkSettings(i: Input<"networkSettingsArn">, o: RequestOptions = {}): Promise<void> {
    return this.call(30, "networkSettingsArn", i, o);
  }

  /** `GetNetworkSettings` - gets the network settings. */
  getNetworkSettings(
    i: Input<"networkSettingsArn">,
    o: RequestOptions = {}
  ): Promise<{ networkSettings?: NetworkSettings }> {
    return this.call(31, "networkSettingsArn", i, o);
  }

  /** `UpdateNetworkSettings` - updates network settings. */
  updateNetworkSettings(
    i: Input<"networkSettingsArn">,
    o: RequestOptions = {}
  ): Promise<{ networkSettings?: NetworkSettings }> {
    return this.call(32, "networkSettingsArn", i, o);
  }

  /** `DeletePortal` - deletes a web portal. */
  deletePortal(i: Input<"portalArn">, o: RequestOptions = {}): Promise<void> {
    return this.call(33, "portalArn", i, o);
  }

  /** `GetPortal` - gets the web portal. */
  getPortal(i: Input<"portalArn">, o: RequestOptions = {}): Promise<{ portal?: Portal }> {
    return this.call(34, "portalArn", i, o);
  }

  /** `UpdatePortal` - updates a web portal. */
  updatePortal(i: Input<"portalArn">, o: RequestOptions = {}): Promise<{ portal?: Portal }> {
    return this.call(35, "portalArn", i, o);
  }

  /** `DeleteTrustStore` - deletes the trust store. */
  deleteTrustStore(i: Input<"trustStoreArn">, o: RequestOptions = {}): Promise<void> {
    return this.call(36, "trustStoreArn", i, o);
  }

  /** `GetTrustStore` - gets the trust store. */
  getTrustStore(i: Input<"trustStoreArn">, o: RequestOptions = {}): Promise<{ trustStore?: TrustStore }> {
    return this.call(37, "trustStoreArn", i, o);
  }

  /** `UpdateTrustStore` - updates the trust store. */
  updateTrustStore(
    i: Input<"trustStoreArn">,
    o: RequestOptions = {}
  ): Promise<{ trustStoreArn?: string }> {
    return this.call(38, "trustStoreArn", i, o);
  }

  /** `DeleteUserAccessLoggingSettings` - deletes user access logging settings. */
  deleteUserAccessLoggingSettings(
    i: Input<"userAccessLoggingSettingsArn">,
    o: RequestOptions = {}
  ): Promise<void> {
    return this.call(39, "userAccessLoggingSettingsArn", i, o);
  }

  /** `GetUserAccessLoggingSettings` - gets user access logging settings. */
  getUserAccessLoggingSettings(
    i: Input<"userAccessLoggingSettingsArn">,
    o: RequestOptions = {}
  ): Promise<{ userAccessLoggingSettings?: UserAccessLoggingSettings }> {
    return this.call(40, "userAccessLoggingSettingsArn", i, o);
  }

  /** `UpdateUserAccessLoggingSettings` - updates the user access logging settings. */
  updateUserAccessLoggingSettings(
    i: Input<"userAccessLoggingSettingsArn">,
    o: RequestOptions = {}
  ): Promise<{ userAccessLoggingSettings?: UserAccessLoggingSettings }> {
    return this.call(41, "userAccessLoggingSettingsArn", i, o);
  }

  /** `DeleteUserSettings` - deletes user settings. */
  deleteUserSettings(i: Input<"userSettingsArn">, o: RequestOptions = {}): Promise<void> {
    return this.call(42, "userSettingsArn", i, o);
  }

  /** `GetUserSettings` - gets user settings. */
  getUserSettings(
    i: Input<"userSettingsArn">,
    o: RequestOptions = {}
  ): Promise<{ userSettings?: UserSettings }> {
    return this.call(43, "userSettingsArn", i, o);
  }

  /** `UpdateUserSettings` - updates the user settings. */
  updateUserSettings(
    i: Input<"userSettingsArn">,
    o: RequestOptions = {}
  ): Promise<{ userSettings?: UserSettings }> {
    return this.call(44, "userSettingsArn", i, o);
  }

  /** `DisassociateBrowserSettings` - disassociates browser settings from a web portal. */
  disassociateBrowserSettings(i: Input<"portalArn">, o: RequestOptions = {}): Promise<void> {
    return this.call(45, "portalArn", i, o);
  }

  /** `DisassociateIpAccessSettings` - disassociates IP access settings from a web portal. */
  disassociateIpAccessSettings(i: Input<"portalArn">, o: RequestOptions = {}): Promise<void> {
    return this.call(46, "portalArn", i, o);
  }

  /** `DisassociateNetworkSettings` - disassociates network settings from a web portal. */
  disassociateNetworkSettings(i: Input<"portalArn">, o: RequestOptions = {}): Promise<void> {
    return this.call(47, "portalArn", i, o);
  }

  /** `DisassociateTrustStore` - disassociates a trust store from a web portal. */
  disassociateTrustStore(i: Input<"portalArn">, o: RequestOptions = {}): Promise<void> {
    return this.call(48, "portalArn", i, o);
  }

  /** `DisassociateUserAccessLoggingSettings` - disassociates user access logging settings from a web portal. */
  disassociateUserAccessLoggingSettings(i: Input<"portalArn">, o: RequestOptions = {}): Promise<void> {
    return this.call(49, "portalArn", i, o);
  }

  /** `DisassociateUserSettings` - disassociates user settings from a web portal. */
  disassociateUserSettings(i: Input<"portalArn">, o: RequestOptions = {}): Promise<void> {
    return this.call(50, "portalArn", i, o);
  }

  /** `GetPortalServiceProviderMetadata` - gets the service provider metadata. */
  getPortalServiceProviderMetadata(
    i: Input<"portalArn">,
    o: RequestOptions = {}
  ): Promise<{ portalArn?: string; serviceProviderSamlMetadata?: string }> {
    return this.call(51, "portalArn", i, o);
  }

  /** `GetTrustStoreCertificate` - gets the trust store certificate. */
  getTrustStoreCertificate(
    i: Input<"trustStoreArn">,
    o: RequestOptions = {}
  ): Promise<{ certificate?: Certificate; trustStoreArn?: string }> {
    return this.call(52, "trustStoreArn", i, o);
  }

  /** `ListIdentityProviders` - retrieves a list of identity providers for a web portal. */
  listIdentityProviders(
    i: Input<"portalArn">,
    o: RequestOptions = {}
  ): Promise<{ identityProviders?: readonly IdentityProviderSummary[]; nextToken?: string }> {
    return this.call(53, "portalArn", i, o);
  }

  /** `ListTagsForResource` - retrieves a list of tags for a resource. */
  listTagsForResource(i: Input<"resourceArn">, o: RequestOptions = {}): Promise<{ tags?: readonly Tag[] }> {
    return this.call(54, "resourceArn", i, o);
  }

  /** `TagResource` - adds or overwrites one or more tags for the specified resource. */
  tagResource(i: Input<"resourceArn">, o: RequestOptions = {}): Promise<void> {
    return this.call(55, "resourceArn", i, o);
  }

  /** `ListTrustStoreCertificates` - retrieves a list of trust store certificates. */
  listTrustStoreCertificates(
    i: Input<"trustStoreArn">,
    o: RequestOptions = {}
  ): Promise<{ certificateList?: readonly CertificateSummary[]; nextToken?: string; trustStoreArn?: string }> {
    return this.call(56, "trustStoreArn", i, o);
  }

  /** `UntagResource` - removes one or more tags from the specified resource. */
  untagResource(i: Input<"resourceArn">, o: RequestOptions = {}): Promise<void> {
    return this.call(57, "resourceArn", i, o);
  }

  /**
   * Dispatch one route row: the row supplies the method and path template, the
   * `key` names the path parameter, and a `#slot` in the template moves that
   * value into the query string.
   */
  private call<T>(
    route: number,
    key: string | undefined,
    input: Readonly<Record<string, unknown>>,
    options: RequestOptions
  ): Promise<T> {
    const [method = "", path = ""] = ROUTES[route] ?? [];
    const hash = path.indexOf("#");
    const slot = hash < 0 ? undefined : path.slice(hash + 1);
    const value = key === undefined ? undefined : input[key];
    const query =
      slot === undefined ? page(input) : ({ [slot]: input[slot] } as Record<string, QueryValue>);
    const body =
      slot === undefined && method !== "GET" && method !== "DELETE" ? rest(input, key) : undefined;
    return this.send<T>(method, path, {
      pathParams: key === undefined || value === undefined ? undefined : { [key]: value as PathParam },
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
