/**
 * Zero-dependency TypeScript SDK for the Azure API Management Groups API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-2`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const GROUPS_PATH = `${SERVICE_PATH}/groups`;
const GROUP_PATH = `${GROUPS_PATH}/{groupId}`;
const GROUP_USERS_PATH = `${GROUP_PATH}/users`;
const GROUP_USER_PATH = `${GROUP_USERS_PATH}/{userId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: GROUPS_PATH, operationId: "Group_ListByService" },
  { method: "HEAD", path: GROUP_PATH, operationId: "Group_GetEntityTag" },
  { method: "GET", path: GROUP_PATH, operationId: "Group_Get" },
  { method: "PUT", path: GROUP_PATH, operationId: "Group_CreateOrUpdate" },
  { method: "PATCH", path: GROUP_PATH, operationId: "Group_Update" },
  { method: "DELETE", path: GROUP_PATH, operationId: "Group_Delete" },
  { method: "GET", path: GROUP_USERS_PATH, operationId: "GroupUser_List" },
  { method: "HEAD", path: GROUP_USER_PATH, operationId: "GroupUser_CheckEntityExists" },
  { method: "PUT", path: GROUP_USER_PATH, operationId: "GroupUser_Create" },
  { method: "DELETE", path: GROUP_USER_PATH, operationId: "GroupUser_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters shared by every operation of the service. */
export interface ServiceScope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Path parameters addressing a single group. */
export interface GroupScope extends ServiceScope {
  readonly groupId: string;
}

/** Path parameters addressing a single user of a group. */
export interface GroupUserScope extends GroupScope {
  readonly userId: string;
}

/** OData paging/filtering parameters accepted by the collection operations. */
export interface ListParams {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}

/** Parameters of `Group_ListByService`. */
export interface ListGroupsParams extends ServiceScope, ListParams {}

/** Parameters of `GroupUser_List`. */
export interface ListGroupUsersParams extends GroupScope, ListParams {}

/** Optimistic-concurrency header accepted by mutation operations. */
export interface ConditionalParams {
  readonly ifMatch?: string;
}

/** Properties of a group entity. */
export interface GroupContractProperties {
  readonly displayName?: string;
  readonly description?: string;
  readonly builtIn?: boolean;
  readonly type?: string;
  readonly externalId?: string;
}

/** A group entity returned by the service. */
export interface GroupContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: GroupContractProperties;
}

/** Request body of `Group_CreateOrUpdate`. */
export interface GroupCreateParameters {
  readonly properties: GroupContractProperties;
}

/** Request body of `Group_Update`. */
export interface GroupUpdateParameters {
  readonly properties?: GroupContractProperties;
}

/** An identity of a user entity. */
export interface UserIdentityContract {
  readonly provider?: string;
  readonly id?: string;
}

/** Properties of a user entity. */
export interface UserContractProperties {
  readonly firstName?: string;
  readonly lastName?: string;
  readonly email?: string;
  readonly registrationDate?: string;
  readonly state?: string;
  readonly note?: string;
  readonly identities?: readonly UserIdentityContract[];
}

/** A user entity returned by the service. */
export interface UserContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: UserContractProperties;
}

