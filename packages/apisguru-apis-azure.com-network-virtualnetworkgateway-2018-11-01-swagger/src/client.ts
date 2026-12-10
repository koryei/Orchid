/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API
 * (2018-11-01) virtual network gateway surface.
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */
import type {
  AzureErrorBody,
  BgpPeerStatusListResult,
  ConnectionResetSharedKey,
  ConnectionSharedKey,
  GatewayRouteListResult,
  LocalNetworkGateway,
  LocalNetworkGatewayListResult,
  TagsObject,
  VirtualNetworkGateway,
  VirtualNetworkGatewayConnection,
  VirtualNetworkGatewayConnectionListResult,
  VirtualNetworkGatewayListConnectionsResult,
  VirtualNetworkGatewayListResult,
  VpnClientIPsecParameters,
  VpnClientParameters,
  VpnDeviceScriptParameters,
} from "./types";

/** Default API origin (Azure Resource Manager). */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Default Azure API version for this SDK surface. */
export const DEFAULT_API_VERSION = "2018-11-01";

/** A single OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A bearer token, or a (possibly async) provider for one. */
export type AuthToken = string | (() => string | Promise<string>);

/** Configuration for {@link NetworkClient}. */
export interface NetworkClientConfig {
  /** API origin, defaults to {@link DEFAULT_BASE_URL}. */
  baseUrl?: string;
  /** Azure AD bearer token or a provider function invoked per request. */
  token?: AuthToken;
  /** Default `api-version` query value. */
  apiVersion?: string;
  /** Default subscription id used when a call omits it. */
  subscriptionId?: string;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-request timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/5xx/network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  baseDelayMs?: number;
}

/** Per-call overrides. */
export interface RequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
  timeoutMs?: number;
  /** Extra query parameters appended to the request URL. */
  query?: Record<string, string | number | boolean | undefined>;
}

/** Resource-group scoped path parameters. */
export interface ScopeParams {
  /** Overrides the client-level subscription id. */
  subscriptionId?: string;
  resourceGroupName: string;
}

/** Scope plus a single named child resource. */
export interface NamedScopeParams extends ScopeParams {
  name: string;
}

/** Error thrown for non-2xx responses and malformed payloads. */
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

const NET = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";
const CONNECTIONS = `${NET}/connections`;
const CONNECTION = `${CONNECTIONS}/{virtualNetworkGatewayConnectionName}`;
const LOCAL_GATEWAYS = `${NET}/localNetworkGateways`;
const LOCAL_GATEWAY = `${LOCAL_GATEWAYS}/{localNetworkGatewayName}`;
const GATEWAYS = `${NET}/virtualNetworkGateways`;
const GATEWAY = `${GATEWAYS}/{virtualNetworkGatewayName}`;

function ep(method: string, path: string, operationId: string): EndpointSpec {
  return { method, path, operationId };
}

