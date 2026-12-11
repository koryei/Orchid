import {
  MAX_PARAM_LENGTH,
  assertSafePath,
  assertSafeQueryKey,
  assertSafeQueryValue,
  normalizeToken,
  redactSecret,
  sanitizeHeaderValue,
  serializeBody,
} from "./security.js";
import {
  ApiError,
  type ClientOptions,
  type ExpandOptions,
  type FetchLike,
  type IPAddressAvailabilityResult,
  type QueryValue,
  type RequestOptions,
  type Subnet,
  type SubnetListResult,
  type TagsObject,
  type VirtualNetwork,
  type VirtualNetworkListResult,
  type VirtualNetworkListUsageResult,
  type VirtualNetworkPeering,
  type VirtualNetworkPeeringListResult,
} from "./types.js";

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-07-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const MAX_RETRY_DELAY_MS = 2_000;
const MAX_RETRIES_LIMIT = 5;
const MAX_TIMEOUT_MS = 600_000;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

const VNET = "{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}";

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function clamp(value: number, min: number, max: number, fallback: number): number {
  return Number.isFinite(value) ? Math.min(Math.max(value, min), max) : fallback;
}

/** Parse the configured base URL once so every request can be origin-checked. */
function parseOrigin(baseUrl: string): string {
  try {
    return new URL(baseUrl).origin;
  } catch {
    throw new Error("Invalid base URL");
  }
}

/** Decode up to three times so double-encoded traversal is caught too. */
function fullyDecode(value: string): string {
  let decoded = value;
  for (let round = 0; round < 3; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      return decoded;
    }
    if (next === decoded) {
      return decoded;
    }
    decoded = next;
  }
  return decoded;
}

