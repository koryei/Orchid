/**
 * Zero-dependency TypeScript SDK for the Azure Management Groups API
 * (`apisguru-apis-azure.com-managementgroups-management-2019-11-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Management Groups OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: "/providers/Microsoft.Management/checkNameAvailability",
    operationId: "CheckNameAvailability",
  },
  { method: "POST", path: "/providers/Microsoft.Management/getEntities", operationId: "Entities_List" },
  {
    method: "GET",
    path: "/providers/Microsoft.Management/managementGroups",
    operationId: "ManagementGroups_List",
  },
  {
    method: "DELETE",
    path: "/providers/Microsoft.Management/managementGroups/{groupId}",
    operationId: "ManagementGroups_Delete",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Management/managementGroups/{groupId}",
    operationId: "ManagementGroups_Get",
  },
  {
    method: "PATCH",
    path: "/providers/Microsoft.Management/managementGroups/{groupId}",
    operationId: "ManagementGroups_Update",
  },
  {
    method: "PUT",
    path: "/providers/Microsoft.Management/managementGroups/{groupId}",
    operationId: "ManagementGroups_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Management/managementGroups/{groupId}/descendants",
    operationId: "ManagementGroups_GetDescendants",
  },
  {
    method: "DELETE",
    path: "/providers/Microsoft.Management/managementGroups/{groupId}/subscriptions/{subscriptionId}",
    operationId: "ManagementGroupSubscriptions_Delete",
  },
  {
    method: "PUT",
    path: "/providers/Microsoft.Management/managementGroups/{groupId}/subscriptions/{subscriptionId}",
    operationId: "ManagementGroupSubscriptions_Create",
  },
  { method: "GET", path: "/providers/Microsoft.Management/operations", operationId: "Operations_List" },
  {
    method: "POST",
    path: "/providers/Microsoft.Management/startTenantBackfill",
    operationId: "StartTenantBackfill",
  },
  {
    method: "POST",
    path: "/providers/Microsoft.Management/tenantBackfillStatus",
    operationId: "TenantBackfillStatus",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The users specific permissions to an item. */
export type Permissions = "noaccess" | "view" | "edit" | "delete";

/** The type of child resource. */
export type ManagementGroupChildType = "Microsoft.Management/managementGroups" | "/subscriptions";

/** Tenant backfill status of the current tenant. */
export type TenantBackfillStatus =
  | "NotStarted"
  | "NotStartedButGroupsExist"
  | "Started"
  | "Failed"
  | "Cancelled"
  | "Completed";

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

/** Management group name availability check parameters. */
export interface CheckNameAvailabilityRequest {
  readonly name?: string;
  readonly type?: "Microsoft.Management/managementGroups";
}

/** Describes the result of the request to check management group name availability. */
export interface CheckNameAvailabilityResult {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: "Invalid" | "AlreadyExists";
}

/** The ID of the parent management group. */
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

/** A path element of a management group ancestors. */
export interface ManagementGroupPathElement {
  readonly displayName?: string;
  readonly name?: string;
}

