/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API
 * (virtual networks, subnets and peerings) version 2017-03-01.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks",
    operationId: "VirtualNetworks_ListAll",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks",
    operationId: "VirtualNetworks_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
    operationId: "VirtualNetworks_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
    operationId: "VirtualNetworks_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
    operationId: "VirtualNetworks_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/CheckIPAddressAvailability",
    operationId: "VirtualNetworks_CheckIPAddressAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets",
    operationId: "Subnets_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
    operationId: "Subnets_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
    operationId: "Subnets_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
    operationId: "Subnets_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/usages",
    operationId: "VirtualNetworks_ListUsage",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings",
    operationId: "VirtualNetworkPeerings_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
    operationId: "VirtualNetworkPeerings_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
    operationId: "VirtualNetworkPeerings_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
    operationId: "VirtualNetworkPeerings_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Generic Azure resource envelope shared by every payload. */
export interface AzureResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly etag?: string;
  readonly [key: string]: unknown;
}

/** Address space of a virtual network. */
export interface AddressSpace {
  readonly addressPrefixes?: readonly string[];
}

/** DHCP options (custom DNS servers) of a virtual network. */
export interface DhcpOptions {
  readonly dnsServers?: readonly string[];
}

/** Subnet resource inside a virtual network. */
export interface Subnet extends AzureResource {
  readonly properties?: {
    readonly addressPrefix?: string;
    readonly provisioningState?: string;
    readonly [key: string]: unknown;
  };
}

/** Peering between two virtual networks. */
export interface VirtualNetworkPeering extends AzureResource {
  readonly properties?: {
    readonly allowForwardedTraffic?: boolean;
    readonly allowGatewayTransit?: boolean;
    readonly allowVirtualNetworkAccess?: boolean;
    readonly peeringState?: string;
    readonly provisioningState?: string;
    readonly useRemoteGateways?: boolean;
    readonly [key: string]: unknown;
  };
}

/** Virtual network resource. */
export interface VirtualNetwork extends AzureResource {
  readonly properties?: {
    readonly addressSpace?: AddressSpace;
    readonly dhcpOptions?: DhcpOptions;
    readonly provisioningState?: string;
    readonly resourceGuid?: string;
    readonly subnets?: readonly Subnet[];
    readonly virtualNetworkPeerings?: readonly VirtualNetworkPeering[];
  };
}

/** Paged list of virtual networks. */
export interface VirtualNetworkListResult {
  readonly value?: readonly VirtualNetwork[];
  readonly nextLink?: string;
}

/** Paged list of subnets. */
export interface SubnetListResult {
  readonly value?: readonly Subnet[];
  readonly nextLink?: string;
}

/** Paged list of peerings. */
export interface VirtualNetworkPeeringListResult {
  readonly value?: readonly VirtualNetworkPeering[];
  readonly nextLink?: string;
}

/** Usage entry for a subnet of a virtual network. */
export interface VirtualNetworkUsage {
  readonly currentValue?: number;
  readonly id?: string;
  readonly limit?: number;
  readonly name?: { readonly localizedValue?: string; readonly value?: string };
  readonly unit?: string;
}

/** Paged list of virtual network usages. */
export interface VirtualNetworkListUsageResult {
  readonly value?: readonly VirtualNetworkUsage[];
  readonly nextLink?: string;
}

