/**
 * Zero-dependency TypeScript SDK for the Azure Network LoadBalancer management API
 * (`apisguru-apis-azure.com-network-loadbalancer-2017-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * The transport is hardened against SSRF origin overrides, path traversal,
 * prototype pollution, CRLF header injection, unsafe OAuth refreshes and
 * credential leakage in error messages.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers",
    operationId: "LoadBalancers_ListAll",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers",
    operationId: "LoadBalancers_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}",
    operationId: "LoadBalancers_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}",
    operationId: "LoadBalancers_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}",
    operationId: "LoadBalancers_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/backendAddressPools",
    operationId: "LoadBalancerBackendAddressPools_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/backendAddressPools/{backendAddressPoolName}",
    operationId: "LoadBalancerBackendAddressPools_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/frontendIPConfigurations",
    operationId: "LoadBalancerFrontendIPConfigurations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/frontendIPConfigurations/{frontendIPConfigurationName}",
    operationId: "LoadBalancerFrontendIPConfigurations_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules",
    operationId: "InboundNatRules_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}",
    operationId: "InboundNatRules_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}",
    operationId: "InboundNatRules_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}",
    operationId: "InboundNatRules_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/loadBalancingRules",
    operationId: "LoadBalancerLoadBalancingRules_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/loadBalancingRules/{loadBalancingRuleName}",
    operationId: "LoadBalancerLoadBalancingRules_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/networkInterfaces",
    operationId: "LoadBalancerNetworkInterfaces_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/probes",
    operationId: "LoadBalancerProbes_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/probes/{probeName}",
    operationId: "LoadBalancerProbes_Get",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A value supplied for one `{placeholder}` of an OpenAPI path template. */
