/**
 * Zero-dependency TypeScript SDK for the Azure Event Hubs Cluster, IP Filter
 * Rules, Virtual Network Rules and Namespace management API
 * (`apisguru-apis-azure.com-eventhub-eventhub-preview-2018-01-01-preview-swagger`).
 *
 * Built purely on Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * All request inputs pass through the hostile-input guards in this file so the
 * SDK cannot be turned into an SSRF, traversal, prototype-pollution, header
 * injection or token-leak primitive.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Event Hub OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.EventHub/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventHub/availableClusterRegions",
    operationId: "Clusters_ListAvailableClusters",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventHub/namespaces",
    operationId: "Namespaces_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters",
    operationId: "Clusters_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters/{clusterName}",
    operationId: "Clusters_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters/{clusterName}",
    operationId: "Clusters_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters/{clusterName}",
    operationId: "Clusters_Patch",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters/{clusterName}",
    operationId: "Clusters_Put",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters/{clusterName}/namespaces",
    operationId: "Clusters_ListNamespaces",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters/{clusterName}/quotaConfiguration/default",
    operationId: "Configuration_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters/{clusterName}/quotaConfiguration/default",
    operationId: "Configuration_Patch",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces",
    operationId: "Namespaces_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}",
    operationId: "Namespaces_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}",
    operationId: "Namespaces_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}",
    operationId: "Namespaces_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}",
    operationId: "Namespaces_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/ipfilterrules",
    operationId: "Namespaces_ListIPFilterRules",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/ipfilterrules/{ipFilterRuleName}",
    operationId: "Namespaces_DeleteIpFilterRule",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/ipfilterrules/{ipFilterRuleName}",
    operationId: "Namespaces_GetIpFilterRule",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/ipfilterrules/{ipFilterRuleName}",
    operationId: "Namespaces_CreateOrUpdateIpFilterRule",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/networkRuleSets/default",
    operationId: "Namespaces_GetNetworkRuleSet",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/networkRuleSets/default",
    operationId: "Namespaces_CreateOrUpdateNetworkRuleSet",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/virtualnetworkrules",
    operationId: "Namespaces_ListVirtualNetworkRules",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/virtualnetworkrules/{virtualNetworkRuleName}",
    operationId: "Namespaces_DeleteVirtualNetworkRule",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/virtualnetworkrules/{virtualNetworkRuleName}",
    operationId: "Namespaces_GetVirtualNetworkRule",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/virtualnetworkrules/{virtualNetworkRuleName}",
    operationId: "Namespaces_CreateOrUpdateVirtualNetworkRule",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Generic Azure list envelope. */
export interface ListResult<T> {
  readonly nextLink?: string;
  readonly value?: readonly T[];
}

/** A Microsoft.EventHub REST API operation. */
export interface Operation {
  readonly name?: string;
  readonly display?: {
    readonly provider?: string;
    readonly resource?: string;
    readonly operation?: string;
  };
}

/** Result of the operations list request. */
export type OperationListResult = ListResult<Operation>;

/** Pre-provisioned and readily available Event Hubs Cluster count per region. */
export interface AvailableCluster {
  readonly location?: string;
}

/** Response of the list available clusters operation. */
export type AvailableClustersList = ListResult<AvailableCluster>;

/** SKU parameters particular to a cluster instance. */
export interface ClusterSku {
  readonly name: "Dedicated";
  readonly capacity?: number;
}

/** Event Hubs Cluster resource. */
export interface Cluster {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly sku?: ClusterSku;
  readonly properties?: {
    readonly created?: string;
    readonly metricId?: string;
    readonly status?: string;
    readonly updated?: string;
  };
}

/** Response of the list Event Hubs Clusters operation. */
export type ClusterListResult = ListResult<Cluster>;

/** Configurable quotas and settings imposed on a cluster. */
export interface ClusterQuotaConfigurationProperties {
  readonly settings?: Readonly<Record<string, string>>;
}

/** Namespace SKU parameters. */
export interface Sku {
  readonly name: "Basic" | "Standard";
  readonly tier?: "Basic" | "Standard";
  readonly capacity?: number;
}

