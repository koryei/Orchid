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

/**
 * Every operation of the Ritc OpenAPI document as
 * `[method, path template, operationId]`, in document order.
 *
 * Methods of {@link RitcClient} dispatch with the index of their own entry, so
 * a path template is stored exactly once.
 */
const ROUTES = [
  ["GET", "/actions", "listActions"],
  ["POST", "/actions", "addAction"],
  ["DELETE", "/actions/{action_id}", "removeAction"],
  ["GET", "/actions/{action_id}", "getAction"],
  ["PATCH", "/actions/{action_id}", "updateAction"],
  ["GET", "/admin", "admin"],
  ["POST", "/admin/log", "logInRitc"],
  ["GET", "/admin/ping", "pingRitc"],
  ["GET", "/apps", "listApps"],
  ["POST", "/apps", "addApp"],
  ["GET", "/apps/channels/users", "listAppChannels"],
  ["GET", "/apps/channels/{channel_id}/users", "listAppChannelUsers"],
  ["GET", "/apps/channels/{channel_id}/users/{user_id}", "getAppChannelUser"],
  ["POST", "/apps/channels/{channel_id}/users/{user_id}", "addAppChannelUser"],
  ["GET", "/apps/ext/api/credentials", "listChannelExternalCredentials"],
  ["POST", "/apps/ext/api/credentials", "addChannelExternalCredentials"],
  ["DELETE", "/apps/ext/api/credentials/{channel_id}", "removeChannelExternalCredentials"],
  ["GET", "/apps/ext/api/credentials/{channel_id}", "getChannelExternalCredentials"],
  ["PATCH", "/apps/ext/api/credentials/{channel_id}", "updateChannelExternalCredentials"],
  ["POST", "/apps/rulegroup/run/{rule_id_list}", "runRuleGroup"],
  ["POST", "/apps/rules/run", "runApp"],
  ["DELETE", "/apps/{app_id}", "removeApp"],
  ["GET", "/apps/{app_id}", "getApp"],
  ["PATCH", "/apps/{app_id}", "updateApp"],
  ["GET", "/channels", "listChannels"],
  ["POST", "/channels", "addChannel"],
  ["GET", "/channels/anonymous", "listAnonymousChannels"],
  ["DELETE", "/channels/{channel_id}", "removeChannel"],
  ["GET", "/channels/{channel_id}", "getChannel"],
  ["PATCH", "/channels/{channel_id}", "updateChannel"],
  ["GET", "/channels/{channel_id}/functions", "listChannelFunctions"],
  ["POST", "/channels/{channel_id}/functions", "addChannelFunction"],
  ["GET", "/channels/{channel_id}/functions/{function_id}", "getChannelFunction"],
  ["POST", "/orgs", "addOrganization"],
  ["GET", "/orgs/me", "getMyOrganization"],
  ["GET", "/rules", "listRules"],
  ["POST", "/rules", "addRule"],
  ["DELETE", "/rules/{rule_id}", "removeRule"],
  ["GET", "/rules/{rule_id}", "getRule"],
  ["PATCH", "/rules/{rule_id}", "updateRule"],
  ["POST", "/rules/{rule_id}/run", "runRule"],
  ["GET", "/triggers", "listTriggers"],
  ["POST", "/triggers", "addTrigger"],
  ["DELETE", "/triggers/{trigger_id}", "removeTrigger"],
  ["GET", "/triggers/{trigger_id}", "getTrigger"],
  ["PATCH", "/triggers/{trigger_id}", "updateTrigger"],
  ["GET", "/users", "listAppUsers"],
  ["POST", "/users", "addAppUser"],
  ["GET", "/users/admin", "listAdminUsers"],
  ["POST", "/users/admin", "addAdminUser"],
  ["DELETE", "/users/admin/{user_id}", "removeAdminUser"],
  ["GET", "/users/admin/{user_id}", "getAdminUser"],
  ["PATCH", "/users/admin/{user_id}", "updateAdminUser"],
  ["POST", "/users/authenticate/{user_id}/channel/{channel_id}", "authenticateAppUserForChannel"],
  ["DELETE", "/users/{user_id}", "removeAppUser"],
  ["GET", "/users/{user_id}", "getAppUser"],
  ["PATCH", "/users/{user_id}", "updateAppUser"],
  ["GET", "/users/{user_id}/channels", "listAppUserChannels"],
  ["POST", "/users/{user_id}/channels", "addAppUserToChannel"],
  ["DELETE", "/users/{user_id}/channels/{channel_id}", "removeAppUserFromChannel"],
  ["GET", "/users/{user_id}/channels/{channel_id}", "getAppUserChannel"],
  ["GET", "/users/{user_id}/rules", "listAppUserRules"],
  ["DELETE", "/users/{user_id}/rules/{rule_id}", "removeAppUserFromRule"],
  ["GET", "/users/{user_id}/rules/{rule_id}", "getAppUserRule"],
  ["POST", "/users/{user_id}/rules/{rule_id}", "addAppUserToRule"],
  ["POST", "/users/{user_id}/rules/{rule_id}/run", "runRuleForAppUser"],
] as const satisfies readonly (readonly [string, string, string])[];

