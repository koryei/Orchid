/**
 * Zero-dependency TypeScript SDK for the Azure Network management API
 * (virtualNetworks, api-version 2019-02-01).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 * No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-azure.com-network-virtualnetwork-2019-02-01-swagger.json`.
 *
 * Transport hardening: origin pinning (SSRF), path-segment validation
 * (traversal), header/CRLF injection rejection, bounded error messages with
 * credential redaction, and a single-flight OAuth refresh mutex.
 */
import { encodePathValue } from "./pathseg";
import type {
  IPAddressAvailabilityResult,
  PrepareNetworkPoliciesRequest,
  ResourceNavigationLinksListResult,
  ServiceAssociationLinksListResult,
  Subnet,
  SubnetListResult,
  TagsObject,
  VirtualNetwork,
  VirtualNetworkListResult,
  VirtualNetworkListUsageResult,
  VirtualNetworkPeering,
  VirtualNetworkPeeringListResult,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options shared by every method call. */
export interface CallOptions {
  /** Subscription id, overrides the client-level default. */
  subscriptionId?: string;
  /** `api-version` query value, overrides the client-level default. */
  apiVersion?: string;
  /** Caller supplied abort signal, combined with the per-attempt timeout. */
  signal?: AbortSignal;
  /** Extra request headers. */
  headers?: Record<string, string>;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions extends CallOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
}

/** Configuration for {@link AzureNetworkClient}. */
export interface AzureNetworkClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Default `api-version`, defaults to `2019-02-01`. */
  apiVersion?: string;
  /** Default subscription id used when a call does not pass one. */
  subscriptionId?: string;
  /** Static bearer token (an Azure AD access token). */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 30000. */
  timeoutMs?: number;
  /** Follow `azure-asyncoperation` / `location` on 202 responses. Defaults to false. */
  pollLongRunningOperations?: boolean;
  /** Maximum long-running-operation polls, defaults to 10. */
  maxPollAttempts?: number;
  /** Delay between long-running-operation polls in milliseconds, defaults to 100. */
  pollDelayMs?: number;
  /** Injectable delay function (used by tests to avoid real waiting). */
  sleep?: (ms: number) => Promise<void>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class AzureApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code?: string;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "AzureApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

/** Parsed response returned by the internal transport. */
interface RawResponse {
  status: number;
  headers: Headers;
  body: unknown;
}

const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-02-01";

/** Maximum number of query parameters accepted per request. */
const MAX_QUERY_PARAMS = 32;
/** Maximum length of a serialized query value. */
const MAX_QUERY_VALUE = 2048;
/** Maximum number of characters of a URL echoed back in an error message. */
const MAX_ERROR_URL = 512;
/** Upper bound applied to any server supplied Retry-After delay. */
const MAX_RETRY_AFTER_MS = 10_000;

/** Header names that must never be set from untrusted input. */
const FORBIDDEN_HEADERS = new Set(["host", "content-length", "transfer-encoding", "connection", "upgrade"]);

/** Placeholder substituted for anything that looks like a credential. */
const REDACTED = "[REDACTED]";

const SECRET_PATTERNS: readonly RegExp[] = [
  /bearer\s+[^\s,;]+/gi,
  /(authorization|access_token|refresh_token|id_token|client_secret|sig|token|api[-_]?key)["']?\s*[:=]\s*["']?[^\s&,;"']+/gi,
  /eyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}/g,
];

/**
 * Removes anything that looks like a bearer token, JWT or signed query
 * credential from a string that is about to be surfaced in an error message.
 */
export function redactSecrets(text: string): string {
  let out = text;
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern, REDACTED);
  }
  return out;
}

/**
 * Parses a `Retry-After` header, which may be either delta-seconds or an
 * HTTP-date, into a bounded millisecond delay.
 */
