/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API
 * (`apisguru-apis-azure.com-network-virtualnetworkgateway-2018-12-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every attacker-controlled value (path segment, query value, header, JSON body)
 * passes through the hardening helpers in `./security` before it reaches `fetch`.
 */

import {
  InputRejectedError,
  assertSafeBaseUrl,
  assertSafeHeaderValue,
  assertSafeJsonPayload,
  assertSafePathParam,
  assertSafeQueryValue,
  redactSecrets,
  safeJsonParse,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const CONNECTIONS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections";
const CONNECTION = `${CONNECTIONS}/{virtualNetworkGatewayConnectionName}`;
const LOCAL_GATEWAYS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways";
const LOCAL_GATEWAY = `${LOCAL_GATEWAYS}/{localNetworkGatewayName}`;
const GATEWAYS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways";
const GATEWAY = `${GATEWAYS}/{virtualNetworkGatewayName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: CONNECTIONS, operationId: "VirtualNetworkGatewayConnections_List" },
  { method: "DELETE", path: CONNECTION, operationId: "VirtualNetworkGatewayConnections_Delete" },
  { method: "GET", path: CONNECTION, operationId: "VirtualNetworkGatewayConnections_Get" },
  { method: "PATCH", path: CONNECTION, operationId: "VirtualNetworkGatewayConnections_UpdateTags" },
  { method: "PUT", path: CONNECTION, operationId: "VirtualNetworkGatewayConnections_CreateOrUpdate" },
  { method: "GET", path: `${CONNECTION}/sharedkey`, operationId: "VirtualNetworkGatewayConnections_GetSharedKey" },
  { method: "PUT", path: `${CONNECTION}/sharedkey`, operationId: "VirtualNetworkGatewayConnections_SetSharedKey" },
  {
    method: "POST",
    path: `${CONNECTION}/sharedkey/reset`,
    operationId: "VirtualNetworkGatewayConnections_ResetSharedKey",
  },
  {
    method: "POST",
    path: `${CONNECTION}/vpndeviceconfigurationscript`,
    operationId: "VirtualNetworkGateways_VpnDeviceConfigurationScript",
  },
  { method: "GET", path: LOCAL_GATEWAYS, operationId: "LocalNetworkGateways_List" },
  { method: "DELETE", path: LOCAL_GATEWAY, operationId: "LocalNetworkGateways_Delete" },
  { method: "GET", path: LOCAL_GATEWAY, operationId: "LocalNetworkGateways_Get" },
  { method: "PATCH", path: LOCAL_GATEWAY, operationId: "LocalNetworkGateways_UpdateTags" },
  { method: "PUT", path: LOCAL_GATEWAY, operationId: "LocalNetworkGateways_CreateOrUpdate" },
  { method: "GET", path: GATEWAYS, operationId: "VirtualNetworkGateways_List" },
  { method: "DELETE", path: GATEWAY, operationId: "VirtualNetworkGateways_Delete" },
  { method: "GET", path: GATEWAY, operationId: "VirtualNetworkGateways_Get" },
  { method: "PATCH", path: GATEWAY, operationId: "VirtualNetworkGateways_UpdateTags" },
  { method: "PUT", path: GATEWAY, operationId: "VirtualNetworkGateways_CreateOrUpdate" },
  { method: "GET", path: `${GATEWAY}/connections`, operationId: "VirtualNetworkGateways_ListConnections" },
  {
    method: "POST",
    path: `${GATEWAY}/generatevpnclientpackage`,
    operationId: "VirtualNetworkGateways_Generatevpnclientpackage",
  },
  { method: "POST", path: `${GATEWAY}/generatevpnprofile`, operationId: "VirtualNetworkGateways_GenerateVpnProfile" },
  {
    method: "POST",
    path: `${GATEWAY}/getAdvertisedRoutes`,
    operationId: "VirtualNetworkGateways_GetAdvertisedRoutes",
  },
  { method: "POST", path: `${GATEWAY}/getBgpPeerStatus`, operationId: "VirtualNetworkGateways_GetBgpPeerStatus" },
  { method: "POST", path: `${GATEWAY}/getLearnedRoutes`, operationId: "VirtualNetworkGateways_GetLearnedRoutes" },
  {
    method: "POST",
    path: `${GATEWAY}/getvpnclientipsecparameters`,
    operationId: "VirtualNetworkGateways_GetVpnclientIpsecParameters",
  },
  {
    method: "POST",
    path: `${GATEWAY}/getvpnprofilepackageurl`,
    operationId: "VirtualNetworkGateways_GetVpnProfilePackageUrl",
  },
  { method: "POST", path: `${GATEWAY}/reset`, operationId: "VirtualNetworkGateways_Reset" },
  {
    method: "POST",
    path: `${GATEWAY}/resetvpnclientsharedkey`,
    operationId: "VirtualNetworkGateways_ResetVpnClientSharedKey",
  },
  {
    method: "POST",
    path: `${GATEWAY}/setvpnclientipsecparameters`,
    operationId: "VirtualNetworkGateways_SetVpnclientIpsecParameters",
  },
  { method: "POST", path: `${GATEWAY}/supportedvpndevices`, operationId: "VirtualNetworkGateways_SupportedVpnDevices" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameter values keyed by OpenAPI template name. */
export type PathParams = Readonly<Record<string, string>>;

/** Arbitrary JSON payload returned by an Azure resource endpoint. */
export type JsonObject = Record<string, unknown>;

/** Common Azure resource envelope. */
export interface AzureResource {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  etag?: string;
  tags?: Record<string, string>;
  properties?: JsonObject;
}

/** Azure paged list envelope. */
export interface ListResult<T> {
  value?: T[];
  nextLink?: string;
}

/** Virtual network gateway connection resource. */
export type VirtualNetworkGatewayConnection = AzureResource;

/** Local network gateway resource. */
export type LocalNetworkGateway = AzureResource;

/** Virtual network gateway resource. */
export type VirtualNetworkGateway = AzureResource;

/** Connection shared key payload. */
export interface ConnectionSharedKey {
  id?: string;
  value: string;
}

/** Connection reset shared key payload. */
export interface ConnectionResetSharedKey {
  keyLength: number;
}

/** Tags-only patch payload. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** VPN client package generation parameters. */
export interface VpnClientParameters {
  authenticationMethod?: "EAPTLS" | "EAPMSCHAPv2";
  clientRootCertificates?: string[];
  processorArchitecture?: "Amd64" | "X86";
  radiusServerAuthCertificate?: string;
}

/** IPSec parameters for a P2S client connection. */
export interface VpnClientIPsecParameters {
  saLifeTimeSeconds: number;
  saDataSizeKilobytes: number;
  ipsecEncryption: string;
  ipsecIntegrity: string;
  ikeEncryption: string;
  ikeIntegrity: string;
  dhGroup: string;
  pfsGroup: string;
}

/** VPN device configuration script parameters. */
export interface VpnDeviceScriptParameters {
  vendor?: string;
  deviceFamily?: string;
  firmwareVersion?: string;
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

/** BGP peer status list envelope. */
export interface BgpPeerStatusListResult {
  value?: BgpPeerStatus[];
}

/** Gateway route entry. */
export interface GatewayRoute {
  asPath?: string;
  localAddress?: string;
  network?: string;
  nextHop?: string;
  origin?: string;
  sourcePeer?: string;
  weight?: number;
}

/** Gateway route list envelope. */
export interface GatewayRouteListResult {
  value?: GatewayRoute[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription id used when a call does not supply one. */
  subscriptionId?: string;
  /** Azure AD bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Async token source; concurrent callers share exactly one in-flight refresh. */
  tokenProvider?: () => Promise<string>;
  /** `api-version` query value (default `2018-12-01`). */
  apiVersion?: string;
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
  signal?: AbortSignal;
}

/** Parameters accepted by the low-level {@link OrchidClient.request} helper. */
export interface RequestParams {
  path?: PathParams;
  query?: Record<string, QueryValue>;
  body?: unknown;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-12-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_METHOD = /[^A-Z]/;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function assertSafeMethod(method: string): string {
  const upper = method.toUpperCase();
  if (upper.length === 0 || UNSAFE_METHOD.test(upper)) {
    throw new InputRejectedError("Unsafe HTTP method");
  }
  return upper;
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return safeJsonParse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, redactSecrets(text));
    }
    return redactSecrets(text);
  }
}

function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(assertSafePathParam(key, value));
  });
}

