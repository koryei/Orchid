/**
 * Zero-dependency TypeScript SDK for the Azure API Management user entity service
 * (`apisguru-apis-azure.com-apimanagement-apimusers-2018-06-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const USERS_PATH = `${SERVICE_BASE}/users`;
const USER_PATH = `${USERS_PATH}/{userId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: USERS_PATH, operationId: "User_ListByService" },
  { method: "DELETE", path: USER_PATH, operationId: "User_Delete" },
  { method: "GET", path: USER_PATH, operationId: "User_Get" },
  { method: "HEAD", path: USER_PATH, operationId: "User_GetEntityTag" },
  { method: "PATCH", path: USER_PATH, operationId: "User_Update" },
  { method: "PUT", path: USER_PATH, operationId: "User_CreateOrUpdate" },
  { method: "POST", path: `${USER_PATH}/confirmations/password/send`, operationId: "UserConfirmationPassword_Send" },
  { method: "POST", path: `${USER_PATH}/generateSsoUrl`, operationId: "User_GenerateSsoUrl" },
  { method: "GET", path: `${USER_PATH}/groups`, operationId: "UserGroup_List" },
  { method: "GET", path: `${USER_PATH}/identities`, operationId: "UserIdentities_List" },
  { method: "GET", path: `${USER_PATH}/subscriptions`, operationId: "UserSubscription_List" },
  { method: "POST", path: `${USER_PATH}/token`, operationId: "User_GetSharedAccessToken" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** Account state of a user. */
export type UserState = "active" | "blocked" | "pending" | "deleted";

/** Group type. */
export type GroupType = "custom" | "system" | "external";

/** Subscription state. */
export type SubscriptionState = "suspended" | "active" | "expired" | "submitted" | "rejected" | "cancelled";

/** Key type used when generating a shared access token. */
export type KeyType = "primary" | "secondary";

/** Confirmation e-mail type sent to a newly created user. */
export type Confirmation = "signup" | "invite";

/** User identity details. */
export interface UserIdentityContract {
  readonly id?: string;
  readonly provider?: string;
}

/** Group contract properties. */
export interface GroupContractProperties {
  readonly builtIn?: boolean;
  readonly description?: string;
  readonly displayName: string;
  readonly externalId?: string;
  readonly type?: GroupType;
}

/** User entity base parameters. */
export interface UserEntityBaseParameters {
  readonly identities?: readonly UserIdentityContract[];
  readonly note?: string;
  readonly state?: UserState;
}

/** User profile. */
export interface UserProfileProperties extends UserEntityBaseParameters {
  readonly email?: string;
  readonly firstName?: string;
  readonly groups?: readonly GroupContractProperties[];
  readonly lastName?: string;
  readonly registrationDate?: string;
}

/** User details. */
export interface UserContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: UserProfileProperties;
}

/** Paged users list representation. */
export interface UserCollection {
  readonly nextLink?: string;
  readonly value?: readonly UserContract[];
}

/** Parameters supplied to the update user operation. */
export interface UserUpdateParameters {
  readonly properties?: {
    readonly email?: string;
    readonly firstName?: string;
    readonly lastName?: string;
    readonly password?: string;
    readonly identities?: readonly UserIdentityContract[];
    readonly note?: string;
    readonly state?: UserState;
  };
}

/** Parameters supplied to the create user operation. */
export interface UserCreateParameters {
  readonly properties?: {
    readonly confirmation?: Confirmation;
    readonly email: string;
    readonly firstName: string;
    readonly lastName: string;
    readonly password?: string;
    readonly identities?: readonly UserIdentityContract[];
    readonly note?: string;
    readonly state?: UserState;
  };
}

/** Parameters supplied to the get user token operation. */
export interface UserTokenParameters {
  readonly expiry: string;
  readonly keyType: KeyType;
}

/** Get user token response details. */
export interface UserTokenResult {
  readonly value?: string;
}

/** Generate SSO Url operations response details. */
export interface GenerateSsoUrlResult {
  readonly value?: string;
}

/** Paged group list representation. */
export interface GroupCollection {
  readonly nextLink?: string;
  readonly value?: readonly { readonly id?: string; readonly name?: string; readonly type?: string; readonly properties?: GroupContractProperties }[];
}

/** List of users identity list representation. */
export interface UserIdentityCollection {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly UserIdentityContract[];
}

/** Subscription details. */
export interface SubscriptionContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly allowTracing?: boolean;
    readonly createdDate?: string;
    readonly displayName?: string;
    readonly endDate?: string;
    readonly expirationDate?: string;
    readonly notificationDate?: string;
    readonly ownerId?: string;
    readonly primaryKey?: string;
    readonly scope?: string;
    readonly secondaryKey?: string;
    readonly startDate?: string;
    readonly state?: SubscriptionState;
    readonly stateComment?: string;
  };
}

/** Paged subscriptions list representation. */
export interface SubscriptionCollection {
  readonly nextLink?: string;
  readonly value?: readonly SubscriptionContract[];
}

/** Error Field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error Body contract. */
export interface ErrorBodyContract {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  readonly apiVersion?: string;
}

/** Parameters shared by every service-scoped route. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Parameters for the user entity routes. */
export interface UserParams extends ServiceParams {
  readonly userId: string;
}

