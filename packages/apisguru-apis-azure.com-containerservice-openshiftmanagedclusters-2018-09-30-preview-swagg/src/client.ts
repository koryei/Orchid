/**
 * Zero-dependency TypeScript SDK for the Azure Container Service
 * OpenShift Managed Clusters API (`2018-09-30-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/openShiftManagedClusters";
const RESOURCE_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters";
const RESOURCE_PATH = `${RESOURCE_GROUP_PATH}/{resourceName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SUBSCRIPTION_PATH, operationId: "OpenShiftManagedClusters_List" },
  { method: "GET", path: RESOURCE_GROUP_PATH, operationId: "OpenShiftManagedClusters_ListByResourceGroup" },
  { method: "DELETE", path: RESOURCE_PATH, operationId: "OpenShiftManagedClusters_Delete" },
  { method: "GET", path: RESOURCE_PATH, operationId: "OpenShiftManagedClusters_Get" },
  { method: "PATCH", path: RESOURCE_PATH, operationId: "OpenShiftManagedClusters_UpdateTags" },
  { method: "PUT", path: RESOURCE_PATH, operationId: "OpenShiftManagedClusters_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** OS type of a cluster node. */
export type OSType = "Linux" | "Windows";

/** Role of an OpenShift agent pool profile. */
export type OpenShiftAgentPoolProfileRole = "compute" | "infra";

/** Size of OpenShift VMs. */
export type OpenShiftContainerServiceVMSize =
  | "Standard_D2s_v3"
  | "Standard_D4s_v3"
  | "Standard_D8s_v3"
  | "Standard_D16s_v3"
  | "Standard_D32s_v3"
  | "Standard_D64s_v3"
  | "Standard_DS4_v2"
  | "Standard_DS5_v2"
  | "Standard_F8s_v2"
  | "Standard_F16s_v2"
  | "Standard_F32s_v2"
  | "Standard_F64s_v2"
  | "Standard_F72s_v2"
  | "Standard_F8s"
  | "Standard_F16s"
  | "Standard_E4s_v3"
  | "Standard_E8s_v3"
  | "Standard_E16s_v3"
  | "Standard_E20s_v3"
  | "Standard_E32s_v3"
  | "Standard_E64s_v3"
  | "Standard_GS2"
  | "Standard_GS3"
  | "Standard_GS4"
  | "Standard_GS5"
  | "Standard_DS12_v2"
  | "Standard_DS13_v2"
  | "Standard_DS14_v2"
  | "Standard_DS15_v2"
  | "Standard_L4s"
  | "Standard_L8s"
  | "Standard_L16s"
  | "Standard_L32s";

/** An error response from the Container service. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly details?: readonly CloudErrorBody[];
  readonly message?: string;
  readonly target?: string;
}

/** An error response from the Container service. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** Represents the OpenShift networking configuration. */
export interface NetworkProfile {
  readonly peerVnetId?: string;
  readonly vnetCidr?: string;
}

/** Defines the configuration of the OpenShift cluster VMs. */
export interface OpenShiftManagedClusterAgentPoolProfile {
  readonly count: number;
  readonly name: string;
  readonly osType?: OSType;
  readonly role?: OpenShiftAgentPoolProfileRole;
  readonly subnetCidr?: string;
  readonly vmSize: OpenShiftContainerServiceVMSize;
}

/** Structure for any identity provider. */
export interface OpenShiftManagedClusterBaseIdentityProvider {
  readonly kind: string;
}

/** Defines the Identity provider for MS AAD. */
export interface OpenShiftManagedClusterAADIdentityProvider
  extends OpenShiftManagedClusterBaseIdentityProvider {
  readonly clientId?: string;
  readonly customerAdminGroupId?: string;
  readonly secret?: string;
  readonly tenantId?: string;
}

/** Defines the configuration of the identity providers used by the cluster. */
export interface OpenShiftManagedClusterIdentityProvider {
  readonly name?: string;
  readonly provider?: OpenShiftManagedClusterBaseIdentityProvider;
}

/** Defines all possible authentication profiles for the OpenShift cluster. */
export interface OpenShiftManagedClusterAuthProfile {
  readonly identityProviders?: readonly OpenShiftManagedClusterIdentityProvider[];
}

/** Contains configuration for OpenShift master VMs. */
export interface OpenShiftManagedClusterMasterPoolProfile {
  readonly count: number;
  readonly name?: string;
  readonly osType?: OSType;
  readonly subnetCidr?: string;
  readonly vmSize: OpenShiftContainerServiceVMSize;
}

/** Represents an OpenShift router. */
export interface OpenShiftRouterProfile {
  readonly fqdn?: string;
  readonly name?: string;
  readonly publicSubdomain?: string;
}

/** Properties of the OpenShift managed cluster. */
export interface OpenShiftManagedClusterProperties {
  readonly agentPoolProfiles?: readonly OpenShiftManagedClusterAgentPoolProfile[];
  readonly authProfile?: OpenShiftManagedClusterAuthProfile;
  readonly fqdn?: string;
  readonly masterPoolProfile?: OpenShiftManagedClusterMasterPoolProfile;
  readonly networkProfile?: NetworkProfile;
  readonly openShiftVersion: string;
  readonly provisioningState?: string;
  readonly publicHostname?: string;
  readonly routerProfiles?: readonly OpenShiftRouterProfile[];
}