/**
 * Typed client for the Azure Network Management API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const gateways = await client.virtualNetworkGatewaysList("sub", "rg1");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly token: string | undefined;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private cachedToken: string | undefined;
  private inFlightRefresh: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = assertSafeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.token = options.token === undefined ? undefined : assertSafeHeaderValue("Authorization", options.token);
    this.tokenProvider = options.tokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Subscription id supplied at construction time, if any. */
  get defaultSubscriptionId(): string | undefined {
    return this.subscriptionId;
  }

  private subscription(value: string | undefined): string {
    if (value !== undefined && value.length > 0) {
      return value;
    }
    return this.subscriptionId ?? "";
  }

  /**
   * Resolve the bearer token for one attempt. Concurrent callers share a single
   * in-flight refresh, so a token race cannot mint two tokens or leak an old one.
   */
  private async currentToken(): Promise<string | undefined> {
    if (this.tokenProvider === undefined) {
      return this.token;
    }
    if (this.cachedToken !== undefined) {
      return this.cachedToken;
    }
    if (this.inFlightRefresh === null) {
      this.inFlightRefresh = this.tokenProvider()
        .then((value) => {
          this.cachedToken = assertSafeHeaderValue("Authorization", value);
          return this.cachedToken;
        })
        .finally(() => {
          this.inFlightRefresh = null;
        });
    }
    return this.inFlightRefresh;
  }

  /** Drop the cached token so the next call performs exactly one refresh. */
  invalidateToken(): void {
    this.cachedToken = undefined;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams: PathParams = {}, query: Record<string, QueryValue> = {}): URL {
    const base = assertSafeBaseUrl(this.baseUrl);
    const filled = fillPath(path, pathParams);
    const relative = filled.startsWith("/") ? filled : `/${filled}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new InputRejectedError("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, assertSafeQueryValue(key, String(value)));
      }
    }
    return url;
  }

  /** Execute one OpenAPI operation by method and path template. */
  async request<T>(
    method: string,
    path: string,
    params: RequestParams = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const verb = assertSafeMethod(method);
    const url = this.buildUrl(path, params.path ?? {}, params.query ?? {});
    assertSafeJsonPayload(params.body);
    const body = params.body === undefined ? undefined : JSON.stringify(params.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(assertSafeHeaderValue(key, key), assertSafeHeaderValue(key, value));
        }
        headers.set("Accept", "application/json");
        const bearer = await this.currentToken();
        if (bearer !== undefined) {
          headers.set("Authorization", `Bearer ${assertSafeHeaderValue("Authorization", bearer)}`);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, { method: verb, headers, body, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${verb} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || error instanceof InputRejectedError) {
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
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${verb} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** Shared implementation for every generated operation method. */
  private async op<T>(
    method: string,
    template: string,
    params: Record<string, string>,
    extra: RequestParams,
    options: RequestOptions
  ): Promise<T> {
    const path: Record<string, string> = { ...params, subscriptionId: this.subscription(params.subscriptionId) };
    return this.request<T>(method, template, { ...extra, path }, options);
  }

  /** `GET /connections` — list gateway connections in a resource group. */
  virtualNetworkGatewayConnectionsList(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ListResult<VirtualNetworkGatewayConnection>> {
    return this.op("GET", CONNECTIONS, { subscriptionId, resourceGroupName }, {}, options);
  }

  /** `DELETE /connections/{name}` — delete a gateway connection. */
  virtualNetworkGatewayConnectionsDelete(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayConnectionName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.op(
      "DELETE",
      CONNECTION,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayConnectionName },
      {},
      options
    );
  }

  /** `GET /connections/{name}` — get one gateway connection. */
  virtualNetworkGatewayConnectionsGet(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayConnectionName: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.op(
      "GET",
      CONNECTION,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayConnectionName },
      {},
      options
    );
  }

  /** `PATCH /connections/{name}` — update connection tags. */
  virtualNetworkGatewayConnectionsUpdateTags(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayConnectionName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.op(
      "PATCH",
      CONNECTION,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayConnectionName },
      { body },
      options
    );
  }

  /** `PUT /connections/{name}` — create or replace a gateway connection. */
  virtualNetworkGatewayConnectionsCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayConnectionName: string,
    body: VirtualNetworkGatewayConnection,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.op(
      "PUT",
      CONNECTION,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayConnectionName },
      { body },
      options
    );
  }

  /** `GET /connections/{name}/sharedkey` — read the connection shared key. */
  virtualNetworkGatewayConnectionsGetSharedKey(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayConnectionName: string,
    options: RequestOptions = {}
  ): Promise<ConnectionSharedKey> {
    return this.op(
      "GET",
      `${CONNECTION}/sharedkey`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayConnectionName },
      {},
      options
    );
  }

  /** `PUT /connections/{name}/sharedkey` — set the connection shared key. */
  virtualNetworkGatewayConnectionsSetSharedKey(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayConnectionName: string,
    body: ConnectionSharedKey,
    options: RequestOptions = {}
  ): Promise<ConnectionSharedKey> {
    return this.op(
      "PUT",
      `${CONNECTION}/sharedkey`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayConnectionName },
      { body },
      options
    );
  }

  /** `POST /connections/{name}/sharedkey/reset` — reset the shared key. */
  virtualNetworkGatewayConnectionsResetSharedKey(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayConnectionName: string,
    body: ConnectionResetSharedKey,
    options: RequestOptions = {}
  ): Promise<ConnectionResetSharedKey> {
    return this.op(
      "POST",
      `${CONNECTION}/sharedkey/reset`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayConnectionName },
      { body },
      options
    );
  }

  /** `POST /connections/{name}/vpndeviceconfigurationscript` — XML device script. */
  virtualNetworkGatewaysVpnDeviceConfigurationScript(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayConnectionName: string,
    body: VpnDeviceScriptParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.op(
      "POST",
      `${CONNECTION}/vpndeviceconfigurationscript`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayConnectionName },
      { body },
      options
    );
  }

  /** `GET /localNetworkGateways` — list local network gateways. */
  localNetworkGatewaysList(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ListResult<LocalNetworkGateway>> {
    return this.op("GET", LOCAL_GATEWAYS, { subscriptionId, resourceGroupName }, {}, options);
  }

  /** `DELETE /localNetworkGateways/{name}` — delete a local network gateway. */
  localNetworkGatewaysDelete(
    subscriptionId: string,
    resourceGroupName: string,
    localNetworkGatewayName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.op(
      "DELETE",
      LOCAL_GATEWAY,
      { subscriptionId, resourceGroupName, localNetworkGatewayName },
      {},
      options
    );
  }

  /** `GET /localNetworkGateways/{name}` — get a local network gateway. */
  localNetworkGatewaysGet(
    subscriptionId: string,
    resourceGroupName: string,
    localNetworkGatewayName: string,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGateway> {
    return this.op("GET", LOCAL_GATEWAY, { subscriptionId, resourceGroupName, localNetworkGatewayName }, {}, options);
  }

  /** `PATCH /localNetworkGateways/{name}` — update local gateway tags. */
  localNetworkGatewaysUpdateTags(
    subscriptionId: string,
    resourceGroupName: string,
    localNetworkGatewayName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGateway> {
    return this.op(
      "PATCH",
      LOCAL_GATEWAY,
      { subscriptionId, resourceGroupName, localNetworkGatewayName },
      { body },
      options
    );
  }

  /** `PUT /localNetworkGateways/{name}` — create or replace a local gateway. */
  localNetworkGatewaysCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    localNetworkGatewayName: string,
    body: LocalNetworkGateway,
    options: RequestOptions = {}
  ): Promise<LocalNetworkGateway> {
    return this.op(
      "PUT",
      LOCAL_GATEWAY,
      { subscriptionId, resourceGroupName, localNetworkGatewayName },
      { body },
      options
    );
  }

  /** `GET /virtualNetworkGateways` — list virtual network gateways. */
  virtualNetworkGatewaysList(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ListResult<VirtualNetworkGateway>> {
    return this.op("GET", GATEWAYS, { subscriptionId, resourceGroupName }, {}, options);
  }

  /** `DELETE /virtualNetworkGateways/{name}` — delete a virtual network gateway. */
  virtualNetworkGatewaysDelete(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.op(
      "DELETE",
      GATEWAY,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      {},
      options
    );
  }

  /** `GET /virtualNetworkGateways/{name}` — get a virtual network gateway. */
  virtualNetworkGatewaysGet(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.op("GET", GATEWAY, { subscriptionId, resourceGroupName, virtualNetworkGatewayName }, {}, options);
  }

  /** `PATCH /virtualNetworkGateways/{name}` — update gateway tags. */
  virtualNetworkGatewaysUpdateTags(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.op(
      "PATCH",
      GATEWAY,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      { body },
      options
    );
  }

  /** `PUT /virtualNetworkGateways/{name}` — create or replace a gateway. */
  virtualNetworkGatewaysCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    body: VirtualNetworkGateway,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.op(
      "PUT",
      GATEWAY,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      { body },
      options
    );
  }

  /** `GET /virtualNetworkGateways/{name}/connections` — list gateway connections. */
  virtualNetworkGatewaysListConnections(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    options: RequestOptions = {}
  ): Promise<ListResult<VirtualNetworkGatewayConnection>> {
    return this.op(
      "GET",
      `${GATEWAY}/connections`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      {},
      options
    );
  }

  /** `POST /virtualNetworkGateways/{name}/generatevpnclientpackage`. */
  virtualNetworkGatewaysGeneratevpnclientpackage(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    body: VpnClientParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.op(
      "POST",
      `${GATEWAY}/generatevpnclientpackage`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      { body },
      options
    );
  }

  /** `POST /virtualNetworkGateways/{name}/generatevpnprofile`. */
  virtualNetworkGatewaysGenerateVpnProfile(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    body: VpnClientParameters,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.op(
      "POST",
      `${GATEWAY}/generatevpnprofile`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      { body },
      options
    );
  }

  /** `POST /virtualNetworkGateways/{name}/getAdvertisedRoutes` — routes advertised to a peer. */
  virtualNetworkGatewaysGetAdvertisedRoutes(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    peer: string,
    options: RequestOptions = {}
  ): Promise<GatewayRouteListResult> {
    return this.op(
      "POST",
      `${GATEWAY}/getAdvertisedRoutes`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      { query: { peer } },
      options
    );
  }

  /** `POST /virtualNetworkGateways/{name}/getBgpPeerStatus` — BGP peer statuses. */
  virtualNetworkGatewaysGetBgpPeerStatus(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    peer?: string,
    options: RequestOptions = {}
  ): Promise<BgpPeerStatusListResult> {
    return this.op(
      "POST",
      `${GATEWAY}/getBgpPeerStatus`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      { query: { peer } },
      options
    );
  }

  /** `POST /virtualNetworkGateways/{name}/getLearnedRoutes` — learned routes. */
  virtualNetworkGatewaysGetLearnedRoutes(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    options: RequestOptions = {}
  ): Promise<GatewayRouteListResult> {
    return this.op(
      "POST",
      `${GATEWAY}/getLearnedRoutes`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      {},
      options
    );
  }

  /** `POST /virtualNetworkGateways/{name}/getvpnclientipsecparameters`. */
  virtualNetworkGatewaysGetVpnclientIpsecParameters(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    options: RequestOptions = {}
  ): Promise<VpnClientIPsecParameters> {
    return this.op(
      "POST",
      `${GATEWAY}/getvpnclientipsecparameters`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      {},
      options
    );
  }

  /** `POST /virtualNetworkGateways/{name}/getvpnprofilepackageurl`. */
  virtualNetworkGatewaysGetVpnProfilePackageUrl(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.op(
      "POST",
      `${GATEWAY}/getvpnprofilepackageurl`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      {},
      options
    );
  }

  /** `POST /virtualNetworkGateways/{name}/reset` — reset the primary gateway. */
  virtualNetworkGatewaysReset(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    gatewayVip?: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkGateway> {
    return this.op(
      "POST",
      `${GATEWAY}/reset`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      { query: { gatewayVip } },
      options
    );
  }

  /** `POST /virtualNetworkGateways/{name}/resetvpnclientsharedkey`. */
  virtualNetworkGatewaysResetVpnClientSharedKey(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.op(
      "POST",
      `${GATEWAY}/resetvpnclientsharedkey`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      {},
      options
    );
  }

  /** `POST /virtualNetworkGateways/{name}/setvpnclientipsecparameters`. */
  virtualNetworkGatewaysSetVpnclientIpsecParameters(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    body: VpnClientIPsecParameters,
    options: RequestOptions = {}
  ): Promise<VpnClientIPsecParameters> {
    return this.op(
      "POST",
      `${GATEWAY}/setvpnclientipsecparameters`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      { body },
      options
    );
  }

  /** `POST /virtualNetworkGateways/{name}/supportedvpndevices` — supported VPN devices XML. */
  virtualNetworkGatewaysSupportedVpnDevices(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkGatewayName: string,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.op(
      "POST",
      `${GATEWAY}/supportedvpndevices`,
      { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
      {},
      options
    );
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
