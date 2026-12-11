function methodName(operationId: string): string {
  const [head, tail] = operationId.split("_") as [string, string];
  const camel = head
    .charAt(0)
    .toLowerCase()
    .concat(head.slice(1).replace(/[A-Z]+/g, (run) => run.charAt(0) + run.slice(1).toLowerCase()));
  return camel + tail;
}

/**
 * Zero-dependency TypeScript SDK for the Azure VirtualWAN management API.
 * Every endpoint is one row of a compact route table; request plumbing is shared.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** Common Azure resource representation returned by the service. */
export interface Resource {
  readonly id?: string;
  readonly etag?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly properties?: Record<string, unknown>;
}

/** Paged collection returned by the list operations. */
export interface ListResult {
  readonly nextLink?: string;
  readonly value?: readonly Resource[];
}

export type VirtualHub = Resource;
export type VirtualHubListResult = ListResult;
export type VirtualWan = Resource;
export type VirtualWanListResult = ListResult;
export type VpnGateway = Resource;
export type VpnGatewayListResult = ListResult;
export type VpnSite = Resource;
export type VpnSiteListResult = ListResult;
export type VpnConnection = Resource;
export type VpnConnectionListResult = ListResult;
export type HubVirtualNetworkConnection = Resource;
export type HubVirtualNetworkConnectionListResult = ListResult;

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Body of the vpn configuration download operation. */
export interface GetVpnSitesConfigurationRequest {
  readonly outputBlobSasUrl?: string;
  readonly vpnSites?: readonly { readonly id?: string }[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  baseUrl?: string;
  apiVersion?: string;
  accessToken?: string | (() => string | Promise<string>);
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Parameters shared by every subscription-scoped route. */
export interface SubscriptionParams {
  readonly subscriptionId: string;
}

/** Parameters for the resource-group scoped routes. */
export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

export interface VirtualHubParams extends ResourceGroupParams {
  readonly virtualHubName: string;
}

export interface HubConnectionParams extends VirtualHubParams {
  readonly connectionName: string;
}

export interface VirtualWanParams extends ResourceGroupParams {
  readonly virtualWANName: string;
}

export interface VpnGatewayParams extends ResourceGroupParams {
  readonly gatewayName: string;
}

export interface VpnConnectionParams extends VpnGatewayParams {
  readonly connectionName: string;
}

export interface VpnSiteParams extends ResourceGroupParams {
  readonly vpnSiteName: string;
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

const S = "/subscriptions/{subscriptionId}/providers/Microsoft.Network";
const G = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";

const RAW = `GET S/virtualHubs VirtualHubs_List
GET S/virtualWans VirtualWANs_List
GET S/vpnGateways VpnGateways_List
GET S/vpnSites VpnSites_List
GET G/virtualHubs VirtualHubs_ListByResourceGroup
DELETE G/virtualHubs/{virtualHubName} VirtualHubs_Delete
GET G/virtualHubs/{virtualHubName} VirtualHubs_Get
PATCH G/virtualHubs/{virtualHubName} VirtualHubs_UpdateTags
PUT G/virtualHubs/{virtualHubName} VirtualHubs_CreateOrUpdate
GET G/virtualHubs/{virtualHubName}/hubVirtualNetworkConnections HubVirtualNetworkConnections_List
GET G/virtualHubs/{virtualHubName}/hubVirtualNetworkConnections/{connectionName} HubVirtualNetworkConnections_Get
GET G/virtualWans VirtualWANs_ListByResourceGroup
DELETE G/virtualWans/{VirtualWANName} VirtualWANs_Delete
GET G/virtualWans/{VirtualWANName} VirtualWANs_Get
PATCH G/virtualWans/{VirtualWANName} VirtualWANs_UpdateTags
PUT G/virtualWans/{VirtualWANName} VirtualWANs_CreateOrUpdate
POST G/virtualWans/{virtualWANName}/vpnConfiguration VpnSitesConfiguration_Download
GET G/vpnGateways VpnGateways_ListByResourceGroup
DELETE G/vpnGateways/{gatewayName} VpnGateways_Delete
GET G/vpnGateways/{gatewayName} VpnGateways_Get
PATCH G/vpnGateways/{gatewayName} VpnGateways_UpdateTags
PUT G/vpnGateways/{gatewayName} VpnGateways_CreateOrUpdate
GET G/vpnGateways/{gatewayName}/vpnConnections VpnConnections_ListByVpnGateway
DELETE G/vpnGateways/{gatewayName}/vpnConnections/{connectionName} VpnConnections_Delete
GET G/vpnGateways/{gatewayName}/vpnConnections/{connectionName} VpnConnections_Get
PUT G/vpnGateways/{gatewayName}/vpnConnections/{connectionName} VpnConnections_CreateOrUpdate
GET G/vpnSites VpnSites_ListByResourceGroup
DELETE G/vpnSites/{vpnSiteName} VpnSites_Delete
GET G/vpnSites/{vpnSiteName} VpnSites_Get
PATCH G/vpnSites/{vpnSiteName} VpnSites_UpdateTags
PUT G/vpnSites/{vpnSiteName} VpnSites_CreateOrUpdate`;

/** Route table: method, path template and OpenAPI operationId per operation. */
const TABLE = RAW.split("\n").map((row) => {
  const [method, tail, operationId] = row.split(" ") as [string, string, string];
  return [method, (tail.charAt(0) === "S" ? S : G) + tail.slice(1), operationId] as const;
});

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = TABLE.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Typed methods generated from the route table (one per OpenAPI operation). */
export interface OrchidApi {
  virtualHubsList(p: SubscriptionParams, o?: RequestOptions): Promise<VirtualHubListResult>;
  virtualWansList(p: SubscriptionParams, o?: RequestOptions): Promise<VirtualWanListResult>;
  vpnGatewaysList(p: SubscriptionParams, o?: RequestOptions): Promise<VpnGatewayListResult>;
  vpnSitesList(p: SubscriptionParams, o?: RequestOptions): Promise<VpnSiteListResult>;
  virtualHubsListByResourceGroup(p: ResourceGroupParams, o?: RequestOptions): Promise<VirtualHubListResult>;
  virtualHubsDelete(p: VirtualHubParams, o?: RequestOptions): Promise<void>;
  virtualHubsGet(p: VirtualHubParams, o?: RequestOptions): Promise<VirtualHub>;
  virtualHubsUpdateTags(p: VirtualHubParams, body: TagsObject, o?: RequestOptions): Promise<VirtualHub>;
  virtualHubsCreateOrUpdate(p: VirtualHubParams, body: VirtualHub, o?: RequestOptions): Promise<VirtualHub>;
  hubVirtualNetworkConnectionsList(
    p: VirtualHubParams,
    o?: RequestOptions
  ): Promise<HubVirtualNetworkConnectionListResult>;
  hubVirtualNetworkConnectionsGet(
    p: HubConnectionParams,
    o?: RequestOptions
  ): Promise<HubVirtualNetworkConnection>;
  virtualWansListByResourceGroup(p: ResourceGroupParams, o?: RequestOptions): Promise<VirtualWanListResult>;
  virtualWansDelete(p: VirtualWanParams, o?: RequestOptions): Promise<void>;
  virtualWansGet(p: VirtualWanParams, o?: RequestOptions): Promise<VirtualWan>;
  virtualWansUpdateTags(p: VirtualWanParams, body: TagsObject, o?: RequestOptions): Promise<VirtualWan>;
  virtualWansCreateOrUpdate(p: VirtualWanParams, body: VirtualWan, o?: RequestOptions): Promise<VirtualWan>;
  vpnSitesConfigurationDownload(
    p: VirtualWanParams,
    body: GetVpnSitesConfigurationRequest,
    o?: RequestOptions
  ): Promise<void>;
  vpnGatewaysListByResourceGroup(p: ResourceGroupParams, o?: RequestOptions): Promise<VpnGatewayListResult>;
  vpnGatewaysDelete(p: VpnGatewayParams, o?: RequestOptions): Promise<void>;
  vpnGatewaysGet(p: VpnGatewayParams, o?: RequestOptions): Promise<VpnGateway>;
  vpnGatewaysUpdateTags(p: VpnGatewayParams, body: TagsObject, o?: RequestOptions): Promise<VpnGateway>;
  vpnGatewaysCreateOrUpdate(p: VpnGatewayParams, body: VpnGateway, o?: RequestOptions): Promise<VpnGateway>;
  vpnConnectionsListByVpnGateway(p: VpnGatewayParams, o?: RequestOptions): Promise<VpnConnectionListResult>;
  vpnConnectionsDelete(p: VpnConnectionParams, o?: RequestOptions): Promise<void>;
  vpnConnectionsGet(p: VpnConnectionParams, o?: RequestOptions): Promise<VpnConnection>;
  vpnConnectionsCreateOrUpdate(
    p: VpnConnectionParams,
    body: VpnConnection,
    o?: RequestOptions
  ): Promise<VpnConnection>;
  vpnSitesListByResourceGroup(p: ResourceGroupParams, o?: RequestOptions): Promise<VpnSiteListResult>;
  vpnSitesDelete(p: VpnSiteParams, o?: RequestOptions): Promise<void>;
  vpnSitesGet(p: VpnSiteParams, o?: RequestOptions): Promise<VpnSite>;
  vpnSitesUpdateTags(p: VpnSiteParams, body: TagsObject, o?: RequestOptions): Promise<VpnSite>;
  vpnSitesCreateOrUpdate(p: VpnSiteParams, body: VpnSite, o?: RequestOptions): Promise<VpnSite>;
}

/** Largest accepted string input for path parameters, headers and JSON strings. */
export const MAX_INPUT_LENGTH = 4096;

/** Largest accepted nesting depth for JSON request bodies. */
export const MAX_DEPTH = 32;

const REPEATED_RUN = /(.)\1{63,}/;
const SECRET = /(bearer\s+)[^\s"',;]+/gi;
const SECRET_FIELD = /(token|authorization|password|secret|api[_-]?key|sas|sig)(["'\s:=]+)[^\s"',;&]+/gi;

/** Redact credentials from any text before it can reach a message or a log. */
export function sanitize(text: string): string {
  return text.replace(SECRET, "$1[redacted]").replace(SECRET_FIELD, "$1$2[redacted]");
}

/** Reject oversized or pathological (ReDoS-shaped) strings. */
export function assertSafeInput(value: string): string {
  if (value.length > MAX_INPUT_LENGTH) {
    throw new Error(`Input exceeds ${MAX_INPUT_LENGTH} characters`);
  }
  if (REPEATED_RUN.test(value)) {
    throw new Error("Input rejected: repeated character run");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((done) => {
    setTimeout(done, ms);
  });
}

const RESERVED_HEADERS = new Set(["host", "authorization", "content-length", "connection", "transfer-encoding"]);
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

/** Validate a header pair: no CRLF, no control characters, no reserved names. */
export function cleanHeader(name: string, value: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name}`);
  }
  if (RESERVED_HEADERS.has(name.toLowerCase())) {
    throw new Error(`Reserved header not allowed: ${name}`);
  }
  if (/[\r\n\0]/.test(name) || /[^\t\x20-\x7e\x80-\xff]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Copy a JSON payload, refusing pollution keys, deep nesting and oversized strings. */
export function safeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (value === null || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (typeof value === "string") {
    return assertSafeInput(value);
  }
  if (Array.isArray(value)) {
    return value.map((entry) => safeJson(entry, depth + 1));
  }
  if (typeof value === "object") {
    const source = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Unsafe payload key: ${key}`);
      }
      out[key] = safeJson(source[key], depth + 1);
    }
    return out;
  }
  throw new Error("Unsupported payload value");
}

/** Encode one path parameter, refusing traversal, encoded separators and overlong input. */
export function pathSegment(value: PathValue): string {
  const raw = assertSafeInput(String(value));
  let probe = raw;
  for (let round = 0; round < 3; round += 1) {
    let decoded: string;
    try {
      decoded = decodeURIComponent(probe);
    } catch {
      break;
    }
    if (decoded === probe) {
      break;
    }
    probe = decoded;
  }
  if (probe.includes("..") || probe.includes("/") || probe.includes("\\") || probe.includes("\0")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function parse(text: string, ok: boolean, status: number): unknown {
  if (!text) {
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

function scrub(error: unknown): unknown {
  if (error instanceof Error && !(error instanceof ApiError)) {
    const safe = sanitize(error.message);
    if (safe !== error.message) {
      const wrapped = new Error(safe);
      wrapped.name = error.name;
      return wrapped;
    }
  }
  return error;
}

/**
 * Client for the Azure VirtualWAN management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const hubs = await client.virtualHubsList({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly version: string;
  private readonly token: ClientOptions["accessToken"];
  private readonly headers: Record<string, string>;
  private readonly timeout: number;
  private readonly retries: number;
  private readonly delay: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? "https://management.azure.com";
    this.version = options.apiVersion ?? "2018-07-01";
    this.token = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeout = Math.min(Math.max(options.timeoutMs ?? 15_000, 1), 600_000);
    this.retries = Math.min(Math.max(options.maxRetries ?? 2, 0), 10);
    this.delay = Math.min(Math.max(options.baseDelayMs ?? 50, 0), 5_000);
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const self = this as unknown as Record<string, unknown>;
    for (const [method, path, operationId] of TABLE) {
      const withBody = method === "PUT" || method === "PATCH" || method === "POST";
      self[methodName(operationId)] = (
        params: Record<string, PathValue>,
        first?: unknown,
        second?: RequestOptions
      ): Promise<unknown> =>
        this.send(
          method,
          path,
          params,
          withBody ? first : undefined,
          (withBody ? second : (first as RequestOptions | undefined)) ?? {}
        );
    }
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    template: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username || base.password) {
      throw new Error("Credentials are not allowed in baseUrl");
    }
    const values: Record<string, PathValue> = {};
    for (const key of Object.keys(pathParams)) {
      const value = pathParams[key];
      if (value !== undefined) {
        values[key.toLowerCase()] = value;
      }
    }
    const path = template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = values[key.toLowerCase()];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return pathSegment(value);
    });
    const root = base.origin + base.pathname.replace(/\/+$/, "");
    const url = new URL(root + (path.charAt(0) === "/" ? path : `/${path}`));
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const key of Object.keys(query)) {
      const value = query[key];
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, assertSafeInput(String(value)));
      }
    }
    return url;
  }

  /** Execute one operation described by the route table. */
  async send<T = unknown>(
    method: string,
    template: string,
    pathParams: Record<string, PathValue> = {},
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(template, pathParams, { "api-version": options.apiVersion ?? this.version });
    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeout);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const key of Object.keys(this.headers)) {
          headers.set(key, cleanHeader(key, this.headers[key] ?? ""));
        }
        headers.set("Accept", "application/json");
        const token = typeof this.token === "function" ? await this.token() : this.token;
        if (token) {
          if (/[\r\n]/.test(token)) {
            throw new Error("Invalid CRLF sequence in header value");
          }
          headers.set("Authorization", `Bearer ${token}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(safeJson(body));
        }
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const data = parse(text, response.ok, response.status);
        if (response.ok) {
          return data as T;
        }
        if ([429, 502, 503, 504].includes(response.status) && attempt < this.retries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait =
            Number.isFinite(retryAfter) && retryAfter > 0
              ? Math.min(retryAfter * 1000, 2_000)
              : this.delay * (attempt + 1);
          await sleep(wait);
          continue;
        }
        throw new ApiError(sanitize(`HTTP ${response.status} for ${method} ${template}`), response.status, data);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.retries) {
          throw scrub(error);
        }
        await sleep(this.delay * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
  }
}

export interface OrchidClient extends OrchidApi {}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/** Derive the camel-cased SDK method name for an OpenAPI operationId. */
export { methodName };
