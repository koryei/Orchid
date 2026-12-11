/**
 * Zero-dependency TypeScript SDK for the Azure Security Center management API
 * (`apisguru-apis-azure.com-security-2015-06-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every untrusted input (path parameters, query keys, header values, bodies and
 * response payloads) passes through the hardened primitives in `./security`.
 */
import {
  DEFAULT_JSON_LIMITS,
  REDACTED,
  SingleFlight,
  assertHeaderName,
  assertJsonBudget,
  assertQueryKey,
  encodePathSegment,
  redactDeep,
  redactSecrets,
  sanitizeHeaderValue,
  sanitizeJsonValue,
  type JsonLimits,
} from "./security";

export {
  REDACTED,
  SingleFlight,
  encodePathSegment,
  redactDeep,
  redactSecrets,
  sanitizeHeaderValue,
  sanitizeJsonValue,
  type JsonLimits,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Security Center OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.Security/operations", operationId: "Operations_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/alerts", operationId: "Alerts_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/allowedConnections", operationId: "AllowedConnections_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/discoveredSecuritySolutions", operationId: "DiscoveredSecuritySolutions_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/externalSecuritySolutions", operationId: "ExternalSecuritySolutions_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/jitNetworkAccessPolicies", operationId: "JitNetworkAccessPolicies_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations", operationId: "Locations_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}", operationId: "Locations_Get" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/ExternalSecuritySolutions", operationId: "ExternalSecuritySolutions_ListByHomeRegion" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts", operationId: "Alerts_ListSubscriptionLevelAlertsByRegion" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}", operationId: "Alerts_GetSubscriptionLevelAlert" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/{alertUpdateActionType}", operationId: "Alerts_UpdateSubscriptionLevelAlertState" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/allowedConnections", operationId: "AllowedConnections_ListByHomeRegion" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/discoveredSecuritySolutions", operationId: "DiscoveredSecuritySolutions_ListByHomeRegion" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies", operationId: "JitNetworkAccessPolicies_ListByRegion" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/tasks", operationId: "Tasks_ListByHomeRegion" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/tasks/{taskName}", operationId: "Tasks_GetSubscriptionLevelTask" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/tasks/{taskName}/{taskUpdateActionType}", operationId: "Tasks_UpdateSubscriptionLevelTaskState" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/topologies", operationId: "Topology_ListByHomeRegion" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/tasks", operationId: "Tasks_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/topologies", operationId: "Topology_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/alerts", operationId: "Alerts_ListByResourceGroup" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/jitNetworkAccessPolicies", operationId: "JitNetworkAccessPolicies_ListByResourceGroup" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/ExternalSecuritySolutions/{externalSecuritySolutionsName}", operationId: "ExternalSecuritySolutions_Get" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts", operationId: "Alerts_ListResourceGroupLevelAlertsByRegion" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}", operationId: "Alerts_GetResourceGroupLevelAlerts" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/{alertUpdateActionType}", operationId: "Alerts_UpdateResourceGroupLevelAlertState" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/allowedConnections/{connectionType}", operationId: "AllowedConnections_Get" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/discoveredSecuritySolutions/{discoveredSecuritySolutionName}", operationId: "DiscoveredSecuritySolutions_Get" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies", operationId: "JitNetworkAccessPolicies_ListByResourceGroupAndRegion" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies/{jitNetworkAccessPolicyName}", operationId: "JitNetworkAccessPolicies_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies/{jitNetworkAccessPolicyName}", operationId: "JitNetworkAccessPolicies_Get" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies/{jitNetworkAccessPolicyName}", operationId: "JitNetworkAccessPolicies_CreateOrUpdate" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies/{jitNetworkAccessPolicyName}/{jitNetworkAccessPolicyInitiateType}", operationId: "JitNetworkAccessPolicies_Initiate" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/tasks", operationId: "Tasks_ListByResourceGroup" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/tasks/{taskName}", operationId: "Tasks_GetResourceGroupLevelTask" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/tasks/{taskName}/{taskUpdateActionType}", operationId: "Tasks_UpdateResourceGroupLevelTaskState" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/topologies/{topologyResourceName}", operationId: "Topology_Get" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Describes an Azure resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Describes an Azure resource with a location. */
