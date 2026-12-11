/**
 * Zero-dependency TypeScript SDK for the Azure VirtualWAN REST API
 * (`apisguru-apis-azure.com-network-virtualwan-2019-07-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL` and `AbortController`. Every
 * operation is described by one row of the table in `./routes`, so the whole
 * surface is dispatched through a single shared request function.
 *
 * Every externally supplied value is treated as hostile: path parameters must
 * be one safe segment, header names/values are injection-checked, request
 * bodies are walked for prototype-pollution keys and excessive nesting, and
 * secrets are redacted from surfaced errors.
 */
import { ROUTES } from "./routes";
import { TokenSource, abortReason, abortableSleep, parseRetryAfter } from "./auth";
import { MAX_PARAM, PATH_SEGMENT, guardJson, headerName, headerValue, redactError } from "./guard";
import type {
  CallOptions,
  ClientOptions,
  EndpointSpec,
  FetchLike,
  GetVpnSitesConfigurationRequest,
  HubVirtualNetworkConnection,
  ListResult,
  P2SVpnGateway,
  P2SVpnProfileParameters,
  P2SVpnServerConfiguration,
  QueryValue,
  TagsObject,
  VirtualHub,
  VirtualWAN,
  VirtualWanSecurityProviders,
  VpnConnection,
  VpnGateway,
  VpnProfileResponse,
  VpnSite,
  VpnSiteLink,
  VpnSiteLinkConnection,
} from "./types";

export * from "./types";
export { EXPIRY_SKEW_MS, TokenSource, abortableSleep, parseRetryAfter } from "./auth";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([, method, path, , , operationId]) => ({
  method,
  path,
  operationId,
}));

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

const BASE_URL = "https://management.azure.com";
const API_VERSION = "2019-07-01";
const RETRYABLE = new Set([429, 502, 503, 504]);
const PLACEHOLDER = /\{([^}]+)\}/g;

/**
 * Normalise and vet an API root.
 *
 * Rejects non-HTTP protocols, embedded credentials and anything that is not a
 * plain origin + path, so a crafted `baseUrl` can never point the SDK (and the
 * bearer token it sends) at a foreign host.
 */
function baseOrigin(raw: string): string {
  const trimmed = raw.replace(/\/$/, "");
  if (trimmed.includes("@") || trimmed.includes("\\") || /[\s\u0000-\u001f]/.test(trimmed)) {
    throw new Error("Invalid base URL");
  }
  const url = new URL(trimmed);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username || url.password) throw new Error("Invalid base URL");
  return trimmed;
}

/** Parse a response body, failing loudly on malformed JSON of a 2xx response. */
function parse(text: string, ok: boolean): unknown {
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    if (ok) throw new ApiError("Malformed JSON response", 200, text);
    return text;
  }
}

