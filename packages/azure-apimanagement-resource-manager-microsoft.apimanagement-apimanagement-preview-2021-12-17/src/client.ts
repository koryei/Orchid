/**
 * Zero-dependency TypeScript SDK for the Azure API Management User API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-17`).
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
const USER_PATH = `${USERS_PATH}/{userId}`;
const USER_SUBSCRIPTION_PATH = `${USER_PATH}/subscriptions/{sid}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: USERS_PATH, operationId: "User_ListByService" },
  { method: "HEAD", path: USER_PATH, operationId: "User_GetEntityTag" },
  { method: "GET", path: USER_PATH, operationId: "User_Get" },
  { method: "PUT", path: USER_PATH, operationId: "User_CreateOrUpdate" },
  { method: "PATCH", path: USER_PATH, operationId: "User_Update" },
  { method: "DELETE", path: USER_PATH, operationId: "User_Delete" },
  { method: "POST", path: `${USER_PATH}/generateSsoUrl`, operationId: "User_GenerateSsoUrl" },
  { method: "GET", path: `${USER_PATH}/groups`, operationId: "UserGroup_List" },
  { method: "GET", path: `${USER_PATH}/subscriptions`, operationId: "UserSubscription_List" },
  { method: "GET", path: USER_SUBSCRIPTION_PATH, operationId: "UserSubscription_Get" },
  { method: "GET", path: `${USER_PATH}/identities`, operationId: "UserIdentities_List" },
  { method: "POST", path: `${USER_PATH}/token`, operationId: "User_GetSharedAccessToken" },
  { method: "POST", path: `${USER_PATH}/confirmations/password/send`, operationId: "UserConfirmationPassword_Send" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form JSON object used for loosely typed Azure payload members. */
export type JsonObject = Record<string, unknown>;

/** Placeholder values substituted into an OpenAPI path template. */
export type PathParams = Record<string, string | number | undefined>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the Azure Resource Manager endpoint. */
  baseUrl?: string;
  /** Azure API version query value, defaults to the document's `2021-12-01-preview`. */
  apiVersion?: string;
  /** Default subscription id used when a call does not provide one. */
  subscriptionId?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Resolves an OAuth bearer token for the `Authorization` header. */
  getAccessToken?: () => Promise<string | undefined> | string | undefined;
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

/** Entity tag returned by the `HEAD` operation. */
export interface EntityTag {
  readonly etag: string | null;
}

/** A paginated Azure collection envelope. */
export interface Page<T> {
  readonly value?: readonly T[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** A registered API Management user. */
export interface UserContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: JsonObject;
}

/** A developer group. */
export interface GroupContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: JsonObject;
}

/** A product subscription owned by a user. */
export interface SubscriptionContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: JsonObject;
}

/** An identity (provider plus principal) linked to a user. */
export interface UserIdentityContract {
  readonly id?: string;
  readonly provider?: string;
  readonly identity?: string;
}

/** Result of `POST .../generateSsoUrl`. */
export interface GenerateSsoUrlResult {
  readonly value?: string;
}

/** Result of `POST .../token`. */
export interface UserTokenResult {
  readonly value?: string;
}

/** Body of `POST .../token`. */
export interface UserTokenParameters {
  readonly keyType: string;
  readonly expiry?: string;
}

/** Body of `PUT .../users/{userId}`. */
export interface UserCreateParameters {
  readonly email: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly password?: string;
  readonly state?: string;
  readonly note?: string;
}

/** Body of `PATCH .../users/{userId}`. */
export interface UserUpdateParameters {
  readonly email?: string;
  readonly firstName?: string;
  readonly lastName?: string;
  readonly password?: string;
  readonly state?: string;
  readonly note?: string;
}

/** Path parameters shared by every operation of this API. */
export interface ServiceScope {
  readonly resourceGroupName: string;
  readonly serviceName: string;
  readonly subscriptionId?: string;
}

/** Path parameters scoping a single user. */
export interface UserScope extends ServiceScope {
  readonly userId: string;
}

/** Path parameters scoping a user subscription. */
export interface UserSubscriptionScope extends UserScope {
  readonly sid: string;
}

