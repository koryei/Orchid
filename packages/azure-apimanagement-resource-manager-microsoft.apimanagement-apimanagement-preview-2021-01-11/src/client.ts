/**
 * Zero-dependency TypeScript SDK for the Azure API Management User API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01-11`).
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
const USER_PATH = `${SERVICE_PATH}/users/{userId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${SERVICE_PATH}/users`, operationId: "User_ListByService" },
  { method: "HEAD", path: USER_PATH, operationId: "User_GetEntityTag" },
  { method: "GET", path: USER_PATH, operationId: "User_Get" },
  { method: "PUT", path: USER_PATH, operationId: "User_CreateOrUpdate" },
  { method: "PATCH", path: USER_PATH, operationId: "User_Update" },
  { method: "DELETE", path: USER_PATH, operationId: "User_Delete" },
  { method: "POST", path: `${USER_PATH}/generateSsoUrl`, operationId: "User_GenerateSsoUrl" },
  { method: "GET", path: `${USER_PATH}/groups`, operationId: "UserGroup_List" },
  { method: "GET", path: `${USER_PATH}/subscriptions`, operationId: "UserSubscription_List" },
  { method: "GET", path: `${USER_PATH}/subscriptions/{sid}`, operationId: "UserSubscription_Get" },
  { method: "GET", path: `${USER_PATH}/identities`, operationId: "UserIdentities_List" },
  { method: "POST", path: `${USER_PATH}/token`, operationId: "User_GetSharedAccessToken" },
  { method: "POST", path: `${USER_PATH}/confirmations/password/send`, operationId: "UserConfirmationPassword_Send" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON request payload. */
export type JsonBody = Record<string, unknown>;

/** Application that calls the API (`appType` query parameter). */
export type AppType = "portal" | "developerPortal";

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value (default `2021-01-01-preview`). */
  apiVersion?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Optional OAuth2 bearer token sent as `Authorization`. */
  bearerToken?: string;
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
  ifMatch?: string;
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

/** Common Azure resource envelope. */
export interface ApiResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: Record<string, unknown>;
}

/** A collection page returned by Azure list operations. */
export interface Paged<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
  readonly count?: number;
}

export type UserContract = ApiResource;
export type GroupContract = ApiResource;
export type SubscriptionContract = ApiResource;

/** Result of `POST .../users/{userId}/generateSsoUrl`. */
export interface GenerateSsoUrlResult {
  readonly value?: string;
}

/** Result of `POST .../users/{userId}/token`. */
export interface UserTokenResult {
  readonly value?: string;
}

/** One external identity linked to a user. */
export interface UserIdentity {
  readonly id?: string;
  readonly provider?: string;
}

/** Collection returned by `GET .../users/{userId}/identities`. */
export interface UserIdentityCollection {
  readonly value?: readonly UserIdentity[];
  readonly nextLink?: string;
}

/** Path parameters identifying an API Management service. */
export interface ServiceScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Path parameters identifying a user of a service. */
export interface UserScope extends ServiceScope {
  userId: string;
}

/** Path parameters identifying a subscription of a user. */
export interface SubscriptionScope extends UserScope {
  sid: string;
}

/** Query parameters of `GET .../users`. */
export interface ListUsersQuery {
  filter?: string;
  top?: number;
  skip?: number;
  expandGroups?: boolean;
}

/** Query parameters of `GET .../users/{userId}/groups`. */
export interface ListUserGroupsQuery {
  filter?: string;
  top?: number;
  skip?: number;
}

/** Query parameters of `GET .../users/{userId}/subscriptions`. */
export interface ListUserSubscriptionsQuery {
  filter?: string;
  top?: number;
  skip?: number;
}

/** Query parameters of `PUT .../users/{userId}`. */
export interface CreateOrUpdateUserQuery {
  notify?: boolean;
}

