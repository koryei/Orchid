/**
 * Zero-dependency TypeScript SDK for the Azure Network Load Balancer management API
 * (`apisguru-apis-azure.com-network-loadbalancer-2018-11-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const LOAD_BALANCERS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers";
const LOAD_BALANCER = `${LOAD_BALANCERS}/{loadBalancerName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers",
    operationId: "LoadBalancers_ListAll",
  },
  { method: "GET", path: LOAD_BALANCERS, operationId: "LoadBalancers_List" },
  { method: "DELETE", path: LOAD_BALANCER, operationId: "LoadBalancers_Delete" },
  { method: "GET", path: LOAD_BALANCER, operationId: "LoadBalancers_Get" },
  { method: "PATCH", path: LOAD_BALANCER, operationId: "LoadBalancers_UpdateTags" },
  { method: "PUT", path: LOAD_BALANCER, operationId: "LoadBalancers_CreateOrUpdate" },
  { method: "GET", path: `${LOAD_BALANCER}/backendAddressPools`, operationId: "LoadBalancerBackendAddressPools_List" },
  {
    method: "GET",
    path: `${LOAD_BALANCER}/backendAddressPools/{backendAddressPoolName}`,
    operationId: "LoadBalancerBackendAddressPools_Get",
  },
  {
    method: "GET",
    path: `${LOAD_BALANCER}/frontendIPConfigurations`,
    operationId: "LoadBalancerFrontendIPConfigurations_List",
  },
  {
    method: "GET",
    path: `${LOAD_BALANCER}/frontendIPConfigurations/{frontendIPConfigurationName}`,
    operationId: "LoadBalancerFrontendIPConfigurations_Get",
  },
  { method: "GET", path: `${LOAD_BALANCER}/inboundNatRules`, operationId: "InboundNatRules_List" },
  { method: "DELETE", path: `${LOAD_BALANCER}/inboundNatRules/{inboundNatRuleName}`, operationId: "InboundNatRules_Delete" },
  { method: "GET", path: `${LOAD_BALANCER}/inboundNatRules/{inboundNatRuleName}`, operationId: "InboundNatRules_Get" },
  {
    method: "PUT",
    path: `${LOAD_BALANCER}/inboundNatRules/{inboundNatRuleName}`,
    operationId: "InboundNatRules_CreateOrUpdate",
  },
  { method: "GET", path: `${LOAD_BALANCER}/loadBalancingRules`, operationId: "LoadBalancerLoadBalancingRules_List" },
  {
    method: "GET",
    path: `${LOAD_BALANCER}/loadBalancingRules/{loadBalancingRuleName}`,
    operationId: "LoadBalancerLoadBalancingRules_Get",
  },
  { method: "GET", path: `${LOAD_BALANCER}/networkInterfaces`, operationId: "LoadBalancerNetworkInterfaces_List" },
  { method: "GET", path: `${LOAD_BALANCER}/outboundRules`, operationId: "LoadBalancerOutboundRules_List" },
  {
    method: "GET",
    path: `${LOAD_BALANCER}/outboundRules/{outboundRuleName}`,
    operationId: "LoadBalancerOutboundRules_Get",
  },
  { method: "GET", path: `${LOAD_BALANCER}/probes`, operationId: "LoadBalancerProbes_List" },
  { method: "GET", path: `${LOAD_BALANCER}/probes/{probeName}`, operationId: "LoadBalancerProbes_Get" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Transport protocol of a load balancer endpoint. */
export type TransportProtocol = "Udp" | "Tcp" | "All";

/** Resource tags. */
export type ResourceTags = Readonly<Record<string, string>>;

/** Reference to another ARM sub-resource. */
export interface SubResource {
  readonly id?: string;
}

/** Common ARM resource envelope fields. */
export interface ArmResource extends SubResource {
  readonly etag?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: ResourceTags;
  readonly type?: string;
}

/** SKU of a load balancer. */
export interface LoadBalancerSku {
  readonly name?: "Basic" | "Standard";
}