/** OData collection query parameters. */
export interface ListOptions {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}

/** User list query parameters. */
export interface UserListOptions extends ListOptions {
  readonly expandGroups?: boolean;
}

export type UserCollection = Page<UserContract>;
export type GroupCollection = Page<GroupContract>;
export type SubscriptionCollection = Page<SubscriptionContract>;
export type UserIdentityCollection = Page<UserIdentityContract>;

/** Azure Resource Manager root used when no `baseUrl` is supplied. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** API version of the OpenAPI document this SDK implements. */
export const DEFAULT_API_VERSION = "2021-12-01-preview";

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

interface SendOptions {
  readonly pathParams?: PathParams;
  readonly query?: Record<string, QueryValue>;
  readonly headers?: Record<string, string | undefined>;
  readonly body?: unknown;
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

function expandPath(template: string, params: PathParams): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || String(value).length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

/**
 * Typed client for the Azure API Management User API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "...", getAccessToken: () => token });
 * const users = await client.listUsers({ resourceGroupName: "rg", serviceName: "apim" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly getAccessToken: (() => Promise<string | undefined> | string | undefined) | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.getAccessToken = options.getAccessToken;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(template: string, pathParams: PathParams = {}, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const url = new URL(`${base}${expandPath(template, pathParams)}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../users` — lists a collection of registered users. */
  async listUsers(params: ServiceScope & UserListOptions, options: RequestOptions = {}): Promise<UserCollection> {
    const { data } = await this.send<UserCollection>(
      "GET",
      USERS_PATH,
      {
        pathParams: this.scopeParams(params),
        query: {
          "$filter": params.filter,
          "$top": params.top,
          "$skip": params.skip,
          expandGroups: params.expandGroups,
        },
      },
      options
    );
    return data;
  }

  /** `HEAD .../users/{userId}` — returns the current entity tag of a user. */
  async getUserEntityTag(params: UserScope, options: RequestOptions = {}): Promise<EntityTag> {
    const { etag } = await this.send<undefined>(
      "HEAD",
      USER_PATH,
      { pathParams: this.userParams(params) },
      options
    );
    return { etag };
  }

  /** `GET .../users/{userId}` — details of a single user. */
  async getUser(params: UserScope, options: RequestOptions = {}): Promise<UserContract> {
    const { data } = await this.send<UserContract>(
      "GET",
      USER_PATH,
      { pathParams: this.userParams(params) },
      options
    );
    return data;
  }

  /** `PUT .../users/{userId}` — creates or replaces a user. */
  async createOrUpdateUser(
    params: UserScope & { readonly notify?: boolean; readonly ifMatch?: string; readonly body: UserCreateParameters },
    options: RequestOptions = {}
  ): Promise<UserContract> {
    const { data } = await this.send<UserContract>(
      "PUT",
      USER_PATH,
      {
        pathParams: this.userParams(params),
        query: { notify: params.notify },
        headers: { "If-Match": params.ifMatch },
        body: params.body,
      },
      options
    );
    return data;
  }

  /** `PATCH .../users/{userId}` — updates an existing user. */
  async updateUser(
    params: UserScope & { readonly ifMatch: string; readonly body: UserUpdateParameters },
    options: RequestOptions = {}
  ): Promise<UserContract> {
    const { data } = await this.send<UserContract>(
      "PATCH",
      USER_PATH,
      {
        pathParams: this.userParams(params),
        headers: { "If-Match": params.ifMatch },
        body: params.body,
      },
      options
    );
    return data;
  }

  /** `DELETE .../users/{userId}` — deletes a user. */
  async deleteUser(
    params: UserScope & {
      readonly ifMatch: string;
      readonly deleteSubscriptions?: boolean;
      readonly notify?: boolean;
      readonly appType?: string;
    },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send<undefined>(
      "DELETE",
      USER_PATH,
      {
        pathParams: this.userParams(params),
        query: { deleteSubscriptions: params.deleteSubscriptions, notify: params.notify },
        headers: { "If-Match": params.ifMatch, appType: params.appType },
      },
      options
    );
  }

