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

const A = "/providers/Microsoft.ManagedNetwork";
const S = "/subscriptions/{subscriptionId}";
const R = `${S}/resourceGroups/{resourceGroupName}`;
const N = `${R}${A}/managedNetworks`;
const M = `${N}/{managedNetworkName}`;
const G = `${M}/managedNetworkGroups`;
const GG = `${G}/{managedNetworkGroupName}`;
const P = `${M}/managedNetworkPeeringPolicies`;
const PP = `${P}/{managedNetworkPeeringPolicyName}`;
const C = `/{scope}${A}/scopeAssignments`;
const CC = `${C}/{scopeAssignmentName}`;
const OPS = `${A}/operations`;
const NS = `${S}${A}/managedNetworks`;

const DEFAULT_BASE_URL = "https://management.azure.com";
const API_VERSION = "2019-06-01";
const MAX_PAGE_SIZE = 20;
const RETRYABLE = new Set<number>([429, 502, 503, 504]);
const FORBIDDEN = new Set<string>(["__proto__", "constructor", "prototype"]);
const MAX_BODY_BYTES = 5 * 1024 * 1024;
const MAX_BODY_DEPTH = 64;
const TOKEN_PLACEHOLDER = "[redacted]";

type Route = readonly [method: string, path: string, operationId: string];

const ROUTES: readonly Route[] = [
  ["GET", OPS, "Operations_List"],
  ["GET", NS, "ManagedNetworks_ListBySubscription"],
  ["GET", N, "ManagedNetworks_ListByResourceGroup"],
  ["DELETE", M, "ManagedNetworks_Delete"],
  ["GET", M, "ManagedNetworks_Get"],
  ["PATCH", M, "ManagedNetworks_Update"],
  ["PUT", M, "ManagedNetworks_CreateOrUpdate"],
  ["GET", G, "ManagedNetworkGroups_ListByManagedNetwork"],
  ["DELETE", GG, "ManagedNetworkGroups_Delete"],
  ["GET", GG, "ManagedNetworkGroups_Get"],
  ["PUT", GG, "ManagedNetworkGroups_CreateOrUpdate"],
  ["GET", P, "ManagedNetworkPeeringPolicies_ListByManagedNetwork"],
  ["DELETE", PP, "ManagedNetworkPeeringPolicies_Delete"],
  ["GET", PP, "ManagedNetworkPeeringPolicies_Get"],
  ["PUT", PP, "ManagedNetworkPeeringPolicies_CreateOrUpdate"],
  ["GET", C, "ScopeAssignments_List"],
  ["DELETE", CC, "ScopeAssignments_Delete"],
  ["GET", CC, "ScopeAssignments_Get"],
  ["PUT", CC, "ScopeAssignments_CreateOrUpdate"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(
  ([method, path, operationId]) => ({ method, path, operationId })
);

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

/** Rejects CR/LF (and NUL) so a value cannot inject an extra header line. */
function headerValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Rejects a header name that is not a plain RFC 7230 token. */
function headerName(name: string): string {
  if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/**
 * Rejects control characters, dot segments, encoded dot segments and encoded
 * slashes so a path parameter cannot escape its ARM tree position.
 */
function safeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error(`Invalid control character in ${label}`);
  }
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
  return value;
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
  safeSegment(trimmed, "scope");
  for (const segment of trimmed.split("/")) {
    if (segment === ".." || segment === ".") {
      throw new Error("Invalid path traversal segment in scope");
    }
  }
  return trimmed;
}

function fillPath(template: string, params: object): string {
  const source = params as Record<string, unknown>;
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match: string, name: string) => {
    const value = source[name];
    if (typeof value !== "string") {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return name === "scope" ? sanitizeScope(value) : encodeURIComponent(safeSegment(value, name));
  });
}

/**
 * Rejects `__proto__`, `constructor` and `prototype` keys anywhere in a parsed
 * JSON document so a payload can never pollute an object prototype.
 */
