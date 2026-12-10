/**
 * Zero-dependency TypeScript SDK for the Azure API Management `User` resource
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2019-12-11`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const USERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: USERS_PATH, operationId: "User_ListByService" },
  { method: "HEAD", path: `${USERS_PATH}/{userId}`, operationId: "User_GetEntityTag" },
  { method: "GET", path: `${USERS_PATH}/{userId}`, operationId: "User_Get" },
  { method: "PUT", path: `${USERS_PATH}/{userId}`, operationId: "User_CreateOrUpdate" },
  { method: "PATCH", path: `${USERS_PATH}/{userId}`, operationId: "User_Update" },
  { method: "DELETE", path: `${USERS_PATH}/{userId}`, operationId: "User_Delete" },
  { method: "POST", path: `${USERS_PATH}/{userId}/generateSsoUrl`, operationId: "User_GenerateSsoUrl" },
  { method: "GET", path: `${USERS_PATH}/{userId}/groups`, operationId: "UserGroup_List" },
  { method: "GET", path: `${USERS_PATH}/{userId}/subscriptions`, operationId: "UserSubscription_List" },
  { method: "GET", path: `${USERS_PATH}/{userId}/identities`, operationId: "UserIdentities_List" },
  { method: "POST", path: `${USERS_PATH}/{userId}/token`, operationId: "User_GetSharedAccessToken" },
  {
    method: "POST",
    path: `${USERS_PATH}/{userId}/confirmations/password/send`,
    operationId: "UserConfirmationPassword_Send",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Azure resource identity shared by every operation of this document. */
export interface Scope {
  readonly subscriptionId?: string;
  readonly resourceGroupName?: string;
  readonly serviceName?: string;
}

/** Per-call resource identifiers (fall back to the client-level defaults). */
export interface CallScope extends Scope {
  readonly userId?: string;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly etag?: string;
  readonly headers?: Readonly<Record<string, string>>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions extends Scope {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure API version query parameter (default `2019-12-01-preview`). */
  apiVersion?: string;
  /** Bearer token sent as `Authorization` when no `Authorization` header is supplied. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** A single identity linked to a user. */
export interface UserIdentityContract {
  readonly provider?: string;
  readonly id?: string;
}

/** Group reference returned inside user payloads. */
export interface GroupContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: Record<string, unknown>;
}

/** Subscription reference returned inside user payloads. */
export interface SubscriptionContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: Record<string, unknown>;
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
  readonly groups?: readonly GroupContract[];
}

/** User entity returned by the management API. */
export interface UserContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: UserContractProperties;
}

