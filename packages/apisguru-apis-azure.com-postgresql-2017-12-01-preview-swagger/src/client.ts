/**
 * Zero-dependency TypeScript SDK for the Azure Database for PostgreSQL
 * management API (`2017-12-01-preview`), built on Web Standards only:
 * `fetch`, `URL`, `Headers` and `AbortController`.
 *
 * Every operation lives in one compact route table; the public methods are
 * derived from it at construction time, which keeps the bundle tiny while
 * `SDK_ENDPOINTS` still describes 100% of the OpenAPI document.
 *
 * Untrusted input crosses {@link ./guard} first: the base URL is pinned to a
 * trusted origin, path parameters are checked for traversal, headers are
 * checked for CRLF injection and request bodies are copied into fresh objects
 * so `__proto__` payloads cannot pollute anything.
 */
import {
  assertHeaderName,
  assertSafeBaseUrl,
  assertSafePathValue,
  cleanHeader,
  hasDotSegment,
  serializeBody,
} from "./guard";
import { redact } from "./credentials";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters substituted into an OpenAPI path template. */
export type PathParams = Record<string, string | undefined>;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  baseUrl?: string;
  subscriptionId?: string;
  accessToken?: string;
  apiVersion?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
}

/** Azure managed identity of a resource. */
export interface Identity {
  principalId?: string;
  tenantId?: string;
  type?: string;
}

/** Generic Azure resource envelope. */
export interface Resource {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
  sku?: Sku;
  identity?: Identity;
  properties?: Record<string, unknown>;
  [key: string]: unknown;
}

/** Generic Azure list envelope. */
export interface ListResult<T = Resource> {
  value?: T[];
  nextLink?: string;
  [key: string]: unknown;
}

/** A REST API operation definition. */
export interface Operation {
  name?: string;
  origin?: string;
  display?: Record<string, string | undefined>;
  properties?: Record<string, unknown>;
}

/** Result of a name availability probe. */
export interface NameAvailability {
  nameAvailable?: boolean;
  message?: string;
  reason?: string;
}

/** A performance tier available at a location. */
export interface PerformanceTier {
  id?: string;
  serviceLevelObjectives?: Record<string, unknown>[];
}

/** Billing information for a server. */
export interface Sku {
  name?: string;
  tier?: string;
  capacity?: number;
  size?: string;
  family?: string;
}

/** Storage profile of a server. */
export interface StorageProfile {
  storageMB?: number;
  backupRetentionDays?: number;
  geoRedundantBackup?: string;
  storageAutogrow?: string;
}

/** Properties used to create a server. */
export interface ServerPropertiesForCreate {
  createMode: string;
  version?: string;
  sslEnforcement?: string;
  storageProfile?: StorageProfile;
  administratorLogin?: string;
  administratorLoginPassword?: string;
  sourceServerId?: string;
  restorePointInTime?: string;
}

/** Payload of `PUT .../servers/{serverName}`. */
export interface ServerForCreate {
  location: string;
  properties: ServerPropertiesForCreate;
  sku?: Sku;
  tags?: Record<string, string>;
}

/** Payload of `PATCH .../servers/{serverName}`. */
export interface ServerUpdateParameters {
  sku?: Sku;
  tags?: Record<string, string>;
  properties?: Partial<ServerPropertiesForCreate> & { replicationRole?: string };
}

/** Payload of `PUT .../configurations/{configurationName}`. */
export interface ConfigurationInput {
  properties?: { value?: string; source?: string };
}

/** Payload of `PUT .../databases/{databaseName}`. */
export interface DatabaseInput {
  properties?: { charset?: string; collation?: string };
}

/** Payload of `PUT .../firewallRules/{firewallRuleName}`. */
export interface FirewallRuleInput {
  properties: { startIpAddress: string; endIpAddress: string };
}

/** Payload of `PUT .../virtualNetworkRules/{virtualNetworkRuleName}`. */
export interface VirtualNetworkRuleInput {
  properties: { virtualNetworkSubnetId: string; ignoreMissingVnetServiceEndpoint?: boolean };
}

