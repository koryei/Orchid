/**
 * Zero-dependency TypeScript SDK for the Azure API Management Groups API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2018-06-4`).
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
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups",
    operationId: "Group_ListByService",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}",
    operationId: "Group_GetEntityTag",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}",
    operationId: "Group_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}",
    operationId: "Group_CreateOrUpdate",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}",
    operationId: "Group_Update",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}",
    operationId: "Group_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}/users",
    operationId: "GroupUser_List",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}/users/{userId}",
    operationId: "GroupUser_CheckEntityExists",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}/users/{userId}",
    operationId: "GroupUser_Create",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}/users/{userId}",
    operationId: "GroupUser_Delete",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Group type discriminator. */
export type GroupType = "custom" | "system" | "external";

/** Account state of a user. */
export type UserState = "active" | "blocked" | "pending" | "deleted";

/** Group contract properties. */
export interface GroupContractProperties {
  readonly builtIn?: boolean;
  readonly description?: string;
  readonly displayName: string;
  readonly externalId?: string;
  readonly type?: GroupType;
}

/** Group contract details. */
export interface GroupContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: GroupContractProperties;
}

/** Paged group list representation. */
export interface GroupCollection {
  readonly value?: readonly GroupContract[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** User identity details. */
export interface UserIdentityContract {
  readonly id?: string;
  readonly provider?: string;
}

/** User profile properties. */
export interface UserProfileProperties {
  readonly email?: string;
  readonly firstName?: string;
  readonly groups?: readonly GroupContractProperties[];
  readonly identities?: readonly UserIdentityContract[];
  readonly lastName?: string;
  readonly note?: string;
  readonly registrationDate?: string;
  readonly state?: UserState;
}

/** User entity base parameters. */
export interface UserEntityBaseProperties {
  readonly identities?: readonly UserIdentityContract[];
  readonly note?: string;
  readonly state?: UserState;
}

/** User details contract. */
export interface UserContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: UserProfileProperties & UserEntityBaseProperties;
}

/** Paged user list representation. */
export interface UserCollection {
  readonly value?: readonly UserContract[];
  readonly nextLink?: string;
  readonly count?: number;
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

/** Error response. */
export interface ErrorResponse {
  readonly error?: ErrorBodyContract;
}

/** Normalized result for operations with no JSON payload. */
export interface OperationResult {
  readonly status: number;
  readonly etag: string | null;
}

/** Path parameters shared by every operation of this API. */
export interface ServicePathParams {
  /** The name of the resource group. */
  resourceGroupName: string;
  /** The name of the API Management service. */
  serviceName: string;
  /** Version of the API to be used with the client request. */
  apiVersion?: string;
}

/** OData paging parameters shared by list operations. */
export interface PagingParams {
  /** OData filter expression. */
  filter?: string;
  /** Number of records to return (minimum 1). */
  top?: number;
  /** Number of records to skip (minimum 0). */
  skip?: number;
}

/** Parameters accepted by {@link GroupClient.groupListByService}. */
export interface ListByServiceParams extends ServicePathParams, PagingParams {}

/** Parameters accepted by {@link GroupClient.groupUserList}. */
export interface ListGroupUsersParams extends ServicePathParams, PagingParams {
  /** Group identifier. */
  groupId: string;
}

/** Parameters accepted by operations addressing a single group. */
export interface GroupParams extends ServicePathParams {
  /** Group identifier. */
  groupId: string;
  /** ETag of the entity, required for delete and update. */
  ifMatch?: string;
}

/** Parameters accepted by operations addressing a group member. */
export interface GroupUserParams extends GroupParams {
  /** User identifier. */
  userId: string;
}

/** Group create/update request body. */
export interface GroupContractBody {
  readonly properties?: {
    readonly description?: string;
    readonly displayName?: string;
    readonly externalId?: string;
    readonly type?: GroupType;
  };
}

/** Parameters accepted by {@link GroupClient.groupUpdate}. */
export interface UpdateGroupParams extends GroupParams {
  /** ETag of the entity. */
  ifMatch: string;
  /** Update parameters. */
  body: GroupContractBody;
}

/** Parameters accepted by {@link GroupClient.groupCreateOrUpdate}. */
export interface CreateOrUpdateGroupParams extends GroupParams {
  /** Create parameters. */
  body: GroupContractBody;
}

/** Constructor options for {@link GroupClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription id used to fill `{subscriptionId}`. */
  subscriptionId?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /** Default `api-version` query value (default `2018-06-01-preview`). */
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2018-06-01-preview";
const GROUPS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups";
const GROUP_PATH = `${GROUPS_PATH}/{groupId}`;
const GROUP_USERS_PATH = `${GROUP_PATH}/users`;
const GROUP_USER_PATH = `${GROUP_USERS_PATH}/{userId}`;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function segment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

interface RequestInput {
  readonly method: string;
  readonly path: string;
  readonly query: Record<string, QueryValue>;
  readonly headers?: Record<string, string>;
  readonly body?: unknown;
  readonly options: RequestOptions;
}

/**
 * Typed client for the Azure API Management Groups API.
 *
 * @example
 * const client = new GroupClient({ subscriptionId, accessToken });
 * const page = await client.groupListByService({ resourceGroupName: "rg1", serviceName: "apimService1" });
 */
export class GroupClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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

