/**
 * Zero-dependency TypeScript SDK for the Azure API Management Gateway service
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-32`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Shared service-scoped route prefix. */
const SVC =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const GW = `${SVC}/gateways`;
const GWID = `${GW}/{gatewayId}`;
const HCS = `${GWID}/hostnameConfigurations`;
const HC = `${HCS}/{hcId}`;
const APIS = `${GWID}/apis`;
const API = `${APIS}/{apiId}`;
const CAS = `${GWID}/certificateAuthorities`;
const CA = `${CAS}/{certificateId}`;

/** Compact route table: `[method, path, operationId]`. */
const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", GW, "Gateway_ListByService"],
  ["HEAD", GWID, "Gateway_GetEntityTag"],
  ["GET", GWID, "Gateway_Get"],
  ["PUT", GWID, "Gateway_CreateOrUpdate"],
  ["PATCH", GWID, "Gateway_Update"],
  ["DELETE", GWID, "Gateway_Delete"],
  ["POST", `${GWID}/listKeys`, "Gateway_ListKeys"],
  ["POST", `${GWID}/regenerateKey`, "Gateway_RegenerateKey"],
  ["POST", `${GWID}/generateToken`, "Gateway_GenerateToken"],
  ["GET", HCS, "GatewayHostnameConfiguration_ListByService"],
  ["HEAD", HC, "GatewayHostnameConfiguration_GetEntityTag"],
  ["GET", HC, "GatewayHostnameConfiguration_Get"],
  ["PUT", HC, "GatewayHostnameConfiguration_CreateOrUpdate"],
  ["DELETE", HC, "GatewayHostnameConfiguration_Delete"],
  ["GET", APIS, "GatewayApi_ListByService"],
  ["HEAD", API, "GatewayApi_GetEntityTag"],
  ["PUT", API, "GatewayApi_CreateOrUpdate"],
  ["DELETE", API, "GatewayApi_Delete"],
  ["GET", CAS, "GatewayCertificateAuthority_ListByService"],
  ["HEAD", CA, "GatewayCertificateAuthority_GetEntityTag"],
  ["GET", CA, "GatewayCertificateAuthority_Get"],
  ["PUT", CA, "GatewayCertificateAuthority_CreateOrUpdate"],
  ["DELETE", CA, "GatewayCertificateAuthority_Delete"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated gateway routes. */
export type PathValue = string | number | boolean;

/** Gateway resource representation. */
export interface GatewayContract {
  readonly properties?: GatewayPropertiesContract;
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Gateway properties. */
export interface GatewayPropertiesContract {
  readonly description?: string;
  readonly locationData?: ResourceLocationDataContract;
}

/** Resource location data contract. */
export interface ResourceLocationDataContract {
  readonly name: string;
  readonly city?: string;
  readonly district?: string;
  readonly countryOrRegion?: string;
}

/** Paged collection of gateways. */
export interface GatewayCollection {
  readonly value?: readonly GatewayContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Gateway keys contract. */
export interface GatewayKeysContract {
  readonly primary?: string;
  readonly secondary?: string;
}

/** Gateway key regeneration request contract. */
export interface GatewayKeyRegenerationRequestContract {
  readonly keyType: string;
}

/** Gateway token request contract. */
export interface GatewayTokenRequestContract {
  readonly keyType: string;
  readonly expiry: string;
}

/** Gateway token contract. */
export interface GatewayTokenContract {
  readonly value?: string;
}

/** Gateway hostname configuration contract. */
export interface GatewayHostnameConfigurationContract {
  readonly properties?: GatewayHostnameConfigurationProperties;
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Gateway hostname configuration properties. */
export interface GatewayHostnameConfigurationProperties {
  readonly hostname?: string;
  readonly certificateId?: string;
  readonly negotiateClientCertificate?: boolean;
  readonly tls10Enabled?: boolean;
  readonly tls11Enabled?: boolean;
  readonly http2Enabled?: boolean;
}

/** Paged collection of gateway hostname configurations. */
export interface GatewayHostnameConfigurationCollection {
  readonly value?: readonly GatewayHostnameConfigurationContract[];
  readonly nextLink?: string;
}

/** API contract summary returned by the gateway API association routes. */
export interface ApiContract {
  readonly properties?: ApiContractProperties;
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** API contract properties. */
export interface ApiContractProperties {
  readonly displayName?: string;
  readonly apiRevision?: string;
  readonly description?: string;
  readonly serviceUrl?: string;
  readonly path: string;
  readonly protocols?: readonly string[];
}

/** Paged collection of APIs. */
export interface ApiCollection {
  readonly value?: readonly ApiContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Gateway/API association contract. */
export interface AssociationContract {
  readonly properties?: AssociationContractProperties;
}

/** Gateway/API association properties. */
export interface AssociationContractProperties {
  readonly provisioningState?: string;
}

/** Gateway certificate authority contract. */
export interface GatewayCertificateAuthorityContract {
  readonly properties?: GatewayCertificateAuthorityContractProperties;
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Gateway certificate authority properties. */
export interface GatewayCertificateAuthorityContractProperties {
  readonly isTrusted?: boolean;
}

/** Paged collection of gateway certificate authorities. */
export interface GatewayCertificateAuthorityCollection {
  readonly value?: readonly GatewayCertificateAuthorityContract[];
  readonly nextLink?: string;
}

/** Error Field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error Body contract. */
export interface ErrorBodyContract {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/**
 * Single-flight token provider.
 *
 * Concurrent callers share one in-flight refresh, so a rotating OAuth token is
 * fetched exactly once per expiry window even under a thundering herd.
 */
export class TokenProvider {
  private readonly source: () => string | Promise<string>;
  private pending: Promise<string> | null = null;
  private value: string | null = null;
  private refreshes = 0;

  constructor(source: () => string | Promise<string>) {
    this.source = source;
  }

  /** Number of times the underlying source actually ran. */
  get refreshCount(): number {
    return this.refreshes;
  }

  /** Cached token, if one has been resolved already. */
  get cached(): string | null {
    return this.value;
  }

  /** Resolve the token, coalescing concurrent refreshes into a single call. */
  async get(): Promise<string> {
    if (this.value !== null) {
      return this.value;
    }
    if (this.pending === null) {
      this.refreshes += 1;
      this.pending = Promise.resolve()
        .then(() => this.source())
        .then(
          (token) => {
            this.value = token;
            this.pending = null;
            return token;
          },
          (error: unknown) => {
            this.pending = null;
            throw error;
          }
        );
    }
    return this.pending;
  }

  /** Drop the cached token so the next call refreshes exactly once. */
  invalidate(): void {
    this.value = null;
  }
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound for a single backoff wait in milliseconds (default 2000). */
  maxDelayMs?: number;
  /** Injectable sleep used by backoff (default a real timer). */
  sleep?: (ms: number) => Promise<void>;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
  apiVersion?: string;
  /** `If-Match` entity tag used by conditional write operations. */
  ifMatch?: string;
}

/** Parameters shared by every service-scoped route. */
export interface ServiceParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Paging parameters accepted by list operations. */
export interface PagingParams {
  $filter?: string;
  $top?: number;
  $skip?: number;
}

/** Parameters for routes addressing a single gateway. */
export interface GatewayParams extends ServiceParams {
  gatewayId: string;
}

/** Parameters for routes addressing a gateway hostname configuration. */
export interface GatewayHostnameConfigurationParams extends GatewayParams {
  hcId: string;
}

/** Parameters for routes addressing a gateway API association. */
export interface GatewayApiParams extends GatewayParams {
  apiId: string;
}

/** Parameters for routes addressing a gateway certificate authority. */
export interface GatewayCertificateAuthorityParams extends GatewayParams {
  certificateId: string;
}

/** Parameters for paged gateway listings. */
export interface GatewayListParams extends ServiceParams, PagingParams {}

/** Parameters for paged hostname configuration listings. */
export interface GatewayHostnameConfigurationListParams extends GatewayParams, PagingParams {}

/** Parameters for paged gateway API listings. */
export interface GatewayApiListParams extends GatewayParams, PagingParams {}

/** Parameters for paged gateway certificate authority listings. */
export interface GatewayCertificateAuthorityListParams extends GatewayParams, PagingParams {}

/** Response returned by entity-tag (`HEAD`) probes. */
export interface EntityTagResult {
  readonly etag?: string;
}

/** Response returned by write operations carrying an `ETag` header. */
export interface EntityTagged<T> {
  readonly etag?: string;
  readonly body: T;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown, retryAfterMs?: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.retryAfterMs = retryAfterMs;
  }

  /** Whether the failure is transient and could be retried by a caller. */
  get retryable(): boolean {
    return RETRYABLE.has(this.status);
  }
}

const BASE_URL = "https://management.azure.com";
const API_VERSION = "2021-12-01-preview";
const RETRYABLE = new Set<number>([429, 502, 503, 504]);

/** Deepest object/array nesting accepted in a request body (prototype-pollution/DoS guard). */
export const MAX_BODY_DEPTH = 32;

/** Longest JSON request body accepted, in characters (oversized-payload guard). */
export const MAX_BODY_CHARS = 1_048_576;

/** Keys that would rewrite an object prototype if copied through. */
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Header characters that could split a message or smuggle a second header. */
const HEADER_UNSAFE = /[\r\n\0]/;

function clean(value: string): string {
  if (HEADER_UNSAFE.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Reject path parameters that try to escape their segment.
 *
 * Catches raw traversal (`../`), encoded traversal (`%2e%2e`, `%2f`, `%5c`),
 * encoded or raw slashes, NUL bytes and anything a dot-segment normaliser
 * would collapse.
 */
export function assertSafeSegment(value: PathValue): string {
  const raw = String(value);
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    throw new Error("Malformed percent-encoding in path parameter");
  }
  const lower = decoded.toLowerCase();
  if (
    raw.includes("..") ||
    raw.includes("/") ||
    raw.includes("\\") ||
    decoded.includes("..") ||
    decoded.includes("/") ||
    decoded.includes("\\") ||
    lower.includes("%2e") ||
    lower.includes("%2f") ||
    lower.includes("%5c") ||
    /[\u0000-\u001f\u007f]/.test(decoded)
  ) {
    throw new Error("Unsafe path parameter");
  }
  return encodeURIComponent(decoded);
}

/** Convert an untrusted value into a plain JSON-safe structure. */
export function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_BODY_DEPTH) {
    throw new Error("Request body nesting too deep");
  }
  if (value === null || typeof value === "string" || typeof value === "boolean") {
    return value;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new Error("Non-finite number in request body");
    }
    return value;
  }
  if (typeof value === "bigint") {
    return value.toString();
  }
  if (Array.isArray(value)) {
    return value.map((entry: unknown) => sanitizeJson(entry, depth + 1));
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Prototype pollution key rejected: ${key}`);
      }
      out[key] = sanitizeJson(entry, depth + 1);
    }
    return out;
  }
  throw new Error(`Unsupported value in request body: ${typeof value}`);
}

/** Serialise a request body, refusing oversized or cyclic payloads. */
export function serializeBody(body: unknown): string {
  const payload = JSON.stringify(sanitizeJson(body));
  if (payload.length > MAX_BODY_CHARS) {
    throw new Error("Request body too large");
  }
  return payload;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Parse a `Retry-After` header expressed as seconds or an HTTP date. */
function retryAfterMs(header: string | null): number | undefined {
  if (header === null || header.trim() === "") {
    return undefined;
  }
  const trimmed = header.trim();
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    return Number(trimmed) * 1000;
  }
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) {
    return undefined;
  }
  return Math.max(0, date - Date.now());
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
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

function pick(source: object, key: string): PathValue | undefined {
  const value = (source as Record<string, unknown>)[key];
  return typeof value === "string" || typeof value === "number" || typeof value === "boolean"
    ? value
    : undefined;
}

/** Query parameters that are omitted when unset or blank. */
function paging(params: PagingParams): Record<string, QueryValue> {
  return { $filter: params.$filter, $top: params.$top, $skip: params.$skip };
}

/** Whether an abort signal has already been aborted. */
function aborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

/** Remove anything that looks like a credential from an error message. */
export function redact(message: string): string {
  return message
    .replace(/(Bearer\s+)[^\s"',;]+/gi, "$1[redacted]")
    .replace(/\beyJ[0-9A-Za-z._-]{10,}/g, "[redacted]")
    .replace(/((?:token|secret|key|password)\s*[=:]\s*)("?)[^\s"',;]+\2/gi, "$1$2[redacted]$2");
}

/**
 * Typed client for the Azure API Management Gateway service.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const gateways = await client.gatewayListByService({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly v: string;
  private readonly tokens: TokenProvider | null;
  private readonly h: Readonly<Record<string, string>>;
  private readonly t: number;
  private readonly r: number;
  private readonly d: number;
  private readonly m: number;
  private readonly wait: (ms: number) => Promise<void>;
  private readonly f: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.v = options.apiVersion ?? API_VERSION;
    const token = options.accessToken;
    this.tokens =
      token === undefined ? null : new TokenProvider(typeof token === "function" ? token : () => token);
    this.h = options.headers ?? {};
    this.t = options.timeoutMs ?? 15_000;
    this.r = options.maxRetries ?? 2;
    this.d = options.baseDelayMs ?? 50;
    this.m = options.maxDelayMs ?? 2_000;
    this.wait = options.sleep ?? sleep;
    this.f = options.fetch ?? globalThis.fetch;
  }

  /** Single-flight token provider, or `null` when no credential is configured. */
  get tokenProvider(): TokenProvider | null {
    return this.tokens;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: object = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pick(pathParams, key);
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return assertSafeSegment(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin || url.host !== base.host || url.protocol !== base.protocol) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (!url.pathname.startsWith(`${basePath}/${relative.split("/")[1] ?? ""}`)) {
      throw new Error("URL path escaped the service root (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Prototype pollution key rejected: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../service/{serviceName}/gateways` — lists gateways registered with the service. */
  async gatewayListByService(
    params: GatewayListParams,
    options: RequestOptions = {}
  ): Promise<GatewayCollection> {
    return this.call("GET", GW, params, paging(params), options);
  }

  /** `HEAD .../gateways/{gatewayId}` — returns the current entity tag of the gateway. */
  async gatewayGetEntityTag(
    params: GatewayParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    return this.tag("HEAD", GWID, params, options);
  }

  /** `GET .../gateways/{gatewayId}` — gets the details of the gateway. */
  async gatewayGet(params: GatewayParams, options: RequestOptions = {}): Promise<GatewayContract> {
    return this.call("GET", GWID, params, {}, options);
  }

  /** `PUT .../gateways/{gatewayId}` — creates or updates a gateway. */
  async gatewayCreateOrUpdate(
    params: GatewayParams,
    body: GatewayContract,
    options: RequestOptions = {}
  ): Promise<GatewayContract> {
    return this.call("PUT", GWID, params, {}, options, body);
  }

  /** `PATCH .../gateways/{gatewayId}` — updates the details of a gateway. */
  async gatewayUpdate(
    params: GatewayParams,
    body: GatewayContract,
    options: RequestOptions = {}
  ): Promise<GatewayContract> {
    return this.call("PATCH", GWID, params, {}, options, body);
  }

  /** `DELETE .../gateways/{gatewayId}` — deletes the gateway. */
  async gatewayDelete(params: GatewayParams, options: RequestOptions = {}): Promise<void> {
    return this.call("DELETE", GWID, params, {}, options);
  }

  /** `POST .../gateways/{gatewayId}/listKeys` — retrieves gateway keys. */
  async gatewayListKeys(
    params: GatewayParams,
    options: RequestOptions = {}
  ): Promise<GatewayKeysContract> {
    return this.call("POST", `${GWID}/listKeys`, params, {}, options);
  }

  /** `POST .../gateways/{gatewayId}/regenerateKey` — regenerates a gateway key. */
  async gatewayRegenerateKey(
    params: GatewayParams,
    body: GatewayKeyRegenerationRequestContract,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call("POST", `${GWID}/regenerateKey`, params, {}, options, body);
  }

  /** `POST .../gateways/{gatewayId}/generateToken` — gets a shared access authorization token. */
  async gatewayGenerateToken(
    params: GatewayParams,
    body: GatewayTokenRequestContract,
    options: RequestOptions = {}
  ): Promise<GatewayTokenContract> {
    return this.call("POST", `${GWID}/generateToken`, params, {}, options, body);
  }

  /** `GET .../gateways/{gatewayId}/hostnameConfigurations` — lists hostname configurations. */
  async gatewayHostnameConfigurationListByService(
    params: GatewayHostnameConfigurationListParams,
    options: RequestOptions = {}
  ): Promise<GatewayHostnameConfigurationCollection> {
    return this.call("GET", HCS, params, paging(params), options);
  }

  /** `HEAD .../hostnameConfigurations/{hcId}` — returns the entity tag of a hostname configuration. */
  async gatewayHostnameConfigurationGetEntityTag(
    params: GatewayHostnameConfigurationParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    return this.tag("HEAD", HC, params, options);
  }

  /** `GET .../hostnameConfigurations/{hcId}` — gets a hostname configuration. */
  async gatewayHostnameConfigurationGet(
    params: GatewayHostnameConfigurationParams,
    options: RequestOptions = {}
  ): Promise<GatewayHostnameConfigurationContract> {
    return this.call("GET", HC, params, {}, options);
  }

  /** `PUT .../hostnameConfigurations/{hcId}` — creates or updates a hostname configuration. */
  async gatewayHostnameConfigurationCreateOrUpdate(
    params: GatewayHostnameConfigurationParams,
    body: GatewayHostnameConfigurationContract,
    options: RequestOptions = {}
  ): Promise<GatewayHostnameConfigurationContract> {
    return this.call("PUT", HC, params, {}, options, body);
  }

  /** `DELETE .../hostnameConfigurations/{hcId}` — deletes a hostname configuration. */
  async gatewayHostnameConfigurationDelete(
    params: GatewayHostnameConfigurationParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call("DELETE", HC, params, {}, options);
  }

  /** `GET .../gateways/{gatewayId}/apis` — lists APIs associated with the gateway. */
  async gatewayApiListByService(
    params: GatewayApiListParams,
    options: RequestOptions = {}
  ): Promise<ApiCollection> {
    return this.call("GET", APIS, params, paging(params), options);
  }

  /** `HEAD .../apis/{apiId}` — returns the entity tag of a gateway API association. */
  async gatewayApiGetEntityTag(
    params: GatewayApiParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    return this.tag("HEAD", API, params, options);
  }

  /** `PUT .../apis/{apiId}` — adds an API to the gateway. */
  async gatewayApiCreateOrUpdate(
    params: GatewayApiParams,
    body: AssociationContract,
    options: RequestOptions = {}
  ): Promise<ApiContract> {
    return this.call("PUT", API, params, {}, options, body);
  }

  /** `DELETE .../apis/{apiId}` — deletes an API from the gateway. */
  async gatewayApiDelete(params: GatewayApiParams, options: RequestOptions = {}): Promise<void> {
    return this.call("DELETE", API, params, {}, options);
  }

  /** `GET .../gateways/{gatewayId}/certificateAuthorities` — lists certificate authorities. */
  async gatewayCertificateAuthorityListByService(
    params: GatewayCertificateAuthorityListParams,
    options: RequestOptions = {}
  ): Promise<GatewayCertificateAuthorityCollection> {
    return this.call("GET", CAS, params, paging(params), options);
  }

  /** `HEAD .../certificateAuthorities/{certificateId}` — returns the entity tag of an assignment. */
  async gatewayCertificateAuthorityGetEntityTag(
    params: GatewayCertificateAuthorityParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    return this.tag("HEAD", CA, params, options);
  }

  /** `GET .../certificateAuthorities/{certificateId}` — gets an assigned certificate authority. */
  async gatewayCertificateAuthorityGet(
    params: GatewayCertificateAuthorityParams,
    options: RequestOptions = {}
  ): Promise<GatewayCertificateAuthorityContract> {
    return this.call("GET", CA, params, {}, options);
  }

  /** `PUT .../certificateAuthorities/{certificateId}` — assigns a certificate authority. */
  async gatewayCertificateAuthorityCreateOrUpdate(
    params: GatewayCertificateAuthorityParams,
    body: GatewayCertificateAuthorityContract,
    options: RequestOptions = {}
  ): Promise<GatewayCertificateAuthorityContract> {
    return this.call("PUT", CA, params, {}, options, body);
  }

  /** `DELETE .../certificateAuthorities/{certificateId}` — removes a certificate authority. */
  async gatewayCertificateAuthorityDelete(
    params: GatewayCertificateAuthorityParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call("DELETE", CA, params, {}, options);
  }

  private async tag(
    method: string,
    path: string,
    params: object,
    options: RequestOptions
  ): Promise<EntityTagResult> {
    const url = this.buildUrl(path, params, {
      "api-version": options.apiVersion ?? this.v,
    });
    const response = await this.send(method, url, options, undefined);
    const etag = response.headers.get("ETag");
    return etag === null ? {} : { etag };
  }

  private async call<T>(
    method: string,
    path: string,
    params: object,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, params, {
      ...query,
      "api-version": options.apiVersion ?? this.v,
    });
    const response = await this.send(method, url, options, body);
    if (response.status === 204 || response.status === 205) {
      return undefined as T;
    }
    const text = await response.text();
    return parseBody(text, true, response.status) as T;
  }

  private async send(
    method: string,
    url: URL,
    options: RequestOptions,
    body: unknown
  ): Promise<Response> {
    if (aborted(options.signal)) {
      throw new Error("The operation was aborted");
    }
    const payload = body === undefined ? undefined : serializeBody(body);
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.h)) {
      if (HEADER_UNSAFE.test(key) || key.includes(":")) {
        throw new Error("Invalid header name");
      }
      headers.set(clean(key), clean(value));
    }
    headers.set("Accept", "application/json");
    if (options.ifMatch !== undefined) {
      headers.set("If-Match", clean(options.ifMatch));
    }
    if (payload !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    const bearer = this.tokens === null ? "" : await this.tokens.get();
    if (bearer) {
      headers.set("Authorization", clean(`Bearer ${bearer}`));
    }

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.t);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.f(url, init);
        if (response.ok) {
          return response;
        }
        const parsed = parseBody(await response.text(), false, response.status);
        const retryAfter = retryAfterMs(response.headers.get("Retry-After"));
        if (RETRYABLE.has(response.status) && attempt < this.r) {
          const backoff = retryAfter !== undefined && retryAfter > 0 ? retryAfter : this.d * 2 ** attempt;
          await this.wait(Math.min(backoff, this.m));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${url.pathname}`,
          response.status,
          parsed,
          retryAfter
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (aborted(options.signal)) {
          throw error;
        }
        if (attempt < this.r) {
          await this.wait(Math.min(this.d * 2 ** attempt, this.m));
          continue;
        }
        if (error instanceof Error) {
          throw new Error(redact(error.message));
        }
        throw new Error("Request failed");
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