export type PathValue = string | number;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Pluggable OAuth2 token source with an optional single-flight refresh hook. */
export interface TokenSource {
  /** Returns the token currently in use (may be async). */
  getToken(): string | undefined | Promise<string | undefined>;
  /** Exchanges a stale token for a fresh one; shared by every concurrent 401. */
  refresh?(staleToken: string | undefined): Promise<string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API version sent as the `api-version` query parameter (default `2017-08-01`). */
  apiVersion?: string;
  /** Subscription id used when a call does not provide one. */
  subscriptionId?: string;
  /** Bearer token for the `azure_auth` OAuth2 security scheme. */
  accessToken?: string;
  /** OAuth2 token source, enables single-flight refresh on 401 responses. */
  auth?: TokenSource;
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

/** A sub-resource reference (`{ id?: string }`) used across the load balancer schemas. */
export interface SubResource {
  readonly id?: string;
}

/** Common Azure resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly etag?: string;
}

/** SKU of a load balancer. */
export interface LoadBalancerSku {
  readonly name?: "Basic" | "Standard" | string;
}

/** Pool of backend IP addresses. */
export interface BackendAddressPool extends SubResource {
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: {
    readonly backendIPConfigurations?: readonly SubResource[];
    readonly loadBalancingRules?: readonly SubResource[];
    readonly outboundNatRule?: SubResource;
    readonly provisioningState?: string;
  };
}

/** Frontend IP address of the load balancer. */
export interface FrontendIPConfiguration extends SubResource {
  readonly name?: string;
  readonly etag?: string;
  readonly zones?: readonly string[];
  readonly properties?: {
    readonly privateIPAddress?: string;
    readonly privateIPAllocationMethod?: "Static" | "Dynamic" | string;
    readonly provisioningState?: string;
    readonly inboundNatPools?: readonly SubResource[];
    readonly inboundNatRules?: readonly SubResource[];
    readonly loadBalancingRules?: readonly SubResource[];
    readonly outboundNatRules?: readonly SubResource[];
    readonly publicIPAddress?: SubResource;
    readonly subnet?: SubResource;
  };
}

/** Inbound NAT pool of the load balancer. */
export interface InboundNatPool extends SubResource {
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: {
    readonly protocol?: "Udp" | "Tcp" | string;
    readonly frontendPortRangeStart?: number;
    readonly frontendPortRangeEnd?: number;
    readonly backendPort?: number;
    readonly frontendIPConfiguration?: SubResource;
    readonly provisioningState?: string;
  };
}

/** Inbound NAT rule of the load balancer. */
export interface InboundNatRule extends SubResource {
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: {
    readonly frontendIPConfiguration?: SubResource;
    readonly backendIPConfiguration?: SubResource;
    readonly protocol?: "Udp" | "Tcp" | string;
    readonly frontendPort?: number;
    readonly backendPort?: number;
    readonly idleTimeoutInMinutes?: number;
    readonly enableFloatingIP?: boolean;
    readonly provisioningState?: string;
  };
}

/** A load balancing rule for a load balancer. */
export interface LoadBalancingRule extends SubResource {
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: {
    readonly frontendIPConfiguration?: SubResource;
    readonly backendAddressPool?: SubResource;
    readonly probe?: SubResource;
    readonly protocol?: "Udp" | "Tcp" | string;
    readonly loadDistribution?: "Default" | "SourceIP" | "SourceIPProtocol" | string;
    readonly frontendPort?: number;
    readonly backendPort?: number;
    readonly idleTimeoutInMinutes?: number;
    readonly enableFloatingIP?: boolean;
    readonly disableOutboundSnat?: boolean;
    readonly provisioningState?: string;
  };
}

/** Outbound NAT pool of the load balancer. */
export interface OutboundNatRule extends SubResource {
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: {
    readonly allocatedOutboundPorts?: number;
    readonly frontendIPConfigurations?: readonly SubResource[];
    readonly backendAddressPool?: SubResource;
    readonly provisioningState?: string;
  };
}

/** A load balancer probe. */
export interface Probe extends SubResource {
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: {
    readonly protocol?: "Http" | "Tcp" | string;
    readonly port?: number;
    readonly intervalInSeconds?: number;
    readonly numberOfProbes?: number;
    readonly requestPath?: string;
    readonly loadBalancingRules?: readonly SubResource[];
    readonly provisioningState?: string;
  };
}

/** LoadBalancer resource. */
export interface LoadBalancer extends Resource {
  readonly sku?: LoadBalancerSku;
  readonly properties?: {
    readonly frontendIPConfigurations?: readonly FrontendIPConfiguration[];
    readonly backendAddressPools?: readonly BackendAddressPool[];
    readonly loadBalancingRules?: readonly LoadBalancingRule[];
    readonly probes?: readonly Probe[];
    readonly inboundNatRules?: readonly InboundNatRule[];
    readonly inboundNatPools?: readonly InboundNatPool[];
    readonly outboundNatRules?: readonly OutboundNatRule[];
    readonly resourceGuid?: string;
    readonly provisioningState?: string;
  };
}

/** Response for ListLoadBalancers API service call. */
export interface LoadBalancerListResult {
  readonly value?: readonly LoadBalancer[];
  readonly nextLink?: string;
}

/** Response for ListBackendAddressPool API service call. */
export interface LoadBalancerBackendAddressPoolListResult {
  readonly value?: readonly BackendAddressPool[];
  readonly nextLink?: string;
}

/** Response for ListFrontendIPConfiguration API service call. */
export interface LoadBalancerFrontendIPConfigurationListResult {
  readonly value?: readonly FrontendIPConfiguration[];
  readonly nextLink?: string;
}

/** Response for ListInboundNatRule API service call. */
export interface InboundNatRuleListResult {
  readonly value?: readonly InboundNatRule[];
  readonly nextLink?: string;
}

/** Response for ListLoadBalancingRule API service call. */
export interface LoadBalancerLoadBalancingRuleListResult {
  readonly value?: readonly LoadBalancingRule[];
  readonly nextLink?: string;
}

/** Response for ListNetworkInterface API service call. */
export interface NetworkInterfaceListResult {
  readonly value?: readonly Resource[];
  readonly nextLink?: string;
}

/** Response for ListProbe API service call. */
export interface LoadBalancerProbeListResult {
  readonly value?: readonly Probe[];
  readonly nextLink?: string;
}

/** A network interface attached to a load balancer. */
export type NetworkInterface = Resource;

/** Parameters shared by every operation of the API. */
export interface SubscriptionOptions {
  /** Azure subscription id (falls back to the client one). */
  subscriptionId?: string;
  /** Client API version (falls back to the client one). */
  apiVersion?: string;
  signal?: AbortSignal;
}

/** Parameters accepted by resource-group scoped operations. */
export interface ResourceGroupOptions extends SubscriptionOptions {
  resourceGroupName: string;
}

/** Parameters accepted by load balancer scoped operations. */
export interface LoadBalancerOptions extends ResourceGroupOptions {
  loadBalancerName: string;
}

/** Parameters accepted by child-resource scoped operations. */
export interface ChildResourceOptions extends LoadBalancerOptions {
  /** Name of the child resource (backend pool, probe, rule, ...). */
  childResourceName: string;
}

/** Parameters accepted by `LoadBalancers_Get`. */
export interface GetLoadBalancerOptions extends LoadBalancerOptions {
  /** Expands referenced resources. */
  expand?: string;
}

/** Parameters accepted by `InboundNatRules_Get`. */
export interface GetInboundNatRuleOptions extends ChildResourceOptions {
  /** Expands referenced resources. */
  expand?: string;
}

/** Parameters accepted by `LoadBalancers_CreateOrUpdate`. */
export interface CreateLoadBalancerOptions extends LoadBalancerOptions {
  body: LoadBalancer;
}

/** Parameters accepted by `InboundNatRules_CreateOrUpdate`. */
export interface CreateInboundNatRuleOptions extends ChildResourceOptions {
  body: InboundNatRule;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  /** Server requested backoff in milliseconds (`Retry-After`), when present. */
  readonly retryAfterMs: number | undefined;