/** Properties of a load balancer. */
export interface LoadBalancerProperties {
  readonly backendAddressPools?: readonly BackendAddressPool[];
  readonly frontendIPConfigurations?: readonly FrontendIPConfiguration[];
  readonly inboundNatPools?: readonly SubResource[];
  readonly inboundNatRules?: readonly InboundNatRule[];
  readonly loadBalancingRules?: readonly LoadBalancingRule[];
  readonly outboundRules?: readonly OutboundRule[];
  readonly probes?: readonly Probe[];
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
}

/** LoadBalancer resource. */
export interface LoadBalancer extends ArmResource {
  readonly properties?: LoadBalancerProperties;
  readonly sku?: LoadBalancerSku;
}

/** Response for the ListLoadBalancers API service call. */
export interface LoadBalancerListResult {
  readonly nextLink?: string;
  readonly value?: readonly LoadBalancer[];
}

/** Properties of a backend address pool. */
export interface BackendAddressPoolProperties {
  readonly backendIPConfigurations?: readonly SubResource[];
  readonly loadBalancingRules?: readonly SubResource[];
  readonly outboundRule?: SubResource;
  readonly outboundRules?: readonly SubResource[];
  readonly provisioningState?: string;
}

/** Pool of backend IP addresses. */
export interface BackendAddressPool extends ArmResource {
  readonly properties?: BackendAddressPoolProperties;
}

/** Response for the ListBackendAddressPool API service call. */
export interface BackendAddressPoolListResult {
  readonly nextLink?: string;
  readonly value?: readonly BackendAddressPool[];
}

/** Properties of a frontend IP configuration. */
export interface FrontendIPConfigurationProperties {
  readonly inboundNatPools?: readonly SubResource[];
  readonly inboundNatRules?: readonly SubResource[];
  readonly loadBalancingRules?: readonly SubResource[];
  readonly outboundRules?: readonly SubResource[];
  readonly privateIPAddress?: string;
  readonly privateIPAllocationMethod?: "Static" | "Dynamic";
  readonly provisioningState?: string;
  readonly publicIPAddress?: SubResource;
  readonly publicIPPrefix?: SubResource;
  readonly subnet?: SubResource;
}

/** Frontend IP address of the load balancer. */
export interface FrontendIPConfiguration extends ArmResource {
  readonly properties?: FrontendIPConfigurationProperties;
  readonly zones?: readonly string[];
}

/** Response for the ListFrontendIPConfiguration API service call. */
export interface FrontendIPConfigurationListResult {
  readonly nextLink?: string;
  readonly value?: readonly FrontendIPConfiguration[];
}

/** Properties of an inbound NAT rule. */
export interface InboundNatRuleProperties {
  readonly backendIPConfiguration?: SubResource;
  readonly backendPort?: number;
  readonly enableFloatingIP?: boolean;
  readonly enableTcpReset?: boolean;
  readonly frontendIPConfiguration?: SubResource;
  readonly frontendPort?: number;
  readonly idleTimeoutInMinutes?: number;
  readonly protocol?: TransportProtocol;
  readonly provisioningState?: string;
}

/** Inbound NAT rule of the load balancer. */
export interface InboundNatRule extends ArmResource {
  readonly properties?: InboundNatRuleProperties;
}

/** Response for the ListInboundNatRule API service call. */
export interface InboundNatRuleListResult {
  readonly nextLink?: string;
  readonly value?: readonly InboundNatRule[];
}

/** Properties of a load balancing rule. */
export interface LoadBalancingRuleProperties {
  readonly backendAddressPool?: SubResource;
  readonly backendPort?: number;
  readonly disableOutboundSnat?: boolean;
  readonly enableFloatingIP?: boolean;
  readonly enableTcpReset?: boolean;
  readonly frontendIPConfiguration?: SubResource;
  readonly frontendPort?: number;
  readonly idleTimeoutInMinutes?: number;
  readonly loadDistribution?: "Default" | "SourceIP" | "SourceIPProtocol";
  readonly probe?: SubResource;
  readonly protocol?: TransportProtocol;
  readonly provisioningState?: string;
}