/** OData page returned by the collection operations. */
export interface PagedCollection<T> {
  readonly value?: readonly T[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Page of groups. */
export type GroupCollection = PagedCollection<GroupContract>;

/** Page of users. */
export type UserCollection = PagedCollection<UserContract>;

/** Entity tag (ETag) header value returned by `HEAD` operations. */
export interface EntityTag {
  readonly etag: string | null;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API version sent as the `api-version` query parameter. */
  apiVersion?: string;
  /** Azure Active Directory OAuth2 access token sent as a bearer credential. */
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
const DEFAULT_API_VERSION = "2023-03-01-preview";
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

function fillPath(template: string, values: Readonly<Record<string, string>>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    if (value === "." || value === ".." || value.includes("/") || value.includes("\\")) {
      throw new Error(`Invalid path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

interface SendSpec {
  readonly method: string;
  readonly pathTemplate: string;
  readonly pathParams: Readonly<Record<string, string>>;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly headers?: Readonly<Record<string, string>>;
  readonly body?: unknown;
  readonly alsoAccept?: readonly number[];
  readonly request?: RequestOptions;
}

interface RawResponse {
  readonly response: Response;
  readonly text: string;
}

/**
 * Typed client for the Azure API Management Groups API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const page = await client.listGroups({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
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
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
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

  /** `GET .../groups` — lists the groups of a service instance. */
  async listGroups(params: ListGroupsParams, options: RequestOptions = {}): Promise<GroupCollection> {
    const raw = await this.send({
      method: "GET",
      pathTemplate: GROUPS_PATH,
      pathParams: serviceScopeParams(params),
      query: listQuery(params),
      request: options,
    });
    return decode<GroupCollection>(raw);
  }

  /** `HEAD .../groups/{groupId}` — returns the entity tag of a group. */
  async getGroupEntityTag(params: GroupScope, options: RequestOptions = {}): Promise<EntityTag> {
    const raw = await this.send({
      method: "HEAD",
      pathTemplate: GROUP_PATH,
      pathParams: groupScopeParams(params),
      request: options,
    });
    return { etag: raw.response.headers.get("ETag") };
  }

  /** `GET .../groups/{groupId}` — returns the details of a group. */
  async getGroup(params: GroupScope, options: RequestOptions = {}): Promise<GroupContract> {
    const raw = await this.send({
      method: "GET",
      pathTemplate: GROUP_PATH,
      pathParams: groupScopeParams(params),
      request: options,
    });
    return decode<GroupContract>(raw);
  }

  /** `PUT .../groups/{groupId}` — creates or updates a group. */
  async createOrUpdateGroup(
    params: GroupScope & ConditionalParams & { readonly parameters: GroupCreateParameters },
    options: RequestOptions = {}
  ): Promise<GroupContract> {
    const raw = await this.send({
      method: "PUT",
      pathTemplate: GROUP_PATH,
      pathParams: groupScopeParams(params),
      headers: ifMatchHeader(params.ifMatch),
      body: params.parameters,
      request: options,
    });
    return decode<GroupContract>(raw);
  }

  /** `PATCH .../groups/{groupId}` — updates the details of a group. */
  async updateGroup(
    params: GroupScope & { readonly ifMatch: string; readonly parameters: GroupUpdateParameters },
    options: RequestOptions = {}
  ): Promise<GroupContract> {
    const raw = await this.send({
      method: "PATCH",
      pathTemplate: GROUP_PATH,
      pathParams: groupScopeParams(params),
      headers: { "If-Match": sanitizeHeaderValue(params.ifMatch) },
      body: params.parameters,
      request: options,
    });
    return decode<GroupContract>(raw);
  }

  /** `DELETE .../groups/{groupId}` — deletes a group. */
  async deleteGroup(params: GroupScope & { readonly ifMatch: string }, options: RequestOptions = {}): Promise<void> {
    await this.send({
      method: "DELETE",
      pathTemplate: GROUP_PATH,
      pathParams: groupScopeParams(params),
      headers: { "If-Match": sanitizeHeaderValue(params.ifMatch) },
      request: options,
    });
  }

  /** `GET .../groups/{groupId}/users` — lists the users of a group. */
  async listGroupUsers(params: ListGroupUsersParams, options: RequestOptions = {}): Promise<UserCollection> {
    const raw = await this.send({
      method: "GET",
      pathTemplate: GROUP_USERS_PATH,
      pathParams: groupScopeParams(params),
      query: listQuery(params),
      request: options,
    });
    return decode<UserCollection>(raw);
  }

  /** `HEAD .../groups/{groupId}/users/{userId}` — checks the user membership. */
  async checkGroupUserExists(params: GroupUserScope, options: RequestOptions = {}): Promise<boolean> {
    const raw = await this.send({
      method: "HEAD",
      pathTemplate: GROUP_USER_PATH,
      pathParams: groupUserScopeParams(params),
      alsoAccept: [404],
      request: options,
    });
    return raw.response.status !== 404;
  }

  /** `PUT .../groups/{groupId}/users/{userId}` — adds a user to a group. */
  async addGroupUser(params: GroupUserScope, options: RequestOptions = {}): Promise<UserContract> {
    const raw = await this.send({
      method: "PUT",
      pathTemplate: GROUP_USER_PATH,
      pathParams: groupUserScopeParams(params),
      request: options,
    });
    return decode<UserContract>(raw);
  }

  /** `DELETE .../groups/{groupId}/users/{userId}` — removes a user from a group. */
  async removeGroupUser(params: GroupUserScope, options: RequestOptions = {}): Promise<void> {
    await this.send({
      method: "DELETE",
      pathTemplate: GROUP_USER_PATH,
      pathParams: groupUserScopeParams(params),
      request: options,
    });
  }

  private async send(spec: SendSpec): Promise<RawResponse> {
    const query: Record<string, QueryValue> = { ...spec.query, "api-version": this.apiVersion };
    const url = this.buildUrl(fillPath(spec.pathTemplate, spec.pathParams), query);
    const alsoAccept = spec.alsoAccept ?? [];
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      spec.request?.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(spec.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        headers.set("Accept", "application/json");

        const init: RequestInit = { method: spec.method, headers, signal: controller.signal };
        if (spec.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(spec.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();

        if (response.ok || alsoAccept.includes(response.status)) {
          return { response, text };
        }
        const parsed = parseBody(text, false);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${spec.method} ${spec.pathTemplate}`, response.status, parsed);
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
        spec.request?.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${spec.method} ${spec.pathTemplate}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

function decode<T>(raw: RawResponse): T {
  return parseBody(raw.text, true) as T;
}

function serviceScopeParams(scope: ServiceScope): Record<string, string> {
  return {
    subscriptionId: scope.subscriptionId,
    resourceGroupName: scope.resourceGroupName,
    serviceName: scope.serviceName,
  };
}

function groupScopeParams(scope: GroupScope): Record<string, string> {
  return { ...serviceScopeParams(scope), groupId: scope.groupId };
}

function groupUserScopeParams(scope: GroupUserScope): Record<string, string> {
  return { ...groupScopeParams(scope), userId: scope.userId };
}

function listQuery(params: ListParams): Record<string, QueryValue> {
  return { $filter: params.filter, $top: params.top, $skip: params.skip };
}

function ifMatchHeader(ifMatch: string | undefined): Record<string, string> {
  return ifMatch === undefined ? {} : { "If-Match": sanitizeHeaderValue(ifMatch) };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
