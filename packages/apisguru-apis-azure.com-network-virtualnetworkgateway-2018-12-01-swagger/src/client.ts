/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API.
 *
 * Every operation is one compact row of {@link ROWS}: `"METHOD /path OperationId [extra]"`.
 * {@link SDK_ENDPOINTS} and the client's operation methods are both generated from
 * that table, so adding an endpoint costs one short string instead of a method body.
 * Only Web Standards are used: `fetch`, `URL`, `Headers` and `AbortController`.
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

/** One parsed row of {@link ROWS}. */
type Row = readonly [method: string, suffix: string, operationId: string, extra?: string];

/** Common prefix shared by every path of this API. */
const BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";

/**
 * The whole API surface. Fields: method, path suffix, operationId, optional extra
 * argument (`b` = JSON body, `peer` / `gatewayVip` = query parameter).
 */
const ROWS: readonly string[] = [
  "GET /connections VirtualNetworkGatewayConnections_List",
  "DELETE /connections/{virtualNetworkGatewayConnectionName} VirtualNetworkGatewayConnections_Delete",
  "GET /connections/{virtualNetworkGatewayConnectionName} VirtualNetworkGatewayConnections_Get",
  "PATCH /connections/{virtualNetworkGatewayConnectionName} VirtualNetworkGatewayConnections_UpdateTags b",
  "PUT /connections/{virtualNetworkGatewayConnectionName} VirtualNetworkGatewayConnections_CreateOrUpdate b",
  "GET /connections/{virtualNetworkGatewayConnectionName}/sharedkey VirtualNetworkGatewayConnections_GetSharedKey",
  "PUT /connections/{virtualNetworkGatewayConnectionName}/sharedkey VirtualNetworkGatewayConnections_SetSharedKey b",
  "POST /connections/{virtualNetworkGatewayConnectionName}/sharedkey/reset VirtualNetworkGatewayConnections_ResetSharedKey b",
  "POST /connections/{virtualNetworkGatewayConnectionName}/vpndeviceconfigurationscript VirtualNetworkGateways_VpnDeviceConfigurationScript b",
  "GET /localNetworkGateways LocalNetworkGateways_List",
  "DELETE /localNetworkGateways/{localNetworkGatewayName} LocalNetworkGateways_Delete",
  "GET /localNetworkGateways/{localNetworkGatewayName} LocalNetworkGateways_Get",
  "PATCH /localNetworkGateways/{localNetworkGatewayName} LocalNetworkGateways_UpdateTags b",
  "PUT /localNetworkGateways/{localNetworkGatewayName} LocalNetworkGateways_CreateOrUpdate b",
  "GET /virtualNetworkGateways VirtualNetworkGateways_List",
  "DELETE /virtualNetworkGateways/{virtualNetworkGatewayName} VirtualNetworkGateways_Delete",
  "GET /virtualNetworkGateways/{virtualNetworkGatewayName} VirtualNetworkGateways_Get",
  "PATCH /virtualNetworkGateways/{virtualNetworkGatewayName} VirtualNetworkGateways_UpdateTags b",
  "PUT /virtualNetworkGateways/{virtualNetworkGatewayName} VirtualNetworkGateways_CreateOrUpdate b",
  "GET /virtualNetworkGateways/{virtualNetworkGatewayName}/connections VirtualNetworkGateways_ListConnections",
  "POST /virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnclientpackage VirtualNetworkGateways_Generatevpnclientpackage b",
  "POST /virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnprofile VirtualNetworkGateways_GenerateVpnProfile b",
  "POST /virtualNetworkGateways/{virtualNetworkGatewayName}/getAdvertisedRoutes VirtualNetworkGateways_GetAdvertisedRoutes peer",
  "POST /virtualNetworkGateways/{virtualNetworkGatewayName}/getBgpPeerStatus VirtualNetworkGateways_GetBgpPeerStatus peer",
  "POST /virtualNetworkGateways/{virtualNetworkGatewayName}/getLearnedRoutes VirtualNetworkGateways_GetLearnedRoutes",
  "POST /virtualNetworkGateways/{virtualNetworkGatewayName}/getvpnclientipsecparameters VirtualNetworkGateways_GetVpnclientIpsecParameters",
  "POST /virtualNetworkGateways/{virtualNetworkGatewayName}/getvpnprofilepackageurl VirtualNetworkGateways_GetVpnProfilePackageUrl",
  "POST /virtualNetworkGateways/{virtualNetworkGatewayName}/reset VirtualNetworkGateways_Reset gatewayVip",
  "POST /virtualNetworkGateways/{virtualNetworkGatewayName}/resetvpnclientsharedkey VirtualNetworkGateways_ResetVpnClientSharedKey",
  "POST /virtualNetworkGateways/{virtualNetworkGatewayName}/setvpnclientipsecparameters VirtualNetworkGateways_SetVpnclientIpsecParameters b",
  "POST /virtualNetworkGateways/{virtualNetworkGatewayName}/supportedvpndevices VirtualNetworkGateways_SupportedVpnDevices",
];

