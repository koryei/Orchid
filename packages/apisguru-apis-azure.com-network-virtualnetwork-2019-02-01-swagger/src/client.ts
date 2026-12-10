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
 */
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

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function encodeQueryComponent(raw: string): string {
  // Azure uses OData-style `$`-prefixed query names that must stay literal.
  return encodeURIComponent(raw).replace(/%24/g, "$");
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
  const pairs: string[] = [];
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined) {
      continue;
    }
    pairs.push(`${encodeQueryComponent(key)}=${encodeQueryComponent(String(value))}`);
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
  return typeof code === "string" ? code : undefined;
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
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, this.pathParams(opts), this.query(opts));
    const res = await this.execute(method, url, opts);
    return res.body as T;
  }

  /**
   * Like {@link AzureNetworkClient.request} but follows the Azure long-running
   * operation protocol when `pollLongRunningOperations` is enabled.
   */
  async requestLongRunning<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, this.pathParams(opts), this.query(opts));
    let res = await this.execute(method, url, opts);
    if (!this.pollLongRunning || res.status !== 202) {
      return res.body as T;
    }
    const origin = new URL(this.baseUrl).origin;
    let pollUrl = operationUrl(res.headers);
    for (let attempt = 0; pollUrl && attempt < this.maxPollAttempts; attempt += 1) {
      if (!sameOrigin(pollUrl, origin)) {
        break;
      }
      await this.sleep(this.pollDelayMs);
      res = await this.execute("GET", pollUrl, {});
      if (res.status !== 202) {
        break;
      }
      pollUrl = operationUrl(res.headers) ?? pollUrl;
    }
    return res.body as T;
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

  private async execute(method: string, url: string, opts: RequestOptions): Promise<RawResponse> {
    for (let attempt = 0; ; attempt += 1) {
      try {
        return await this.attempt(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const delay =
          err instanceof AzureApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * 2 ** attempt;
        await this.sleep(delay);
      }
    }
  }

  private async attempt(method: string, url: string, opts: RequestOptions): Promise<RawResponse> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.defaultHeaders)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    for (const [key, value] of Object.entries(opts.headers ?? {})) {
      headers.set(key, rejectHeaderInjection(value));
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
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
        `HTTP ${response.status} for ${method} ${url}`,
        response.status,
        parsed,
        errorCode(parsed)
      );
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 10_000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
      external?.removeEventListener("abort", onAbort);
    }
  }

  // ---- virtual networks ---------------------------------------------------

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks` - Gets all virtual networks in a subscription. */
  listAllVirtualNetworks(opts: CallOptions = {}): Promise<VirtualNetworkListResult> {
    return this.request<VirtualNetworkListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks",
      opts
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks` - Gets all virtual networks in a resource group. */
  listVirtualNetworks(resourceGroupName: string, opts: CallOptions = {}): Promise<VirtualNetworkListResult> {
    return this.request<VirtualNetworkListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks",
      { ...opts, pathParams: { resourceGroupName } }
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}` - Gets the specified virtual network by resource group. */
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

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}` - Creates or updates a virtual network. */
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

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}` - Updates a virtual network tags. */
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

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}` - Deletes the specified virtual network. */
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

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/CheckIPAddressAvailability` - Checks whether a private IP address is available for use. */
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

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/usages` - Lists usage stats. */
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

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets` - Gets all subnets in a virtual network. */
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

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}` - Gets the specified subnet. */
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

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}` - Creates or updates a subnet. */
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

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}` - Deletes the specified subnet. */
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

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}/PrepareNetworkPolicies` - Prepares a subnet by applying network intent policies. */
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

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}/ResourceNavigationLinks` - Gets resource navigation links for a subnet. */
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

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}/ServiceAssociationLinks` - Gets service association links for a subnet. */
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

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings` - Gets all virtual network peerings in a virtual network. */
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

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}` - Gets the specified virtual network peering. */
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

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}` - Creates or updates a peering. */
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

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}` - Deletes the specified peering. */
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
