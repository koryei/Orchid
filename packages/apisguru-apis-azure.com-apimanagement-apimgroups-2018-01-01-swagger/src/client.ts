/**
 * Zero-dependency TypeScript SDK for the Azure API Management "Groups" API
 * (`apisguru-apis-azure.com-apimanagement-apimgroups-2018-01-01-swagger`).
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
const GROUPS = `${SERVICE}/groups`;
const GROUP = `${GROUPS}/{groupId}`;
const GROUP_USERS = `${GROUP}/users`;
const GROUP_USER = `${GROUP_USERS}/{uid}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: GROUPS, operationId: "Group_ListByService" },
  { method: "DELETE", path: GROUP, operationId: "Group_Delete" },
  { method: "GET", path: GROUP, operationId: "Group_Get" },
  { method: "HEAD", path: GROUP, operationId: "Group_GetEntityTag" },
  { method: "PATCH", path: GROUP, operationId: "Group_Update" },
  { method: "PUT", path: GROUP, operationId: "Group_CreateOrUpdate" },
  { method: "GET", path: GROUP_USERS, operationId: "GroupUser_List" },
  { method: "DELETE", path: GROUP_USER, operationId: "GroupUser_Delete" },
  { method: "HEAD", path: GROUP_USER, operationId: "GroupUser_CheckEntityExists" },
  { method: "PUT", path: GROUP_USER, operationId: "GroupUser_Create" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Group type discriminator. */
export type GroupType = "custom" | "system" | "external";

/** User account state. */
export type UserState = "active" | "blocked" | "pending" | "deleted";

/** The Resource definition shared by API Management entities. */
export interface ResourceContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Group contract properties. */
export interface GroupContractProperties {
  readonly builtIn?: boolean;
  readonly description?: string;
  readonly displayName?: string;
  readonly externalId?: string;
  readonly type?: GroupType;
}

/** Contract details of a group. */
export interface GroupContract extends ResourceContract {
  readonly properties?: GroupContractProperties;
}

/** Paged group list representation. */
export interface GroupCollection {
  readonly nextLink?: string;
  readonly value?: readonly GroupContract[];
}

/** Parameters supplied to the create group operation. */
export interface GroupCreateParametersProperties {
  readonly description?: string;
  readonly displayName?: string;
  readonly externalId?: string;
  readonly type?: GroupType;
}

/** Parameters supplied to the create group operation. */
export interface GroupCreateParameters {
  readonly properties?: GroupCreateParametersProperties;
}

/** Parameters supplied to the update group operation. */
export interface GroupUpdateParametersProperties {
  readonly description?: string;
  readonly displayName?: string;
  readonly externalId?: string;
  readonly type?: GroupType;
}

/** Parameters supplied to the update group operation. */
export interface GroupUpdateParameters {
  readonly properties?: GroupUpdateParametersProperties;
}

/** Collection of groups a user belongs to. */
export interface GroupContractPropertiesRef extends GroupContractProperties {}

/** Identity details of a developer portal user. */
export interface UserIdentityContract {
  readonly id?: string;
  readonly provider?: string;
}

/** Base parameters of a developer portal user. */
export interface UserEntityBaseParameters {
  readonly identities?: readonly UserIdentityContract[];
  readonly note?: string;
  readonly state?: UserState;
}

/** Profile of a developer portal user. */
export interface UserProfileProperties extends UserEntityBaseParameters {
  readonly email?: string;
  readonly firstName?: string;
  readonly groups?: readonly GroupContractPropertiesRef[];
  readonly lastName?: string;
  readonly registrationDate?: string;
}

/** Details of a developer portal user. */
export interface UserContract extends ResourceContract {
  readonly properties?: UserProfileProperties;
}

/** Paged users list representation. */
export interface UserCollection {
  readonly nextLink?: string;
  readonly value?: readonly UserContract[];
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
  /** Default `api-version` query value (default `2018-01-01`). */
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
  baseDelayMs?: number;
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
  /** Identifier of the group. */
  readonly groupId: string;
}

/** Parameters identifying a single member of a group. */
export interface GroupUserParams extends GroupParams {
  /** Identifier of the user. */
  readonly uid: string;
}

/** Parameters of the `Group_ListByService` operation. */
export interface ListGroupsParams extends ServiceParams {
  /** OData filter expression. */
  readonly filter?: string;
  /** Number of records to return. */
  readonly top?: number;
  /** Number of records to skip. */
  readonly skip?: number;
}

/** Parameters of the `GroupUser_List` operation. */
export interface ListGroupUsersParams extends GroupParams {
  /** OData filter expression. */
  readonly filter?: string;
  /** Number of records to return. */
  readonly top?: number;
  /** Number of records to skip. */
  readonly skip?: number;
}

/** Parameters of the `Group_GetEntityTag` operation. */
export type GetGroupEntityTagParams = GroupParams;

/** Parameters of the `Group_Delete` operation. */
export interface DeleteGroupParams extends GroupParams {
  /** ETag of the entity (`*` for unconditional delete). */
  readonly ifMatch: string;
}

/** Parameters of the `Group_Update` operation. */
export interface UpdateGroupParams extends GroupParams {
  /** ETag of the entity (`*` for unconditional update). */
  readonly ifMatch: string;
  /** Update parameters. */
  readonly body: GroupUpdateParameters;
}