export interface Location {
  readonly location?: string;
}

/** Describes an Azure resource with a kind. */
export interface Kind {
  readonly kind?: string;
}

/** Error details. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly message?: string;
}

/** Error response structure. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** Security alert properties. */
export interface AlertProperties {
  readonly actionTaken?: string;
  readonly alertDisplayName?: string;
  readonly alertName?: string;
  readonly associatedResource?: string;
  readonly canBeInvestigated?: boolean;
  readonly compromisedEntity?: string;
  readonly confidenceScore?: number;
  readonly description?: string;
  readonly detectedTimeUtc?: string;
  readonly instanceId?: string;
  readonly isIncident?: boolean;
  readonly remediationSteps?: string;
  readonly reportedSeverity?: string;
  readonly reportedTimeUtc?: string;
  readonly state?: string;
  readonly subscriptionId?: string;
  readonly systemSource?: string;
  readonly vendorName?: string;
  readonly workspaceArmId?: string;
}

/** Security alert. */
export interface Alert extends Resource {
  readonly properties?: AlertProperties;
}

/** List of security alerts. */
export interface AlertList {
  readonly nextLink?: string;
  readonly value?: readonly Alert[];
}

/** Describes the allowed traffic between Azure resources. */
export interface AllowedConnectionsResourceProperties {
  readonly calculatedDateTime?: string;
  readonly connectableResources?: readonly ConnectableResource[];
}

/** The resource whose properties describes the allowed traffic between Azure resources. */
export interface AllowedConnectionsResource extends Resource, Location {
  readonly properties?: AllowedConnectionsResourceProperties;
}

/** List of all possible traffic between Azure resources. */
export interface AllowedConnectionsList {
  readonly nextLink?: string;
  readonly value?: readonly AllowedConnectionsResource[];
}

/** Describes the allowed inbound and outbound traffic of an Azure resource. */
export interface ConnectableResource {
  readonly id?: string;
  readonly inboundConnectedResources?: readonly ConnectedResource[];
  readonly outboundConnectedResources?: readonly ConnectedResource[];
}

/** Describes properties of a connected resource. */
export interface ConnectedResource {
  readonly connectedResourceId?: string;
  readonly tcpPorts?: string;
  readonly udpPorts?: string;
}

/** Discovered security solution properties. */
export interface DiscoveredSecuritySolutionProperties {
  readonly offer?: string;
  readonly publisher?: string;
  readonly securityFamily?: string;
  readonly sku?: string;
}

/** Discovered security solution. */
export interface DiscoveredSecuritySolution extends Resource, Location {
  readonly properties?: DiscoveredSecuritySolutionProperties;
}

/** List of discovered security solutions. */
export interface DiscoveredSecuritySolutionList {
  readonly nextLink?: string;
  readonly value?: readonly DiscoveredSecuritySolution[];
}

/** External security solution properties. */
export interface ExternalSecuritySolutionProperties {
  readonly deviceType?: string;
  readonly deviceVendor?: string;
  readonly workspace?: ConnectedWorkspace;
}

/** Represents an OMS workspace to which the solution is connected. */
export interface ConnectedWorkspace {
  readonly id?: string;
}

/** Represents a security solution external to Azure Security Center. */
export interface ExternalSecuritySolution extends Resource, Location, Kind {
  readonly properties?: ExternalSecuritySolutionProperties;
}

/** List of external security solutions. */
export interface ExternalSecuritySolutionList {
  readonly nextLink?: string;
  readonly value?: readonly ExternalSecuritySolution[];
}

/** Port number. */
export type PortNumber = number;