/** Result of the private IP availability probe. */
export interface IPAddressAvailabilityResult {
  readonly available?: boolean;
  readonly availableIPAddresses?: readonly string[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** Management endpoint, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure subscription id used for every request path. */
  subscriptionId?: string;
  /** `api-version` query value, defaults to `2017-03-01`. */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** Resource group used when a call does not pass one explicitly. */
  resourceGroupName?: string;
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
  /** Single-flight OAuth token refresh callback, used when a request returns 401. */
  refreshToken?: () => Promise<string>;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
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

/** Error thrown when untrusted input would escape its origin, path or header context. */
export class SecurityError extends Error {
  readonly vector: string;

  constructor(vector: string, message: string) {
    super(`[${vector}] ${message}`);
    this.name = "SecurityError";
    this.vector = vector;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-03-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ALLOWED_PROTOCOLS = new Set<string>(["https:", "http:"]);
const DEFAULT_MAX_JSON_DEPTH = 64;
const DEFAULT_MAX_JSON_BYTES = 1_048_576;
const SECRET_PATTERN =
  /(?<=Bearer\s)[A-Za-z0-9._~+/=-]{4,}|\beyJ[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}|\b(?:access|refresh|id)_token\b\s*[:=]\s*"?[^"\s,&}]+/gi;
const REDACTED = "[REDACTED]";

/** Strip bearer tokens, JWT-shaped strings and token assignments from any text. */
export function redactSecrets(text: string): string {
  return text.replace(SECRET_PATTERN, REDACTED);
}

function sanitizeHeader(value: string, label: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new SecurityError("header-injection", `Invalid CRLF sequence in ${label}`);
  }
  return value;
}

function sanitizeHeaderValue(value: string): string {
  return sanitizeHeader(value, "header value");
}

function validateOrigin(value: string): string {
  if (/[\s\\\u0000-\u001f]/.test(value)) {
    throw new SecurityError("ssrf", "Rejected control characters in URL");
  }
  const parsed = new URL(value);
  if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
    throw new SecurityError("ssrf", `Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new SecurityError("ssrf", "Rejected credentials embedded in URL");
  }
  return value;
}

function normalizeHost(host: string): string {
  const lower = host.trim().toLowerCase().replace(/\.+$/, "");
  if (lower.startsWith("[")) {
    const end = lower.indexOf("]");
    if (end > 0) {
      return lower.slice(1, end);
    }
  }
  return lower.replace(/:\d+$/, "");
}

function isLoopbackHost(host: string): boolean {
  if (host === "localhost" || host.endsWith(".localhost") || host === "::1" || host === "0:0:0:0:0:0:0:1") {
    return true;
  }
  if (/^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host)) {
    return true;
  }
  const mapped = /^::ffff:(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/.exec(host);
  return mapped !== null && isLoopbackHost(mapped[1] ?? "");
}

function isPrivateHost(host: string): boolean {
  if (isLoopbackHost(host) || host === "0.0.0.0" || host === "::" || host === "metadata.google.internal") {
    return true;
  }
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host) || /^192\.168\./.test(host)) {
    return true;
  }
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) {
    return true;
  }
  return /^169\.254\./.test(host) || /^fe80:/.test(host) || /^f[cd][0-9a-f]{2}:/.test(host);
}

/**
 * Path or query segments that would traverse out of their parent collection,
 * whether plain (`..`), percent-encoded (`%2e%2e`) or double-encoded
 * (`%252e%252e`), or that would split a segment (`/`, `\`, `?`, `#`).
 */
function hasTraversalSegment(segment: string): boolean {
  let value = segment;
  for (let i = 0; i < 3; i += 1) {
    const decoded = value.replace(/%25/gi, "%");
    if (decoded === value) {
      break;
    }
    value = decoded;
  }
  const normalized = value.replace(/%2e/gi, ".").replace(/%2f|%5c|%3f|%23/gi, "/").toLowerCase();
  if (normalized.includes("..") || normalized.includes("/") || normalized.includes("\\")) {
    return true;
  }
  return normalized.includes("?") || normalized.includes("#");
}

function validatePath(rawPath: string): string {
  if (/[\u0000-\u001f\u007f]/.test(rawPath)) {
    throw new SecurityError("crlf-injection", "Rejected control characters in request path");
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(rawPath) || rawPath.startsWith("//")) {
    throw new SecurityError("ssrf", "Rejected absolute URL as request path");
  }
  if (rawPath.includes("\\") || rawPath.includes("://")) {
    throw new SecurityError("path-traversal", "Rejected backslashes or scheme in request path");
  }
  for (const segment of rawPath.split(/[/?#]/)) {
    if (hasTraversalSegment(segment)) {
      throw new SecurityError("path-traversal", "Rejected path traversal sequence in request path");
    }
  }
  return rawPath;
}

function sanitizePathSegment(value: string, name: string): string {
  if (value.length === 0) {
    throw new SecurityError("path-traversal", `Missing required path parameter: ${name}`);
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new SecurityError("crlf-injection", `Rejected control characters in path parameter: ${name}`);
  }
  if (hasTraversalSegment(value)) {
    throw new SecurityError("path-traversal", `Rejected path traversal sequence in path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

function sanitizeQueryValue(value: QueryValue, name: string): string | null {
  if (value === undefined || value === null || value === "") {
    return null;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  if (/[\r\n\u0000]/.test(value)) {
    throw new SecurityError("crlf-injection", `Rejected control characters in query parameter: ${name}`);
  }
  return value;
}

function sanitizeJson(value: unknown, depth = 0, maxDepth = DEFAULT_MAX_JSON_DEPTH): unknown {
  if (depth > maxDepth) {
    throw new SecurityError("payload-dos", `JSON payload exceeds the maximum nesting depth of ${maxDepth}`);
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeJson(entry, depth + 1, maxDepth));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (key === "__proto__" || key === "constructor" || key === "prototype") {
        throw new SecurityError("prototype-pollution", `Rejected dangerous JSON key: ${key}`);
      }
      out[key] = sanitizeJson(entry, depth + 1, maxDepth);
    }
    return out;
  }
  return value;
}

/** Reject deeply nested JSON before it reaches any Zod schema (denial of service). */
export function assertSafeJsonDepth(value: unknown, maxDepth = DEFAULT_MAX_JSON_DEPTH): void {
  sanitizeJson(value, 0, maxDepth);
}

/** Reject oversized JSON payloads before parsing (denial of service). */
export function assertPayloadSize(payload: string, maxBytes = DEFAULT_MAX_JSON_BYTES): void {
  if (payload.length > maxBytes) {
    throw new SecurityError("payload-dos", `Payload of ${payload.length} bytes exceeds the ${maxBytes} byte limit`);
  }
}

function requireSegment(value: string | undefined, name: string): string {
  if (value === undefined || value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  return value;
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
  assertPayloadSize(text);
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Single-flight OAuth token holder: every request records the token generation
 * it started with, so concurrent 401 responses share exactly one refresh and a
 * request that already used a fresh token never triggers another one.
 */
export class TokenRefresher {
  private token: string | undefined;
  private pending: Promise<string> | undefined;
  private readonly refresh: (() => Promise<string>) | undefined;
  private completed = 0;

  constructor(token?: string, refresh?: () => Promise<string>) {
    this.token = token;
    this.refresh = refresh;
  }

  /** Current token value, if any. */
  current(): string | undefined {
    return this.token;
  }

  /** Monotonic token generation, incremented after every successful refresh. */
  generation(): number {
    return this.completed;
  }

  /** Number of completed refreshes. */
  get refreshes(): number {
    return this.completed;
  }

  /** Whether a refresh handler is configured. */
  canRefresh(): boolean {
    return this.refresh !== undefined;
  }

  /** Refresh once per token generation, sharing the in-flight promise. */
  refreshOnce(): Promise<string> {
    if (this.pending) {
      return this.pending;
    }
    if (!this.refresh) {
      return Promise.reject(new SecurityError("auth-race", "No token refresh handler is configured"));
    }
    this.pending = this.refresh()
      .then((next) => {
        this.token = next;
        this.completed += 1;
        return next;
      })
      .finally(() => {
        this.pending = undefined;
      });
    return this.pending;
  }
}

interface AttemptConfig {
  method: string;
  url: URL;
  headers: Headers;
  payload: string | undefined;
  signal: AbortSignal;
  timeoutMs: number;
  maxRetries: number;
  baseDelayMs: number;
  fetchFn: FetchLike;
  auth: TokenRefresher;
  path: string;
}

async function fetchWithRetry(config: AttemptConfig): Promise<Response> {
  let lastError: unknown = null;
  for (let attempt = 0; attempt <= config.maxRetries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), config.timeoutMs);
    const forwardAbort = (): void => controller.abort();
    config.signal.addEventListener("abort", forwardAbort, { once: true });
    const generation = config.auth.generation();
    try {
      const token = config.auth.current();
      if (token !== undefined) {
        config.headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
      }
      const response = await config.fetchFn(config.url, {
        method: config.method,
        headers: config.headers,
        body: config.payload,
        signal: controller.signal,
      });
      if (response.status === 401 && config.auth.canRefresh() && generation === config.auth.generation()) {
        await config.auth.refreshOnce();
        continue;
      }
      if (RETRYABLE_STATUS.has(response.status) && attempt < config.maxRetries) {
        await sleep(retryDelay(response, attempt, config.baseDelayMs));
        continue;
      }
      return response;
    } catch (error) {
      lastError = error;
      if (attempt < config.maxRetries) {
        await sleep(config.baseDelayMs * (attempt + 1));
        continue;
      }
      throw error;
    } finally {
      clearTimeout(timer);
      config.signal.removeEventListener("abort", forwardAbort);
    }
  }
  if (lastError instanceof Error) {
    throw lastError;
  }
  throw new Error(`Request failed: ${config.method} ${config.path}`);
}

function retryDelay(response: Response, attempt: number, baseDelayMs: number): number {
  const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Typed client for the Azure Network Management API (2017-03-01).
 *
 * Every untrusted value (origin, path parameter, query value, header, JSON
 * body) is validated before it reaches `fetch`, so origin overrides, path
 * traversal, prototype pollution, CRLF injection and payload bombs are refused
 * with a {@link SecurityError}.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const vnets = await client.listAllVirtualNetworks();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string | undefined;
  private readonly apiVersion: string;
  private readonly resourceGroupName: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly auth: TokenRefresher;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.resourceGroupName = options.resourceGroupName;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.auth = new TokenRefresher(options.accessToken, options.refreshToken);
  }

  /** Fill `{placeholder}` segments of an OpenAPI path template, refusing traversal payloads. */
  expandPath(template: string, params: Readonly<Record<string, string>>): string {
    return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = params[name];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${name}`);
      }
      return sanitizePathSegment(value, name);
    });
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const safePath = validatePath(path);
    const rawBase = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const base = validateOrigin(rawBase);
    const relative = safePath.startsWith("/") ? safePath : `/${safePath}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new SecurityError("ssrf", `Unsupported protocol: ${url.protocol}`);
    }
    const baseUrl = new URL(base);
    if (url.origin !== baseUrl.origin) {
      throw new SecurityError("ssrf", "URL origin mismatch (SSRF blocked)");
    }
    if (url.username !== "" || url.password !== "") {
      throw new SecurityError("ssrf", "Rejected credentials embedded in URL");
    }
    const host = normalizeHost(url.hostname);
    if (isPrivateHost(host) && !isPrivateHost(normalizeHost(baseUrl.hostname))) {
      throw new SecurityError("ssrf", "Rejected request to a private network address");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (key === "__proto__" || key === "constructor" || key === "prototype") {
        throw new SecurityError("prototype-pollution", `Rejected dangerous query parameter: ${key}`);
      }
      const sanitized = sanitizeQueryValue(value, key);
      if (sanitized !== null) {
        url.searchParams.set(key, sanitized);
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks`. */
  async listAllVirtualNetworks(
    params: { subscriptionId?: string } = {},
    options: RequestOptions = {}
  ): Promise<VirtualNetworkListResult> {
    const subscriptionId = requireSegment(params.subscriptionId ?? this.subscriptionId, "subscriptionId");
    return this.request<VirtualNetworkListResult>(
      "GET",
      this.expandPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks", {
        subscriptionId,
      }),
      {},
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks`. */
  async listVirtualNetworks(
    params: { resourceGroupName?: string; subscriptionId?: string } = {},
    options: RequestOptions = {}
  ): Promise<VirtualNetworkListResult> {
    const subscriptionId = requireSegment(params.subscriptionId ?? this.subscriptionId, "subscriptionId");
    const resourceGroupName = requireSegment(params.resourceGroupName ?? this.resourceGroupName, "resourceGroupName");
    return this.request<VirtualNetworkListResult>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks",
        { subscriptionId, resourceGroupName }
      ),
      {},
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}`. */
  async getVirtualNetwork(
    params: {
      virtualNetworkName: string;
      resourceGroupName?: string;
      subscriptionId?: string;
      expand?: string;
    },
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    const subscriptionId = requireSegment(params.subscriptionId ?? this.subscriptionId, "subscriptionId");
    const resourceGroupName = requireSegment(params.resourceGroupName ?? this.resourceGroupName, "resourceGroupName");
    return this.request<VirtualNetwork>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
        { subscriptionId, resourceGroupName, virtualNetworkName: params.virtualNetworkName }
      ),
      { "$expand": params.expand },
      options
    );
  }

  /** `PUT .../virtualNetworks/{virtualNetworkName}`. */
  async createOrUpdateVirtualNetwork(
    params: {
      virtualNetworkName: string;
      body: VirtualNetwork;
      resourceGroupName?: string;
      subscriptionId?: string;
    },
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    const subscriptionId = requireSegment(params.subscriptionId ?? this.subscriptionId, "subscriptionId");
    const resourceGroupName = requireSegment(params.resourceGroupName ?? this.resourceGroupName, "resourceGroupName");
    return this.request<VirtualNetwork>(
      "PUT",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
        { subscriptionId, resourceGroupName, virtualNetworkName: params.virtualNetworkName }
      ),
      {},
      options,
      params.body
    );
  }

