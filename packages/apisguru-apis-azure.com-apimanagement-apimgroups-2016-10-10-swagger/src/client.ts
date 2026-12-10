/**
 * Zero-dependency TypeScript SDK for the Azure API Management Groups REST API
 * (`apisguru-apis-azure.com-apimanagement-apimgroups-2016-10-10-swagger`).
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
    operationId: "Groups_ListByService",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}",
    operationId: "Groups_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}",
    operationId: "Groups_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}",
    operationId: "Groups_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}",
    operationId: "Groups_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}/users",
    operationId: "GroupUsers_ListByGroups",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}/users/{uid}",
    operationId: "GroupUsers_Delete",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}/users/{uid}",
    operationId: "GroupUsers_Create",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Group type as reported by the service. */
export type GroupType = "Custom" | "System" | "External";

/** User state as reported by the service. */
export type UserState = "Active" | "Blocked";

/** Developer group entity. */
export interface GroupContract {
  readonly builtIn?: boolean;
  readonly description?: string;
  readonly externalId?: string;
  readonly id?: string;
  readonly name: string;
  readonly type?: GroupType;
}

/** Parameters supplied to the Create Group operation. */
export interface GroupCreateParameters {
  readonly description?: string;
  readonly externalId?: string;
  readonly name: string;
  readonly type?: GroupType;
}

/** Parameters supplied to the Update Group operation. */
export interface GroupUpdateParameters {
  readonly description?: string;
  readonly externalId?: string;
  readonly name?: string;
  readonly type?: GroupType;
}

/** Paged Group list representation. */
export interface GroupCollection {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly GroupContract[];
}

/** One identity provider entry of a user profile. */
export interface UserIdentityContract {
  readonly id?: string;
  readonly provider?: string;
}

/** User profile as returned by the group users collection. */
export interface UserContract {
  readonly email?: string;
  readonly firstName?: string;
  readonly id?: string;
  readonly identities?: readonly UserIdentityContract[];
  readonly lastName?: string;
  readonly note?: string;
  readonly registrationDate?: string;
  readonly state?: UserState;
}

/** Paged Users list representation. */
export interface UserCollection {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly UserContract[];
}