/** The generic properties of a management group. */
export interface ManagementGroupProperties {
  readonly children?: readonly ManagementGroupChildInfo[] | null;
  readonly details?: ManagementGroupDetails;
  readonly displayName?: string;
  readonly path?: readonly ManagementGroupPathElement[] | null;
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

/** The generic properties of a management group resource. */
export interface ManagementGroupInfoProperties {
  readonly displayName?: string;
  readonly tenantId?: string;
}

/** The management group resource. */
export interface ManagementGroupInfo {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ManagementGroupInfoProperties;
  readonly type?: string;
}

/** Describes the result of the request to list management groups. */
export interface ManagementGroupListResult {
  readonly nextLink?: string;
  readonly value?: readonly ManagementGroupInfo[];
}

/** (Optional) The ID of the parent management group used during creation. */
export interface CreateParentGroupInfo {
  readonly displayName?: string;
  readonly id?: string;
  readonly name?: string;
}

/** The details of a management group used during creation. */
export interface CreateManagementGroupDetails {
  readonly parent?: CreateParentGroupInfo;
  readonly updatedBy?: string;
  readonly updatedTime?: string;
  readonly version?: number;
}

/** The child information of a management group used during creation. */
export interface CreateManagementGroupChildInfo {
  readonly children?: readonly CreateManagementGroupChildInfo[];
  readonly displayName?: string;
  readonly id?: string;
  readonly name?: string;
  readonly roles?: readonly string[];
  readonly type?: ManagementGroupChildType;
}

/** The generic properties of a management group used during creation. */
export interface CreateManagementGroupProperties {
  readonly children?: readonly CreateManagementGroupChildInfo[] | null;
  readonly details?: CreateManagementGroupDetails;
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

/** (Optional) The ID of the parent management group. */
export interface EntityParentGroupInfo {
  readonly id?: string;
}

/** The generic properties of an entity. */
export interface EntityInfoProperties {
  readonly displayName?: string | null;
  readonly inheritedPermissions?: Permissions;
  readonly numberOfChildGroups?: number | null;
  readonly numberOfChildren?: number | null;
  readonly numberOfDescendants?: number | null;
  readonly parent?: EntityParentGroupInfo;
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

/** The generic properties of a descendant. */
export interface DescendantInfoProperties {
  readonly displayName?: string | null;
  readonly parent?: DescendantParentGroupInfo;
}

/** The ID of the parent management group. */
export interface DescendantParentGroupInfo {
  readonly id?: string;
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

/** Operation display metadata. */
export interface OperationDisplayProperties {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Operation supported by the Microsoft.Management resource provider. */
export interface Operation {
  readonly display?: OperationDisplayProperties;
  readonly name?: string;
}

/** Describes the result of the request to list Microsoft.Management operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** The results of an asynchronous operation. */
export interface OperationResults {
  readonly id?: string;
  readonly name?: string;
  readonly status?: string;
  readonly type?: string;
}

/** The tenant backfill status. */
export interface TenantBackfillStatusResult {
  readonly status?: TenantBackfillStatus;
  readonly tenantId?: string;
}

/** Constructor options for {@link ManagementGroupsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2019-11-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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

/** Shared paging/query parameters used by the collection endpoints. */
export interface PagingParams {
  readonly skipToken?: string;
  readonly top?: number;
  readonly skip?: number;
  readonly select?: string;
}

/** Parameters accepted by {@link ManagementGroupsClient.getEntities}. */
export interface GetEntitiesParams extends PagingParams {
  readonly search?:
    | "AllowedParents"
    | "AllowedChildren"
    | "ParentAndFirstLevelChildren"
    | "ParentOnly"
    | "ChildrenOnly";
  readonly filter?: string;
  readonly view?: "FullHierarchy" | "GroupsOnly" | "SubscriptionsOnly" | "Audit";
  readonly groupName?: string;
}

/** Parameters accepted by {@link ManagementGroupsClient.getManagementGroup}. */
export interface GetManagementGroupParams {
  readonly expand?: "children" | "path";
  readonly recurse?: boolean;
  readonly filter?: string;
}

/** Accepted response of an asynchronous operation. */
export interface AsyncOperationResult {
  readonly status: number;
  readonly azureAsyncOperation?: string;
  readonly location?: string;
  readonly body?: OperationResults;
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
const DEFAULT_API_VERSION = "2019-11-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const NO_CACHE = "no-cache";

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
  readonly cacheControl?: boolean;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
  });
  return filled.replace(/\/{2,}/g, "/");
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
 * Typed client for the Azure Management Groups API.
 *
 * @example
 * const client = new ManagementGroupsClient({ token: process.env.AZURE_TOKEN });
 * const groups = await client.listManagementGroups();
 */
export class ManagementGroupsClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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

  /** `POST /providers/Microsoft.Management/checkNameAvailability` - check a group name. */
  async checkNameAvailability(
    body: CheckNameAvailabilityRequest,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    return this.send<CheckNameAvailabilityResult>(
      "POST",
      "/providers/Microsoft.Management/checkNameAvailability",
      { body, signal: options.signal }
    );
  }

  /** `POST /providers/Microsoft.Management/getEntities` - list entities for the caller. */
  async getEntities(
    params: GetEntitiesParams = {},
    options: RequestOptions = {}
  ): Promise<EntityListResult> {
    return this.send<EntityListResult>("POST", "/providers/Microsoft.Management/getEntities", {
      query: {
        "$skiptoken": params.skipToken,
        "$skip": params.skip,
        "$top": params.top,
        "$select": params.select,
        "$search": params.search,
        "$filter": params.filter,
        "$view": params.view,
        groupName: params.groupName,
      },
      signal: options.signal,
      cacheControl: true,
    });
  }

  /** `GET /providers/Microsoft.Management/managementGroups` - list management groups. */
  async listManagementGroups(
    params: PagingParams = {},
    options: RequestOptions = {}
  ): Promise<ManagementGroupListResult> {
    return this.send<ManagementGroupListResult>(
      "GET",
      "/providers/Microsoft.Management/managementGroups",
      {
        query: { "$skiptoken": params.skipToken },
        signal: options.signal,
        cacheControl: true,
      }
    );
  }

  /** `GET /providers/Microsoft.Management/managementGroups/{groupId}` - get one group. */
  async getManagementGroup(
    groupId: string,
    params: GetManagementGroupParams = {},
    options: RequestOptions = {}
  ): Promise<ManagementGroup> {
    const path = fillPath("/providers/Microsoft.Management/managementGroups/{groupId}", { groupId });
    return this.send<ManagementGroup>("GET", path, {
      query: { "$expand": params.expand, "$recurse": params.recurse, "$filter": params.filter },
      signal: options.signal,
      cacheControl: true,
    });
  }