/** Payload of `PUT .../securityAlertPolicies/{securityAlertPolicyName}`. */
export interface SecurityAlertPolicyInput {
  properties: {
    state: string;
    disabledAlerts?: string[];
    emailAccountAdmins?: boolean;
    emailAddresses?: string[];
    retentionDays?: number;
    storageAccountAccessKey?: string;
    storageEndpoint?: string;
  };
}

/** Payload of `PUT .../Administrators/activeDirectory`. */
export interface ServerAdministratorInput {
  properties: { administratorType: string; login: string; sid: string; tenantId: string };
}

/** Payload of `POST .../checkNameAvailability`. */
export interface NameAvailabilityRequest {
  name: string;
  type?: string;
}

/** Scope of a subscription-wide operation; `subscriptionId` may come from the client. */
export interface SubscriptionScope {
  subscriptionId?: string;
}

/** Scope of a resource-group operation. */
export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

/** Scope of a server operation. */
export interface ServerScope extends ResourceGroupScope {
  serverName: string;
}

/** Scope of a configuration operation. */
export interface ConfigurationScope extends ServerScope {
  configurationName: string;
}

/** Scope of a database operation. */
export interface DatabaseScope extends ServerScope {
  databaseName: string;
}

/** Scope of a firewall rule operation. */
export interface FirewallRuleScope extends ServerScope {
  firewallRuleName: string;
}

/** Scope of a virtual network rule operation. */
export interface VirtualNetworkRuleScope extends ServerScope {
  virtualNetworkRuleName: string;
}