/** JIT network access port rule. */
export interface JitNetworkAccessPortRule {
  readonly allowedSourceAddressPrefix?: string;
  readonly allowedSourceAddressPrefixes?: readonly string[];
  readonly maxRequestAccessDuration?: string;
  readonly number?: PortNumber;
  readonly protocol?: string;
}

/** JIT network access policy virtual machine. */
export interface JitNetworkAccessPolicyVirtualMachine {
  readonly id?: string;
  readonly ports?: readonly JitNetworkAccessPortRule[];
}

/** JIT network access request port. */
export interface JitNetworkAccessRequestPort {
  readonly allowedSourceAddressPrefix?: string;
  readonly allowedSourceAddressPrefixes?: readonly string[];
  readonly endTimeUtc?: string;
  readonly number?: PortNumber;
  readonly status?: string;
  readonly statusReason?: string;
}

/** JIT network access request virtual machine. */
export interface JitNetworkAccessRequestVirtualMachine {
  readonly id?: string;
  readonly ports?: readonly JitNetworkAccessRequestPort[];
}

/** JIT network access request. */
export interface JitNetworkAccessRequest {
  readonly requestor?: string;
  readonly startTimeUtc?: string;
  readonly virtualMachines?: readonly JitNetworkAccessRequestVirtualMachine[];
}

/** JIT network access policy properties. */
export interface JitNetworkAccessPolicyProperties {
  readonly provisioningState?: string;
  readonly requests?: readonly JitNetworkAccessRequest[];
  readonly virtualMachines?: readonly JitNetworkAccessPolicyVirtualMachine[];
}

/** JIT network access policy. */
export interface JitNetworkAccessPolicy extends Resource, Location, Kind {
  readonly properties?: JitNetworkAccessPolicyProperties;
}

/** List of JIT network access policies. */
export interface JitNetworkAccessPoliciesList {
  readonly nextLink?: string;
  readonly value?: readonly JitNetworkAccessPolicy[];
}

/** JIT network access policy initiate port. */
export interface JitNetworkAccessPolicyInitiatePort {
  readonly allowedSourceAddressPrefix?: string;
  readonly endTimeUtc?: string;
  readonly number?: PortNumber;
}

/** JIT network access policy initiate virtual machine. */
export interface JitNetworkAccessPolicyInitiateVirtualMachine {
  readonly id?: string;
  readonly ports?: readonly JitNetworkAccessPolicyInitiatePort[];
}

/** JIT network access policy initiate request body. */
export interface JitNetworkAccessPolicyInitiateRequest {
  readonly virtualMachines?: readonly JitNetworkAccessPolicyInitiateVirtualMachine[];
}

/** ASC location properties. */
export type AscLocationProperties = Record<string, never>;

/** The ASC location of the subscription. */
export interface AscLocation extends Resource {
  readonly properties?: AscLocationProperties;
}

/** List of locations where ASC saves your data. */
export interface AscLocationList {
  readonly nextLink?: string;
  readonly value?: readonly AscLocation[];
}

/** Security task parameters. */
export interface SecurityTaskParameters {
  readonly name?: string;
}

/** Describes properties of a task. */
export interface SecurityTaskProperties {
  readonly creationTimeUtc?: string;
  readonly lastStateChangeTimeUtc?: string;
  readonly securityTaskParameters?: SecurityTaskParameters;
  readonly state?: string;
  readonly subState?: string;
}

/** Security task that we recommend to do in order to strengthen security. */
export interface SecurityTask extends Resource {
  readonly properties?: SecurityTaskProperties;
}

/** List of security task recommendations. */
export interface SecurityTaskList {
  readonly nextLink?: string;
  readonly value?: readonly SecurityTask[];
}

/** Topology single resource child. */
export interface TopologySingleResourceChild {
  readonly resourceId?: string;
}

/** Topology single resource parent. */
export interface TopologySingleResourceParent {
  readonly resourceId?: string;
}

