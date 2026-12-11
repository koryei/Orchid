/**
 * Zero-dependency TypeScript SDK for the Azure Network Virtual Networks REST API
 * (Microsoft.Network 2018-08-01). Pure Web Standards: fetch, URL, Headers, AbortController.
 */
import { ENDPOINTS, type EndpointRow } from "./endpoints.js";
import {
  MAX_PARAM_LENGTH,
  UnsafeInputError,
  assertSafeHeader,
  assertSafeQueryValue,
  buildPath,
  redactSecrets,
} from "./security.js";
import type {
  AccessTokenSource,
  CheckIPAddressAvailabilityParams,
  ClientOptions,
  CreatePeeringParams,
  CreateSubnetParams,
  CreateVirtualNetworkParams,
  IPAddressAvailabilityResult,
  PeeringScope,
  ResourceGroupScope,
  SdkEndpoint,
  Subnet,
  SubnetListResult,
  SubnetScope,
  SubscriptionScope,
  UpdateVirtualNetworkParams,
  VirtualNetwork,
  VirtualNetworkListResult,
  VirtualNetworkListUsageResult,
  VirtualNetworkPeering,
  VirtualNetworkPeeringListResult,
  VirtualNetworkScope,
} from "./types.js";

export * from "./types.js";
export { UnsafeInputError, buildPath, parseSafeJson, redactSecrets, sanitizePathParam } from "./security.js";

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ENDPOINTS.map((row: EndpointRow) => ({
  method: row.method,
  path: row.path,
  operationId: row.operationId,
}));

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-08-01";
const ALLOWED_HOST_SUFFIXES = ["azure.com", "azure.net", "localhost", "test", "invalid"] as const;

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

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new UnsafeInputError(`${name} is required`);
  }
  if (value.length > MAX_PARAM_LENGTH) {
    throw new UnsafeInputError(`${name} is too long`);
  }
  return value;
}