/** Parameters of the `Group_CreateOrUpdate` operation. */
export interface CreateOrUpdateGroupParams extends GroupParams {
  /** ETag of the entity; required only when updating. */
  readonly ifMatch?: string;
  /** Create parameters. */
  readonly body: GroupCreateParameters;
}

/** Parameters of the `GroupUser_CheckEntityExists` operation. */
export type CheckGroupUserParams = GroupUserParams;

/** Parameters of the `GroupUser_Delete` operation. */
export type DeleteGroupUserParams = GroupUserParams;

/** Parameters of the `GroupUser_Create` operation. */
export type CreateGroupUserParams = GroupUserParams;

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
const DEFAULT_API_VERSION = "2018-01-01";
const SERVICE_NAME_PATTERN = /^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/;
const ENTITY_ID_PATTERN = /^(?:[\w]+|[\w][\w-]+[\w])$/;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function segment(value: string, label: string): string {
  if (value.length === 0 || value === "." || value === ".." || /[/\\?#\s]/.test(value)) {
    throw new Error(`Invalid ${label}: ${value}`);
  }
  return encodeURIComponent(value);
}

function serviceSegment(value: string): string {
  if (value.length < 1 || value.length > 50 || !SERVICE_NAME_PATTERN.test(value)) {
    throw new Error(`Invalid serviceName: ${value}`);
  }
  return segment(value, "serviceName");
}

function entityIdSegment(value: string, label: string): string {
  if (value.length < 1 || value.length > 80 || !ENTITY_ID_PATTERN.test(value)) {
    throw new Error(`Invalid ${label}: ${value}`);
  }
  return segment(value, label);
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

/**
 * Typed client for the Azure API Management "Groups" API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const page = await client.listByService({ subscriptionId, resourceGroupName, serviceName });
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Concrete collection path for the given API Management service. */
  groupsPath(params: ServiceParams): string {
    return GROUPS.replace("{subscriptionId}", segment(params.subscriptionId, "subscriptionId"))
      .replace("{resourceGroupName}", segment(params.resourceGroupName, "resourceGroupName"))
      .replace("{serviceName}", serviceSegment(params.serviceName));
  }

  /** Concrete entity path for the given group. */
  groupPath(params: GroupParams): string {
    return `${this.groupsPath(params)}/${entityIdSegment(params.groupId, "groupId")}`;
  }

  /** Concrete collection path of the members of a group. */
  groupUsersPath(params: GroupParams): string {
    return `${this.groupPath(params)}/users`;
  }

  /** Concrete entity path of one member of a group. */
  groupUserPath(params: GroupUserParams): string {
    return `${this.groupUsersPath(params)}/${entityIdSegment(params.uid, "uid")}`;
  }

  /** `GET .../groups` */
  async listByService(
    params: ListGroupsParams,
    options: RequestOptions = {}
  ): Promise<GroupCollection> {
    return this.request<GroupCollection>(
      "GET",
      this.groupsPath(params),
      { $filter: params.filter, $top: params.top, $skip: params.skip },
      options
    );
  }

  /** `GET .../groups/{groupId}` */
  async get(params: GroupParams, options: RequestOptions = {}): Promise<GroupContract> {
    return this.request<GroupContract>("GET", this.groupPath(params), {}, options);
  }

  /** `HEAD .../groups/{groupId}` */
  async getEntityTag(params: GetGroupEntityTagParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("HEAD", this.groupPath(params), {}, options);
  }

  /** `DELETE .../groups/{groupId}` */
  async delete(params: DeleteGroupParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.groupPath(params), {}, options, undefined, {
      "If-Match": params.ifMatch,
    });
  }

  /** `PATCH .../groups/{groupId}` */
  async update(params: UpdateGroupParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("PATCH", this.groupPath(params), {}, options, params.body, {
      "If-Match": params.ifMatch,
    });
  }

  /** `PUT .../groups/{groupId}` */
  async createOrUpdate(
    params: CreateOrUpdateGroupParams,
    options: RequestOptions = {}
  ): Promise<GroupContract> {
    return this.request<GroupContract>(
      "PUT",
      this.groupPath(params),
      {},
      options,
      params.body,
      params.ifMatch === undefined ? {} : { "If-Match": params.ifMatch }
    );
  }

  /** `GET .../groups/{groupId}/users` */
  async listUsers(
    params: ListGroupUsersParams,
    options: RequestOptions = {}
  ): Promise<UserCollection> {
    return this.request<UserCollection>(
      "GET",
      this.groupUsersPath(params),
      { $filter: params.filter, $top: params.top, $skip: params.skip },
      options
    );
  }

  /** `PUT .../groups/{groupId}/users/{uid}` */
  async addUser(
    params: CreateGroupUserParams,
    options: RequestOptions = {}
  ): Promise<UserContract> {
    return this.request<UserContract>("PUT", this.groupUserPath(params), {}, options);
  }

  /** `HEAD .../groups/{groupId}/users/{uid}` */
  async checkUser(params: CheckGroupUserParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("HEAD", this.groupUserPath(params), {}, options);
  }

  /** `DELETE .../groups/{groupId}/users/{uid}` */
  async removeUser(params: DeleteGroupUserParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.groupUserPath(params), {}, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown,
    headerParams: Record<string, string> = {}
  ): Promise<T> {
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
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        for (const [key, value] of Object.entries(headerParams)) {
          headers.set(key, sanitizeHeaderValue(value));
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