/** One resource of a topology. */
export interface TopologySingleResource {
  readonly children?: readonly TopologySingleResourceChild[];
  readonly location?: string;
  readonly networkZones?: string;
  readonly parents?: readonly TopologySingleResourceParent[];
  readonly recommendationsExist?: boolean;
  readonly resourceId?: string;
  readonly severity?: string;
  readonly topologyScore?: number;
}

/** Topology resource properties. */
export interface TopologyResourceProperties {
  readonly calculatedDateTime?: string;
  readonly topologyResources?: readonly TopologySingleResource[];
}

/** Topology resource. */
export interface TopologyResource extends Resource, Location {
  readonly properties?: TopologyResourceProperties;
}

/** List of topology resources. */
export interface TopologyList {
  readonly nextLink?: string;
  readonly value?: readonly TopologyResource[];
}

/** Security operation display. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Possible operation in the REST API of Microsoft.Security. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
  readonly origin?: string;
}

/** List of possible operations for Microsoft.Security resource provider. */
export interface OperationList {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** Constructor options for {@link SecurityCenterClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2015-06-01-preview`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /**
   * OAuth2 refresh callback. It is invoked at most once at a time: concurrent
   * callers share a single in-flight refresh (single-flight mutex).
   */
  refreshToken?: () => Promise<string>;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Maximum accepted response body size in code units (default 1 MiB). */
  maxResponseBytes?: number;
  /** Maximum accepted response nesting depth (default 32). */
  maxResponseDepth?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** OData query parameters shared by the collection operations. */
export interface ODataParams {
  readonly filter?: string;
  readonly select?: string;
  readonly expand?: string;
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
const DEFAULT_API_VERSION = "2015-06-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const MAX_QUERY_VALUE = 8_192;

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

/** Fill an OpenAPI path template, refusing every traversal shape. */
function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodePathSegment(key, value);
  });
}

/**
 * Typed client for the Azure Security Center management API.
 *
 * @example
 * const client = new SecurityCenterClient({ token: process.env.AZURE_TOKEN });
 * const alerts = await client.alertsList(subscriptionId);
 */
export class SecurityCenterClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private token: string | undefined;
  private readonly refreshFlight: SingleFlight<string> | null;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly jsonLimits: JsonLimits;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.refreshFlight = options.refreshToken ? new SingleFlight(options.refreshToken) : null;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.jsonLimits = {
      maxBytes: options.maxResponseBytes ?? DEFAULT_JSON_LIMITS.maxBytes,
      maxDepth: options.maxResponseDepth ?? DEFAULT_JSON_LIMITS.maxDepth,
    };
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * Refuses non-HTTP(S) schemes, embedded credentials and any path that would
   * move the request to a different origin (SSRF / origin override).
   */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const baseUrl = new URL(base);
    if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    if (baseUrl.username.length > 0 || baseUrl.password.length > 0) {
      throw new Error("Base URL must not contain credentials");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [rawKey, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      const key = assertQueryKey(rawKey);
      const text = String(value);
      if (text.length > MAX_QUERY_VALUE) {
        throw new Error(`Query parameter too long: ${key}`);
      }
      url.searchParams.set(key, text);
    }
    return url;
  }

  private odata(params: ODataParams): Record<string, QueryValue> {
    return { "$filter": params.filter, "$select": params.select, "$expand": params.expand };
  }

  /** `GET /providers/Microsoft.Security/operations` - all available operations. */
  async operationsList(options: RequestOptions = {}): Promise<OperationList> {
    return this.send<OperationList>("GET", "/providers/Microsoft.Security/operations", { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/alerts`. */
  async alertsList(subscriptionId: string, params: ODataParams = {}, options: RequestOptions = {}): Promise<AlertList> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Security/alerts", { subscriptionId });
    return this.send<AlertList>("GET", path, { query: this.odata(params), signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/allowedConnections`. */
  async allowedConnectionsList(subscriptionId: string, options: RequestOptions = {}): Promise<AllowedConnectionsList> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Security/allowedConnections", { subscriptionId });
    return this.send<AllowedConnectionsList>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/discoveredSecuritySolutions`. */
  async discoveredSecuritySolutionsList(subscriptionId: string, options: RequestOptions = {}): Promise<DiscoveredSecuritySolutionList> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Security/discoveredSecuritySolutions", { subscriptionId });
    return this.send<DiscoveredSecuritySolutionList>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/externalSecuritySolutions`. */
  async externalSecuritySolutionsList(subscriptionId: string, options: RequestOptions = {}): Promise<ExternalSecuritySolutionList> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Security/externalSecuritySolutions", { subscriptionId });
    return this.send<ExternalSecuritySolutionList>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/jitNetworkAccessPolicies`. */
  async jitNetworkAccessPoliciesList(subscriptionId: string, options: RequestOptions = {}): Promise<JitNetworkAccessPoliciesList> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Security/jitNetworkAccessPolicies", { subscriptionId });
    return this.send<JitNetworkAccessPoliciesList>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations`. */
  async locationsList(subscriptionId: string, options: RequestOptions = {}): Promise<AscLocationList> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations", { subscriptionId });
    return this.send<AscLocationList>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}`. */
  async locationsGet(subscriptionId: string, ascLocation: string, options: RequestOptions = {}): Promise<AscLocation> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}", { subscriptionId, ascLocation });
    return this.send<AscLocation>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/ExternalSecuritySolutions`. */
  async externalSecuritySolutionsListByHomeRegion(subscriptionId: string, ascLocation: string, options: RequestOptions = {}): Promise<ExternalSecuritySolutionList> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/ExternalSecuritySolutions", { subscriptionId, ascLocation });
    return this.send<ExternalSecuritySolutionList>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts`. */
  async alertsListSubscriptionLevelAlertsByRegion(subscriptionId: string, ascLocation: string, params: ODataParams = {}, options: RequestOptions = {}): Promise<AlertList> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts", { subscriptionId, ascLocation });
    return this.send<AlertList>("GET", path, { query: this.odata(params), signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}`. */
  async alertsGetSubscriptionLevelAlert(subscriptionId: string, ascLocation: string, alertName: string, options: RequestOptions = {}): Promise<Alert> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}", { subscriptionId, ascLocation, alertName });
    return this.send<Alert>("GET", path, { signal: options.signal });
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/{alertUpdateActionType}`. */
  async alertsUpdateSubscriptionLevelAlertState(subscriptionId: string, ascLocation: string, alertName: string, alertUpdateActionType: string, options: RequestOptions = {}): Promise<void> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/{alertUpdateActionType}", { subscriptionId, ascLocation, alertName, alertUpdateActionType });
    await this.sendRaw("POST", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/allowedConnections`. */
  async allowedConnectionsListByHomeRegion(subscriptionId: string, ascLocation: string, options: RequestOptions = {}): Promise<AllowedConnectionsList> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/allowedConnections", { subscriptionId, ascLocation });
    return this.send<AllowedConnectionsList>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/discoveredSecuritySolutions`. */
  async discoveredSecuritySolutionsListByHomeRegion(subscriptionId: string, ascLocation: string, options: RequestOptions = {}): Promise<DiscoveredSecuritySolutionList> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/discoveredSecuritySolutions", { subscriptionId, ascLocation });
    return this.send<DiscoveredSecuritySolutionList>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies`. */
  async jitNetworkAccessPoliciesListByRegion(subscriptionId: string, ascLocation: string, options: RequestOptions = {}): Promise<JitNetworkAccessPoliciesList> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies", { subscriptionId, ascLocation });
    return this.send<JitNetworkAccessPoliciesList>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/tasks`. */
  async tasksListByHomeRegion(subscriptionId: string, ascLocation: string, params: ODataParams = {}, options: RequestOptions = {}): Promise<SecurityTaskList> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/tasks", { subscriptionId, ascLocation });
    return this.send<SecurityTaskList>("GET", path, { query: { "$filter": params.filter }, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/tasks/{taskName}`. */
  async tasksGetSubscriptionLevelTask(subscriptionId: string, ascLocation: string, taskName: string, options: RequestOptions = {}): Promise<SecurityTask> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/tasks/{taskName}", { subscriptionId, ascLocation, taskName });
    return this.send<SecurityTask>("GET", path, { signal: options.signal });
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/tasks/{taskName}/{taskUpdateActionType}`. */
  async tasksUpdateSubscriptionLevelTaskState(subscriptionId: string, ascLocation: string, taskName: string, taskUpdateActionType: string, options: RequestOptions = {}): Promise<void> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/tasks/{taskName}/{taskUpdateActionType}", { subscriptionId, ascLocation, taskName, taskUpdateActionType });
    await this.sendRaw("POST", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/topologies`. */
  async topologyListByHomeRegion(subscriptionId: string, ascLocation: string, options: RequestOptions = {}): Promise<TopologyList> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/topologies", { subscriptionId, ascLocation });
    return this.send<TopologyList>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/tasks`. */
  async tasksList(subscriptionId: string, params: ODataParams = {}, options: RequestOptions = {}): Promise<SecurityTaskList> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Security/tasks", { subscriptionId });
    return this.send<SecurityTaskList>("GET", path, { query: { "$filter": params.filter }, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/topologies`. */
  async topologyList(subscriptionId: string, options: RequestOptions = {}): Promise<TopologyList> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Security/topologies", { subscriptionId });
    return this.send<TopologyList>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/alerts`. */
  async alertsListByResourceGroup(subscriptionId: string, resourceGroupName: string, params: ODataParams = {}, options: RequestOptions = {}): Promise<AlertList> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/alerts", { subscriptionId, resourceGroupName });
    return this.send<AlertList>("GET", path, { query: this.odata(params), signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/jitNetworkAccessPolicies`. */
  async jitNetworkAccessPoliciesListByResourceGroup(subscriptionId: string, resourceGroupName: string, options: RequestOptions = {}): Promise<JitNetworkAccessPoliciesList> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/jitNetworkAccessPolicies", { subscriptionId, resourceGroupName });
    return this.send<JitNetworkAccessPoliciesList>("GET", path, { signal: options.signal });
  }

  /** `GET .../locations/{ascLocation}/ExternalSecuritySolutions/{externalSecuritySolutionsName}`. */
  async externalSecuritySolutionsGet(subscriptionId: string, resourceGroupName: string, ascLocation: string, externalSecuritySolutionsName: string, options: RequestOptions = {}): Promise<ExternalSecuritySolution> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/ExternalSecuritySolutions/{externalSecuritySolutionsName}", { subscriptionId, resourceGroupName, ascLocation, externalSecuritySolutionsName });
    return this.send<ExternalSecuritySolution>("GET", path, { signal: options.signal });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/locations/{ascLocation}/alerts`. */
  async alertsListResourceGroupLevelAlertsByRegion(subscriptionId: string, resourceGroupName: string, ascLocation: string, params: ODataParams = {}, options: RequestOptions = {}): Promise<AlertList> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts", { subscriptionId, resourceGroupName, ascLocation });
    return this.send<AlertList>("GET", path, { query: this.odata(params), signal: options.signal });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/locations/{ascLocation}/alerts/{alertName}`. */
  async alertsGetResourceGroupLevelAlerts(subscriptionId: string, resourceGroupName: string, ascLocation: string, alertName: string, options: RequestOptions = {}): Promise<Alert> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}", { subscriptionId, resourceGroupName, ascLocation, alertName });
    return this.send<Alert>("GET", path, { signal: options.signal });
  }

  /** `POST .../resourceGroups/{resourceGroupName}/locations/{ascLocation}/alerts/{alertName}/{alertUpdateActionType}`. */
  async alertsUpdateResourceGroupLevelAlertState(subscriptionId: string, resourceGroupName: string, ascLocation: string, alertName: string, alertUpdateActionType: string, options: RequestOptions = {}): Promise<void> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/{alertUpdateActionType}", { subscriptionId, resourceGroupName, ascLocation, alertName, alertUpdateActionType });
    await this.sendRaw("POST", path, { signal: options.signal });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/locations/{ascLocation}/allowedConnections/{connectionType}`. */
  async allowedConnectionsGet(subscriptionId: string, resourceGroupName: string, ascLocation: string, connectionType: string, options: RequestOptions = {}): Promise<AllowedConnectionsResource> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/allowedConnections/{connectionType}", { subscriptionId, resourceGroupName, ascLocation, connectionType });
    return this.send<AllowedConnectionsResource>("GET", path, { signal: options.signal });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/locations/{ascLocation}/discoveredSecuritySolutions/{discoveredSecuritySolutionName}`. */
  async discoveredSecuritySolutionsGet(subscriptionId: string, resourceGroupName: string, ascLocation: string, discoveredSecuritySolutionName: string, options: RequestOptions = {}): Promise<DiscoveredSecuritySolution> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/discoveredSecuritySolutions/{discoveredSecuritySolutionName}", { subscriptionId, resourceGroupName, ascLocation, discoveredSecuritySolutionName });
    return this.send<DiscoveredSecuritySolution>("GET", path, { signal: options.signal });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/locations/{ascLocation}/jitNetworkAccessPolicies`. */
  async jitNetworkAccessPoliciesListByResourceGroupAndRegion(subscriptionId: string, resourceGroupName: string, ascLocation: string, options: RequestOptions = {}): Promise<JitNetworkAccessPoliciesList> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies", { subscriptionId, resourceGroupName, ascLocation });
    return this.send<JitNetworkAccessPoliciesList>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../jitNetworkAccessPolicies/{jitNetworkAccessPolicyName}`. */
  async jitNetworkAccessPoliciesDelete(subscriptionId: string, resourceGroupName: string, ascLocation: string, jitNetworkAccessPolicyName: string, options: RequestOptions = {}): Promise<void> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies/{jitNetworkAccessPolicyName}", { subscriptionId, resourceGroupName, ascLocation, jitNetworkAccessPolicyName });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../jitNetworkAccessPolicies/{jitNetworkAccessPolicyName}`. */
  async jitNetworkAccessPoliciesGet(subscriptionId: string, resourceGroupName: string, ascLocation: string, jitNetworkAccessPolicyName: string, options: RequestOptions = {}): Promise<JitNetworkAccessPolicy> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies/{jitNetworkAccessPolicyName}", { subscriptionId, resourceGroupName, ascLocation, jitNetworkAccessPolicyName });
    return this.send<JitNetworkAccessPolicy>("GET", path, { signal: options.signal });
  }

  /** `PUT .../jitNetworkAccessPolicies/{jitNetworkAccessPolicyName}`. */
  async jitNetworkAccessPoliciesCreateOrUpdate(subscriptionId: string, resourceGroupName: string, ascLocation: string, jitNetworkAccessPolicyName: string, body: JitNetworkAccessPolicy, options: RequestOptions = {}): Promise<JitNetworkAccessPolicy> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies/{jitNetworkAccessPolicyName}", { subscriptionId, resourceGroupName, ascLocation, jitNetworkAccessPolicyName });
    return this.send<JitNetworkAccessPolicy>("PUT", path, { body, signal: options.signal });
  }

  /** `POST .../jitNetworkAccessPolicies/{jitNetworkAccessPolicyName}/{jitNetworkAccessPolicyInitiateType}`. */
  async jitNetworkAccessPoliciesInitiate(subscriptionId: string, resourceGroupName: string, ascLocation: string, jitNetworkAccessPolicyName: string, jitNetworkAccessPolicyInitiateType: string, body: JitNetworkAccessPolicyInitiateRequest, options: RequestOptions = {}): Promise<JitNetworkAccessRequest> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies/{jitNetworkAccessPolicyName}/{jitNetworkAccessPolicyInitiateType}", { subscriptionId, resourceGroupName, ascLocation, jitNetworkAccessPolicyName, jitNetworkAccessPolicyInitiateType });
    return this.send<JitNetworkAccessRequest>("POST", path, { body, signal: options.signal });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/locations/{ascLocation}/tasks`. */
  async tasksListByResourceGroup(subscriptionId: string, resourceGroupName: string, ascLocation: string, params: ODataParams = {}, options: RequestOptions = {}): Promise<SecurityTaskList> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/tasks", { subscriptionId, resourceGroupName, ascLocation });
    return this.send<SecurityTaskList>("GET", path, { query: { "$filter": params.filter }, signal: options.signal });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/locations/{ascLocation}/tasks/{taskName}`. */
  async tasksGetResourceGroupLevelTask(subscriptionId: string, resourceGroupName: string, ascLocation: string, taskName: string, options: RequestOptions = {}): Promise<SecurityTask> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/tasks/{taskName}", { subscriptionId, resourceGroupName, ascLocation, taskName });
    return this.send<SecurityTask>("GET", path, { signal: options.signal });
  }

  /** `POST .../resourceGroups/{resourceGroupName}/locations/{ascLocation}/tasks/{taskName}/{taskUpdateActionType}`. */
  async tasksUpdateResourceGroupLevelTaskState(subscriptionId: string, resourceGroupName: string, ascLocation: string, taskName: string, taskUpdateActionType: string, options: RequestOptions = {}): Promise<void> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/tasks/{taskName}/{taskUpdateActionType}", { subscriptionId, resourceGroupName, ascLocation, taskName, taskUpdateActionType });
    await this.sendRaw("POST", path, { signal: options.signal });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/locations/{ascLocation}/topologies/{topologyResourceName}`. */
  async topologyGet(subscriptionId: string, resourceGroupName: string, ascLocation: string, topologyResourceName: string, options: RequestOptions = {}): Promise<TopologyResource> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/topologies/{topologyResourceName}", { subscriptionId, resourceGroupName, ascLocation, topologyResourceName });
    return this.send<TopologyResource>("GET", path, { signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private secrets(): readonly (string | undefined)[] {
    return [this.token];
  }

  /** Parse an untrusted response body under a size/depth budget. */
  private parseBody(text: string, ok: boolean): unknown {
    if (text.length === 0) {
      return undefined;
    }
    try {
      assertJsonBudget(text, this.jsonLimits);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Response rejected";
      throw new ApiError(redactSecrets(message, this.secrets()), ok ? 200 : 0, undefined);
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      if (ok) {
        throw new ApiError("Malformed JSON response", 200, undefined);
      }
      return redactSecrets(text, this.secrets());
    }
    try {
      return sanitizeJsonValue(parsed, this.jsonLimits.maxDepth);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Response rejected";
      throw new ApiError(redactSecrets(message, this.secrets()), ok ? 200 : 0, undefined);
    }
  }

  /** Refresh the bearer token at most once for any number of concurrent callers. */
  private async refreshTokenOnce(): Promise<void> {
    const flight = this.refreshFlight;
    if (flight === null) {
      return;
    }
    const refreshed = await flight.run();
    this.token = sanitizeHeaderValue(refreshed);
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [rawName, value] of Object.entries(this.headers)) {
          headers.set(assertHeaderName(rawName), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, { method, headers, body: bodyText, signal: controller.signal });
        const text = await response.text();

        if (response.status === 401 && this.refreshFlight !== null && attempt < this.maxRetries) {
          await this.refreshTokenOnce();
          continue;
        }

        const parsed = this.parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${path}`, this.secrets()),
          response.status,
          redactDeep(parsed, this.secrets())
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        const message = error instanceof Error ? error.message : "Request failed";
        throw new Error(redactSecrets(`${message} (${method} ${path})`, this.secrets()));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(redactSecrets(`Request failed: ${method} ${path}`, this.secrets()));
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new SecurityCenterClient(options)`. */
export function createClient(options: ClientOptions = {}): SecurityCenterClient {
  return new SecurityCenterClient(options);
}