export function parseRetryAfter(raw: string | null | undefined, now = Date.now()): number | undefined {
  if (raw === null || raw === undefined) {
    return undefined;
  }
  const value = raw.trim();
  if (value.length === 0) {
    return undefined;
  }
  if (/^\d+(?:\.\d+)?$/.test(value)) {
    const seconds = Number(value);
    if (!Number.isFinite(seconds) || seconds <= 0) {
      return undefined;
    }
    return Math.min(seconds * 1000, MAX_RETRY_AFTER_MS);
  }
  const at = Date.parse(value);
  if (Number.isNaN(at)) {
    return undefined;
  }
  const delta = at - now;
  if (delta <= 0) {
    return undefined;
  }
  return Math.min(delta, MAX_RETRY_AFTER_MS);
}

function rejectHeaderInjection(value: string): string {
  if (/[\r\n\0]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR, LF or NUL");
  }
  return value;
}

function assertHeaderName(name: string): string {
  if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) {
    throw new Error(`Invalid header name: ${JSON.stringify(name.slice(0, 64))}`);
  }
  if (FORBIDDEN_HEADERS.has(name.toLowerCase())) {
    throw new Error(`Refusing to override transport-controlled header: ${name}`);
  }
  return name;
}

function encodeQueryComponent(raw: string): string {
  // Azure uses OData-style `$`-prefixed query names that must stay literal.
  return encodeURIComponent(raw).replace(/%24/g, "$");
}