/** Typed surface generated from the route table at runtime. */
export interface OrchidClient {
  p2sVpnGatewaysList(o?: CallOptions): Promise<ListResult<P2SVpnGateway>>;
  virtualHubsList(o?: CallOptions): Promise<ListResult<VirtualHub>>;
  virtualWansList(o?: CallOptions): Promise<ListResult<VirtualWAN>>;
  vpnGatewaysList(o?: CallOptions): Promise<ListResult<VpnGateway>>;
  vpnSitesList(o?: CallOptions): Promise<ListResult<VpnSite>>;
  p2sVpnGatewaysListByResourceGroup(rg: string, o?: CallOptions): Promise<ListResult<P2SVpnGateway>>;
  p2sVpnGatewaysDelete(rg: string, gateway: string, o?: CallOptions): Promise<void>;
  p2sVpnGatewaysGet(rg: string, gateway: string, o?: CallOptions): Promise<P2SVpnGateway>;
  p2sVpnGatewaysUpdateTags(rg: string, gateway: string, body: TagsObject, o?: CallOptions): Promise<P2SVpnGateway>;
  p2sVpnGatewaysCreateOrUpdate(rg: string, gateway: string, body: P2SVpnGateway, o?: CallOptions): Promise<P2SVpnGateway>;
  p2sVpnGatewaysGenerateVpnProfile(
    rg: string,
    gateway: string,
    body: P2SVpnProfileParameters,
    o?: CallOptions
  ): Promise<VpnProfileResponse>;
  p2sVpnGatewaysGetP2sVpnConnectionHealth(rg: string, gateway: string, o?: CallOptions): Promise<P2SVpnGateway>;
  virtualHubsListByResourceGroup(rg: string, o?: CallOptions): Promise<ListResult<VirtualHub>>;
  virtualHubsDelete(rg: string, hub: string, o?: CallOptions): Promise<void>;
  virtualHubsGet(rg: string, hub: string, o?: CallOptions): Promise<VirtualHub>;
  virtualHubsUpdateTags(rg: string, hub: string, body: TagsObject, o?: CallOptions): Promise<VirtualHub>;
  virtualHubsCreateOrUpdate(rg: string, hub: string, body: VirtualHub, o?: CallOptions): Promise<VirtualHub>;
  hubVirtualNetworkConnectionsList(
    rg: string,
    hub: string,
    o?: CallOptions
  ): Promise<ListResult<HubVirtualNetworkConnection>>;
  hubVirtualNetworkConnectionsGet(
    rg: string,
    hub: string,
    connection: string,
    o?: CallOptions
  ): Promise<HubVirtualNetworkConnection>;
  virtualWansListByResourceGroup(rg: string, o?: CallOptions): Promise<ListResult<VirtualWAN>>;
  virtualWansDelete(rg: string, wan: string, o?: CallOptions): Promise<void>;
  virtualWansGet(rg: string, wan: string, o?: CallOptions): Promise<VirtualWAN>;
  virtualWansUpdateTags(rg: string, wan: string, body: TagsObject, o?: CallOptions): Promise<VirtualWAN>;
  virtualWansCreateOrUpdate(rg: string, wan: string, body: VirtualWAN, o?: CallOptions): Promise<VirtualWAN>;
  supportedSecurityProviders(rg: string, wan: string, o?: CallOptions): Promise<VirtualWanSecurityProviders>;
  vpnSitesConfigurationDownload(
    rg: string,
    wan: string,
    body: GetVpnSitesConfigurationRequest,
    o?: CallOptions
  ): Promise<void>;
  p2sVpnServerConfigurationsListByVirtualWan(
    rg: string,
    wan: string,
    o?: CallOptions
  ): Promise<ListResult<P2SVpnServerConfiguration>>;
  p2sVpnServerConfigurationsDelete(rg: string, wan: string, cfg: string, o?: CallOptions): Promise<void>;
  p2sVpnServerConfigurationsGet(
    rg: string,
    wan: string,
    cfg: string,
    o?: CallOptions
  ): Promise<P2SVpnServerConfiguration>;
  p2sVpnServerConfigurationsCreateOrUpdate(
    rg: string,
    wan: string,
    cfg: string,
    body: P2SVpnServerConfiguration,
    o?: CallOptions
  ): Promise<P2SVpnServerConfiguration>;
  vpnGatewaysListByResourceGroup(rg: string, o?: CallOptions): Promise<ListResult<VpnGateway>>;
  vpnGatewaysDelete(rg: string, gateway: string, o?: CallOptions): Promise<void>;
  vpnGatewaysGet(rg: string, gateway: string, o?: CallOptions): Promise<VpnGateway>;
  vpnGatewaysUpdateTags(rg: string, gateway: string, body: TagsObject, o?: CallOptions): Promise<VpnGateway>;
  vpnGatewaysCreateOrUpdate(rg: string, gateway: string, body: VpnGateway, o?: CallOptions): Promise<VpnGateway>;
  vpnGatewaysReset(rg: string, gateway: string, o?: CallOptions): Promise<VpnGateway>;
  vpnConnectionsListByVpnGateway(rg: string, gateway: string, o?: CallOptions): Promise<ListResult<VpnConnection>>;
  vpnConnectionsDelete(rg: string, gateway: string, connection: string, o?: CallOptions): Promise<void>;
  vpnConnectionsGet(rg: string, gateway: string, connection: string, o?: CallOptions): Promise<VpnConnection>;
  vpnConnectionsCreateOrUpdate(
    rg: string,
    gateway: string,
    connection: string,
    body: VpnConnection,
    o?: CallOptions
  ): Promise<VpnConnection>;
  vpnLinkConnectionsListByVpnConnection(
    rg: string,
    gateway: string,
    connection: string,
    o?: CallOptions
  ): Promise<ListResult<VpnSiteLinkConnection>>;
  vpnSiteLinkConnectionsGet(
    rg: string,
    gateway: string,
    connection: string,
    link: string,
    o?: CallOptions
  ): Promise<VpnSiteLinkConnection>;
  vpnSitesListByResourceGroup(rg: string, o?: CallOptions): Promise<ListResult<VpnSite>>;
  vpnSitesDelete(rg: string, site: string, o?: CallOptions): Promise<void>;
  vpnSitesGet(rg: string, site: string, o?: CallOptions): Promise<VpnSite>;
  vpnSitesUpdateTags(rg: string, site: string, body: TagsObject, o?: CallOptions): Promise<VpnSite>;
  vpnSitesCreateOrUpdate(rg: string, site: string, body: VpnSite, o?: CallOptions): Promise<VpnSite>;
  vpnSiteLinksListByVpnSite(rg: string, site: string, o?: CallOptions): Promise<ListResult<VpnSiteLink>>;
  vpnSiteLinksGet(rg: string, site: string, link: string, o?: CallOptions): Promise<VpnSiteLink>;
  send<T>(method: string, template: string, options: CallOptions, vals: readonly string[], body?: unknown): Promise<T>;
}

