/**
 * Zero-dependency TypeScript SDK for the Azure Management Groups API
 * (`apisguru-apis-azure.com-managementgroups-management-2018-03-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/providers/Microsoft.Management/checkNameAvailability", operationId: "CheckNameAvailability" },
  { method: "POST", path: "/providers/Microsoft.Management/getEntities", operationId: "Entities_List" },
  { method: "GET", path: "/providers/Microsoft.Management/managementGroups", operationId: "ManagementGroups_List" },
  { method: "DELETE", path: "/providers/Microsoft.Management/managementGroups/{groupId}", operationId: "ManagementGroups_Delete" },
  { method: "GET", path: "/providers/Microsoft.Management/managementGroups/{groupId}", operationId: "ManagementGroups_Get" },
  { method: "PATCH", path: "/providers/Microsoft.Management/managementGroups/{groupId}", operationId: "ManagementGroups_Update" },
  { method: "PUT", path: "/providers/Microsoft.Management/managementGroups/{groupId}", operationId: "ManagementGroups_CreateOrUpdate" },
  { method: "GET", path: "/providers/Microsoft.Management/managementGroups/{groupId}/descendants", operationId: "ManagementGroups_GetDescendants" },
  { method: "DELETE", path: "/providers/Microsoft.Management/managementGroups/{groupId}/subscriptions/{subscriptionId}", operationId: "ManagementGroupSubscriptions_Delete" },
  { method: "PUT", path: "/providers/Microsoft.Management/managementGroups/{groupId}/subscriptions/{subscriptionId}", operationId: "ManagementGroupSubscriptions_Create" },
  { method: "GET", path: "/providers/Microsoft.Management/operations", operationId: "Operations_List" },
  { method: "POST", path: "/providers/Microsoft.Management/startTenantBackfill", operationId: "StartTenantBackfill" },
  { method: "POST", path: "/providers/Microsoft.Management/tenantBackfillStatus", operationId: "TenantBackfillStatus" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The users specific permissions to this item. */
export type Permissions = "noaccess" | "view" | "edit" | "delete";

/** The type of child resource. */
export type ManagementGroupChildType = "/providers/Microsoft.Management/managementGroups" | "/subscriptions";

/** The provisioning status. */
export type ProvisioningState = "Updating";

/** The status of the Tenant Backfill. */
export type TenantBackfillStatus =
  | "NotStarted"
  | "NotStartedButGroupsExist"
  | "Started"
  | "Failed"
  | "Cancelled"
  | "Completed";

/** Management group name availability check parameters. */
export interface CheckNameAvailabilityRequest {
  readonly name?: string;
  readonly type?: "/providers/Microsoft.Management/managementGroups";
}

/** Describes the result of the request to check management group name availability. */
export interface CheckNameAvailabilityResult {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: "Invalid" | "AlreadyExists";
}

/** The details of the error. */
export interface ErrorDetails {
  readonly code?: string;
  readonly details?: string;
  readonly message?: string;
}

/** The error object. */
export interface ErrorResponse {
  readonly error?: ErrorDetails;
}

/** (Optional) The ID of the parent management group. */
export interface ParentGroupInfo {
  readonly displayName?: string;
  readonly id?: string;
  readonly name?: string;
}

/** The details of a management group. */
export interface ManagementGroupDetails {
  readonly parent?: ParentGroupInfo;
  readonly updatedBy?: string;
  readonly updatedTime?: string;
  readonly version?: number;
}

/** The child information of a management group. */
export interface ManagementGroupChildInfo {
  readonly children?: readonly ManagementGroupChildInfo[];
  readonly displayName?: string;
  readonly id?: string;
  readonly name?: string;
  readonly roles?: readonly string[];
  readonly type?: ManagementGroupChildType;
}

/** The generic properties of a management group. */
export interface ManagementGroupProperties {
  readonly children?: readonly ManagementGroupChildInfo[] | null;
  readonly details?: ManagementGroupDetails;
  readonly displayName?: string;
  readonly roles?: readonly string[] | null;
  readonly tenantId?: string;
}

/** The management group details. */
export interface ManagementGroup {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ManagementGroupProperties;
  readonly type?: string;
}

/** The generic properties of a management group used during creation. */
export interface CreateManagementGroupProperties {
  readonly children?: readonly ManagementGroupChildInfo[] | null;
  readonly details?: ManagementGroupDetails;
  readonly displayName?: string | null;
  readonly roles?: readonly string[] | null;
  readonly tenantId?: string;
}

/** Management group creation parameters. */
export interface CreateManagementGroupRequest {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: CreateManagementGroupProperties;
  readonly type?: string;
}