/** Used for establishing the purchase context of a 3rd party artifact. */
export interface PurchasePlan {
  readonly name?: string;
  readonly product?: string;
  readonly promotionCode?: string;
  readonly publisher?: string;
}

/** The Resource model definition. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** OpenShift Managed cluster. */
export interface OpenShiftManagedCluster extends Resource {
  readonly plan?: PurchasePlan;
  readonly properties?: OpenShiftManagedClusterProperties;
}

/** The response from the List OpenShift Managed Clusters operation. */
export interface OpenShiftManagedClusterListResult {
  readonly nextLink?: string;
  readonly value?: readonly OpenShiftManagedCluster[];
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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

/** Parameters shared by every operation. */
export interface CommonParams {
  /** Overrides the client `api-version`. */
  apiVersion?: string;
  /** Aborts the in-flight request. */
  signal?: AbortSignal;
}

/** Parameters carrying the subscription id path segment. */
export interface SubscriptionParams extends CommonParams {
  /** Subscription credentials which uniquely identify the Azure subscription. */
  subscriptionId: string;
}

/** Parameters of the subscription-wide list operation. */
export type ListParams = SubscriptionParams;

/** Parameters of the resource-group-scoped list operation. */
export interface ListByResourceGroupParams extends SubscriptionParams {
  /** The name of the resource group. */
  resourceGroupName: string;
}

/** Parameters addressing a single OpenShift managed cluster. */
export interface ClusterParams extends ListByResourceGroupParams {
  /** The name of the OpenShift managed cluster resource. */
  resourceName: string;
}

/** Parameters of the create-or-update operation. */
export interface CreateOrUpdateParams extends ClusterParams {
  /** Parameters supplied to the Create or Update operation. */
  body: OpenShiftManagedCluster;
}

/** Parameters of the update-tags operation. */
export interface UpdateTagsParams extends ClusterParams {
  /** Parameters supplied to the Update Tags operation. */
  body: TagsObject;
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
const DEFAULT_API_VERSION = "2018-09-30-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function decode<T>(text: string): T {
  if (text.length === 0) {
    return undefined as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

/**
 * Typed client for the Azure Container Service OpenShift Managed Clusters API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const clusters = await client.list({ subscriptionId: "subid1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/.../openShiftManagedClusters` — lists clusters in a subscription. */
  async list(params: ListParams): Promise<OpenShiftManagedClusterListResult> {
    return this.json<OpenShiftManagedClusterListResult>(
      "GET",
      this.subscriptionPath(params.subscriptionId),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/.../openShiftManagedClusters` — lists clusters in a resource group. */
  async listByResourceGroup(
    params: ListByResourceGroupParams
  ): Promise<OpenShiftManagedClusterListResult> {
    return this.json<OpenShiftManagedClusterListResult>(
      "GET",
      this.resourceGroupPath(params.subscriptionId, params.resourceGroupName),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `GET .../{resourceName}` — gets an OpenShift managed cluster. */
  async get(params: ClusterParams): Promise<OpenShiftManagedCluster> {
    return this.json<OpenShiftManagedCluster>(
      "GET",
      this.resourcePath(params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `PUT .../{resourceName}` — creates or updates an OpenShift managed cluster. */
  async createOrUpdate(params: CreateOrUpdateParams): Promise<OpenShiftManagedCluster> {
    return this.json<OpenShiftManagedCluster>(
      "PUT",
      this.resourcePath(params),
      this.query(params),
      params.body,
      params.signal
    );
  }

  /** `PATCH .../{resourceName}` — updates the tags of an OpenShift managed cluster. */
  async updateTags(params: UpdateTagsParams): Promise<OpenShiftManagedCluster> {
    return this.json<OpenShiftManagedCluster>(
      "PATCH",
      this.resourcePath(params),
      this.query(params),
      params.body,
      params.signal
    );
  }

  /** `DELETE .../{resourceName}` — deletes an OpenShift managed cluster. */
  async delete(params: ClusterParams): Promise<void> {
    await this.send("DELETE", this.resourcePath(params), this.query(params), undefined, params.signal);
  }

  private subscriptionPath(subscriptionId: string): string {
    return `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}/providers/Microsoft.ContainerService/openShiftManagedClusters`;
  }

  private resourceGroupPath(subscriptionId: string, resourceGroupName: string): string {
    return `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}/resourceGroups/${encodeSegment(
      resourceGroupName,
      "resourceGroupName"
    )}/providers/Microsoft.ContainerService/openShiftManagedClusters`;
  }

  private resourcePath(params: ClusterParams): string {
    return `${this.resourceGroupPath(params.subscriptionId, params.resourceGroupName)}/${encodeSegment(
      params.resourceName,
      "resourceName"
    )}`;
  }

  private query(params: CommonParams): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion };
  }

  private async json<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<T> {
    const response = await this.send(method, path, query, body, signal);
    return decode<T>(await response.text());
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<Response> {
    const url = this.buildUrl(path, query);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        let parsed: unknown = text;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text) as unknown;
          } catch {
            parsed = text;
          }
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
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }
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