/**
 * Typed client for the Azure VirtualWAN REST API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: sub, token });
 * const hubs = await client.virtualHubsList();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subId: string | undefined;
  private readonly token: string | undefined;
  private readonly oauth: TokenSource | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = baseOrigin(options.baseUrl ?? BASE_URL);
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.subId = options.subscriptionId;
    this.token = options.token;
    this.oauth = options.oauth ? new TokenSource(options.oauth) : undefined;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Fill `{name}` placeholders of an OpenAPI path template. */
  static fillPath(template: string, params: Readonly<Record<string, string>>): string {
    return template.replace(PLACEHOLDER, (_match: string, name: string): string => {
      const value = params[name];
      if (value === undefined) throw new Error(`Missing path parameter "${name}"`);
      if (
        value.length === 0 ||
        value.length > MAX_PARAM ||
        !PATH_SEGMENT.test(value) ||
        /[%\\/\u0000-\u001f\u007f]/.test(value) ||
        value.includes("..")
      ) {
        throw new Error(`Invalid path parameter "${name}": ${JSON.stringify(value)}`);
      }
      return value;
    });
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    const base = baseOrigin(this.baseUrl);
    const url = new URL(base + (path.startsWith("/") ? path : `/${path}`));
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) throw new Error("URL origin mismatch (SSRF blocked)");
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** Send one request described by a route row. */
  async send<T>(
    method: string,
    template: string,
    options: CallOptions,
    vals: readonly string[],
    body?: unknown
  ): Promise<T> {
    const params: Record<string, string> = {};
    let index = 0;
    for (const [, name] of template.matchAll(PLACEHOLDER)) {
      if (name === undefined) continue;
      const first = index++ === 0;
      const value = first ? options.subscriptionId ?? this.subId : vals[index - 2];
      if (first && !value) throw new Error("Missing subscriptionId");
      if (value !== undefined) params[name] = value;
    }
    const path = OrchidClient.fillPath(template, params);
    const url = this.buildUrl(path, { "api-version": options.apiVersion ?? this.apiVersion });
    const signal = options.signal;
    if (body !== undefined) guardJson(body);

    for (let attempt = 0; ; attempt += 1) {
      if (signal?.aborted) throw abortReason(signal);
      const controller = new AbortController();
      const timer = setTimeout(
        () => controller.abort(new Error(`Request timed out after ${this.timeoutMs}ms`)),
        this.timeoutMs
      );
      const forwardAbort = (): void => controller.abort(abortReason(signal));
      signal?.addEventListener("abort", forwardAbort, { once: true });
      let retryDelay = 0;
      let secret: string | undefined;
      try {
        const token = this.oauth ? await this.oauth.get() : this.token;
        secret = token;
        if (signal?.aborted) throw abortReason(signal);

        const headers: Record<string, string> = { Accept: "application/json" };
        for (const [key, value] of Object.entries(this.headers)) headers[headerName(key)] = headerValue(value);
        if (token) headers.Authorization = `Bearer ${headerValue(token)}`;
        let payload: string | undefined;
        if (body !== undefined) {
          headers["Content-Type"] = "application/json";
          payload = JSON.stringify(body);
          if (payload === undefined) throw new Error("Request body is not serialisable");
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const parsed = parse(await response.text(), response.ok);
        if (response.ok) return parsed as T;

        const failure = new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
        if (!RETRYABLE.has(response.status) || attempt >= this.maxRetries) throw failure;
        const retryAfterMs = parseRetryAfter(response.headers.get("Retry-After"));
        retryDelay = retryAfterMs === undefined ? this.baseDelayMs * 2 ** attempt : Math.min(retryAfterMs, this.maxDelayMs);
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (signal?.aborted) throw abortReason(signal);
        if (attempt >= this.maxRetries) throw redactError(error, secret);
        retryDelay = this.baseDelayMs * 2 ** attempt;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
      await abortableSleep(retryDelay, signal);
    }
  }
}

type Dispatch = (this: OrchidClient, ...args: unknown[]) => Promise<unknown>;

const proto = OrchidClient.prototype as unknown as Record<string, Dispatch>;

for (const [name, method, template, count, hasBody] of ROUTES) {
  Object.defineProperty(proto, name, {
    value: function (this: OrchidClient, ...args: unknown[]): Promise<unknown> {
      const options = (args[count + hasBody] ?? {}) as CallOptions;
      const vals = args.slice(0, count) as string[];
      return this.send(method, template, options, vals, hasBody ? args[count] : undefined);
    },
    writable: true,
    configurable: true,
    enumerable: false,
  });
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
