/**
 * Zero-dependency TypeScript SDK for the Pendo Feedback API
 * (`apisguru-apis-pendo.io-1.0.0-swagger`).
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
  { method: "GET", path: "/accounts", operationId: "listAccounts" },
  { method: "DELETE", path: "/accounts/{id}", operationId: "deleteAccount" },
  { method: "GET", path: "/accounts/{id}", operationId: "getAccount" },
  { method: "PUT", path: "/accounts/{id}", operationId: "updateAccount" },
  { method: "DELETE", path: "/accounts/{id}/tags", operationId: "deleteAccountTags" },
  { method: "GET", path: "/accounts/{id}/tags", operationId: "getAccountTags" },
  { method: "POST", path: "/accounts/{id}/tags", operationId: "setAccountTags" },
  { method: "GET", path: "/comments", operationId: "listComments" },
  { method: "GET", path: "/features", operationId: "listFeatures" },
  { method: "GET", path: "/features/{id}", operationId: "getFeature" },
  { method: "DELETE", path: "/features/{id}/tags", operationId: "deleteFeatureTags" },
  { method: "GET", path: "/features/{id}/tags", operationId: "getFeatureTags" },
  { method: "POST", path: "/features/{id}/tags", operationId: "setFeatureTags" },
  { method: "GET", path: "/health-check/ping", operationId: "healthCheckPing" },
  { method: "POST", path: "/hooks", operationId: "subscribeWebhook" },
  { method: "POST", path: "/hooks/unsubscribe", operationId: "unsubscribeWebhook" },
  { method: "GET", path: "/search", operationId: "searchFeatures" },
  { method: "GET", path: "/users", operationId: "listUsers" },
  { method: "POST", path: "/users", operationId: "pingEndUser" },
  { method: "POST", path: "/users/invite_end_user", operationId: "inviteEndUser" },
  { method: "POST", path: "/users/invite_vendor_user", operationId: "inviteVendorUser" },
  { method: "GET", path: "/users/search", operationId: "searchUsers" },
  { method: "DELETE", path: "/users/{id}", operationId: "deleteUser" },
  { method: "GET", path: "/users/{id}", operationId: "getUser" },
  { method: "PUT", path: "/users/{id}", operationId: "updateUser" },
  { method: "DELETE", path: "/users/{id}/tags", operationId: "deleteUserTags" },
  { method: "GET", path: "/users/{id}/tags", operationId: "getUserTags" },
  { method: "POST", path: "/users/{id}/tags", operationId: "setUserTags" },
  { method: "POST", path: "/vendor_users", operationId: "upsertVendorUser" },
  { method: "GET", path: "/votes", operationId: "listVotes" },
  { method: "POST", path: "/votes", operationId: "updateVotes" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Account lifecycle status. */
export type AccountStatus = "paying" | "prospect" | "not_paying";

/** Feature workflow status. */
export type FeatureStatus = "new" | "waiting" | "planned" | "developing" | "released" | "declined";

/** User role discriminator. */
export type UserRole = "endUser" | "vendorUser";

/**
 * Tags are either plain strings or maps of tag category to tag values, e.g.
 * `["Foo", { Color: ["Red", "Yellow"] }]`.
 */
export type Tags = readonly (string | Readonly<Record<string, readonly string[]>>)[];

/** A group of tags keyed by tag category. */
export type TagGroup = Readonly<Record<string, readonly string[]>>;

/** Product references accepted by the ping endpoint. */
export type Products = readonly string[];

/** An Account as returned by the API. */
export interface Account {
  readonly created_at?: string;
  readonly external_id?: string;
  readonly id?: string;
  readonly is_paying?: boolean;
  readonly monthly_value?: number;
  readonly name?: string;
  readonly status?: string;
}

/** An Account including its custom tags. */
export interface AccountWithTags extends Account {
  readonly tags?: Tags;
}

/** A Comment record attached to a Feature. */
export interface Comment {
  readonly created_at?: string;
  readonly feature_id?: number;
  readonly is_private?: boolean;
  readonly text?: string;
  readonly updated_at?: string;
  readonly user_id?: number;
}

/** A single Feature vote entry. */
export interface FeatureVote {
  readonly feature_id?: string;
  readonly quantity?: number;
}

/** A User's vote on a Feature. */
export interface Vote {
  readonly created_at?: string;
  readonly feature_id?: number;
  readonly quantity?: number;
  readonly updated_at?: string;
  readonly user_id?: number;
}

/** The Account summary embedded in a User record. */
export interface UserAccount {
  readonly id?: string;
  readonly monthly_value?: number;
  readonly name?: string;
  readonly status?: AccountStatus;
}