function parseRow(row: string): Row {
  return row.split(" ") as unknown as Row;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map((row) => {
  const [method, suffix, operationId] = parseRow(row);
  return { method, path: BASE + suffix, operationId };
});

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
const PARAM = /\{([^}]+)\}/g;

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
  return template.replace(PARAM, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(assertSafePathParam(key, value));
  });
}

/** `VirtualNetworkGateways_Get` becomes `virtualNetworkGatewaysGet`. */
function methodName(operationId: string): string {
  const cut = operationId.indexOf("_");
  const head = operationId.slice(0, cut);
  const tail = operationId.slice(cut + 1);
  return `${head.slice(0, 1).toLowerCase()}${head.slice(1)}${tail.slice(0, 1).toUpperCase()}${tail.slice(1)}`;
}

/** Typed operation methods generated from {@link ROWS}. */
export interface OrchidClient {
  virtualNetworkGatewayConnectionsList(s: string, rg: string, o?: RequestOptions): Promise<ListResult<VirtualNetworkGatewayConnection>>;
  virtualNetworkGatewayConnectionsDelete(s: string, rg: string, name: string, o?: RequestOptions): Promise<void>;
  virtualNetworkGatewayConnectionsGet(s: string, rg: string, name: string, o?: RequestOptions): Promise<VirtualNetworkGatewayConnection>;
  virtualNetworkGatewayConnectionsUpdateTags(s: string, rg: string, name: string, body: TagsObject, o?: RequestOptions): Promise<VirtualNetworkGatewayConnection>;
  virtualNetworkGatewayConnectionsCreateOrUpdate(s: string, rg: string, name: string, body: VirtualNetworkGatewayConnection, o?: RequestOptions): Promise<VirtualNetworkGatewayConnection>;
  virtualNetworkGatewayConnectionsGetSharedKey(s: string, rg: string, name: string, o?: RequestOptions): Promise<ConnectionSharedKey>;
  virtualNetworkGatewayConnectionsSetSharedKey(s: string, rg: string, name: string, body: ConnectionSharedKey, o?: RequestOptions): Promise<ConnectionSharedKey>;
  virtualNetworkGatewayConnectionsResetSharedKey(s: string, rg: string, name: string, body: ConnectionResetSharedKey, o?: RequestOptions): Promise<ConnectionResetSharedKey>;
  virtualNetworkGatewaysVpnDeviceConfigurationScript(s: string, rg: string, name: string, body: VpnDeviceScriptParameters, o?: RequestOptions): Promise<string>;
  localNetworkGatewaysList(s: string, rg: string, o?: RequestOptions): Promise<ListResult<LocalNetworkGateway>>;
  localNetworkGatewaysDelete(s: string, rg: string, name: string, o?: RequestOptions): Promise<void>;
  localNetworkGatewaysGet(s: string, rg: string, name: string, o?: RequestOptions): Promise<LocalNetworkGateway>;
  localNetworkGatewaysUpdateTags(s: string, rg: string, name: string, body: TagsObject, o?: RequestOptions): Promise<LocalNetworkGateway>;
  localNetworkGatewaysCreateOrUpdate(s: string, rg: string, name: string, body: LocalNetworkGateway, o?: RequestOptions): Promise<LocalNetworkGateway>;
  virtualNetworkGatewaysList(s: string, rg: string, o?: RequestOptions): Promise<ListResult<VirtualNetworkGateway>>;
  virtualNetworkGatewaysDelete(s: string, rg: string, name: string, o?: RequestOptions): Promise<void>;
  virtualNetworkGatewaysGet(s: string, rg: string, name: string, o?: RequestOptions): Promise<VirtualNetworkGateway>;
  virtualNetworkGatewaysUpdateTags(s: string, rg: string, name: string, body: TagsObject, o?: RequestOptions): Promise<VirtualNetworkGateway>;
  virtualNetworkGatewaysCreateOrUpdate(s: string, rg: string, name: string, body: VirtualNetworkGateway, o?: RequestOptions): Promise<VirtualNetworkGateway>;
  virtualNetworkGatewaysListConnections(s: string, rg: string, name: string, o?: RequestOptions): Promise<ListResult<VirtualNetworkGatewayConnection>>;
  virtualNetworkGatewaysGeneratevpnclientpackage(s: string, rg: string, name: string, body: VpnClientParameters, o?: RequestOptions): Promise<string>;
  virtualNetworkGatewaysGenerateVpnProfile(s: string, rg: string, name: string, body: VpnClientParameters, o?: RequestOptions): Promise<string>;
  virtualNetworkGatewaysGetAdvertisedRoutes(s: string, rg: string, name: string, peer: string, o?: RequestOptions): Promise<GatewayRouteListResult>;
  virtualNetworkGatewaysGetBgpPeerStatus(s: string, rg: string, name: string, peer?: string, o?: RequestOptions): Promise<BgpPeerStatusListResult>;
  virtualNetworkGatewaysGetLearnedRoutes(s: string, rg: string, name: string, o?: RequestOptions): Promise<GatewayRouteListResult>;
  virtualNetworkGatewaysGetVpnclientIpsecParameters(s: string, rg: string, name: string, o?: RequestOptions): Promise<VpnClientIPsecParameters>;
  virtualNetworkGatewaysGetVpnProfilePackageUrl(s: string, rg: string, name: string, o?: RequestOptions): Promise<string>;
  virtualNetworkGatewaysReset(s: string, rg: string, name: string, gatewayVip?: string, o?: RequestOptions): Promise<VirtualNetworkGateway>;
  virtualNetworkGatewaysResetVpnClientSharedKey(s: string, rg: string, name: string, o?: RequestOptions): Promise<void>;
  virtualNetworkGatewaysSetVpnclientIpsecParameters(s: string, rg: string, name: string, body: VpnClientIPsecParameters, o?: RequestOptions): Promise<VpnClientIPsecParameters>;
  virtualNetworkGatewaysSupportedVpnDevices(s: string, rg: string, name: string, o?: RequestOptions): Promise<string>;
}

/** Typed client for the Azure Network Management API. */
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

    const methods = this as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>;
    for (const row of ROWS) {
      const [method, suffix, operationId, extra] = parseRow(row);
      const template = BASE + suffix;
      const names = (template.match(PARAM) ?? []).map((token) => token.slice(1, -1));
      methods[methodName(operationId)] = (...args: unknown[]): Promise<unknown> => {
        const path: Record<string, string> = {};
        names.forEach((name, index) => {
          const raw = args[index];
          path[name] =
            name === "subscriptionId" ? this.subscription(raw as string | undefined) : String(raw ?? "");
        });
        const rest = args.slice(names.length);
        const params: RequestParams = { path };
        if (extra === "b") {
          params.body = rest[0];
        } else if (extra !== undefined) {
          params.query = { [extra]: rest[0] as QueryValue };
        }
        const options = rest[extra === undefined ? 0 : 1] as RequestOptions | undefined;
        return this.request<unknown>(method, template, params, options);
      };
    }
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
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
