/**
 * Azure Network Management client: one generic request engine plus a
 * table-driven dispatcher that turns every operation row into a method.
 */
import { OPERATIONS, SDK_ENDPOINTS, type OperationRow } from "./endpoints";
import type {
  BgpPeerStatusListResult,
  ClientOptions,
  ConnectionParams,
  ConnectionResetSharedKey,
  ConnectionSharedKey,
  GatewayParams,
  GatewayRouteListResult,
  LocalGatewayParams,
  LocalNetworkGateway,
  LocalNetworkGatewayListResult,
  PathValue,
  QueryValue,
  RequestOptions,
  ResourceGroupParams,
  TagsObject,
  VirtualNetworkGateway,
  VirtualNetworkGatewayConnection,
  VirtualNetworkGatewayConnectionListResult,
  VirtualNetworkGatewayListConnectionsResult,
  VirtualNetworkGatewayListResult,
  VpnClientIPsecParameters,
  VpnClientParameters,
  VpnDeviceScriptParameters,
} from "./models";
import {
  BAD_KEYS,
  CTRL,
  MAX_REQUEST_BYTES,
  MAX_RESPONSE_BYTES,
  UnsafeInputError,
  assertSafeBaseUrl,
  redactSecrets,
  sanitizeHeaderValue,
  sanitizePathParam,
  sanitizePayload,
  sanitizeQueryValue,
} from "./security";

export { SDK_ENDPOINTS, type EndpointSpec } from "./endpoints";
export { UnsafeInputError, redactSecrets, sanitizePayload } from "./security";
export * from "./models";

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

/** Default API root and `api-version`. */
const BASE_URL = "https://management.azure.com";
const API_VERSION = "2018-10-01";
/** Status codes worth retrying. */
const RETRY = [429, 502, 503, 504];
/** Upper bound applied to a server supplied `Retry-After` delay. */
const MAX_RETRY_AFTER_MS = 2_000;

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text.slice(0, 512));
    }
    return text.slice(0, 512);
  }
}

/** Read a response body, refusing anything above the response cap. */
async function readCapped(response: Response): Promise<string> {
  const over = (): ApiError =>
    new ApiError(`Response body exceeds ${MAX_RESPONSE_BYTES} bytes`, response.status, null);
  if (Number(response.headers.get("Content-Length") ?? "0") > MAX_RESPONSE_BYTES) {
    throw over();
  }
  const text = await response.text();
  if (text.length > MAX_RESPONSE_BYTES) {
    throw over();
  }
  return text;
}

/** Delay requested by a `Retry-After` header, clamped to a sane maximum. */
function retryAfterMs(response: Response, fallbackMs: number): number {
  const seconds = Number(response.headers.get("Retry-After") ?? "0");
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return fallbackMs;
  }
  return Math.min(seconds * 1e3, MAX_RETRY_AFTER_MS);
}

/** The caller cancelled the request: never retried. */
class AbortedError extends Error {
  constructor(cause: unknown) {
    super(cause instanceof Error ? `Request aborted: ${cause.message}` : "Request aborted");
    this.name = "AbortError";
  }
}

/** Extra query parameters forwarded by the diagnostic operations. */
type ExtraQuery = { readonly peer?: string; readonly gatewayVip?: string };

/** Path parameters, with the subscription id resolved by the client. */
type PathParams = Record<string, PathValue | undefined>;

