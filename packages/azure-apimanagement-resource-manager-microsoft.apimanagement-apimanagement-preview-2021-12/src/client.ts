/**
 * Zero-dependency TypeScript SDK for the Azure API Management Groups API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12`).
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_SCOPE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const GROUPS_PATH = `${SERVICE_SCOPE}/groups`;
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

/** Per-call options shared by every operation. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Envelope returned by the internal transport for every operation. */
export interface ApiResult<T> {
  readonly data: T;
  readonly status: number;
  readonly headers: Headers;
}

/** ETag header value returned by the entity-tag operations. */
export interface EntityTag {
  readonly etag: string | null;
}

/** Azure resource-manager paged collection envelope. */
export interface Page<T> {
  readonly value?: readonly T[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Properties of an API Management group. */
export interface GroupProperties {
  readonly displayName?: string;
  readonly description?: string;
  readonly type?: string;
  readonly externalId?: string;
  readonly builtIn?: boolean;
}

/** API Management group contract. */
export interface GroupContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: GroupProperties;
}

/** Paged collection of groups. */
export type GroupCollection = Page<GroupContract>;

/** Properties of an API Management user. */
export interface UserProperties {
  readonly firstName?: string;
  readonly lastName?: string;
  readonly email?: string;
  readonly registrationDate?: string;
  readonly note?: string;
}

/** API Management user contract. */
export interface UserContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: UserProperties;
}

/** Paged collection of users. */
export type UserCollection = Page<UserContract>;

/** Body used by `Group_CreateOrUpdate`. */
export interface GroupCreateParameters {
  readonly properties: {
    readonly displayName: string;
    readonly description?: string;
    readonly type?: string;
    readonly externalId?: string;
  };
}

/** Body used by `Group_Update`. */
export interface GroupUpdateParameters {
  readonly properties?: {
    readonly displayName?: string;
    readonly description?: string;
    readonly type?: string;
    readonly externalId?: string;
  };
}

