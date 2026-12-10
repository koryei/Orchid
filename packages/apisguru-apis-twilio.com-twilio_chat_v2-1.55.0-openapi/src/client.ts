/**
 * Zero-dependency TypeScript SDK for the Twilio Chat v2 API
 * (`apisguru-apis-twilio.com-twilio_chat_v2-1.55.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Operations are table driven: the OpenAPI method/path pairs live in one
 * compact table and the typed convenience methods are generated from it, so
 * every endpoint stays in sync with a single source of truth.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/**
 * Compact operation row: `[method, path, operationId, kinds]`.
 *
 * `kinds` lists the arguments that follow the path parameters, in order:
 * `q` query map, `f` form body, `h` webhook header.
 */
type Operation = readonly [string, string, string, string];

const OPERATIONS: readonly Operation[] = [
  ["GET", "/v2/Credentials", "ListCredential", "q"],
  ["POST", "/v2/Credentials", "CreateCredential", "f"],
  ["DELETE", "/v2/Credentials/{Sid}", "DeleteCredential", ""],
  ["GET", "/v2/Credentials/{Sid}", "FetchCredential", ""],
  ["POST", "/v2/Credentials/{Sid}", "UpdateCredential", "f"],
  ["GET", "/v2/Services", "ListService", "q"],
  ["POST", "/v2/Services", "CreateService", "f"],
  ["GET", "/v2/Services/{ServiceSid}/Bindings", "ListBinding", "q"],
  ["DELETE", "/v2/Services/{ServiceSid}/Bindings/{Sid}", "DeleteBinding", ""],
  ["GET", "/v2/Services/{ServiceSid}/Bindings/{Sid}", "FetchBinding", ""],
  ["GET", "/v2/Services/{ServiceSid}/Channels", "ListChannel", "q"],
  ["POST", "/v2/Services/{ServiceSid}/Channels", "CreateChannel", "fh"],
  ["GET", "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Invites", "ListInvite", "q"],
  ["POST", "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Invites", "CreateInvite", "f"],
  ["DELETE", "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Invites/{Sid}", "DeleteInvite", ""],
  ["GET", "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Invites/{Sid}", "FetchInvite", ""],
  ["GET", "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members", "ListMember", "q"],
  ["POST", "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members", "CreateMember", "fh"],
  ["DELETE", "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}", "DeleteMember", "h"],
  ["GET", "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}", "FetchMember", ""],
  ["POST", "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}", "UpdateMember", "fh"],
  ["GET", "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages", "ListMessage", "q"],
  ["POST", "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages", "CreateMessage", "fh"],
  ["DELETE", "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}", "DeleteMessage", "h"],
  ["GET", "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}", "FetchMessage", ""],
  ["POST", "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}", "UpdateMessage", "fh"],
  ["GET", "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks", "ListChannelWebhook", "q"],
  ["POST", "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks", "CreateChannelWebhook", "f"],
  ["DELETE", "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks/{Sid}", "DeleteChannelWebhook", ""],
  ["GET", "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks/{Sid}", "FetchChannelWebhook", ""],
  ["POST", "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks/{Sid}", "UpdateChannelWebhook", "f"],
  ["DELETE", "/v2/Services/{ServiceSid}/Channels/{Sid}", "DeleteChannel", "h"],
  ["GET", "/v2/Services/{ServiceSid}/Channels/{Sid}", "FetchChannel", ""],
  ["POST", "/v2/Services/{ServiceSid}/Channels/{Sid}", "UpdateChannel", "fh"],
  ["GET", "/v2/Services/{ServiceSid}/Roles", "ListRole", "q"],
  ["POST", "/v2/Services/{ServiceSid}/Roles", "CreateRole", "f"],
  ["DELETE", "/v2/Services/{ServiceSid}/Roles/{Sid}", "DeleteRole", ""],
  ["GET", "/v2/Services/{ServiceSid}/Roles/{Sid}", "FetchRole", ""],
  ["POST", "/v2/Services/{ServiceSid}/Roles/{Sid}", "UpdateRole", "f"],
  ["GET", "/v2/Services/{ServiceSid}/Users", "ListUser", "q"],
  ["POST", "/v2/Services/{ServiceSid}/Users", "CreateUser", "fh"],
  ["DELETE", "/v2/Services/{ServiceSid}/Users/{Sid}", "DeleteUser", ""],
  ["GET", "/v2/Services/{ServiceSid}/Users/{Sid}", "FetchUser", ""],
  ["POST", "/v2/Services/{ServiceSid}/Users/{Sid}", "UpdateUser", "fh"],
  ["GET", "/v2/Services/{ServiceSid}/Users/{UserSid}/Bindings", "ListUserBinding", "q"],
  ["DELETE", "/v2/Services/{ServiceSid}/Users/{UserSid}/Bindings/{Sid}", "DeleteUserBinding", ""],
  ["GET", "/v2/Services/{ServiceSid}/Users/{UserSid}/Bindings/{Sid}", "FetchUserBinding", ""],
  ["GET", "/v2/Services/{ServiceSid}/Users/{UserSid}/Channels", "ListUserChannel", "q"],
  ["DELETE", "/v2/Services/{ServiceSid}/Users/{UserSid}/Channels/{ChannelSid}", "DeleteUserChannel", "h"],
  ["GET", "/v2/Services/{ServiceSid}/Users/{UserSid}/Channels/{ChannelSid}", "FetchUserChannel", ""],
  ["POST", "/v2/Services/{ServiceSid}/Users/{UserSid}/Channels/{ChannelSid}", "UpdateUserChannel", "f"],
  ["DELETE", "/v2/Services/{Sid}", "DeleteService", ""],
  ["GET", "/v2/Services/{Sid}", "FetchService", ""],
  ["POST", "/v2/Services/{Sid}", "UpdateService", "f"],
];