/** Key Vault key reference used for encryption. */
export interface KeyVaultProperties {
  readonly keyName?: string;
  readonly keyVaultUri?: string;
}

/** Encryption configuration. */
export interface Encryption {
  readonly keySource?: "Microsoft.KeyVault";
  readonly keyVaultProperties?: KeyVaultProperties;
}

/** Managed identity configuration. */
export interface Identity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type?: "SystemAssigned";
}

/** Event Hubs Namespace resource. */
export interface EHNamespace {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly sku?: Sku;
  readonly properties?: {
    readonly clusterArmId?: string;
    readonly createdAt?: string;
    readonly encryption?: Encryption;
    readonly identity?: Identity;
    readonly isAutoInflateEnabled?: boolean;
    readonly kafkaEnabled?: boolean;
    readonly maximumThroughputUnits?: number;
    readonly metricId?: string;
    readonly provisioningState?: string;
    readonly serviceBusEndpoint?: string;
    readonly updatedAt?: string;
    readonly zoneRedundant?: boolean;
  };
}

/** Response of the list Namespace operation. */
export type EHNamespaceListResult = ListResult<EHNamespace>;

/** Full ARM ID of an Event Hubs Namespace. */
export interface EHNamespaceIdContainer {
  readonly id?: string;
}

/** Response of the list Namespace IDs operation. */
export type EHNamespaceIdListResult = ListResult<EHNamespaceIdContainer>;

/** Single IpFilterRule item in a list or get operation. */
export interface IpFilterRule {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly action?: "Accept" | "Reject";
    readonly filterName?: string;
    readonly ipMask?: string;
  };
}

/** Response from the list IpFilter rules operation. */
export type IpFilterRuleListResult = ListResult<IpFilterRule>;

/** IP rule of a network rule set. */
export interface NWRuleSetIpRules {
  readonly action?: "Allow";
  readonly ipMask?: string;
}

/** Subnet reference of a network rule set. */
export interface Subnet {
  readonly id?: string;
}

/** Virtual network rule of a network rule set. */
export interface NWRuleSetVirtualNetworkRules {
  readonly ignoreMissingVnetServiceEndpoint?: boolean;
  readonly subnet?: Subnet;
}

/** Namespace network rule set. */
export interface NetworkRuleSet {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly defaultAction?: "Allow" | "Deny";
    readonly ipRules?: readonly NWRuleSetIpRules[];
    readonly virtualNetworkRules?: readonly NWRuleSetVirtualNetworkRules[];
  };
}

/** Single VirtualNetworkRule item in a list or get operation. */
export interface VirtualNetworkRule {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly virtualNetworkSubnetId?: string;
  };
}

/** Response from the list VirtualNetwork rules operation. */
export type VirtualNetworkRuleListResult = ListResult<VirtualNetworkRule>;

/** Constructor options for {@link EventHubClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-01-01-preview`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** OAuth token source; concurrent callers share one in-flight refresh. */
  tokenProvider?: () => Promise<string>;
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

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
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
const DEFAULT_API_VERSION = "2018-01-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const MAX_PAYLOAD_DEPTH = 24;
const MAX_PAYLOAD_STRING_LENGTH = 100_000;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME_PATTERN = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

/**
 * Reject `__proto__` / `constructor` / `prototype` keys, over-deep nesting and
 * oversized strings anywhere inside a request payload or tool input.
 */
