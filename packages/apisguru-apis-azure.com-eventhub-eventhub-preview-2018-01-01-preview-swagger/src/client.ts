/**
 * Zero-dependency TypeScript SDK for the Azure Event Hubs Cluster, IP Filter
 * Rules, Virtual Network Rules and Namespace management API.
 *
 * Built purely on Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every request input passes the hostile-input guards below so the SDK cannot be
 * turned into SSRF, traversal, prototype-pollution, header-injection or
 * token-leakage primitive.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUB = "{subscriptionId}";
const GROUP = "{resourceGroupName}";
const NS_NAME = "{namespaceName}";
const CL_NAME = "{clusterName}";
const IP_NAME = "{ipFilterRuleName}";
const VNET_NAME = "{virtualNetworkRuleName}";

const SUB_PATH = `/subscriptions/${SUB}`;
const RG_PATH = `${SUB_PATH}/resourceGroups/${GROUP}`;
const EH_PATH = `${RG_PATH}/providers/Microsoft.EventHub`;
const NS_PATH = `${EH_PATH}/namespaces/${NS_NAME}`;
const CL_PATH = `${EH_PATH}/clusters/${CL_NAME}`;
const OPERATIONS = "/providers/Microsoft.EventHub/operations";
const REGIONS = `${SUB_PATH}/providers/Microsoft.EventHub/availableClusterRegions`;
const SUB_NAMESPACES = `${SUB_PATH}/providers/Microsoft.EventHub/namespaces`;
const CLUSTERS = `${EH_PATH}/clusters`;
const GROUP_NAMESPACES = `${EH_PATH}/namespaces`;
const CL_NAMESPACES = `${CL_PATH}/namespaces`;
const CL_QUOTA = `${CL_PATH}/quotaConfiguration/default`;
const IP_RULES = `${NS_PATH}/ipfilterrules`;
const IP_RULE = `${IP_RULES}/${IP_NAME}`;
const NETWORK_RULE_SET = `${NS_PATH}/networkRuleSets/default`;
const VNET_RULES = `${NS_PATH}/virtualnetworkrules`;
const VNET_RULE = `${VNET_RULES}/${VNET_NAME}`;

const ROUTES = [
  ["GET", OPERATIONS, "Operations_List"],
  ["GET", REGIONS, "Clusters_ListAvailableClusters"],
  ["GET", SUB_NAMESPACES, "Namespaces_List"],
  ["GET", CLUSTERS, "Clusters_ListByResourceGroup"],
  ["DELETE", CL_PATH, "Clusters_Delete"],
  ["GET", CL_PATH, "Clusters_Get"],
  ["PATCH", CL_PATH, "Clusters_Patch"],
  ["PUT", CL_PATH, "Clusters_Put"],
  ["GET", CL_NAMESPACES, "Clusters_ListNamespaces"],
  ["GET", CL_QUOTA, "Configuration_Get"],
  ["PATCH", CL_QUOTA, "Configuration_Patch"],
  ["GET", GROUP_NAMESPACES, "Namespaces_ListByResourceGroup"],
  ["DELETE", NS_PATH, "Namespaces_Delete"],
  ["GET", NS_PATH, "Namespaces_Get"],
  ["PATCH", NS_PATH, "Namespaces_Update"],
  ["PUT", NS_PATH, "Namespaces_CreateOrUpdate"],
  ["GET", IP_RULES, "Namespaces_ListIPFilterRules"],
  ["DELETE", IP_RULE, "Namespaces_DeleteIpFilterRule"],
  ["GET", IP_RULE, "Namespaces_GetIpFilterRule"],
  ["PUT", IP_RULE, "Namespaces_CreateOrUpdateIpFilterRule"],
  ["GET", NETWORK_RULE_SET, "Namespaces_GetNetworkRuleSet"],
  ["PUT", NETWORK_RULE_SET, "Namespaces_CreateOrUpdateNetworkRuleSet"],
  ["GET", VNET_RULES, "Namespaces_ListVirtualNetworkRules"],
  ["DELETE", VNET_RULE, "Namespaces_DeleteVirtualNetworkRule"],
  ["GET", VNET_RULE, "Namespaces_GetVirtualNetworkRule"],
  ["PUT", VNET_RULE, "Namespaces_CreateOrUpdateVirtualNetworkRule"],
] as const;

/** 100% of the operations defined in the Event Hub OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([m, p, o]) => ({
  method: m,
  path: p,
  operationId: o,
}));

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
const RETRYABLE = new Set([429, 502, 503, 504]);
const FORBIDDEN = ["__proto__", "constructor", "prototype"];
const MAX_DEPTH = 24;
const MAX_STRING = 100_000;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME_PATTERN = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

/**
 * Reject `__proto__` / `constructor` / `prototype` keys, over-deep nesting and
 * oversized strings anywhere inside a request payload or tool input.
 */