/** Property-level error contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error body contract. */
export interface ErrorResponse {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Path parameters shared by every operation. */
export interface ServicePathParams {
  /** Subscription id; falls back to the client-level `subscriptionId` when omitted. */
  subscriptionId?: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Path parameters of the operations bound to a single group. */
export interface GroupPathParams extends ServicePathParams {
  groupId: string;
}

/** Path parameters of the operations bound to one group member. */
export interface GroupUserPathParams extends GroupPathParams {
  uid: string;
}

/** OData paging parameters shared by the list operations. */
export interface ListParams extends ServicePathParams {
  filter?: string;
  top?: number;
  skip?: number;
}

/** Parameters of the group list operation. */
export type GroupListParams = ListParams;

/** Parameters of the group member list operation. */
export type GroupUsersListParams = ListParams;

/** Parameters of the group read/delete operations. */
export interface GroupIdParams extends GroupPathParams {
  /** Entity state (Etag) version; `*` applies the operation unconditionally. */
  ifMatch?: string;
}

/** Parameters of the group update operation. */
export interface GroupUpdateParams extends GroupPathParams {
  body: GroupUpdateParameters;
  /** Entity state (Etag) version; `*` applies the operation unconditionally. */
  ifMatch: string;
}

/** Parameters of the group create/update operation. */
export interface GroupUpsertParams extends GroupPathParams {
  body: GroupCreateParameters;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default subscription id used when a call omits it. */
  subscriptionId?: string;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** Default `api-version` query parameter value. */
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
const DEFAULT_API_VERSION = "2016-10-10";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const SERVICE_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const GROUPS_PATH = `${SERVICE_PREFIX}/groups`;
const GROUP_ITEM_PATH = `${SERVICE_PREFIX}/groups/{groupId}`;
const GROUP_USERS_PATH = `${SERVICE_PREFIX}/groups/{groupId}/users`;
const GROUP_USER_ITEM_PATH = `${SERVICE_PREFIX}/groups/{groupId}/users/{uid}`;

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
 * Typed client for the Azure API Management Groups REST API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "subid", accessToken: token });
 * const groups = await client.groupsList({ resourceGroupName: "rg1", serviceName: "apim1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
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

  /** Expand `{param}` placeholders of an endpoint path. */
  expandPath(template: string, params: Record<string, string>): string {
    return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = params[key];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
  }

  /** `GET .../groups` — lists a collection of groups in the service instance. */
  async groupsList(params: GroupListParams, options: RequestOptions = {}): Promise<GroupCollection> {
    return this.request<GroupCollection>(
      "GET",
      GROUPS_PATH,
      this.servicePath(params),
      { $filter: params.filter, $top: params.top, $skip: params.skip },
      undefined,
      options
    );
  }

  /** `GET .../groups/{groupId}` — gets one group by identifier. */
  async groupGet(params: GroupIdParams, options: RequestOptions = {}): Promise<GroupContract> {
    return this.request<GroupContract>(
      "GET",
      GROUP_ITEM_PATH,
      this.groupPath(params),
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../groups/{groupId}` — deletes the specified group. */
  async groupDelete(params: GroupIdParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      GROUP_ITEM_PATH,
      this.groupPath(params),
      {},
      undefined,
      options,
      params.ifMatch === undefined ? {} : { "If-Match": params.ifMatch }
    );
  }

  /** `PATCH .../groups/{groupId}` — updates the specified group. */
  async groupUpdate(params: GroupUpdateParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "PATCH",
      GROUP_ITEM_PATH,
      this.groupPath(params),
      {},
      params.body,
      options,
      { "If-Match": params.ifMatch }
    );
  }

  /** `PUT .../groups/{groupId}` — creates or updates a group. */
  async groupCreateOrUpdate(
    params: GroupUpsertParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "PUT",
      GROUP_ITEM_PATH,
      this.groupPath(params),
      {},
      params.body,
      options
    );
  }

  /** `GET .../groups/{groupId}/users` — lists the members of a group. */
  async groupUsersList(
    params: GroupUsersListParams & { groupId: string },
    options: RequestOptions = {}
  ): Promise<UserCollection> {
    return this.request<UserCollection>(
      "GET",
      GROUP_USERS_PATH,
      this.groupPath(params),
      { $filter: params.filter, $top: params.top, $skip: params.skip },
      undefined,
      options
    );
  }

  /** `DELETE .../groups/{groupId}/users/{uid}` — removes a user from a group. */
  async groupUserDelete(params: GroupUserPathParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      GROUP_USER_ITEM_PATH,
      { ...this.groupPath(params), uid: params.uid },
      {},
      undefined,
      options
    );
  }

  /** `PUT .../groups/{groupId}/users/{uid}` — adds a user to a group. */
  async groupUserCreate(params: GroupUserPathParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "PUT",
      GROUP_USER_ITEM_PATH,
      { ...this.groupPath(params), uid: params.uid },
      {},
      undefined,
      options
    );
  }

  private servicePath(params: ServicePathParams): Record<string, string> {
    const subscriptionId = params.subscriptionId ?? this.subscriptionId;
    if (subscriptionId === undefined || subscriptionId.length === 0) {
      throw new Error("Missing path parameter: subscriptionId");
    }
    return {
      subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    };
  }

  private groupPath(params: GroupPathParams): Record<string, string> {
    return { ...this.servicePath(params), groupId: params.groupId };
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    extraHeaders: Record<string, string> = {}
  ): Promise<T> {
    const path = this.expandPath(template, pathParams);
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...query });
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = JSON.stringify(body);
          if (!headers.has("Content-Type")) {
            headers.set("Content-Type", "application/json");
          }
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
