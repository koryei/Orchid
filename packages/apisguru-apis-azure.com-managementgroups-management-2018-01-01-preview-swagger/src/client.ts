/**
 * Zero-dependency TypeScript SDK for the Azure Management Groups API
 * (`apisguru-apis-azure.com-managementgroups-management-2018-01-01-preview-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.Management/managementGroups", operationId: "ManagementGroups_List" },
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
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The type of child resource. */
export type ManagementGroupChildType = "/providers/Microsoft.Management/managementGroups" | "/subscriptions";

/** The users specific permissions to this item. */
export type Permissions = "noaccess" | "view" | "edit" | "delete";

/** The provisioning status. */
export type ProvisioningState = "Updating";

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

/** The child information of a management group used during creation. */
export interface CreateManagementGroupChildInfo {
  readonly children?: readonly CreateManagementGroupChildInfo[];
  readonly displayName?: string;
  readonly id?: string;
  readonly name?: string;
  readonly roles?: readonly string[];
  readonly type?: ManagementGroupChildType;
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

/** The management group details for the hierarchy view. */
export interface EntityHierarchyItemProperties {
  readonly children?: readonly EntityHierarchyItem[] | null;
  readonly displayName?: string;
  readonly permissions?: Permissions;
}

/** The management group details for the hierarchy view. */
export interface EntityHierarchyItem {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: EntityHierarchyItemProperties;
  readonly type?: string;
}

/** (Optional) The ID of the parent management group. */
export interface EntityParentGroupInfo {
  readonly id?: string;
}

/** The generic properties of an entity. */
export interface EntityInfoProperties {
  readonly displayName?: string;
  readonly parent?: EntityParentGroupInfo;
  readonly permissions?: Permissions;
  readonly tenantId?: string;
}

/** The entity. */
export interface EntityInfo {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: EntityInfoProperties;
  readonly type?: string;
}

/** Describes the result of the request to view entities. */
export interface EntityListResult {
  readonly nextLink?: string;
  readonly value?: readonly EntityInfo[];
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

/** The generic properties of a management group. */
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

/** Management group patch parameters. */
export interface PatchManagementGroupRequest {
  readonly displayName?: string | null;
  readonly parentId?: string | null;
}

/** The object that represents the operation. */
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
  readonly properties?: { readonly provisioningState?: ProvisioningState };
  readonly type?: string;
}

/** Constructor options for {@link ManagementGroupsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-01-01-preview`. */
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

/** Options shared by the operations that accept a `Cache-Control` header. */
export interface CacheControlOptions extends RequestOptions {
  /** Value of the `Cache-Control` header (the API documents `no-cache`). */
  readonly cacheControl?: string;
}

/** Parameters accepted by {@link ManagementGroupsClient.listEntities}. */
export interface ListEntitiesParams extends CacheControlOptions {
  readonly skipToken?: string;
  readonly groupName?: string;
}

/** Parameters accepted by {@link ManagementGroupsClient.listManagementGroups}. */
export interface ListManagementGroupsParams extends CacheControlOptions {
  readonly skipToken?: string;
}

/** Parameters accepted by {@link ManagementGroupsClient.getManagementGroup}. */
export interface GetManagementGroupParams extends CacheControlOptions {
  readonly expand?: "children";
  readonly recurse?: boolean;
  readonly filter?: string;
}

/** Parameters accepted by {@link ManagementGroupsClient.createOrUpdateManagementGroup}. */
export interface CreateOrUpdateParams extends CacheControlOptions {
  readonly body: CreateManagementGroupRequest;
}

/** Parameters accepted by {@link ManagementGroupsClient.updateManagementGroup}. */
export interface UpdateManagementGroupParams extends CacheControlOptions {
  readonly body: PatchManagementGroupRequest;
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

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly header?: Record<string, string | undefined>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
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
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  for (const segment of value.split(/[\\/]/)) {
    if (segment === "." || segment === "..") {
      throw new Error("Path traversal segment rejected");
    }
  }
  return encodeURIComponent(value);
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
 * Typed client for the Azure Management Groups management API.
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

  /** `POST /providers/Microsoft.Management/checkNameAvailability` - check name validity and uniqueness. */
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