/** A load balancing rule for a load balancer. */
export interface LoadBalancingRule extends ArmResource {
  readonly properties?: LoadBalancingRuleProperties;
}

/** Response for the ListLoadBalancingRule API service call. */
export interface LoadBalancingRuleListResult {
  readonly nextLink?: string;
  readonly value?: readonly LoadBalancingRule[];
}

/** Properties of an outbound rule. */
export interface OutboundRuleProperties {
  readonly allocatedOutboundPorts?: number;
  readonly backendAddressPool?: SubResource;
  readonly enableTcpReset?: boolean;
  readonly frontendIPConfigurations?: readonly SubResource[];
  readonly idleTimeoutInMinutes?: number;
  readonly protocol?: "Tcp" | "Udp" | "All";
  readonly provisioningState?: string;
}

/** Outbound rule of the load balancer. */
export interface OutboundRule extends ArmResource {
  readonly properties?: OutboundRuleProperties;
}

/** Response for the ListOutboundRule API service call. */
export interface OutboundRuleListResult {
  readonly nextLink?: string;
  readonly value?: readonly OutboundRule[];
}

/** Properties of a load balancer probe. */
export interface ProbeProperties {
  readonly intervalInSeconds?: number;
  readonly loadBalancingRules?: readonly SubResource[];
  readonly numberOfProbes?: number;
  readonly port?: number;
  readonly protocol?: "Http" | "Tcp" | "Https";
  readonly provisioningState?: string;
  readonly requestPath?: string;
}

/** A load balancer probe. */
export interface Probe extends ArmResource {
  readonly properties?: ProbeProperties;
}

/** Response for the ListProbe API service call. */
export interface ProbeListResult {
  readonly nextLink?: string;
  readonly value?: readonly Probe[];
}

/** A network interface attached to the load balancer. */
export interface NetworkInterface extends ArmResource {
  readonly properties?: {
    readonly provisioningState?: string;
    readonly macAddress?: string;
    readonly primary?: boolean;
    readonly virtualMachine?: SubResource;
    readonly enableAcceleratedNetworking?: boolean;
    readonly enableIPForwarding?: boolean;
    readonly resourceGuid?: string;
  };
}

/** Response for the ListNetworkInterface API service call. */
export interface NetworkInterfaceListResult {
  readonly nextLink?: string;
  readonly value?: readonly NetworkInterface[];
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: ResourceTags;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /** Single-flight token source used instead of a static `accessToken`. */
  accessTokenProvider?: () => Promise<string>;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Maximum accepted response body size in bytes (default 8 MiB). */
  maxResponseBytes?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Options shared by every operation. */
export interface ApiVersionParams {
  /** Client API version, defaults to `2018-11-01`. */
  apiVersion?: string;
}

/** Subscription-scoped operations. */
export interface SubscriptionScope extends ApiVersionParams {
  subscriptionId: string;
}

/** Resource-group-scoped operations. */
export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

/** Load-balancer-scoped operations. */
export interface LoadBalancerScope extends ResourceGroupScope {
  loadBalancerName: string;
}

/** Operations that accept the `$expand` query parameter. */
export interface ExpandParams {
  expand?: string;
}

/** Backend address pool scoped operations. */
export interface BackendAddressPoolScope extends LoadBalancerScope {
  backendAddressPoolName: string;
}

/** Frontend IP configuration scoped operations. */
export interface FrontendIPConfigurationScope extends LoadBalancerScope {
  frontendIPConfigurationName: string;
}

/** Inbound NAT rule scoped operations. */
export interface InboundNatRuleScope extends LoadBalancerScope {
  inboundNatRuleName: string;
}

/** Load balancing rule scoped operations. */
export interface LoadBalancingRuleScope extends LoadBalancerScope {
  loadBalancingRuleName: string;
}

/** Outbound rule scoped operations. */
export interface OutboundRuleScope extends LoadBalancerScope {
  outboundRuleName: string;
}

/** Probe scoped operations. */
export interface ProbeScope extends LoadBalancerScope {
  probeName: string;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-11-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const FORBIDDEN_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const MAX_DEPTH = 32;
const MAX_NODES = 20_000;
const MAX_SEGMENT_LENGTH = 512;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Header value guard: rejects CRLF and other control characters. */
function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000-\u001f\u007f]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Header name guard: only RFC 7230 token characters. */
function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name}`);
  }
  return name;
}

function decodeOnce(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** True when a (possibly encoded) value tries to escape its path segment. */
function isTraversal(value: string): boolean {
  let decoded = value;
  for (let round = 0; round < 3; round += 1) {
    decoded = decodeOnce(decoded);
    if (decoded === "." || decoded === ".." || decoded.includes("/") || decoded.includes("\\")) {
      return true;
    }
  }
  return false;
}

/** Rejects dot segments, raw separators and encoded traversal in one path parameter. */
function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.length > MAX_SEGMENT_LENGTH) {
    throw new Error(`Path parameter too long: ${label}`);
  }
  if (/[/\\\u0000-\u001f\u007f]/.test(value)) {
    throw new Error(`Invalid character in path parameter: ${label}`);
  }
  if (isTraversal(value)) {
    throw new Error(`Path traversal blocked in parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

