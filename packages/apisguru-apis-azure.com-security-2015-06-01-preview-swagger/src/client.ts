/**
 * Zero-dependency TypeScript SDK for the Azure Security Center management API
 * (`apisguru-apis-azure.com-security-2015-06-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every untrusted input (path parameters, query keys, header values, bodies and
 * response payloads) passes through the hardened primitives in `./security`.
 *
 * All 38 OpenAPI operations live in one compact table ({@link ROWS}). The
 * typed methods, `SDK_ENDPOINTS` and the MCP catalogue are derived from it, so
 * there is no per-endpoint boilerplate to drift out of sync.
 */
import {
  DEFAULT_JSON_LIMITS,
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

type Row = readonly [spec: string, operationId: string, flags: string];

/**
 * The single source of truth for every OpenAPI operation.
 *
 * `spec` is `"<METHOD> <path template>"`, `flags` is a set of letters:
 * `o` OData (`$filter`/`$select`/`$expand`), `f` `$filter` only, `b` JSON
 * request body, `v` void response.
 */
const ROWS: readonly Row[] = [
  ["GET /providers/Microsoft.Security/operations", "Operations_List", ""],
  ["GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/alerts", "Alerts_List", "o"],
  ["GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/allowedConnections", "AllowedConnections_List", ""],
  ["GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/discoveredSecuritySolutions", "DiscoveredSecuritySolutions_List", ""],
  ["GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/externalSecuritySolutions", "ExternalSecuritySolutions_List", ""],
  ["GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/jitNetworkAccessPolicies", "JitNetworkAccessPolicies_List", ""],
  ["GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations", "Locations_List", ""],
  ["GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}", "Locations_Get", ""],
  ["GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/ExternalSecuritySolutions", "ExternalSecuritySolutions_ListByHomeRegion", ""],
  ["GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts", "Alerts_ListSubscriptionLevelAlertsByRegion", "o"],
  ["GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}", "Alerts_GetSubscriptionLevelAlert", ""],
  ["POST /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/{alertUpdateActionType}", "Alerts_UpdateSubscriptionLevelAlertState", "v"],
  ["GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/allowedConnections", "AllowedConnections_ListByHomeRegion", ""],
  ["GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/discoveredSecuritySolutions", "DiscoveredSecuritySolutions_ListByHomeRegion", ""],
  ["GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies", "JitNetworkAccessPolicies_ListByRegion", ""],
  ["GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/tasks", "Tasks_ListByHomeRegion", "f"],
  ["GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/tasks/{taskName}", "Tasks_GetSubscriptionLevelTask", ""],
  ["POST /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/tasks/{taskName}/{taskUpdateActionType}", "Tasks_UpdateSubscriptionLevelTaskState", "v"],
  ["GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/topologies", "Topology_ListByHomeRegion", ""],
  ["GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/tasks", "Tasks_List", "f"],
  ["GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/topologies", "Topology_List", ""],
  ["GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/alerts", "Alerts_ListByResourceGroup", "o"],
  ["GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/jitNetworkAccessPolicies", "JitNetworkAccessPolicies_ListByResourceGroup", ""],
  ["GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/ExternalSecuritySolutions/{externalSecuritySolutionsName}", "ExternalSecuritySolutions_Get", ""],
  ["GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts", "Alerts_ListResourceGroupLevelAlertsByRegion", "o"],
  ["GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}", "Alerts_GetResourceGroupLevelAlerts", ""],
  ["POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/{alertUpdateActionType}", "Alerts_UpdateResourceGroupLevelAlertState", "v"],
  ["GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/allowedConnections/{connectionType}", "AllowedConnections_Get", ""],
  ["GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/discoveredSecuritySolutions/{discoveredSecuritySolutionName}", "DiscoveredSecuritySolutions_Get", ""],
  ["GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies", "JitNetworkAccessPolicies_ListByResourceGroupAndRegion", ""],
  ["DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies/{jitNetworkAccessPolicyName}", "JitNetworkAccessPolicies_Delete", "v"],
  ["GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies/{jitNetworkAccessPolicyName}", "JitNetworkAccessPolicies_Get", ""],
  ["PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies/{jitNetworkAccessPolicyName}", "JitNetworkAccessPolicies_CreateOrUpdate", "b"],
  ["POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies/{jitNetworkAccessPolicyName}/{jitNetworkAccessPolicyInitiateType}", "JitNetworkAccessPolicies_Initiate", "b"],
  ["GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/tasks", "Tasks_ListByResourceGroup", "f"],
  ["GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/tasks/{taskName}", "Tasks_GetResourceGroupLevelTask", ""],
  ["POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/tasks/{taskName}/{taskUpdateActionType}", "Tasks_UpdateResourceGroupLevelTaskState", "v"],
  ["GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/topologies/{topologyResourceName}", "Topology_Get", ""],
];

/** 100% of the operations defined in the Security Center OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([spec, operationId]) => {
  const cut = spec.indexOf(" ");
  return { method: spec.slice(0, cut), path: spec.slice(cut + 1), operationId };
});

/** `Alerts_List` -> `alertsList` (the generated method name). */
export function operationName(operationId: string): string {
  const [head = "", ...rest] = operationId.split("_");
  return head.charAt(0).toLowerCase() + head.slice(1) + rest.join("");
}

/** Path parameter names of a template, in order. */
export function pathParameters(template: string): readonly string[] {
  return [...template.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2015-06-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const MAX_QUERY_VALUE = 8_192;

/** Extra request settings used by the transport. */
export interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

/** Raw response returned by the transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "Request failed";
}

/** Fill an OpenAPI path template, refusing every traversal shape. */
function fillPath(template: string, values: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => encodePathSegment(key, values[key] ?? ""));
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
  private readonly flight: SingleFlight<string> | null;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeout: number;
  private readonly retries: number;
  private readonly delay: number;
  private readonly limits: JsonLimits;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.flight = options.refreshToken ? new SingleFlight(options.refreshToken) : null;
    this.headers = options.headers ?? {};
    this.timeout = options.timeoutMs ?? 15_000;
    this.retries = options.maxRetries ?? 2;
    this.delay = options.baseDelayMs ?? 50;
    this.limits = {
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
    const base = new URL(this.baseUrl.replace(/\/$/, ""));
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username.length > 0 || base.password.length > 0) {
      throw new Error("Base URL must not contain credentials");
    }
    const url = new URL(`${base.origin}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.origin !== base.origin) {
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

  /** Bearer token currently used by the client (never logged). */
  private secrets(): readonly (string | undefined)[] {
    return [this.token];
  }

  /** Parse an untrusted response body under a size/depth budget. */
  private parse(text: string, ok: boolean): unknown {
    if (text.length === 0) {
      return undefined;
    }
    try {
      assertJsonBudget(text, this.limits);
    } catch (error) {
      throw new ApiError(redactSecrets(messageOf(error), this.secrets()), ok ? 200 : 0, undefined);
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
      return sanitizeJsonValue(parsed, this.limits.maxDepth);
    } catch (error) {
      throw new ApiError(redactSecrets(messageOf(error), this.secrets()), ok ? 200 : 0, undefined);
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.delay * (attempt + 1);
  }

  /**
   * Transport entry point used by every generated operation method.
   *
   * @internal
   */
  async sendRequest<T>(method: string, path: string, options: SendOptions, isEmpty: boolean): Promise<T> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const body = options.body === undefined ? undefined : JSON.stringify(options.body);

    for (let attempt = 0; attempt <= this.retries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeout);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [rawName, value] of Object.entries(this.headers)) {
          headers.set(assertHeaderName(rawName), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();

        if (response.status === 401 && this.flight !== null && attempt < this.retries) {
          this.token = sanitizeHeaderValue(await this.flight.run());
          continue;
        }

        const data = this.parse(text, response.ok);

        if (response.ok) {
          return (isEmpty ? undefined : data) as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.retries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${path}`, this.secrets()),
          response.status,
          redactDeep(data, this.secrets())
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.retries) {
          await sleep(this.delay * (attempt + 1));
          continue;
        }
        throw new Error(redactSecrets(`${messageOf(error)} (${method} ${path})`, this.secrets()));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(redactSecrets(`Request failed: ${method} ${path}`, this.secrets()));
  }
}