/** Management group patch parameters. */
export interface PatchManagementGroupRequest {
  readonly displayName?: string | null;
  readonly parentId?: string | null;
}

/** The management group resource as returned by the list operation. */
export interface ManagementGroupInfo {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: { readonly displayName?: string; readonly tenantId?: string };
  readonly type?: string;
}

/** Describes the result of the request to list management groups. */
export interface ManagementGroupListResult {
  readonly nextLink?: string;
  readonly value?: readonly ManagementGroupInfo[];
}

/** The generic properties of an entity. */
export interface EntityInfoProperties {
  readonly displayName?: string | null;
  readonly inheritedPermissions?: Permissions;
  readonly numberOfChildGroups?: number | null;
  readonly numberOfChildren?: number | null;
  readonly numberOfDescendants?: number | null;
  readonly parent?: { readonly id?: string };
  readonly parentDisplayNameChain?: readonly string[] | null;
  readonly parentNameChain?: readonly string[] | null;
  readonly permissions?: Permissions;
  readonly tenantId?: string | null;
}

/** The entity. */
export interface EntityInfo {
  readonly id?: string | null;
  readonly name?: string;
  readonly properties?: EntityInfoProperties;
  readonly type?: string | null;
}

/** Describes the result of the request to view entities. */
export interface EntityListResult {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly EntityInfo[];
}

/** The generic properties of an descendant. */
export interface DescendantInfoProperties {
  readonly displayName?: string | null;
  readonly parent?: { readonly id?: string };
}

/** The descendant. */
export interface DescendantInfo {
  readonly id?: string | null;
  readonly name?: string;
  readonly properties?: DescendantInfoProperties;
  readonly type?: string | null;
}

/** Describes the result of the request to view descendants. */
export interface DescendantListResult {
  readonly nextLink?: string;
  readonly value?: readonly DescendantInfo[];
}

/** The results of an asynchronous operation. */
export interface OperationResults {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: { readonly provisioningState?: ProvisioningState };
  readonly type?: string;
}

/** Operation supported by the Microsoft.Management resource provider. */
export interface Operation {
  readonly display?: {
    readonly description?: string;
    readonly operation?: string;
    readonly provider?: string;
    readonly resource?: string;
  };
  readonly name?: string;
}