/** 100% of the operations defined in the Twilio Chat v2 OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a single query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query map; arrays are repeated as multiple parameters. */
export type QueryInput = Record<string, QueryValue | readonly QueryValue[]>;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Scalar value of a form field. */
export type FormValue = string | number | boolean | null | undefined;

/** Body of a form-encoded Twilio request. */
export type FormBody = Readonly<Record<string, FormValue | readonly FormValue[]>>;

/** Arguments shared by every low-level request. */
export interface RequestInit2 {
  pathParams?: Record<string, PathValue>;
  query?: QueryInput;
  form?: FormBody;
  header?: Record<string, string>;
}

/** Standard Twilio page metadata. */
export interface PageMeta {
  readonly first_page_url?: string;
  readonly key?: string;
  readonly next_page_url?: string | null;
  readonly page?: number;
  readonly page_size?: number;
  readonly previous_page_url?: string | null;
  readonly url?: string;
}

/** Generic paginated list returned by Twilio. */
export interface ListResult<T> {
  readonly meta?: PageMeta;
  readonly [collection: string]: readonly T[] | PageMeta | undefined;
}

/** Push notification credential. */
export interface Credential {
  readonly sid?: string;
  readonly account_sid?: string;
  readonly friendly_name?: string;
  readonly type?: string;
  readonly sandbox?: string;
  readonly date_created?: string;
  readonly date_updated?: string;
  readonly url?: string;
}

/** Top level chat service. */
export interface Service {
  readonly sid?: string;
  readonly account_sid?: string;
  readonly friendly_name?: string;
  readonly date_created?: string;
  readonly date_updated?: string;
  readonly default_service_role_sid?: string;
  readonly default_channel_role_sid?: string;
  readonly default_channel_creator_role_sid?: string;
  readonly read_status_enabled?: boolean;
  readonly reachability_enabled?: boolean;
  readonly typing_indicator_timeout?: number;
  readonly consumption_report_interval?: number;
  readonly limits?: Record<string, unknown>;
  readonly media?: Record<string, unknown>;
  readonly notifications?: Record<string, unknown>;
  readonly pre_webhook_url?: string;
  readonly post_webhook_url?: string;
  readonly webhook_method?: string;
  readonly webhook_filters?: readonly string[];
  readonly pre_webhook_retry_count?: number;
  readonly post_webhook_retry_count?: number;
  readonly url?: string;
  readonly links?: Record<string, string>;
}

/** Push binding for a user. */
export interface Binding {
  readonly sid?: string;
  readonly account_sid?: string;
  readonly service_sid?: string;
  readonly date_created?: string;
  readonly date_updated?: string;
  readonly endpoint?: string;
  readonly identity?: string;
  readonly binding_type?: string;
  readonly message_types?: readonly string[];
  readonly credential_sid?: string;
  readonly url?: string;
  readonly links?: Record<string, string>;
}

