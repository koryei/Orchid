/**
 * Zero-dependency TypeScript SDK for the Azure Managed Network Resource Provider
 * (`apisguru-apis-azure.com-managednetwork-managednetwork-2019-06-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Generic pointer to an Azure resource. */
export interface ResourceId {
  readonly id?: string;
}

/** Provisioning state of a Managed Network resource. */
export type ProvisioningState = "Updating" | "Deleting" | "Failed" | "Succeeded";

/** Connectivity topology discriminator of a peering policy. */
export type PeeringPolicyType = "HubAndSpokeTopology" | "MeshTopology";

/** Kind of a Managed Network Group. */
export type ManagedNetworkGroupKind = "Connectivity";

/** Base properties shared by every Managed Network resource. */
export interface ResourceProperties {
  readonly etag?: string;
  readonly provisioningState?: ProvisioningState;
}

/** Scope covered by a Managed Network. */
export interface Scope {
  readonly managementGroups?: readonly ResourceId[];
  readonly subnets?: readonly ResourceId[];
  readonly subscriptions?: readonly ResourceId[];
  readonly virtualNetworks?: readonly ResourceId[];
}

/** Connectivity related groups and policies within a Managed Network. */
export interface ConnectivityCollection {
  readonly groups?: readonly ManagedNetworkGroup[];
  readonly peerings?: readonly ManagedNetworkPeeringPolicy[];
}

/** Properties of a Managed Network. */
export interface ManagedNetworkProperties extends ResourceProperties {
  readonly connectivity?: ConnectivityCollection;
  readonly scope?: Scope;
}

/** The Managed Network resource. */
export interface ManagedNetwork {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: ManagedNetworkProperties;
}

/** Update tags of a Managed Network. */
export interface ManagedNetworkUpdate {
  readonly tags?: Record<string, string>;
}

/** Properties of a Managed Network Group. */
export interface ManagedNetworkGroupProperties extends ResourceProperties {
  readonly managementGroups?: readonly ResourceId[];
  readonly subnets?: readonly ResourceId[];
  readonly subscriptions?: readonly ResourceId[];
  readonly virtualNetworks?: readonly ResourceId[];
}

/** The Managed Network Group resource. */
export interface ManagedNetworkGroup {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly kind?: ManagedNetworkGroupKind;
  readonly properties?: ManagedNetworkGroupProperties;
}

/** Properties of a Managed Network Peering Policy. */
export interface ManagedNetworkPeeringPolicyProperties extends ResourceProperties {
  readonly type: PeeringPolicyType;
  readonly hub?: ResourceId;
  readonly mesh?: readonly ResourceId[];
  readonly spokes?: readonly ResourceId[];
}

/** The Managed Network Peering Policy resource. */
export interface ManagedNetworkPeeringPolicy {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: ManagedNetworkPeeringPolicyProperties;
}

/** Properties of a Scope Assignment. */
export interface ScopeAssignmentProperties extends ResourceProperties {
  readonly assignedManagedNetwork?: string;
}

/** The Scope Assignment resource. */
export interface ScopeAssignment {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: ScopeAssignmentProperties;
}

/** A page of Managed Networks with a link to the next page. */
export interface ManagedNetworkListResult {
  readonly value?: readonly ManagedNetwork[];
  readonly nextLink?: string;
}

/** A page of Managed Network Groups with a link to the next page. */
export interface ManagedNetworkGroupListResult {
  readonly value?: readonly ManagedNetworkGroup[];
  readonly nextLink?: string;
}

/** A page of Managed Network Peering Policies with a link to the next page. */
export interface ManagedNetworkPeeringPolicyListResult {
  readonly value?: readonly ManagedNetworkPeeringPolicy[];
  readonly nextLink?: string;
}

/** A page of Scope Assignments with a link to the next page. */
export interface ScopeAssignmentListResult {
  readonly value?: readonly ScopeAssignment[];
  readonly nextLink?: string;
}

/** Display metadata of one Managed Network operation. */
export interface OperationDisplay {
  readonly provider?: string;
  readonly resource?: string;
  readonly operation?: string;
}

/** REST API operation. */
export interface Operation {
  readonly name?: string;
  readonly display?: OperationDisplay;
}

/** A page of operations with a link to the next page. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** Error payload returned by the resource provider. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Paging options accepted by every list operation. */
export interface ListParams {
  /** May be used to limit the number of results in a page (1-20). */
  readonly top?: number;
  /** Skiptoken taken from a previous `nextLink` response. */
  readonly skiptoken?: string;
  readonly apiVersion?: string;
}