function scanForbidden(value: unknown, depth = 0): void {
  if (depth > MAX_BODY_DEPTH) {
    throw new ApiError("Response body nesting too deep", 0, undefined);
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      scanForbidden(item, depth + 1);
    }
    return;
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  for (const key of Object.keys(value)) {
    if (FORBIDDEN.has(key)) {
      throw new ApiError("Prototype pollution key rejected", 0, undefined);
    }
    scanForbidden((value as Record<string, unknown>)[key], depth + 1);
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
  scanForbidden(parsed);
  return parsed;
}

interface CallParams {
  readonly apiVersion?: string;
  readonly top?: number;
  readonly skiptoken?: string;
}

/** `api-version` plus, for list operations, the validated paging parameters. */
function opQuery(params: CallParams, version: string, list: boolean): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = { "api-version": params.apiVersion ?? version };
  const top = params.top;
  if (top !== undefined && (!Number.isInteger(top) || top < 1 || top > MAX_PAGE_SIZE)) {
    throw new Error(`$top must be an integer between 1 and ${MAX_PAGE_SIZE}`);
  }
  if (list) {
    query["$top"] = top;
    query["$skiptoken"] = params.skiptoken;
  }
  return query;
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
  private readonly version: string;
  private readonly token: string | undefined;
  private readonly extra: Readonly<Record<string, string>>;
  private readonly timeout: number;
  private readonly retries: number;
  private readonly delay: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.version = options.apiVersion ?? API_VERSION;
    this.token = options.accessToken;
    this.extra = options.headers ?? {};
    this.timeout = options.timeoutMs ?? 15_000;
    this.retries = options.maxRetries ?? 2;
    this.delay = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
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
      if (FORBIDDEN.has(key)) {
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
    const token = this.token;
    if (token === undefined || token.length === 0) {
      return message;
    }
    return message.split(token).join(TOKEN_PLACEHOLDER);
  }

  /** `GET /providers/Microsoft.ManagedNetwork/operations` — list provider operations. */
  operationsList(
    params: { apiVersion?: string } = {},
    options: CallOpts = {}
  ): Promise<OperationListResult> {
    return this.op("GET", OPS, params, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/.../managedNetworks` — list Managed Networks. */
  managedNetworksListBySubscription(
    params: SubscriptionListParams,
    options: CallOpts = {}
  ): Promise<ManagedNetworkListResult> {
    return this.op("GET", NS, params, options, undefined, true);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../managedNetworks` — list Managed Networks. */
  managedNetworksListByResourceGroup(
    params: ResourceGroupParams & ListParams,
    options: CallOpts = {}
  ): Promise<ManagedNetworkListResult> {
    return this.op("GET", N, params, options, undefined, true);
  }

  /** `GET .../managedNetworks/{managedNetworkName}` — get one Managed Network. */
  managedNetworksGet(params: ManagedNetworkParams, options: CallOpts = {}): Promise<ManagedNetwork> {
    return this.op("GET", M, params, options);
  }

  /** `PUT .../managedNetworks/{managedNetworkName}` — create or update a Managed Network. */
  managedNetworksCreateOrUpdate(
    params: ManagedNetworkParams,
    body: ManagedNetwork,
    options: CallOpts = {}
  ): Promise<ManagedNetwork> {
    return this.op("PUT", M, params, options, body);
  }

  /** `PATCH .../managedNetworks/{managedNetworkName}` — update Managed Network tags. */
  managedNetworksUpdate(
    params: ManagedNetworkParams,
    body: ManagedNetworkUpdate,
    options: CallOpts = {}
  ): Promise<ManagedNetwork> {
    return this.op("PATCH", M, params, options, body);
  }

  /** `DELETE .../managedNetworks/{managedNetworkName}` — delete a Managed Network. */
  managedNetworksDelete(
    params: ManagedNetworkParams,
    options: CallOpts = {}
  ): Promise<undefined> {
    return this.op("DELETE", M, params, options);
  }

  /** `GET .../managedNetworks/{name}/managedNetworkGroups` — list groups of a network. */
  managedNetworkGroupsListByManagedNetwork(
    params: ManagedNetworkParams & ListParams,
    options: CallOpts = {}
  ): Promise<ManagedNetworkGroupListResult> {
    return this.op("GET", G, params, options, undefined, true);
  }

  /** `GET .../managedNetworkGroups/{managedNetworkGroupName}` — get one group. */
  managedNetworkGroupsGet(
    params: ManagedNetworkGroupParams,
    options: CallOpts = {}
  ): Promise<ManagedNetworkGroup> {
    return this.op("GET", GG, params, options);
  }

  /** `PUT .../managedNetworkGroups/{managedNetworkGroupName}` — create or update a group. */
  managedNetworkGroupsCreateOrUpdate(
    params: ManagedNetworkGroupParams,
    body: ManagedNetworkGroup,
    options: CallOpts = {}
  ): Promise<ManagedNetworkGroup> {
    return this.op("PUT", GG, params, options, body);
  }

  /** `DELETE .../managedNetworkGroups/{managedNetworkGroupName}` — delete a group. */
  managedNetworkGroupsDelete(
    params: ManagedNetworkGroupParams,
    options: CallOpts = {}
  ): Promise<undefined> {
    return this.op("DELETE", GG, params, options);
  }

  /** `GET .../managedNetworks/{name}/managedNetworkPeeringPolicies` — list peering policies. */
  managedNetworkPeeringPoliciesListByManagedNetwork(
    params: ManagedNetworkParams & ListParams,
    options: CallOpts = {}
  ): Promise<ManagedNetworkPeeringPolicyListResult> {
    return this.op("GET", P, params, options, undefined, true);
  }

  /** `GET .../managedNetworkPeeringPolicies/{name}` — get one peering policy. */
  managedNetworkPeeringPoliciesGet(
    params: ManagedNetworkPeeringPolicyParams,
    options: CallOpts = {}
  ): Promise<ManagedNetworkPeeringPolicy> {
    return this.op("GET", PP, params, options);
  }

  /** `PUT .../managedNetworkPeeringPolicies/{name}` — create or update a peering policy. */
  managedNetworkPeeringPoliciesCreateOrUpdate(
    params: ManagedNetworkPeeringPolicyParams,
    body: ManagedNetworkPeeringPolicy,
    options: CallOpts = {}
  ): Promise<ManagedNetworkPeeringPolicy> {
    return this.op("PUT", PP, params, options, body);
  }

  /** `DELETE .../managedNetworkPeeringPolicies/{name}` — delete a peering policy. */
  managedNetworkPeeringPoliciesDelete(
    params: ManagedNetworkPeeringPolicyParams,
    options: CallOpts = {}
  ): Promise<undefined> {
    return this.op("DELETE", PP, params, options);
  }

  /** `GET /{scope}/providers/Microsoft.ManagedNetwork/scopeAssignments` — list assignments. */
  scopeAssignmentsList(
    params: ScopeAssignmentListParams,
    options: CallOpts = {}
  ): Promise<ScopeAssignmentListResult> {
    return this.op("GET", C, params, options, undefined, true);
  }

  /** `GET /{scope}/.../scopeAssignments/{scopeAssignmentName}` — get a scope assignment. */
  scopeAssignmentsGet(
    params: ScopeAssignmentParams,
    options: CallOpts = {}
  ): Promise<ScopeAssignment> {
    return this.op("GET", CC, params, options);
  }

  /** `PUT /{scope}/.../scopeAssignments/{scopeAssignmentName}` — create or update. */
  scopeAssignmentsCreateOrUpdate(
    params: ScopeAssignmentParams,
    body: ScopeAssignment,
    options: CallOpts = {}
  ): Promise<ScopeAssignment> {
    return this.op("PUT", CC, params, options, body);
  }

  /** `DELETE /{scope}/.../scopeAssignments/{scopeAssignmentName}` — delete. */
  scopeAssignmentsDelete(
    params: ScopeAssignmentParams,
    options: CallOpts = {}
  ): Promise<undefined> {
    return this.op("DELETE", CC, params, options);
  }

  /** Follow an `x-ms-pageable` `nextLink` returned by any list operation. */
  async followNextLink<T>(nextLink: string, options: CallOpts = {}): Promise<T> {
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

  /** Build the path, query and body of one operation and dispatch it. */
  private async op<T>(
    method: string,
    template: string,
    params: CallParams & object,
    options: CallOpts,
    body?: unknown,
    list = false
  ): Promise<T> {
    const query = opQuery(params, this.version, list);
    return this.request<T>(method, fillPath(template, params), query, body, options);
  }

  /** Build the full header set for one attempt, rejecting injection attempts. */
  private headers(hasBody: boolean): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.extra)) {
      headers.set(headerName(key), headerValue(value));
    }
    headers.set("Accept", "application/json");
    if (this.token !== undefined) {
      headers.set("Authorization", `Bearer ${headerValue(this.token)}`);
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
    options: CallOpts
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const serialized = body === undefined ? undefined : JSON.stringify(body);

    for (let attempt = 0; attempt <= this.retries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeout);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const init: RequestInit = {
          method,
          headers: this.headers(serialized !== undefined),
          signal: controller.signal,
        };
        if (serialized !== undefined) {
          init.body = serialized;
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.retries) {
          const after = Number(response.headers.get("Retry-After") ?? 0);
          await sleep(
            after > 0 ? Math.min(after * 1000, 2_000) : this.delay * (attempt + 1)
          );
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (options.signal?.aborted === true || attempt >= this.retries) {
          throw new Error(this.redact(error instanceof Error ? error.message : "Request failed"));
        }
        await sleep(this.delay * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${method} ${path}`);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/** Local alias for the per-call options bag. */
type CallOpts = RequestOptions;