/** A User record. */
export interface User {
  readonly account?: UserAccount;
  readonly created_at?: string;
  readonly email?: string;
  readonly external_id?: string;
  readonly id?: string;
  readonly name?: string;
  readonly roles?: UserRole;
}

/** A Feature record. */
export interface Feature {
  readonly app_url?: string;
  readonly created_at?: string;
  readonly created_by_user_id?: number;
  readonly declined_at?: string;
  readonly description?: string;
  readonly developing_at?: string;
  readonly effort?: number;
  readonly form_entry?: string;
  readonly id?: number;
  readonly is_private?: boolean;
  readonly merged_to_feature_id?: number;
  readonly planned_at?: string;
  readonly products?: readonly string[];
  readonly released_at?: string;
  readonly resolution?: string;
  readonly resolved_by_user_id?: number;
  readonly status?: FeatureStatus;
  readonly status_changed_at?: string;
  readonly tags?: Tags;
  readonly title?: string;
  readonly updated_at?: string;
  readonly updated_by_user_id?: number;
  readonly uploads?: readonly string[];
  readonly vendor_id?: number;
  readonly view_count?: number;
  readonly waiting_at?: string;
}

/** Payload accepted by `POST /users` (widget ping equivalent). */
export interface EndUserPing {
  readonly account?: AccountWithTags;
  readonly return_url?: string;
  readonly user?: {
    readonly allowed_products?: Products;
    readonly created_at?: string;
    readonly email?: string;
    readonly full_name?: string;
    readonly id?: string;
    readonly roles?: "endUser";
    readonly tags?: Tags;
  };
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key generated in the Pendo Feedback vendor settings. */
  apiKey?: string;
  /** Where the API key is sent: `header` (preferred) or `query`. */
  authMode?: "header" | "query";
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

/** Query parameters for `GET /accounts`. */
export type ListAccountsParams = {
  readonly limit?: number;
  readonly start?: number;
  readonly order_dir?: "asc" | "desc";
  readonly order_by?: "churned" | "last_seen" | "name";
};

/** Body for `PUT /accounts/{id}`. */
export type UpdateAccountBody = {
  readonly monthly_value?: number;
  readonly name?: string;
  readonly status?: AccountStatus;
};

/** Query parameters for `GET /comments`. */
export type ListCommentsParams = {
  readonly case_id: number;
};

/** Query parameters for `GET /features`. */
export type ListFeaturesParams = {
  readonly limit?: number;
  readonly start?: number;
  readonly order_dir?: "asc" | "desc";
  readonly is_private?: boolean;
  readonly wanted_by?: number;
  readonly order_by?:
    | "title"
    | "created_at"
    | "updated_at"
    | "declined_at"
    | "developing_at"
    | "planned_at"
    | "released_at"
    | "waiting_at"
    | "deleted_at";
  readonly tags?: string;
  readonly products?: string;
};

/** Body for `POST /hooks`. */
export type WebhookSubscription = {
  readonly event?: string;
  readonly target_url?: string;
};

/** Body for `POST /hooks/unsubscribe`. */
export type WebhookUnsubscription = {
  readonly target_url?: string;
};

/** Query parameters for `GET /search`. */
export type SearchFeaturesParams = {
  readonly scope: "feature";
  readonly q: string;
  readonly status?: FeatureStatus;
  readonly tags?: string;
  readonly products?: string;
};

/** Query parameters for `GET /users`. */
export type ListUsersParams = {
  readonly role: UserRole;
  readonly account?: number;
  readonly start?: number;
  readonly limit?: number;
  readonly order_by?: string;
  readonly order_dir?: "asc" | "desc";
};

/** Body for `POST /users/invite_end_user`. */
export type InviteEndUserBody = {
  readonly account_external_id?: string;
  readonly account_name?: string;
  readonly account_status: AccountStatus;
  readonly email?: string;
  readonly full_name?: string;
  readonly monthly_value?: number;
  readonly send_invite?: boolean;
  readonly user_external_id?: string;
};

/** Body for `POST /users/invite_vendor_user`. */
export type InviteVendorUserBody = {
  readonly email: string;
  readonly full_name: string;
  readonly external_id?: string;
  readonly permission_group_id?: number;
  readonly team?: string;
};

/** Query parameters for `GET /users/search`. */
export type SearchUsersParams = {
  readonly external_id?: string;
  readonly email?: string;
  readonly role?: UserRole;
};

/** Body for `PUT /users/{id}`. */
export type UpdateUserBody = {
  readonly email?: string;
  readonly external_id?: string;
  readonly name?: string;
  readonly permission_group_id?: number;
};

/** Body for `POST /vendor_users`. */
export type VendorUserBody = {
  readonly email?: string;
  readonly external_id?: string;
  readonly full_name?: string;
  readonly permission_group_id?: number;
  readonly team?: string;
};

/** Query parameters for `GET /votes`. */
export type ListVotesParams = {
  readonly user_id?: number;
  readonly feature_id?: number;
  readonly positive?: boolean;
  readonly negative?: boolean;
  readonly offset?: number;
  readonly limit?: number;
};

/** Body for `POST /votes`. */
export type UpdateVotesBody = {
  readonly user_id?: string;
  readonly votes?: readonly FeatureVote[];
};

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

const DEFAULT_BASE_URL = "https://api.feedback.eu.pendo.io";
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

function fillPath(template: string, params: Readonly<Record<string, string | number>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(String(value));
  });
}