/** Subscription/resource-group/service address shared by every operation. */
export interface ServiceScope {
  readonly subscriptionId?: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Address of a single group. */
export interface GroupScope extends ServiceScope {
  readonly groupId: string;
}

/** Address of a single group member. */
export interface GroupUserScope extends GroupScope {
  readonly userId: string;
}

/** OData paging and filtering options accepted by the list operations. */
export interface ListOptions {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** `api-version` query value (default `2021-12-01-preview`). */
  apiVersion?: string;
  /** Default Azure subscription id used when a call omits it. */
  subscriptionId?: string;
  /** Optional bearer token sent as `Authorization: Bearer <token>`. */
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
const DEFAULT_API_VERSION = "2021-12-01-preview";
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

/** Replace `{name}` placeholders with URL-encoded path parameter values. */
function fillPath(template: string, params: Record<string, string | undefined>): string {
  return template.replace(/\{(\w+)\}/g, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

function ifMatchHeader(ifMatch: string | undefined): Record<string, string> {
  return ifMatch === undefined || ifMatch === "" ? {} : { "If-Match": ifMatch };
}

/**
 * Typed client for the Azure API Management Groups API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "0000", token });
 * const groups = await client.groupListByService({ resourceGroupName: "rg", serviceName: "apim" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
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

  /** `GET /groups` - lists the groups of a service instance. */
  async groupListByService(
    params: ServiceScope & ListOptions,
    options: RequestOptions = {}
  ): Promise<GroupCollection> {
    const result = await this.send<GroupCollection>(
      "GET",
      GROUPS_PATH,
      this.pathParams(params),
      { "$filter": params.filter, "$top": params.top, "$skip": params.skip },
      {},
      undefined,
      options
    );
    return result.data;
  }

  /** `HEAD /groups/{groupId}` - reads the ETag of a group. */
  async groupGetEntityTag(params: GroupScope, options: RequestOptions = {}): Promise<EntityTag> {
    const result = await this.send<undefined>(
      "HEAD",
      GROUP_PATH,
      this.pathParams(params),
      {},
      {},
      undefined,
      options
    );
    return { etag: result.headers.get("ETag") };
  }

  /** `GET /groups/{groupId}` - reads one group. */
  async groupGet(params: GroupScope, options: RequestOptions = {}): Promise<GroupContract> {
    const result = await this.send<GroupContract>(
      "GET",
      GROUP_PATH,
      this.pathParams(params),
      {},
      {},
      undefined,
      options
    );
    return result.data;
  }

  /** `PUT /groups/{groupId}` - creates or replaces a group. */
  async groupCreateOrUpdate(
    params: GroupScope & { readonly body: GroupCreateParameters; readonly ifMatch?: string },
    options: RequestOptions = {}
  ): Promise<GroupContract> {
    const result = await this.send<GroupContract>(
      "PUT",
      GROUP_PATH,
      this.pathParams(params),
      {},
      ifMatchHeader(params.ifMatch),
      params.body,
      options
    );
    return result.data;
  }

  /** `PATCH /groups/{groupId}` - updates a group (requires `If-Match`). */
  async groupUpdate(
    params: GroupScope & { readonly body: GroupUpdateParameters; readonly ifMatch: string },
    options: RequestOptions = {}
  ): Promise<GroupContract> {
    const result = await this.send<GroupContract>(
      "PATCH",
      GROUP_PATH,
      this.pathParams(params),
      {},
      ifMatchHeader(params.ifMatch),
      params.body,
      options
    );
    return result.data;
  }

  /** `DELETE /groups/{groupId}` - deletes a group (requires `If-Match`). */
  async groupDelete(
    params: GroupScope & { readonly ifMatch: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send<undefined>(
      "DELETE",
      GROUP_PATH,
      this.pathParams(params),
      {},
      ifMatchHeader(params.ifMatch),
      undefined,
      options
    );
  }

  /** `GET /groups/{groupId}/users` - lists the members of a group. */
  async groupUserList(
    params: GroupScope & ListOptions,
    options: RequestOptions = {}
  ): Promise<UserCollection> {
    const result = await this.send<UserCollection>(
      "GET",
      GROUP_USERS_PATH,
      this.pathParams(params),
      { "$filter": params.filter, "$top": params.top, "$skip": params.skip },
      {},
      undefined,
      options
    );
    return result.data;
  }

  /** `HEAD /groups/{groupId}/users/{userId}` - checks group membership. */
  async groupUserCheckEntityExists(
    params: GroupUserScope,
    options: RequestOptions = {}
  ): Promise<boolean> {
    try {
      await this.send<undefined>(
        "HEAD",
        GROUP_USER_PATH,
        this.pathParams(params),
        {},
        {},
        undefined,
        options
      );
      return true;
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        return false;
      }
      throw error;
    }
  }

  /** `PUT /groups/{groupId}/users/{userId}` - adds a user to a group. */
  async groupUserCreate(params: GroupUserScope, options: RequestOptions = {}): Promise<UserContract> {
    const result = await this.send<UserContract>(
      "PUT",
      GROUP_USER_PATH,
      this.pathParams(params),
      {},
      {},
      undefined,
      options
    );
    return result.data;
  }

  /** `DELETE /groups/{groupId}/users/{userId}` - removes a user from a group. */
  async groupUserDelete(params: GroupUserScope, options: RequestOptions = {}): Promise<void> {
    await this.send<undefined>(
      "DELETE",
      GROUP_USER_PATH,
      this.pathParams(params),
      {},
      {},
      undefined,
      options
    );
  }

  private pathParams(scope: {
    readonly subscriptionId?: string;
    readonly resourceGroupName: string;
    readonly serviceName: string;
    readonly groupId?: string;
    readonly userId?: string;
  }): Record<string, string | undefined> {
    return {
      subscriptionId: scope.subscriptionId ?? this.subscriptionId,
      resourceGroupName: scope.resourceGroupName,
      serviceName: scope.serviceName,
      groupId: scope.groupId,
      userId: scope.userId,
    };
  }

  private async send<T>(
    method: string,
    template: string,
    pathParams: Record<string, string | undefined>,
    query: Record<string, QueryValue>,
    requestHeaders: Record<string, string>,
    body: unknown,
    options: RequestOptions
  ): Promise<ApiResult<T>> {
    const url = this.buildUrl(fillPath(template, pathParams), {
      "api-version": this.apiVersion,
      ...query,
    });
    let lastError: unknown;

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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        for (const [key, value] of Object.entries(requestHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        const payload = body === undefined ? undefined : JSON.stringify(body);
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
          return { data: parsed as T, status: response.status, headers: response.headers };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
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

    throw lastError instanceof Error ? lastError : new Error(`Request failed: ${method} ${template}`);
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