  /** `DELETE .../virtualNetworks/{virtualNetworkName}`. */
  async deleteVirtualNetwork(
    params: { virtualNetworkName: string; resourceGroupName?: string; subscriptionId?: string },
    options: RequestOptions = {}
  ): Promise<void> {
    const subscriptionId = requireSegment(params.subscriptionId ?? this.subscriptionId, "subscriptionId");
    const resourceGroupName = requireSegment(params.resourceGroupName ?? this.resourceGroupName, "resourceGroupName");
    await this.request<void>(
      "DELETE",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
        { subscriptionId, resourceGroupName, virtualNetworkName: params.virtualNetworkName }
      ),
      {},
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/CheckIPAddressAvailability`. */
  async checkIpAddressAvailability(
    params: {
      virtualNetworkName: string;
      ipAddress?: string;
      resourceGroupName?: string;
      subscriptionId?: string;
    },
    options: RequestOptions = {}
  ): Promise<IPAddressAvailabilityResult> {
    const subscriptionId = requireSegment(params.subscriptionId ?? this.subscriptionId, "subscriptionId");
    const resourceGroupName = requireSegment(params.resourceGroupName ?? this.resourceGroupName, "resourceGroupName");
    return this.request<IPAddressAvailabilityResult>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/CheckIPAddressAvailability",
        { subscriptionId, resourceGroupName, virtualNetworkName: params.virtualNetworkName }
      ),
      { ipAddress: params.ipAddress },
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/subnets`. */
  async listSubnets(
    params: { virtualNetworkName: string; resourceGroupName?: string; subscriptionId?: string },
    options: RequestOptions = {}
  ): Promise<SubnetListResult> {
    const subscriptionId = requireSegment(params.subscriptionId ?? this.subscriptionId, "subscriptionId");
    const resourceGroupName = requireSegment(params.resourceGroupName ?? this.resourceGroupName, "resourceGroupName");
    return this.request<SubnetListResult>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets",
        { subscriptionId, resourceGroupName, virtualNetworkName: params.virtualNetworkName }
      ),
      {},
      options
    );
  }

  /** `GET .../subnets/{subnetName}`. */
  async getSubnet(
    params: {
      virtualNetworkName: string;
      subnetName: string;
      resourceGroupName?: string;
      subscriptionId?: string;
      expand?: string;
    },
    options: RequestOptions = {}
  ): Promise<Subnet> {
    const subscriptionId = requireSegment(params.subscriptionId ?? this.subscriptionId, "subscriptionId");
    const resourceGroupName = requireSegment(params.resourceGroupName ?? this.resourceGroupName, "resourceGroupName");
    return this.request<Subnet>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
        {
          subscriptionId,
          resourceGroupName,
          virtualNetworkName: params.virtualNetworkName,
          subnetName: params.subnetName,
        }
      ),
      { "$expand": params.expand },
      options
    );
  }

  /** `PUT .../subnets/{subnetName}`. */
  async createOrUpdateSubnet(
    params: {
      virtualNetworkName: string;
      subnetName: string;
      body: Subnet;
      resourceGroupName?: string;
      subscriptionId?: string;
    },
    options: RequestOptions = {}
  ): Promise<Subnet> {
    const subscriptionId = requireSegment(params.subscriptionId ?? this.subscriptionId, "subscriptionId");
    const resourceGroupName = requireSegment(params.resourceGroupName ?? this.resourceGroupName, "resourceGroupName");
    return this.request<Subnet>(
      "PUT",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
        {
          subscriptionId,
          resourceGroupName,
          virtualNetworkName: params.virtualNetworkName,
          subnetName: params.subnetName,
        }
      ),
      {},
      options,
      params.body
    );
  }

  /** `DELETE .../subnets/{subnetName}`. */
  async deleteSubnet(
    params: { virtualNetworkName: string; subnetName: string; resourceGroupName?: string; subscriptionId?: string },
    options: RequestOptions = {}
  ): Promise<void> {
    const subscriptionId = requireSegment(params.subscriptionId ?? this.subscriptionId, "subscriptionId");
    const resourceGroupName = requireSegment(params.resourceGroupName ?? this.resourceGroupName, "resourceGroupName");
    await this.request<void>(
      "DELETE",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
        {
          subscriptionId,
          resourceGroupName,
          virtualNetworkName: params.virtualNetworkName,
          subnetName: params.subnetName,
        }
      ),
      {},
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/usages`. */
  async listUsage(
    params: { virtualNetworkName: string; resourceGroupName?: string; subscriptionId?: string },
    options: RequestOptions = {}
  ): Promise<VirtualNetworkListUsageResult> {
    const subscriptionId = requireSegment(params.subscriptionId ?? this.subscriptionId, "subscriptionId");
    const resourceGroupName = requireSegment(params.resourceGroupName ?? this.resourceGroupName, "resourceGroupName");
    return this.request<VirtualNetworkListUsageResult>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/usages",
        { subscriptionId, resourceGroupName, virtualNetworkName: params.virtualNetworkName }
      ),
      {},
      options
    );
  }

  /** `GET .../virtualNetworkPeerings`. */
  async listPeerings(
    params: { virtualNetworkName: string; resourceGroupName?: string; subscriptionId?: string },
    options: RequestOptions = {}
  ): Promise<VirtualNetworkPeeringListResult> {
    const subscriptionId = requireSegment(params.subscriptionId ?? this.subscriptionId, "subscriptionId");
    const resourceGroupName = requireSegment(params.resourceGroupName ?? this.resourceGroupName, "resourceGroupName");
    return this.request<VirtualNetworkPeeringListResult>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings",
        { subscriptionId, resourceGroupName, virtualNetworkName: params.virtualNetworkName }
      ),
      {},
      options
    );
  }

  /** `GET .../virtualNetworkPeerings/{virtualNetworkPeeringName}`. */
  async getPeering(
    params: {
      virtualNetworkName: string;
      virtualNetworkPeeringName: string;
      resourceGroupName?: string;
      subscriptionId?: string;
    },
    options: RequestOptions = {}
  ): Promise<VirtualNetworkPeering> {
    const subscriptionId = requireSegment(params.subscriptionId ?? this.subscriptionId, "subscriptionId");
    const resourceGroupName = requireSegment(params.resourceGroupName ?? this.resourceGroupName, "resourceGroupName");
    return this.request<VirtualNetworkPeering>(
      "GET",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
        {
          subscriptionId,
          resourceGroupName,
          virtualNetworkName: params.virtualNetworkName,
          virtualNetworkPeeringName: params.virtualNetworkPeeringName,
        }
      ),
      {},
      options
    );
  }

  /** `PUT .../virtualNetworkPeerings/{virtualNetworkPeeringName}`. */
  async createOrUpdatePeering(
    params: {
      virtualNetworkName: string;
      virtualNetworkPeeringName: string;
      body: VirtualNetworkPeering;
      resourceGroupName?: string;
      subscriptionId?: string;
    },
    options: RequestOptions = {}
  ): Promise<VirtualNetworkPeering> {
    const subscriptionId = requireSegment(params.subscriptionId ?? this.subscriptionId, "subscriptionId");
    const resourceGroupName = requireSegment(params.resourceGroupName ?? this.resourceGroupName, "resourceGroupName");
    return this.request<VirtualNetworkPeering>(
      "PUT",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
        {
          subscriptionId,
          resourceGroupName,
          virtualNetworkName: params.virtualNetworkName,
          virtualNetworkPeeringName: params.virtualNetworkPeeringName,
        }
      ),
      {},
      options,
      params.body
    );
  }

  /** `DELETE .../virtualNetworkPeerings/{virtualNetworkPeeringName}`. */
  async deletePeering(
    params: {
      virtualNetworkName: string;
      virtualNetworkPeeringName: string;
      resourceGroupName?: string;
      subscriptionId?: string;
    },
    options: RequestOptions = {}
  ): Promise<void> {
    const subscriptionId = requireSegment(params.subscriptionId ?? this.subscriptionId, "subscriptionId");
    const resourceGroupName = requireSegment(params.resourceGroupName ?? this.resourceGroupName, "resourceGroupName");
    await this.request<void>(
      "DELETE",
      this.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
        {
          subscriptionId,
          resourceGroupName,
          virtualNetworkName: params.virtualNetworkName,
          virtualNetworkPeeringName: params.virtualNetworkPeeringName,
        }
      ),
      {},
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(sanitizeHeader(key, "header name"), sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    let payload: string | undefined;
    if (body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(sanitizeJson(body));
      assertPayloadSize(payload);
    }
    const controller = new AbortController();
    const response = await fetchWithRetry({
      method,
      url,
      headers,
      payload,
      signal: options.signal ?? controller.signal,
      timeoutMs: this.timeoutMs,
      maxRetries: this.maxRetries,
      baseDelayMs: this.baseDelayMs,
      fetchFn: this.fetchFn,
      auth: this.auth,
      path,
    });
    const text = await response.text();
    const parsed = parseBody(text, response.ok);
    if (response.ok) {
      return parsed as T;
    }
    if (response.status === 401) {
      throw new ApiError(`HTTP 401 for ${method} ${path}: authentication failed`, 401, parsed);
    }
    throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
