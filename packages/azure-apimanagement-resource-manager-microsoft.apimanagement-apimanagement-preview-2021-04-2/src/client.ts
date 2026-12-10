/**
 * Zero-dependency TypeScript SDK for the Azure API Management Group API
 * (api-version 2021-04-01-preview).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 * No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-2.json`.
 */

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link ApiManagementClient}. */
export interface ApiManagementClientOptions {
  /** Management plane root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** API version query value, defaults to `2021-04-01-preview`. */
  apiVersion?: string;
  /** Static Azure AD bearer token. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 30000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Azure ErrorResponse body shape. */
export interface ErrorResponseBody {
  readonly code?: string;
  readonly message?: string;
}

/** Error thrown for any non-2xx response or transport failure. */
export class ApiManagementError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiManagementError";
    this.status = status;
    this.body = body;
  }
}

/** A group entity. */
export interface GroupContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly displayName?: string;
    readonly description?: string;
    readonly externalId?: string;
    readonly builtIn?: boolean;
    readonly groupType?: string;
  };
}

/** A paged group collection. */
export interface GroupCollection {
  readonly value?: readonly GroupContract[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Parameters accepted when creating or updating a group. */
export interface GroupCreateParameters {
  readonly properties: {
    readonly displayName: string;
    readonly description?: string;
    readonly externalId?: string;
    readonly type?: string;
  };
}

/** Parameters accepted when patching a group. */
export interface GroupUpdateParameters {
  readonly properties: {
    readonly displayName?: string;
    readonly description?: string;
    readonly externalId?: string;
    readonly type?: string;
  };
}

/** A user entity. */
export interface UserContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly firstName?: string;
    readonly lastName?: string;
    readonly email?: string;
    readonly registrationDate?: string;
    readonly note?: string;
  };
}

/** A paged user collection. */
export interface UserCollection {
  readonly value?: readonly UserContract[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Query options shared by the list operations. */
export interface ListQuery {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2021-04-01-preview";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof ApiManagementError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const SUBSCRIPTION = "{subscriptionId}";
const RESOURCE_GROUP = "{resourceGroupName}";
const SERVICE = "{serviceName}";
const GROUPS = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE}/groups`;
const GROUP = `${GROUPS}/{groupId}`;
const GROUP_USERS = `${GROUP}/users`;
const GROUP_USER = `${GROUP_USERS}/{userId}`;

/** Typed client for the Azure API Management Group API. */
export class ApiManagementClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ApiManagementClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const query = { "api-version": this.apiVersion, ...(opts.query ?? {}) };
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof ApiManagementError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new ApiManagementError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- Group --------------------------------------------------------------

  /** `GET .../groups` - Group_ListByService. Lists a collection of groups. */
  listGroups(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    query: ListQuery = {}
  ): Promise<GroupCollection> {
    return this.request<GroupCollection>("GET", GROUPS, {
      pathParams: { subscriptionId, resourceGroupName, serviceName },
      query: { "$filter": query.filter, "$top": query.top, "$skip": query.skip },
    });
  }

  /** `HEAD .../groups/{groupId}` - Group_GetEntityTag. Gets the ETag of a group. */
  async getGroupEntityTag(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    groupId: string
  ): Promise<void> {
    await this.request<void>("HEAD", GROUP, { pathParams: { subscriptionId, resourceGroupName, serviceName, groupId } });
  }

  /** `GET .../groups/{groupId}` - Group_Get. Gets the details of a group. */
  getGroup(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    groupId: string
  ): Promise<GroupContract> {
    return this.request<GroupContract>("GET", GROUP, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, groupId },
    });
  }

  /** `PUT .../groups/{groupId}` - Group_CreateOrUpdate. Creates or updates a group. */
  createOrUpdateGroup(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    groupId: string,
    body: GroupCreateParameters,
    ifMatch?: string
  ): Promise<GroupContract> {
    return this.request<GroupContract>("PUT", GROUP, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, groupId },
      body,
      headers: ifMatch ? { "If-Match": ifMatch } : undefined,
    });
  }

  /** `PATCH .../groups/{groupId}` - Group_Update. Updates a group. */
  updateGroup(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    groupId: string,
    body: GroupUpdateParameters,
    ifMatch: string
  ): Promise<GroupContract> {
    return this.request<GroupContract>("PATCH", GROUP, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, groupId },
      body,
      headers: { "If-Match": ifMatch },
    });
  }

  /** `DELETE .../groups/{groupId}` - Group_Delete. Deletes a group. */
  async deleteGroup(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    groupId: string,
    ifMatch: string
  ): Promise<void> {
    await this.request<void>("DELETE", GROUP, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, groupId },
      headers: { "If-Match": ifMatch },
    });
  }

  // ---- GroupUser ----------------------------------------------------------

  /** `GET .../groups/{groupId}/users` - GroupUser_List. Lists users of a group. */
  listGroupUsers(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    groupId: string,
    query: ListQuery = {}
  ): Promise<UserCollection> {
    return this.request<UserCollection>("GET", GROUP_USERS, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, groupId },
      query: { "$filter": query.filter, "$top": query.top, "$skip": query.skip },
    });
  }

  /** `HEAD .../groups/{groupId}/users/{userId}` - GroupUser_CheckEntityExists. */
  async checkGroupUserEntityExists(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    groupId: string,
    userId: string
  ): Promise<void> {
    await this.request<void>("HEAD", GROUP_USER, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, groupId, userId },
    });
  }

  /** `PUT .../groups/{groupId}/users/{userId}` - GroupUser_Create. Adds a user to a group. */
  addGroupUser(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    groupId: string,
    userId: string
  ): Promise<UserContract> {
    return this.request<UserContract>("PUT", GROUP_USER, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, groupId, userId },
    });
  }

  /** `DELETE .../groups/{groupId}/users/{userId}` - GroupUser_Delete. Removes a user from a group. */
  async removeGroupUser(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    groupId: string,
    userId: string
  ): Promise<void> {
    await this.request<void>("DELETE", GROUP_USER, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, groupId, userId },
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: GROUPS, operationId: "Group_ListByService" },
  { method: "HEAD", path: GROUP, operationId: "Group_GetEntityTag" },
  { method: "GET", path: GROUP, operationId: "Group_Get" },
  { method: "PUT", path: GROUP, operationId: "Group_CreateOrUpdate" },
  { method: "PATCH", path: GROUP, operationId: "Group_Update" },
  { method: "DELETE", path: GROUP, operationId: "Group_Delete" },
  { method: "GET", path: GROUP_USERS, operationId: "GroupUser_List" },
  { method: "HEAD", path: GROUP_USER, operationId: "GroupUser_CheckEntityExists" },
  { method: "PUT", path: GROUP_USER, operationId: "GroupUser_Create" },
  { method: "DELETE", path: GROUP_USER, operationId: "GroupUser_Delete" },
];