/** Typed operation methods generated from {@link ROWS}. */
export interface SecurityCenterClient {
  operationsList(options?: RequestOptions): Promise<OperationList>;
  alertsList(subscriptionId: string, params?: ODataParams, options?: RequestOptions): Promise<AlertList>;
  allowedConnectionsList(subscriptionId: string, options?: RequestOptions): Promise<AllowedConnectionsList>;
  discoveredSecuritySolutionsList(subscriptionId: string, options?: RequestOptions): Promise<DiscoveredSecuritySolutionList>;
  externalSecuritySolutionsList(subscriptionId: string, options?: RequestOptions): Promise<ExternalSecuritySolutionList>;
  jitNetworkAccessPoliciesList(subscriptionId: string, options?: RequestOptions): Promise<JitNetworkAccessPoliciesList>;
  locationsList(subscriptionId: string, options?: RequestOptions): Promise<AscLocationList>;
  locationsGet(subscriptionId: string, ascLocation: string, options?: RequestOptions): Promise<AscLocation>;
  externalSecuritySolutionsListByHomeRegion(subscriptionId: string, ascLocation: string, options?: RequestOptions): Promise<ExternalSecuritySolutionList>;
  alertsListSubscriptionLevelAlertsByRegion(subscriptionId: string, ascLocation: string, params?: ODataParams, options?: RequestOptions): Promise<AlertList>;
  alertsGetSubscriptionLevelAlert(subscriptionId: string, ascLocation: string, alertName: string, options?: RequestOptions): Promise<Alert>;
  alertsUpdateSubscriptionLevelAlertState(subscriptionId: string, ascLocation: string, alertName: string, alertUpdateActionType: string, options?: RequestOptions): Promise<void>;
  allowedConnectionsListByHomeRegion(subscriptionId: string, ascLocation: string, options?: RequestOptions): Promise<AllowedConnectionsList>;
  discoveredSecuritySolutionsListByHomeRegion(subscriptionId: string, ascLocation: string, options?: RequestOptions): Promise<DiscoveredSecuritySolutionList>;
  jitNetworkAccessPoliciesListByRegion(subscriptionId: string, ascLocation: string, options?: RequestOptions): Promise<JitNetworkAccessPoliciesList>;
  tasksListByHomeRegion(subscriptionId: string, ascLocation: string, params?: ODataParams, options?: RequestOptions): Promise<SecurityTaskList>;
  tasksGetSubscriptionLevelTask(subscriptionId: string, ascLocation: string, taskName: string, options?: RequestOptions): Promise<SecurityTask>;
  tasksUpdateSubscriptionLevelTaskState(subscriptionId: string, ascLocation: string, taskName: string, taskUpdateActionType: string, options?: RequestOptions): Promise<void>;
  topologyListByHomeRegion(subscriptionId: string, ascLocation: string, options?: RequestOptions): Promise<TopologyList>;
  tasksList(subscriptionId: string, params?: ODataParams, options?: RequestOptions): Promise<SecurityTaskList>;
  topologyList(subscriptionId: string, options?: RequestOptions): Promise<TopologyList>;
  alertsListByResourceGroup(subscriptionId: string, resourceGroupName: string, params?: ODataParams, options?: RequestOptions): Promise<AlertList>;
  jitNetworkAccessPoliciesListByResourceGroup(subscriptionId: string, resourceGroupName: string, options?: RequestOptions): Promise<JitNetworkAccessPoliciesList>;
  externalSecuritySolutionsGet(subscriptionId: string, resourceGroupName: string, ascLocation: string, externalSecuritySolutionsName: string, options?: RequestOptions): Promise<ExternalSecuritySolution>;
  alertsListResourceGroupLevelAlertsByRegion(subscriptionId: string, resourceGroupName: string, ascLocation: string, params?: ODataParams, options?: RequestOptions): Promise<AlertList>;
  alertsGetResourceGroupLevelAlerts(subscriptionId: string, resourceGroupName: string, ascLocation: string, alertName: string, options?: RequestOptions): Promise<Alert>;
  alertsUpdateResourceGroupLevelAlertState(subscriptionId: string, resourceGroupName: string, ascLocation: string, alertName: string, alertUpdateActionType: string, options?: RequestOptions): Promise<void>;
  allowedConnectionsGet(subscriptionId: string, resourceGroupName: string, ascLocation: string, connectionType: string, options?: RequestOptions): Promise<AllowedConnectionsResource>;
  discoveredSecuritySolutionsGet(subscriptionId: string, resourceGroupName: string, ascLocation: string, discoveredSecuritySolutionName: string, options?: RequestOptions): Promise<DiscoveredSecuritySolution>;
  jitNetworkAccessPoliciesListByResourceGroupAndRegion(subscriptionId: string, resourceGroupName: string, ascLocation: string, options?: RequestOptions): Promise<JitNetworkAccessPoliciesList>;
  jitNetworkAccessPoliciesDelete(subscriptionId: string, resourceGroupName: string, ascLocation: string, jitNetworkAccessPolicyName: string, options?: RequestOptions): Promise<void>;
  jitNetworkAccessPoliciesGet(subscriptionId: string, resourceGroupName: string, ascLocation: string, jitNetworkAccessPolicyName: string, options?: RequestOptions): Promise<JitNetworkAccessPolicy>;
  jitNetworkAccessPoliciesCreateOrUpdate(subscriptionId: string, resourceGroupName: string, ascLocation: string, jitNetworkAccessPolicyName: string, body: JitNetworkAccessPolicy, options?: RequestOptions): Promise<JitNetworkAccessPolicy>;
  jitNetworkAccessPoliciesInitiate(subscriptionId: string, resourceGroupName: string, ascLocation: string, jitNetworkAccessPolicyName: string, jitNetworkAccessPolicyInitiateType: string, body: JitNetworkAccessPolicyInitiateRequest, options?: RequestOptions): Promise<JitNetworkAccessRequest>;
  tasksListByResourceGroup(subscriptionId: string, resourceGroupName: string, ascLocation: string, params?: ODataParams, options?: RequestOptions): Promise<SecurityTaskList>;
  tasksGetResourceGroupLevelTask(subscriptionId: string, resourceGroupName: string, ascLocation: string, taskName: string, options?: RequestOptions): Promise<SecurityTask>;
  tasksUpdateResourceGroupLevelTaskState(subscriptionId: string, resourceGroupName: string, ascLocation: string, taskName: string, taskUpdateActionType: string, options?: RequestOptions): Promise<void>;
  topologyGet(subscriptionId: string, resourceGroupName: string, ascLocation: string, topologyResourceName: string, options?: RequestOptions): Promise<TopologyResource>;
}

