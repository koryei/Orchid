/**
 * Zero-dependency TypeScript SDK for the Azure API Management User API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2020-06-11`,
 * API version `2020-06-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const USERS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users";
const USER = `${USERS}/{userId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: USERS, operationId: "User_ListByService" },
  { method: "HEAD", path: USER, operationId: "User_GetEntityTag" },
  { method: "GET", path: USER, operationId: "User_Get" },
  { method: "PUT", path: USER, operationId: "User_CreateOrUpdate" },
  { method: "PATCH", path: USER, operationId: "User_Update" },
  { method: "DELETE", path: USER, operationId: "User_Delete" },
  { method: "POST", path: `${USER}/generateSsoUrl`, operationId: "User_GenerateSsoUrl" },
  { method: "GET", path: `${USER}/groups`, operationId: "UserGroup_List" },
  { method: "GET", path: `${USER}/subscriptions`, operationId: "UserSubscription_List" },
  { method: "GET", path: `${USER}/subscriptions/{sid}`, operationId: "UserSubscription_Get" },
  { method: "GET", path: `${USER}/identities`, operationId: "UserIdentities_List" },
  { method: "POST", path: `${USER}/token`, operationId: "User_GetSharedAccessToken" },
  { method: "POST", path: `${USER}/confirmations/password/send`, operationId: "UserConfirmationPassword_Send" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Every path-template parameter used by this API. */
export interface PathParams {
  readonly subscriptionId?: string;
  readonly resourceGroupName?: string;
  readonly serviceName?: string;
  readonly userId?: string;
  readonly sid?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** Management endpoint root, defaults to the OpenAPI server. */
  baseUrl?: string;
  /** Azure API version, defaults to `2020-06-01-preview`. */
  apiVersion?: string;
  /** Azure Active Directory bearer token (`user_impersonation` scope). */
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
  signal?: AbortSignal;
}

/** Azure resource-scope path parameters shared by every operation. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Service scope plus the target user identifier. */
export interface UserParams extends ServiceParams {
  readonly userId: string;
}

/** Parameters of `User_ListByService`. */
export interface ListUsersParams extends ServiceParams {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
  readonly expandGroups?: boolean;
}

/** Parameters of the paged user sub-resource listings. */
export interface ListUserGroupsParams extends UserParams {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}

/** Parameters of `UserSubscription_Get`. */
export interface UserSubscriptionParams extends UserParams {
  readonly sid: string;
}

/** Paged collection envelope returned by Azure list operations. */
export interface Collection<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
  readonly count?: number;
  readonly [key: string]: unknown;
}

/** A registered API Management user. */
export interface UserContract {
  readonly name?: string;
  readonly type?: string;
  readonly properties?: UserProperties;
  readonly [key: string]: unknown;
}

/** Identity provider link of a user. */
export interface UserIdentityContract {
  readonly provider?: string;
  readonly id?: string;
  readonly [key: string]: unknown;
}

/** User entity properties. */
export interface UserProperties {
  readonly email?: string;
  readonly firstName?: string;
  readonly lastName?: string;
  readonly state?: string;
  readonly note?: string;
  readonly registrationDate?: string;
  readonly identities?: readonly UserIdentityContract[];
  readonly [key: string]: unknown;
}

/** Group contract returned by `UserGroup_List`. */
export interface GroupContract {
  readonly name?: string;
  readonly properties?: { readonly displayName?: string; readonly description?: string };
  readonly [key: string]: unknown;
}

/** Subscription contract returned by the user subscription operations. */
export interface SubscriptionContract {
  readonly name?: string;
  readonly properties?: {
    readonly displayName?: string;
    readonly state?: string;
    readonly ownerId?: string;
    readonly scope?: string;
  };
  readonly [key: string]: unknown;
}

/** Identity collection returned by `UserIdentities_List`. */
export interface UserIdentityCollection {
  readonly value?: readonly UserIdentityContract[];
  readonly nextLink?: string;
  readonly [key: string]: unknown;
}

/** Result of `User_GenerateSsoUrl`. */
export interface GenerateSsoUrlResult {
  readonly value?: string;
  readonly [key: string]: unknown;
}

/** Body of `User_GetSharedAccessToken`. */
export interface UserTokenParameters {
  readonly properties?: {
    readonly keyType?: string;
    readonly expiry?: string;
    readonly [key: string]: unknown;
  };
  readonly [key: string]: unknown;
}