/**
 * Typed client for the Azure Network Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken, subscriptionId });
 * const connections = await client.listConnections("rg1");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  /** Constructor options, read with defaults at each use site. */
  private readonly c: ClientOptions;
  /** In-flight token refresh, shared so concurrent calls never race. */
  private p: Promise<string | undefined> | null = null;
  /** Last resolved token, reused until the provider is asked to refresh. */
  private t: string | undefined = undefined;
  /** Refresh generation, bumped by {@link invalidateToken} to discard stale results. */
  private g = 0;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.c = options;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(pathTemplate: string, pathParams: PathParams = {}, query: Record<string, QueryValue> = {}): URL {
    if (CTRL.test(pathTemplate)) {
      throw new UnsafeInputError("Bad path template");
    }
    const base = new URL(this.baseUrl);
    assertSafeBaseUrl(base);
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const supplied = Object.hasOwn(pathParams, key) ? pathParams[key] : undefined;
      const value = supplied === undefined && key === "subscriptionId" ? this.subscriptionId : supplied;
      if (value === undefined || value === "") {
        throw new UnsafeInputError(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value, key);
    });
    const url = new URL(
      `${base.origin}${base.pathname.replace(/\/+$/, "")}${resolved.startsWith("/") ? resolved : `/${resolved}`}`
    );
    if (url.origin !== base.origin) {
      throw new UnsafeInputError("Origin mismatch");
    }
    for (const [key, value] of Object.entries(query)) {
      if (BAD_KEYS.includes(key)) {
        throw new UnsafeInputError(`Bad key: ${key}`);
      }
      const safe = sanitizeQueryValue(value, key);
      if (safe !== null && safe !== "") {
        url.searchParams.set(key, safe);
      }
    }
    return url;
  }

  /**
   * Resolve the bearer token exactly once across concurrent callers.
   *
   * A shared in-flight promise prevents a refresh stampede / token race, and
   * it is cleared as soon as it settles so a failed refresh can be retried and
   * a token resolved after {@link invalidateToken} is never cached again.
   */
  private async resolveToken(): Promise<string | undefined> {
    const source = this.c.accessToken;
    if (typeof source !== "function") {
      return typeof source === "string" ? source : undefined;
    }
    if (this.t !== undefined) {
      return this.t;
    }
    if (this.p === null) {
      const generation = this.g;
      const pending = (async () => {
        const token = await source();
        if (typeof token !== "string" || token.length === 0) {
          return undefined;
        }
        if (CTRL.test(token)) {
          throw new UnsafeInputError("Bad token");
        }
        if (generation === this.g) {
          this.t = token;
        }
        return token;
      })();
      this.p = pending;
      const clear = (): void => {
        if (this.p === pending) {
          this.p = null;
        }
      };
      pending.then(clear, clear);
    }
    return this.p;
  }

  /** Drop the cached token so the next request refreshes it. */
  invalidateToken(): void {
    this.t = undefined;
    this.g += 1;
    this.p = null;
  }

  /** Build the request headers once per request. */
  private buildHeaders(payload: string | undefined, token: string | undefined): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.c.headers ?? {})) {
      if (BAD_KEYS.includes(key)) {
        throw new UnsafeInputError(`Bad header ${key}`);
      }
      if (CTRL.test(key)) {
        throw new UnsafeInputError("Bad header name");
      }
      headers.set(key, sanitizeHeaderValue(value, key));
    }
    headers.set("Accept", "application/json");
    if (payload !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    if (token !== undefined && token !== "") {
      headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`, "Authorization"));
    }
    return headers;
  }

  /** Execute one operation with retries, timeouts and response caps. */
  async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: object,
    options: RequestOptions & ExtraQuery,
    body?: unknown
  ): Promise<T> {
    const { maxRetries = 2, baseDelayMs = 50, timeoutMs = 15_000 } = this.c;
    const callerSignal = options.signal;
    const url = this.buildUrl(pathTemplate, pathParams as PathParams, {
      "api-version": options.apiVersion ?? this.c.apiVersion ?? API_VERSION,
      peer: options.peer,
      gatewayVip: options.gatewayVip,
    });
    const payload = body === undefined ? undefined : JSON.stringify(sanitizePayload(body));
    if (payload !== undefined && payload.length > MAX_REQUEST_BYTES) {
      throw new UnsafeInputError("Request body too large");
    }
    const token = await this.resolveToken();
    const headers = this.buildHeaders(payload, token);
    const fetchFn = this.c.fetch ?? globalThis.fetch;

    for (let attempt = 0; ; attempt += 1) {
      if (callerSignal?.aborted) {
        throw new AbortedError(callerSignal.reason);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const forwardAbort = (): void => controller.abort();
      callerSignal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const parsed = parseBody(await readCapped(response), response.ok, response.status);
        if (response.ok) {
          return parsed as T;
        }
        if (attempt < maxRetries && RETRY.includes(response.status)) {
          await sleep(retryAfterMs(response, baseDelayMs * (attempt + 1)));
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${pathTemplate}`, [token ?? ""]),
          response.status,
          parsed
        );
      } catch (error) {
        if (callerSignal?.aborted) {
          throw new AbortedError(callerSignal.reason);
        }
        if (error instanceof ApiError || error instanceof UnsafeInputError || attempt >= maxRetries) {
          throw error;
        }
        await sleep(baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}

/** Typed surface of every OpenAPI operation, bound to the prototype above. */
export interface OrchidClient {
  /** `GET .../connections` — list all virtual network gateway connections in a resource group. */
  listConnections(p: ResourceGroupParams, o?: RequestOptions): Promise<VirtualNetworkGatewayConnectionListResult>;
  /** `GET .../connections/{name}` — get one connection. */
  getConnection(p: ConnectionParams, o?: RequestOptions): Promise<VirtualNetworkGatewayConnection>;
  /** `PUT .../connections/{name}` — create or update a connection (long running). */
  createOrUpdateConnection(
    p: ConnectionParams,
    b: VirtualNetworkGatewayConnection,
    o?: RequestOptions
  ): Promise<VirtualNetworkGatewayConnection>;
  /** `PATCH .../connections/{name}` — update connection tags (long running). */
  updateConnectionTags(
    p: ConnectionParams,
    b: TagsObject,
    o?: RequestOptions
  ): Promise<VirtualNetworkGatewayConnection>;
  /** `DELETE .../connections/{name}` — delete a connection (long running). */
  deleteConnection(p: ConnectionParams, o?: RequestOptions): Promise<void>;
  /** `GET .../connections/{name}/sharedkey` — read the connection shared key. */
  getConnectionSharedKey(p: ConnectionParams, o?: RequestOptions): Promise<ConnectionSharedKey>;
  /** `PUT .../connections/{name}/sharedkey` — set the connection shared key (long running). */
  setConnectionSharedKey(p: ConnectionParams, b: ConnectionSharedKey, o?: RequestOptions): Promise<ConnectionSharedKey>;
  /** `POST .../connections/{name}/sharedkey/reset` — reset the connection shared key (long running). */
  resetConnectionSharedKey(
    p: ConnectionParams,
    b: ConnectionResetSharedKey,
    o?: RequestOptions
  ): Promise<ConnectionResetSharedKey>;
  /** `POST .../connections/{name}/vpndeviceconfigurationscript` — generate a VPN device script. */
  vpnDeviceConfigurationScript(
    p: ConnectionParams,
    b: VpnDeviceScriptParameters,
    o?: RequestOptions
  ): Promise<string>;
  /** `GET .../localNetworkGateways` — list the local network gateways of a resource group. */
  listLocalNetworkGateways(p: ResourceGroupParams, o?: RequestOptions): Promise<LocalNetworkGatewayListResult>;
  /** `GET .../localNetworkGateways/{name}` — get one local network gateway. */
  getLocalNetworkGateway(p: LocalGatewayParams, o?: RequestOptions): Promise<LocalNetworkGateway>;
  /** `PUT .../localNetworkGateways/{name}` — create or update a local network gateway (long running). */
  createOrUpdateLocalNetworkGateway(
    p: LocalGatewayParams,
    b: LocalNetworkGateway,
    o?: RequestOptions
  ): Promise<LocalNetworkGateway>;
  /** `PATCH .../localNetworkGateways/{name}` — update local network gateway tags (long running). */
  updateLocalNetworkGatewayTags(
    p: LocalGatewayParams,
    b: TagsObject,
    o?: RequestOptions
  ): Promise<LocalNetworkGateway>;
  /** `DELETE .../localNetworkGateways/{name}` — delete a local network gateway (long running). */
  deleteLocalNetworkGateway(p: LocalGatewayParams, o?: RequestOptions): Promise<void>;
  /** `GET .../virtualNetworkGateways` — list the virtual network gateways of a resource group. */
  listVirtualNetworkGateways(p: ResourceGroupParams, o?: RequestOptions): Promise<VirtualNetworkGatewayListResult>;
  /** `GET .../virtualNetworkGateways/{name}` — get one virtual network gateway. */
  getVirtualNetworkGateway(p: GatewayParams, o?: RequestOptions): Promise<VirtualNetworkGateway>;
  /** `PUT .../virtualNetworkGateways/{name}` — create or update a gateway (long running). */
  createOrUpdateVirtualNetworkGateway(
    p: GatewayParams,
    b: VirtualNetworkGateway,
    o?: RequestOptions
  ): Promise<VirtualNetworkGateway>;
  /** `PATCH .../virtualNetworkGateways/{name}` — update virtual network gateway tags (long running). */
  updateVirtualNetworkGatewayTags(
    p: GatewayParams,
    b: TagsObject,
    o?: RequestOptions
  ): Promise<VirtualNetworkGateway>;
  /** `DELETE .../virtualNetworkGateways/{name}` — delete a gateway (long running). */
  deleteVirtualNetworkGateway(p: GatewayParams, o?: RequestOptions): Promise<void>;
  /** `GET .../virtualNetworkGateways/{name}/connections` — list the connections of a gateway. */
  listGatewayConnections(p: GatewayParams, o?: RequestOptions): Promise<VirtualNetworkGatewayListConnectionsResult>;
  /** `POST .../generatevpnclientpackage` — generate a VPN client package (long running). */
  generateVpnClientPackage(p: GatewayParams, b: VpnClientParameters, o?: RequestOptions): Promise<string>;
  /** `POST .../generatevpnprofile` — generate a VPN profile (long running). */
  generateVpnProfile(p: GatewayParams, b: VpnClientParameters, o?: RequestOptions): Promise<string>;
  /** `POST .../getAdvertisedRoutes` — routes advertised to a peer (long running). */
  getAdvertisedRoutes(p: GatewayParams, peer: string, o?: RequestOptions): Promise<GatewayRouteListResult>;
  /** `POST .../getBgpPeerStatus` — status of all BGP peers (long running). */
  getBgpPeerStatus(p: GatewayParams, peer?: string, o?: RequestOptions): Promise<BgpPeerStatusListResult>;
  /** `POST .../getLearnedRoutes` — routes learned by the gateway (long running). */
  getLearnedRoutes(p: GatewayParams, o?: RequestOptions): Promise<GatewayRouteListResult>;
  /** `POST .../getvpnclientipsecparameters` — read the P2S IPSec parameters (long running). */
  getVpnClientIpsecParameters(p: GatewayParams, o?: RequestOptions): Promise<VpnClientIPsecParameters>;
  /** `POST .../getvpnprofilepackageurl` — read a pre-generated VPN profile URL (long running). */
  getVpnProfilePackageUrl(p: GatewayParams, o?: RequestOptions): Promise<string>;
  /** `POST .../reset` — reset the primary of a gateway (long running). */
  resetVirtualNetworkGateway(p: GatewayParams, vip?: string, o?: RequestOptions): Promise<VirtualNetworkGateway>;
  /** `POST .../resetvpnclientsharedkey` — reset the VPN client shared key (long running). */
  resetVpnClientSharedKey(p: GatewayParams, o?: RequestOptions): Promise<void>;
  /** `POST .../setvpnclientipsecparameters` — set the P2S IPSec parameters (long running). */
  setVpnClientIpsecParameters(
    p: GatewayParams,
    b: VpnClientIPsecParameters,
    o?: RequestOptions
  ): Promise<VpnClientIPsecParameters>;
  /** `POST .../supportedvpndevices` — supported VPN devices as XML. */
  supportedVpnDevices(p: GatewayParams, o?: RequestOptions): Promise<string>;
}

/** One operation implementation, shared by every generated method. */
type OpFn = (this: OrchidClient, params: object, extra?: unknown, options?: unknown) => Promise<unknown>;

/** Query key carrying the peer address for the diagnostic operations. */
const PEER_KIND = 2;
/** Query key carrying the gateway VIP for the reset operation. */
const VIP_KIND = 4;

/** Build the dispatcher for one route-table entry. */
function makeOp(row: OperationRow): OpFn {
  const { method, path, kind } = row;
  return function (params, extra, options) {
    const opts = ((kind === 1 ? options : extra) ?? {}) as RequestOptions;
    const query: RequestOptions & ExtraQuery =
      kind >= PEER_KIND ? { ...opts, [kind === VIP_KIND ? "gatewayVip" : "peer"]: extra as string } : opts;
    return this.request(method, path, params, query, kind === 1 ? extra : undefined);
  };
}

for (const row of OPERATIONS) {
  (OrchidClient.prototype as unknown as Record<string, OpFn>)[row.name] = makeOp(row);
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