interface SendOptions<Q extends object> {
  readonly query?: Q;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
  readonly auth?: boolean;
  readonly headers?: Readonly<Record<string, string>>;
}

/**
 * Typed client for the Pendo Feedback API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.PENDO_API_KEY });
 * const accounts = await client.listAccounts({ limit: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly authMode: "header" | "query";
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.authMode = options.authMode ?? "header";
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

  /** `GET /accounts` — query accounts. */
  async listAccounts(params: ListAccountsParams = {}, options: RequestOptions = {}): Promise<Account[]> {
    return this.send<Account[]>("GET", "/accounts", { query: params, signal: options.signal });
  }

  /** `DELETE /accounts/{id}` — delete an Account. */
  async deleteAccount(id: number, options: RequestOptions = {}): Promise<Account> {
    return this.send<Account>("DELETE", fillPath("/accounts/{id}", { id }), { signal: options.signal });
  }

  /** `GET /accounts/{id}` — get an Account. */
  async getAccount(id: number, options: RequestOptions = {}): Promise<Account> {
    return this.send<Account>("GET", fillPath("/accounts/{id}", { id }), { signal: options.signal });
  }

  /** `PUT /accounts/{id}` — update an Account. */
  async updateAccount(
    id: number,
    body: UpdateAccountBody = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send<unknown>("PUT", fillPath("/accounts/{id}", { id }), {
      body,
      signal: options.signal,
    });
  }

  /** `DELETE /accounts/{id}/tags` — delete custom Account tags. */
  async deleteAccountTags(id: number, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("DELETE", fillPath("/accounts/{id}/tags", { id }), {
      signal: options.signal,
    });
  }

  /** `GET /accounts/{id}/tags` — get custom Account tags. */
  async getAccountTags(id: number, options: RequestOptions = {}): Promise<TagGroup[]> {
    return this.send<TagGroup[]>("GET", fillPath("/accounts/{id}/tags", { id }), {
      signal: options.signal,
    });
  }

  /** `POST /accounts/{id}/tags` — overwrite custom Account tags. */
  async setAccountTags(
    id: number,
    tags: Tags,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send<unknown>("POST", fillPath("/accounts/{id}/tags", { id }), {
      body: tags,
      signal: options.signal,
    });
  }

  /** `GET /comments` — fetch Comment records for a case. */
  async listComments(params: ListCommentsParams, options: RequestOptions = {}): Promise<Comment[]> {
    return this.send<Comment[]>("GET", "/comments", { query: params, signal: options.signal });
  }

  /** `GET /features` — query features. */
  async listFeatures(params: ListFeaturesParams = {}, options: RequestOptions = {}): Promise<Feature[]> {
    return this.send<Feature[]>("GET", "/features", { query: params, signal: options.signal });
  }

  /** `GET /features/{id}` — get a Feature by ID. */
  async getFeature(id: number, options: RequestOptions = {}): Promise<Feature> {
    return this.send<Feature>("GET", fillPath("/features/{id}", { id }), { signal: options.signal });
  }

  /** `DELETE /features/{id}/tags` — delete custom Feature tags. */
  async deleteFeatureTags(id: number, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("DELETE", fillPath("/features/{id}/tags", { id }), {
      signal: options.signal,
    });
  }

  /** `GET /features/{id}/tags` — get custom Feature tags. */
  async getFeatureTags(id: number, options: RequestOptions = {}): Promise<TagGroup[]> {
    return this.send<TagGroup[]>("GET", fillPath("/features/{id}/tags", { id }), {
      signal: options.signal,
    });
  }

  /** `POST /features/{id}/tags` — overwrite custom Feature tags. */
  async setFeatureTags(id: number, tags: Tags, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", fillPath("/features/{id}/tags", { id }), {
      body: tags,
      signal: options.signal,
    });
  }

  /** `GET /health-check/ping` — unauthenticated API health check. */
  async healthCheckPing(options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("GET", "/health-check/ping", { auth: false, signal: options.signal });
  }

  /** `POST /hooks` — subscribe to webhooks. */
  async subscribeWebhook(body: WebhookSubscription, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/hooks", { body, signal: options.signal });
  }

  /** `POST /hooks/unsubscribe` — unsubscribe from a webhook. */
  async unsubscribeWebhook(
    body: WebhookUnsubscription,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send<unknown>("POST", "/hooks/unsubscribe", { body, signal: options.signal });
  }

  /** `GET /search` — search features. */
  async searchFeatures(
    params: SearchFeaturesParams,
    options: RequestOptions = {}
  ): Promise<Feature[]> {
    return this.send<Feature[]>("GET", "/search", { query: params, signal: options.signal });
  }

  /** `GET /users` — fetch User records. */
  async listUsers(params: ListUsersParams, options: RequestOptions = {}): Promise<User[]> {
    return this.send<User[]>("GET", "/users", { query: params, signal: options.signal });
  }

  /** `POST /users` — create or update an EndUser and Account in one call. */
  async pingEndUser(body: EndUserPing, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/users", { body, signal: options.signal });
  }

  /** `POST /users/invite_end_user` — invite an EndUser. */
  async inviteEndUser(body: InviteEndUserBody, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/users/invite_end_user", {
      body,
      signal: options.signal,
    });
  }

  /** `POST /users/invite_vendor_user` — invite a VendorUser. */
  async inviteVendorUser(
    body: InviteVendorUserBody,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send<unknown>("POST", "/users/invite_vendor_user", {
      body,
      signal: options.signal,
    });
  }

  /** `GET /users/search` — find a User with a query. */
  async searchUsers(params: SearchUsersParams = {}, options: RequestOptions = {}): Promise<User> {
    return this.send<User>("GET", "/users/search", { query: params, signal: options.signal });
  }

  /** `DELETE /users/{id}` — delete a User. */
  async deleteUser(id: number, options: RequestOptions = {}): Promise<User> {
    return this.send<User>("DELETE", fillPath("/users/{id}", { id }), { signal: options.signal });
  }

  /** `GET /users/{id}` — get a User record. */
  async getUser(id: number, options: RequestOptions = {}): Promise<User> {
    return this.send<User>("GET", fillPath("/users/{id}", { id }), { signal: options.signal });
  }

  /** `PUT /users/{id}` — update a User. */
  async updateUser(id: number, body: UpdateUserBody = {}, options: RequestOptions = {}): Promise<User> {
    return this.send<User>("PUT", fillPath("/users/{id}", { id }), {
      body,
      signal: options.signal,
    });
  }

  /** `DELETE /users/{id}/tags` — delete custom User tags. */
  async deleteUserTags(id: number, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("DELETE", fillPath("/users/{id}/tags", { id }), {
      signal: options.signal,
    });
  }

  /** `GET /users/{id}/tags` — get custom User tags. */
  async getUserTags(id: number, options: RequestOptions = {}): Promise<TagGroup[]> {
    return this.send<TagGroup[]>("GET", fillPath("/users/{id}/tags", { id }), {
      signal: options.signal,
    });
  }

  /** `POST /users/{id}/tags` — overwrite custom User tags. */
  async setUserTags(id: number, tags: Tags, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", fillPath("/users/{id}/tags", { id }), {
      body: tags,
      signal: options.signal,
    });
  }

  /** `POST /vendor_users` — create or update a team member by external_id. */
  async upsertVendorUser(body: VendorUserBody, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/vendor_users", { body, signal: options.signal });
  }

  /** `GET /votes` — query Vote records. */
  async listVotes(params: ListVotesParams = {}, options: RequestOptions = {}): Promise<Vote[]> {
    return this.send<Vote[]>("GET", "/votes", { query: params, signal: options.signal });
  }

  /** `POST /votes` — update votes for a User. */
  async updateVotes(body: UpdateVotesBody, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/votes", { body, signal: options.signal });
  }

  private async send<T, Q extends object = Record<string, QueryValue>>(
    method: string,
    path: string,
    options: SendOptions<Q> = {}
  ): Promise<T> {
    const query: Record<string, QueryValue> = {};
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        query[key] = value;
      }
    }
    if (options.auth !== false && this.apiKey !== undefined && this.authMode === "query") {
      query["auth-token"] = this.apiKey;
    }

    const url = this.buildUrl(path, query);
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
        if (options.auth !== false && this.apiKey !== undefined && this.authMode === "header") {
          headers.set("auth-token", sanitizeHeaderValue(this.apiKey));
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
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