/** Query parameters of `DELETE .../users/{userId}`. */
export interface DeleteUserQuery {
  ifMatch: string;
  deleteSubscriptions?: boolean;
  notify?: boolean;
  appType?: AppType;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2021-01-01-preview";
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

function fillPath(template: string, vars: Record<string, string>): string {
  return template.replace(/\{([^{}]+)\}/g, (_match: string, name: string): string => {
    const value = vars[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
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

function serviceVars(scope: ServiceScope): Record<string, string> {
  return {
    subscriptionId: scope.subscriptionId,
    resourceGroupName: scope.resourceGroupName,
    serviceName: scope.serviceName,
  };
}

function userVars(scope: UserScope): Record<string, string> {
  return { ...serviceVars(scope), userId: scope.userId };
}

/**
 * Typed client for the Azure API Management User API.
 *
 * @example
 * const client = new OrchidClient({ bearerToken: process.env.AZURE_TOKEN });
 * const users = await client.listUsers({
 *   subscriptionId: "0000",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly bearerToken: string | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.bearerToken = options.bearerToken;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../service/{serviceName}/users` — list registered users. */
  async listUsers(
    scope: ServiceScope,
    query: ListUsersQuery = {},
    options: RequestOptions = {}
  ): Promise<Paged<UserContract>> {
    return this.request("GET", `${SERVICE_PATH}/users`, serviceVars(scope), {
      $filter: query.filter,
      $top: query.top,
      $skip: query.skip,
      expandGroups: query.expandGroups,
    }, undefined, options);
  }

  /** `HEAD .../users/{userId}` — etag of a user, or null when absent. */
  async getUserEntityTag(scope: UserScope, options: RequestOptions = {}): Promise<string | null> {
    return this.request("HEAD", USER_PATH, userVars(scope), {}, undefined, options);
  }

  /** `GET .../users/{userId}` — user details. */
  async getUser(scope: UserScope, options: RequestOptions = {}): Promise<UserContract> {
    return this.request("GET", USER_PATH, userVars(scope), {}, undefined, options);
  }

  /** `PUT .../users/{userId}` — create or update a user. */
  async createOrUpdateUser(
    scope: UserScope,
    body: JsonBody,
    query: CreateOrUpdateUserQuery = {},
    options: RequestOptions = {}
  ): Promise<UserContract> {
    return this.request("PUT", USER_PATH, userVars(scope), { notify: query.notify }, body, options);
  }

  /** `PATCH .../users/{userId}` — update a user (requires `If-Match`). */
  async updateUser(
    scope: UserScope,
    body: JsonBody,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<UserContract> {
    return this.request("PATCH", USER_PATH, userVars(scope), {}, body, { ...options, ifMatch });
  }

  /** `DELETE .../users/{userId}` — delete a user (requires `If-Match`). */
  async deleteUser(
    scope: UserScope,
    query: DeleteUserQuery,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request("DELETE", USER_PATH, userVars(scope), {
      deleteSubscriptions: query.deleteSubscriptions,
      notify: query.notify,
      appType: query.appType,
    }, undefined, { ...options, ifMatch: query.ifMatch });
  }

  /** `POST .../users/{userId}/generateSsoUrl` — single sign-on URL. */
  async generateSsoUrl(scope: UserScope, options: RequestOptions = {}): Promise<GenerateSsoUrlResult> {
    return this.request("POST", `${USER_PATH}/generateSsoUrl`, userVars(scope), {}, undefined, options);
  }

  /** `GET .../users/{userId}/groups` — groups of a user. */
  async listUserGroups(
    scope: UserScope,
    query: ListUserGroupsQuery = {},
    options: RequestOptions = {}
  ): Promise<Paged<GroupContract>> {
    return this.request("GET", `${USER_PATH}/groups`, userVars(scope), {
      $filter: query.filter,
      $top: query.top,
      $skip: query.skip,
    }, undefined, options);
  }

  /** `GET .../users/{userId}/subscriptions` — subscriptions of a user. */
  async listUserSubscriptions(
    scope: UserScope,
    query: ListUserSubscriptionsQuery = {},
    options: RequestOptions = {}
  ): Promise<Paged<SubscriptionContract>> {
    return this.request("GET", `${USER_PATH}/subscriptions`, userVars(scope), {
      $filter: query.filter,
      $top: query.top,
      $skip: query.skip,
    }, undefined, options);
  }

  /** `GET .../users/{userId}/subscriptions/{sid}` — one subscription. */
  async getUserSubscription(
    scope: SubscriptionScope,
    options: RequestOptions = {}
  ): Promise<SubscriptionContract> {
    return this.request("GET", `${USER_PATH}/subscriptions/{sid}`, { ...userVars(scope), sid: scope.sid }, {}, undefined, options);
  }

  /** `GET .../users/{userId}/identities` — identities of a user. */
  async listUserIdentities(
    scope: UserScope,
    options: RequestOptions = {}
  ): Promise<UserIdentityCollection> {
    return this.request("GET", `${USER_PATH}/identities`, userVars(scope), {}, undefined, options);
  }

  /** `POST .../users/{userId}/token` — shared access authorization token. */
  async getSharedAccessToken(
    scope: UserScope,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<UserTokenResult> {
    return this.request("POST", `${USER_PATH}/token`, userVars(scope), {}, body, options);
  }

  /** `POST .../users/{userId}/confirmations/password/send` — send confirmation. */
  async sendUserConfirmationPassword(
    scope: UserScope,
    appType?: AppType,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request("POST", `${USER_PATH}/confirmations/password/send`, userVars(scope), {
      appType,
    }, undefined, options);
  }

  private async request<T>(
    method: string,
    template: string,
    vars: Record<string, string>,
    query: Record<string, QueryValue>,
    body: JsonBody | undefined,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(template, vars);
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
        if (this.bearerToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.bearerToken)}`);
        }
        if (options.ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(options.ifMatch));
        }
        headers.set("Accept", "application/json");
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);

        if (method === "HEAD") {
          if (!response.ok) {
            throw new ApiError(`HTTP ${response.status} for HEAD ${path}`, response.status, undefined);
          }
          return (response.headers.get("ETag") ?? null) as unknown as T;
        }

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