/** Result of `User_GetSharedAccessToken`. */
export interface UserTokenResult {
  readonly value?: string;
  readonly [key: string]: unknown;
}

/** Body of `User_CreateOrUpdate`. */
export interface UserCreateParameters {
  readonly properties: {
    readonly email: string;
    readonly firstName: string;
    readonly lastName: string;
    readonly password?: string;
    readonly state?: string;
    readonly note?: string;
    readonly [key: string]: unknown;
  };
  readonly [key: string]: unknown;
}

/** Body of `User_Update`. */
export interface UserUpdateParameters {
  readonly properties?: {
    readonly email?: string;
    readonly firstName?: string;
    readonly lastName?: string;
    readonly state?: string;
    readonly note?: string;
    readonly [key: string]: unknown;
  };
  readonly [key: string]: unknown;
}

/** Entity tag metadata returned by `HEAD` operations. */
export interface EntityTag {
  readonly etag: string | null;
}

/** Parameters of `User_CreateOrUpdate`. */
export interface CreateOrUpdateUserParams extends UserParams {
  readonly body: UserCreateParameters;
  readonly notify?: boolean;
  readonly ifMatch?: string;
}

/** Parameters of `User_Update`. */
export interface UpdateUserParams extends UserParams {
  readonly body: UserUpdateParameters;
  readonly ifMatch: string;
}

/** Parameters of `User_Delete`. */
export interface DeleteUserParams extends UserParams {
  readonly deleteSubscriptions?: boolean;
  readonly notify?: boolean;
  readonly ifMatch: string;
  readonly appType?: string;
}

/** Parameters of `User_GetSharedAccessToken`. */
export interface GetSharedAccessTokenParams extends UserParams {
  readonly body: UserTokenParameters;
}