/** Chat channel (room). */
export interface Channel {
  readonly sid?: string;
  readonly account_sid?: string;
  readonly service_sid?: string;
  readonly friendly_name?: string;
  readonly unique_name?: string;
  readonly attributes?: string;
  readonly type?: string;
  readonly date_created?: string;
  readonly date_updated?: string;
  readonly created_by?: string;
  readonly members_count?: number;
  readonly messages_count?: number;
  readonly url?: string;
  readonly links?: Record<string, string>;
}

/** Pending channel invitation. */
export interface Invite {
  readonly sid?: string;
  readonly account_sid?: string;
  readonly channel_sid?: string;
  readonly service_sid?: string;
  readonly identity?: string;
  readonly role_sid?: string;
  readonly date_created?: string;
  readonly date_updated?: string;
  readonly created_by?: string;
  readonly url?: string;
}

/** Channel member. */
export interface Member {
  readonly sid?: string;
  readonly account_sid?: string;
  readonly channel_sid?: string;
  readonly service_sid?: string;
  readonly identity?: string;
  readonly role_sid?: string;
  readonly attributes?: string;
  readonly last_consumed_message_index?: number | null;
  readonly last_consumption_timestamp?: string;
  readonly date_created?: string;
  readonly date_updated?: string;
  readonly url?: string;
}

/** Chat message. */
export interface Message {
  readonly sid?: string;
  readonly account_sid?: string;
  readonly service_sid?: string;
  readonly channel_sid?: string;
  readonly to?: string;
  readonly from?: string;
  readonly body?: string;
  readonly attributes?: string;
  readonly type?: string;
  readonly index?: number;
  readonly last_updated_by?: string;
  readonly media?: Record<string, unknown>;
  readonly was_edited?: boolean;
  readonly date_created?: string;
  readonly date_updated?: string;
  readonly url?: string;
}

/** Channel webhook. */
export interface ChannelWebhook {
  readonly sid?: string;
  readonly account_sid?: string;
  readonly service_sid?: string;
  readonly channel_sid?: string;
  readonly type?: string;
  readonly configuration?: Record<string, unknown>;
  readonly date_created?: string;
  readonly date_updated?: string;
  readonly url?: string;
}

/** Role granting permissions. */
export interface Role {
  readonly sid?: string;
  readonly account_sid?: string;
  readonly service_sid?: string;
  readonly friendly_name?: string;
  readonly type?: string;
  readonly permissions?: readonly string[];
  readonly date_created?: string;
  readonly date_updated?: string;
  readonly url?: string;
}

/** Chat user. */
export interface User {
  readonly sid?: string;
  readonly account_sid?: string;
  readonly service_sid?: string;
  readonly identity?: string;
  readonly friendly_name?: string;
  readonly attributes?: string;
  readonly role_sid?: string;
  readonly is_online?: boolean | null;
  readonly is_notifiable?: boolean | null;
  readonly joined_channels_count?: number;
  readonly date_created?: string;
  readonly date_updated?: string;
  readonly url?: string;
  readonly links?: Record<string, string>;
}

/** Binding attached to a user. */
export interface UserBinding {
  readonly sid?: string;
  readonly account_sid?: string;
  readonly service_sid?: string;
  readonly user_sid?: string;
  readonly identity?: string;
  readonly binding_type?: string;
  readonly endpoint?: string;
  readonly credential_sid?: string;
  readonly message_types?: readonly string[];
  readonly date_created?: string;
  readonly date_updated?: string;
  readonly url?: string;
}

/** Channel membership of a user. */
export interface UserChannel {
  readonly account_sid?: string;
  readonly service_sid?: string;
  readonly channel_sid?: string;
  readonly user_sid?: string;
  readonly member_sid?: string;
  readonly status?: string;
  readonly last_consumed_message_index?: number;
  readonly unread_messages_count?: number;
  readonly notification_level?: string;
  readonly url?: string;
  readonly links?: Record<string, string>;
}

