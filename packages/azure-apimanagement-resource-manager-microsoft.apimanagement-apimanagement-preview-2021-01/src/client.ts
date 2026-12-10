/**
 * Zero-dependency TypeScript SDK for the Azure API Management resource manager
 * API (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01`).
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
const GROUP_PATH = `${SERVICE_PATH}/groups/{groupId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${SERVICE_PATH}/groups`, operationId: "Group_ListByService" },
  { method: "HEAD", path: GROUP_PATH, operationId: "Group_GetEntityTag" },
  { method: "GET", path: GROUP_PATH, operationId: "Group_Get" },
  { method: "PUT", path: GROUP_PATH, operationId: "Group_CreateOrUpdate" },
  { method: "PATCH", path: GROUP_PATH, operationId: "Group_Update" },
  { method: "DELETE", path: GROUP_PATH, operationId: "Group_Delete" },
  { method: "GET", path: `${GROUP_PATH}/users`, operationId: "GroupUser_List" },
  { method: "HEAD", path: `${GROUP_PATH}/users/{userId}`, operationId: "GroupUser_CheckEntityExists" },
  { method: "PUT", path: `${GROUP_PATH}/users/{userId}`, operationId: "GroupUser_Create" },
  { method: "DELETE", path: `${GROUP_PATH}/users/{userId}`, operationId: "GroupUser_Delete" },
];

/** Query parameter value accepted by the SDK. */
export type QueryValue = string | number | boolean | null | undefined;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** API version every request is bound to. */
export const API_VERSION = "2021-01-01-preview";

/** Default API root taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure AD bearer token sent as `Authorization: Bearer <token>`. */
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

/** Subscription / resource group / service coordinates shared by every operation. */
export interface ServiceScope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Service coordinates plus a group identifier. */
export interface GroupScope extends ServiceScope {
  readonly groupId: string;
}

/** Group coordinates plus a user identifier. */
export interface GroupUserScope extends GroupScope {
  readonly userId: string;
}

/** Pagination and OData filter options for list operations. */
export interface ListOptions {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}

/** Properties of a {@link GroupContract}. */
export interface GroupProperties {
  readonly displayName?: string;
  readonly description?: string;
  readonly type?: string;
  readonly externalId?: string;
  readonly builtIn?: boolean;
}

/** Group payload returned by the service. */
export interface GroupContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: GroupProperties;
}