/** Parameters of `UserConfirmationPassword_Send`. */
export interface SendConfirmationParams extends UserParams {
  readonly appType?: string;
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
const DEFAULT_API_VERSION = "2020-06-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

interface SendInit {
  query?: Record<string, QueryValue>;
  body?: unknown;
  headers?: Record<string, string | undefined>;
  signal?: AbortSignal;
}

interface SendResult {
  status: number;
  etag: string | null;
  data: unknown;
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
 * Typed client for the Azure API Management User API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const users = await client.listUsers({ subscriptionId, resourceGroupName, serviceName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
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
    this.fetchFn = options.fetch ?? ((input, init) => globalThis.fetch(input, init));
  }

  /** Build a same-origin URL for a templated endpoint path. */
  buildUrl(
    template: string,
    pathParams: PathParams,
    query: Record<string, QueryValue> = {}
  ): URL {
    const values: Record<string, string | undefined> = {
      subscriptionId: pathParams.subscriptionId,
      resourceGroupName: pathParams.resourceGroupName,
      serviceName: pathParams.serviceName,
      userId: pathParams.userId,
      sid: pathParams.sid,
    };
    const filled = template.replace(/\{([^}]+)\}/g, (_match, rawName: string) => {
      const value = values[rawName];
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter: ${rawName}`);
      }
      return encodeURIComponent(value);
    });
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${filled}`);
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

  /** `GET /users` — lists the registered users of the service instance. */
  async listUsers(params: ListUsersParams, options: RequestOptions = {}): Promise<Collection<UserContract>> {
    const result = await this.send("GET", USERS, params, {
      query: {
        $filter: params.filter,
        $top: params.top,
        $skip: params.skip,
        expandGroups: params.expandGroups,
      },
      signal: options.signal,
    });
    return (result.data ?? {}) as Collection<UserContract>;
  }

  /** `HEAD /users/{userId}` — gets the entity state (ETag) version of a user. */
  async headUser(params: UserParams, options: RequestOptions = {}): Promise<EntityTag> {
    const result = await this.send("HEAD", USER, params, { signal: options.signal });
    return { etag: result.etag };
  }

  /** `GET /users/{userId}` — gets the details of a user. */
  async getUser(params: UserParams, options: RequestOptions = {}): Promise<UserContract> {
    const result = await this.send("GET", USER, params, { signal: options.signal });
    return (result.data ?? {}) as UserContract;
  }

  /** `PUT /users/{userId}` — creates or updates a user. */
  async createOrUpdateUser(
    params: CreateOrUpdateUserParams,
    options: RequestOptions = {}
  ): Promise<UserContract> {
    const result = await this.send("PUT", USER, params, {
      query: { notify: params.notify },
      body: params.body,
      headers: { "If-Match": params.ifMatch },
      signal: options.signal,
    });
    return (result.data ?? {}) as UserContract;
  }

  /** `PATCH /users/{userId}` — updates the details of a user. */
  async updateUser(params: UpdateUserParams, options: RequestOptions = {}): Promise<UserContract> {
    const result = await this.send("PATCH", USER, params, {
      body: params.body,
      headers: { "If-Match": params.ifMatch },
      signal: options.signal,
    });
    return (result.data ?? {}) as UserContract;
  }

  /** `DELETE /users/{userId}` — deletes a specific user. */
  async deleteUser(params: DeleteUserParams, options: RequestOptions = {}): Promise<void> {
    await this.send("DELETE", USER, params, {
      query: { deleteSubscriptions: params.deleteSubscriptions, notify: params.notify },
      headers: { "If-Match": params.ifMatch, "App-Type": params.appType },
      signal: options.signal,
    });
  }

  /** `POST /users/{userId}/generateSsoUrl` — retrieves a developer portal SSO URL. */
  async generateSsoUrl(
    params: UserParams,
    options: RequestOptions = {}
  ): Promise<GenerateSsoUrlResult> {
    const result = await this.send("POST", `${USER}/generateSsoUrl`, params, { signal: options.signal });
    return (result.data ?? {}) as GenerateSsoUrlResult;
  }

  /** `GET /users/{userId}/groups` — lists all groups of the user. */
  async listUserGroups(
    params: ListUserGroupsParams,
    options: RequestOptions = {}
  ): Promise<Collection<GroupContract>> {
    const result = await this.send("GET", `${USER}/groups`, params, {
      query: { $filter: params.filter, $top: params.top, $skip: params.skip },
      signal: options.signal,
    });
    return (result.data ?? {}) as Collection<GroupContract>;
  }

  /** `GET /users/{userId}/subscriptions` — lists the subscriptions of the user. */
  async listUserSubscriptions(
    params: ListUserGroupsParams,
    options: RequestOptions = {}
  ): Promise<Collection<SubscriptionContract>> {
    const result = await this.send("GET", `${USER}/subscriptions`, params, {
      query: { $filter: params.filter, $top: params.top, $skip: params.skip },
      signal: options.signal,
    });
    return (result.data ?? {}) as Collection<SubscriptionContract>;
  }

  /** `GET /users/{userId}/subscriptions/{sid}` — gets one subscription of the user. */
  async getUserSubscription(
    params: UserSubscriptionParams,
    options: RequestOptions = {}
  ): Promise<SubscriptionContract> {
    const result = await this.send("GET", `${USER}/subscriptions/{sid}`, params, {
      signal: options.signal,
    });
    return (result.data ?? {}) as SubscriptionContract;
  }

  /** `GET /users/{userId}/identities` — lists all identities of the user. */
  async listUserIdentities(
    params: UserParams,
    options: RequestOptions = {}
  ): Promise<UserIdentityCollection> {
    const result = await this.send("GET", `${USER}/identities`, params, { signal: options.signal });
    return (result.data ?? {}) as UserIdentityCollection;
  }

  /** `POST /users/{userId}/token` — gets the shared access authorization token. */
  async getSharedAccessToken(
    params: GetSharedAccessTokenParams,
    options: RequestOptions = {}
  ): Promise<UserTokenResult> {
    const result = await this.send("POST", `${USER}/token`, params, {
      body: params.body,
      signal: options.signal,
    });
    return (result.data ?? {}) as UserTokenResult;
  }

  /** `POST /users/{userId}/confirmations/password/send` — sends a password confirmation. */
  async sendUserConfirmationPassword(
    params: SendConfirmationParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("POST", `${USER}/confirmations/password/send`, params, {
      headers: { "App-Type": params.appType },
      signal: options.signal,
    });
  }

  private async send(
    method: string,
    template: string,
    pathParams: PathParams,
    init: SendInit
  ): Promise<SendResult> {
    const url = this.buildUrl(template, pathParams, { ...init.query, "api-version": this.apiVersion });
    const payload = init.body === undefined ? undefined : JSON.stringify(init.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(init.headers ?? {})) {
          if (value !== undefined) {
            headers.set(key, sanitizeHeaderValue(value));
          }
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
        const etag = response.headers.get("ETag");

        if (response.ok) {
          return { status: response.status, etag, data: parsed };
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
        init.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${template}`);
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