/** Recursively rejects prototype-polluting keys and pathological payload shapes. */
export function assertSafePayload(value: unknown, label = "payload"): void {
  let nodes = 0;
  const visit = (node: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > MAX_NODES) {
      throw new Error(`Payload too large: ${label}`);
    }
    if (depth > MAX_DEPTH) {
      throw new Error(`Payload nesting too deep: ${label}`);
    }
    if (Array.isArray(node)) {
      for (const item of node) visit(item, depth + 1);
      return;
    }
    if (typeof node !== "object" || node === null) return;
    for (const key of Object.keys(node)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Unsafe object key rejected: ${key}`);
      }
      visit((node as Record<string, unknown>)[key], depth + 1);
    }
  };
  visit(value, 0);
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
    return JSON.parse(text, (key, value: unknown) => (FORBIDDEN_KEYS.has(key) ? undefined : value));
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function loadBalancerPath(params: LoadBalancerScope): string {
  return (
    `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
    `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
    `/providers/Microsoft.Network/loadBalancers/${encodeSegment(params.loadBalancerName, "loadBalancerName")}`
  );
}

/**
 * Typed client for the Azure Network Load Balancer management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const balancers = await client.loadBalancersListAll({ subscriptionId });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly accessTokenProvider: (() => Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxResponseBytes: number;
  private readonly fetchFn: FetchLike;
  private pendingToken: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.accessTokenProvider = options.accessTokenProvider;
    this.headers = options.headers ?? {};
    for (const [name, value] of Object.entries(this.headers)) {
      sanitizeHeaderName(name);
      sanitizeHeaderValue(value);
    }
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxResponseBytes = options.maxResponseBytes ?? 8 * 1024 * 1024;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    for (const segment of relative.split("/")) {
      if (isTraversal(segment)) {
        throw new Error("Path traversal blocked");
      }
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.pathname !== relative) {
      throw new Error("Path traversal blocked");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers` */
  async loadBalancersListAll(
    params: SubscriptionScope,
    options: RequestOptions = {}
  ): Promise<LoadBalancerListResult> {
    return this.send<LoadBalancerListResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Network/loadBalancers`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers` */
  async loadBalancersList(
    params: ResourceGroupScope,
    options: RequestOptions = {}
  ): Promise<LoadBalancerListResult> {
    return this.send<LoadBalancerListResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
        `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
        "/providers/Microsoft.Network/loadBalancers",
      this.query(params),
      undefined,
      options
    );
  }

  /** `DELETE .../loadBalancers/{loadBalancerName}` */
  async loadBalancersDelete(params: LoadBalancerScope, options: RequestOptions = {}): Promise<void> {
    await this.send<unknown>("DELETE", loadBalancerPath(params), this.query(params), undefined, options);
  }

  /** `GET .../loadBalancers/{loadBalancerName}` */
  async loadBalancersGet(
    params: LoadBalancerScope & ExpandParams,
    options: RequestOptions = {}
  ): Promise<LoadBalancer> {
    return this.send<LoadBalancer>("GET", loadBalancerPath(params), this.query(params), undefined, options);
  }

  /** `PATCH .../loadBalancers/{loadBalancerName}` */
  async loadBalancersUpdateTags(
    params: LoadBalancerScope,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<LoadBalancer> {
    return this.send<LoadBalancer>("PATCH", loadBalancerPath(params), this.query(params), body, options);
  }

  /** `PUT .../loadBalancers/{loadBalancerName}` */
  async loadBalancersCreateOrUpdate(
    params: LoadBalancerScope,
    body: LoadBalancer,
    options: RequestOptions = {}
  ): Promise<LoadBalancer> {
    return this.send<LoadBalancer>("PUT", loadBalancerPath(params), this.query(params), body, options);
  }

  /** `GET .../loadBalancers/{loadBalancerName}/backendAddressPools` */
  async backendAddressPoolsList(
    params: LoadBalancerScope,
    options: RequestOptions = {}
  ): Promise<BackendAddressPoolListResult> {
    return this.send<BackendAddressPoolListResult>(
      "GET",
      `${loadBalancerPath(params)}/backendAddressPools`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/backendAddressPools/{backendAddressPoolName}` */
  async backendAddressPoolsGet(
    params: BackendAddressPoolScope,
    options: RequestOptions = {}
  ): Promise<BackendAddressPool> {
    return this.send<BackendAddressPool>(
      "GET",
      `${loadBalancerPath(params)}/backendAddressPools/${encodeSegment(params.backendAddressPoolName, "backendAddressPoolName")}`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/frontendIPConfigurations` */
  async frontendIPConfigurationsList(
    params: LoadBalancerScope,
    options: RequestOptions = {}
  ): Promise<FrontendIPConfigurationListResult> {
    return this.send<FrontendIPConfigurationListResult>(
      "GET",
      `${loadBalancerPath(params)}/frontendIPConfigurations`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/frontendIPConfigurations/{frontendIPConfigurationName}` */
  async frontendIPConfigurationsGet(
    params: FrontendIPConfigurationScope,
    options: RequestOptions = {}
  ): Promise<FrontendIPConfiguration> {
    return this.send<FrontendIPConfiguration>(
      "GET",
      `${loadBalancerPath(params)}/frontendIPConfigurations/${encodeSegment(params.frontendIPConfigurationName, "frontendIPConfigurationName")}`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/inboundNatRules` */
  async inboundNatRulesList(
    params: LoadBalancerScope,
    options: RequestOptions = {}
  ): Promise<InboundNatRuleListResult> {
    return this.send<InboundNatRuleListResult>(
      "GET",
      `${loadBalancerPath(params)}/inboundNatRules`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `DELETE .../loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}` */
  async inboundNatRulesDelete(params: InboundNatRuleScope, options: RequestOptions = {}): Promise<void> {
    await this.send<unknown>(
      "DELETE",
      `${loadBalancerPath(params)}/inboundNatRules/${encodeSegment(params.inboundNatRuleName, "inboundNatRuleName")}`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}` */
  async inboundNatRulesGet(
    params: InboundNatRuleScope & ExpandParams,
    options: RequestOptions = {}
  ): Promise<InboundNatRule> {
    return this.send<InboundNatRule>(
      "GET",
      `${loadBalancerPath(params)}/inboundNatRules/${encodeSegment(params.inboundNatRuleName, "inboundNatRuleName")}`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `PUT .../loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}` */
  async inboundNatRulesCreateOrUpdate(
    params: InboundNatRuleScope,
    body: InboundNatRule,
    options: RequestOptions = {}
  ): Promise<InboundNatRule> {
    return this.send<InboundNatRule>(
      "PUT",
      `${loadBalancerPath(params)}/inboundNatRules/${encodeSegment(params.inboundNatRuleName, "inboundNatRuleName")}`,
      this.query(params),
      body,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/loadBalancingRules` */
  async loadBalancingRulesList(
    params: LoadBalancerScope,
    options: RequestOptions = {}
  ): Promise<LoadBalancingRuleListResult> {
    return this.send<LoadBalancingRuleListResult>(
      "GET",
      `${loadBalancerPath(params)}/loadBalancingRules`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/loadBalancingRules/{loadBalancingRuleName}` */
  async loadBalancingRulesGet(
    params: LoadBalancingRuleScope,
    options: RequestOptions = {}
  ): Promise<LoadBalancingRule> {
    return this.send<LoadBalancingRule>(
      "GET",
      `${loadBalancerPath(params)}/loadBalancingRules/${encodeSegment(params.loadBalancingRuleName, "loadBalancingRuleName")}`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/networkInterfaces` */
  async networkInterfacesList(
    params: LoadBalancerScope,
    options: RequestOptions = {}
  ): Promise<NetworkInterfaceListResult> {
    return this.send<NetworkInterfaceListResult>(
      "GET",
      `${loadBalancerPath(params)}/networkInterfaces`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/outboundRules` */
  async outboundRulesList(
    params: LoadBalancerScope,
    options: RequestOptions = {}
  ): Promise<OutboundRuleListResult> {
    return this.send<OutboundRuleListResult>(
      "GET",
      `${loadBalancerPath(params)}/outboundRules`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/outboundRules/{outboundRuleName}` */
  async outboundRulesGet(
    params: OutboundRuleScope,
    options: RequestOptions = {}
  ): Promise<OutboundRule> {
    return this.send<OutboundRule>(
      "GET",
      `${loadBalancerPath(params)}/outboundRules/${encodeSegment(params.outboundRuleName, "outboundRuleName")}`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/probes` */
  async probesList(params: LoadBalancerScope, options: RequestOptions = {}): Promise<ProbeListResult> {
    return this.send<ProbeListResult>(
      "GET",
      `${loadBalancerPath(params)}/probes`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/probes/{probeName}` */
  async probesGet(params: ProbeScope, options: RequestOptions = {}): Promise<Probe> {
    return this.send<Probe>(
      "GET",
      `${loadBalancerPath(params)}/probes/${encodeSegment(params.probeName, "probeName")}`,
      this.query(params),
      undefined,
      options
    );
  }

  private query(params: ApiVersionParams & ExpandParams): Record<string, QueryValue> {
    return {
      "api-version": params.apiVersion ?? this.apiVersion,
      $expand: params.expand,
    };
  }

  private redact(text: string): string {
    const secret = this.accessToken;
    if (secret === undefined || secret.length < 4) {
      return text;
    }
    return text.split(secret).join("[REDACTED]");
  }

  private async resolveToken(): Promise<string | undefined> {
    if (this.accessTokenProvider === undefined) {
      return this.accessToken;
    }
    if (this.pendingToken === null) {
      const pending = this.accessTokenProvider().finally(() => {
        this.pendingToken = null;
      });
      this.pendingToken = pending;
    }
    return this.pendingToken;
  }

  private async send<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    if (body !== undefined) {
      assertSafePayload(body, "request body");
    }
    const token = await this.resolveToken();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const declared = Number(response.headers.get("Content-Length") ?? "0");
        if (Number.isFinite(declared) && declared > this.maxResponseBytes) {
          throw new ApiError(`Response body too large for ${method} ${path}`, response.status, undefined);
        }
        const text = await response.text();
        if (text.length > this.maxResponseBytes) {
          throw new ApiError(`Response body too large for ${method} ${path}`, response.status, undefined);
        }
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw new ApiError(this.redact(error.message), error.status, error.body);
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        const message = error instanceof Error ? error.message : "request failed";
        throw new Error(this.redact(message));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(this.redact(lastError.message));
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