/** Describes the result of the request to list Microsoft.Management operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** The tenant backfill status. */
export interface TenantBackfillStatusResult {
  readonly status?: TenantBackfillStatus;
  readonly tenantId?: string;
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Common Azure ARM query options. */
export interface ArmQueryOptions {
  apiVersion?: string;
  cacheControl?: string;
}

/** Options accepted by `entitiesList`. */
export interface EntitiesListParams extends ArmQueryOptions {
  skiptoken?: string;
  skip?: number;
  top?: number;
  select?: string;
  search?: "AllowedParents" | "AllowedChildren" | "ParentAndFirstLevelChildren" | "ParentOnly" | "ChildrenOnly";
  filter?: string;
  view?: "FullHierarchy" | "GroupsOnly" | "SubscriptionsOnly" | "Audit";
  groupName?: string;
}

/** Options accepted by `managementGroupsList`. */
export interface ManagementGroupsListParams extends ArmQueryOptions {
  skiptoken?: string;
}

/** Options accepted by `managementGroupsGet`. */
export interface ManagementGroupsGetParams extends ArmQueryOptions {
  groupId: string;
  expand?: "children";
  recurse?: boolean;
  filter?: string;
}

/** Options accepted by `managementGroupsGetDescendants`. */
export interface ManagementGroupsGetDescendantsParams {
  groupId: string;
  apiVersion?: string;
  skiptoken?: string;
  top?: number;
}

/** Options accepted by the per-group write operations. */
export interface ManagementGroupIdParams extends ArmQueryOptions {
  groupId: string;
}

/** Options accepted by the subscription association operations. */
export interface ManagementGroupSubscriptionParams extends ArmQueryOptions {
  groupId: string;
  subscriptionId: string;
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
const DEFAULT_API_VERSION = "2018-03-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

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

function compact(query: Record<string, QueryValue>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Typed client for the Azure Management Groups API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const groups = await client.managementGroupsList();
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

  /** `POST /providers/Microsoft.Management/checkNameAvailability` */
  async checkNameAvailability(
    body: CheckNameAvailabilityRequest,
    params: ArmQueryOptions = {},
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    return this.request<CheckNameAvailabilityResult>(
      "POST",
      "/providers/Microsoft.Management/checkNameAvailability",
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `POST /providers/Microsoft.Management/getEntities` */
  async entitiesList(params: EntitiesListParams = {}, options: RequestOptions = {}): Promise<EntityListResult> {
    return this.request<EntityListResult>(
      "POST",
      "/providers/Microsoft.Management/getEntities",
      compact({
        "api-version": params.apiVersion ?? this.apiVersion,
        $skiptoken: params.skiptoken,
        $skip: params.skip,
        $top: params.top,
        $select: params.select,
        $search: params.search,
        $filter: params.filter,
        $view: params.view,
        groupName: params.groupName,
      }),
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.Management/managementGroups` */
  async managementGroupsList(
    params: ManagementGroupsListParams = {},
    options: RequestOptions = {}
  ): Promise<ManagementGroupListResult> {
    return this.request<ManagementGroupListResult>(
      "GET",
      "/providers/Microsoft.Management/managementGroups",
      compact({ "api-version": params.apiVersion ?? this.apiVersion, $skiptoken: params.skiptoken }),
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.Management/managementGroups/{groupId}` */
  async managementGroupsGet(
    params: ManagementGroupsGetParams,
    options: RequestOptions = {}
  ): Promise<ManagementGroup> {
    return this.request<ManagementGroup>(
      "GET",
      this.groupPath(params.groupId),
      compact({
        "api-version": params.apiVersion ?? this.apiVersion,
        $expand: params.expand,
        $recurse: params.recurse,
        $filter: params.filter,
      }),
      undefined,
      options
    );
  }

  /** `PUT /providers/Microsoft.Management/managementGroups/{groupId}` */
  async managementGroupsCreateOrUpdate(
    params: ManagementGroupIdParams,
    body: CreateManagementGroupRequest,
    options: RequestOptions = {}
  ): Promise<ManagementGroup> {
    return this.request<ManagementGroup>(
      "PUT",
      this.groupPath(params.groupId),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PATCH /providers/Microsoft.Management/managementGroups/{groupId}` */
  async managementGroupsUpdate(
    params: ManagementGroupIdParams,
    body: PatchManagementGroupRequest,
    options: RequestOptions = {}
  ): Promise<ManagementGroup> {
    return this.request<ManagementGroup>(
      "PATCH",
      this.groupPath(params.groupId),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE /providers/Microsoft.Management/managementGroups/{groupId}` */
  async managementGroupsDelete(
    params: ManagementGroupIdParams,
    options: RequestOptions = {}
  ): Promise<OperationResults | undefined> {
    return this.request<OperationResults | undefined>(
      "DELETE",
      this.groupPath(params.groupId),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.Management/managementGroups/{groupId}/descendants` */
  async managementGroupsGetDescendants(
    params: ManagementGroupsGetDescendantsParams,
    options: RequestOptions = {}
  ): Promise<DescendantListResult> {
    return this.request<DescendantListResult>(
      "GET",
      `${this.groupPath(params.groupId)}/descendants`,
      compact({
        "api-version": params.apiVersion ?? this.apiVersion,
        $skiptoken: params.skiptoken,
        $top: params.top,
      }),
      undefined,
      options
    );
  }

  /** `PUT .../managementGroups/{groupId}/subscriptions/{subscriptionId}` */
  async managementGroupSubscriptionsCreate(
    params: ManagementGroupSubscriptionParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "PUT",
      this.subscriptionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../managementGroups/{groupId}/subscriptions/{subscriptionId}` */
  async managementGroupSubscriptionsDelete(
    params: ManagementGroupSubscriptionParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.subscriptionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.Management/operations` */
  async operationsList(params: ArmQueryOptions = {}, options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.Management/operations",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST /providers/Microsoft.Management/startTenantBackfill` */
  async startTenantBackfill(
    params: ArmQueryOptions = {},
    options: RequestOptions = {}
  ): Promise<TenantBackfillStatusResult> {
    return this.request<TenantBackfillStatusResult>(
      "POST",
      "/providers/Microsoft.Management/startTenantBackfill",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST /providers/Microsoft.Management/tenantBackfillStatus` */
  async tenantBackfillStatus(
    params: ArmQueryOptions = {},
    options: RequestOptions = {}
  ): Promise<TenantBackfillStatusResult> {
    return this.request<TenantBackfillStatusResult>(
      "POST",
      "/providers/Microsoft.Management/tenantBackfillStatus",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private groupPath(groupId: string): string {
    return `/providers/Microsoft.Management/managementGroups/${encodeSegment(groupId, "groupId")}`;
  }

  private subscriptionPath(params: ManagementGroupSubscriptionParams): string {
    return `${this.groupPath(params.groupId)}/subscriptions/${encodeSegment(
      params.subscriptionId,
      "subscriptionId"
    )}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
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
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