  /** `POST /providers/Microsoft.Management/getEntities` - list every entity of the authenticated user. */
  async listEntities(params: ListEntitiesParams = {}): Promise<EntityListResult> {
    return this.send<EntityListResult>("POST", "/providers/Microsoft.Management/getEntities", {
      query: { "$skiptoken": params.skipToken, groupName: params.groupName },
      header: { "Cache-Control": params.cacheControl },
      signal: params.signal,
    });
  }

  /** `GET /providers/Microsoft.Management/managementGroups` - list management groups. */
  async listManagementGroups(params: ListManagementGroupsParams = {}): Promise<ManagementGroupListResult> {
    return this.send<ManagementGroupListResult>("GET", "/providers/Microsoft.Management/managementGroups", {
      query: { "$skiptoken": params.skipToken },
      header: { "Cache-Control": params.cacheControl },
      signal: params.signal,
    });
  }

  /** `GET /providers/Microsoft.Management/managementGroups/{groupId}` - get one management group. */
  async getManagementGroup(
    groupId: string,
    params: GetManagementGroupParams = {}
  ): Promise<ManagementGroup> {
    const path = fillPath("/providers/Microsoft.Management/managementGroups/{groupId}", { groupId });
    return this.send<ManagementGroup>("GET", path, {
      query: { "$expand": params.expand, "$recurse": params.recurse, "$filter": params.filter },
      header: { "Cache-Control": params.cacheControl },
      signal: params.signal,
    });
  }

  /** `PUT /providers/Microsoft.Management/managementGroups/{groupId}` - create or update a group. */
  async createOrUpdateManagementGroup(
    groupId: string,
    params: CreateOrUpdateParams
  ): Promise<ManagementGroup> {
    const path = fillPath("/providers/Microsoft.Management/managementGroups/{groupId}", { groupId });
    return this.send<ManagementGroup>("PUT", path, {
      body: params.body,
      header: { "Cache-Control": params.cacheControl },
      signal: params.signal,
    });
  }

  /** `PATCH /providers/Microsoft.Management/managementGroups/{groupId}` - update a group. */
  async updateManagementGroup(
    groupId: string,
    params: UpdateManagementGroupParams
  ): Promise<ManagementGroup> {
    const path = fillPath("/providers/Microsoft.Management/managementGroups/{groupId}", { groupId });
    return this.send<ManagementGroup>("PATCH", path, {
      body: params.body,
      header: { "Cache-Control": params.cacheControl },
      signal: params.signal,
    });
  }

  /** `DELETE /providers/Microsoft.Management/managementGroups/{groupId}` - delete a group. */
  async deleteManagementGroup(groupId: string, options: CacheControlOptions = {}): Promise<void> {
    const path = fillPath("/providers/Microsoft.Management/managementGroups/{groupId}", { groupId });
    await this.sendRaw("DELETE", path, {
      header: { "Cache-Control": options.cacheControl },
      signal: options.signal,
    });
  }

  /** `PUT /providers/Microsoft.Management/managementGroups/{groupId}/subscriptions/{subscriptionId}`. */
  async createManagementGroupSubscription(
    groupId: string,
    subscriptionId: string,
    options: CacheControlOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/providers/Microsoft.Management/managementGroups/{groupId}/subscriptions/{subscriptionId}",
      { groupId, subscriptionId }
    );
    await this.sendRaw("PUT", path, {
      header: { "Cache-Control": options.cacheControl },
      signal: options.signal,
    });
  }

  /** `DELETE /providers/Microsoft.Management/managementGroups/{groupId}/subscriptions/{subscriptionId}`. */
  async deleteManagementGroupSubscription(
    groupId: string,
    subscriptionId: string,
    options: CacheControlOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/providers/Microsoft.Management/managementGroups/{groupId}/subscriptions/{subscriptionId}",
      { groupId, subscriptionId }
    );
    await this.sendRaw("DELETE", path, {
      header: { "Cache-Control": options.cacheControl },
      signal: options.signal,
    });
  }

  /** `GET /providers/Microsoft.Management/operations` - list available REST operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.send<OperationListResult>("GET", "/providers/Microsoft.Management/operations", {
      signal: options.signal,
    });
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
        for (const [key, value] of Object.entries(options.header ?? {})) {
          if (value !== undefined && value.length > 0) {
            headers.set(key, sanitizeHeaderValue(value));
          }
        }
        headers.set("Accept", "application/json");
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
