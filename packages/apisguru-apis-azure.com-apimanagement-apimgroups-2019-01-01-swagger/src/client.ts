/**
 * Zero-dependency TypeScript SDK for the Azure API Management "Groups" API
 * (`apisguru-apis-azure.com-apimanagement-apimgroups-2019-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}";
const SERVICE = `${BASE}/providers/Microsoft.ApiManagement/service/{serviceName}`;
const GROUP = `${SERVICE}/groups/{groupId}`;
const GROUP_USER = `${GROUP}/users/{userId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${SERVICE}/groups`, operationId: "Group_ListByService" },
  { method: "DELETE", path: GROUP, operationId: "Group_Delete" },
  { method: "GET", path: GROUP, operationId: "Group_Get" },
  { method: "HEAD", path: GROUP, operationId: "Group_GetEntityTag" },
  { method: "PATCH", path: GROUP, operationId: "Group_Update" },
  { method: "PUT", path: GROUP, operationId: "Group_CreateOrUpdate" },
  { method: "GET", path: `${GROUP}/users`, operationId: "GroupUser_List" },
  { method: "DELETE", path: GROUP_USER, operationId: "GroupUser_Delete" },
  { method: "HEAD", path: GROUP_USER, operationId: "GroupUser_CheckEntityExists" },
  { method: "PUT", path: GROUP_USER, operationId: "GroupUser_Create" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Group type. */
export type GroupType = "custom" | "system" | "external";

/** Group contract properties. */
export interface GroupContractProperties {
  readonly builtIn?: boolean;
  readonly description?: string;
  readonly displayName: string;
  readonly externalId?: string;
  readonly type?: GroupType;
}

/** The Resource definition shared by API Management entities. */
export interface ResourceContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Contract details of a group. */
export interface GroupContract extends ResourceContract {
  readonly properties?: GroupContractProperties;
}

/** Paged group list representation. */
export interface GroupCollection {
  readonly value?: readonly GroupContract[];
  readonly nextLink?: string;
}

/** Parameters supplied to the create or update group operation. */
export interface GroupCreateParameters {
  readonly description?: string;
  readonly displayName: string;
  readonly externalId?: string;
  readonly type?: GroupType;
}

/** Request body of the create-or-update group operation. */
export interface GroupCreateContract {
  readonly properties?: GroupCreateParameters;
}

/** Parameters supplied to the update group operation. */
export interface GroupUpdateParameters {
  readonly description?: string;
  readonly displayName?: string;
  readonly externalId?: string;
  readonly type?: GroupType;
}

/** Request body of the update group operation. */
export interface GroupUpdateContract {
  readonly properties?: GroupUpdateParameters;
}

/** User state. */
export type UserState = "active" | "blocked" | "pending" | "deleted";

/** User identity details. */
export interface UserIdentityContract {
  readonly id?: string;
  readonly provider?: string;
}

/** User entity base parameters. */
export interface UserEntityBaseParameters {
  readonly identities?: readonly UserIdentityContract[];
  readonly note?: string;
  readonly state?: UserState;
}

/** User profile. */
export interface UserProfileContract extends UserEntityBaseParameters {
  readonly email?: string;
  readonly firstName?: string;
  readonly groups?: readonly GroupContractProperties[];
  readonly lastName?: string;
  readonly registrationDate?: string;
}

/** User details. */
export interface UserContract extends ResourceContract {
  readonly properties?: UserProfileContract;
}

/** Paged users list representation. */
export interface UserCollection {
  readonly value?: readonly UserContract[];
  readonly nextLink?: string;
}