type Generated = (this: SecurityCenterClient, ...args: unknown[]) => Promise<unknown>;

const prototype = SecurityCenterClient.prototype as unknown as Record<string, Generated>;

for (const [spec, operationId, flags] of ROWS) {
  const cut = spec.indexOf(" ");
  const method = spec.slice(0, cut);
  const template = spec.slice(cut + 1);
  const keys = pathParameters(template);
  const hasOData = flags.includes("o");
  const hasFilter = hasOData || flags.includes("f");
  const hasBody = flags.includes("b");
  const isEmpty = flags.includes("v");

  prototype[operationName(operationId)] = async function generated(
    this: SecurityCenterClient,
    ...args: unknown[]
  ): Promise<unknown> {
    let at = keys.length;
    const values: Record<string, string | undefined> = {};
    keys.forEach((key, index) => {
      values[key] = args[index] === undefined ? undefined : String(args[index]);
    });
    const query: Record<string, QueryValue> = {};
    if (hasFilter) {
      const params = (args[at] ?? {}) as ODataParams;
      at += 1;
      query["$filter"] = params.filter;
      if (hasOData) {
        query["$select"] = params.select;
        query["$expand"] = params.expand;
      }
    }
    const body = hasBody ? args[at] : undefined;
    if (hasBody) {
      at += 1;
    }
    const options = (args[at] ?? {}) as RequestOptions;
    return this.sendRequest(method, fillPath(template, values), { query, body, signal: options.signal }, isEmpty);
  };
}

/** Convenience factory mirroring `new SecurityCenterClient(options)`. */
export function createClient(options: ClientOptions = {}): SecurityCenterClient {
  return new SecurityCenterClient(options);
}