  constructor(message: string, status: number, body: unknown, retryAfterMs?: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.retryAfterMs = retryAfterMs;
  }
}

/** Error thrown when a single HTTP attempt exceeds the configured timeout. */
export class TimeoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TimeoutError";
  }
}

/** Error thrown when input could escape the API origin or smuggle unsafe data. */
export class SecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SecurityError";
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_RETRY_DELAY_MS = 2_000;
const MAX_SEGMENT_LENGTH = 512;
const MAX_TOKEN_LENGTH = 8_192;
const MAX_PAYLOAD_DEPTH = 64;
const MIN_REDACT_LENGTH = 8;
const REDACTED = "[REDACTED]";
const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const DOT_SEGMENT = /^(?:\.|%2e){1,2}$/i;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new SecurityError(`Invalid header name: ${name.slice(0, 32)}`);
  }
  return name;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new SecurityError("Invalid CRLF sequence in header value");
  }
  return value;
}

function validateToken(token: string): string {
  if (token.length > MAX_TOKEN_LENGTH) {
    throw new SecurityError("Bearer token exceeds the maximum length");
  }
  return sanitizeHeaderValue(token);
}

function redact(text: string, secret: string | undefined): string {
  if (secret === undefined || secret.length < MIN_REDACT_LENGTH) {
    return text;
  }
  return text.split(secret).join(REDACTED);
}

function normalizeBaseUrl(input: string): URL {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new SecurityError("Invalid base URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new SecurityError(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new SecurityError("Base URL must not embed credentials");
  }
  if (url.search.length > 0 || url.hash.length > 0) {
    throw new SecurityError("Base URL must not contain a query or fragment");
  }
  return url;
}

function assertSafeJson(value: unknown, depth = 0): void {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new SecurityError("JSON payload nesting is too deep");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafeJson(item, depth + 1);
    }
    return;
  }
  for (const key of Object.keys(value)) {
    if (UNSAFE_KEYS.has(key)) {
      throw new SecurityError(`Prototype pollution vector rejected: ${key}`);
    }
    assertSafeJson((value as Record<string, unknown>)[key], depth + 1);
  }
}

function safeReviver(key: string, value: unknown): unknown {
  return UNSAFE_KEYS.has(key) ? undefined : value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text, safeReviver);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

function retryAfterMs(response: Response): number | undefined {
  const raw = response.headers.get("Retry-After");
  if (raw === null || raw.trim().length === 0) {
    return undefined;
  }
  const seconds = Number(raw);
  if (Number.isFinite(seconds)) {
    return seconds > 0 ? Math.min(seconds * 1000, MAX_RETRY_DELAY_MS) : undefined;
  }
  const at = Date.parse(raw);
  if (Number.isNaN(at)) {
    return undefined;
  }
  const delta = at - Date.now();
  return delta > 0 ? Math.min(delta, MAX_RETRY_DELAY_MS) : undefined;
}