  /** `POST .../users/{userId}/generateSsoUrl` — developer portal sign-in URL. */
  async generateSsoUrl(params: UserScope, options: RequestOptions = {}): Promise<GenerateSsoUrlResult> {
    const { data } = await this.send<GenerateSsoUrlResult>(
      "POST",
      `${USER_PATH}/generateSsoUrl`,
      { pathParams: this.userParams(params) },
      options
    );
    return data;
  }

  /** `GET .../users/{userId}/groups` — groups the user belongs to. */
  async listUserGroups(params: UserScope & ListOptions, options: RequestOptions = {}): Promise<GroupCollection> {
    const { data } = await this.send<GroupCollection>(
      "GET",
      `${USER_PATH}/groups`,
      {
        pathParams: this.userParams(params),
        query: { "$filter": params.filter, "$top": params.top, "$skip": params.skip },
      },
      options
    );
    return data;
  }

  /** `GET .../users/{userId}/subscriptions` — subscriptions of the user. */
  async listUserSubscriptions(
    params: UserScope & ListOptions,
    options: RequestOptions = {}
  ): Promise<SubscriptionCollection> {
    const { data } = await this.send<SubscriptionCollection>(
      "GET",
      `${USER_PATH}/subscriptions`,
      {
        pathParams: this.userParams(params),
        query: { "$filter": params.filter, "$top": params.top, "$skip": params.skip },
      },
      options
    );
    return data;
  }

  /** `GET .../users/{userId}/subscriptions/{sid}` — one subscription of the user. */
  async getUserSubscription(params: UserSubscriptionScope, options: RequestOptions = {}): Promise<SubscriptionContract> {
    const { data } = await this.send<SubscriptionContract>(
      "GET",
      USER_SUBSCRIPTION_PATH,
      { pathParams: { ...this.userParams(params), sid: params.sid } },
      options
    );
    return data;
  }

  /** `GET .../users/{userId}/identities` — identities linked to the user. */
  async listUserIdentities(params: UserScope, options: RequestOptions = {}): Promise<UserIdentityCollection> {
    const { data } = await this.send<UserIdentityCollection>(
      "GET",
      `${USER_PATH}/identities`,
      { pathParams: this.userParams(params) },
      options
    );
    return data;
  }

  /** `POST .../users/{userId}/token` — shared access authorization token. */
  async getSharedAccessToken(
    params: UserScope & { readonly body: UserTokenParameters },
    options: RequestOptions = {}
  ): Promise<UserTokenResult> {
    const { data } = await this.send<UserTokenResult>(
      "POST",
      `${USER_PATH}/token`,
      { pathParams: this.userParams(params), body: params.body },
      options
    );
    return data;
  }

  /** `POST .../users/{userId}/confirmations/password/send` — sends a password confirmation. */
  async sendPasswordConfirmation(
    params: UserScope & { readonly appType?: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send<undefined>(
      "POST",
      `${USER_PATH}/confirmations/password/send`,
      { pathParams: this.userParams(params), headers: { appType: params.appType } },
      options
    );
  }

  private scopeParams(params: ServiceScope): PathParams {
    return {
      subscriptionId: params.subscriptionId ?? this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    };
  }

  private userParams(params: UserScope): PathParams {
    return { ...this.scopeParams(params), userId: params.userId };
  }

  private async send<T>(
    method: string,
    template: string,
    opts: SendOptions,
    options: RequestOptions
  ): Promise<{ data: T; etag: string | null }> {
    const url = this.buildUrl(template, opts.pathParams, opts.query);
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
        for (const [key, value] of Object.entries(opts.headers ?? {})) {
          if (value !== undefined) {
            headers.set(key, sanitizeHeaderValue(value));
          }
        }
        if (this.getAccessToken) {
          const token = await this.getAccessToken();
          if (token) {
            headers.set("Authorization", sanitizeHeaderValue(token));
          }
        }
        let payload: string | undefined;
        if (opts.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(opts.body);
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
          return { data: parsed as T, etag: response.headers.get("ETag") };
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
        if (options.signal?.aborted || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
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
