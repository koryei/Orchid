/**
 * Zero-dependency TypeScript SDK for the Azure Peering Management API
 * (`apisguru-apis-azure.com-peering-2019-07-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is one row of the {@link ROUTES} table: the typed surface is
 * declared once (types are erased) and the runtime methods are installed from
 * the table, so one generic request function covers the whole API.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const RP = "/providers/Microsoft.Peering";
const S = `${SUB}${RP}`;
const G = `${RG}${RP}`;
const PS = `${G}/peeringServices/{peeringServiceName}`;
const PX = `${PS}/prefixes/{prefixName}`;
const P = `${G}/peerings/{peeringName}`;

/** `[method, path, operationId, space separated query parameter names]` of one operation. */
type Route = readonly [string, string, string, string?];

const ROUTES: readonly Route[] = [
  ["GET", `${RP}/operations`, "Operations_List"],
  ["POST", `${S}/CheckServiceProviderAvailability`, "CheckServiceProviderAvailability"],
  ["GET", `${S}/legacyPeerings`, "LegacyPeerings_List", "peeringLocation kind"],
  ["GET", `${S}/peerAsns`, "PeerAsns_ListBySubscription"],
  ["DELETE", `${S}/peerAsns/{peerAsnName}`, "PeerAsns_Delete"],
  ["GET", `${S}/peerAsns/{peerAsnName}`, "PeerAsns_Get"],
  ["PUT", `${S}/peerAsns/{peerAsnName}`, "PeerAsns_CreateOrUpdate"],
  ["GET", `${S}/peeringLocations`, "PeeringLocations_List", "kind"],
  ["GET", `${S}/peeringServiceLocations`, "PeeringServiceLocations_List"],
  ["GET", `${S}/peeringServiceProviders`, "PeeringServiceProviders_List"],
  ["GET", `${S}/peeringServices`, "PeeringServices_ListBySubscription"],
  ["GET", `${S}/peerings`, "Peerings_ListBySubscription"],
  ["GET", `${G}/peeringServices`, "PeeringServices_ListByResourceGroup"],
  ["DELETE", PS, "PeeringServices_Delete"],
  ["GET", PS, "PeeringServices_Get"],
  ["PATCH", PS, "PeeringServices_Update"],
  ["PUT", PS, "PeeringServices_CreateOrUpdate"],
  ["GET", `${PS}/prefixes`, "Prefixes_ListByPeeringService"],
  ["DELETE", PX, "PeeringServicePrefixes_Delete"],
  ["GET", PX, "PeeringServicePrefixes_Get"],
  ["PUT", PX, "PeeringServicePrefixes_CreateOrUpdate"],
  ["GET", `${G}/peerings`, "Peerings_ListByResourceGroup"],
  ["DELETE", P, "Peerings_Delete"],
  ["GET", P, "Peerings_Get"],
  ["PATCH", P, "Peerings_Update"],
  ["PUT", P, "Peerings_CreateOrUpdate"],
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

/** Arbitrary JSON object payload. */
export type JsonObject = Record<string, unknown>;

/** A paginated ARM list envelope. */
export interface ListResult<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** The kind of a peering. */
export type PeeringKind = "Direct" | "Exchange";

/** The kind of peering supported at a peering location. */
export type PeeringLocationKind = "Direct" | "Exchange";

/** The ARM resource base shape. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Contact information of the peer. */
export interface ContactInfo {
  readonly emails?: readonly string[];
  readonly phone?: readonly string[];
}

/** Properties that define a peer's ASN. */
export interface PeerAsnProperties {
  readonly peerAsn?: number;
  readonly peerContactInfo?: ContactInfo;
  readonly peerName?: string;
  readonly validationState?: "None" | "Pending" | "Approved" | "Failed";
}

/** The essential information related to the peer's ASN. */
export interface PeerAsn extends Resource {
  readonly properties?: PeerAsnProperties;
}

/** The resource tags request body. */
export interface ResourceTags {
  readonly tags?: Record<string, string>;
}

/** The SKU that defines the tier and kind of the peering. */
export interface PeeringSku {
  readonly family?: "Direct" | "Exchange";
  readonly name?: "Basic_Exchange_Free" | "Basic_Direct_Free" | "Premium_Direct_Free" | "Premium_Exchange_Metered";
  readonly size?: "Free" | "Metered" | "Unlimited";
  readonly tier?: "Basic" | "Premium";
}

/** Peering is a logical representation of connections to the Microsoft Cloud Edge. */
export interface Peering extends Resource {
  readonly kind?: PeeringKind;
  readonly location?: string;
  readonly properties?: JsonObject;
  readonly sku?: PeeringSku;
  readonly tags?: Record<string, string>;
}

/** Peering Service resource. */
export interface PeeringService extends Resource {
  readonly location?: string;
  readonly properties?: JsonObject;
  readonly tags?: Record<string, string>;
}

/** Peering service prefix resource. */
export interface PeeringServicePrefix extends Resource {
  readonly properties?: JsonObject;
}

/** Input for the service-provider availability check. */
export interface CheckServiceProviderAvailabilityInput {
  readonly peeringServiceLocation?: string;
  readonly peeringServiceProvider?: string;
}

/** Result of the service-provider availability check. */
export type CheckServiceProviderAvailabilityResult = "Available" | "UnAvailable";

/** The error response that indicates why an operation has failed. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link PeeringClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /**
   * Supplies a fresh bearer token on demand. A `401` triggers exactly one
   * refresh shared by every concurrent request (single flight), so a token
   * race can never issue duplicate refreshes or cross-leak tokens.
   */
  getAccessToken?: () => Promise<string>;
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
  readonly signal?: AbortSignal;
}

