/**
 * Zero-dependency TypeScript SDK for the Azure Virtual Network management API
 * (`apisguru-apis-azure.com-network-virtualnetwork-2019-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every outbound path, query, header and body is validated by
 * {@link ./security.ts} before it reaches the network.
 */
import {
  ApiError,
  type ClientOptions,
  type FetchLike,
  type IPAddressAvailabilityResult,
  type PeeringParams,
  type PrepareNetworkPoliciesRequest,
  type QueryValue,
  type RequestOptions,
  type ResourceGroupParams,
  type ResourceNavigationLinksListResult,
  type ServiceAssociationLinksListResult,
  type Subnet,
  type SubnetListResult,
  type SubnetParams,
  type SubscriptionParams,
  type TagsObject,
  type UnprepareNetworkPoliciesRequest,
  type VirtualNetwork,
  type VirtualNetworkListResult,
  type VirtualNetworkListUsageResult,
  type VirtualNetworkParams,
  type VirtualNetworkPeering,
  type VirtualNetworkPeeringListResult,
} from "./models";
import {
  assertSafeHeaderName,
  assertSafeHeaderValue,
  assertSafePath,
  assertSafePathSegment,
  assertSafeQueryEntry,
  redactSecrets,
  sanitizeJson,
} from "./security";

export * from "./models";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const VNETS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks";
const VNET = `${VNETS}/{virtualNetworkName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks", operationId: "VirtualNetworks_ListAll" },
  { method: "GET", path: VNETS, operationId: "VirtualNetworks_List" },
  { method: "DELETE", path: VNET, operationId: "VirtualNetworks_Delete" },
  { method: "GET", path: VNET, operationId: "VirtualNetworks_Get" },
  { method: "PATCH", path: VNET, operationId: "VirtualNetworks_UpdateTags" },
  { method: "PUT", path: VNET, operationId: "VirtualNetworks_CreateOrUpdate" },
  { method: "GET", path: `${VNET}/CheckIPAddressAvailability`, operationId: "VirtualNetworks_CheckIPAddressAvailability" },
  { method: "GET", path: `${VNET}/subnets`, operationId: "Subnets_List" },
  { method: "DELETE", path: `${VNET}/subnets/{subnetName}`, operationId: "Subnets_Delete" },
  { method: "GET", path: `${VNET}/subnets/{subnetName}`, operationId: "Subnets_Get" },
  { method: "PUT", path: `${VNET}/subnets/{subnetName}`, operationId: "Subnets_CreateOrUpdate" },
  { method: "POST", path: `${VNET}/subnets/{subnetName}/PrepareNetworkPolicies`, operationId: "Subnets_PrepareNetworkPolicies" },
  { method: "GET", path: `${VNET}/subnets/{subnetName}/ResourceNavigationLinks`, operationId: "ResourceNavigationLinks_List" },
  { method: "GET", path: `${VNET}/subnets/{subnetName}/ServiceAssociationLinks`, operationId: "ServiceAssociationLinks_List" },
  { method: "POST", path: `${VNET}/subnets/{subnetName}/UnprepareNetworkPolicies`, operationId: "Subnets_UnprepareNetworkPolicies" },
  { method: "GET", path: `${VNET}/usages`, operationId: "VirtualNetworks_ListUsage" },
  { method: "GET", path: `${VNET}/virtualNetworkPeerings`, operationId: "VirtualNetworkPeerings_List" },
  { method: "DELETE", path: `${VNET}/virtualNetworkPeerings/{virtualNetworkPeeringName}`, operationId: "VirtualNetworkPeerings_Delete" },
  { method: "GET", path: `${VNET}/virtualNetworkPeerings/{virtualNetworkPeeringName}`, operationId: "VirtualNetworkPeerings_Get" },
  { method: "PUT", path: `${VNET}/virtualNetworkPeerings/{virtualNetworkPeeringName}`, operationId: "VirtualNetworkPeerings_CreateOrUpdate" },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const HTTP_PROTOCOLS = new Set(["http:", "https:"]);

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
 * const client = new OrchidClient({ accessToken: token });
 * const networks = await client.virtualNetworksListAll({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private accessToken: string | undefined;
  private refreshPromise: Promise<string | undefined> | null = null;
  private readonly apiVersion: string;
  private readonly refreshOAuth: (() => Promise<string | undefined>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.refreshOAuth = options.refreshOAuth;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const parsedBase = new URL(base);
    if (!HTTP_PROTOCOLS.has(parsedBase.protocol)) {
      throw new Error(`Unsupported protocol: ${parsedBase.protocol}`);
    }
    if (parsedBase.username !== "" || parsedBase.password !== "") {
      throw new Error("Credentials in base URL rejected");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    assertSafePath(relative);
    const url = new URL(`${base}${relative}`);
    if (!HTTP_PROTOCOLS.has(url.protocol)) {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== parsedBase.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("Credentials in URL rejected");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        assertSafeQueryEntry(key, text);
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  private knownSecrets(): readonly string[] {
    return this.accessToken === undefined ? [] : [this.accessToken];
  }

  /** Share one in-flight refresh between concurrent 401 responses. */
  private async refreshToken(): Promise<string | undefined> {
    if (this.refreshPromise === null) {
      this.refreshPromise = (async (): Promise<string | undefined> => {
        try {
          const token = await this.refreshOAuth?.();
          if (token !== undefined && token.length > 0) {
            this.accessToken = token;
          }
          return this.accessToken;
        } finally {
          this.refreshPromise = null;
        }
      })();
    }
    return this.refreshPromise;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(sanitizeJson(body));
    let refreshed = false;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(assertSafeHeaderName(key), assertSafeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${assertSafeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.status === 401 && !refreshed && this.refreshOAuth !== undefined) {
          refreshed = true;
          await this.refreshToken();
          continue;
        }
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${path}`, this.knownSecrets()),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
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
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private versionQuery(apiVersion?: string): Record<string, QueryValue> {
    return { "api-version": apiVersion ?? this.apiVersion };
  }

  private subscriptionPath(subscriptionId: string): string {
    return `/subscriptions/${assertSafePathSegment(subscriptionId, "subscriptionId")}`;
  }

  private collectionPath(params: ResourceGroupParams): string {
    return (
      `${this.subscriptionPath(params.subscriptionId)}` +
      `/resourceGroups/${assertSafePathSegment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/Microsoft.Network/virtualNetworks`
    );
  }

  private itemPath(params: VirtualNetworkParams): string {
    return `${this.collectionPath(params)}/${assertSafePathSegment(params.virtualNetworkName, "virtualNetworkName")}`;
  }

  private subnetPath(params: SubnetParams): string {
    return `${this.itemPath(params)}/subnets/${assertSafePathSegment(params.subnetName, "subnetName")}`;
  }

  private peeringPath(params: PeeringParams): string {
    return (
      `${this.itemPath(params)}/virtualNetworkPeerings/` +
      assertSafePathSegment(params.virtualNetworkPeeringName, "virtualNetworkPeeringName")
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks`. */
  async virtualNetworksListAll(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkListResult> {
    return this.request<VirtualNetworkListResult>(
      "GET",
      `${this.subscriptionPath(params.subscriptionId)}/providers/Microsoft.Network/virtualNetworks`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks`. */
  async virtualNetworksList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkListResult> {
    return this.request<VirtualNetworkListResult>(
      "GET",
      this.collectionPath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}`. */
  async virtualNetworksGet(
    params: VirtualNetworkParams & { expand?: string },
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    return this.request<VirtualNetwork>(
      "GET",
      this.itemPath(params),
      { ...this.versionQuery(params.apiVersion), $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PUT .../virtualNetworks/{virtualNetworkName}`. */
  async virtualNetworksCreateOrUpdate(
    params: VirtualNetworkParams,
    body: VirtualNetwork,
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    return this.request<VirtualNetwork>(
      "PUT",
      this.itemPath(params),
      this.versionQuery(params.apiVersion),
      body,
      options
    );
  }

  /** `PATCH .../virtualNetworks/{virtualNetworkName}` — updates tags only. */
  async virtualNetworksUpdateTags(
    params: VirtualNetworkParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    return this.request<VirtualNetwork>(
      "PATCH",
      this.itemPath(params),
      this.versionQuery(params.apiVersion),
      body,
      options
    );
  }

  /** `DELETE .../virtualNetworks/{virtualNetworkName}`. */
  async virtualNetworksDelete(
    params: VirtualNetworkParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.itemPath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/CheckIPAddressAvailability`. */
  async virtualNetworksCheckIPAddressAvailability(
    params: VirtualNetworkParams & { ipAddress: string },
    options: RequestOptions = {}
  ): Promise<IPAddressAvailabilityResult> {
    return this.request<IPAddressAvailabilityResult>(
      "GET",
      `${this.itemPath(params)}/CheckIPAddressAvailability`,
      { ...this.versionQuery(params.apiVersion), ipAddress: params.ipAddress },
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/usages`. */
  async virtualNetworksListUsage(
    params: VirtualNetworkParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkListUsageResult> {
    return this.request<VirtualNetworkListUsageResult>(
      "GET",
      `${this.itemPath(params)}/usages`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/subnets`. */
  async subnetsList(
    params: VirtualNetworkParams,
    options: RequestOptions = {}
  ): Promise<SubnetListResult> {
    return this.request<SubnetListResult>(
      "GET",
      `${this.itemPath(params)}/subnets`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../subnets/{subnetName}`. */
  async subnetsGet(
    params: SubnetParams & { expand?: string },
    options: RequestOptions = {}
  ): Promise<Subnet> {
    return this.request<Subnet>(
      "GET",
      this.subnetPath(params),
      { ...this.versionQuery(params.apiVersion), $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PUT .../subnets/{subnetName}`. */
  async subnetsCreateOrUpdate(
    params: SubnetParams,
    body: Subnet,
    options: RequestOptions = {}
  ): Promise<Subnet> {
    return this.request<Subnet>(
      "PUT",
      this.subnetPath(params),
      this.versionQuery(params.apiVersion),
      body,
      options
    );
  }

  /** `DELETE .../subnets/{subnetName}`. */
  async subnetsDelete(params: SubnetParams, options: RequestOptions = {}): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.subnetPath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../subnets/{subnetName}/PrepareNetworkPolicies`. */
  async subnetsPrepareNetworkPolicies(
    params: SubnetParams,
    body: PrepareNetworkPoliciesRequest,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "POST",
      `${this.subnetPath(params)}/PrepareNetworkPolicies`,
      this.versionQuery(params.apiVersion),
      body,
      options
    );
  }

  /** `POST .../subnets/{subnetName}/UnprepareNetworkPolicies`. */
  async subnetsUnprepareNetworkPolicies(
    params: SubnetParams,
    body: UnprepareNetworkPoliciesRequest,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "POST",
      `${this.subnetPath(params)}/UnprepareNetworkPolicies`,
      this.versionQuery(params.apiVersion),
      body,
      options
    );
  }

  /** `GET .../subnets/{subnetName}/ResourceNavigationLinks`. */
  async resourceNavigationLinksList(
    params: SubnetParams,
    options: RequestOptions = {}
  ): Promise<ResourceNavigationLinksListResult> {
    return this.request<ResourceNavigationLinksListResult>(
      "GET",
      `${this.subnetPath(params)}/ResourceNavigationLinks`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../subnets/{subnetName}/ServiceAssociationLinks`. */
  async serviceAssociationLinksList(
    params: SubnetParams,
    options: RequestOptions = {}
  ): Promise<ServiceAssociationLinksListResult> {
    return this.request<ServiceAssociationLinksListResult>(
      "GET",
      `${this.subnetPath(params)}/ServiceAssociationLinks`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings`. */
  async virtualNetworkPeeringsList(
    params: VirtualNetworkParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkPeeringListResult> {
    return this.request<VirtualNetworkPeeringListResult>(
      "GET",
      `${this.itemPath(params)}/virtualNetworkPeerings`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworkPeerings/{virtualNetworkPeeringName}`. */
  async virtualNetworkPeeringsGet(
    params: PeeringParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkPeering> {
    return this.request<VirtualNetworkPeering>(
      "GET",
      this.peeringPath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT .../virtualNetworkPeerings/{virtualNetworkPeeringName}`. */
  async virtualNetworkPeeringsCreateOrUpdate(
    params: PeeringParams,
    body: VirtualNetworkPeering,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkPeering> {
    return this.request<VirtualNetworkPeering>(
      "PUT",
      this.peeringPath(params),
      this.versionQuery(params.apiVersion),
      body,
      options
    );
  }

  /** `DELETE .../virtualNetworkPeerings/{virtualNetworkPeeringName}`. */
  async virtualNetworkPeeringsDelete(
    params: PeeringParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.peeringPath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