/** Paged collection of groups. */
export interface GroupCollection {
  readonly value?: readonly GroupContract[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Properties of a {@link UserContract}. */
export interface UserProperties {
  readonly firstName?: string;
  readonly lastName?: string;
  readonly email?: string;
  readonly registrationDate?: string;
  readonly note?: string;
}

/** User payload returned by the service. */
export interface UserContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: UserProperties;
}

/** Paged collection of users. */
export interface UserCollection {
  readonly value?: readonly UserContract[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Body accepted by `Group_CreateOrUpdate`. */
export interface GroupCreateParameters {
  readonly properties: {
    readonly displayName: string;
    readonly description?: string;
    readonly type?: string;
    readonly externalId?: string;
  };
}

/** Body accepted by `Group_Update`. */
export interface GroupUpdateParameters {
  readonly properties: {
    readonly displayName?: string;
    readonly description?: string;
    readonly externalId?: string;
  };
}

/** Entity tag returned by the `HEAD` operations. */
export interface EntityTag {
  readonly etag: string | null;
}

/** Raw response envelope produced by the transport layer. */
interface RawResponse {
  readonly status: number;
  readonly etag: string | null;
  readonly body: unknown;
}

/** Options accepted by the private transport method. */
interface SendOptions {
  readonly body?: unknown;
  readonly ifMatch?: string;
  readonly signal?: AbortSignal;
}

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

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = params[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function scopeParams(scope: ServiceScope): Record<string, string> {
  return {
    subscriptionId: scope.subscriptionId,
    resourceGroupName: scope.resourceGroupName,
    serviceName: scope.serviceName,
  };
}

function groupParams(scope: GroupScope): Record<string, string> {
  return { ...scopeParams(scope), groupId: scope.groupId };
}

function groupUserParams(scope: GroupUserScope): Record<string, string> {
  return { ...groupParams(scope), userId: scope.userId };
}

/**
 * Typed client for the Azure API Management resource manager API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const groups = await client.listGroups({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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
    if (path.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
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

  /** `GET .../groups` — lists a collection of groups defined within a service instance. */
  async listGroups(
    scope: ServiceScope,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<GroupCollection> {
    const path = fillPath(`${SERVICE_PATH}/groups`, scopeParams(scope));
    const res = await this.send("GET", path, this.listQuery(list), { signal: options.signal });
    return (res.body ?? {}) as GroupCollection;
  }

  /** `HEAD .../groups/{groupId}` — gets the entity state (Etag) version of a group. */
  async getGroupEntityTag(scope: GroupScope, options: RequestOptions = {}): Promise<EntityTag> {
    const path = fillPath(GROUP_PATH, groupParams(scope));
    const res = await this.send("HEAD", path, {}, { signal: options.signal });
    return { etag: res.etag };
  }

  /** `GET .../groups/{groupId}` — gets the details of a group. */
  async getGroup(scope: GroupScope, options: RequestOptions = {}): Promise<GroupContract> {
    const path = fillPath(GROUP_PATH, groupParams(scope));
    const res = await this.send("GET", path, {}, { signal: options.signal });
    return (res.body ?? {}) as GroupContract;
  }

  /** `PUT .../groups/{groupId}` — creates or updates a group. */
  async createOrUpdateGroup(
    scope: GroupScope,
    body: GroupCreateParameters,
    ifMatch?: string,
    options: RequestOptions = {}
  ): Promise<GroupContract> {
    const path = fillPath(GROUP_PATH, groupParams(scope));
    const res = await this.send("PUT", path, {}, { body, ifMatch, signal: options.signal });
    return (res.body ?? {}) as GroupContract;
  }

  /** `PATCH .../groups/{groupId}` — updates the details of a group. */
  async updateGroup(
    scope: GroupScope,
    body: GroupUpdateParameters,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<GroupContract> {
    const path = fillPath(GROUP_PATH, groupParams(scope));
    const res = await this.send("PATCH", path, {}, { body, ifMatch, signal: options.signal });
    return (res.body ?? {}) as GroupContract;
  }

  /** `DELETE .../groups/{groupId}` — deletes a specific group. */
  async deleteGroup(scope: GroupScope, ifMatch: string, options: RequestOptions = {}): Promise<void> {
    const path = fillPath(GROUP_PATH, groupParams(scope));
    await this.send("DELETE", path, {}, { ifMatch, signal: options.signal });
  }

  /** `GET .../groups/{groupId}/users` — lists users associated with a group. */
  async listGroupUsers(
    scope: GroupScope,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<UserCollection> {
    const path = fillPath(`${GROUP_PATH}/users`, groupParams(scope));
    const res = await this.send("GET", path, this.listQuery(list), { signal: options.signal });
    return (res.body ?? {}) as UserCollection;
  }

  /** `HEAD .../groups/{groupId}/users/{userId}` — checks that a user is associated with a group. */
  async checkGroupUserExists(scope: GroupUserScope, options: RequestOptions = {}): Promise<EntityTag> {
    const path = fillPath(`${GROUP_PATH}/users/{userId}`, groupUserParams(scope));
    const res = await this.send("HEAD", path, {}, { signal: options.signal });
    return { etag: res.etag };
  }

  /** `PUT .../groups/{groupId}/users/{userId}` — adds an existing user to a group. */
  async addGroupUser(scope: GroupUserScope, options: RequestOptions = {}): Promise<UserContract> {
    const path = fillPath(`${GROUP_PATH}/users/{userId}`, groupUserParams(scope));
    const res = await this.send("PUT", path, {}, { signal: options.signal });
    return (res.body ?? {}) as UserContract;
  }

  /** `DELETE .../groups/{groupId}/users/{userId}` — removes a user from a group. */
  async removeGroupUser(scope: GroupUserScope, options: RequestOptions = {}): Promise<void> {
    const path = fillPath(`${GROUP_PATH}/users/{userId}`, groupUserParams(scope));
    await this.send("DELETE", path, {}, { signal: options.signal });
  }

  private listQuery(list: ListOptions): Record<string, QueryValue> {
    return { "$filter": list.filter, "$top": list.top, "$skip": list.skip };
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: SendOptions = {}
  ): Promise<RawResponse> {
    const url = this.buildUrl(path, { ...query, "api-version": API_VERSION });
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        if (options.ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(options.ifMatch));
        }
        let payload: string | undefined;
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(options.body);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return { status: response.status, etag: response.headers.get("ETag"), body: parsed };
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