/** 100% of the operations defined in the Ritc OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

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
const RETRYABLE_STATUS: readonly number[] = [429, 502, 503, 504];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseBody(text: string, ok: boolean): unknown {
  try {
    return text ? JSON.parse(text) : undefined;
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
    const base = this.baseUrl.replace(/\/+$/, "");
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (!/^https?:$/.test(url.protocol)) {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [k, v] of Object.entries(query ?? {})) {
      if (v !== undefined && v !== null && v !== "") {
        const key = assertSafeQueryKey(k);
        url.searchParams.set(key, assertSafeQueryValue(key, String(v)));
      }
    }
    return url;
  }

  /** Mask any credential the client currently holds. */
  private redact(input: string): string {
    return redactSecret(input, this.apiKey ? [this.apiKey] : []);
  }

  /**
   * Refresh the credential at most once for a burst of concurrent callers.
   *
   * The single-flight guard means N parallel 401s trigger exactly one refresh
   * call; every caller receives the same fresh token.
   */
  private refreshCredential(refresh: () => Promise<string>): Promise<string> {
    return this.refreshFlight.run(async () => {
      const next = await refresh();
      assertSafeHeader("Authorization", next);
      this.apiKey = next;
      return next;
    });
  }

  /** Dispatch the operation stored at `ROUTES[index]`. */
  private op<T>(index: number, o: RequestOptions = {}, p: CallParams = {}): Promise<T> {
    const route = ROUTES[index]!;
    return this.request<T>(route[0], route[1], p, o);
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
    const body = params.body;
    const refresh = this.refreshAuth;
    let payload: string | undefined;
    if (body !== undefined) {
      assertSafeJson(body);
      payload = JSON.stringify(body);
    }
    let refreshed = false;

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", onAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          assertSafeHeader(key, value);
          headers.set(key, value);
        }
        headers.set("Accept", "application/json");
        if (this.apiKey) {
          assertSafeHeader("Authorization", this.apiKey);
          headers.set("Authorization", this.apiKey);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && !refreshed && refresh) {
          refreshed = true;
          try {
            await this.refreshCredential(refresh);
          } catch (error) {
            throw new ApiError(this.redact(error instanceof Error ? error.message : String(error)), 401, undefined);
          }
          continue;
        }
        if (RETRYABLE_STATUS.includes(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(this.redact(`HTTP ${response.status} for ${method} ${path}`), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (retryAfter > 0) {
      return Math.min(retryAfter * 1e3, 2e3);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  // ----- Actions -----

  /** `GET /actions` — list actions. */
  listActions(o: RequestOptions = {}): Promise<ActionShortResponse[]> {
    return this.op(0, o);
  }

  /** `POST /actions` — create a new action. */
  addAction(body: ActionInput, o: RequestOptions = {}): Promise<ActionShortResponse> {
    return this.op(1, o, { body });
  }

  /** `DELETE /actions/{action_id}` — delete an action. */
  removeAction(actionId: string, o: RequestOptions = {}): Promise<void> {
    return this.op(2, o, { path: { action_id: actionId } });
  }

  /** `GET /actions/{action_id}` — get an action. */
  getAction(actionId: string, o: RequestOptions = {}): Promise<ActionFullResponse[]> {
    return this.op(3, o, { path: { action_id: actionId } });
  }

  /** `PATCH /actions/{action_id}` — update an action. */
  updateAction(actionId: string, body: ActionInput, o: RequestOptions = {}): Promise<ActionShortResponse> {
    return this.op(4, o, { path: { action_id: actionId }, body });
  }

  // ----- Admin -----

  /** `GET /admin` — ping the server. */
  admin(o: RequestOptions = {}): Promise<JsonObject> {
    return this.op(5, o);
  }

  /** `POST /admin/log` — log a message. */
  logInRitc(body: JsonObject, o: RequestOptions = {}): Promise<JsonObject> {
    return this.op(6, o, { body });
  }

  /** `GET /admin/ping` — ping the server. */
  pingRitc(o: RequestOptions = {}): Promise<JsonObject> {
    return this.op(7, o);
  }

  // ----- Apps -----

  /** `GET /apps` — get apps information. */
  listApps(o: RequestOptions = {}): Promise<AppResponse[]> {
    return this.op(8, o);
  }

  /** `POST /apps` — create a new app. */
  addApp(body: AppInput, o: RequestOptions = {}): Promise<AppResponse> {
    return this.op(9, o, { body });
  }

  /** `GET /apps/channels/users` — get app channels. */
  listAppChannels(o: RequestOptions = {}): Promise<AppChannelResponse[]> {
    return this.op(10, o);
  }

  /** `GET /apps/channels/{channel_id}/users` — get users of a channel. */
  listAppChannelUsers(channelId: string, o: RequestOptions = {}): Promise<AppChannelResponse[]> {
    return this.op(11, o, { path: { channel_id: channelId } });
  }

  /** `GET /apps/channels/{channel_id}/users/{user_id}` — get one user of a channel. */
  getAppChannelUser(channelId: string, userId: string, o: RequestOptions = {}): Promise<AppChannelResponse[]> {
    return this.op(12, o, { path: { channel_id: channelId, user_id: userId } });
  }

  /** `POST /apps/channels/{channel_id}/users/{user_id}` — create a user channel. */
  addAppChannelUser(channelId: string, userId: string, o: RequestOptions = {}): Promise<AppChannelResponse> {
    return this.op(13, o, { path: { channel_id: channelId, user_id: userId } });
  }

  /** `GET /apps/ext/api/credentials` — get external credentials. */
  listChannelExternalCredentials(o: RequestOptions = {}): Promise<AppExternalCredentialsResponse[]> {
    return this.op(14, o);
  }

  /** `POST /apps/ext/api/credentials` — create external credentials. */
  addChannelExternalCredentials(
    body: AppExternalCredentialsInput,
    o: RequestOptions = {}
  ): Promise<AppExternalCredentialsResponse> {
    return this.op(15, o, { body });
  }

  /** `DELETE /apps/ext/api/credentials/{channel_id}` — delete credentials of a channel. */
  removeChannelExternalCredentials(channelId: string, o: RequestOptions = {}): Promise<void> {
    return this.op(16, o, { path: { channel_id: channelId } });
  }

  /** `GET /apps/ext/api/credentials/{channel_id}` — get credentials of a channel. */
  getChannelExternalCredentials(channelId: string, o: RequestOptions = {}): Promise<AppExternalCredentialsResponse[]> {
    return this.op(17, o, { path: { channel_id: channelId } });
  }

  /** `PATCH /apps/ext/api/credentials/{channel_id}` — update credentials of a channel. */
  updateChannelExternalCredentials(
    channelId: string,
    body: AppExternalCredentialsInput,
    o: RequestOptions = {}
  ): Promise<AppExternalCredentialsResponse> {
    return this.op(18, o, { path: { channel_id: channelId }, body });
  }

  /** `POST /apps/rulegroup/run/{rule_id_list}` — run a rule group. */
  runRuleGroup(
    ruleIdList: string,
    params: { breakWhenRuleFires?: boolean; body?: RuleGroupRunInput } = {},
    o: RequestOptions = {}
  ): Promise<RuleResults[]> {
    return this.op(19, o, {
      path: { rule_id_list: ruleIdList },
      query: { break_when_rule_fires: params.breakWhenRuleFires },
      body: params.body,
    });
  }

  /** `POST /apps/rules/run` — run active app rules. */
  runApp(
    params: { breakWhenRuleFires?: boolean; body?: RuleGroupRunInput } = {},
    o: RequestOptions = {}
  ): Promise<RuleResults[]> {
    return this.op(20, o, { query: { break_when_rule_fires: params.breakWhenRuleFires }, body: params.body });
  }

  /** `DELETE /apps/{app_id}` — delete an app. */
  removeApp(appId: string, o: RequestOptions = {}): Promise<void> {
    return this.op(21, o, { path: { app_id: appId } });
  }

  /** `GET /apps/{app_id}` — get app information. */
  getApp(appId: string, o: RequestOptions = {}): Promise<AppResponse[]> {
    return this.op(22, o, { path: { app_id: appId } });
  }

  /** `PATCH /apps/{app_id}` — update an app. */
  updateApp(appId: string, body: AppInput, o: RequestOptions = {}): Promise<AppResponse> {
    return this.op(23, o, { path: { app_id: appId }, body });
  }

  // ----- Channels -----

  /** `GET /channels` — retrieve channels. */
  listChannels(o: RequestOptions = {}): Promise<ChannelResponse[]> {
    return this.op(24, o);
  }

  /** `POST /channels` — create a channel. */
  addChannel(body: ChannelInput, o: RequestOptions = {}): Promise<ChannelResponse> {
    return this.op(25, o, { body });
  }

  /** `GET /channels/anonymous` — retrieve channels anonymously. */
  listAnonymousChannels(o: RequestOptions = {}): Promise<ChannelResponse[]> {
    return this.op(26, o);
  }

  /** `DELETE /channels/{channel_id}` — delete a channel. */
  removeChannel(channelId: string, o: RequestOptions = {}): Promise<void> {
    return this.op(27, o, { path: { channel_id: channelId } });
  }

  /** `GET /channels/{channel_id}` — get channel information. */
  getChannel(channelId: string, o: RequestOptions = {}): Promise<ChannelResponse[]> {
    return this.op(28, o, { path: { channel_id: channelId } });
  }

  /** `PATCH /channels/{channel_id}` — update a channel. */
  updateChannel(channelId: string, body: RuleInput, o: RequestOptions = {}): Promise<ChannelResponse> {
    return this.op(29, o, { path: { channel_id: channelId }, body });
  }

  /** `GET /channels/{channel_id}/functions` — retrieve channel functions. */
  listChannelFunctions(channelId: string, o: RequestOptions = {}): Promise<FunctionResponse[]> {
    return this.op(30, o, { path: { channel_id: channelId } });
  }

  /** `POST /channels/{channel_id}/functions` — create a channel function. */
  addChannelFunction(channelId: string, body: FunctionInput, o: RequestOptions = {}): Promise<FunctionResponse> {
    return this.op(31, o, { path: { channel_id: channelId }, body });
  }

  /** `GET /channels/{channel_id}/functions/{function_id}` — get channel function information. */
  getChannelFunction(channelId: string, functionId: string, o: RequestOptions = {}): Promise<FunctionResponse[]> {
    return this.op(32, o, { path: { channel_id: channelId, function_id: functionId } });
  }

  // ----- Orgs -----

  /** `POST /orgs` — create an org. */
  addOrganization(body: OrgInput, o: RequestOptions = {}): Promise<OrgResponse[]> {
    return this.op(33, o, { body });
  }

  /** `GET /orgs/me` — get org information. */
  getMyOrganization(o: RequestOptions = {}): Promise<OrgResponse[]> {
    return this.op(34, o);
  }

  // ----- Rules -----

  /** `GET /rules` — list rules. */
  listRules(o: RequestOptions = {}): Promise<RuleShortResponse[]> {
    return this.op(35, o);
  }

  /** `POST /rules` — create a new rule. */
  addRule(body: RuleInput, o: RequestOptions = {}): Promise<RuleFullResponse> {
    return this.op(36, o, { body });
  }

  /** `DELETE /rules/{rule_id}` — delete a rule. */
  removeRule(ruleId: string, o: RequestOptions = {}): Promise<void> {
    return this.op(37, o, { path: { rule_id: ruleId } });
  }

  /** `GET /rules/{rule_id}` — get a rule. */
  getRule(ruleId: string, o: RequestOptions = {}): Promise<RuleFullResponse[]> {
    return this.op(38, o, { path: { rule_id: ruleId } });
  }

  /** `PATCH /rules/{rule_id}` — update a rule. */
  updateRule(ruleId: string, body: RuleInput, o: RequestOptions = {}): Promise<RuleFullResponse> {
    return this.op(39, o, { path: { rule_id: ruleId }, body });
  }

  /** `POST /rules/{rule_id}/run` — run a rule. */
  runRule(ruleId: string, body?: RuleGroupRunInput, o: RequestOptions = {}): Promise<JsonObject> {
    return this.op(40, o, { path: { rule_id: ruleId }, body });
  }

  // ----- Triggers -----

  /** `GET /triggers` — triggers in an app. */
  listTriggers(o: RequestOptions = {}): Promise<TriggerShortResponse[]> {
    return this.op(41, o);
  }

  /** `POST /triggers` — create a new trigger. */
  addTrigger(body: TriggerInput, o: RequestOptions = {}): Promise<TriggerShortResponse> {
    return this.op(42, o, { body });
  }

  /** `DELETE /triggers/{trigger_id}` — delete a trigger. */
  removeTrigger(triggerId: string, o: RequestOptions = {}): Promise<void> {
    return this.op(43, o, { path: { trigger_id: triggerId } });
  }

  /** `GET /triggers/{trigger_id}` — get a trigger. */
  getTrigger(triggerId: string, o: RequestOptions = {}): Promise<TriggerFullResponse[]> {
    return this.op(44, o, { path: { trigger_id: triggerId } });
  }

  /** `PATCH /triggers/{trigger_id}` — update a trigger. */
  updateTrigger(triggerId: string, body: TriggerInput, o: RequestOptions = {}): Promise<TriggerShortResponse> {
    return this.op(45, o, { path: { trigger_id: triggerId }, body });
  }

  // ----- Users -----

  /** `GET /users` — list app users. */
  listAppUsers(o: RequestOptions = {}): Promise<AppUserResponse[]> {
    return this.op(46, o);
  }

  /** `POST /users` — create a new app user. */
  addAppUser(body: AppUserInput, o: RequestOptions = {}): Promise<AppUserResponse> {
    return this.op(47, o, { body });
  }

  /** `GET /users/admin` — list admin users. */
  listAdminUsers(o: RequestOptions = {}): Promise<AdminUserResponse[]> {
    return this.op(48, o);
  }

  /** `POST /users/admin` — create a new admin user. */
  addAdminUser(body: AdminUserInput, o: RequestOptions = {}): Promise<AdminUserResponse> {
    return this.op(49, o, { body });
  }

  /** `DELETE /users/admin/{user_id}` — remove an admin user. */
  removeAdminUser(userId: string, o: RequestOptions = {}): Promise<void> {
    return this.op(50, o, { path: { user_id: userId } });
  }

  /** `GET /users/admin/{user_id}` — get an admin user. */
  getAdminUser(userId: string, o: RequestOptions = {}): Promise<AdminUserResponse[]> {
    return this.op(51, o, { path: { user_id: userId } });
  }

  /** `PATCH /users/admin/{user_id}` — update an admin user. */
  updateAdminUser(userId: string, body: AdminUserInput, o: RequestOptions = {}): Promise<AdminUserResponse> {
    return this.op(52, o, { path: { user_id: userId }, body });
  }

  /** `POST /users/authenticate/{user_id}/channel/{channel_id}` — authenticate a user for a channel. */
  authenticateAppUserForChannel(
    userId: string,
    channelId: string,
    o: RequestOptions = {}
  ): Promise<AuthorizeUrlResponse[]> {
    return this.op(53, o, { path: { user_id: userId, channel_id: channelId } });
  }

  /** `DELETE /users/{user_id}` — remove a user. */
  removeAppUser(userId: string, o: RequestOptions = {}): Promise<void> {
    return this.op(54, o, { path: { user_id: userId } });
  }

  /** `GET /users/{user_id}` — get an app user. */
  getAppUser(userId: string, o: RequestOptions = {}): Promise<AppUserResponse[]> {
    return this.op(55, o, { path: { user_id: userId } });
  }

  /** `PATCH /users/{user_id}` — update an app user. */
  updateAppUser(userId: string, body: AppUserInput, o: RequestOptions = {}): Promise<AppUserResponse> {
    return this.op(56, o, { path: { user_id: userId }, body });
  }

  /** `GET /users/{user_id}/channels` — channels available to a user. */
  listAppUserChannels(userId: string, o: RequestOptions = {}): Promise<UserChannel[]> {
    return this.op(57, o, { path: { user_id: userId } });
  }

  /** `POST /users/{user_id}/channels` — assign a channel to a user. */
  addAppUserToChannel(userId: string, channelId: string, o: RequestOptions = {}): Promise<UserChannel> {
    return this.op(58, o, { path: { user_id: userId }, body: channelId });
  }

  /** `DELETE /users/{user_id}/channels/{channel_id}` — remove a user channel assignment. */
  removeAppUserFromChannel(userId: string, channelId: string, o: RequestOptions = {}): Promise<void> {
    return this.op(59, o, { path: { user_id: userId, channel_id: channelId } });
  }

  /** `GET /users/{user_id}/channels/{channel_id}` — get a user channel. */
  getAppUserChannel(userId: string, channelId: string, o: RequestOptions = {}): Promise<UserChannel[]> {
    return this.op(60, o, { path: { user_id: userId, channel_id: channelId } });
  }

  /** `GET /users/{user_id}/rules` — rules for a user. */
  listAppUserRules(userId: string, o: RequestOptions = {}): Promise<RuleShortResponse[]> {
    return this.op(61, o, { path: { user_id: userId } });
  }

  /** `DELETE /users/{user_id}/rules/{rule_id}` — remove a rule from a user. */
  removeAppUserFromRule(userId: string, ruleId: string, o: RequestOptions = {}): Promise<void> {
    return this.op(62, o, { path: { user_id: userId, rule_id: ruleId } });
  }

  /** `GET /users/{user_id}/rules/{rule_id}` — get a user rule. */
  getAppUserRule(userId: string, ruleId: string, o: RequestOptions = {}): Promise<RuleFullResponse[]> {
    return this.op(63, o, { path: { user_id: userId, rule_id: ruleId } });
  }

  /** `POST /users/{user_id}/rules/{rule_id}` — assign a user to a rule. */
  addAppUserToRule(userId: string, ruleId: string, o: RequestOptions = {}): Promise<RuleShortResponse> {
    return this.op(64, o, { path: { user_id: userId, rule_id: ruleId } });
  }

  /** `POST /users/{user_id}/rules/{rule_id}/run` — run a rule for a user. */
  runRuleForAppUser(userId: string, ruleId: string, o: RequestOptions = {}): Promise<JsonObject> {
    return this.op(65, o, { path: { user_id: userId, rule_id: ruleId } });
  }
}

/** Convenience factory mirroring `new RitcClient(options)`. */
export function createClient(options: ClientOptions = {}): RitcClient {
  return new RitcClient(options);
}
