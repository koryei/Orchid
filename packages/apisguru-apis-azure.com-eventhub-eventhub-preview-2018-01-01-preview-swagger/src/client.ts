/**
 * Zero-dependency TypeScript SDK for the Azure Event Hubs management API,
 * built purely on Web Standards (`fetch`, `URL`, `Headers`, `AbortController`).
 * Every operation is one short row of a shared route table dispatched by a
 * single hardened request function.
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
const SUB_EH = `${SUB_PATH}/providers/Microsoft.EventHub`;
const NS_PATH = `${EH_PATH}/namespaces/${NS_NAME}`;
const CL_PATH = `${EH_PATH}/clusters/${CL_NAME}`;

/**
 * Route table row: `[path template, method code, operation id]`.
 * Method codes: 0 GET, 1 PUT, 2 PATCH, 3 DELETE.
 */
export type Route = readonly [string, number, string];

export const METHODS = ["GET", "PUT", "PATCH", "DELETE"] as const;

const ROUTES: readonly Route[] = [
  ["/providers/Microsoft.EventHub/operations", 0, "Operations_List"],
  [`${SUB_EH}/availableClusterRegions`, 0, "Clusters_ListAvailableClusters"],
  [`${SUB_EH}/namespaces`, 0, "Namespaces_List"],
  [`${EH_PATH}/clusters`, 0, "Clusters_ListByResourceGroup"],
  [CL_PATH, 3, "Clusters_Delete"],
  [CL_PATH, 0, "Clusters_Get"],
  [CL_PATH, 2, "Clusters_Patch"],
  [CL_PATH, 1, "Clusters_Put"],
  [`${CL_PATH}/namespaces`, 0, "Clusters_ListNamespaces"],
  [`${CL_PATH}/quotaConfiguration/default`, 0, "Configuration_Get"],
  [`${CL_PATH}/quotaConfiguration/default`, 2, "Configuration_Patch"],
  [`${EH_PATH}/namespaces`, 0, "Namespaces_ListByResourceGroup"],
  [NS_PATH, 3, "Namespaces_Delete"],
  [NS_PATH, 0, "Namespaces_Get"],
  [NS_PATH, 2, "Namespaces_Update"],
  [NS_PATH, 1, "Namespaces_CreateOrUpdate"],
  [`${NS_PATH}/ipfilterrules`, 0, "Namespaces_ListIPFilterRules"],
  [`${NS_PATH}/ipfilterrules/${IP_NAME}`, 3, "Namespaces_DeleteIpFilterRule"],
  [`${NS_PATH}/ipfilterrules/${IP_NAME}`, 0, "Namespaces_GetIpFilterRule"],
  [`${NS_PATH}/ipfilterrules/${IP_NAME}`, 1, "Namespaces_CreateOrUpdateIpFilterRule"],
  [`${NS_PATH}/networkRuleSets/default`, 0, "Namespaces_GetNetworkRuleSet"],
  [`${NS_PATH}/networkRuleSets/default`, 1, "Namespaces_CreateOrUpdateNetworkRuleSet"],
  [`${NS_PATH}/virtualnetworkrules`, 0, "Namespaces_ListVirtualNetworkRules"],
  [`${NS_PATH}/virtualnetworkrules/${VNET_NAME}`, 3, "Namespaces_DeleteVirtualNetworkRule"],
  [`${NS_PATH}/virtualnetworkrules/${VNET_NAME}`, 0, "Namespaces_GetVirtualNetworkRule"],
  [`${NS_PATH}/virtualnetworkrules/${VNET_NAME}`, 1, "Namespaces_CreateOrUpdateVirtualNetworkRule"],
];