  /** `PUT /providers/Microsoft.Management/managementGroups/{groupId}` - create or update. */
  async createOrUpdateManagementGroup(
    groupId: string,
    body: CreateManagementGroupRequest,
    options: RequestOptions = {}
  ): Promise<ManagementGroup> {
    const path = fillPath("/providers/Microsoft.Management/managementGroups/{groupId}", { groupId });
    return this.send<ManagementGroup>("PUT", path, {
      body,
      signal: options.signal,
      cacheControl: true,
    });
  }

  /** Long-running variant of {@link createOrUpdateManagementGroup} returning the 202 headers. */
  async createOrUpdateManagementGroupAsync(
    groupId: string,
    body: CreateManagementGroupRequest,
    options: RequestOptions = {}
  ): Promise<AsyncOperationResult> {
    const path = fillPath("/providers/Microsoft.Management/managementGroups/{groupId}", { groupId });
    const result = await this.sendRaw("PUT", path, {
      body,
      signal: options.signal,
      cacheControl: true,
    });
    return this.toAsyncResult(result);
  }

  /** `PATCH /providers/Microsoft.Management/managementGroups/{groupId}` - update a group. */
  async updateManagementGroup(
    groupId: string,
    body: PatchManagementGroupRequest,
    options: RequestOptions = {}
  ): Promise<ManagementGroup> {
    const path = fillPath("/providers/Microsoft.Management/managementGroups/{groupId}", { groupId });
    return this.send<ManagementGroup>("PATCH", path, {
      body,
      signal: options.signal,
      cacheControl: true,
    });
  }

  /** `DELETE /providers/Microsoft.Management/managementGroups/{groupId}` - delete a group. */
  async deleteManagementGroup(
    groupId: string,
    options: RequestOptions = {}
  ): Promise<AsyncOperationResult> {
    const path = fillPath("/providers/Microsoft.Management/managementGroups/{groupId}", { groupId });
    const result = await this.sendRaw("DELETE", path, { signal: options.signal, cacheControl: true });
    return this.toAsyncResult(result);
  }

  /** `GET /providers/Microsoft.Management/managementGroups/{groupId}/descendants`. */
  async getDescendants(
    groupId: string,
    params: PagingParams = {},
    options: RequestOptions = {}
  ): Promise<DescendantListResult> {
    const path = fillPath("/providers/Microsoft.Management/managementGroups/{groupId}/descendants", {
      groupId,
    });
    return this.send<DescendantListResult>("GET", path, {
      query: { "$skiptoken": params.skipToken, "$top": params.top },
      signal: options.signal,
    });
  }

  /** `PUT .../{groupId}/subscriptions/{subscriptionId}` - associate a subscription. */
  async addSubscription(
    groupId: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/providers/Microsoft.Management/managementGroups/{groupId}/subscriptions/{subscriptionId}",
      { groupId, subscriptionId }
    );
    await this.sendRaw("PUT", path, { signal: options.signal, cacheControl: true });
  }

  /** `DELETE .../{groupId}/subscriptions/{subscriptionId}` - de-associate a subscription. */
  async removeSubscription(
    groupId: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/providers/Microsoft.Management/managementGroups/{groupId}/subscriptions/{subscriptionId}",
      { groupId, subscriptionId }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal, cacheControl: true });
  }

  /** `GET /providers/Microsoft.Management/operations` - list REST API operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.send<OperationListResult>("GET", "/providers/Microsoft.Management/operations", {
      signal: options.signal,
    });
  }

  /** `POST /providers/Microsoft.Management/startTenantBackfill` - start tenant backfill. */
  async startTenantBackfill(options: RequestOptions = {}): Promise<TenantBackfillStatusResult> {
    return this.send<TenantBackfillStatusResult>(
      "POST",
      "/providers/Microsoft.Management/startTenantBackfill",
      { signal: options.signal }
    );
  }

  /** `POST /providers/Microsoft.Management/tenantBackfillStatus` - tenant backfill status. */
  async getTenantBackfillStatus(options: RequestOptions = {}): Promise<TenantBackfillStatusResult> {
    return this.send<TenantBackfillStatusResult>(
      "POST",
      "/providers/Microsoft.Management/tenantBackfillStatus",
      { signal: options.signal }
    );
  }

  private toAsyncResult(result: RawResult): AsyncOperationResult {
    const azureAsyncOperation = result.headers.get("Azure-AsyncOperation");
    const location = result.headers.get("Location");
    const body = result.data as OperationResults | undefined;
    return {
      status: result.status,
      ...(azureAsyncOperation === null ? {} : { azureAsyncOperation }),
      ...(location === null ? {} : { location }),
      ...(body === undefined ? {} : { body }),
    };
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (options.cacheControl === true) {
          headers.set("Cache-Control", NO_CACHE);
        }
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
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

/** Convenience factory mirroring `new ManagementGroupsClient(options)`. */
export function createClient(options: ClientOptions = {}): ManagementGroupsClient {
  return new ManagementGroupsClient(options);
}