const EP_CONNECTIONS_LIST = ep("GET", CONNECTIONS, "VirtualNetworkGatewayConnections_List");
const EP_CONNECTIONS_DELETE = ep("DELETE", CONNECTION, "VirtualNetworkGatewayConnections_Delete");
const EP_CONNECTIONS_GET = ep("GET", CONNECTION, "VirtualNetworkGatewayConnections_Get");
const EP_CONNECTIONS_PATCH = ep("PATCH", CONNECTION, "VirtualNetworkGatewayConnections_UpdateTags");
const EP_CONNECTIONS_PUT = ep("PUT", CONNECTION, "VirtualNetworkGatewayConnections_CreateOrUpdate");
const EP_CONNECTIONS_SHARED_KEY_GET = ep(
  "GET",
  `${CONNECTION}/sharedkey`,
  "VirtualNetworkGatewayConnections_GetSharedKey",
);
const EP_CONNECTIONS_SHARED_KEY_PUT = ep(
  "PUT",
  `${CONNECTION}/sharedkey`,
  "VirtualNetworkGatewayConnections_SetSharedKey",
);
const EP_CONNECTIONS_SHARED_KEY_RESET = ep(
  "POST",
  `${CONNECTION}/sharedkey/reset`,
  "VirtualNetworkGatewayConnections_ResetSharedKey",
);
const EP_VPN_DEVICE_SCRIPT = ep(
  "POST",
  `${CONNECTION}/vpndeviceconfigurationscript`,
  "VirtualNetworkGateways_VpnDeviceConfigurationScript",
);
const EP_LOCAL_LIST = ep("GET", LOCAL_GATEWAYS, "LocalNetworkGateways_List");
const EP_LOCAL_DELETE = ep("DELETE", LOCAL_GATEWAY, "LocalNetworkGateways_Delete");
const EP_LOCAL_GET = ep("GET", LOCAL_GATEWAY, "LocalNetworkGateways_Get");
const EP_LOCAL_PATCH = ep("PATCH", LOCAL_GATEWAY, "LocalNetworkGateways_UpdateTags");
const EP_LOCAL_PUT = ep("PUT", LOCAL_GATEWAY, "LocalNetworkGateways_CreateOrUpdate");
const EP_GATEWAYS_LIST = ep("GET", GATEWAYS, "VirtualNetworkGateways_List");
const EP_GATEWAYS_DELETE = ep("DELETE", GATEWAY, "VirtualNetworkGateways_Delete");
const EP_GATEWAYS_GET = ep("GET", GATEWAY, "VirtualNetworkGateways_Get");
const EP_GATEWAYS_PATCH = ep("PATCH", GATEWAY, "VirtualNetworkGateways_UpdateTags");
const EP_GATEWAYS_PUT = ep("PUT", GATEWAY, "VirtualNetworkGateways_CreateOrUpdate");
const EP_GATEWAYS_CONNECTIONS = ep("GET", `${GATEWAY}/connections`, "VirtualNetworkGateways_ListConnections");
const EP_GENERATE_CLIENT_PACKAGE = ep(
  "POST",
  `${GATEWAY}/generatevpnclientpackage`,
  "VirtualNetworkGateways_Generatevpnclientpackage",
);
const EP_GENERATE_PROFILE = ep(
  "POST",
  `${GATEWAY}/generatevpnprofile`,
  "VirtualNetworkGateways_GenerateVpnProfile",
);
const EP_ADVERTISED_ROUTES = ep(
  "POST",
  `${GATEWAY}/getAdvertisedRoutes`,
  "VirtualNetworkGateways_GetAdvertisedRoutes",
);
const EP_BGP_PEER_STATUS = ep("POST", `${GATEWAY}/getBgpPeerStatus`, "VirtualNetworkGateways_GetBgpPeerStatus");
const EP_LEARNED_ROUTES = ep("POST", `${GATEWAY}/getLearnedRoutes`, "VirtualNetworkGateways_GetLearnedRoutes");
const EP_IPSEC_GET = ep(
  "POST",
  `${GATEWAY}/getvpnclientipsecparameters`,
  "VirtualNetworkGateways_GetVpnclientIpsecParameters",
);
const EP_PROFILE_PACKAGE_URL = ep(
  "POST",
  `${GATEWAY}/getvpnprofilepackageurl`,
  "VirtualNetworkGateways_GetVpnProfilePackageUrl",
);
const EP_GATEWAY_RESET = ep("POST", `${GATEWAY}/reset`, "VirtualNetworkGateways_Reset");
const EP_RESET_VPN_SHARED_KEY = ep(
  "POST",
  `${GATEWAY}/resetvpnclientsharedkey`,
  "VirtualNetworkGateways_ResetVpnClientSharedKey",
);
const EP_IPSEC_SET = ep(
  "POST",
  `${GATEWAY}/setvpnclientipsecparameters`,
  "VirtualNetworkGateways_SetVpnclientIpsecParameters",
);
const EP_SUPPORTED_DEVICES = ep(
  "POST",
  `${GATEWAY}/supportedvpndevices`,
  "VirtualNetworkGateways_SupportedVpnDevices",
);