export function assertSafePayload(value: unknown, depth = 0): void {
  if (depth > MAX_DEPTH) {
    throw new Error("Payload nesting exceeds the maximum depth");
  }
  if (typeof value === "string") {
    if (value.length > MAX_STRING) {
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
      if (FORBIDDEN.includes(key)) {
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

function redact(text: string, secret: string | undefined): string {
  return secret === undefined || secret.length === 0 ? text : text.split(secret).join("[REDACTED]");
}

/** Deep-redact a secret from every string in a response payload. */
function redactValue(value: unknown, secret: string | undefined): unknown {
  if (secret === undefined || secret.length === 0) {
    return value;
  }
  if (typeof value === "string") {
    return redact(value, secret);
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, secret));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value)) {
      out[redact(key, secret)] = redactValue((value as Record<string, unknown>)[key], secret);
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

function encodeSegment(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    decoded = value;
  }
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

/** Substitute positional path parameters into a route template, in order. */
function fillPath(template: string, params: readonly string[]): string {
  let index = 0;
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = params[index];
    index += 1;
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
  private readonly st: string | undefined;
  private readonly tpv: (() => Promise<string>) | undefined;
  private tpr: Promise<string> | undefined;
  private tg = 0;
  private readonly hs: Headers;
  private readonly to: number;
  private readonly mr: number;
  private readonly bd: number;
  private readonly ff: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.st = options.token;
    this.tpv = options.tokenProvider;
    this.to = options.timeoutMs ?? 15_000;
    this.mr = options.maxRetries ?? 2;
    this.bd = options.baseDelayMs ?? 50;
    this.ff = options.fetch ?? globalThis.fetch;
    this.hs = new Headers({ Accept: "application/json" });
    for (const [name, value] of Object.entries(options.headers ?? {})) {
      validateHeaderName(name);
      this.hs.set(name, sanitizeHeaderValue(value));
    }
    if (this.st !== undefined) {
      sanitizeHeaderValue(this.st);
    }
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const raw = this.baseUrl.replace(/\/$/, "");
    let base: URL;
    try {
      base = new URL(raw);
    } catch {
      throw new Error("Invalid base URL");
    }
    if ((base.protocol !== "https:" && base.protocol !== "http:") || base.username || base.password) {
      throw new Error(base.username || base.password ? "Credentials in base URL are rejected" : `Unsupported protocol: ${base.protocol}`);
    }
    if (path.startsWith("//") || path.includes("\\")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const url = new URL(`${raw}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (FORBIDDEN.includes(key)) {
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
    return this.q<OperationListResult>("GET", OPERATIONS, [], options);
  }

  /** `GET .../availableClusterRegions` - lists pre-provisioned clusters per region. */
  async clustersListAvailableClusters(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<AvailableClustersList> {
    return this.q<AvailableClustersList>("GET", REGIONS, [subscriptionId], options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventHub/namespaces`. */
  async namespacesList(subscriptionId: string, options: RequestOptions = {}): Promise<EHNamespaceListResult> {
    return this.q<EHNamespaceListResult>("GET", SUB_NAMESPACES, [subscriptionId], options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters`. */
  async clustersListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ClusterListResult> {
    return this.q<ClusterListResult>("GET", CLUSTERS, [subscriptionId, resourceGroupName], options);
  }

  /** `DELETE .../clusters/{clusterName}` - deletes an existing Event Hubs Cluster (idempotent). */
  async clustersDelete(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.q<unknown>("DELETE", CL_PATH, [subscriptionId, resourceGroupName, clusterName], options);
  }

  /** `GET .../clusters/{clusterName}` - gets the resource description of a cluster. */
  async clustersGet(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    options: RequestOptions = {}
  ): Promise<Cluster> {
    return this.q<Cluster>("GET", CL_PATH, [subscriptionId, resourceGroupName, clusterName], options);
  }

  /** `PATCH .../clusters/{clusterName}` - modifies mutable cluster properties (idempotent). */
  async clustersPatch(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    body: Cluster,
    options: RequestOptions = {}
  ): Promise<Cluster> {
    return this.q<Cluster>("PATCH", CL_PATH, [subscriptionId, resourceGroupName, clusterName], options, body);
  }

  /** `PUT .../clusters/{clusterName}` - creates or updates an Event Hubs Cluster. */
  async clustersPut(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    body: Cluster,
    options: RequestOptions = {}
  ): Promise<Cluster> {
    return this.q<Cluster>("PUT", CL_PATH, [subscriptionId, resourceGroupName, clusterName], options, body);
  }

  /** `GET .../clusters/{clusterName}/namespaces` - lists namespace IDs in a dedicated cluster. */
  async clustersListNamespaces(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    options: RequestOptions = {}
  ): Promise<EHNamespaceIdListResult> {
    return this.q<EHNamespaceIdListResult>(
      "GET",
      CL_NAMESPACES,
      [subscriptionId, resourceGroupName, clusterName],
      options
    );
  }

  /** `GET .../quotaConfiguration/default` - gets all cluster quota and settings. */
  async configurationGet(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    options: RequestOptions = {}
  ): Promise<ClusterQuotaConfigurationProperties> {
    return this.q<ClusterQuotaConfigurationProperties>(
      "GET",
      CL_QUOTA,
      [subscriptionId, resourceGroupName, clusterName],
      options
    );
  }

  /** `PATCH .../quotaConfiguration/default` - replaces the specified cluster settings. */
  async configurationPatch(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    body: ClusterQuotaConfigurationProperties,
    options: RequestOptions = {}
  ): Promise<ClusterQuotaConfigurationProperties> {
    return this.q<ClusterQuotaConfigurationProperties>(
      "PATCH",
      CL_QUOTA,
      [subscriptionId, resourceGroupName, clusterName],
      options,
      body
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces`. */
  async namespacesListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<EHNamespaceListResult> {
    return this.q<EHNamespaceListResult>("GET", GROUP_NAMESPACES, [subscriptionId, resourceGroupName], options);
  }

  /** `DELETE .../namespaces/{namespaceName}` - deletes a namespace and all its resources. */
  async namespacesDelete(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.q<unknown>("DELETE", NS_PATH, [subscriptionId, resourceGroupName, namespaceName], options);
  }

  /** `GET .../namespaces/{namespaceName}` - gets the description of a namespace. */
  async namespacesGet(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options: RequestOptions = {}
  ): Promise<EHNamespace> {
    return this.q<EHNamespace>("GET", NS_PATH, [subscriptionId, resourceGroupName, namespaceName], options);
  }

  /** `PATCH .../namespaces/{namespaceName}` - creates or updates a namespace (idempotent). */
  async namespacesUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    body: EHNamespace,
    options: RequestOptions = {}
  ): Promise<EHNamespace> {
    return this.q<EHNamespace>(
      "PATCH",
      NS_PATH,
      [subscriptionId, resourceGroupName, namespaceName],
      options,
      body
    );
  }

  /** `PUT .../namespaces/{namespaceName}` - creates or updates a namespace (idempotent). */
  async namespacesCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    body: EHNamespace,
    options: RequestOptions = {}
  ): Promise<EHNamespace> {
    return this.q<EHNamespace>("PUT", NS_PATH, [subscriptionId, resourceGroupName, namespaceName], options, body);
  }

  /** `GET .../namespaces/{namespaceName}/ipfilterrules`. */
  async namespacesListIpFilterRules(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options: RequestOptions = {}
  ): Promise<IpFilterRuleListResult> {
    return this.q<IpFilterRuleListResult>(
      "GET",
      IP_RULES,
      [subscriptionId, resourceGroupName, namespaceName],
      options
    );
  }

  /** `DELETE .../ipfilterrules/{ipFilterRuleName}`. */
  async namespacesDeleteIpFilterRule(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    ipFilterRuleName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.q<unknown>(
      "DELETE",
      IP_RULE,
      [subscriptionId, resourceGroupName, namespaceName, ipFilterRuleName],
      options
    );
  }

  /** `GET .../ipfilterrules/{ipFilterRuleName}`. */
  async namespacesGetIpFilterRule(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    ipFilterRuleName: string,
    options: RequestOptions = {}
  ): Promise<IpFilterRule> {
    return this.q<IpFilterRule>(
      "GET",
      IP_RULE,
      [subscriptionId, resourceGroupName, namespaceName, ipFilterRuleName],
      options
    );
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
    return this.q<IpFilterRule>(
      "PUT",
      IP_RULE,
      [subscriptionId, resourceGroupName, namespaceName, ipFilterRuleName],
      options,
      body
    );
  }

  /** `GET .../namespaces/{namespaceName}/networkRuleSets/default`. */
  async namespacesGetNetworkRuleSet(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options: RequestOptions = {}
  ): Promise<NetworkRuleSet> {
    return this.q<NetworkRuleSet>(
      "GET",
      NETWORK_RULE_SET,
      [subscriptionId, resourceGroupName, namespaceName],
      options
    );
  }

  /** `PUT .../namespaces/{namespaceName}/networkRuleSets/default`. */
  async namespacesCreateOrUpdateNetworkRuleSet(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    body: NetworkRuleSet,
    options: RequestOptions = {}
  ): Promise<NetworkRuleSet> {
    return this.q<NetworkRuleSet>(
      "PUT",
      NETWORK_RULE_SET,
      [subscriptionId, resourceGroupName, namespaceName],
      options,
      body
    );
  }

  /** `GET .../namespaces/{namespaceName}/virtualnetworkrules`. */
  async namespacesListVirtualNetworkRules(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkRuleListResult> {
    return this.q<VirtualNetworkRuleListResult>(
      "GET",
      VNET_RULES,
      [subscriptionId, resourceGroupName, namespaceName],
      options
    );
  }

  /** `DELETE .../virtualnetworkrules/{virtualNetworkRuleName}`. */
  async namespacesDeleteVirtualNetworkRule(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    virtualNetworkRuleName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.q<unknown>(
      "DELETE",
      VNET_RULE,
      [subscriptionId, resourceGroupName, namespaceName, virtualNetworkRuleName],
      options
    );
  }

  /** `GET .../virtualnetworkrules/{virtualNetworkRuleName}`. */
  async namespacesGetVirtualNetworkRule(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    virtualNetworkRuleName: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkRule> {
    return this.q<VirtualNetworkRule>(
      "GET",
      VNET_RULE,
      [subscriptionId, resourceGroupName, namespaceName, virtualNetworkRuleName],
      options
    );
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
    return this.q<VirtualNetworkRule>(
      "PUT",
      VNET_RULE,
      [subscriptionId, resourceGroupName, namespaceName, virtualNetworkRuleName],
      options,
      body
    );
  }

  /** Fill a route template and return the decoded response payload. */
  private async q<T>(
    method: string,
    template: string,
    params: readonly string[],
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    return (await this.sr(method, fillPath(template, params), { body, signal: options.signal })) as T;
  }

  private async tk(): Promise<string | undefined> {
    if (this.tpv === undefined) {
      return this.st;
    }
    if (this.tpr === undefined) {
      const provider = this.tpv;
      const pending: Promise<string> = Promise.resolve().then(() => provider());
      this.tpr = pending;
      pending.catch(() => {
        if (this.tpr === pending) {
          this.tpr = undefined;
        }
      });
    }
    return this.tpr;
  }

  private iv(generation: number): void {
    if (generation === this.tg) {
      this.tg += 1;
      this.tpr = undefined;
    }
  }

  private async sr(method: string, path: string, options: { body?: unknown; signal?: AbortSignal }): Promise<unknown> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion });
    if (options.body !== undefined) {
      assertSafePayload(options.body);
    }
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
    let lastError: unknown = null;
    let refreshed = false;

    for (let attempt = 0; attempt <= this.mr; attempt += 1) {
      const generation = this.tg;
      const token = await this.tk();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.to);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers(this.hs);
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }

        const response = await this.ff(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed;
        }
        if (response.status === 401 && this.tpv !== undefined && !refreshed) {
          refreshed = true;
          this.iv(generation);
          continue;
        }
        if (RETRYABLE.has(response.status) && attempt < this.mr) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await sleep(
            Number.isFinite(retryAfter) && retryAfter > 0
              ? Math.min(retryAfter * 1000, 2_000)
              : this.bd * (attempt + 1)
          );
          continue;
        }
        const base = redact(`HTTP ${response.status} for ${method} ${path}`, token);
        const detail = typeof parsed === "string" ? redact(parsed, token) : "";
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
          throw new Error(redact(`Request timed out after ${this.to}ms`, token));
        }
        lastError = error;
        if (attempt < this.mr) {
          await sleep(this.bd * (attempt + 1));
          continue;
        }
        if (error instanceof Error) {
          throw new Error(redact(error.message, token));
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
}

/** Convenience factory mirroring `new EventHubClient(options)`. */
export function createClient(options: ClientOptions = {}): EventHubClient {
  return new EventHubClient(options);
}