/** Path parameters identifying an ARM subscription. */
export interface SubscriptionParams {
  readonly subscriptionId: string;
  readonly apiVersion?: string;
}

/** Path parameters identifying a resource group inside a subscription. */
export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

/** Path parameters identifying a peer ASN. */
export interface PeerAsnParams extends SubscriptionParams {
  readonly peerAsnName: string;
}

/** Path parameters identifying a peering service. */
export interface PeeringServiceParams extends ResourceGroupParams {
  readonly peeringServiceName: string;
}

/** Path parameters identifying a peering service prefix. */
export interface PrefixParams extends PeeringServiceParams {
  readonly prefixName: string;
}

/** Path parameters identifying a peering. */
export interface PeeringParams extends ResourceGroupParams {
  readonly peeringName: string;
}

/** Request body wrapper used by create/update operations. */
export interface BodyParams<T> {
  readonly body: T;
}

/** Call input for {@link PeeringClient}: path parameters, query values and body. */
export interface CallParams {
  readonly apiVersion?: string;
  readonly body?: unknown;
  readonly query?: Record<string, QueryValue>;
  readonly [key: string]: unknown;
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

/** Maximum length accepted for a path parameter, query value or auth token. */
const MAX_TOKEN_LENGTH = 8_192;

/** Maximum nesting depth accepted in a JSON request body. */
const MAX_JSON_DEPTH = 8;

/** Maximum number of nodes accepted in a JSON request body. */
const MAX_JSON_NODES = 5_000;

/** Maximum serialized request body size in bytes. */
const MAX_BODY_BYTES = 1_000_000;

/** Placeholder used when a secret is scrubbed from a diagnostic message. */
const REDACTED = "[REDACTED]";

/** Object keys that would pollute prototypes when merged or parsed. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Path parameter shapes that enable traversal, encoding tricks or redirection. */
const FORBIDDEN_SEGMENT = /\.\.|%2e|%2f|%5c|%00|[\u0000-\u001f\u007f]|^~|[?#]/i;

/** Header/query values must never carry control characters (CRLF injection). */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/**
 * Remove credentials from a diagnostic string so tokens never reach logs,
 * error messages or MCP tool results.
 */
export function redactSecrets(text: string): string {
  return text
    .replace(/Bearer\s+[^\s,;"']+/gi, `Bearer ${REDACTED}`)
    .replace(/eyJ[A-Za-z0-9._-]{8,}/g, REDACTED)
    .replace(/([a-z_]*(?:token|secret|password|key|code|sig))=[^&\s"']+/gi, `$1=${REDACTED}`);
}

/** Throw when a JSON value is too deep, too large or carries a polluting key. */
export function assertSafeJson(value: unknown): void {
  let nodes = 0;
  const walk = (node: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > MAX_JSON_NODES) {
      throw new Error("too many JSON nodes");
    }
    if (depth > MAX_JSON_DEPTH) {
      throw new Error("JSON nesting too deep");
    }
    if (typeof node === "string") {
      if (node.length > MAX_TOKEN_LENGTH) {
        throw new Error("oversized string value");
      }
      return;
    }
    if (Array.isArray(node)) {
      node.forEach((entry) => walk(entry, depth + 1));
      return;
    }
    if (node !== null && typeof node === "object") {
      for (const key of Object.keys(node)) {
        if (FORBIDDEN_KEYS.has(key)) {
          throw new Error(`forbidden key ${key}`);
        }
        walk((node as JsonObject)[key], depth + 1);
      }
    }
  };
  walk(value, 0);
  if ((JSON.stringify(value)?.length ?? 0) > MAX_BODY_BYTES) {
    throw new Error("payload too large");
  }
}

function bounded(value: string, message: string): string {
  if (value.length > MAX_TOKEN_LENGTH) {
    throw new Error("value too long");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(message);
  }
  return value;
}

/** Validate a header value against CRLF and control-character injection. */
export const sanitizeHeaderValue = (value: string): string =>
  bounded(value, "Invalid CRLF sequence in header value");

/** Validate a query-string value against control-character injection. */
export const sanitizeQueryValue = (value: string): string =>
  bounded(value, "Invalid query value: control characters are not allowed");

/** Validate and percent-encode one path parameter. */
export function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.length > MAX_TOKEN_LENGTH || FORBIDDEN_SEGMENT.test(value)) {
    throw new Error(`Unsafe path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-07-01-preview";
const PATH_PARAM = /\{([^{}]+)\}/g;

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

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

/** Fill every `{name}` placeholder of a route template from `source`. */
export function expandPath(path: string, source: Record<string, unknown>): string {
  return path.replace(PATH_PARAM, (_match: string, name: string) => {
    const raw = source[name];
    if (typeof raw !== "string") {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeSegment(raw, name);
  });
}

/** Query-string values named by a route row, taken from the call parameters. */
function routeQuery(names: string | undefined, params: CallParams): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = { ...params.query };
  for (const name of names ? names.split(" ") : []) {
    const value = params[name];
    if (typeof value === "string") {
      query[name] = value;
    }
  }
  return query;
}

function retryable(status: number): boolean {
  return status === 429 || (status > 501 && status < 505);
}

function retryDelay(response: Response, attempt: number, baseDelayMs: number): number {
  const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
  if (retryAfter > 0 && Number.isFinite(retryAfter)) {
    return Math.min(retryAfter * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Transport core shared by every operation (the typed methods are installed below). */
class ClientCore {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private accessToken: string | undefined;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private refreshFlight: Promise<string> | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.tokenProvider = options.getAccessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * The path is always treated as a relative reference: an absolute URL,
   * a protocol-relative `//host` path or a backslash variant can never
   * change the origin of the request (SSRF/origin-override defence).
   */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(path) || path.startsWith("//") || path.includes("\\")) {
      throw new Error("Invalid endpoint path: absolute URLs are not allowed");
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const baseUrl = new URL(base);
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(sanitizeQueryValue(key), sanitizeQueryValue(String(value)));
      }
    }
    return url;
  }

  /** Resolve a route by operation id (or `"METHOD path"`). */
  route(operation: string): EndpointSpec {
    const found = ROUTES.find(
      ([method, path, operationId]) => operationId === operation || `${method} ${path}` === operation
    );
    if (!found) {
      throw new Error(`Unknown operation: ${operation}`);
    }
    return { method: found[0], path: found[1], operationId: found[2] };
  }

  /** Execute any operation of {@link SDK_ENDPOINTS} by operation id. */
  async call<T = unknown>(operation: string, params: CallParams = {}, options: RequestOptions = {}): Promise<T> {
    const { method, path } = this.route(operation);
    const query: Record<string, QueryValue> = {
      ...params.query,
      "api-version": params.apiVersion ?? this.apiVersion,
    };
    return this.request<T>(method, expandPath(path, params), query, params.body, options);
  }

  /**
   * Single-flight token refresh: concurrent callers all await the same
   * in-flight refresh promise, so exactly one provider call is issued.
   */
  private async refreshToken(): Promise<string> {
    const provider = this.tokenProvider;
    if (!provider) {
      throw new Error("Unauthorized: no access token or token provider configured");
    }
    if (this.refreshFlight === undefined) {
      this.refreshFlight = provider()
        .then((token) => {
          this.accessToken = token;
          return token;
        })
        .finally(() => {
          this.refreshFlight = undefined;
        });
    }
    return this.refreshFlight;
  }

  private async authToken(): Promise<string | undefined> {
    if (this.accessToken !== undefined) {
      return this.accessToken;
    }
    if (this.tokenProvider === undefined) {
      return undefined;
    }
    return this.refreshToken();
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    if (body !== undefined) {
      assertSafeJson(body);
    }
    let refreshed = this.tokenProvider === undefined;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (options.signal?.aborted) {
        throw new Error("Request aborted by caller");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderValue(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const token = await this.authToken();
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && !refreshed && attempt < this.maxRetries) {
          refreshed = true;
          await this.refreshToken();
          continue;
        }
        if (retryable(response.status) && attempt < this.maxRetries) {
          await sleep(retryDelay(response, attempt, this.baseDelayMs));
          continue;
        }
        throw new ApiError(redactSecrets(`HTTP ${response.status} for ${method} ${path}`), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new Error(redactSecrets(error instanceof Error ? error.message : String(error)));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${method} ${path}`);
  }
}

type Method = (this: ClientCore, params?: CallParams, options?: RequestOptions) => Promise<unknown>;

/** Derive the camelCase method name of an operation id (`PeerAsns_Get` -> `peerAsnsGet`). */
function methodName(operationId: string): string {
  const [head = "", ...rest] = operationId.split("_");
  return head.charAt(0).toLowerCase() + head.slice(1) + rest.join("");
}

const PROTOTYPE = ClientCore.prototype as unknown as Record<string, Method>;

for (const [, , operationId, names] of ROUTES) {
  async function invoke(this: ClientCore, params?: CallParams, options?: RequestOptions): Promise<unknown> {
    const input = params ?? {};
    return this.call(operationId, { ...input, query: routeQuery(names, input) }, options);
  }
  PROTOTYPE[methodName(operationId)] = invoke;
}

/**
 * Typed client for the Azure Peering Management API.
 *
 * @example
 * const client = new PeeringClient({ accessToken: token });
 * const operations = await client.operationsList();
 */
export const PeeringClient: new (options?: ClientOptions) => PeeringClient = ClientCore as unknown as new (
  options?: ClientOptions
) => PeeringClient;

/** Convenience factory mirroring `new PeeringClient(options)`. */
export const createClient = (options: ClientOptions = {}): PeeringClient => new PeeringClient(options);

/** The complete typed surface of {@link PeeringClient}, one method per operation. */
export interface PeeringApi {
  operationsList(params?: { apiVersion?: string }, options?: RequestOptions): Promise<ListResult<JsonObject>>;
  checkServiceProviderAvailability(
    params: SubscriptionParams & BodyParams<CheckServiceProviderAvailabilityInput>,
    options?: RequestOptions
  ): Promise<CheckServiceProviderAvailabilityResult>;
  legacyPeeringsList(
    params: SubscriptionParams & { peeringLocation: string; kind: PeeringKind },
    options?: RequestOptions
  ): Promise<ListResult<Peering>>;
  peerAsnsListBySubscription(params: SubscriptionParams, options?: RequestOptions): Promise<ListResult<PeerAsn>>;
  peerAsnsDelete(params: PeerAsnParams, options?: RequestOptions): Promise<void>;
  peerAsnsGet(params: PeerAsnParams, options?: RequestOptions): Promise<PeerAsn>;
  peerAsnsCreateOrUpdate(params: PeerAsnParams & BodyParams<PeerAsn>, options?: RequestOptions): Promise<PeerAsn>;
  peeringLocationsList(
    params: SubscriptionParams & { kind: PeeringLocationKind },
    options?: RequestOptions
  ): Promise<ListResult<JsonObject>>;
  peeringServiceLocationsList(params: SubscriptionParams, options?: RequestOptions): Promise<ListResult<JsonObject>>;
  peeringServiceProvidersList(params: SubscriptionParams, options?: RequestOptions): Promise<ListResult<JsonObject>>;
  peeringServicesListBySubscription(
    params: SubscriptionParams,
    options?: RequestOptions
  ): Promise<ListResult<PeeringService>>;
  peeringsListBySubscription(params: SubscriptionParams, options?: RequestOptions): Promise<ListResult<Peering>>;
  peeringServicesListByResourceGroup(
    params: ResourceGroupParams,
    options?: RequestOptions
  ): Promise<ListResult<PeeringService>>;
  peeringServicesDelete(params: PeeringServiceParams, options?: RequestOptions): Promise<void>;
  peeringServicesGet(params: PeeringServiceParams, options?: RequestOptions): Promise<PeeringService>;
  peeringServicesUpdate(
    params: PeeringServiceParams & BodyParams<ResourceTags>,
    options?: RequestOptions
  ): Promise<PeeringService>;
  peeringServicesCreateOrUpdate(
    params: PeeringServiceParams & BodyParams<PeeringService>,
    options?: RequestOptions
  ): Promise<PeeringService>;
  prefixesListByPeeringService(
    params: PeeringServiceParams,
    options?: RequestOptions
  ): Promise<ListResult<PeeringServicePrefix>>;
  peeringServicePrefixesDelete(params: PrefixParams, options?: RequestOptions): Promise<void>;
  peeringServicePrefixesGet(params: PrefixParams, options?: RequestOptions): Promise<PeeringServicePrefix>;
  peeringServicePrefixesCreateOrUpdate(
    params: PrefixParams & BodyParams<PeeringServicePrefix>,
    options?: RequestOptions
  ): Promise<PeeringServicePrefix>;
  peeringsListByResourceGroup(params: ResourceGroupParams, options?: RequestOptions): Promise<ListResult<Peering>>;
  peeringsDelete(params: PeeringParams, options?: RequestOptions): Promise<void>;
  peeringsGet(params: PeeringParams, options?: RequestOptions): Promise<Peering>;
  peeringsUpdate(params: PeeringParams & BodyParams<ResourceTags>, options?: RequestOptions): Promise<Peering>;
  peeringsCreateOrUpdate(params: PeeringParams & BodyParams<Peering>, options?: RequestOptions): Promise<Peering>;
}

/** Typed client for the Azure Peering Management API (transport core + generated methods). */
export type PeeringClient = ClientCore & PeeringApi;