/** Options accepted by subscription scoped list operations. */
export interface SubscriptionListParams extends ListParams {
  readonly subscriptionId: string;
}

/** Options accepted by resource-group scoped operations. */
export interface ResourceGroupParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly apiVersion?: string;
}

/** Options accepted by Managed Network scoped operations. */
export interface ManagedNetworkParams extends ResourceGroupParams {
  readonly managedNetworkName: string;
}

/** Options accepted by Managed Network Group scoped operations. */
export interface ManagedNetworkGroupParams extends ManagedNetworkParams {
  readonly managedNetworkGroupName: string;
}

/** Options accepted by Managed Network Peering Policy scoped operations. */
export interface ManagedNetworkPeeringPolicyParams extends ManagedNetworkParams {
  readonly managedNetworkPeeringPolicyName: string;
}

/** Options accepted by Scope Assignment scoped operations. */
export interface ScopeAssignmentParams {
  /** Base resource of the scope assignment, e.g. `subscriptions/subscriptionC`. */
  readonly scope: string;
  readonly scopeAssignmentName: string;
  readonly apiVersion?: string;
}

/** Options accepted by the scope assignment list operation. */
export interface ScopeAssignmentListParams extends ListParams {
  readonly scope: string;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const API_VERSION = "2019-06-01";
const MAX_PAGE_SIZE = 20;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const FORBIDDEN_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const MAX_BODY_BYTES = 5 * 1024 * 1024;
const MAX_BODY_DEPTH = 64;
const TOKEN_PLACEHOLDER = "[redacted]";

const OPERATIONS_PATH = "/providers/Microsoft.ManagedNetwork/operations";
const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUP_PATH = `${SUBSCRIPTION_PATH}/resourceGroups/{resourceGroupName}`;
const NETWORKS_SUBSCRIPTION_PATH = `${SUBSCRIPTION_PATH}/providers/Microsoft.ManagedNetwork/managedNetworks`;
const NETWORKS_RESOURCE_GROUP_PATH = `${RESOURCE_GROUP_PATH}/providers/Microsoft.ManagedNetwork/managedNetworks`;
const NETWORK_PATH = `${NETWORKS_RESOURCE_GROUP_PATH}/{managedNetworkName}`;
const GROUPS_PATH = `${NETWORK_PATH}/managedNetworkGroups`;
const GROUP_PATH = `${GROUPS_PATH}/{managedNetworkGroupName}`;
const PEERINGS_PATH = `${NETWORK_PATH}/managedNetworkPeeringPolicies`;
const PEERING_PATH = `${PEERINGS_PATH}/{managedNetworkPeeringPolicyName}`;
const SCOPES_PATH = "/{scope}/providers/Microsoft.ManagedNetwork/scopeAssignments";
const SCOPE_PATH = `${SCOPES_PATH}/{scopeAssignmentName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: OPERATIONS_PATH, operationId: "Operations_List" },
  {
    method: "GET",
    path: NETWORKS_SUBSCRIPTION_PATH,
    operationId: "ManagedNetworks_ListBySubscription",
  },
  {
    method: "GET",
    path: NETWORKS_RESOURCE_GROUP_PATH,
    operationId: "ManagedNetworks_ListByResourceGroup",
  },
  { method: "DELETE", path: NETWORK_PATH, operationId: "ManagedNetworks_Delete" },
  { method: "GET", path: NETWORK_PATH, operationId: "ManagedNetworks_Get" },
  { method: "PATCH", path: NETWORK_PATH, operationId: "ManagedNetworks_Update" },
  { method: "PUT", path: NETWORK_PATH, operationId: "ManagedNetworks_CreateOrUpdate" },
  { method: "GET", path: GROUPS_PATH, operationId: "ManagedNetworkGroups_ListByManagedNetwork" },
  { method: "DELETE", path: GROUP_PATH, operationId: "ManagedNetworkGroups_Delete" },
  { method: "GET", path: GROUP_PATH, operationId: "ManagedNetworkGroups_Get" },
  { method: "PUT", path: GROUP_PATH, operationId: "ManagedNetworkGroups_CreateOrUpdate" },
  {
    method: "GET",
    path: PEERINGS_PATH,
    operationId: "ManagedNetworkPeeringPolicies_ListByManagedNetwork",
  },
  { method: "DELETE", path: PEERING_PATH, operationId: "ManagedNetworkPeeringPolicies_Delete" },
  { method: "GET", path: PEERING_PATH, operationId: "ManagedNetworkPeeringPolicies_Get" },
  { method: "PUT", path: PEERING_PATH, operationId: "ManagedNetworkPeeringPolicies_CreateOrUpdate" },
  { method: "GET", path: SCOPES_PATH, operationId: "ScopeAssignments_List" },
  { method: "DELETE", path: SCOPE_PATH, operationId: "ScopeAssignments_Delete" },
  { method: "GET", path: SCOPE_PATH, operationId: "ScopeAssignments_Get" },
  { method: "PUT", path: SCOPE_PATH, operationId: "ScopeAssignments_CreateOrUpdate" },
];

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

/**
 * Rejects a header value containing CR/LF (or a NUL) so a caller cannot inject
 * extra header lines or split the request.
 */
function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Rejects a header name that is not a plain RFC 7230 token. */
function sanitizeHeaderName(name: string): string {
  if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Rejects dot segments, encoded dot segments and encoded slashes in a path value. */
function assertNoTraversal(value: string, label: string): void {
  const lowered = value.toLowerCase();
  if (
    lowered.includes("..") ||
    lowered.includes("%2e") ||
    lowered.includes("%2f") ||
    lowered.includes("%5c") ||
    lowered.includes("\\")
  ) {
    throw new Error(`Invalid path traversal segment in ${label}`);
  }
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error(`Invalid control character in ${label}`);
  }
  assertNoTraversal(value, label);
  return encodeURIComponent(value);
}

/**
 * Scopes are sent verbatim (`x-ms-skip-url-encoding`), but traversal segments,
 * encoded traversal and control characters are rejected so a caller cannot
 * escape the ARM tree.
 */
function sanitizeScope(value: string): string {
  const trimmed = value.replace(/^\/+/, "").replace(/\/+$/, "");
  if (trimmed.length === 0) {
    throw new Error("Missing required path parameter: scope");
  }
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) {
    throw new Error("Invalid control character in scope");
  }
  if (/[\\?#]/.test(trimmed)) {
    throw new Error("Invalid character in scope");
  }
  assertNoTraversal(trimmed, "scope");
  for (const segment of trimmed.split("/")) {
    if (segment === ".." || segment === ".") {
      throw new Error("Invalid path traversal segment in scope");
    }
  }
  return trimmed;
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return name === "scope" ? sanitizeScope(value) : encodeSegment(value, name);
  });
}

/**
 * Rejects `__proto__`, `constructor` and `prototype` keys anywhere in a parsed
 * JSON document so a payload can never pollute an object prototype.
 */
function scanForbiddenKeys(value: unknown, depth = 0): void {
  if (depth > MAX_BODY_DEPTH) {
    throw new ApiError("Response body nesting too deep", 0, undefined);
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      scanForbiddenKeys(item, depth + 1);
    }
    return;
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  for (const key of Object.keys(value)) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new ApiError("Prototype pollution key rejected", 0, undefined);
    }
    scanForbiddenKeys((value as Record<string, unknown>)[key], depth + 1);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (text.length > MAX_BODY_BYTES) {
    throw new ApiError("Response body too large", ok ? 200 : 0, undefined);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, undefined);
    }
    return text;
  }
  scanForbiddenKeys(parsed);
  return parsed;
}

function listQuery(params: ListParams): Record<string, QueryValue> {
  const top = params.top;
  if (top !== undefined && (!Number.isInteger(top) || top < 1 || top > MAX_PAGE_SIZE)) {
    throw new Error(`$top must be an integer between 1 and ${MAX_PAGE_SIZE}`);
  }
  return { "$top": top, "$skiptoken": params.skiptoken };
}

/**
 * Typed client for the Azure Managed Network Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const networks = await client.managedNetworksListBySubscription({ subscriptionId: "sub" });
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
    this.apiVersion = options.apiVersion ?? API_VERSION;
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
    if (url.username.length > 0 || url.password.length > 0) {
      throw new Error("URL credentials are not allowed (SSRF blocked)");
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Invalid query parameter name: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Redact the configured access token from an arbitrary message. */
  redact(message: string): string {
    const token = this.accessToken;
    if (token === undefined || token.length === 0) {
      return message;
    }
    return message.split(token).join(TOKEN_PLACEHOLDER);
  }

  /** `GET /providers/Microsoft.ManagedNetwork/operations` — list provider operations. */
  async operationsList(
    params: { apiVersion?: string } = {},
    options: RequestOptions = {}
  ): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      OPERATIONS_PATH,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/.../managedNetworks` — list Managed Networks. */
  async managedNetworksListBySubscription(
    params: SubscriptionListParams,
    options: RequestOptions = {}
  ): Promise<ManagedNetworkListResult> {
    return this.request<ManagedNetworkListResult>(
      "GET",
      fillPath(NETWORKS_SUBSCRIPTION_PATH, { subscriptionId: params.subscriptionId }),
      { "api-version": params.apiVersion ?? this.apiVersion, ...listQuery(params) },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../managedNetworks` — list Managed Networks. */
  async managedNetworksListByResourceGroup(
    params: ResourceGroupParams & ListParams,
    options: RequestOptions = {}
  ): Promise<ManagedNetworkListResult> {
    return this.request<ManagedNetworkListResult>(
      "GET",
      fillPath(NETWORKS_RESOURCE_GROUP_PATH, {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
      }),
      { "api-version": params.apiVersion ?? this.apiVersion, ...listQuery(params) },
      undefined,
      options
    );
  }

  /** `GET .../managedNetworks/{managedNetworkName}` — get one Managed Network. */
  async managedNetworksGet(
    params: ManagedNetworkParams,
    options: RequestOptions = {}
  ): Promise<ManagedNetwork> {
    return this.request<ManagedNetwork>(
      "GET",
      this.networkPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../managedNetworks/{managedNetworkName}` — create or update a Managed Network. */
  async managedNetworksCreateOrUpdate(
    params: ManagedNetworkParams,
    body: ManagedNetwork,
    options: RequestOptions = {}
  ): Promise<ManagedNetwork> {
    return this.request<ManagedNetwork>(
      "PUT",
      this.networkPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PATCH .../managedNetworks/{managedNetworkName}` — update Managed Network tags. */
  async managedNetworksUpdate(
    params: ManagedNetworkParams,
    body: ManagedNetworkUpdate,
    options: RequestOptions = {}
  ): Promise<ManagedNetwork> {
    return this.request<ManagedNetwork>(
      "PATCH",
      this.networkPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../managedNetworks/{managedNetworkName}` — delete a Managed Network. */
  async managedNetworksDelete(
    params: ManagedNetworkParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.networkPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../managedNetworks/{name}/managedNetworkGroups` — list groups of a network. */
  async managedNetworkGroupsListByManagedNetwork(
    params: ManagedNetworkParams & ListParams,
    options: RequestOptions = {}
  ): Promise<ManagedNetworkGroupListResult> {
    return this.request<ManagedNetworkGroupListResult>(
      "GET",
      fillPath(GROUPS_PATH, this.networkPathParams(params)),
      { "api-version": params.apiVersion ?? this.apiVersion, ...listQuery(params) },
      undefined,
      options
    );
  }

  /** `GET .../managedNetworkGroups/{managedNetworkGroupName}` — get one group. */
  async managedNetworkGroupsGet(
    params: ManagedNetworkGroupParams,
    options: RequestOptions = {}
  ): Promise<ManagedNetworkGroup> {
    return this.request<ManagedNetworkGroup>(
      "GET",
      this.groupPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../managedNetworkGroups/{managedNetworkGroupName}` — create or update a group. */
  async managedNetworkGroupsCreateOrUpdate(
    params: ManagedNetworkGroupParams,
    body: ManagedNetworkGroup,
    options: RequestOptions = {}
  ): Promise<ManagedNetworkGroup> {
    return this.request<ManagedNetworkGroup>(
      "PUT",
      this.groupPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../managedNetworkGroups/{managedNetworkGroupName}` — delete a group. */
  async managedNetworkGroupsDelete(
    params: ManagedNetworkGroupParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.groupPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../managedNetworks/{name}/managedNetworkPeeringPolicies` — list peering policies. */
  async managedNetworkPeeringPoliciesListByManagedNetwork(
    params: ManagedNetworkParams & ListParams,
    options: RequestOptions = {}
  ): Promise<ManagedNetworkPeeringPolicyListResult> {
    return this.request<ManagedNetworkPeeringPolicyListResult>(
      "GET",
      fillPath(PEERINGS_PATH, this.networkPathParams(params)),
      { "api-version": params.apiVersion ?? this.apiVersion, ...listQuery(params) },
      undefined,
      options
    );
  }

  /** `GET .../managedNetworkPeeringPolicies/{name}` — get one peering policy. */
  async managedNetworkPeeringPoliciesGet(
    params: ManagedNetworkPeeringPolicyParams,
    options: RequestOptions = {}
  ): Promise<ManagedNetworkPeeringPolicy> {
    return this.request<ManagedNetworkPeeringPolicy>(
      "GET",
      this.peeringPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../managedNetworkPeeringPolicies/{name}` — create or update a peering policy. */
  async managedNetworkPeeringPoliciesCreateOrUpdate(
    params: ManagedNetworkPeeringPolicyParams,
    body: ManagedNetworkPeeringPolicy,
    options: RequestOptions = {}
  ): Promise<ManagedNetworkPeeringPolicy> {
    return this.request<ManagedNetworkPeeringPolicy>(
      "PUT",
      this.peeringPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../managedNetworkPeeringPolicies/{name}` — delete a peering policy. */
  async managedNetworkPeeringPoliciesDelete(
    params: ManagedNetworkPeeringPolicyParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.peeringPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.ManagedNetwork/scopeAssignments` — list assignments. */
  async scopeAssignmentsList(
    params: ScopeAssignmentListParams,
    options: RequestOptions = {}
  ): Promise<ScopeAssignmentListResult> {
    return this.request<ScopeAssignmentListResult>(
      "GET",
      fillPath(SCOPES_PATH, { scope: params.scope }),
      { "api-version": params.apiVersion ?? this.apiVersion, ...listQuery(params) },
      undefined,
      options
    );
  }

  /** `GET /{scope}/.../scopeAssignments/{scopeAssignmentName}` — get a scope assignment. */
  async scopeAssignmentsGet(
    params: ScopeAssignmentParams,
    options: RequestOptions = {}
  ): Promise<ScopeAssignment> {
    return this.request<ScopeAssignment>(
      "GET",
      this.scopePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT /{scope}/.../scopeAssignments/{scopeAssignmentName}` — create or update. */
  async scopeAssignmentsCreateOrUpdate(
    params: ScopeAssignmentParams,
    body: ScopeAssignment,
    options: RequestOptions = {}
  ): Promise<ScopeAssignment> {
    return this.request<ScopeAssignment>(
      "PUT",
      this.scopePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE /{scope}/.../scopeAssignments/{scopeAssignmentName}` — delete. */
  async scopeAssignmentsDelete(
    params: ScopeAssignmentParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.scopePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** Follow an `x-ms-pageable` `nextLink` returned by any list operation. */
  async followNextLink<T>(nextLink: string, options: RequestOptions = {}): Promise<T> {
    const url = new URL(nextLink, this.baseUrl);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.username.length > 0 || url.password.length > 0) {
      throw new Error("URL credentials are not allowed (SSRF blocked)");
    }
    if (url.origin !== new URL(this.baseUrl).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return this.request<T>("GET", `${url.pathname}${url.search}`, {}, undefined, options);
  }

  private networkPathParams(params: ManagedNetworkParams): Record<string, string> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      managedNetworkName: params.managedNetworkName,
    };
  }

  private networkPath(params: ManagedNetworkParams): string {
    return fillPath(NETWORK_PATH, this.networkPathParams(params));
  }

  private groupPath(params: ManagedNetworkGroupParams): string {
    return fillPath(GROUP_PATH, {
      ...this.networkPathParams(params),
      managedNetworkGroupName: params.managedNetworkGroupName,
    });
  }

  private peeringPath(params: ManagedNetworkPeeringPolicyParams): string {
    return fillPath(PEERING_PATH, {
      ...this.networkPathParams(params),
      managedNetworkPeeringPolicyName: params.managedNetworkPeeringPolicyName,
    });
  }

  private scopePath(params: ScopeAssignmentParams): string {
    return fillPath(SCOPE_PATH, {
      scope: params.scope,
      scopeAssignmentName: params.scopeAssignmentName,
    });
  }

  /** Build the full header set for one attempt, rejecting injection attempts. */
  private buildHeaders(hasBody: boolean): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (this.accessToken !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
    }
    if (hasBody) {
      headers.set("Content-Type", "application/json");
    }
    return headers;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const serializedBody = body === undefined ? undefined : JSON.stringify(body);

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = this.buildHeaders(serializedBody !== undefined);
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (serializedBody !== undefined) {
          init.body = serializedBody;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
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
        if (options.signal?.aborted === true || attempt >= this.maxRetries) {
          throw new Error(this.redact(error instanceof Error ? error.message : "Request failed"));
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const header = response.headers.get("Retry-After") ?? "0";
    const retryAfter = Number(header);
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