/** OData-style page of results. */
export interface Collection<T> {
  readonly value?: readonly T[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Body accepted by `User_CreateOrUpdate`. */
export interface UserCreateParameters {
  readonly properties?: UserContractProperties & { readonly password?: string };
}

/** Body accepted by `User_Update`. */
export interface UserUpdateParameters {
  readonly properties?: UserContractProperties & { readonly password?: string };
}

/** Result of `User_GenerateSsoUrl`. */
export interface GenerateSsoUrlResult {
  readonly value?: string;
}

/** Body accepted by `User_GetSharedAccessToken`. */
export interface UserTokenParameters {
  readonly properties?: {
    readonly keyType?: "primary" | "secondary";
    readonly expiry?: string;
  };
}

/** Result of `User_GetSharedAccessToken`. */
export interface UserTokenResult {
  readonly value?: string;
}

/** Parameters accepted by `User_ListByService`. */
export interface ListUsersParams extends CallScope {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
  readonly expandGroups?: boolean;
}

/** Parameters accepted by `UserGroup_List` and `UserSubscription_List`. */
export interface ListUserCollectionParams extends CallScope {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}

/** Parameters accepted by `User_Delete`. */
export interface DeleteUserParams extends CallScope {
  readonly deleteSubscriptions?: boolean;
  readonly notify?: boolean;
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
const DEFAULT_API_VERSION = "2019-12-01-preview";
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

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

function compactQuery(query: Record<string, QueryValue>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Typed client for the Azure API Management `User` management API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, resourceGroupName, serviceName, accessToken });
 * const page = await client.userListByService({ top: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly scope: Scope;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.scope = {
      subscriptionId: options.subscriptionId,
      resourceGroupName: options.resourceGroupName,
      serviceName: options.serviceName,
    };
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
    for (const [key, value] of Object.entries(compactQuery(query ?? {}))) {
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** `GET /users` (User_ListByService) — lists registered users. */
  async userListByService(
    params: ListUsersParams = {},
    options: RequestOptions = {}
  ): Promise<Collection<UserContract>> {
    return this.request<Collection<UserContract>>(
      "GET",
      USERS_PATH,
      params,
      {
        "$filter": params.filter,
        "$top": params.top,
        "$skip": params.skip,
        expandGroups: params.expandGroups,
      },
      undefined,
      options
    );
  }

  /** `HEAD /users/{userId}` (User_GetEntityTag) — returns the entity ETag. */
  async userGetEntityTag(params: CallScope, options: RequestOptions = {}): Promise<string | null> {
    const response = await this.requestRaw("HEAD", `${USERS_PATH}/{userId}`, params, {}, undefined, options);
    return response.etag;
  }

  /** `GET /users/{userId}` (User_Get) — fetches one user. */
  async userGet(params: CallScope, options: RequestOptions = {}): Promise<UserContract> {
    return this.request<UserContract>("GET", `${USERS_PATH}/{userId}`, params, {}, undefined, options);
  }

  /** `PUT /users/{userId}` (User_CreateOrUpdate) — creates or replaces a user. */
  async userCreateOrUpdate(
    params: CallScope,
    body: UserCreateParameters,
    options: RequestOptions = {}
  ): Promise<UserContract> {
    return this.request<UserContract>("PUT", `${USERS_PATH}/{userId}`, params, {}, body, options);
  }

  /** `PATCH /users/{userId}` (User_Update) — updates a user. */
  async userUpdate(
    params: CallScope,
    body: UserUpdateParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.requestRaw("PATCH", `${USERS_PATH}/{userId}`, params, {}, body, options);
  }

  /** `DELETE /users/{userId}` (User_Delete) — deletes a user. */
  async userDelete(params: DeleteUserParams, options: RequestOptions = {}): Promise<void> {
    await this.requestRaw(
      "DELETE",
      `${USERS_PATH}/{userId}`,
      params,
      { deleteSubscriptions: params.deleteSubscriptions, notify: params.notify },
      undefined,
      options
    );
  }

  /** `POST /users/{userId}/generateSsoUrl` (User_GenerateSsoUrl) — builds a developer-portal SSO URL. */
  async userGenerateSsoUrl(
    params: CallScope,
    options: RequestOptions = {}
  ): Promise<GenerateSsoUrlResult> {
    return this.request<GenerateSsoUrlResult>(
      "POST",
      `${USERS_PATH}/{userId}/generateSsoUrl`,
      params,
      {},
      undefined,
      options
    );
  }

  /** `GET /users/{userId}/groups` (UserGroup_List) — groups of a user. */
  async userGroupList(
    params: ListUserCollectionParams,
    options: RequestOptions = {}
  ): Promise<Collection<GroupContract>> {
    return this.request<Collection<GroupContract>>(
      "GET",
      `${USERS_PATH}/{userId}/groups`,
      params,
      { "$filter": params.filter, "$top": params.top, "$skip": params.skip },
      undefined,
      options
    );
  }

  /** `GET /users/{userId}/subscriptions` (UserSubscription_List) — subscriptions of a user. */
  async userSubscriptionList(
    params: ListUserCollectionParams,
    options: RequestOptions = {}
  ): Promise<Collection<SubscriptionContract>> {
    return this.request<Collection<SubscriptionContract>>(
      "GET",
      `${USERS_PATH}/{userId}/subscriptions`,
      params,
      { "$filter": params.filter, "$top": params.top, "$skip": params.skip },
      undefined,
      options
    );
  }

  /** `GET /users/{userId}/identities` (UserIdentities_List) — identities of a user. */
  async userIdentitiesList(
    params: CallScope,
    options: RequestOptions = {}
  ): Promise<Collection<UserIdentityContract>> {
    return this.request<Collection<UserIdentityContract>>(
      "GET",
      `${USERS_PATH}/{userId}/identities`,
      params,
      {},
      undefined,
      options
    );
  }

  /** `POST /users/{userId}/token` (User_GetSharedAccessToken) — shared access token for a user. */
  async userGetSharedAccessToken(
    params: CallScope,
    body: UserTokenParameters,
    options: RequestOptions = {}
  ): Promise<UserTokenResult> {
    return this.request<UserTokenResult>(
      "POST",
      `${USERS_PATH}/{userId}/token`,
      params,
      {},
      body,
      options
    );
  }

  /** `POST /users/{userId}/confirmations/password/send` (UserConfirmationPassword_Send) — resends the confirmation mail. */
  async userConfirmationPasswordSend(params: CallScope, options: RequestOptions = {}): Promise<void> {
    await this.requestRaw(
      "POST",
      `${USERS_PATH}/{userId}/confirmations/password/send`,
      params,
      {},
      undefined,
      options
    );
  }

  private scopeParams(params: CallScope): Record<string, string | undefined> {
    return {
      subscriptionId: params.subscriptionId ?? this.scope.subscriptionId,
      resourceGroupName: params.resourceGroupName ?? this.scope.resourceGroupName,
      serviceName: params.serviceName ?? this.scope.serviceName,
      userId: params.userId,
    };
  }

  private async request<T>(
    method: string,
    template: string,
    params: CallScope,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const response = await this.requestRaw(method, template, params, query, body, options);
    return response.data as T;
  }

  private async requestRaw(
    method: string,
    template: string,
    params: CallScope,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<{ data: unknown; etag: string | null; status: number }> {
    const path = fillPath(template, this.scopeParams(params));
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (options.etag !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(options.etag));
        }
        if (this.accessToken !== undefined && !headers.has("Authorization")) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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
