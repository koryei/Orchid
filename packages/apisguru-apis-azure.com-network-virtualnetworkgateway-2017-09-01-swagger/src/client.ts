/**
 * Zero-dependency TypeScript SDK for the Azure Network API
 * (`apisguru-apis-azure.com-network-virtualnetworkgateway-2017-09-01-swagger`).
 *
 * Only Web Standards are used: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is described by one compact row of `ENDPOINTS`, so the whole
 * surface stays table-driven and the minified bundle stays tiny.
 */
import {
  assertSafeBaseUrl,
  assertSafeHeader,
  assertSafeJson,
  assertSafePathParam,
  assertSafeQueryValue,
  isDangerousKey,
  redactSecrets,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const R = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";
const C = `${R}/connections/{virtualNetworkGatewayConnectionName}`;
const L = `${R}/localNetworkGateways/{localNetworkGatewayName}`;
const G = `${R}/virtualNetworkGateways/{virtualNetworkGatewayName}`;

/** Row layout: `METHOD path operationId [query params]`. */
const ENDPOINTS: readonly string[] = [
  `GET ${R}/connections VirtualNetworkGatewayConnections_List`,
  `DELETE ${C} VirtualNetworkGatewayConnections_Delete`,
  `GET ${C} VirtualNetworkGatewayConnections_Get`,
  `PATCH ${C} VirtualNetworkGatewayConnections_UpdateTags`,
  `PUT ${C} VirtualNetworkGatewayConnections_CreateOrUpdate`,
  `GET ${C}/sharedkey VirtualNetworkGatewayConnections_GetSharedKey`,
  `PUT ${C}/sharedkey VirtualNetworkGatewayConnections_SetSharedKey`,
  `POST ${C}/sharedkey/reset VirtualNetworkGatewayConnections_ResetSharedKey`,
  `POST ${C}/vpndeviceconfigurationscript VirtualNetworkGateways_VpnDeviceConfigurationScript`,
  `GET ${R}/localNetworkGateways LocalNetworkGateways_List`,
  `DELETE ${L} LocalNetworkGateways_Delete`,
  `GET ${L} LocalNetworkGateways_Get`,
  `PATCH ${L} LocalNetworkGateways_UpdateTags`,
  `PUT ${L} LocalNetworkGateways_CreateOrUpdate`,
  `GET ${R}/virtualNetworkGateways VirtualNetworkGateways_List`,
  `DELETE ${G} VirtualNetworkGateways_Delete`,
  `GET ${G} VirtualNetworkGateways_Get`,
  `PATCH ${G} VirtualNetworkGateways_UpdateTags`,
  `PUT ${G} VirtualNetworkGateways_CreateOrUpdate`,
  `GET ${G}/connections VirtualNetworkGateways_ListConnections`,
  `POST ${G}/generatevpnclientpackage VirtualNetworkGateways_Generatevpnclientpackage`,
  `POST ${G}/generatevpnprofile VirtualNetworkGateways_GenerateVpnProfile`,
  `POST ${G}/getAdvertisedRoutes VirtualNetworkGateways_GetAdvertisedRoutes peer`,
  `POST ${G}/getBgpPeerStatus VirtualNetworkGateways_GetBgpPeerStatus peer`,
  `POST ${G}/getLearnedRoutes VirtualNetworkGateways_GetLearnedRoutes`,
  `POST ${G}/getvpnprofilepackageurl VirtualNetworkGateways_GetVpnProfilePackageUrl`,
  `POST ${G}/reset VirtualNetworkGateways_Reset gatewayVip`,
  `POST ${G}/supportedvpndevices VirtualNetworkGateways_SupportedVpnDevices`,
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINTS.map((row) => {
  const [method, path, operationId] = row.split(" ");
  return { method: method ?? "", path: path ?? "", operationId: operationId ?? "" };
});

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Path parameters shared by every operation of this API. */
export interface ResourceGroupScope {
  subscriptionId?: string;
  resourceGroupName: string;
}

/** Generic Azure resource envelope returned by most operations. */
export interface AzureResource {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  etag?: string;
  tags?: Record<string, string>;
  properties?: Record<string, unknown>;
}

/** Generic Azure list envelope (`value` + `nextLink`). */
export interface ListResult<T> {
  value?: T[];
  nextLink?: string;
}

/** Tags-only request body used by the PATCH operations. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** Virtual network connection shared key. */
export interface ConnectionSharedKey {
  value?: string;
}

/** Virtual network connection reset shared key request/response. */
export interface ConnectionResetSharedKey {
  keyLength?: number;
}

/** A gateway route entry. */
export interface GatewayRoute {
  asPath?: string;
  localAddress?: string;
  network?: string;
  nextHop?: string;
  origin?: string;
  sourcePeer?: string;
  weight?: number;
}

/** List of gateway routes. */
export interface GatewayRouteListResult {
  value?: GatewayRoute[];
}

/** BGP peer status entry. */
export interface BgpPeerStatus {
  asn?: number;
  connectedDuration?: string;
  localAddress?: string;
  messagesReceived?: number;
  messagesSent?: number;
  neighbor?: string;
  routesReceived?: number;
  state?: string;
}

/** List of BGP peer statuses. */
export interface BgpPeerStatusListResult {
  value?: BgpPeerStatus[];
}

/** Parameters for VPN client package generation. */
export interface VpnClientParameters {
  authenticationMethod?: string;
  clientRootCertificates?: string[];
  processorArchitecture?: string;
  radiusServerAuthCertificate?: string;
}

/** Parameters for VPN device configuration script generation. */
export interface VpnDeviceScriptParameters {
  deviceFamily?: string;
  firmwareVersion?: string;
  vendor?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  baseUrl?: string;
  subscriptionId?: string;
  apiVersion?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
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

const BASE_URL = "https://management.azure.com";
const API_VERSION = "2017-09-01";
const RETRYABLE = [429, 502, 503, 504];
const SAFE_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]);

function encodePath(name: string, value: string): string {
  return encodeURIComponent(assertSafePathParam(name, value));
}

function assertSafeMethod(method: string): string {
  const upper = method.toUpperCase();
  if (!SAFE_METHODS.has(upper)) {
    throw new Error("Unsupported HTTP method");
  }
  return upper;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Typed client for the Azure Network virtual network gateway API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID });
 * const gateways = await client.call("GET", `${BASE}/virtualNetworkGateways`, { resourceGroupName: "rg1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string | undefined;
  readonly apiVersion: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    const baseUrl = options.baseUrl ?? BASE_URL;
    assertSafeBaseUrl(baseUrl);
    this.baseUrl = baseUrl;
    this.subscriptionId = options.subscriptionId;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.defaultHeaders = { ...options.headers };
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, string | undefined> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    if (!path.startsWith("/")) {
      throw new Error("Endpoint path must be absolute (start with /)");
    }
    const base = assertSafeBaseUrl(this.baseUrl);
    const url = new URL(
      base.origin +
        base.pathname.replace(/\/+$/, "") +
        path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
          const value = pathParams[key];
          if (value === undefined) {
            throw new Error(`Missing required path parameter: ${key}`);
          }
          return encodePath(key, value);
        })
    );
    if (url.origin !== base.origin || url.protocol !== base.protocol) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (isDangerousKey(key)) {
        throw new Error(`Prototype pollution key rejected in query: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, assertSafeQueryValue(key, String(value)));
      }
    }
    return url;
  }

  /**
   * Execute one operation. `scope` supplies `subscriptionId` and
   * `resourceGroupName`; any other path parameter or query parameter is read
   * from `params`.
   */
  async call<T = unknown>(
    method: string,
    path: string,
    scope: ResourceGroupScope,
    params: Record<string, QueryValue> = {},
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<T> {
    const verb = assertSafeMethod(method);
    const subscriptionId = scope.subscriptionId ?? this.subscriptionId;
    if (subscriptionId === undefined) {
      throw new Error("Missing subscriptionId (pass it to the client or the call)");
    }
    const pathParams: Record<string, string | undefined> = {
      ...params,
      subscriptionId,
      resourceGroupName: scope.resourceGroupName,
    };
    const query: Record<string, QueryValue> = { "api-version": this.apiVersion };
    for (const key of Object.keys(params)) {
      if (isDangerousKey(key)) {
        throw new Error(`Prototype pollution key rejected in params: ${key}`);
      }
      if (path.includes(`{${key}}`)) {
        continue;
      }
      query[key] = params[key];
    }
    const url = this.buildUrl(path, pathParams, query);
    const payload = body === undefined ? undefined : JSON.stringify(assertSafeJson(body, "request body"));

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.defaultHeaders)) {
          assertSafeHeader(key, value);
          headers.set(key, value);
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const fetchFn = this.fetchFn;
        const response = await fetchFn(url, { method: verb, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError("Malformed JSON response", 200, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await wait(
            Number.isFinite(retryAfter) && retryAfter > 0
              ? Math.min(retryAfter * 1000, 2_000)
              : this.baseDelayMs * (attempt + 1)
          );
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${verb} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          if (error instanceof Error && !(error instanceof ApiError)) {
            throw new Error(redactSecrets(error.message));
          }
          throw error;
        }
        await wait(this.baseDelayMs * (attempt + 1));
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