/** Constructor options for {@link TwilioChatClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://chat.twilio.com`. */
  baseUrl?: string;
  /** Twilio account SID used for HTTP basic auth. */
  accountSid?: string;
  /** Twilio auth token used for HTTP basic auth. */
  authToken?: string;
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

/** Signal value accepted by Twilio's `X-Twilio-Webhook-Enabled` header. */
export type WebhookEnabled = "true" | "false";

/** Common list pagination parameters. */
export interface PageParams {
  PageSize?: number;
  Page?: number;
  PageToken?: string;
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

const DEFAULT_BASE_URL = "https://chat.twilio.com";
const RETRYABLE_STATUS = [429, 502, 503, 504];

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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

function encodeForm(body: FormBody): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(body)) {
    for (const item of Array.isArray(value) ? value : [value]) {
      if (item !== undefined && item !== null) {
        params.append(key, String(item));
      }
    }
  }
  return params.toString();
}

function retryDelay(response: Response, attempt: number, baseDelayMs: number): number {
  const retryAfter = Number(response.headers.get("Retry-After") ?? 0);
  return retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : baseDelayMs * (attempt + 1);
}

function pathKeys(path: string): readonly string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => String(match[1]));
}

/**
 * Typed client for the Twilio Chat v2 API.
 *
 * @example
 * const client = new TwilioChatClient({
 *   accountSid: process.env.TWILIO_ACCOUNT_SID,
 *   authToken: process.env.TWILIO_AUTH_TOKEN,
 * });
 * const services = await client.listService({ PageSize: 20 });
 */
export class TwilioChatClient {
  readonly baseUrl: string;
  private readonly auth: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.auth =
      options.accountSid !== undefined && options.authToken !== undefined
        ? btoa(`${options.accountSid}:${options.authToken}`)
        : undefined;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams: Record<string, PathValue> = {}, query?: QueryInput): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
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
    for (const [key, value] of Object.entries(query ?? {})) {
      for (const item of Array.isArray(value) ? value : [value]) {
        if (item !== undefined && item !== null && item !== "") {
          url.searchParams.append(key, String(item));
        }
      }
    }
    return url;
  }

  /**
   * Low-level request entry point addressed by OpenAPI method + path.
   * Used by every typed method and by the semantic MCP tools.
   */
  async request<T>(method: string, path: string, init: RequestInit2 = {}, options: RequestOptions = {}): Promise<T> {
    const url = this.buildUrl(path, init.pathParams, init.query);
    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(init.header ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.auth !== undefined) {
          headers.set("Authorization", `Basic ${this.auth}`);
        }
        headers.set("Accept", "application/json");
        const requestInit: RequestInit = { method, headers, signal: controller.signal };
        if (init.form !== undefined) {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
          requestInit.body = encodeForm(init.form);
        }

        const response = await this.fetchFn(url, requestInit);
        if (response.status === 204) {
          return undefined as T;
        }
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.includes(response.status) && attempt < this.maxRetries) {
          await sleep(retryDelay(response, attempt, this.baseDelayMs));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}