  /** Fill `{placeholder}` segments of an OpenAPI path template. */
  resolvePath(template: string, values: Record<string, string>): string {
    return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match: string, key: string): string => {
      const value = values[key];
      return value === undefined ? match : segment(value);
    });
  }

  private serviceValues(params: ServicePathParams): Record<string, string> {
    return {
      subscriptionId: this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    };
  }

  private groupValues(params: GroupParams): Record<string, string> {
    return {
      subscriptionId: this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      groupId: params.groupId,
    };
  }

  private groupUserValues(params: GroupUserParams): Record<string, string> {
    return {
      subscriptionId: this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      groupId: params.groupId,
      userId: params.userId,
    };
  }

  private pagingQuery(params: PagingParams & ServicePathParams): Record<string, QueryValue> {
    return {
      "$filter": params.filter,
      "$top": params.top,
      "$skip": params.skip,
      "api-version": params.apiVersion ?? this.apiVersion,
    };
  }

  /**
   * `GET .../groups` (`Group_ListByService`) — lists a collection of groups
   * defined within a service instance.
   */
  async groupListByService(
    params: ListByServiceParams,
    options: RequestOptions = {}
  ): Promise<GroupCollection> {
    return this.request<GroupCollection>({
      method: "GET",
      path: this.resolvePath(GROUPS_PATH, this.serviceValues(params)),
      query: this.pagingQuery(params),
      options,
    });
  }

  /**
   * `HEAD .../groups/{groupId}` (`Group_GetEntityTag`) — gets the entity state
   * (Etag) version of the group specified by its identifier.
   */
  async groupGetEntityTag(
    params: GroupParams,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    return this.request<OperationResult>({
      method: "HEAD",
      path: this.resolvePath(GROUP_PATH, this.groupValues(params)),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /**
   * `GET .../groups/{groupId}` (`Group_Get`) — gets the details of the group
   * specified by its identifier.
   */
  async groupGet(params: GroupParams, options: RequestOptions = {}): Promise<GroupContract> {
    return this.request<GroupContract>({
      method: "GET",
      path: this.resolvePath(GROUP_PATH, this.groupValues(params)),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /**
   * `PUT .../groups/{groupId}` (`Group_CreateOrUpdate`) — creates or updates a
   * group.
   */
  async groupCreateOrUpdate(
    params: CreateOrUpdateGroupParams,
    options: RequestOptions = {}
  ): Promise<GroupContract> {
    const headers: Record<string, string> = {};
    if (params.ifMatch !== undefined) {
      headers["If-Match"] = params.ifMatch;
    }
    return this.request<GroupContract>({
      method: "PUT",
      path: this.resolvePath(GROUP_PATH, this.groupValues(params)),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      headers,
      body: params.body,
      options,
    });
  }

  /**
   * `PATCH .../groups/{groupId}` (`Group_Update`) — updates the details of the
   * group specified by its identifier.
   */
  async groupUpdate(
    params: UpdateGroupParams,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    return this.request<OperationResult>({
      method: "PATCH",
      path: this.resolvePath(GROUP_PATH, this.groupValues(params)),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      headers: { "If-Match": params.ifMatch },
      body: params.body,
      options,
    });
  }

  /**
   * `DELETE .../groups/{groupId}` (`Group_Delete`) — deletes a specific group
   * of the API Management service instance.
   */
  async groupDelete(params: GroupParams, options: RequestOptions = {}): Promise<OperationResult> {
    if (params.ifMatch === undefined) {
      throw new Error("If-Match header is required for groupDelete");
    }
    return this.request<OperationResult>({
      method: "DELETE",
      path: this.resolvePath(GROUP_PATH, this.groupValues(params)),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      headers: { "If-Match": params.ifMatch },
      options,
    });
  }

  /**
   * `GET .../groups/{groupId}/users` (`GroupUser_List`) — lists a collection of
   * user entities associated with the group.
   */
  async groupUserList(
    params: ListGroupUsersParams,
    options: RequestOptions = {}
  ): Promise<UserCollection> {
    return this.request<UserCollection>({
      method: "GET",
      path: this.resolvePath(GROUP_USERS_PATH, this.groupValues(params)),
      query: this.pagingQuery(params),
      options,
    });
  }

  /**
   * `HEAD .../groups/{groupId}/users/{userId}` (`GroupUser_CheckEntityExists`)
   * — checks that user entity specified by identifier is associated with the
   * group entity.
   */
  async groupUserCheckEntityExists(
    params: GroupUserParams,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    return this.request<OperationResult>({
      method: "HEAD",
      path: this.resolvePath(GROUP_USER_PATH, this.groupUserValues(params)),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /**
   * `PUT .../groups/{groupId}/users/{userId}` (`GroupUser_Create`) — add
   * existing user to existing group.
   */
  async groupUserCreate(
    params: GroupUserParams,
    options: RequestOptions = {}
  ): Promise<UserContract> {
    return this.request<UserContract>({
      method: "PUT",
      path: this.resolvePath(GROUP_USER_PATH, this.groupUserValues(params)),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /**
   * `DELETE .../groups/{groupId}/users/{userId}` (`GroupUser_Delete`) — remove
   * existing user from existing group.
   */
  async groupUserDelete(
    params: GroupUserParams,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    return this.request<OperationResult>({
      method: "DELETE",
      path: this.resolvePath(GROUP_USER_PATH, this.groupUserValues(params)),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  private async request<T>(input: RequestInput): Promise<T> {
    const url = this.buildUrl(input.path, input.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      input.options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        for (const [key, value] of Object.entries(input.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let body: string | undefined;
        if (input.body !== undefined) {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(input.body);
        }

        const response = await this.fetchFn(url, {
          method: input.method,
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          const payload =
            parsed === undefined
              ? { status: response.status, etag: response.headers.get("ETag") }
              : parsed;
          return payload as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${input.method} ${input.path}`,
          response.status,
          parsed
        );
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
        input.options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${input.method} ${input.path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Backwards-compatible alias of {@link GroupClient}. */
export const OrchidClient = GroupClient;
/** Instance type of {@link GroupClient}. */
export type OrchidClient = GroupClient;

/** Convenience factory mirroring `new GroupClient(options)`. */
export function createClient(options: ClientOptions = {}): GroupClient {
  return new GroupClient(options);
}
