import {
  SingleFlight,
  assertSafeHeader,
  assertSafeJson,
  assertSafePathParam,
  assertSafeQueryKey,
  assertSafeQueryValue,
  redactSecret,
} from "./security";

/**
 * Zero-dependency TypeScript SDK for the Ritc API ("Rules in the Cloud").
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers`,
 * `AbortController` and `setTimeout`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Ritc OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/actions", operationId: "listActions" },
  { method: "POST", path: "/actions", operationId: "addAction" },
  { method: "DELETE", path: "/actions/{action_id}", operationId: "removeAction" },
  { method: "GET", path: "/actions/{action_id}", operationId: "getAction" },
  { method: "PATCH", path: "/actions/{action_id}", operationId: "updateAction" },
  { method: "GET", path: "/admin", operationId: "admin" },
  { method: "POST", path: "/admin/log", operationId: "logInRitc" },
  { method: "GET", path: "/admin/ping", operationId: "pingRitc" },
  { method: "GET", path: "/apps", operationId: "listApps" },
  { method: "POST", path: "/apps", operationId: "addApp" },
  { method: "GET", path: "/apps/channels/users", operationId: "listAppChannels" },
  { method: "GET", path: "/apps/channels/{channel_id}/users", operationId: "listAppChannelUsers" },
  { method: "GET", path: "/apps/channels/{channel_id}/users/{user_id}", operationId: "getAppChannelUser" },
  { method: "POST", path: "/apps/channels/{channel_id}/users/{user_id}", operationId: "addAppChannelUser" },
  { method: "GET", path: "/apps/ext/api/credentials", operationId: "listChannelExternalCredentials" },
  { method: "POST", path: "/apps/ext/api/credentials", operationId: "addChannelExternalCredentials" },
  { method: "DELETE", path: "/apps/ext/api/credentials/{channel_id}", operationId: "removeChannelExternalCredentials" },
  { method: "GET", path: "/apps/ext/api/credentials/{channel_id}", operationId: "getChannelExternalCredentials" },
  { method: "PATCH", path: "/apps/ext/api/credentials/{channel_id}", operationId: "updateChannelExternalCredentials" },
  { method: "POST", path: "/apps/rulegroup/run/{rule_id_list}", operationId: "runRuleGroup" },
  { method: "POST", path: "/apps/rules/run", operationId: "runApp" },
  { method: "DELETE", path: "/apps/{app_id}", operationId: "removeApp" },
  { method: "GET", path: "/apps/{app_id}", operationId: "getApp" },
  { method: "PATCH", path: "/apps/{app_id}", operationId: "updateApp" },
  { method: "GET", path: "/channels", operationId: "listChannels" },
  { method: "POST", path: "/channels", operationId: "addChannel" },
  { method: "GET", path: "/channels/anonymous", operationId: "listAnonymousChannels" },
  { method: "DELETE", path: "/channels/{channel_id}", operationId: "removeChannel" },
  { method: "GET", path: "/channels/{channel_id}", operationId: "getChannel" },
  { method: "PATCH", path: "/channels/{channel_id}", operationId: "updateChannel" },
  { method: "GET", path: "/channels/{channel_id}/functions", operationId: "listChannelFunctions" },
  { method: "POST", path: "/channels/{channel_id}/functions", operationId: "addChannelFunction" },
  { method: "GET", path: "/channels/{channel_id}/functions/{function_id}", operationId: "getChannelFunction" },
  { method: "POST", path: "/orgs", operationId: "addOrganization" },
  { method: "GET", path: "/orgs/me", operationId: "getMyOrganization" },
  { method: "GET", path: "/rules", operationId: "listRules" },
  { method: "POST", path: "/rules", operationId: "addRule" },
  { method: "DELETE", path: "/rules/{rule_id}", operationId: "removeRule" },
  { method: "GET", path: "/rules/{rule_id}", operationId: "getRule" },
  { method: "PATCH", path: "/rules/{rule_id}", operationId: "updateRule" },
  { method: "POST", path: "/rules/{rule_id}/run", operationId: "runRule" },
  { method: "GET", path: "/triggers", operationId: "listTriggers" },
  { method: "POST", path: "/triggers", operationId: "addTrigger" },
  { method: "DELETE", path: "/triggers/{trigger_id}", operationId: "removeTrigger" },
  { method: "GET", path: "/triggers/{trigger_id}", operationId: "getTrigger" },
  { method: "PATCH", path: "/triggers/{trigger_id}", operationId: "updateTrigger" },
  { method: "GET", path: "/users", operationId: "listAppUsers" },
  { method: "POST", path: "/users", operationId: "addAppUser" },
  { method: "GET", path: "/users/admin", operationId: "listAdminUsers" },
  { method: "POST", path: "/users/admin", operationId: "addAdminUser" },
  { method: "DELETE", path: "/users/admin/{user_id}", operationId: "removeAdminUser" },
  { method: "GET", path: "/users/admin/{user_id}", operationId: "getAdminUser" },
  { method: "PATCH", path: "/users/admin/{user_id}", operationId: "updateAdminUser" },
  { method: "POST", path: "/users/authenticate/{user_id}/channel/{channel_id}", operationId: "authenticateAppUserForChannel" },
  { method: "DELETE", path: "/users/{user_id}", operationId: "removeAppUser" },
  { method: "GET", path: "/users/{user_id}", operationId: "getAppUser" },
  { method: "PATCH", path: "/users/{user_id}", operationId: "updateAppUser" },
  { method: "GET", path: "/users/{user_id}/channels", operationId: "listAppUserChannels" },
  { method: "POST", path: "/users/{user_id}/channels", operationId: "addAppUserToChannel" },
  { method: "DELETE", path: "/users/{user_id}/channels/{channel_id}", operationId: "removeAppUserFromChannel" },
  { method: "GET", path: "/users/{user_id}/channels/{channel_id}", operationId: "getAppUserChannel" },
  { method: "GET", path: "/users/{user_id}/rules", operationId: "listAppUserRules" },
  { method: "DELETE", path: "/users/{user_id}/rules/{rule_id}", operationId: "removeAppUserFromRule" },
  { method: "GET", path: "/users/{user_id}/rules/{rule_id}", operationId: "getAppUserRule" },
  { method: "POST", path: "/users/{user_id}/rules/{rule_id}", operationId: "addAppUserToRule" },
  { method: "POST", path: "/users/{user_id}/rules/{rule_id}/run", operationId: "runRuleForAppUser" },
];

/** JSON scalar. */
export type JsonPrimitive = string | number | boolean | null;