/** Error field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error body contract. */
export interface ErrorBodyContract {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Error response returned by the service. */
export interface ErrorResponse {
  readonly error?: ErrorBodyContract;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value (default `2019-01-01`). */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baselineMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  /** Overrides the client `api-version` for this call. */
  readonly apiVersion?: string;
}

/** Parameters shared by every call of this service. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Parameters identifying a single group. */
export interface GroupParams extends ServiceParams {
  readonly groupId: string;
}

/** Parameters identifying a group membership. */
export interface GroupUserParams extends GroupParams {
  readonly userId: string;
}

/** OData paging and filtering parameters shared by the list operations. */
export interface ListParams {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}

/** Parameters of the `Group_ListByService` operation. */
export interface ListGroupsParams extends ServiceParams, ListParams {}

/** Parameters of the `GroupUser_List` operation. */
export interface ListGroupUsersParams extends GroupParams, ListParams {}

/** Parameters of the `Group_Delete` operation. */
export interface DeleteGroupParams extends GroupParams {
  /** ETag of the entity, or `*` for unconditional update. */
  readonly ifMatch: string;
}

/** Parameters of the `Group_Update` operation. */
export interface UpdateGroupParams extends DeleteGroupParams {
  readonly body: GroupUpdateContract;
}

/** Parameters of the `Group_CreateOrUpdate` operation. */
export interface CreateOrUpdateGroupParams extends GroupParams {
  readonly body: GroupCreateContract;
  /** ETag of the entity, required only when updating an existing group. */
  readonly ifMatch?: string;
}

/** Result of a call that carries an ETag header. */
export interface EntityTagResult {
  /** Value of the `ETag` response header, when present. */
  readonly etag: string | null;
  /** HTTP status of the response. */
  readonly status: number;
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
const DEFAULT_API_VERSION = "2019-01-01";
const SERVICE_NAME_PATTERN = /^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function segment(value: string, label: string): string {
  if (value.length === 0 || value === "." || value === ".." || /[/\\?#\s]/.test(value)) {
    throw new Error(`Invalid ${label}: ${value}`);
  }
  return encodeURIComponent(value);
}

function serviceSegment(value: string): string {
  const encoded = segment(value, "serviceName");
  if (value.length > 50 || !SERVICE_NAME_PATTERN.test(value)) {
    throw new Error(`Invalid serviceName: ${value}`);
  }
  return encoded;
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

interface RawResult {
  readonly data: unknown;
  readonly etag: string | null;
  readonly status: number;
}

/**
 * Typed client for the Azure API Management Groups API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const page = await client.listGroups({ subscriptionId, resourceGroupName, serviceName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baselineMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baselineMs = options.baselineMs ?? 50;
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

  /** Concrete path of the groups collection. */
  groupsPath(params: ServiceParams): string {
    return `${BASE}/providers/Microsoft.ApiManagement/service/{serviceName}/groups`
      .replace("{subscriptionId}", segment(params.subscriptionId, "subscriptionId"))
      .replace("{resourceGroupName}", segment(params.resourceGroupName, "resourceGroupName"))
      .replace("{serviceName}", serviceSegment(params.serviceName));
  }

  /** Concrete path of a single group. */
  groupPath(params: GroupParams): string {
    return `${this.groupsPath(params)}/${segment(params.groupId, "groupId")}`;
  }

  /** Concrete path of the users associated with a group. */
  groupUsersPath(params: GroupParams): string {
    return `${this.groupPath(params)}/users`;
  }

  /** Concrete path of a single group membership. */
  groupUserPath(params: GroupUserParams): string {
    return `${this.groupUsersPath(params)}/${segment(params.userId, "userId")}`;
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups` */
  async listGroups(params: ListGroupsParams, options: RequestOptions = {}): Promise<GroupCollection> {
    const result = await this.request("GET", this.groupsPath(params), listQuery(params), options);
    return result.data as GroupCollection;
  }

  /** `GET .../groups/{groupId}` */
  async getGroup(params: GroupParams, options: RequestOptions = {}): Promise<GroupContract> {
    const result = await this.request("GET", this.groupPath(params), {}, options);
    return result.data as GroupContract;
  }

  /** `HEAD .../groups/{groupId}` */
  async getGroupEntityTag(
    params: GroupParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    const result = await this.request("HEAD", this.groupPath(params), {}, options);
    return { etag: result.etag, status: result.status };
  }

  /** `DELETE .../groups/{groupId}` */
  async deleteGroup(params: DeleteGroupParams, options: RequestOptions = {}): Promise<void> {
    await this.request("DELETE", this.groupPath(params), {}, options, undefined, {
      "If-Match": params.ifMatch,
    });
  }

  /** `PATCH .../groups/{groupId}` */
  async updateGroup(params: UpdateGroupParams, options: RequestOptions = {}): Promise<void> {
    await this.request("PATCH", this.groupPath(params), {}, options, params.body, {
      "If-Match": params.ifMatch,
    });
  }

  /** `PUT .../groups/{groupId}` */
  async createOrUpdateGroup(
    params: CreateOrUpdateGroupParams,
    options: RequestOptions = {}
  ): Promise<GroupContract> {
    const headers: Record<string, string> = {};
    if (params.ifMatch !== undefined) {
      headers["If-Match"] = params.ifMatch;
    }
    const result = await this.request(
      "PUT",
      this.groupPath(params),
      {},
      options,
      params.body,
      headers
    );
    return result.data as GroupContract;
  }

  /** `GET .../groups/{groupId}/users` */
  async listGroupUsers(
    params: ListGroupUsersParams,
    options: RequestOptions = {}
  ): Promise<UserCollection> {
    const result = await this.request("GET", this.groupUsersPath(params), listQuery(params), options);
    return result.data as UserCollection;
  }

  /** `DELETE .../groups/{groupId}/users/{userId}` */
  async deleteGroupUser(params: GroupUserParams, options: RequestOptions = {}): Promise<void> {
    await this.request("DELETE", this.groupUserPath(params), {}, options);
  }

  /** `HEAD .../groups/{groupId}/users/{userId}` */
  async checkGroupUserExists(
    params: GroupUserParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    const result = await this.request("HEAD", this.groupUserPath(params), {}, options);
    return { etag: result.etag, status: result.status };
  }

  /** `PUT .../groups/{groupId}/users/{userId}` */
  async createGroupUser(params: GroupUserParams, options: RequestOptions = {}): Promise<UserContract> {
    const result = await this.request("PUT", this.groupUserPath(params), {}, options);
    return result.data as UserContract;
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown,
    extraHeaders: Record<string, string> = {}
  ): Promise<RawResult> {
    const url = this.buildUrl(path, { "api-version": options.apiVersion ?? this.apiVersion, ...query });
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { data: parsed, etag: response.headers.get("ETag"), status: response.status };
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
          await sleep(this.baselineMs * (attempt + 1));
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
    return this.baselineMs * (attempt + 1);
  }
}

function listQuery(params: ListParams): Record<string, QueryValue> {
  return { $filter: params.filter, $top: params.top, $skip: params.skip };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