/** Scope of a security alert policy operation. */
export interface SecurityAlertPolicyScope extends ServerScope {
  securityAlertPolicyName: string;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redact(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const PROVIDER = "/providers/Microsoft.DBforPostgreSQL";
const SUB = `/subscriptions/{subscriptionId}${PROVIDER}`;
const GROUP = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${PROVIDER}`;
const SRV = `${GROUP}/servers/{serverName}`;

/** `[method, path, operationId]` for every operation of the OpenAPI document. */
const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", `${PROVIDER}/operations`, "Operations_List"],
  ["POST", `${SUB}/checkNameAvailability`, "CheckNameAvailability_Execute"],
  ["GET", `${SUB}/locations/{locationName}/performanceTiers`, "LocationBasedPerformanceTier_List"],
  ["GET", `${SUB}/servers`, "Servers_List"],
  ["GET", `${GROUP}/servers`, "Servers_ListByResourceGroup"],
  ["DELETE", SRV, "Servers_Delete"],
  ["GET", SRV, "Servers_Get"],
  ["PATCH", SRV, "Servers_Update"],
  ["PUT", SRV, "Servers_Create"],
  ["DELETE", `${SRV}/Administrators/activeDirectory`, "ServerAdministrators_Delete"],
  ["GET", `${SRV}/Administrators/activeDirectory`, "ServerAdministrators_Get"],
  ["PUT", `${SRV}/Administrators/activeDirectory`, "ServerAdministrators_CreateOrUpdate"],
  ["GET", `${SRV}/Replicas`, "Replicas_ListByServer"],
  ["GET", `${SRV}/administrators`, "ServerAdministrators_ListByServer"],
  ["GET", `${SRV}/configurations`, "Configurations_ListByServer"],
  ["GET", `${SRV}/configurations/{configurationName}`, "Configurations_Get"],
  ["PUT", `${SRV}/configurations/{configurationName}`, "Configurations_CreateOrUpdate"],
  ["GET", `${SRV}/databases`, "Databases_ListByServer"],
  ["DELETE", `${SRV}/databases/{databaseName}`, "Databases_Delete"],
  ["GET", `${SRV}/databases/{databaseName}`, "Databases_Get"],
  ["PUT", `${SRV}/databases/{databaseName}`, "Databases_CreateOrUpdate"],
  ["GET", `${SRV}/firewallRules`, "FirewallRules_ListByServer"],
  ["DELETE", `${SRV}/firewallRules/{firewallRuleName}`, "FirewallRules_Delete"],
  ["GET", `${SRV}/firewallRules/{firewallRuleName}`, "FirewallRules_Get"],
  ["PUT", `${SRV}/firewallRules/{firewallRuleName}`, "FirewallRules_CreateOrUpdate"],
  ["GET", `${SRV}/logFiles`, "LogFiles_ListByServer"],
  ["POST", `${SRV}/restart`, "Servers_Restart"],
  ["GET", `${SRV}/securityAlertPolicies/{securityAlertPolicyName}`, "ServerSecurityAlertPolicies_Get"],
  ["PUT", `${SRV}/securityAlertPolicies/{securityAlertPolicyName}`, "ServerSecurityAlertPolicies_CreateOrUpdate"],
  ["GET", `${SRV}/virtualNetworkRules`, "VirtualNetworkRules_ListByServer"],
  ["DELETE", `${SRV}/virtualNetworkRules/{virtualNetworkRuleName}`, "VirtualNetworkRules_Delete"],
  ["GET", `${SRV}/virtualNetworkRules/{virtualNetworkRuleName}`, "VirtualNetworkRules_Get"],
  ["PUT", `${SRV}/virtualNetworkRules/{virtualNetworkRuleName}`, "VirtualNetworkRules_CreateOrUpdate"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** `ServerAdministrators_CreateOrUpdate` -> `server_administrators_create_or_update`. */
function snake(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

/** `servers_get` -> `serversGet`. */
function camel(name: string): string {
  return name.replace(/_([a-z0-9])/g, (_match: string, letter: string) => letter.toUpperCase());
}

const RETRYABLE = new Set<number>([429, 502, 503, 504]);
const DEFAULT_TIMEOUT = 15_000;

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

function retryDelay(response: Response, attempt: number, base: number): number {
  const after = Number(response.headers.get("Retry-After") ?? "0");
  return Number.isFinite(after) && after > 0 ? Math.min(after * 1000, 2_000) : base * (attempt + 1);
}

/** Never let a raw token escape through an error message. */
function errorMessage(error: unknown): string {
  return redact(error instanceof Error ? error.message : "Unknown error");
}

/**
 * Typed client for the Azure Database for PostgreSQL management API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const servers = await client.serversList({ subscriptionId });
 */
export interface OrchidClient {
  operationsList(options?: RequestOptions): Promise<ListResult<Operation>>;
  checkNameAvailabilityExecute(
    params: SubscriptionScope,
    body: NameAvailabilityRequest,
    options?: RequestOptions
  ): Promise<NameAvailability>;
  locationBasedPerformanceTierList(
    params: SubscriptionScope & { locationName: string },
    options?: RequestOptions
  ): Promise<ListResult<PerformanceTier>>;
  serversList(params: SubscriptionScope, options?: RequestOptions): Promise<ListResult>;
  serversListByResourceGroup(params: ResourceGroupScope, options?: RequestOptions): Promise<ListResult>;
  serversGet(params: ServerScope, options?: RequestOptions): Promise<Resource>;
  serversCreate(params: ServerScope, body: ServerForCreate, options?: RequestOptions): Promise<Resource>;
  serversUpdate(params: ServerScope, body: ServerUpdateParameters, options?: RequestOptions): Promise<Resource>;
  serversDelete(params: ServerScope, options?: RequestOptions): Promise<void>;
  serversRestart(params: ServerScope, options?: RequestOptions): Promise<void>;
  serverAdministratorsListByServer(params: ServerScope, options?: RequestOptions): Promise<ListResult>;
  serverAdministratorsGet(params: ServerScope, options?: RequestOptions): Promise<Resource>;
  serverAdministratorsCreateOrUpdate(
    params: ServerScope,
    body: ServerAdministratorInput,
    options?: RequestOptions
  ): Promise<Resource>;
  serverAdministratorsDelete(params: ServerScope, options?: RequestOptions): Promise<void>;
  replicasListByServer(params: ServerScope, options?: RequestOptions): Promise<ListResult>;
  configurationsListByServer(params: ServerScope, options?: RequestOptions): Promise<ListResult>;
  configurationsGet(params: ConfigurationScope, options?: RequestOptions): Promise<Resource>;
  configurationsCreateOrUpdate(
    params: ConfigurationScope,
    body: ConfigurationInput,
    options?: RequestOptions
  ): Promise<Resource>;
  databasesListByServer(params: ServerScope, options?: RequestOptions): Promise<ListResult>;
  databasesGet(params: DatabaseScope, options?: RequestOptions): Promise<Resource>;
  databasesCreateOrUpdate(params: DatabaseScope, body: DatabaseInput, options?: RequestOptions): Promise<Resource>;
  databasesDelete(params: DatabaseScope, options?: RequestOptions): Promise<void>;
  firewallRulesListByServer(params: ServerScope, options?: RequestOptions): Promise<ListResult>;
  firewallRulesGet(params: FirewallRuleScope, options?: RequestOptions): Promise<Resource>;
  firewallRulesCreateOrUpdate(
    params: FirewallRuleScope,
    body: FirewallRuleInput,
    options?: RequestOptions
  ): Promise<Resource>;
  firewallRulesDelete(params: FirewallRuleScope, options?: RequestOptions): Promise<void>;
  logFilesListByServer(params: ServerScope, options?: RequestOptions): Promise<ListResult>;
  serverSecurityAlertPoliciesGet(params: SecurityAlertPolicyScope, options?: RequestOptions): Promise<Resource>;
  serverSecurityAlertPoliciesCreateOrUpdate(
    params: SecurityAlertPolicyScope,
    body: SecurityAlertPolicyInput,
    options?: RequestOptions
  ): Promise<Resource>;
  virtualNetworkRulesListByServer(params: ServerScope, options?: RequestOptions): Promise<ListResult>;
  virtualNetworkRulesGet(params: VirtualNetworkRuleScope, options?: RequestOptions): Promise<Resource>;
  virtualNetworkRulesCreateOrUpdate(
    params: VirtualNetworkRuleScope,
    body: VirtualNetworkRuleInput,
    options?: RequestOptions
  ): Promise<Resource>;
  virtualNetworkRulesDelete(params: VirtualNetworkRuleScope, options?: RequestOptions): Promise<void>;
}

export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly settings: ClientOptions;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? "https://management.azure.com";
    this.apiVersion = options.apiVersion ?? "2017-12-01-preview";
    this.settings = options;
    const self = this as unknown as Record<string, unknown>;
    for (const [method, path, operationId] of ROUTES) {
      const hasBody = method === "PUT" || method === "PATCH" || (method === "POST" && !path.endsWith("/restart"));
      self[camel(snake(operationId))] = hasBody
        ? (params: PathParams = {}, body?: unknown, opts: RequestOptions = {}) =>
            this.request(method, path, params, opts, body)
        : (params: PathParams = {}, opts: RequestOptions = {}) => this.request(method, path, params, opts);
    }
  }

  /**
   * Build a same-origin URL for a known endpoint path. The base URL is pinned
   * to a trusted origin and dot-segments are refused before the URL parser can
   * normalise them away, so a path can never escape the API root.
   */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = assertSafeBaseUrl(this.baseUrl);
    if (hasDotSegment(path)) {
      throw new Error("Path traversal blocked");
    }
    const url = new URL(`${base.origin}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute one operation, expanding path parameters and retrying transient failures. */
  async request<T = unknown>(
    method: string,
    path: string,
    params: PathParams = {},
    options: RequestOptions = {},
    body?: unknown
  ): Promise<T> {
    const values: PathParams = { ...params, subscriptionId: params.subscriptionId || this.settings.subscriptionId };
    const expanded = path.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
      const value = values[name];
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(assertSafePathValue(name, value));
    });
    const url = this.buildUrl(expanded, { "api-version": this.apiVersion });
    const payload = body === undefined ? undefined : serializeBody(body);
    const retries = this.settings.maxRetries ?? 2;
    const base = this.settings.baseDelayMs ?? 50;

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.settings.timeoutMs ?? DEFAULT_TIMEOUT);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.settings.headers ?? {})) {
          headers.set(assertHeaderName(key), cleanHeader(key, String(value)));
        }
        if (this.settings.accessToken) {
          headers.set("Authorization", `Bearer ${cleanHeader("Authorization", String(this.settings.accessToken))}`);
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const response = await (this.settings.fetch ?? globalThis.fetch)(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const data = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return data as T;
        }
        if (RETRYABLE.has(response.status) && attempt < retries) {
          await sleep(retryDelay(response, attempt, base));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, data);
      } catch (error) {
        if (error instanceof ApiError || attempt >= retries) {
          throw error instanceof ApiError ? error : new Error(errorMessage(error));
        }
        await sleep(base * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