/** 100% of the operations defined in the Event Hub OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([path, code, operationId]) => ({
  method: METHODS[code] ?? "GET",
  path,
  operationId,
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
  readonly display?: { readonly provider?: string; readonly resource?: string; readonly operation?: string };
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
  readonly properties?: { readonly virtualNetworkSubnetId?: string };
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

const BASE_URL = "https://management.azure.com";
const API_VERSION = "2018-01-01-preview";
const RETRYABLE = new Set([429, 502, 503, 504]);
const FORBIDDEN = /^(?:__proto__|constructor|prototype)$/;
const MAX_DEPTH = 24;
const MAX_STRING = 100_000;
const CONTROL = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const SLASH = /[/\\]/;
const DOTS = /^\.\.?$/;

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
      if (FORBIDDEN.test(key)) {
        throw new Error(`Prototype pollution key rejected: ${key}`);
      }
      assertSafePayload((value as Record<string, unknown>)[key], depth + 1);
    }
  }
}

function clean(value: string): string {
  if (CONTROL.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function redact(text: string, secret: string | undefined): string {
  return secret === undefined || secret.length === 0 ? text : text.split(secret).join("[REDACTED]");
}

function redactValue(value: unknown, secret: string | undefined): unknown {
  if (secret === undefined || secret.length === 0) {
    return value;
  }
  try {
    return JSON.parse(redact(JSON.stringify(value), secret));
  } catch {
    return redact(String(value), secret);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function segment(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    decoded = value;
  }
  if (DOTS.test(value) || DOTS.test(decoded) || SLASH.test(value + decoded)) {
    throw new Error("Path traversal segment rejected");
  }
  if (CONTROL.test(decoded)) {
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
    return segment(key, value);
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

/** Typed client for the Azure Event Hubs management API. */
export class EventHubClient {
  private readonly bu: string;
  private readonly av: string;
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
    this.bu = options.baseUrl ?? BASE_URL;
    this.av = options.apiVersion ?? API_VERSION;
    this.st = options.token;
    this.tpv = options.tokenProvider;
    this.to = options.timeoutMs ?? 15_000;
    this.mr = options.maxRetries ?? 2;
    this.bd = options.baseDelayMs ?? 50;
    this.ff = options.fetch ?? globalThis.fetch;
    this.hs = new Headers({ Accept: "application/json" });
    for (const [name, value] of Object.entries(options.headers ?? {})) {
      if (!HEADER_NAME.test(name)) {
        throw new Error(`Invalid header name: ${name}`);
      }
      this.hs.set(name, clean(value));
    }
    if (this.st !== undefined) {
      clean(this.st);
    }
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const raw = this.bu.replace(/\/$/, "");
    let base: URL;
    try {
      base = new URL(raw);
    } catch {
      throw new Error("Invalid base URL");
    }
    if ((base.protocol !== "https:" && base.protocol !== "http:") || base.username || base.password) {
      throw new Error(
        base.username || base.password
          ? "Credentials in base URL are rejected"
          : `Unsupported protocol: ${base.protocol}`
      );
    }
    if (path.startsWith("//") || path.includes("\\")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const url = new URL(`${raw}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (FORBIDDEN.test(key)) {
        throw new Error(`Prototype pollution key rejected: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute any operation of the route table by operation id. */
  async call<T>(
    operationId: string,
    params: readonly string[] = [],
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<T> {
    const route = ROUTES.find((row) => row[2] === operationId);
    if (route === undefined) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return (await this.sr(METHODS[route[1]] ?? "GET", fillPath(route[0], params), body, options.signal)) as T;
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

  private async sr(method: string, path: string, body: unknown, signal: AbortSignal | undefined): Promise<unknown> {
    const url = this.buildUrl(path, { "api-version": this.av });
    if (body !== undefined) {
      assertSafePayload(body);
    }
    const bodyText = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = null;
    let refreshed = false;

    for (let attempt = 0; attempt <= this.mr; attempt += 1) {
      const generation = this.tg;
      const token = await this.tk();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.to);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers(this.hs);
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${clean(token)}`);
        }

        const response = await this.ff(url, { method, headers, body: bodyText, signal: controller.signal });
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
        signal?.removeEventListener("abort", forwardAbort);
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

/** Typed facade methods, one per route, bound onto the prototype below. */
interface Routes {
  operationsList(options?: RequestOptions): Promise<OperationListResult>;
  clustersListAvailableClusters(subscriptionId: string, options?: RequestOptions): Promise<AvailableClustersList>;
  namespacesList(subscriptionId: string, options?: RequestOptions): Promise<EHNamespaceListResult>;
  clustersListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options?: RequestOptions
  ): Promise<ClusterListResult>;
  clustersDelete(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    options?: RequestOptions
  ): Promise<void>;
  clustersGet(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    options?: RequestOptions
  ): Promise<Cluster>;
  clustersPatch(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    body: object,
    options?: RequestOptions
  ): Promise<Cluster>;
  clustersPut(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    body: object,
    options?: RequestOptions
  ): Promise<Cluster>;
  clustersListNamespaces(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    options?: RequestOptions
  ): Promise<EHNamespaceIdListResult>;
  configurationGet(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    options?: RequestOptions
  ): Promise<ClusterQuotaConfigurationProperties>;
  configurationPatch(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    body: object,
    options?: RequestOptions
  ): Promise<ClusterQuotaConfigurationProperties>;
  namespacesListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options?: RequestOptions
  ): Promise<EHNamespaceListResult>;
  namespacesDelete(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options?: RequestOptions
  ): Promise<void>;
  namespacesGet(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options?: RequestOptions
  ): Promise<EHNamespace>;
  namespacesUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    body: object,
    options?: RequestOptions
  ): Promise<EHNamespace>;
  namespacesCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    body: object,
    options?: RequestOptions
  ): Promise<EHNamespace>;
  namespacesListIpFilterRules(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options?: RequestOptions
  ): Promise<IpFilterRuleListResult>;
  namespacesDeleteIpFilterRule(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    ipFilterRuleName: string,
    options?: RequestOptions
  ): Promise<void>;
  namespacesGetIpFilterRule(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    ipFilterRuleName: string,
    options?: RequestOptions
  ): Promise<IpFilterRule>;
  namespacesCreateOrUpdateIpFilterRule(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    ipFilterRuleName: string,
    body: object,
    options?: RequestOptions
  ): Promise<IpFilterRule>;
  namespacesGetNetworkRuleSet(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options?: RequestOptions
  ): Promise<NetworkRuleSet>;
  namespacesCreateOrUpdateNetworkRuleSet(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    body: object,
    options?: RequestOptions
  ): Promise<NetworkRuleSet>;
  namespacesListVirtualNetworkRules(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options?: RequestOptions
  ): Promise<VirtualNetworkRuleListResult>;
  namespacesDeleteVirtualNetworkRule(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    virtualNetworkRuleName: string,
    options?: RequestOptions
  ): Promise<void>;
  namespacesGetVirtualNetworkRule(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    virtualNetworkRuleName: string,
    options?: RequestOptions
  ): Promise<VirtualNetworkRule>;
  namespacesCreateOrUpdateVirtualNetworkRule(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    virtualNetworkRuleName: string,
    body: object,
    options?: RequestOptions
  ): Promise<VirtualNetworkRule>;
}

export interface EventHubClient extends Routes {}

function camel(id: string): string {
  const [head, ...rest] = id.split("_");
  return (head ?? "").toLowerCase() + rest.map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join("");
}

for (const [template, code, id] of ROUTES) {
  const count = template.split("{").length - 1;
  const hasBody = code === 1 || code === 2;
  (EventHubClient.prototype as unknown as Record<string, unknown>)[camel(id)] = function (
    this: EventHubClient,
    ...args: unknown[]
  ): Promise<unknown> {
    const pending = this.call(
      id,
      args.slice(0, count) as string[],
      hasBody ? args[count] : undefined,
      (args[hasBody ? count + 1 : count] ?? {}) as RequestOptions
    );
    return code === 3 ? pending.then(() => undefined) : pending;
  };
}

/**
 * `camel` only lowercases the first word of a segment, so the acronym segment
 * `IPFilterRule` keeps its capitals at runtime while the typed `Routes`
 * interface declares the idiomatic `IpFilterRule` spelling. Re-key the
 * prototype with that spelling so both call styles resolve to one method.
 */
function declaredCamel(id: string): string {
  return camel(id).replace(/IPFilter/g, "IpFilter");
}

for (const [, , id] of ROUTES) {
  const proto = EventHubClient.prototype as unknown as Record<string, unknown>;
  const runtimeName = camel(id);
  const declaredName = declaredCamel(id);
  const method = proto[runtimeName];
  if (declaredName !== runtimeName && typeof method === "function") {
    proto[declaredName] = method;
  }
}