/** Manifest of every OpenAPI operation implemented by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  EP_CONNECTIONS_LIST,
  EP_CONNECTIONS_DELETE,
  EP_CONNECTIONS_GET,
  EP_CONNECTIONS_PATCH,
  EP_CONNECTIONS_PUT,
  EP_CONNECTIONS_SHARED_KEY_GET,
  EP_CONNECTIONS_SHARED_KEY_PUT,
  EP_CONNECTIONS_SHARED_KEY_RESET,
  EP_VPN_DEVICE_SCRIPT,
  EP_LOCAL_LIST,
  EP_LOCAL_DELETE,
  EP_LOCAL_GET,
  EP_LOCAL_PATCH,
  EP_LOCAL_PUT,
  EP_GATEWAYS_LIST,
  EP_GATEWAYS_DELETE,
  EP_GATEWAYS_GET,
  EP_GATEWAYS_PATCH,
  EP_GATEWAYS_PUT,
  EP_GATEWAYS_CONNECTIONS,
  EP_GENERATE_CLIENT_PACKAGE,
  EP_GENERATE_PROFILE,
  EP_ADVERTISED_ROUTES,
  EP_BGP_PEER_STATUS,
  EP_LEARNED_ROUTES,
  EP_IPSEC_GET,
  EP_PROFILE_PACKAGE_URL,
  EP_GATEWAY_RESET,
  EP_RESET_VPN_SHARED_KEY,
  EP_IPSEC_SET,
  EP_SUPPORTED_DEVICES,
];

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function extractErrorMessage(body: unknown): string | undefined {
  if (body && typeof body === "object") {
    const error = (body as AzureErrorBody).error;
    if (error && typeof error.message === "string" && error.message.length > 0) {
      return error.message;
    }
  }
  return undefined;
}

/** Client for the Azure virtual network gateway API surface. */
export class NetworkClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly config: NetworkClientConfig;

  constructor(config: NetworkClientConfig = {}) {
    this.config = config;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiVersion = config.apiVersion ?? DEFAULT_API_VERSION;
  }

  private async authHeader(): Promise<string | undefined> {
    const token = this.config.token;
    if (!token) return undefined;
    const value = typeof token === "function" ? await token() : token;
    return value.length > 0 ? `Bearer ${value}` : undefined;
  }

  private resolvePath(
    endpoint: EndpointSpec,
    params: Record<string, string | number | boolean | undefined>,
  ): string {
    return endpoint.path.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeSegment(value);
    });
  }

  private buildUrl(
    endpoint: EndpointSpec,
    params: Record<string, string | number | boolean | undefined>,
    query?: Record<string, string | number | boolean | undefined>,
  ): string {
    const origin = new URL(this.baseUrl);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const url = new URL(`${this.baseUrl}${this.resolvePath(endpoint, params)}`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  /** Execute a single OpenAPI operation with retry, timeout and JSON handling. */
  async request<T>(
    endpoint: EndpointSpec,
    options: RequestOptions & {
      body?: unknown;
      pathParams?: Record<string, string | number | boolean | undefined>;
    } = {},
  ): Promise<T> {
    const fetchFn = this.config.fetch ?? globalThis.fetch;
    const maxRetries = this.config.maxRetries ?? 2;
    const baseDelayMs = this.config.baseDelayMs ?? 100;
    const timeoutMs = options.timeoutMs ?? this.config.timeoutMs ?? 30_000;
    const url = this.buildUrl(endpoint, options.pathParams ?? {}, options.query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);

    for (let attempt = 0; ; attempt += 1) {
      const headers = new Headers({ Accept: "application/json" });
      for (const [key, value] of Object.entries(this.config.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const auth = await this.authHeader();
      if (auth) headers.set("Authorization", sanitizeHeaderValue(auth));
      if (payload !== undefined) headers.set("Content-Type", "application/json");

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const onAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", onAbort, { once: true });

      try {
        const response = await fetchFn(url, {
          method: endpoint.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 5_000) : baseDelayMs * (attempt + 1);
          await sleep(delay);
          continue;
        }
        const message = extractErrorMessage(parsed) ?? `HTTP ${response.status}`;
        throw new ApiError(message, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError && !RETRYABLE_STATUS.has(error.status) && error.status < 500) {
          throw error;
        }
        if (attempt >= maxRetries) {
          throw error;
        }
        await sleep(baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
      }
    }
  }

  private scope(params: ScopeParams): Record<string, string | undefined> {
    return {
      subscriptionId: params.subscriptionId ?? this.config.subscriptionId,
      resourceGroupName: params.resourceGroupName,
    };
  }

  private named(params: NamedScopeParams, key: string): Record<string, string | undefined> {
    return { ...this.scope(params), [key]: params.name };
  }

  /** Gets all virtual network gateway connections in a resource group. */
  listConnections(
    params: ScopeParams,
    options?: RequestOptions,
  ): Promise<VirtualNetworkGatewayConnectionListResult> {
    return this.request(EP_CONNECTIONS_LIST, { ...options, pathParams: this.scope(params) });
  }

  /** Deletes the specified virtual network gateway connection. */
  deleteConnection(params: NamedScopeParams, options?: RequestOptions): Promise<void> {
    return this.request(EP_CONNECTIONS_DELETE, {
      ...options,
      pathParams: this.named(params, "virtualNetworkGatewayConnectionName"),
    });
  }

  /** Gets the specified virtual network gateway connection. */
  getConnection(params: NamedScopeParams, options?: RequestOptions): Promise<VirtualNetworkGatewayConnection> {
    return this.request(EP_CONNECTIONS_GET, {
      ...options,
      pathParams: this.named(params, "virtualNetworkGatewayConnectionName"),
    });
  }

  /** Updates a virtual network gateway connection tags. */
  updateConnectionTags(
    params: NamedScopeParams,
    body: TagsObject,
    options?: RequestOptions,
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.request(EP_CONNECTIONS_PATCH, {
      ...options,
      body,
      pathParams: this.named(params, "virtualNetworkGatewayConnectionName"),
    });
  }

  /** Creates or updates a virtual network gateway connection. */
  createOrUpdateConnection(
    params: NamedScopeParams,
    body: VirtualNetworkGatewayConnection,
    options?: RequestOptions,
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.request(EP_CONNECTIONS_PUT, {
      ...options,
      body,
      pathParams: this.named(params, "virtualNetworkGatewayConnectionName"),
    });
  }

  /** Gets the shared key of a virtual network gateway connection. */
  getConnectionSharedKey(params: NamedScopeParams, options?: RequestOptions): Promise<ConnectionSharedKey> {
    return this.request(EP_CONNECTIONS_SHARED_KEY_GET, {
      ...options,
      pathParams: this.named(params, "virtualNetworkGatewayConnectionName"),
    });
  }

  /** Sets the shared key of a virtual network gateway connection. */
  setConnectionSharedKey(
    params: NamedScopeParams,
    body: ConnectionSharedKey,
    options?: RequestOptions,
  ): Promise<ConnectionSharedKey> {
    return this.request(EP_CONNECTIONS_SHARED_KEY_PUT, {
      ...options,
      body,
      pathParams: this.named(params, "virtualNetworkGatewayConnectionName"),
    });
  }

  /** Resets the shared key of a virtual network gateway connection. */
  resetConnectionSharedKey(
    params: NamedScopeParams,
    body: ConnectionResetSharedKey,
    options?: RequestOptions,
  ): Promise<ConnectionResetSharedKey> {
    return this.request(EP_CONNECTIONS_SHARED_KEY_RESET, {
      ...options,
      body,
      pathParams: this.named(params, "virtualNetworkGatewayConnectionName"),
    });
  }

  /** Gets an XML representation of the VPN device configuration script. */
  vpnDeviceConfigurationScript(
    params: NamedScopeParams,
    body: VpnDeviceScriptParameters,
    options?: RequestOptions,
  ): Promise<string> {
    return this.request(EP_VPN_DEVICE_SCRIPT, {
      ...options,
      body,
      pathParams: this.named(params, "virtualNetworkGatewayConnectionName"),
    });
  }

  /** Gets all local network gateways in a resource group. */
  listLocalNetworkGateways(
    params: ScopeParams,
    options?: RequestOptions,
  ): Promise<LocalNetworkGatewayListResult> {
    return this.request(EP_LOCAL_LIST, { ...options, pathParams: this.scope(params) });
  }

  /** Deletes the specified local network gateway. */
  deleteLocalNetworkGateway(params: NamedScopeParams, options?: RequestOptions): Promise<void> {
    return this.request(EP_LOCAL_DELETE, {
      ...options,
      pathParams: this.named(params, "localNetworkGatewayName"),
    });
  }

  /** Gets the specified local network gateway. */
  getLocalNetworkGateway(params: NamedScopeParams, options?: RequestOptions): Promise<LocalNetworkGateway> {
    return this.request(EP_LOCAL_GET, {
      ...options,
      pathParams: this.named(params, "localNetworkGatewayName"),
    });
  }

  /** Updates a local network gateway tags. */
  updateLocalNetworkGatewayTags(
    params: NamedScopeParams,
    body: TagsObject,
    options?: RequestOptions,
  ): Promise<LocalNetworkGateway> {
    return this.request(EP_LOCAL_PATCH, {
      ...options,
      body,
      pathParams: this.named(params, "localNetworkGatewayName"),
    });
  }

  /** Creates or updates a local network gateway. */
  createOrUpdateLocalNetworkGateway(
    params: NamedScopeParams,
    body: LocalNetworkGateway,
    options?: RequestOptions,
  ): Promise<LocalNetworkGateway> {
    return this.request(EP_LOCAL_PUT, {
      ...options,
      body,
      pathParams: this.named(params, "localNetworkGatewayName"),
    });
  }

  /** Gets all virtual network gateways in a resource group. */
  listVirtualNetworkGateways(
    params: ScopeParams,
    options?: RequestOptions,
  ): Promise<VirtualNetworkGatewayListResult> {
    return this.request(EP_GATEWAYS_LIST, { ...options, pathParams: this.scope(params) });
  }

  /** Deletes the specified virtual network gateway. */
  deleteVirtualNetworkGateway(params: NamedScopeParams, options?: RequestOptions): Promise<void> {
    return this.request(EP_GATEWAYS_DELETE, {
      ...options,
      pathParams: this.named(params, "virtualNetworkGatewayName"),
    });
  }

  /** Gets the specified virtual network gateway. */
  getVirtualNetworkGateway(params: NamedScopeParams, options?: RequestOptions): Promise<VirtualNetworkGateway> {
    return this.request(EP_GATEWAYS_GET, {
      ...options,
      pathParams: this.named(params, "virtualNetworkGatewayName"),
    });
  }

  /** Updates a virtual network gateway tags. */
  updateVirtualNetworkGatewayTags(
    params: NamedScopeParams,
    body: TagsObject,
    options?: RequestOptions,
  ): Promise<VirtualNetworkGateway> {
    return this.request(EP_GATEWAYS_PATCH, {
      ...options,
      body,
      pathParams: this.named(params, "virtualNetworkGatewayName"),
    });
  }

  /** Creates or updates a virtual network gateway. */
  createOrUpdateVirtualNetworkGateway(
    params: NamedScopeParams,
    body: VirtualNetworkGateway,
    options?: RequestOptions,
  ): Promise<VirtualNetworkGateway> {
    return this.request(EP_GATEWAYS_PUT, {
      ...options,
      body,
      pathParams: this.named(params, "virtualNetworkGatewayName"),
    });
  }

  /** Gets all the connections in a virtual network gateway. */
  listGatewayConnections(
    params: NamedScopeParams,
    options?: RequestOptions,
  ): Promise<VirtualNetworkGatewayListConnectionsResult> {
    return this.request(EP_GATEWAYS_CONNECTIONS, {
      ...options,
      pathParams: this.named(params, "virtualNetworkGatewayName"),
    });
  }

  /** Generates a VPN client package for a P2S client of the gateway. */
  generateVpnClientPackage(
    params: NamedScopeParams,
    body: VpnClientParameters,
    options?: RequestOptions,
  ): Promise<string> {
    return this.request(EP_GENERATE_CLIENT_PACKAGE, {
      ...options,
      body,
      pathParams: this.named(params, "virtualNetworkGatewayName"),
    });
  }

  /** Generates a VPN profile for a P2S client of the gateway. */
  generateVpnProfile(params: NamedScopeParams, body: VpnClientParameters, options?: RequestOptions): Promise<string> {
    return this.request(EP_GENERATE_PROFILE, {
      ...options,
      body,
      pathParams: this.named(params, "virtualNetworkGatewayName"),
    });
  }

  /** Retrieves routes the gateway is advertising to the specified peer. */
  getAdvertisedRoutes(
    params: NamedScopeParams,
    query: { peer: string },
    options?: RequestOptions,
  ): Promise<GatewayRouteListResult> {
    return this.request(EP_ADVERTISED_ROUTES, {
      ...options,
      query: { ...options?.query, ...query },
      pathParams: this.named(params, "virtualNetworkGatewayName"),
    });
  }

  /** Retrieves the status of all BGP peers. */
  getBgpPeerStatus(
    params: NamedScopeParams,
    query: { peer?: string } = {},
    options?: RequestOptions,
  ): Promise<BgpPeerStatusListResult> {
    return this.request(EP_BGP_PEER_STATUS, {
      ...options,
      query: { ...options?.query, ...query },
      pathParams: this.named(params, "virtualNetworkGatewayName"),
    });
  }

  /** Retrieves routes the gateway has learned, including BGP routes. */
  getLearnedRoutes(params: NamedScopeParams, options?: RequestOptions): Promise<GatewayRouteListResult> {
    return this.request(EP_LEARNED_ROUTES, {
      ...options,
      pathParams: this.named(params, "virtualNetworkGatewayName"),
    });
  }

  /** Retrieves the VPN client IPsec policy of the gateway. */
  getVpnClientIpsecParameters(
    params: NamedScopeParams,
    options?: RequestOptions,
  ): Promise<VpnClientIPsecParameters> {
    return this.request(EP_IPSEC_GET, {
      ...options,
      pathParams: this.named(params, "virtualNetworkGatewayName"),
    });
  }

  /** Gets a pre-generated VPN profile package URL for a P2S client. */
  getVpnProfilePackageUrl(params: NamedScopeParams, options?: RequestOptions): Promise<string> {
    return this.request(EP_PROFILE_PACKAGE_URL, {
      ...options,
      pathParams: this.named(params, "virtualNetworkGatewayName"),
    });
  }

  /** Resets the primary of the virtual network gateway. */
  resetVirtualNetworkGateway(
    params: NamedScopeParams,
    query: { gatewayVip?: string } = {},
    options?: RequestOptions,
  ): Promise<VirtualNetworkGateway> {
    return this.request(EP_GATEWAY_RESET, {
      ...options,
      query: { ...options?.query, ...query },
      pathParams: this.named(params, "virtualNetworkGatewayName"),
    });
  }

  /** Resets the VPN client shared key of the gateway. */
  resetVpnClientSharedKey(params: NamedScopeParams, options?: RequestOptions): Promise<void> {
    return this.request(EP_RESET_VPN_SHARED_KEY, {
      ...options,
      pathParams: this.named(params, "virtualNetworkGatewayName"),
    });
  }

  /** Sets the VPN client IPsec policy of the gateway. */
  setVpnClientIpsecParameters(
    params: NamedScopeParams,
    body: VpnClientIPsecParameters,
    options?: RequestOptions,
  ): Promise<VpnClientIPsecParameters> {
    return this.request(EP_IPSEC_SET, {
      ...options,
      body,
      pathParams: this.named(params, "virtualNetworkGatewayName"),
    });
  }

  /** Gets an XML representation of the supported VPN devices. */
  supportedVpnDevices(params: NamedScopeParams, options?: RequestOptions): Promise<string> {
    return this.request(EP_SUPPORTED_DEVICES, {
      ...options,
      pathParams: this.named(params, "virtualNetworkGatewayName"),
    });
  }
}

/** Create a {@link NetworkClient}. */
export function createClient(config: NetworkClientConfig = {}): NetworkClient {
  return new NetworkClient(config);
}