function encodeQueryValue(raw: string): string {
  if (raw.length > MAX_QUERY_VALUE) {
    throw new Error(`Query value exceeds ${MAX_QUERY_VALUE} characters`);
  }
  if (/[\r\n\0]/.test(raw)) {
    throw new Error("Query value must not contain CR, LF or NUL");
  }
  return encodeQueryComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username || base.password) {
    throw new Error("Base URL must not embed credentials");
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  if (!resolved.startsWith("/") || resolved.startsWith("//")) {
    throw new Error(`Path template must be absolute: ${pathTemplate}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const entries = Object.entries(query ?? {}).filter(([, value]) => value !== undefined);
  if (entries.length > MAX_QUERY_PARAMS) {
    throw new Error(`Too many query parameters (${entries.length} > ${MAX_QUERY_PARAMS})`);
  }
  const pairs: string[] = [];
  for (const [key, value] of entries) {
    if (value === undefined) {
      continue;
    }
    pairs.push(`${encodeQueryComponent(key)}=${encodeQueryValue(String(value))}`);
  }
  const search = pairs.length > 0 ? `?${pairs.join("&")}` : "";
  return `${base.origin}${basePath}${resolved}${search}`;
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function errorCode(body: unknown): string | undefined {
  if (!body || typeof body !== "object" || !("error" in body)) {
    return undefined;
  }
  const inner = (body as { error?: unknown }).error;
  if (!inner || typeof inner !== "object" || !("code" in inner)) {
    return undefined;
  }
  const code = (inner as { code?: unknown }).code;
  return typeof code === "string" ? code.slice(0, 128) : undefined;
}

function isRetryable(err: unknown): boolean {
  if (err instanceof AzureApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleepWithTimer(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function operationUrl(headers: Headers): string | undefined {
  return (
    headers.get("azure-asyncoperation") ??
    headers.get("location") ??
    headers.get("operation-location") ??
    undefined
  );
}

function sameOrigin(candidate: string, origin: string): boolean {
  try {
    return new URL(candidate).origin === origin;
  } catch {
    return false;
  }
}

function safeUrlForMessage(url: string): string {
  const redacted = redactSecrets(url);
  return redacted.length > MAX_ERROR_URL ? `${redacted.slice(0, MAX_ERROR_URL)}[TRUNCATED]` : redacted;
}

/** Typed client for the Azure Network (virtualNetworks) management API. */
export class AzureNetworkClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId?: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly pollLongRunning: boolean;
  private readonly maxPollAttempts: number;
  private readonly pollDelayMs: number;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly origin: string;
  private inflightToken?: Promise<string | undefined>;

  constructor(options: AzureNetworkClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.token = options.token;
    this.getToken = options.getToken;
    this.defaultHeaders = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.pollLongRunning = options.pollLongRunningOperations ?? false;
    this.maxPollAttempts = options.maxPollAttempts ?? 10;
    this.pollDelayMs = options.pollDelayMs ?? 100;
    this.sleep = options.sleep ?? sleepWithTimer;
    const parsed = new URL(this.baseUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${parsed.protocol}`);
    }
    this.origin = parsed.origin;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, this.pathParams(opts), this.query(opts));
    this.assertPinned(url);
    const res = await this.execute(method, url, opts);
    return res.body as T;
  }

  /**
   * Like {@link AzureNetworkClient.request} but follows the Azure long-running
   * operation protocol when `pollLongRunningOperations` is enabled.
   */
  async requestLongRunning<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, this.pathParams(opts), this.query(opts));
    this.assertPinned(url);
    let res = await this.execute(method, url, opts);
    if (!this.pollLongRunning || res.status !== 202) {
      return res.body as T;
    }
    let pollUrl = operationUrl(res.headers);
    for (let attempt = 0; pollUrl && attempt < this.maxPollAttempts; attempt += 1) {
      if (!sameOrigin(pollUrl, this.origin)) {
        break;
      }
      await this.sleep(this.pollDelayMs);
      res = await this.execute("GET", pollUrl, { signal: opts.signal });
      if (res.status !== 202) {
        break;
      }
      pollUrl = operationUrl(res.headers) ?? pollUrl;
    }
    return res.body as T;
  }

  /** Rejects any URL that escaped the configured origin. */
  private assertPinned(url: string): void {
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      throw new Error("Refusing to request a malformed URL");
    }
    if (parsed.origin !== this.origin) {
      throw new Error(`Refusing to request a cross-origin URL (${parsed.origin})`);
    }
    if (parsed.username || parsed.password) {
      throw new Error("Refusing to request a URL with embedded credentials");
    }
  }

  /**
   * Single-flight token resolution: concurrent callers share one in-flight
   * `getToken` promise so a refresh race cannot issue duplicate exchanges or
   * leak a stale token.
   */
  private async resolveToken(): Promise<string | undefined> {
    if (this.token !== undefined) {
      return this.token;
    }
    if (!this.getToken) {
      return undefined;
    }
    const existing = this.inflightToken;
    if (existing) {
      return existing;
    }
    const pending: Promise<string | undefined> = Promise.resolve()
      .then(() => this.getToken?.())
      .finally(() => {
        if (this.inflightToken === pending) {
          this.inflightToken = undefined;
        }
      });
    this.inflightToken = pending;
    return pending;
  }

  private pathParams(opts: RequestOptions): Record<string, string | number | boolean> {
    const params: Record<string, string | number | boolean> = { ...(opts.pathParams ?? {}) };
    if (params["subscriptionId"] === undefined) {
      const subscription = opts.subscriptionId ?? this.subscriptionId;
      if (subscription !== undefined) {
        params["subscriptionId"] = subscription;
      }
    }
    return params;
  }

  private query(opts: RequestOptions): Record<string, string | number | boolean | undefined> {
    return { "api-version": opts.apiVersion ?? this.apiVersion, ...(opts.query ?? {}) };
  }

  /** Sleeps for the backoff delay but wakes up immediately when aborted. */
  private wait(ms: number, signal?: AbortSignal): Promise<void> {
    if (!signal) {
      return this.sleep(ms);
    }
    if (signal.aborted) {
      return Promise.reject(new Error("Request aborted"));
    }
    return new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        signal.removeEventListener("abort", onAbort);
        resolve();
      }, ms);
      const onAbort = (): void => {
        clearTimeout(timer);
        reject(new Error("Request aborted"));
      };
      signal.addEventListener("abort", onAbort, { once: true });
    });
  }

  private async execute(method: string, url: string, opts: RequestOptions): Promise<RawResponse> {
    for (let attempt = 0; ; attempt += 1) {
      if (opts.signal?.aborted) {
        throw new Error("Request aborted");
      }
      try {
        return await this.attempt(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err) || opts.signal?.aborted) {
          throw err;
        }
        const delay =
          err instanceof AzureApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * 2 ** attempt;
        await this.wait(delay, opts.signal);
      }
    }
  }

  private async attempt(method: string, url: string, opts: RequestOptions): Promise<RawResponse> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.defaultHeaders)) {
      headers.set(assertHeaderName(key), rejectHeaderInjection(value));
    }
    for (const [key, value] of Object.entries(opts.headers ?? {})) {
      headers.set(assertHeaderName(key), rejectHeaderInjection(value));
    }
    const bearer = await this.resolveToken();
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    if (opts.body !== undefined && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    const controller = new AbortController();
    const external = opts.signal;
    const onAbort = (): void => controller.abort();
    external?.addEventListener("abort", onAbort, { once: true });
    if (external?.aborted) {
      controller.abort();
    }
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, {
        method,
        headers,
        body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
        signal: controller.signal,
      });
      const parsed = parseBody(await response.text());
      if (response.ok) {
        return { status: response.status, headers: response.headers, body: parsed };
      }
      const error = new AzureApiError(
        redactSecrets(`HTTP ${response.status} for ${method} ${safeUrlForMessage(url)}`),
        response.status,
        parsed,
        errorCode(parsed)
      );
      if (RETRYABLE_STATUS.has(response.status)) {
        const retryAfterMs = parseRetryAfter(response.headers.get("Retry-After"));
        if (retryAfterMs !== undefined) {
          error.retryAfterMs = retryAfterMs;
        }
      }
      throw error;
    } finally {
      clearTimeout(timer);
      external?.removeEventListener("abort", onAbort);
    }
  }

  // ---- virtual networks ---------------------------------------------------

  /** `listAllVirtualNetworks` - Gets all virtual networks in a subscription. */
  listAllVirtualNetworks(opts: CallOptions = {}): Promise<VirtualNetworkListResult> {
    return this.request<VirtualNetworkListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks",
      opts
    );
  }

  /** `listVirtualNetworks` - Gets all virtual networks in a resource group. */
  listVirtualNetworks(resourceGroupName: string, opts: CallOptions = {}): Promise<VirtualNetworkListResult> {
    return this.request<VirtualNetworkListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks",
      { ...opts, pathParams: { resourceGroupName } }
    );
  }

  /** `getVirtualNetwork` - Gets the specified virtual network by resource group. */
  getVirtualNetwork(
    resourceGroupName: string,
    virtualNetworkName: string,
    opts: CallOptions & { expand?: string } = {}
  ): Promise<VirtualNetwork> {
    const { expand, ...rest } = opts;
    return this.request<VirtualNetwork>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
      { ...rest, pathParams: { resourceGroupName, virtualNetworkName }, query: { $expand: expand } }
    );
  }

  /** `createOrUpdateVirtualNetwork` - Creates or updates a virtual network. */
  createOrUpdateVirtualNetwork(
    resourceGroupName: string,
    virtualNetworkName: string,
    body: VirtualNetwork,
    opts: CallOptions = {}
  ): Promise<VirtualNetwork> {
    return this.requestLongRunning<VirtualNetwork>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
      { ...opts, pathParams: { resourceGroupName, virtualNetworkName }, body }
    );
  }

  /** `updateVirtualNetworkTags` - Updates a virtual network tags. */
  updateVirtualNetworkTags(
    resourceGroupName: string,
    virtualNetworkName: string,
    body: TagsObject,
    opts: CallOptions = {}
  ): Promise<VirtualNetwork> {
    return this.requestLongRunning<VirtualNetwork>(
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
      { ...opts, pathParams: { resourceGroupName, virtualNetworkName }, body }
    );
  }

  /** `deleteVirtualNetwork` - Deletes the specified virtual network. */
  deleteVirtualNetwork(
    resourceGroupName: string,
    virtualNetworkName: string,
    opts: CallOptions = {}
  ): Promise<void> {
    return this.requestLongRunning<void>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
      { ...opts, pathParams: { resourceGroupName, virtualNetworkName } }
    );
  }

  /** `checkIpAddressAvailability` - Checks whether a private IP address is available. */
  checkIpAddressAvailability(
    resourceGroupName: string,
    virtualNetworkName: string,
    ipAddress: string,
    opts: CallOptions = {}
  ): Promise<IPAddressAvailabilityResult> {
    return this.request<IPAddressAvailabilityResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/CheckIPAddressAvailability",
      { ...opts, pathParams: { resourceGroupName, virtualNetworkName }, query: { ipAddress } }
    );
  }

  /** `listVirtualNetworkUsage` - Lists usage stats. */
  listVirtualNetworkUsage(
    resourceGroupName: string,
    virtualNetworkName: string,
    opts: CallOptions = {}
  ): Promise<VirtualNetworkListUsageResult> {
    return this.request<VirtualNetworkListUsageResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/usages",
      { ...opts, pathParams: { resourceGroupName, virtualNetworkName } }
    );
  }

  // ---- subnets ------------------------------------------------------------

  /** `listSubnets` - Gets all subnets in a virtual network. */
  listSubnets(
    resourceGroupName: string,
    virtualNetworkName: string,
    opts: CallOptions = {}
  ): Promise<SubnetListResult> {
    return this.request<SubnetListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets",
      { ...opts, pathParams: { resourceGroupName, virtualNetworkName } }
    );
  }

  /** `getSubnet` - Gets the specified subnet. */
  getSubnet(
    resourceGroupName: string,
    virtualNetworkName: string,
    subnetName: string,
    opts: CallOptions & { expand?: string } = {}
  ): Promise<Subnet> {
    const { expand, ...rest } = opts;
    return this.request<Subnet>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
      {
        ...rest,
        pathParams: { resourceGroupName, virtualNetworkName, subnetName },
        query: { $expand: expand },
      }
    );
  }

  /** `createOrUpdateSubnet` - Creates or updates a subnet. */
  createOrUpdateSubnet(
    resourceGroupName: string,
    virtualNetworkName: string,
    subnetName: string,
    body: Subnet,
    opts: CallOptions = {}
  ): Promise<Subnet> {
    return this.requestLongRunning<Subnet>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
      { ...opts, pathParams: { resourceGroupName, virtualNetworkName, subnetName }, body }
    );
  }

  /** `deleteSubnet` - Deletes the specified subnet. */
  deleteSubnet(
    resourceGroupName: string,
    virtualNetworkName: string,
    subnetName: string,
    opts: CallOptions = {}
  ): Promise<void> {
    return this.requestLongRunning<void>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
      { ...opts, pathParams: { resourceGroupName, virtualNetworkName, subnetName } }
    );
  }

  /** `prepareNetworkPolicies` - Prepares a subnet by applying network intent policies. */
  prepareNetworkPolicies(
    resourceGroupName: string,
    virtualNetworkName: string,
    subnetName: string,
    body: PrepareNetworkPoliciesRequest,
    opts: CallOptions = {}
  ): Promise<void> {
    return this.requestLongRunning<void>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}/PrepareNetworkPolicies",
      { ...opts, pathParams: { resourceGroupName, virtualNetworkName, subnetName }, body }
    );
  }

  /** `getResourceNavigationLinks` - Gets resource navigation links for a subnet. */
  getResourceNavigationLinks(
    resourceGroupName: string,
    virtualNetworkName: string,
    subnetName: string,
    opts: CallOptions = {}
  ): Promise<ResourceNavigationLinksListResult> {
    return this.request<ResourceNavigationLinksListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}/ResourceNavigationLinks",
      { ...opts, pathParams: { resourceGroupName, virtualNetworkName, subnetName } }
    );
  }

  /** `getServiceAssociationLinks` - Gets service association links for a subnet. */
  getServiceAssociationLinks(
    resourceGroupName: string,
    virtualNetworkName: string,
    subnetName: string,
    opts: CallOptions = {}
  ): Promise<ServiceAssociationLinksListResult> {
    return this.request<ServiceAssociationLinksListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}/ServiceAssociationLinks",
      { ...opts, pathParams: { resourceGroupName, virtualNetworkName, subnetName } }
    );
  }

  // ---- virtual network peerings -------------------------------------------

  /** `listVirtualNetworkPeerings` - Gets all virtual network peerings in a virtual network. */
  listVirtualNetworkPeerings(
    resourceGroupName: string,
    virtualNetworkName: string,
    opts: CallOptions = {}
  ): Promise<VirtualNetworkPeeringListResult> {
    return this.request<VirtualNetworkPeeringListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings",
      { ...opts, pathParams: { resourceGroupName, virtualNetworkName } }
    );
  }

  /** `getVirtualNetworkPeering` - Gets the specified virtual network peering. */
  getVirtualNetworkPeering(
    resourceGroupName: string,
    virtualNetworkName: string,
    virtualNetworkPeeringName: string,
    opts: CallOptions = {}
  ): Promise<VirtualNetworkPeering> {
    return this.request<VirtualNetworkPeering>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
      { ...opts, pathParams: { resourceGroupName, virtualNetworkName, virtualNetworkPeeringName } }
    );
  }

  /** `createOrUpdateVirtualNetworkPeering` - Creates or updates a peering. */
  createOrUpdateVirtualNetworkPeering(
    resourceGroupName: string,
    virtualNetworkName: string,
    virtualNetworkPeeringName: string,
    body: VirtualNetworkPeering,
    opts: CallOptions = {}
  ): Promise<VirtualNetworkPeering> {
    return this.requestLongRunning<VirtualNetworkPeering>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
      { ...opts, pathParams: { resourceGroupName, virtualNetworkName, virtualNetworkPeeringName }, body }
    );
  }

  /** `deleteVirtualNetworkPeering` - Deletes the specified virtual network peering. */
  deleteVirtualNetworkPeering(
    resourceGroupName: string,
    virtualNetworkName: string,
    virtualNetworkPeeringName: string,
    opts: CallOptions = {}
  ): Promise<void> {
    return this.requestLongRunning<void>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
      { ...opts, pathParams: { resourceGroupName, virtualNetworkName, virtualNetworkPeeringName } }
    );
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks",
    operationId: "listAllVirtualNetworks",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks",
    operationId: "listVirtualNetworks",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
    operationId: "getVirtualNetwork",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
    operationId: "createOrUpdateVirtualNetwork",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
    operationId: "updateVirtualNetworkTags",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
    operationId: "deleteVirtualNetwork",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/CheckIPAddressAvailability",
    operationId: "checkIpAddressAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/usages",
    operationId: "listVirtualNetworkUsage",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets",
    operationId: "listSubnets",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
    operationId: "getSubnet",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
    operationId: "createOrUpdateSubnet",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
    operationId: "deleteSubnet",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}/PrepareNetworkPolicies",
    operationId: "prepareNetworkPolicies",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}/ResourceNavigationLinks",
    operationId: "getResourceNavigationLinks",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}/ServiceAssociationLinks",
    operationId: "getServiceAssociationLinks",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings",
    operationId: "listVirtualNetworkPeerings",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
    operationId: "getVirtualNetworkPeering",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
    operationId: "createOrUpdateVirtualNetworkPeering",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
    operationId: "deleteVirtualNetworkPeering",
  },
];