function encodeSegment(key: string, value: string): string {
  if (value.length > MAX_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${key}`);
  }
  if (CONTROL_CHARS.test(value) || value.includes("\\")) {
    throw new Error(`Unsafe characters in path parameter: ${key}`);
  }
  const decoded = fullyDecode(value);
  if (decoded === "." || decoded === ".." || decoded.includes("/") || decoded.includes("\\")) {
    throw new Error("Path traversal segment rejected");
  }
  if (CONTROL_CHARS.test(decoded)) {
    throw new Error(`Unsafe characters in path parameter: ${key}`);
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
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
 * Typed client for the Azure Virtual Network management API.
 *
 * @example
 * const client = new VirtualNetworkClient({ token: process.env.AZURE_TOKEN });
 * const networks = await client.listAllVirtualNetworks(subscriptionId);
 */
export class VirtualNetworkClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly origin: string;
  private token: string | undefined;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private refreshInFlight: Promise<string> | null = null;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.origin = parseOrigin(this.baseUrl);
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token === undefined ? undefined : normalizeToken(options.token);
    this.tokenProvider = options.tokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = clamp(options.timeoutMs ?? 15_000, 1, MAX_TIMEOUT_MS, 15_000);
    this.maxRetries = clamp(options.maxRetries ?? 2, 0, MAX_RETRIES_LIMIT, 2);
    this.baseDelayMs = clamp(options.baseDelayMs ?? 50, 0, MAX_RETRY_DELAY_MS, 50);
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    assertSafePath(path);
    if (/^[A-Za-z][A-Za-z0-9+.-]*:\/\//.test(path)) {
      throw new Error("Absolute URL rejected in request path");
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    let url: URL;
    try {
      url = new URL(`${base}${relative}`);
    } catch {
      throw new Error("Invalid request URL");
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.username.length > 0 || url.password.length > 0) {
      throw new Error("Credentials are not allowed in the base URL");
    }
    if (url.origin !== this.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      assertSafeQueryKey(key);
      const text = String(value);
      assertSafeQueryValue(key, text);
      url.searchParams.set(key, text);
    }
    return url;
  }

  /** Resolve a bearer token, sharing one refresh between concurrent callers. */
  private async currentToken(): Promise<string | undefined> {
    const provider = this.tokenProvider;
    if (provider === undefined) {
      return this.token;
    }
    if (this.token !== undefined) {
      return this.token;
    }
    if (this.refreshInFlight === null) {
      this.refreshInFlight = (async (): Promise<string> => {
        try {
          const fresh = normalizeToken(await provider());
          this.token = fresh;
          return fresh;
        } finally {
          this.refreshInFlight = null;
        }
      })();
    }
    return this.refreshInFlight;
  }

  /** Drop a rejected token so the next call performs exactly one refresh. */
  private invalidateToken(): void {
    if (this.tokenProvider !== undefined) {
      this.token = undefined;
    }
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks` - gets all virtual networks in a subscription. */
  async listAllVirtualNetworks(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks", {
      subscriptionId,
    });
    return this.send<VirtualNetworkListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/...` - gets all virtual networks in a resource group. */
  async listVirtualNetworks(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkListResult> {
    const path = fillPath(`/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks`, {
      subscriptionId,
      resourceGroupName,
    });
    return this.send<VirtualNetworkListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE ${VNET}` - deletes the specified virtual network. */
  async deleteVirtualNetwork(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(`/subscriptions/${VNET}`, { subscriptionId, resourceGroupName, virtualNetworkName });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET ${VNET}` - gets the specified virtual network by resource group. */
  async getVirtualNetwork(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    params: ExpandOptions = {},
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    const path = fillPath(`/subscriptions/${VNET}`, { subscriptionId, resourceGroupName, virtualNetworkName });
    return this.send<VirtualNetwork>("GET", path, {
      query: { "$expand": params.expand },
      signal: options.signal,
    });
  }

  /** `PATCH ${VNET}` - updates a virtual network tags. */
  async updateVirtualNetworkTags(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    const path = fillPath(`/subscriptions/${VNET}`, { subscriptionId, resourceGroupName, virtualNetworkName });
    return this.send<VirtualNetwork>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT ${VNET}` - creates or updates a virtual network. */
  async createOrUpdateVirtualNetwork(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    body: VirtualNetwork,
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    const path = fillPath(`/subscriptions/${VNET}`, { subscriptionId, resourceGroupName, virtualNetworkName });
    return this.send<VirtualNetwork>("PUT", path, { body, signal: options.signal });
  }

  /** `GET ${VNET}/CheckIPAddressAvailability` - checks whether a private IP address is available. */
  async checkIpAddressAvailability(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    params: { ipAddress?: string } = {},
    options: RequestOptions = {}
  ): Promise<IPAddressAvailabilityResult> {
    const path = fillPath(`/subscriptions/${VNET}/CheckIPAddressAvailability`, {
      subscriptionId,
      resourceGroupName,
      virtualNetworkName,
    });
    return this.send<IPAddressAvailabilityResult>("GET", path, {
      query: { ipAddress: params.ipAddress },
      signal: options.signal,
    });
  }

  /** `GET ${VNET}/subnets` - gets all subnets in a virtual network. */
  async listSubnets(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    options: RequestOptions = {}
  ): Promise<SubnetListResult> {
    const path = fillPath(`/subscriptions/${VNET}/subnets`, { subscriptionId, resourceGroupName, virtualNetworkName });
    return this.send<SubnetListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE ${VNET}/subnets/{subnetName}` - deletes the specified subnet. */
  async deleteSubnet(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    subnetName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(`/subscriptions/${VNET}/subnets/{subnetName}`, {
      subscriptionId,
      resourceGroupName,
      virtualNetworkName,
      subnetName,
    });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET ${VNET}/subnets/{subnetName}` - gets the specified subnet. */
  async getSubnet(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    subnetName: string,
    params: ExpandOptions = {},
    options: RequestOptions = {}
  ): Promise<Subnet> {
    const path = fillPath(`/subscriptions/${VNET}/subnets/{subnetName}`, {
      subscriptionId,
      resourceGroupName,
      virtualNetworkName,
      subnetName,
    });
    return this.send<Subnet>("GET", path, {
      query: { "$expand": params.expand },
      signal: options.signal,
    });
  }

  /** `PUT ${VNET}/subnets/{subnetName}` - creates or updates a subnet. */
  async createOrUpdateSubnet(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    subnetName: string,
    body: Subnet,
    options: RequestOptions = {}
  ): Promise<Subnet> {
    const path = fillPath(`/subscriptions/${VNET}/subnets/{subnetName}`, {
      subscriptionId,
      resourceGroupName,
      virtualNetworkName,
      subnetName,
    });
    return this.send<Subnet>("PUT", path, { body, signal: options.signal });
  }

  /** `GET ${VNET}/usages` - lists usage stats. */
  async listVirtualNetworkUsage(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkListUsageResult> {
    const path = fillPath(`/subscriptions/${VNET}/usages`, { subscriptionId, resourceGroupName, virtualNetworkName });
    return this.send<VirtualNetworkListUsageResult>("GET", path, { signal: options.signal });
  }

  /** `GET ${VNET}/virtualNetworkPeerings` - gets all peerings in a virtual network. */
  async listVirtualNetworkPeerings(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkPeeringListResult> {
    const path = fillPath(`/subscriptions/${VNET}/virtualNetworkPeerings`, {
      subscriptionId,
      resourceGroupName,
      virtualNetworkName,
    });
    return this.send<VirtualNetworkPeeringListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE ${VNET}/virtualNetworkPeerings/{virtualNetworkPeeringName}` - deletes a peering. */
  async deleteVirtualNetworkPeering(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    virtualNetworkPeeringName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(`/subscriptions/${VNET}/virtualNetworkPeerings/{virtualNetworkPeeringName}`, {
      subscriptionId,
      resourceGroupName,
      virtualNetworkName,
      virtualNetworkPeeringName,
    });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET ${VNET}/virtualNetworkPeerings/{virtualNetworkPeeringName}` - gets a peering. */
  async getVirtualNetworkPeering(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    virtualNetworkPeeringName: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkPeering> {
    const path = fillPath(`/subscriptions/${VNET}/virtualNetworkPeerings/{virtualNetworkPeeringName}`, {
      subscriptionId,
      resourceGroupName,
      virtualNetworkName,
      virtualNetworkPeeringName,
    });
    return this.send<VirtualNetworkPeering>("GET", path, { signal: options.signal });
  }

  /** `PUT ${VNET}/virtualNetworkPeerings/{virtualNetworkPeeringName}` - creates or updates a peering. */
  async createOrUpdateVirtualNetworkPeering(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    virtualNetworkPeeringName: string,
    body: VirtualNetworkPeering,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkPeering> {
    const path = fillPath(`/subscriptions/${VNET}/virtualNetworkPeerings/{virtualNetworkPeeringName}`, {
      subscriptionId,
      resourceGroupName,
      virtualNetworkName,
      virtualNetworkPeeringName,
    });
    return this.send<VirtualNetworkPeering>("PUT", path, { body, signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : serializeBody(options.body);
    let lastError: unknown = null;
    let refreshed = false;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const token = await this.currentToken();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          assertSafeQueryKey(key);
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (token !== undefined && token.length > 0) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
        }
        if (response.status === 401 && this.tokenProvider !== undefined && !refreshed) {
          refreshed = true;
          this.invalidateToken();
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        const message = error instanceof Error ? error.message : "request failed";
        throw new Error(redactSecret(message, token));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(redactSecret(lastError.message, this.token));
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, MAX_RETRY_DELAY_MS);
    }
    return Math.min(this.baseDelayMs * (attempt + 1), MAX_RETRY_DELAY_MS);
  }
}

/** Convenience factory mirroring `new VirtualNetworkClient(options)`. */
export function createClient(options: ClientOptions = {}): VirtualNetworkClient {
  return new VirtualNetworkClient(options);
}