function requireBody<T>(body: T | undefined | null): T {
  if (body === undefined || body === null) {
    throw new UnsafeInputError("body is required");
  }
  return body;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Resolves the base URL and refuses anything that is not http(s) or an allow-listed host. */
function resolveBase(baseUrl: string): URL {
  let base: URL;
  try {
    base = new URL(baseUrl);
  } catch {
    throw new UnsafeInputError("Invalid base URL");
  }
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new UnsafeInputError(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username || base.password) {
    throw new UnsafeInputError("Base URL must not embed credentials");
  }
  const host = base.hostname.toLowerCase();
  const allowed = ALLOWED_HOST_SUFFIXES.some((suffix) => host === suffix || host.endsWith(`.${suffix}`));
  if (!allowed) {
    throw new UnsafeInputError("Base URL host is not allow-listed (SSRF blocked)");
  }
  return base;
}

/** Single-flight token refresh: concurrent callers share one in-flight provider promise. */
class TokenCache {
  private readonly source: AccessTokenSource | undefined;
  private inflight: Promise<string> | null = null;
  private cached: string | null = null;
  private refreshes = 0;

  constructor(source: AccessTokenSource | undefined) {
    this.source = source;
  }

  get refreshCount(): number {
    return this.refreshes;
  }

  async get(): Promise<string | null> {
    if (this.source === undefined) return null;
    if (typeof this.source === "string") return this.source;
    if (this.cached !== null) return this.cached;
    if (this.inflight === null) {
      this.refreshes += 1;
      this.inflight = this.source()
        .then((token) => {
          if (typeof token !== "string" || token.length === 0) {
            throw new UnsafeInputError("Token provider returned an empty token");
          }
          this.cached = token;
          return token;
        })
        .catch((error: unknown) => {
          const detail = redactSecrets(error instanceof Error ? error.message : "unknown error");
          throw new UnsafeInputError(`Token refresh failed: ${detail}`);
        })
        .finally(() => {
          this.inflight = null;
        });
    }
    return this.inflight;
  }
}

export class VirtualNetworkClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;
  private readonly tokens: TokenCache;

  constructor(options: ClientOptions = {}) {
    const base = resolveBase(options.baseUrl ?? DEFAULT_BASE_URL);
    this.baseUrl = base.origin + base.pathname.replace(/\/+$/, "");
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.tokens = new TokenCache(options.accessToken);
  }

  /** Number of token provider invocations (single-flight dedupe is observable). */
  get tokenRefreshCount(): number {
    return this.tokens.refreshCount;
  }

  private buildUrl(path: string, query: Record<string, string | number | undefined>): string {
    const base = new URL(this.baseUrl);
    if (!path.startsWith("/") || path.includes("://") || path.startsWith("//")) {
      throw new UnsafeInputError("Refusing to build a URL from a non-absolute or absolute-override path");
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path}`);
    if (url.origin !== base.origin) {
      throw new UnsafeInputError("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        assertSafeQueryValue(key, text);
        url.searchParams.set(key, text);
      }
    }
    return url.toString();
  }

  /** One generic request driver: every endpoint row goes through it. */
  private async call<T>(
    operationId: string,
    params: object,
    query: Record<string, string | number | undefined> = {},
    body?: unknown
  ): Promise<T> {
    const row = ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!row) {
      throw new UnsafeInputError(`Unknown operation: ${operationId}`);
    }
    const source = params as unknown as Record<string, unknown>;
    const pathParams: Record<string, string> = {};
    for (const key of row.pathParams) {
      const value = source[key];
      if (typeof value !== "string") {
        throw new UnsafeInputError(`${key} is required`);
      }
      pathParams[key] = requireValue(key, value);
    }
    return this.request<T>(row.method, buildPath(row.path, pathParams), query, body);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | number | undefined>,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        assertSafeHeader(key, value);
        headers.set(key, value);
      }
      const token = await this.tokens.get();
      if (token !== null) {
        assertSafeHeader("authorization", `Bearer ${token}`);
        headers.set("Authorization", `Bearer ${token}`);
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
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
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof UnsafeInputError) {
          throw error;
        }
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Gets all virtual networks in a subscription. */
  async listAllVirtualNetworks(params: SubscriptionScope): Promise<VirtualNetworkListResult | undefined> {
    return this.call<VirtualNetworkListResult | undefined>("VirtualNetworks_ListAll", params);
  }

  /** Gets all virtual networks in a resource group. */
  async listVirtualNetworks(params: ResourceGroupScope): Promise<VirtualNetworkListResult | undefined> {
    return this.call<VirtualNetworkListResult | undefined>("VirtualNetworks_List", params);
  }

  /** Deletes the specified virtual network. */
  async deleteVirtualNetwork(params: VirtualNetworkScope): Promise<void> {
    await this.call<undefined>("VirtualNetworks_Delete", params);
  }

  /** Gets the specified virtual network by resource group. */
  async getVirtualNetwork(
    params: VirtualNetworkScope & { expand?: string }
  ): Promise<VirtualNetwork | undefined> {
    return this.call<VirtualNetwork | undefined>("VirtualNetworks_Get", params, { $expand: params.expand });
  }

  /** Updates a virtual network tags. */
  async updateVirtualNetworkTags(params: UpdateVirtualNetworkParams): Promise<VirtualNetwork | undefined> {
    return this.call<VirtualNetwork | undefined>(
      "VirtualNetworks_UpdateTags",
      params,
      {},
      requireBody(params.body)
    );
  }

  /** Creates or updates a virtual network in the specified resource group. */
  async createOrUpdateVirtualNetwork(
    params: CreateVirtualNetworkParams
  ): Promise<VirtualNetwork | undefined> {
    return this.call<VirtualNetwork | undefined>(
      "VirtualNetworks_CreateOrUpdate",
      params,
      {},
      requireBody(params.body)
    );
  }

  /** Checks whether a private IP address is available for use. */
  async checkIPAddressAvailability(
    params: CheckIPAddressAvailabilityParams
  ): Promise<IPAddressAvailabilityResult | undefined> {
    return this.call<IPAddressAvailabilityResult | undefined>(
      "VirtualNetworks_CheckIPAddressAvailability",
      params,
      { ipAddress: requireValue("ipAddress", params.ipAddress) }
    );
  }

  /** Gets all subnets in a virtual network. */
  async listSubnets(params: VirtualNetworkScope): Promise<SubnetListResult | undefined> {
    return this.call<SubnetListResult | undefined>("Subnets_List", params);
  }

  /** Deletes the specified subnet. */
  async deleteSubnet(params: SubnetScope): Promise<void> {
    await this.call<undefined>("Subnets_Delete", params);
  }

  /** Gets the specified subnet by virtual network and resource group. */
  async getSubnet(params: SubnetScope & { expand?: string }): Promise<Subnet | undefined> {
    return this.call<Subnet | undefined>("Subnets_Get", params, { $expand: params.expand });
  }

  /** Creates or updates a subnet in the specified virtual network. */
  async createOrUpdateSubnet(params: CreateSubnetParams): Promise<Subnet | undefined> {
    return this.call<Subnet | undefined>("Subnets_CreateOrUpdate", params, {}, requireBody(params.body));
  }

  /** Lists usage stats for a virtual network. */
  async listVirtualNetworkUsage(params: VirtualNetworkScope): Promise<VirtualNetworkListUsageResult | undefined> {
    return this.call<VirtualNetworkListUsageResult | undefined>("VirtualNetworks_ListUsage", params);
  }

  /** Gets all virtual network peerings in a virtual network. */
  async listVirtualNetworkPeerings(
    params: VirtualNetworkScope
  ): Promise<VirtualNetworkPeeringListResult | undefined> {
    return this.call<VirtualNetworkPeeringListResult | undefined>("VirtualNetworkPeerings_List", params);
  }

  /** Deletes the specified virtual network peering. */
  async deleteVirtualNetworkPeering(params: PeeringScope): Promise<void> {
    await this.call<undefined>("VirtualNetworkPeerings_Delete", params);
  }

  /** Gets the specified virtual network peering. */
  async getVirtualNetworkPeering(params: PeeringScope): Promise<VirtualNetworkPeering | undefined> {
    return this.call<VirtualNetworkPeering | undefined>("VirtualNetworkPeerings_Get", params);
  }

  /** Creates or updates a peering in the specified virtual network. */
  async createOrUpdateVirtualNetworkPeering(
    params: CreatePeeringParams
  ): Promise<VirtualNetworkPeering | undefined> {
    return this.call<VirtualNetworkPeering | undefined>(
      "VirtualNetworkPeerings_CreateOrUpdate",
      params,
      {},
      requireBody(params.body)
    );
  }

  /** Lists all virtual networks across all pages using the nextLink cursor. */
  async listAllVirtualNetworksPaged(params: SubscriptionScope): Promise<VirtualNetwork[]> {
    const collected: VirtualNetwork[] = [];
    let page = await this.listAllVirtualNetworks(params);
    while (page) {
      collected.push(...(page.value ?? []));
      const next = page.nextLink;
      if (!next) break;
      const nextUrl = new URL(next);
      if (nextUrl.origin !== new URL(this.baseUrl).origin) {
        throw new UnsafeInputError("nextLink origin mismatch (SSRF blocked)");
      }
      page = await this.request<VirtualNetworkListResult | undefined>(
        "GET",
        nextUrl.pathname,
        Object.fromEntries(nextUrl.searchParams.entries())
      );
    }
    return collected;
  }
}

export function createClient(options: ClientOptions = {}): VirtualNetworkClient {
  return new VirtualNetworkClient(options);
}