/** Free-form JSON object decoded from an API payload. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Any JSON value produced by the Ritc API. */
export type JsonValue = JsonPrimitive | JsonObject | JsonValue[];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters substituted into an endpoint template. */
export type PathParams = Readonly<Record<string, string | number>>;

/** Query parameters appended to an endpoint URL. */
export type QueryParams = Readonly<Record<string, QueryValue>>;

/** Per-call payload describing path, query and body values. */
export interface CallParams {
  readonly path?: PathParams;
  readonly query?: QueryParams;
  readonly body?: unknown;
}

/** Constructor options for {@link RitcClient}. */
export interface ClientOptions {
  /** API root, defaults to the server declared by the OpenAPI document. */
  baseUrl?: string;
  /** API key sent in the `Authorization` header. */
  apiKey?: string;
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
  /**
   * Credential refresher invoked once for a burst of 401 responses.
   *
   * Concurrent callers share a single in-flight refresh (single-flight), so a
   * token cannot be refreshed twice in parallel or leak a stale value.
   */
  refreshAuth?: () => Promise<string>;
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

/** Lifecycle status shared by most Ritc resources. */
export type Status = "active" | "inactive";

/** Authentication type of an external credential. */
export type AuthType = "apikey" | "basic" | "none" | "oauth2";

/** Kind of channel function backing an action or trigger. */
export type ApiType = "Internal" | "REST" | "SDK";

/** HTTP verb supported by channel functions. */
export type FunctionHttpMethod = "DELETE" | "GET" | "PATCH" | "POST";

/** Serialisation of a channel function response. */
export type ResponseFormat = "Html" | "Json" | "Text" | "Xml";

/** Subscription plan of an organisation. */
export type Plan = "free" | "basic";

/** Function kind: action or trigger. */
export type FunctionType = "action" | "trigger";

/** Admin user kind. */
export type AdminUserType = "admin" | "guest";

/** Short representation of an action. */
export interface ActionShortResponse {
  readonly channelId?: string;
  readonly createdDate?: string;
  readonly description?: string;
  readonly functionId?: string;
  readonly id?: string;
  readonly modifiedDate?: string;
  readonly name?: string;
  readonly status?: Status;
}

/** Full representation of an action. */
export interface ActionFullResponse {
  readonly channelId?: number;
  readonly codes?: JsonObject;
  readonly createdDate?: string;
  readonly description?: string;
  readonly functionId?: string;
  readonly id?: number;
  readonly modifiedDate?: string;
  readonly name?: string;
  readonly parameters?: JsonObject;
  readonly status?: Status;
}

/** Action creation and update payload. */
export interface ActionInput {
  readonly name: string;
  readonly channelId: number;
  readonly functionId: string;
  readonly codes?: JsonObject;
  readonly desc?: string;
  readonly parameters?: JsonObject;
}

/** App representation. */
export interface AppResponse {
  readonly apiKey?: string;
  readonly createdDate?: string;
  readonly description?: string;
  readonly id?: string;
  readonly modifiedDate?: string;
  readonly name?: string;
  readonly status?: Status;
}

/** App creation and update payload. */
export interface AppInput {
  readonly desc?: string;
  readonly name?: string;
}

/** App channel assignment. */
export interface AppChannelResponse {
  readonly channelId?: number;
  readonly createdDate?: string;
  readonly id?: number;
  readonly status?: Status;
  readonly userId?: number;
}

/** External credentials attached to an app channel. */
export interface AppExternalCredentialsResponse {
  readonly authType?: AuthType;
  readonly channel_id?: string;
  readonly credentials?: JsonObject;
  readonly id?: string;
  readonly name?: string;
}

/** External credentials creation and update payload. */
export interface AppExternalCredentialsInput {
  readonly authType?: AuthType;
  readonly channel_id?: string;
  readonly credentials?: JsonObject;
  readonly name?: string;
}

/** Channel representation. */
export interface ChannelResponse {
  readonly description?: string;
  readonly functions?: FunctionResponse[];
  readonly id?: string;
  readonly name?: string;
  readonly type?: JsonObject;
}

/** Channel creation payload. */
export interface ChannelInput {
  readonly description?: string;
  readonly functions?: JsonObject[];
  readonly id?: string;
  readonly name?: string;
  readonly type?: JsonObject;
}

/** Channel function representation. */
export interface FunctionResponse {
  readonly apiType?: ApiType;
  readonly description?: string;
  readonly endpoint?: string;
  readonly httpMethod?: FunctionHttpMethod;
  readonly id?: string;
  readonly name?: string;
  readonly requestParameters?: RequestParameter[];
  readonly responseFormat?: ResponseFormat;
  readonly type?: FunctionType;
}

/** Parameter consumed by a channel function. */
export interface RequestParameter {
  readonly description?: string;
  readonly fieldType?: string;
  readonly label?: string;
  readonly name?: string;
  readonly schema?: JsonObject;
}

/** Channel function creation payload. */
export interface FunctionInput {
  readonly apiType?: ApiType;
  readonly desc?: string;
  readonly endpoint?: string;
  readonly httpMethod?: FunctionHttpMethod;
  readonly name?: string;
  readonly requestParameters?: RequestParameter[];
  readonly responseFormat?: ResponseFormat;
  readonly type?: FunctionType;
}

/** Organisation representation. */
export interface OrgResponse {
  readonly createdDate?: string;
  readonly id?: string;
  readonly modifiedDate?: string;
  readonly name?: string;
  readonly plan?: Plan;
  readonly planCat?: JsonObject;
  readonly status?: string;
  readonly type?: JsonObject;
}

/** Organisation creation payload. */
export interface OrgInput {
  readonly name: string;
  readonly desc?: string;
  readonly type?: string;
}

/** Short representation of a rule. */
export interface RuleShortResponse {
  readonly createdDate?: string;
  readonly description?: string;
  readonly id?: number;
  readonly modifiedDate?: string;
  readonly name?: string;
  readonly status?: Status;
}

/** Full representation of a rule. */
export interface RuleFullResponse {
  readonly actions?: ActionShortResponse[];
  readonly createdDate?: string;
  readonly description?: string;
  readonly id?: number;
  readonly modifiedDate?: string;
  readonly name?: string;
  readonly status?: Status;
  readonly triggers?: TriggerShortResponse[];
}

/** Rule creation and update payload. */
export interface RuleInput {
  readonly actionIds?: string;
  readonly description?: string;
  readonly name?: string;
  readonly status?: Status;
  readonly triggerIds?: string;
}

/** Result of running a rule. */
export interface RuleResults {
  readonly id?: string;
  readonly name?: string;
  readonly type?: FunctionType;
}

/** Initial data forwarded when running rules. */
export interface RuleGroupRunInput {
  readonly [key: string]: unknown;
}

/** Short representation of a trigger. */
export interface TriggerShortResponse {
  readonly channelId?: number;
  readonly createdDate?: string;
  readonly description?: string;
  readonly functionId?: string;
  readonly id?: number;
  readonly modifiedDate?: string;
  readonly name?: string;
  readonly status?: Status;
}

/** Full representation of a trigger. */
export interface TriggerFullResponse {
  readonly channelId?: number;
  readonly codes?: JsonObject;
  readonly createdDate?: string;
  readonly description?: string;
  readonly functionId?: string;
  readonly id?: number;
  readonly modifiedDate?: string;
  readonly name?: string;
  readonly parameters?: JsonObject;
  readonly status?: Status;
}

/** Trigger creation and update payload. */
export interface TriggerInput {
  readonly name: string;
  readonly channelId: number;
  readonly functionId: string;
  readonly codes?: JsonObject;
  readonly desc?: string;
  readonly parameters?: JsonObject;
}

/** App user representation. */
export interface AppUserResponse {
  readonly createdDate?: string;
  readonly description?: string;
  readonly id?: string;
  readonly modifiedDate?: string;
  readonly name?: string;
  readonly status?: Status;
}

/** App user creation and update payload. */
export interface AppUserInput {
  readonly config?: JsonObject;
  readonly name?: string;
  readonly password?: string;
}

/** Admin user representation. */
export interface AdminUserResponse {
  readonly createdDate?: string;
  readonly email?: string;
  readonly id?: number;
  readonly modifiedDate?: string;
  readonly name?: string;
  readonly status?: Status;
}

/** Admin user creation and update payload. */
export interface AdminUserInput {
  readonly email?: string;
  readonly password?: string;
  readonly type?: AdminUserType;
}

/** Channel membership of an app user. */
export interface UserChannel {
  readonly channelId?: number;
  readonly userId?: number;
}

/** Authorisation URL handed back by the authenticate endpoint. */
export interface AuthorizeUrlResponse {
  readonly url?: string;
}

const DEFAULT_BASE_URL = "https://api.ritc.io";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function fillPath(template: string, params: PathParams = {}): string {
  return template.replace(/\{([^}]+)\}/g, (match: string, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name} (${match})`);
    }
    return encodeURIComponent(assertSafePathParam(name, value));
  });
}

/**
 * Typed client for the Ritc API.
 *
 * @example
 * const client = new RitcClient({ apiKey: process.env.RITC_API_KEY });
 * const channels = await client.listChannels();
 */
export class RitcClient {
  readonly baseUrl: string;
  private apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly refreshAuth: (() => Promise<string>) | undefined;
  private readonly refreshFlight = new SingleFlight<string>();

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.refreshAuth = options.refreshAuth;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: QueryParams): URL {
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
        const safeKey = assertSafeQueryKey(key);
        url.searchParams.set(safeKey, assertSafeQueryValue(safeKey, String(value)));
      }
    }
    return url;
  }

  /** Validate a request body before it is serialised. */
  private serializeBody(body: unknown): string {
    assertSafeJson(body);
    return JSON.stringify(body);
  }

  /** Mask any credential the client currently holds. */
  private redact(input: string): string {
    return redactSecret(input, this.apiKey === undefined ? [] : [this.apiKey]);
  }

  /**
   * Refresh the credential at most once for a burst of concurrent callers.
   *
   * The single-flight guard means N parallel 401s trigger exactly one refresh
   * call; every caller receives the same fresh token.
   */
  private refreshCredential(): Promise<string> {
    const refresher = this.refreshAuth;
    if (refresher === undefined) {
      return Promise.reject(new Error("No credential refresher configured"));
    }
    return this.refreshFlight.run(async () => {
      const next = await refresher();
      assertSafeHeader("Authorization", next);
      this.apiKey = next;
      return next;
    });
  }

  /** Execute any operation described by {@link SDK_ENDPOINTS}. */
  async request<T>(
    method: string,
    pathTemplate: string,
    params: CallParams = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const path = fillPath(pathTemplate, params.path);
    const url = this.buildUrl(path, params.query);
    const payload = params.body === undefined ? undefined : this.serializeBody(params.body);
    let lastError: unknown = null;
    let refreshed = false;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          assertSafeHeader(key, value);
          headers.set(key, value);
        }
        headers.set("Accept", "application/json");
        if (this.apiKey !== undefined && this.apiKey.length > 0) {
          assertSafeHeader("Authorization", this.apiKey);
          headers.set("Authorization", this.apiKey);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && !refreshed && this.refreshAuth !== undefined) {
          refreshed = true;
          try {
            await this.refreshCredential();
          } catch (refreshError) {
            const raw = refreshError instanceof Error ? refreshError.message : "credential refresh failed";
            throw new ApiError(this.redact(raw), 401, undefined);
          }
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(this.redact(`HTTP ${response.status} for ${method} ${path}`), response.status, parsed);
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

  // ----- Actions -----

  /** `GET /actions` — list actions. */
  listActions(options: RequestOptions = {}): Promise<ActionShortResponse[]> {
    return this.request<ActionShortResponse[]>("GET", "/actions", {}, options);
  }

  /** `POST /actions` — create a new action. */
  addAction(body: ActionInput, options: RequestOptions = {}): Promise<ActionShortResponse> {
    return this.request<ActionShortResponse>("POST", "/actions", { body }, options);
  }

  /** `DELETE /actions/{action_id}` — delete an action. */
  removeAction(actionId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/actions/{action_id}", { path: { action_id: actionId } }, options);
  }

  /** `GET /actions/{action_id}` — get an action. */
  getAction(actionId: string, options: RequestOptions = {}): Promise<ActionFullResponse[]> {
    return this.request<ActionFullResponse[]>("GET", "/actions/{action_id}", { path: { action_id: actionId } }, options);
  }

  /** `PATCH /actions/{action_id}` — update an action. */
  updateAction(actionId: string, body: ActionInput, options: RequestOptions = {}): Promise<ActionShortResponse> {
    return this.request<ActionShortResponse>(
      "PATCH",
      "/actions/{action_id}",
      { path: { action_id: actionId }, body },
      options
    );
  }

  // ----- Admin -----

  /** `GET /admin` — ping the server. */
  admin(options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/admin", {}, options);
  }

  /** `POST /admin/log` — log a message. */
  logInRitc(body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/admin/log", { body }, options);
  }

  /** `GET /admin/ping` — ping the server. */
  pingRitc(options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/admin/ping", {}, options);
  }

  // ----- Apps -----

  /** `GET /apps` — get apps information. */
  listApps(options: RequestOptions = {}): Promise<AppResponse[]> {
    return this.request<AppResponse[]>("GET", "/apps", {}, options);
  }

  /** `POST /apps` — create a new app. */
  addApp(body: AppInput, options: RequestOptions = {}): Promise<AppResponse> {
    return this.request<AppResponse>("POST", "/apps", { body }, options);
  }

  /** `GET /apps/channels/users` — get app channels. */
  listAppChannels(options: RequestOptions = {}): Promise<AppChannelResponse[]> {
    return this.request<AppChannelResponse[]>("GET", "/apps/channels/users", {}, options);
  }

  /** `GET /apps/channels/{channel_id}/users` — get users of a channel. */
  listAppChannelUsers(channelId: string, options: RequestOptions = {}): Promise<AppChannelResponse[]> {
    return this.request<AppChannelResponse[]>(
      "GET",
      "/apps/channels/{channel_id}/users",
      { path: { channel_id: channelId } },
      options
    );
  }

  /** `GET /apps/channels/{channel_id}/users/{user_id}` — get one user of a channel. */
  getAppChannelUser(channelId: string, userId: string, options: RequestOptions = {}): Promise<AppChannelResponse[]> {
    return this.request<AppChannelResponse[]>(
      "GET",
      "/apps/channels/{channel_id}/users/{user_id}",
      { path: { channel_id: channelId, user_id: userId } },
      options
    );
  }

  /** `POST /apps/channels/{channel_id}/users/{user_id}` — create a user channel. */
  addAppChannelUser(channelId: string, userId: string, options: RequestOptions = {}): Promise<AppChannelResponse> {
    return this.request<AppChannelResponse>(
      "POST",
      "/apps/channels/{channel_id}/users/{user_id}",
      { path: { channel_id: channelId, user_id: userId } },
      options
    );
  }

  /** `GET /apps/ext/api/credentials` — get external credentials. */
  listChannelExternalCredentials(options: RequestOptions = {}): Promise<AppExternalCredentialsResponse[]> {
    return this.request<AppExternalCredentialsResponse[]>("GET", "/apps/ext/api/credentials", {}, options);
  }

  /** `POST /apps/ext/api/credentials` — create external credentials. */
  addChannelExternalCredentials(
    body: AppExternalCredentialsInput,
    options: RequestOptions = {}
  ): Promise<AppExternalCredentialsResponse> {
    return this.request<AppExternalCredentialsResponse>("POST", "/apps/ext/api/credentials", { body }, options);
  }

  /** `DELETE /apps/ext/api/credentials/{channel_id}` — delete credentials of a channel. */
  removeChannelExternalCredentials(channelId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/apps/ext/api/credentials/{channel_id}",
      { path: { channel_id: channelId } },
      options
    );
  }

  /** `GET /apps/ext/api/credentials/{channel_id}` — get credentials of a channel. */
  getChannelExternalCredentials(
    channelId: string,
    options: RequestOptions = {}
  ): Promise<AppExternalCredentialsResponse[]> {
    return this.request<AppExternalCredentialsResponse[]>(
      "GET",
      "/apps/ext/api/credentials/{channel_id}",
      { path: { channel_id: channelId } },
      options
    );
  }

  /** `PATCH /apps/ext/api/credentials/{channel_id}` — update credentials of a channel. */
  updateChannelExternalCredentials(
    channelId: string,
    body: AppExternalCredentialsInput,
    options: RequestOptions = {}
  ): Promise<AppExternalCredentialsResponse> {
    return this.request<AppExternalCredentialsResponse>(
      "PATCH",
      "/apps/ext/api/credentials/{channel_id}",
      { path: { channel_id: channelId }, body },
      options
    );
  }

  /** `POST /apps/rulegroup/run/{rule_id_list}` — run a rule group. */
  runRuleGroup(
    ruleIdList: string,
    params: { breakWhenRuleFires?: boolean; body?: RuleGroupRunInput } = {},
    options: RequestOptions = {}
  ): Promise<RuleResults[]> {
    return this.request<RuleResults[]>(
      "POST",
      "/apps/rulegroup/run/{rule_id_list}",
      {
        path: { rule_id_list: ruleIdList },
        query: { break_when_rule_fires: params.breakWhenRuleFires },
        body: params.body,
      },
      options
    );
  }

  /** `POST /apps/rules/run` — run active app rules. */
  runApp(
    params: { breakWhenRuleFires?: boolean; body?: RuleGroupRunInput } = {},
    options: RequestOptions = {}
  ): Promise<RuleResults[]> {
    return this.request<RuleResults[]>(
      "POST",
      "/apps/rules/run",
      { query: { break_when_rule_fires: params.breakWhenRuleFires }, body: params.body },
      options
    );
  }

  /** `DELETE /apps/{app_id}` — delete an app. */
  removeApp(appId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/apps/{app_id}", { path: { app_id: appId } }, options);
  }

  /** `GET /apps/{app_id}` — get app information. */
  getApp(appId: string, options: RequestOptions = {}): Promise<AppResponse[]> {
    return this.request<AppResponse[]>("GET", "/apps/{app_id}", { path: { app_id: appId } }, options);
  }

  /** `PATCH /apps/{app_id}` — update an app. */
  updateApp(appId: string, body: AppInput, options: RequestOptions = {}): Promise<AppResponse> {
    return this.request<AppResponse>("PATCH", "/apps/{app_id}", { path: { app_id: appId }, body }, options);
  }

  // ----- Channels -----

  /** `GET /channels` — retrieve channels. */
  listChannels(options: RequestOptions = {}): Promise<ChannelResponse[]> {
    return this.request<ChannelResponse[]>("GET", "/channels", {}, options);
  }

  /** `POST /channels` — create a channel. */
  addChannel(body: ChannelInput, options: RequestOptions = {}): Promise<ChannelResponse> {
    return this.request<ChannelResponse>("POST", "/channels", { body }, options);
  }

  /** `GET /channels/anonymous` — retrieve channels anonymously. */
  listAnonymousChannels(options: RequestOptions = {}): Promise<ChannelResponse[]> {
    return this.request<ChannelResponse[]>("GET", "/channels/anonymous", {}, options);
  }

  /** `DELETE /channels/{channel_id}` — delete a channel. */
  removeChannel(channelId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/channels/{channel_id}", { path: { channel_id: channelId } }, options);
  }

  /** `GET /channels/{channel_id}` — get channel information. */
  getChannel(channelId: string, options: RequestOptions = {}): Promise<ChannelResponse[]> {
    return this.request<ChannelResponse[]>("GET", "/channels/{channel_id}", { path: { channel_id: channelId } }, options);
  }

  /** `PATCH /channels/{channel_id}` — update a channel. */
  updateChannel(channelId: string, body: RuleInput, options: RequestOptions = {}): Promise<ChannelResponse> {
    return this.request<ChannelResponse>(
      "PATCH",
      "/channels/{channel_id}",
      { path: { channel_id: channelId }, body },
      options
    );
  }

  /** `GET /channels/{channel_id}/functions` — retrieve channel functions. */
  listChannelFunctions(channelId: string, options: RequestOptions = {}): Promise<FunctionResponse[]> {
    return this.request<FunctionResponse[]>(
      "GET",
      "/channels/{channel_id}/functions",
      { path: { channel_id: channelId } },
      options
    );
  }

  /** `POST /channels/{channel_id}/functions` — create a channel function. */
  addChannelFunction(
    channelId: string,
    body: FunctionInput,
    options: RequestOptions = {}
  ): Promise<FunctionResponse> {
    return this.request<FunctionResponse>(
      "POST",
      "/channels/{channel_id}/functions",
      { path: { channel_id: channelId }, body },
      options
    );
  }

  /** `GET /channels/{channel_id}/functions/{function_id}` — get channel function information. */
  getChannelFunction(
    channelId: string,
    functionId: string,
    options: RequestOptions = {}
  ): Promise<FunctionResponse[]> {
    return this.request<FunctionResponse[]>(
      "GET",
      "/channels/{channel_id}/functions/{function_id}",
      { path: { channel_id: channelId, function_id: functionId } },
      options
    );
  }

  // ----- Orgs -----

  /** `POST /orgs` — create an org. */
  addOrganization(body: OrgInput, options: RequestOptions = {}): Promise<OrgResponse[]> {
    return this.request<OrgResponse[]>("POST", "/orgs", { body }, options);
  }

  /** `GET /orgs/me` — get org information. */
  getMyOrganization(options: RequestOptions = {}): Promise<OrgResponse[]> {
    return this.request<OrgResponse[]>("GET", "/orgs/me", {}, options);
  }

  // ----- Rules -----

  /** `GET /rules` — list rules. */
  listRules(options: RequestOptions = {}): Promise<RuleShortResponse[]> {
    return this.request<RuleShortResponse[]>("GET", "/rules", {}, options);
  }

  /** `POST /rules` — create a new rule. */
  addRule(body: RuleInput, options: RequestOptions = {}): Promise<RuleFullResponse> {
    return this.request<RuleFullResponse>("POST", "/rules", { body }, options);
  }

  /** `DELETE /rules/{rule_id}` — delete a rule. */
  removeRule(ruleId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/rules/{rule_id}", { path: { rule_id: ruleId } }, options);
  }

  /** `GET /rules/{rule_id}` — get a rule. */
  getRule(ruleId: string, options: RequestOptions = {}): Promise<RuleFullResponse[]> {
    return this.request<RuleFullResponse[]>("GET", "/rules/{rule_id}", { path: { rule_id: ruleId } }, options);
  }

  /** `PATCH /rules/{rule_id}` — update a rule. */
  updateRule(ruleId: string, body: RuleInput, options: RequestOptions = {}): Promise<RuleFullResponse> {
    return this.request<RuleFullResponse>("PATCH", "/rules/{rule_id}", { path: { rule_id: ruleId }, body }, options);
  }

  /** `POST /rules/{rule_id}/run` — run a rule. */
  runRule(ruleId: string, body?: RuleGroupRunInput, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/rules/{rule_id}/run", { path: { rule_id: ruleId }, body }, options);
  }

  // ----- Triggers -----

  /** `GET /triggers` — triggers in an app. */
  listTriggers(options: RequestOptions = {}): Promise<TriggerShortResponse[]> {
    return this.request<TriggerShortResponse[]>("GET", "/triggers", {}, options);
  }

  /** `POST /triggers` — create a new trigger. */
  addTrigger(body: TriggerInput, options: RequestOptions = {}): Promise<TriggerShortResponse> {
    return this.request<TriggerShortResponse>("POST", "/triggers", { body }, options);
  }

  /** `DELETE /triggers/{trigger_id}` — delete a trigger. */
  removeTrigger(triggerId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/triggers/{trigger_id}", { path: { trigger_id: triggerId } }, options);
  }

  /** `GET /triggers/{trigger_id}` — get a trigger. */
  getTrigger(triggerId: string, options: RequestOptions = {}): Promise<TriggerFullResponse[]> {
    return this.request<TriggerFullResponse[]>(
      "GET",
      "/triggers/{trigger_id}",
      { path: { trigger_id: triggerId } },
      options
    );
  }

  /** `PATCH /triggers/{trigger_id}` — update a trigger. */
  updateTrigger(
    triggerId: string,
    body: TriggerInput,
    options: RequestOptions = {}
  ): Promise<TriggerShortResponse> {
    return this.request<TriggerShortResponse>(
      "PATCH",
      "/triggers/{trigger_id}",
      { path: { trigger_id: triggerId }, body },
      options
    );
  }

  // ----- Users -----

  /** `GET /users` — list app users. */
  listAppUsers(options: RequestOptions = {}): Promise<AppUserResponse[]> {
    return this.request<AppUserResponse[]>("GET", "/users", {}, options);
  }

  /** `POST /users` — create a new app user. */
  addAppUser(body: AppUserInput, options: RequestOptions = {}): Promise<AppUserResponse> {
    return this.request<AppUserResponse>("POST", "/users", { body }, options);
  }

  /** `GET /users/admin` — list admin users. */
  listAdminUsers(options: RequestOptions = {}): Promise<AdminUserResponse[]> {
    return this.request<AdminUserResponse[]>("GET", "/users/admin", {}, options);
  }

  /** `POST /users/admin` — create a new admin user. */
  addAdminUser(body: AdminUserInput, options: RequestOptions = {}): Promise<AdminUserResponse> {
    return this.request<AdminUserResponse>("POST", "/users/admin", { body }, options);
  }

  /** `DELETE /users/admin/{user_id}` — remove an admin user. */
  removeAdminUser(userId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/users/admin/{user_id}", { path: { user_id: userId } }, options);
  }

  /** `GET /users/admin/{user_id}` — get an admin user. */
  getAdminUser(userId: string, options: RequestOptions = {}): Promise<AdminUserResponse[]> {
    return this.request<AdminUserResponse[]>("GET", "/users/admin/{user_id}", { path: { user_id: userId } }, options);
  }

  /** `PATCH /users/admin/{user_id}` — update an admin user. */
  updateAdminUser(userId: string, body: AdminUserInput, options: RequestOptions = {}): Promise<AdminUserResponse> {
    return this.request<AdminUserResponse>(
      "PATCH",
      "/users/admin/{user_id}",
      { path: { user_id: userId }, body },
      options
    );
  }

  /** `POST /users/authenticate/{user_id}/channel/{channel_id}` — authenticate a user for a channel. */
  authenticateAppUserForChannel(
    userId: string,
    channelId: string,
    options: RequestOptions = {}
  ): Promise<AuthorizeUrlResponse[]> {
    return this.request<AuthorizeUrlResponse[]>(
      "POST",
      "/users/authenticate/{user_id}/channel/{channel_id}",
      { path: { user_id: userId, channel_id: channelId } },
      options
    );
  }

  /** `DELETE /users/{user_id}` — remove a user. */
  removeAppUser(userId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/users/{user_id}", { path: { user_id: userId } }, options);
  }

  /** `GET /users/{user_id}` — get an app user. */
  getAppUser(userId: string, options: RequestOptions = {}): Promise<AppUserResponse[]> {
    return this.request<AppUserResponse[]>("GET", "/users/{user_id}", { path: { user_id: userId } }, options);
  }

  /** `PATCH /users/{user_id}` — update an app user. */
  updateAppUser(userId: string, body: AppUserInput, options: RequestOptions = {}): Promise<AppUserResponse> {
    return this.request<AppUserResponse>("PATCH", "/users/{user_id}", { path: { user_id: userId }, body }, options);
  }

  /** `GET /users/{user_id}/channels` — channels available to a user. */
  listAppUserChannels(userId: string, options: RequestOptions = {}): Promise<UserChannel[]> {
    return this.request<UserChannel[]>("GET", "/users/{user_id}/channels", { path: { user_id: userId } }, options);
  }

  /** `POST /users/{user_id}/channels` — assign a channel to a user. */
  addAppUserToChannel(userId: string, channelId: string, options: RequestOptions = {}): Promise<UserChannel> {
    return this.request<UserChannel>(
      "POST",
      "/users/{user_id}/channels",
      { path: { user_id: userId }, body: channelId },
      options
    );
  }

  /** `DELETE /users/{user_id}/channels/{channel_id}` — remove a user channel assignment. */
  removeAppUserFromChannel(userId: string, channelId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/users/{user_id}/channels/{channel_id}",
      { path: { user_id: userId, channel_id: channelId } },
      options
    );
  }

  /** `GET /users/{user_id}/channels/{channel_id}` — get a user channel. */
  getAppUserChannel(userId: string, channelId: string, options: RequestOptions = {}): Promise<UserChannel[]> {
    return this.request<UserChannel[]>(
      "GET",
      "/users/{user_id}/channels/{channel_id}",
      { path: { user_id: userId, channel_id: channelId } },
      options
    );
  }

  /** `GET /users/{user_id}/rules` — rules for a user. */
  listAppUserRules(userId: string, options: RequestOptions = {}): Promise<RuleShortResponse[]> {
    return this.request<RuleShortResponse[]>("GET", "/users/{user_id}/rules", { path: { user_id: userId } }, options);
  }

  /** `DELETE /users/{user_id}/rules/{rule_id}` — remove a rule from a user. */
  removeAppUserFromRule(userId: string, ruleId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/users/{user_id}/rules/{rule_id}",
      { path: { user_id: userId, rule_id: ruleId } },
      options
    );
  }

  /** `GET /users/{user_id}/rules/{rule_id}` — get a user rule. */
  getAppUserRule(userId: string, ruleId: string, options: RequestOptions = {}): Promise<RuleFullResponse[]> {
    return this.request<RuleFullResponse[]>(
      "GET",
      "/users/{user_id}/rules/{rule_id}",
      { path: { user_id: userId, rule_id: ruleId } },
      options
    );
  }

  /** `POST /users/{user_id}/rules/{rule_id}` — assign a user to a rule. */
  addAppUserToRule(userId: string, ruleId: string, options: RequestOptions = {}): Promise<RuleShortResponse> {
    return this.request<RuleShortResponse>(
      "POST",
      "/users/{user_id}/rules/{rule_id}",
      { path: { user_id: userId, rule_id: ruleId } },
      options
    );
  }

  /** `POST /users/{user_id}/rules/{rule_id}/run` — run a rule for a user. */
  runRuleForAppUser(userId: string, ruleId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/users/{user_id}/rules/{rule_id}/run",
      { path: { user_id: userId, rule_id: ruleId } },
      options
    );
  }
}

/** Convenience factory mirroring `new RitcClient(options)`. */
export function createClient(options: ClientOptions = {}): RitcClient {
  return new RitcClient(options);
}