function encodeSegment(value: PathValue): string {
  const text = String(value);
  if (text.length === 0) {
    throw new SecurityError("Path parameter must not be empty");
  }
  if (text.length > MAX_SEGMENT_LENGTH) {
    throw new SecurityError("Path parameter exceeds the maximum length");
  }
  if (CONTROL_CHARS.test(text) || text.includes("\\") || DOT_SEGMENT.test(text)) {
    throw new SecurityError(`Unsafe path parameter: ${text.slice(0, 32)}`);
  }
  const encoded = encodeURIComponent(text);
  if (DOT_SEGMENT.test(encoded)) {
    throw new SecurityError(`Unsafe path parameter: ${text.slice(0, 32)}`);
  }
  return encoded;
}

/** Outcome of one HTTP attempt, before retry / refresh policy is applied. */
interface AttemptResult {
  readonly ok: boolean;
  readonly status: number;
  readonly body: unknown;
  readonly retryAfterMs: number | undefined;
}

/**
 * Typed client for the Azure Network LoadBalancer management API.
 *
 * The transport is chaos-hardened: per-attempt `AbortController` timeouts,
 * `429`/`502`/`503`/`504` retries that honour `Retry-After`, and single-flight
 * OAuth token refresh so concurrent `401`s share one refresh round-trip.
 *
 * It is also hardened against hostile input: the configured origin can never be
 * overridden, path parameters can never traverse out of their segment, JSON
 * payloads with prototype-pollution keys are rejected, header values with CRLF
 * are refused, and bearer tokens are redacted from error messages.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "subid", accessToken: token });
 * const { value } = await client.listAllLoadBalancers();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly origin: string;
  private token: string | undefined;
  private readonly auth: TokenSource | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private refreshPromise: Promise<string> | undefined;

  constructor(options: ClientOptions = {}) {
    const base = normalizeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    const prefix = base.pathname.endsWith("/") ? base.pathname.slice(0, -1) : base.pathname;
    this.origin = base.origin;
    this.baseUrl = `${base.origin}${prefix}`;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.token = options.accessToken;
    this.auth = options.auth;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Expand a path template such as `/subscriptions/{subscriptionId}` with concrete values. */
  expandPath(template: string, values: Readonly<Record<string, PathValue>>): string {
    const expanded = template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
      const value = values[name];
      if (value === undefined) {
        throw new SecurityError(`Missing path parameter: ${name}`);
      }
      return encodeSegment(value);
    });
    if (/\{[^}]+\}/.test(expanded)) {
      throw new SecurityError(`Unresolved path parameter in ${expanded}`);
    }
    return expanded;
  }

  /** Build a same-origin URL for a known endpoint path (SSRF-safe). */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (path.length === 0 || !path.startsWith("/")) {
      throw new SecurityError("Path must be an absolute path");
    }
    if (
      path.includes("//") ||
      path.includes("@") ||
      path.includes(":") ||
      path.includes("\\") ||
      CONTROL_CHARS.test(path)
    ) {
      throw new SecurityError("Path contains unsafe characters");
    }
    const url = new URL(`${this.baseUrl}${path}`);
    if (url.origin !== this.origin) {
      throw new SecurityError("URL origin mismatch (SSRF blocked)");
    }
    if (url.username.length > 0 || url.password.length > 0) {
      throw new SecurityError("URL must not embed credentials");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (UNSAFE_KEYS.has(key)) {
        throw new SecurityError(`Unsafe query parameter: ${key}`);
      }
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean") {
        throw new SecurityError(`Unsafe query value for ${key}`);
      }
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  private subscription(options: SubscriptionOptions): string {
    const id = options.subscriptionId ?? this.subscriptionId;
    if (id === undefined || id.length === 0) {
      throw new SecurityError("subscriptionId is required");
    }
    return id;
  }

  private commonQuery(options: SubscriptionOptions): Record<string, QueryValue> {
    return { "api-version": options.apiVersion ?? this.apiVersion };
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers` */
  async listAllLoadBalancers(
    options: SubscriptionOptions = {}
  ): Promise<LoadBalancerListResult> {
    return this.request<LoadBalancerListResult>(
      "GET",
      this.expandPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers", {
        subscriptionId: this.subscription(options),
      }),
      this.commonQuery(options),
      undefined,
      options.signal
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers` */
  async listLoadBalancers(options: ResourceGroupOptions): Promise<LoadBalancerListResult> {
    return this.request<LoadBalancerListResult>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers",
        { subscriptionId: this.subscription(options), resourceGroupName: options.resourceGroupName }
      ),
      this.commonQuery(options),
      undefined,
      options.signal
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}` */
  async deleteLoadBalancer(options: LoadBalancerOptions): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}",
        {
          subscriptionId: this.subscription(options),
          resourceGroupName: options.resourceGroupName,
          loadBalancerName: options.loadBalancerName,
        }
      ),
      this.commonQuery(options),
      undefined,
      options.signal
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}` */
  async getLoadBalancer(options: GetLoadBalancerOptions): Promise<LoadBalancer> {
    return this.request<LoadBalancer>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}",
        {
          subscriptionId: this.subscription(options),
          resourceGroupName: options.resourceGroupName,
          loadBalancerName: options.loadBalancerName,
        }
      ),
      { ...this.commonQuery(options), $expand: options.expand },
      undefined,
      options.signal
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}` */
  async createOrUpdateLoadBalancer(options: CreateLoadBalancerOptions): Promise<LoadBalancer> {
    return this.request<LoadBalancer>(
      "PUT",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}",
        {
          subscriptionId: this.subscription(options),
          resourceGroupName: options.resourceGroupName,
          loadBalancerName: options.loadBalancerName,
        }
      ),
      this.commonQuery(options),
      options.body,
      options.signal
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/backendAddressPools` */
  async listBackendAddressPools(
    options: LoadBalancerOptions
  ): Promise<LoadBalancerBackendAddressPoolListResult> {
    return this.request<LoadBalancerBackendAddressPoolListResult>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/backendAddressPools",
        {
          subscriptionId: this.subscription(options),
          resourceGroupName: options.resourceGroupName,
          loadBalancerName: options.loadBalancerName,
        }
      ),
      this.commonQuery(options),
      undefined,
      options.signal
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/backendAddressPools/{backendAddressPoolName}` */
  async getBackendAddressPool(options: ChildResourceOptions): Promise<BackendAddressPool> {
    return this.request<BackendAddressPool>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/backendAddressPools/{backendAddressPoolName}",
        {
          subscriptionId: this.subscription(options),
          resourceGroupName: options.resourceGroupName,
          loadBalancerName: options.loadBalancerName,
          backendAddressPoolName: options.childResourceName,
        }
      ),
      this.commonQuery(options),
      undefined,
      options.signal
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/frontendIPConfigurations` */
  async listFrontendIPConfigurations(
    options: LoadBalancerOptions
  ): Promise<LoadBalancerFrontendIPConfigurationListResult> {
    return this.request<LoadBalancerFrontendIPConfigurationListResult>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/frontendIPConfigurations",
        {
          subscriptionId: this.subscription(options),
          resourceGroupName: options.resourceGroupName,
          loadBalancerName: options.loadBalancerName,
        }
      ),
      this.commonQuery(options),
      undefined,
      options.signal
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/frontendIPConfigurations/{frontendIPConfigurationName}` */
  async getFrontendIPConfiguration(options: ChildResourceOptions): Promise<FrontendIPConfiguration> {
    return this.request<FrontendIPConfiguration>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/frontendIPConfigurations/{frontendIPConfigurationName}",
        {
          subscriptionId: this.subscription(options),
          resourceGroupName: options.resourceGroupName,
          loadBalancerName: options.loadBalancerName,
          frontendIPConfigurationName: options.childResourceName,
        }
      ),
      this.commonQuery(options),
      undefined,
      options.signal
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/inboundNatRules` */
  async listInboundNatRules(options: LoadBalancerOptions): Promise<InboundNatRuleListResult> {
    return this.request<InboundNatRuleListResult>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules",
        {
          subscriptionId: this.subscription(options),
          resourceGroupName: options.resourceGroupName,
          loadBalancerName: options.loadBalancerName,
        }
      ),
      this.commonQuery(options),
      undefined,
      options.signal
    );
  }

  /** `DELETE .../loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}` */
  async deleteInboundNatRule(options: ChildResourceOptions): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}",
        {
          subscriptionId: this.subscription(options),
          resourceGroupName: options.resourceGroupName,
          loadBalancerName: options.loadBalancerName,
          inboundNatRuleName: options.childResourceName,
        }
      ),
      this.commonQuery(options),
      undefined,
      options.signal
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}` */
  async getInboundNatRule(options: GetInboundNatRuleOptions): Promise<InboundNatRule> {
    return this.request<InboundNatRule>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}",
        {
          subscriptionId: this.subscription(options),
          resourceGroupName: options.resourceGroupName,
          loadBalancerName: options.loadBalancerName,
          inboundNatRuleName: options.childResourceName,
        }
      ),
      { ...this.commonQuery(options), $expand: options.expand },
      undefined,
      options.signal
    );
  }

  /** `PUT .../loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}` */
  async createOrUpdateInboundNatRule(
    options: CreateInboundNatRuleOptions
  ): Promise<InboundNatRule> {
    return this.request<InboundNatRule>(
      "PUT",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}",
        {
          subscriptionId: this.subscription(options),
          resourceGroupName: options.resourceGroupName,
          loadBalancerName: options.loadBalancerName,
          inboundNatRuleName: options.childResourceName,
        }
      ),
      this.commonQuery(options),
      options.body,
      options.signal
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/loadBalancingRules` */
  async listLoadBalancingRules(
    options: LoadBalancerOptions
  ): Promise<LoadBalancerLoadBalancingRuleListResult> {
    return this.request<LoadBalancerLoadBalancingRuleListResult>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/loadBalancingRules",
        {
          subscriptionId: this.subscription(options),
          resourceGroupName: options.resourceGroupName,
          loadBalancerName: options.loadBalancerName,
        }
      ),
      this.commonQuery(options),
      undefined,
      options.signal
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/loadBalancingRules/{loadBalancingRuleName}` */
  async getLoadBalancingRule(options: ChildResourceOptions): Promise<LoadBalancingRule> {
    return this.request<LoadBalancingRule>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/loadBalancingRules/{loadBalancingRuleName}",
        {
          subscriptionId: this.subscription(options),
          resourceGroupName: options.resourceGroupName,
          loadBalancerName: options.loadBalancerName,
          loadBalancingRuleName: options.childResourceName,
        }
      ),
      this.commonQuery(options),
      undefined,
      options.signal
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/networkInterfaces` */
  async listLoadBalancerNetworkInterfaces(
    options: LoadBalancerOptions
  ): Promise<NetworkInterfaceListResult> {
    return this.request<NetworkInterfaceListResult>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/networkInterfaces",
        {
          subscriptionId: this.subscription(options),
          resourceGroupName: options.resourceGroupName,
          loadBalancerName: options.loadBalancerName,
        }
      ),
      this.commonQuery(options),
      undefined,
      options.signal
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/probes` */
  async listLoadBalancerProbes(options: LoadBalancerOptions): Promise<LoadBalancerProbeListResult> {
    return this.request<LoadBalancerProbeListResult>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/probes",
        {
          subscriptionId: this.subscription(options),
          resourceGroupName: options.resourceGroupName,
          loadBalancerName: options.loadBalancerName,
        }
      ),
      this.commonQuery(options),
      undefined,
      options.signal
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/probes/{probeName}` */
  async getLoadBalancerProbe(options: ChildResourceOptions): Promise<Probe> {
    return this.request<Probe>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/probes/{probeName}",
        {
          subscriptionId: this.subscription(options),
          resourceGroupName: options.resourceGroupName,
          loadBalancerName: options.loadBalancerName,
          probeName: options.childResourceName,
        }
      ),
      this.commonQuery(options),
      undefined,
      options.signal
    );
  }

  /** Token currently in use, sourced from the OAuth2 token source when configured. */
  private async currentToken(): Promise<string | undefined> {
    if (this.auth !== undefined) {
      const token = await this.auth.getToken();
      if (token !== undefined) {
        this.token = token;
        return token;
      }
    }
    return this.token;
  }

  /**
   * Single-flight OAuth refresh: every concurrent 401 awaits the same promise,
   * so exactly one refresh round-trip is performed. A refresh that echoes the
   * stale token, returns an empty token, or carries CRLF is rejected instead of
   * looping or injecting headers.
   */
  private async refreshToken(stale: string | undefined): Promise<string> {
    const auth = this.auth;
    if (auth === undefined || auth.refresh === undefined) {
      throw new SecurityError("No OAuth refresh handler configured");
    }
    if (this.refreshPromise === undefined) {
      const pending = auth.refresh(stale).then((fresh) => {
        const token = validateToken(fresh);
        if (token.length === 0) {
          throw new SecurityError("OAuth refresh returned an empty token");
        }
        if (token === stale) {
          throw new SecurityError("OAuth refresh returned the stale token");
        }
        this.token = token;
        return token;
      });
      this.refreshPromise = pending.finally(() => {
        this.refreshPromise = undefined;
      });
    }
    return this.refreshPromise;
  }

  private backoff(attempt: number): number {
    return this.baseDelayMs * (attempt + 1);
  }

  /** One HTTP attempt guarded by a timeout `AbortController` and the caller signal. */
  private async fetchOnce(
    url: URL,
    method: string,
    token: string | undefined,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<AttemptResult> {
    if (signal?.aborted) {
      throw new SecurityError("Request aborted");
    }
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, this.timeoutMs);
    const forwardAbort = (): void => controller.abort();
    signal?.addEventListener("abort", forwardAbort, { once: true });
    try {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
      }
      headers.set("Accept", "application/json");
      if (token !== undefined && token.length > 0) {
        headers.set("Authorization", `Bearer ${validateToken(token)}`);
      }
      let payload: string | undefined;
      if (body !== undefined) {
        assertSafeJson(body);
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(body);
      }
      const response = await this.fetchFn(url, {
        method,
        headers,
        body: payload,
        signal: controller.signal,
      });
      const text = await response.text();
      if (response.ok) {
        return {
          ok: true,
          status: response.status,
          body: parseBody(text, true, response.status),
          retryAfterMs: undefined,
        };
      }
      return {
        ok: false,
        status: response.status,
        body: parseBody(text, false, response.status),
        retryAfterMs: retryAfterMs(response),
      };
    } catch (error) {
      if (timedOut) {
        throw new TimeoutError(
          `Request timed out after ${this.timeoutMs}ms: ${method} ${url.pathname}`
        );
      }
      throw error;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", forwardAbort);
    }
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let attempt = 0;
    let refreshed = false;

    for (;;) {
      const token = await this.currentToken();
      let result: AttemptResult;
      try {
        result = await this.fetchOnce(url, method, token, body, signal);
      } catch (error) {
        if (error instanceof TimeoutError) {
          if (attempt < this.maxRetries) {
            await sleep(this.backoff(attempt));
            attempt += 1;
            continue;
          }
          throw error;
        }
        if (error instanceof SecurityError || signal?.aborted) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.backoff(attempt));
          attempt += 1;
          continue;
        }
        throw error;
      }

      if (result.ok) {
        return result.body as T;
      }

      if (result.status === 401 && !refreshed && this.auth?.refresh !== undefined) {
        refreshed = true;
        try {
          await this.refreshToken(token);
        } catch (error) {
          throw new SecurityError(
            redact(error instanceof Error ? error.message : "OAuth refresh failed", token)
          );
        }
        continue;
      }

      if (RETRYABLE_STATUS.has(result.status) && attempt < this.maxRetries) {
        await sleep(result.retryAfterMs ?? this.backoff(attempt));
        attempt += 1;
        continue;
      }

      throw new ApiError(
        redact(`HTTP ${result.status} for ${method} ${path}`, token),
        result.status,
        result.body,
        result.retryAfterMs
      );
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