/** OData paging parameters accepted by the list operations. */
export interface ListOptions {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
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
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const JSON_CONTENT_TYPE = "application/json";

type ResponseType = "json" | "text" | "none";

interface RequestConfig {
  readonly pathParams?: Record<string, PathValue>;
  readonly query?: Record<string, QueryValue>;
  readonly headers?: Record<string, string>;
  readonly body?: unknown;
  readonly responseType?: ResponseType;
  readonly options: RequestOptions;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number, responseType: ResponseType): unknown {
  if (responseType === "none" || text.length === 0) {
    return undefined;
  }
  if (responseType === "text") {
    return text;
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

function servicePathParams(params: ServiceParams): Record<string, PathValue> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceName: params.serviceName,
  };
}

function userPathParams(params: UserParams): Record<string, PathValue> {
  return { ...servicePathParams(params), userId: params.userId };
}

function listQuery(options: ListOptions): Record<string, QueryValue> {
  return { $filter: options.filter, $top: options.top, $skip: options.skip };
}

/**
 * Typed client for the Azure API Management user entity service.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const users = await client.userListByService({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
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

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../users` — lists a collection of registered users in the specified service instance. */
  async userListByService(
    params: ServiceParams,
    list: ListOptions & { readonly expandGroups?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<UserCollection> {
    return this.request<UserCollection>("GET", USERS_PATH, {
      pathParams: servicePathParams(params),
      query: { ...listQuery(list), expandGroups: list.expandGroups },
      options,
    });
  }

  /** `DELETE .../users/{userId}` — deletes specific user. */
  async userDelete(
    params: UserParams,
    ifMatch: string,
    extra: { readonly deleteSubscriptions?: boolean; readonly notify?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", USER_PATH, {
      pathParams: userPathParams(params),
      query: { deleteSubscriptions: extra.deleteSubscriptions, notify: extra.notify },
      headers: { "If-Match": ifMatch },
      responseType: "none",
      options,
    });
  }

  /** `GET .../users/{userId}` — gets the details of the user specified by its identifier. */
  async userGet(params: UserParams, options: RequestOptions = {}): Promise<UserContract> {
    return this.request<UserContract>("GET", USER_PATH, {
      pathParams: userPathParams(params),
      options,
    });
  }

  /** `HEAD .../users/{userId}` — gets the entity state (Etag) version of the user. */
  async userGetEntityTag(params: UserParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("HEAD", USER_PATH, {
      pathParams: userPathParams(params),
      responseType: "none",
      options,
    });
  }

  /** `PATCH .../users/{userId}` — updates the details of the user specified by its identifier. */
  async userUpdate(
    params: UserParams,
    body: UserUpdateParameters,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("PATCH", USER_PATH, {
      pathParams: userPathParams(params),
      headers: { "If-Match": ifMatch },
      body,
      responseType: "none",
      options,
    });
  }

  /** `PUT .../users/{userId}` — creates or updates a user. */
  async userCreateOrUpdate(
    params: UserParams,
    body: UserCreateParameters,
    ifMatch?: string,
    options: RequestOptions = {}
  ): Promise<UserContract> {
    return this.request<UserContract>("PUT", USER_PATH, {
      pathParams: userPathParams(params),
      headers: ifMatch === undefined ? undefined : { "If-Match": ifMatch },
      body,
      options,
    });
  }

  /** `POST .../users/{userId}/confirmations/password/send` — sends confirmation. */
  async userConfirmationPasswordSend(params: UserParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${USER_PATH}/confirmations/password/send`, {
      pathParams: userPathParams(params),
      responseType: "none",
      options,
    });
  }

  /** `POST .../users/{userId}/generateSsoUrl` — retrieves a redirection URL for developer portal sign-in. */
  async userGenerateSsoUrl(params: UserParams, options: RequestOptions = {}): Promise<GenerateSsoUrlResult> {
    return this.request<GenerateSsoUrlResult>("POST", `${USER_PATH}/generateSsoUrl`, {
      pathParams: userPathParams(params),
      options,
    });
  }

  /** `GET .../users/{userId}/groups` — lists all user groups. */
  async userGroupList(
    params: UserParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<GroupCollection> {
    return this.request<GroupCollection>("GET", `${USER_PATH}/groups`, {
      pathParams: userPathParams(params),
      query: listQuery(list),
      options,
    });
  }

  /** `GET .../users/{userId}/identities` — list of all user identities. */
  async userIdentitiesList(params: UserParams, options: RequestOptions = {}): Promise<UserIdentityCollection> {
    return this.request<UserIdentityCollection>("GET", `${USER_PATH}/identities`, {
      pathParams: userPathParams(params),
      options,
    });
  }

  /** `GET .../users/{userId}/subscriptions` — lists the collection of subscriptions of the specified user. */
  async userSubscriptionList(
    params: UserParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<SubscriptionCollection> {
    return this.request<SubscriptionCollection>("GET", `${USER_PATH}/subscriptions`, {
      pathParams: userPathParams(params),
      query: listQuery(list),
      options,
    });
  }

  /** `POST .../users/{userId}/token` — gets the shared access authorization token for the user. */
  async userGetSharedAccessToken(
    params: UserParams,
    body: UserTokenParameters,
    options: RequestOptions = {}
  ): Promise<UserTokenResult> {
    return this.request<UserTokenResult>("POST", `${USER_PATH}/token`, {
      pathParams: userPathParams(params),
      body,
      options,
    });
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(method: string, pathTemplate: string, config: RequestConfig): Promise<T> {
    const options = config.options;
    const responseType: ResponseType = config.responseType ?? "json";
    const url = this.buildUrl(pathTemplate, config.pathParams ?? {}, {
      ...(config.query ?? {}),
      "api-version": options.apiVersion ?? this.apiVersion,
    });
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
        headers.set("Accept", JSON_CONTENT_TYPE);
        for (const [key, value] of Object.entries(config.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        let body: string | undefined;
        if (config.body !== undefined) {
          headers.set("Content-Type", JSON_CONTENT_TYPE);
          body = JSON.stringify(config.body);
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status, responseType);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