/** Typed convenience methods generated from the OpenAPI operation table. */
export interface TwilioChatClient {
  listCredential(params?: PageParams, options?: RequestOptions): Promise<ListResult<Credential>>;
  createCredential(body: FormBody, options?: RequestOptions): Promise<Credential>;
  deleteCredential(Sid: string, options?: RequestOptions): Promise<void>;
  fetchCredential(Sid: string, options?: RequestOptions): Promise<Credential>;
  updateCredential(Sid: string, body: FormBody, options?: RequestOptions): Promise<Credential>;
  listService(params?: PageParams, options?: RequestOptions): Promise<ListResult<Service>>;
  createService(body: FormBody, options?: RequestOptions): Promise<Service>;
  listBinding(
    ServiceSid: string,
    params?: PageParams & { BindingType?: readonly string[]; Identity?: readonly string[] },
    options?: RequestOptions
  ): Promise<ListResult<Binding>>;
  deleteBinding(ServiceSid: string, Sid: string, options?: RequestOptions): Promise<void>;
  fetchBinding(ServiceSid: string, Sid: string, options?: RequestOptions): Promise<Binding>;
  listChannel(
    ServiceSid: string,
    params?: PageParams & { Type?: readonly string[] },
    options?: RequestOptions
  ): Promise<ListResult<Channel>>;
  createChannel(
    ServiceSid: string,
    body: FormBody,
    header?: { "X-Twilio-Webhook-Enabled"?: WebhookEnabled },
    options?: RequestOptions
  ): Promise<Channel>;
  listInvite(
    ServiceSid: string,
    ChannelSid: string,
    params?: PageParams & { Identity?: readonly string[] },
    options?: RequestOptions
  ): Promise<ListResult<Invite>>;
  createInvite(ServiceSid: string, ChannelSid: string, body: FormBody, options?: RequestOptions): Promise<Invite>;
  deleteInvite(ServiceSid: string, ChannelSid: string, Sid: string, options?: RequestOptions): Promise<void>;
  fetchInvite(ServiceSid: string, ChannelSid: string, Sid: string, options?: RequestOptions): Promise<Invite>;
  listMember(
    ServiceSid: string,
    ChannelSid: string,
    params?: PageParams & { Identity?: readonly string[] },
    options?: RequestOptions
  ): Promise<ListResult<Member>>;
  createMember(
    ServiceSid: string,
    ChannelSid: string,
    body: FormBody,
    header?: { "X-Twilio-Webhook-Enabled"?: WebhookEnabled },
    options?: RequestOptions
  ): Promise<Member>;
  deleteMember(
    ServiceSid: string,
    ChannelSid: string,
    Sid: string,
    header?: { "X-Twilio-Webhook-Enabled"?: WebhookEnabled },
    options?: RequestOptions
  ): Promise<void>;
  fetchMember(ServiceSid: string, ChannelSid: string, Sid: string, options?: RequestOptions): Promise<Member>;
  updateMember(
    ServiceSid: string,
    ChannelSid: string,
    Sid: string,
    body: FormBody,
    header?: { "X-Twilio-Webhook-Enabled"?: WebhookEnabled },
    options?: RequestOptions
  ): Promise<Member>;
  listMessage(
    ServiceSid: string,
    ChannelSid: string,
    params?: PageParams & { Order?: "asc" | "desc" },
    options?: RequestOptions
  ): Promise<ListResult<Message>>;
  createMessage(
    ServiceSid: string,
    ChannelSid: string,
    body: FormBody,
    header?: { "X-Twilio-Webhook-Enabled"?: WebhookEnabled },
    options?: RequestOptions
  ): Promise<Message>;
  deleteMessage(
    ServiceSid: string,
    ChannelSid: string,
    Sid: string,
    header?: { "X-Twilio-Webhook-Enabled"?: WebhookEnabled },
    options?: RequestOptions
  ): Promise<void>;
  fetchMessage(ServiceSid: string, ChannelSid: string, Sid: string, options?: RequestOptions): Promise<Message>;
  updateMessage(
    ServiceSid: string,
    ChannelSid: string,
    Sid: string,
    body: FormBody,
    header?: { "X-Twilio-Webhook-Enabled"?: WebhookEnabled },
    options?: RequestOptions
  ): Promise<Message>;
  listChannelWebhook(
    ServiceSid: string,
    ChannelSid: string,
    params?: PageParams,
    options?: RequestOptions
  ): Promise<ListResult<ChannelWebhook>>;
  createChannelWebhook(
    ServiceSid: string,
    ChannelSid: string,
    body: FormBody,
    options?: RequestOptions
  ): Promise<ChannelWebhook>;
  deleteChannelWebhook(ServiceSid: string, ChannelSid: string, Sid: string, options?: RequestOptions): Promise<void>;
  fetchChannelWebhook(
    ServiceSid: string,
    ChannelSid: string,
    Sid: string,
    options?: RequestOptions
  ): Promise<ChannelWebhook>;
  updateChannelWebhook(
    ServiceSid: string,
    ChannelSid: string,
    Sid: string,
    body: FormBody,
    options?: RequestOptions
  ): Promise<ChannelWebhook>;
  deleteChannel(
    ServiceSid: string,
    Sid: string,
    header?: { "X-Twilio-Webhook-Enabled"?: WebhookEnabled },
    options?: RequestOptions
  ): Promise<void>;
  fetchChannel(ServiceSid: string, Sid: string, options?: RequestOptions): Promise<Channel>;
  updateChannel(
    ServiceSid: string,
    Sid: string,
    body: FormBody,
    header?: { "X-Twilio-Webhook-Enabled"?: WebhookEnabled },
    options?: RequestOptions
  ): Promise<Channel>;
  listRole(ServiceSid: string, params?: PageParams, options?: RequestOptions): Promise<ListResult<Role>>;
  createRole(ServiceSid: string, body: FormBody, options?: RequestOptions): Promise<Role>;
  deleteRole(ServiceSid: string, Sid: string, options?: RequestOptions): Promise<void>;
  fetchRole(ServiceSid: string, Sid: string, options?: RequestOptions): Promise<Role>;
  updateRole(ServiceSid: string, Sid: string, body: FormBody, options?: RequestOptions): Promise<Role>;
  listUser(ServiceSid: string, params?: PageParams, options?: RequestOptions): Promise<ListResult<User>>;
  createUser(
    ServiceSid: string,
    body: FormBody,
    header?: { "X-Twilio-Webhook-Enabled"?: WebhookEnabled },
    options?: RequestOptions
  ): Promise<User>;
  deleteUser(ServiceSid: string, Sid: string, options?: RequestOptions): Promise<void>;
  fetchUser(ServiceSid: string, Sid: string, options?: RequestOptions): Promise<User>;
  updateUser(
    ServiceSid: string,
    Sid: string,
    body: FormBody,
    header?: { "X-Twilio-Webhook-Enabled"?: WebhookEnabled },
    options?: RequestOptions
  ): Promise<User>;
  listUserBinding(
    ServiceSid: string,
    UserSid: string,
    params?: PageParams & { BindingType?: readonly string[] },
    options?: RequestOptions
  ): Promise<ListResult<UserBinding>>;
  deleteUserBinding(ServiceSid: string, UserSid: string, Sid: string, options?: RequestOptions): Promise<void>;
  fetchUserBinding(
    ServiceSid: string,
    UserSid: string,
    Sid: string,
    options?: RequestOptions
  ): Promise<UserBinding>;
  listUserChannel(
    ServiceSid: string,
    UserSid: string,
    params?: PageParams,
    options?: RequestOptions
  ): Promise<ListResult<UserChannel>>;
  deleteUserChannel(
    ServiceSid: string,
    UserSid: string,
    ChannelSid: string,
    header?: { "X-Twilio-Webhook-Enabled"?: WebhookEnabled },
    options?: RequestOptions
  ): Promise<void>;
  fetchUserChannel(
    ServiceSid: string,
    UserSid: string,
    ChannelSid: string,
    options?: RequestOptions
  ): Promise<UserChannel>;
  updateUserChannel(
    ServiceSid: string,
    UserSid: string,
    ChannelSid: string,
    body: FormBody,
    options?: RequestOptions
  ): Promise<UserChannel>;
  deleteService(Sid: string, options?: RequestOptions): Promise<void>;
  fetchService(Sid: string, options?: RequestOptions): Promise<Service>;
  updateService(Sid: string, body: FormBody, options?: RequestOptions): Promise<Service>;
}

type GeneratedMethod = (this: TwilioChatClient, ...args: unknown[]) => Promise<unknown>;

const prototype = TwilioChatClient.prototype as unknown as Record<string, GeneratedMethod>;

for (const [method, path, operationId, kinds] of OPERATIONS) {
  const keys = pathKeys(path);
  prototype[operationId.charAt(0).toLowerCase() + operationId.slice(1)] = function (
    this: TwilioChatClient,
    ...args: unknown[]
  ): Promise<unknown> {
    const pathParams: Record<string, PathValue> = {};
    for (let i = 0; i < keys.length; i += 1) {
      pathParams[keys[i] as string] = args[i] as PathValue;
    }
    const init: RequestInit2 = { pathParams };
    let index = keys.length;
    for (const kind of kinds) {
      const value = args[index];
      index += 1;
      if (kind === "q") {
        init.query = value as QueryInput;
      } else if (kind === "f") {
        init.form = value as FormBody;
      } else {
        init.header = value as Record<string, string>;
      }
    }
    return this.request(method, path, init, args[index] as RequestOptions);
  };
}

/** Convenience factory mirroring `new TwilioChatClient(options)`. */
export function createClient(options: ClientOptions = {}): TwilioChatClient {
  return new TwilioChatClient(options);
}