export function assertSafePayload(value: unknown, depth = 0): void {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new Error("Payload nesting exceeds the maximum depth");
  }
  if (typeof value === "string") {
    if (value.length > MAX_PAYLOAD_STRING_LENGTH) {
      throw new Error("Payload string exceeds the maximum length");
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafePayload(item, depth + 1);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const key of Object.keys(value)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Prototype pollution key rejected: ${key}`);
      }
      assertSafePayload((value as Record<string, unknown>)[key], depth + 1);
    }
  }
}

function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function validateHeaderName(name: string): void {
  if (!HEADER_NAME_PATTERN.test(name)) {
    throw new Error(`Invalid header name: ${name}`);
  }
}

function redactSecret(text: string, secret: string | undefined): string {
  if (secret === undefined || secret.length === 0) {
    return text;
  }
  return text.split(secret).join("[REDACTED]");
}

/** Deep-redact a secret from every string in a response payload. */
function redactValue(value: unknown, secret: string | undefined, depth = 0): unknown {
  if (secret === undefined || secret.length === 0 || depth > MAX_PAYLOAD_DEPTH) {
    return value;
  }
  if (typeof value === "string") {
    return redactSecret(value, secret);
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, secret, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value)) {
      out[redactSecret(key, secret)] = redactValue((value as Record<string, unknown>)[key], secret, depth + 1);
    }
    return out;
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function decodeOnce(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function encodeSegment(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  const decoded = decodeOnce(value);
  if (value === "." || value === ".." || decoded === "." || decoded === "..") {
    throw new Error("Path traversal segment rejected");
  }
  if (/[/\\]/.test(value) || /[/\\]/.test(decoded)) {
    throw new Error("Path traversal segment rejected");
  }
  if (CONTROL_CHARS.test(decoded)) {
    throw new Error(`Control characters rejected in path parameter: ${key}`);
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined) {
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
 * Typed client for the Azure Event Hubs management API.
 *
 * @example
 * const client = new EventHubClient({ token: process.env.AZURE_TOKEN });
 * const clusters = await client.clustersListByResourceGroup(subscriptionId, "my-rg");
 */
export class EventHubClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly staticToken: string | undefined;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private tokenPromise: Promise<string> | undefined;
  private tokenGeneration = 0;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.staticToken = options.token;
    this.tokenProvider = options.tokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    for (const [name, value] of Object.entries(this.headers)) {
      validateHeaderName(name);
      sanitizeHeaderValue(value);
    }
    if (this.staticToken !== undefined) {
      sanitizeHeaderValue(this.staticToken);
    }
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    let parsedBase: URL;
    try {
      parsedBase = new URL(base);
    } catch {
      throw new Error("Invalid base URL");
    }
    if (parsedBase.protocol !== "https:" && parsedBase.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${parsedBase.protocol}`);
    }
    if (parsedBase.username !== "" || parsedBase.password !== "") {
      throw new Error("Credentials in base URL are rejected");
    }
    const baseOrigin = parsedBase.origin;
    if (path.startsWith("//") || path.includes("\\")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseOrigin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Prototype pollution key rejected: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.EventHub/operations` - lists all available Event Hub REST API operations. */
  async operationsList(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.send<OperationListResult>("GET", "/providers/Microsoft.EventHub/operations", {
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventHub/availableClusterRegions`. */
  async clustersListAvailableClusters(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<AvailableClustersList> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.EventHub/availableClusterRegions",
      { subscriptionId }
    );
    return this.send<AvailableClustersList>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventHub/namespaces`. */
  async namespacesList(subscriptionId: string, options: RequestOptions = {}): Promise<EHNamespaceListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.EventHub/namespaces", {
      subscriptionId,
    });
    return this.send<EHNamespaceListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters`. */
  async clustersListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ClusterListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters",
      { subscriptionId, resourceGroupName }
    );
    return this.send<ClusterListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../clusters/{clusterName}` - deletes an existing Event Hubs Cluster (idempotent). */
  async clustersDelete(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters/{clusterName}",
      { subscriptionId, resourceGroupName, clusterName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../clusters/{clusterName}` - gets the resource description of a cluster. */
  async clustersGet(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    options: RequestOptions = {}
  ): Promise<Cluster> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters/{clusterName}",
      { subscriptionId, resourceGroupName, clusterName }
    );
    return this.send<Cluster>("GET", path, { signal: options.signal });
  }

  /** `PATCH .../clusters/{clusterName}` - modifies mutable cluster properties (idempotent). */
  async clustersPatch(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    body: Cluster,
    options: RequestOptions = {}
  ): Promise<Cluster> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters/{clusterName}",
      { subscriptionId, resourceGroupName, clusterName }
    );
    return this.send<Cluster>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT .../clusters/{clusterName}` - creates or updates an Event Hubs Cluster. */
  async clustersPut(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    body: Cluster,
    options: RequestOptions = {}
  ): Promise<Cluster> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters/{clusterName}",
      { subscriptionId, resourceGroupName, clusterName }
    );
    return this.send<Cluster>("PUT", path, { body, signal: options.signal });
  }

  /** `GET .../clusters/{clusterName}/namespaces` - lists namespace IDs in a dedicated cluster. */
  async clustersListNamespaces(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    options: RequestOptions = {}
  ): Promise<EHNamespaceIdListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters/{clusterName}/namespaces",
      { subscriptionId, resourceGroupName, clusterName }
    );
    return this.send<EHNamespaceIdListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../quotaConfiguration/default` - gets all cluster quota and settings. */
  async configurationGet(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    options: RequestOptions = {}
  ): Promise<ClusterQuotaConfigurationProperties> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters/{clusterName}/quotaConfiguration/default",
      { subscriptionId, resourceGroupName, clusterName }
    );
    return this.send<ClusterQuotaConfigurationProperties>("GET", path, { signal: options.signal });
  }

  /** `PATCH .../quotaConfiguration/default` - replaces the specified cluster settings. */
  async configurationPatch(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    body: ClusterQuotaConfigurationProperties,
    options: RequestOptions = {}
  ): Promise<ClusterQuotaConfigurationProperties> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters/{clusterName}/quotaConfiguration/default",
      { subscriptionId, resourceGroupName, clusterName }
    );
    return this.send<ClusterQuotaConfigurationProperties>("PATCH", path, {
      body,
      signal: options.signal,
    });
  }

  /** `GET .../namespaces` - lists the namespaces within a resource group. */
  async namespacesListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<EHNamespaceListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces",
      { subscriptionId, resourceGroupName }
    );
    return this.send<EHNamespaceListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../namespaces/{namespaceName}` - deletes a namespace and all its resources. */
  async namespacesDelete(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}",
      { subscriptionId, resourceGroupName, namespaceName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../namespaces/{namespaceName}` - gets the description of a namespace. */
  async namespacesGet(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options: RequestOptions = {}
  ): Promise<EHNamespace> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}",
      { subscriptionId, resourceGroupName, namespaceName }
    );
    return this.send<EHNamespace>("GET", path, { signal: options.signal });
  }

  /** `PATCH .../namespaces/{namespaceName}` - creates or updates a namespace (idempotent). */
  async namespacesUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    body: EHNamespace,
    options: RequestOptions = {}
  ): Promise<EHNamespace> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}",
      { subscriptionId, resourceGroupName, namespaceName }
    );
    return this.send<EHNamespace>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT .../namespaces/{namespaceName}` - creates or updates a namespace (idempotent). */
  async namespacesCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    body: EHNamespace,
    options: RequestOptions = {}
  ): Promise<EHNamespace> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}",
      { subscriptionId, resourceGroupName, namespaceName }
    );
    return this.send<EHNamespace>("PUT", path, { body, signal: options.signal });
  }

  /** `GET .../namespaces/{namespaceName}/ipfilterrules`. */
  async namespacesListIpFilterRules(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options: RequestOptions = {}
  ): Promise<IpFilterRuleListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/ipfilterrules",
      { subscriptionId, resourceGroupName, namespaceName }
    );
    return this.send<IpFilterRuleListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../ipfilterrules/{ipFilterRuleName}`. */
  async namespacesDeleteIpFilterRule(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    ipFilterRuleName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/ipfilterrules/{ipFilterRuleName}",
      { subscriptionId, resourceGroupName, namespaceName, ipFilterRuleName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../ipfilterrules/{ipFilterRuleName}`. */
  async namespacesGetIpFilterRule(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    ipFilterRuleName: string,
    options: RequestOptions = {}
  ): Promise<IpFilterRule> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/ipfilterrules/{ipFilterRuleName}",
      { subscriptionId, resourceGroupName, namespaceName, ipFilterRuleName }
    );
    return this.send<IpFilterRule>("GET", path, { signal: options.signal });
  }

  /** `PUT .../ipfilterrules/{ipFilterRuleName}`. */
  async namespacesCreateOrUpdateIpFilterRule(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    ipFilterRuleName: string,
    body: IpFilterRule,
    options: RequestOptions = {}
  ): Promise<IpFilterRule> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/ipfilterrules/{ipFilterRuleName}",
      { subscriptionId, resourceGroupName, namespaceName, ipFilterRuleName }
    );
    return this.send<IpFilterRule>("PUT", path, { body, signal: options.signal });
  }

  /** `GET .../namespaces/{namespaceName}/networkRuleSets/default`. */
  async namespacesGetNetworkRuleSet(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options: RequestOptions = {}
  ): Promise<NetworkRuleSet> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/networkRuleSets/default",
      { subscriptionId, resourceGroupName, namespaceName }
    );
    return this.send<NetworkRuleSet>("GET", path, { signal: options.signal });
  }

  /** `PUT .../namespaces/{namespaceName}/networkRuleSets/default`. */
  async namespacesCreateOrUpdateNetworkRuleSet(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    body: NetworkRuleSet,
    options: RequestOptions = {}
  ): Promise<NetworkRuleSet> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/networkRuleSets/default",
      { subscriptionId, resourceGroupName, namespaceName }
    );
    return this.send<NetworkRuleSet>("PUT", path, { body, signal: options.signal });
  }

  /** `GET .../namespaces/{namespaceName}/virtualnetworkrules`. */
  async namespacesListVirtualNetworkRules(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkRuleListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/virtualnetworkrules",
      { subscriptionId, resourceGroupName, namespaceName }
    );
    return this.send<VirtualNetworkRuleListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../virtualnetworkrules/{virtualNetworkRuleName}`. */
  async namespacesDeleteVirtualNetworkRule(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    virtualNetworkRuleName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/virtualnetworkrules/{virtualNetworkRuleName}",
      { subscriptionId, resourceGroupName, namespaceName, virtualNetworkRuleName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../virtualnetworkrules/{virtualNetworkRuleName}`. */
  async namespacesGetVirtualNetworkRule(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    virtualNetworkRuleName: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkRule> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/virtualnetworkrules/{virtualNetworkRuleName}",
      { subscriptionId, resourceGroupName, namespaceName, virtualNetworkRuleName }
    );
    return this.send<VirtualNetworkRule>("GET", path, { signal: options.signal });
  }

  /** `PUT .../virtualnetworkrules/{virtualNetworkRuleName}`. */
  async namespacesCreateOrUpdateVirtualNetworkRule(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    virtualNetworkRuleName: string,
    body: VirtualNetworkRule,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkRule> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/virtualnetworkrules/{virtualNetworkRuleName}",
      { subscriptionId, resourceGroupName, namespaceName, virtualNetworkRuleName }
    );
    return this.send<VirtualNetworkRule>("PUT", path, { body, signal: options.signal });
  }

  private async resolveToken(): Promise<string | undefined> {
    if (this.tokenProvider === undefined) {
      return this.staticToken;
    }
    if (this.tokenPromise === undefined) {
      const provider = this.tokenProvider;
      const pending: Promise<string> = Promise.resolve().then(() => provider());
      this.tokenPromise = pending;
      pending.catch(() => {
        if (this.tokenPromise === pending) {
          this.tokenPromise = undefined;
        }
      });
    }
    return this.tokenPromise;
  }

  private invalidateToken(generation: number): void {
    if (generation === this.tokenGeneration) {
      this.tokenGeneration += 1;
      this.tokenPromise = undefined;
    }
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    if (options.body !== undefined) {
      assertSafePayload(options.body);
    }
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
    let lastError: unknown = null;
    let refreshed = false;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const generation = this.tokenGeneration;
      const token = await this.resolveToken();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          validateHeaderName(key);
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (token !== undefined) {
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
          this.invalidateToken(generation);
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        const base = redactSecret(`HTTP ${response.status} for ${method} ${path}`, token);
        const detail = typeof parsed === "string" ? redactSecret(parsed, token) : "";
        throw new ApiError(
          detail.length > 0 ? `${base}: ${detail}` : base,
          response.status,
          redactValue(parsed, token)
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (error instanceof Error && error.name === "AbortError") {
          throw new Error(redactSecret(`Request timed out after ${this.timeoutMs}ms`, token));
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        if (error instanceof Error) {
          throw new Error(redactSecret(error.message, token));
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
}

/** Convenience factory mirroring `new EventHubClient(options)`. */
export function createClient(options: ClientOptions = {}): EventHubClient {
  return new EventHubClient(options);
}
