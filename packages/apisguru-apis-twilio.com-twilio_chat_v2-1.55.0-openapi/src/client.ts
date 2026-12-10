/**
 * Zero-dependency TypeScript SDK for the Twilio Chat v2 API
 * (`apisguru-apis-twilio.com-twilio_chat_v2-1.55.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Twilio Chat v2 OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v2/Credentials", operationId: "ListCredential" },
  { method: "POST", path: "/v2/Credentials", operationId: "CreateCredential" },
  { method: "DELETE", path: "/v2/Credentials/{Sid}", operationId: "DeleteCredential" },
  { method: "GET", path: "/v2/Credentials/{Sid}", operationId: "FetchCredential" },
  { method: "POST", path: "/v2/Credentials/{Sid}", operationId: "UpdateCredential" },
  { method: "GET", path: "/v2/Services", operationId: "ListService" },
  { method: "POST", path: "/v2/Services", operationId: "CreateService" },
  { method: "GET", path: "/v2/Services/{ServiceSid}/Bindings", operationId: "ListBinding" },
  { method: "DELETE", path: "/v2/Services/{ServiceSid}/Bindings/{Sid}", operationId: "DeleteBinding" },
  { method: "GET", path: "/v2/Services/{ServiceSid}/Bindings/{Sid}", operationId: "FetchBinding" },
  { method: "GET", path: "/v2/Services/{ServiceSid}/Channels", operationId: "ListChannel" },
  { method: "POST", path: "/v2/Services/{ServiceSid}/Channels", operationId: "CreateChannel" },
  {
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Invites",
    operationId: "ListInvite",
  },
  {
    method: "POST",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Invites",
    operationId: "CreateInvite",
  },
  {
    method: "DELETE",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Invites/{Sid}",
    operationId: "DeleteInvite",
  },
  {
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Invites/{Sid}",
    operationId: "FetchInvite",
  },
  {
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members",
    operationId: "ListMember",
  },
  {
    method: "POST",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members",
    operationId: "CreateMember",
  },
  {
    method: "DELETE",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}",
    operationId: "DeleteMember",
  },
  {
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}",
    operationId: "FetchMember",
  },
  {
    method: "POST",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}",
    operationId: "UpdateMember",
  },
  {
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages",
    operationId: "ListMessage",
  },
  {
    method: "POST",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages",
    operationId: "CreateMessage",
  },
  {
    method: "DELETE",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}",
    operationId: "DeleteMessage",
  },
  {
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}",
    operationId: "FetchMessage",
  },
  {
    method: "POST",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}",
    operationId: "UpdateMessage",
  },
  {
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks",
    operationId: "ListChannelWebhook",
  },
  {
    method: "POST",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks",
    operationId: "CreateChannelWebhook",
  },
  {
    method: "DELETE",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks/{Sid}",
    operationId: "DeleteChannelWebhook",
  },
  {
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks/{Sid}",
    operationId: "FetchChannelWebhook",
  },
  {
    method: "POST",
    path: "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks/{Sid}",
    operationId: "UpdateChannelWebhook",
  },
  { method: "DELETE", path: "/v2/Services/{ServiceSid}/Channels/{Sid}", operationId: "DeleteChannel" },
  { method: "GET", path: "/v2/Services/{ServiceSid}/Channels/{Sid}", operationId: "FetchChannel" },
  { method: "POST", path: "/v2/Services/{ServiceSid}/Channels/{Sid}", operationId: "UpdateChannel" },
  { method: "GET", path: "/v2/Services/{ServiceSid}/Roles", operationId: "ListRole" },
  { method: "POST", path: "/v2/Services/{ServiceSid}/Roles", operationId: "CreateRole" },
  { method: "DELETE", path: "/v2/Services/{ServiceSid}/Roles/{Sid}", operationId: "DeleteRole" },
  { method: "GET", path: "/v2/Services/{ServiceSid}/Roles/{Sid}", operationId: "FetchRole" },
  { method: "POST", path: "/v2/Services/{ServiceSid}/Roles/{Sid}", operationId: "UpdateRole" },
  { method: "GET", path: "/v2/Services/{ServiceSid}/Users", operationId: "ListUser" },
  { method: "POST", path: "/v2/Services/{ServiceSid}/Users", operationId: "CreateUser" },
  { method: "DELETE", path: "/v2/Services/{ServiceSid}/Users/{Sid}", operationId: "DeleteUser" },
  { method: "GET", path: "/v2/Services/{ServiceSid}/Users/{Sid}", operationId: "FetchUser" },
  { method: "POST", path: "/v2/Services/{ServiceSid}/Users/{Sid}", operationId: "UpdateUser" },
  {
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Users/{UserSid}/Bindings",
    operationId: "ListUserBinding",
  },
  {
    method: "DELETE",
    path: "/v2/Services/{ServiceSid}/Users/{UserSid}/Bindings/{Sid}",
    operationId: "DeleteUserBinding",
  },
  {
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Users/{UserSid}/Bindings/{Sid}",
    operationId: "FetchUserBinding",
  },
  {
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Users/{UserSid}/Channels",
    operationId: "ListUserChannel",
  },
  {
    method: "DELETE",
    path: "/v2/Services/{ServiceSid}/Users/{UserSid}/Channels/{ChannelSid}",
    operationId: "DeleteUserChannel",
  },
  {
    method: "GET",
    path: "/v2/Services/{ServiceSid}/Users/{UserSid}/Channels/{ChannelSid}",
    operationId: "FetchUserChannel",
  },
  {
    method: "POST",
    path: "/v2/Services/{ServiceSid}/Users/{UserSid}/Channels/{ChannelSid}",
    operationId: "UpdateUserChannel",
  },
  { method: "DELETE", path: "/v2/Services/{Sid}", operationId: "DeleteService" },
  { method: "GET", path: "/v2/Services/{Sid}", operationId: "FetchService" },
  { method: "POST", path: "/v2/Services/{Sid}", operationId: "UpdateService" },
];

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
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item === undefined || item === null) continue;
        params.append(key, String(item));
      }
      continue;
    }
    params.append(key, String(value));
  }
  return params.toString();
}

function webhookHeader(header: Record<string, string> | undefined): Record<string, string> | undefined {
  return header === undefined ? undefined : header;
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
  private readonly accountSid: string | undefined;
  private readonly authToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accountSid = options.accountSid;
    this.authToken = options.authToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: QueryInput
  ): URL {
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
      if (Array.isArray(value)) {
        for (const item of value) {
          if (item !== undefined && item !== null && item !== "") {
            url.searchParams.append(key, String(item));
          }
        }
      } else if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * Low-level request entry point addressed by OpenAPI method + path.
   * Used by every typed method and by the semantic MCP tools.
   */
  async request<T>(
    method: string,
    path: string,
    init: RequestInit2 = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, init.pathParams, init.query);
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
        for (const [key, value] of Object.entries(init.header ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accountSid !== undefined && this.authToken !== undefined) {
          headers.set("Authorization", `Basic ${btoa(`${this.accountSid}:${this.authToken}`)}`);
        }
        headers.set("Accept", "application/json");
        const requestInit: RequestInit = { method: method.toUpperCase(), headers, signal: controller.signal };
        if (init.form !== undefined) {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
          requestInit.body = encodeForm(init.form);
        }

        const response = await this.fetchFn(url, requestInit);
        if (response.status === 204) {
          return undefined as T;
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

  /** `GET /v2/Credentials` */
  listCredential(params: PageParams = {}, options: RequestOptions = {}): Promise<ListResult<Credential>> {
    return this.request<ListResult<Credential>>("GET", "/v2/Credentials", { query: { ...params } }, options);
  }

  /** `POST /v2/Credentials` */
  createCredential(body: FormBody, options: RequestOptions = {}): Promise<Credential> {
    return this.request<Credential>("POST", "/v2/Credentials", { form: body }, options);
  }

  /** `DELETE /v2/Credentials/{Sid}` */
  deleteCredential(Sid: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/v2/Credentials/{Sid}", { pathParams: { Sid } }, options);
  }

  /** `GET /v2/Credentials/{Sid}` */
  fetchCredential(Sid: string, options: RequestOptions = {}): Promise<Credential> {
    return this.request<Credential>("GET", "/v2/Credentials/{Sid}", { pathParams: { Sid } }, options);
  }

  /** `POST /v2/Credentials/{Sid}` */
  updateCredential(Sid: string, body: FormBody, options: RequestOptions = {}): Promise<Credential> {
    return this.request<Credential>("POST", "/v2/Credentials/{Sid}", { pathParams: { Sid }, form: body }, options);
  }

  /** `GET /v2/Services` */
  listService(params: PageParams = {}, options: RequestOptions = {}): Promise<ListResult<Service>> {
    return this.request<ListResult<Service>>("GET", "/v2/Services", { query: { ...params } }, options);
  }

  /** `POST /v2/Services` */
  createService(body: FormBody, options: RequestOptions = {}): Promise<Service> {
    return this.request<Service>("POST", "/v2/Services", { form: body }, options);
  }

  /** `GET /v2/Services/{ServiceSid}/Bindings` */
  listBinding(
    ServiceSid: string,
    params: PageParams & { BindingType?: readonly string[]; Identity?: readonly string[] } = {},
    options: RequestOptions = {}
  ): Promise<ListResult<Binding>> {
    const { BindingType, Identity, ...page } = params;
    return this.request<ListResult<Binding>>(
      "GET",
      "/v2/Services/{ServiceSid}/Bindings",
      { pathParams: { ServiceSid }, query: { ...page, BindingType, Identity } },
      options
    );
  }

  /** `DELETE /v2/Services/{ServiceSid}/Bindings/{Sid}` */
  deleteBinding(ServiceSid: string, Sid: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/v2/Services/{ServiceSid}/Bindings/{Sid}",
      { pathParams: { ServiceSid, Sid } },
      options
    );
  }

  /** `GET /v2/Services/{ServiceSid}/Bindings/{Sid}` */
  fetchBinding(ServiceSid: string, Sid: string, options: RequestOptions = {}): Promise<Binding> {
    return this.request<Binding>(
      "GET",
      "/v2/Services/{ServiceSid}/Bindings/{Sid}",
      { pathParams: { ServiceSid, Sid } },
      options
    );
  }

  /** `GET /v2/Services/{ServiceSid}/Channels` */
  listChannel(
    ServiceSid: string,
    params: PageParams & { Type?: readonly string[] } = {},
    options: RequestOptions = {}
  ): Promise<ListResult<Channel>> {
    const { Type, ...page } = params;
    return this.request<ListResult<Channel>>(
      "GET",
      "/v2/Services/{ServiceSid}/Channels",
      { pathParams: { ServiceSid }, query: { ...page, Type } },
      options
    );
  }

  /** `POST /v2/Services/{ServiceSid}/Channels` */
  createChannel(
    ServiceSid: string,
    body: FormBody,
    header: { "X-Twilio-Webhook-Enabled"?: WebhookEnabled } = {},
    options: RequestOptions = {}
  ): Promise<Channel> {
    return this.request<Channel>(
      "POST",
      "/v2/Services/{ServiceSid}/Channels",
      { pathParams: { ServiceSid }, form: body, header: webhookHeader(header as Record<string, string>) },
      options
    );
  }

  /** `GET /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Invites` */
  listInvite(
    ServiceSid: string,
    ChannelSid: string,
    params: PageParams & { Identity?: readonly string[] } = {},
    options: RequestOptions = {}
  ): Promise<ListResult<Invite>> {
    const { Identity, ...page } = params;
    return this.request<ListResult<Invite>>(
      "GET",
      "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Invites",
      { pathParams: { ServiceSid, ChannelSid }, query: { ...page, Identity } },
      options
    );
  }

  /** `POST /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Invites` */
  createInvite(ServiceSid: string, ChannelSid: string, body: FormBody, options: RequestOptions = {}): Promise<Invite> {
    return this.request<Invite>(
      "POST",
      "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Invites",
      { pathParams: { ServiceSid, ChannelSid }, form: body },
      options
    );
  }

  /** `DELETE /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Invites/{Sid}` */
  deleteInvite(ServiceSid: string, ChannelSid: string, Sid: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Invites/{Sid}",
      { pathParams: { ServiceSid, ChannelSid, Sid } },
      options
    );
  }

  /** `GET /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Invites/{Sid}` */
  fetchInvite(ServiceSid: string, ChannelSid: string, Sid: string, options: RequestOptions = {}): Promise<Invite> {
    return this.request<Invite>(
      "GET",
      "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Invites/{Sid}",
      { pathParams: { ServiceSid, ChannelSid, Sid } },
      options
    );
  }

  /** `GET /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members` */
  listMember(
    ServiceSid: string,
    ChannelSid: string,
    params: PageParams & { Identity?: readonly string[] } = {},
    options: RequestOptions = {}
  ): Promise<ListResult<Member>> {
    const { Identity, ...page } = params;
    return this.request<ListResult<Member>>(
      "GET",
      "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members",
      { pathParams: { ServiceSid, ChannelSid }, query: { ...page, Identity } },
      options
    );
  }

  /** `POST /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members` */
  createMember(
    ServiceSid: string,
    ChannelSid: string,
    body: FormBody,
    header: { "X-Twilio-Webhook-Enabled"?: WebhookEnabled } = {},
    options: RequestOptions = {}
  ): Promise<Member> {
    return this.request<Member>(
      "POST",
      "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members",
      { pathParams: { ServiceSid, ChannelSid }, form: body, header: webhookHeader(header as Record<string, string>) },
      options
    );
  }

  /** `DELETE /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}` */
  deleteMember(
    ServiceSid: string,
    ChannelSid: string,
    Sid: string,
    header: { "X-Twilio-Webhook-Enabled"?: WebhookEnabled } = {},
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}",
      { pathParams: { ServiceSid, ChannelSid, Sid }, header: webhookHeader(header as Record<string, string>) },
      options
    );
  }

  /** `GET /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}` */
  fetchMember(ServiceSid: string, ChannelSid: string, Sid: string, options: RequestOptions = {}): Promise<Member> {
    return this.request<Member>(
      "GET",
      "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}",
      { pathParams: { ServiceSid, ChannelSid, Sid } },
      options
    );
  }

  /** `POST /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}` */
  updateMember(
    ServiceSid: string,
    ChannelSid: string,
    Sid: string,
    body: FormBody,
    header: { "X-Twilio-Webhook-Enabled"?: WebhookEnabled } = {},
    options: RequestOptions = {}
  ): Promise<Member> {
    return this.request<Member>(
      "POST",
      "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}",
      { pathParams: { ServiceSid, ChannelSid, Sid }, form: body, header: webhookHeader(header as Record<string, string>) },
      options
    );
  }

  /** `GET /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages` */
  listMessage(
    ServiceSid: string,
    ChannelSid: string,
    params: PageParams & { Order?: "asc" | "desc" } = {},
    options: RequestOptions = {}
  ): Promise<ListResult<Message>> {
    return this.request<ListResult<Message>>(
      "GET",
      "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages",
      { pathParams: { ServiceSid, ChannelSid }, query: { ...params } },
      options
    );
  }

  /** `POST /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages` */
  createMessage(
    ServiceSid: string,
    ChannelSid: string,
    body: FormBody,
    header: { "X-Twilio-Webhook-Enabled"?: WebhookEnabled } = {},
    options: RequestOptions = {}
  ): Promise<Message> {
    return this.request<Message>(
      "POST",
      "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages",
      { pathParams: { ServiceSid, ChannelSid }, form: body, header: webhookHeader(header as Record<string, string>) },
      options
    );
  }

  /** `DELETE /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}` */
  deleteMessage(
    ServiceSid: string,
    ChannelSid: string,
    Sid: string,
    header: { "X-Twilio-Webhook-Enabled"?: WebhookEnabled } = {},
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}",
      { pathParams: { ServiceSid, ChannelSid, Sid }, header: webhookHeader(header as Record<string, string>) },
      options
    );
  }

  /** `GET /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}` */
  fetchMessage(ServiceSid: string, ChannelSid: string, Sid: string, options: RequestOptions = {}): Promise<Message> {
    return this.request<Message>(
      "GET",
      "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}",
      { pathParams: { ServiceSid, ChannelSid, Sid } },
      options
    );
  }

  /** `POST /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}` */
  updateMessage(
    ServiceSid: string,
    ChannelSid: string,
    Sid: string,
    body: FormBody,
    header: { "X-Twilio-Webhook-Enabled"?: WebhookEnabled } = {},
    options: RequestOptions = {}
  ): Promise<Message> {
    return this.request<Message>(
      "POST",
      "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}",
      { pathParams: { ServiceSid, ChannelSid, Sid }, form: body, header: webhookHeader(header as Record<string, string>) },
      options
    );
  }

  /** `GET /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks` */
  listChannelWebhook(
    ServiceSid: string,
    ChannelSid: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListResult<ChannelWebhook>> {
    return this.request<ListResult<ChannelWebhook>>(
      "GET",
      "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks",
      { pathParams: { ServiceSid, ChannelSid }, query: { ...params } },
      options
    );
  }

  /** `POST /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks` */
  createChannelWebhook(
    ServiceSid: string,
    ChannelSid: string,
    body: FormBody,
    options: RequestOptions = {}
  ): Promise<ChannelWebhook> {
    return this.request<ChannelWebhook>(
      "POST",
      "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks",
      { pathParams: { ServiceSid, ChannelSid }, form: body },
      options
    );
  }

  /** `DELETE /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks/{Sid}` */
  deleteChannelWebhook(ServiceSid: string, ChannelSid: string, Sid: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks/{Sid}",
      { pathParams: { ServiceSid, ChannelSid, Sid } },
      options
    );
  }

  /** `GET /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks/{Sid}` */
  fetchChannelWebhook(
    ServiceSid: string,
    ChannelSid: string,
    Sid: string,
    options: RequestOptions = {}
  ): Promise<ChannelWebhook> {
    return this.request<ChannelWebhook>(
      "GET",
      "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks/{Sid}",
      { pathParams: { ServiceSid, ChannelSid, Sid } },
      options
    );
  }

  /** `POST /v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks/{Sid}` */
  updateChannelWebhook(
    ServiceSid: string,
    ChannelSid: string,
    Sid: string,
    body: FormBody,
    options: RequestOptions = {}
  ): Promise<ChannelWebhook> {
    return this.request<ChannelWebhook>(
      "POST",
      "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks/{Sid}",
      { pathParams: { ServiceSid, ChannelSid, Sid }, form: body },
      options
    );
  }

  /** `DELETE /v2/Services/{ServiceSid}/Channels/{Sid}` */
  deleteChannel(
    ServiceSid: string,
    Sid: string,
    header: { "X-Twilio-Webhook-Enabled"?: WebhookEnabled } = {},
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/v2/Services/{ServiceSid}/Channels/{Sid}",
      { pathParams: { ServiceSid, Sid }, header: webhookHeader(header as Record<string, string>) },
      options
    );
  }

  /** `GET /v2/Services/{ServiceSid}/Channels/{Sid}` */
  fetchChannel(ServiceSid: string, Sid: string, options: RequestOptions = {}): Promise<Channel> {
    return this.request<Channel>(
      "GET",
      "/v2/Services/{ServiceSid}/Channels/{Sid}",
      { pathParams: { ServiceSid, Sid } },
      options
    );
  }

  /** `POST /v2/Services/{ServiceSid}/Channels/{Sid}` */
  updateChannel(
    ServiceSid: string,
    Sid: string,
    body: FormBody,
    header: { "X-Twilio-Webhook-Enabled"?: WebhookEnabled } = {},
    options: RequestOptions = {}
  ): Promise<Channel> {
    return this.request<Channel>(
      "POST",
      "/v2/Services/{ServiceSid}/Channels/{Sid}",
      { pathParams: { ServiceSid, Sid }, form: body, header: webhookHeader(header as Record<string, string>) },
      options
    );
  }

  /** `GET /v2/Services/{ServiceSid}/Roles` */
  listRole(ServiceSid: string, params: PageParams = {}, options: RequestOptions = {}): Promise<ListResult<Role>> {
    return this.request<ListResult<Role>>(
      "GET",
      "/v2/Services/{ServiceSid}/Roles",
      { pathParams: { ServiceSid }, query: { ...params } },
      options
    );
  }

  /** `POST /v2/Services/{ServiceSid}/Roles` */
  createRole(ServiceSid: string, body: FormBody, options: RequestOptions = {}): Promise<Role> {
    return this.request<Role>("POST", "/v2/Services/{ServiceSid}/Roles", { pathParams: { ServiceSid }, form: body }, options);
  }

  /** `DELETE /v2/Services/{ServiceSid}/Roles/{Sid}` */
  deleteRole(ServiceSid: string, Sid: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/v2/Services/{ServiceSid}/Roles/{Sid}",
      { pathParams: { ServiceSid, Sid } },
      options
    );
  }

  /** `GET /v2/Services/{ServiceSid}/Roles/{Sid}` */
  fetchRole(ServiceSid: string, Sid: string, options: RequestOptions = {}): Promise<Role> {
    return this.request<Role>(
      "GET",
      "/v2/Services/{ServiceSid}/Roles/{Sid}",
      { pathParams: { ServiceSid, Sid } },
      options
    );
  }

  /** `POST /v2/Services/{ServiceSid}/Roles/{Sid}` */
  updateRole(ServiceSid: string, Sid: string, body: FormBody, options: RequestOptions = {}): Promise<Role> {
    return this.request<Role>(
      "POST",
      "/v2/Services/{ServiceSid}/Roles/{Sid}",
      { pathParams: { ServiceSid, Sid }, form: body },
      options
    );
  }

  /** `GET /v2/Services/{ServiceSid}/Users` */
  listUser(ServiceSid: string, params: PageParams = {}, options: RequestOptions = {}): Promise<ListResult<User>> {
    return this.request<ListResult<User>>(
      "GET",
      "/v2/Services/{ServiceSid}/Users",
      { pathParams: { ServiceSid }, query: { ...params } },
      options
    );
  }

  /** `POST /v2/Services/{ServiceSid}/Users` */
  createUser(
    ServiceSid: string,
    body: FormBody,
    header: { "X-Twilio-Webhook-Enabled"?: WebhookEnabled } = {},
    options: RequestOptions = {}
  ): Promise<User> {
    return this.request<User>(
      "POST",
      "/v2/Services/{ServiceSid}/Users",
      { pathParams: { ServiceSid }, form: body, header: webhookHeader(header as Record<string, string>) },
      options
    );
  }

  /** `DELETE /v2/Services/{ServiceSid}/Users/{Sid}` */
  deleteUser(ServiceSid: string, Sid: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/v2/Services/{ServiceSid}/Users/{Sid}",
      { pathParams: { ServiceSid, Sid } },
      options
    );
  }

  /** `GET /v2/Services/{ServiceSid}/Users/{Sid}` */
  fetchUser(ServiceSid: string, Sid: string, options: RequestOptions = {}): Promise<User> {
    return this.request<User>(
      "GET",
      "/v2/Services/{ServiceSid}/Users/{Sid}",
      { pathParams: { ServiceSid, Sid } },
      options
    );
  }

  /** `POST /v2/Services/{ServiceSid}/Users/{Sid}` */
  updateUser(
    ServiceSid: string,
    Sid: string,
    body: FormBody,
    header: { "X-Twilio-Webhook-Enabled"?: WebhookEnabled } = {},
    options: RequestOptions = {}
  ): Promise<User> {
    return this.request<User>(
      "POST",
      "/v2/Services/{ServiceSid}/Users/{Sid}",
      { pathParams: { ServiceSid, Sid }, form: body, header: webhookHeader(header as Record<string, string>) },
      options
    );
  }

  /** `GET /v2/Services/{ServiceSid}/Users/{UserSid}/Bindings` */
  listUserBinding(
    ServiceSid: string,
    UserSid: string,
    params: PageParams & { BindingType?: readonly string[] } = {},
    options: RequestOptions = {}
  ): Promise<ListResult<UserBinding>> {
    const { BindingType, ...page } = params;
    return this.request<ListResult<UserBinding>>(
      "GET",
      "/v2/Services/{ServiceSid}/Users/{UserSid}/Bindings",
      { pathParams: { ServiceSid, UserSid }, query: { ...page, BindingType } },
      options
    );
  }

  /** `DELETE /v2/Services/{ServiceSid}/Users/{UserSid}/Bindings/{Sid}` */
  deleteUserBinding(ServiceSid: string, UserSid: string, Sid: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/v2/Services/{ServiceSid}/Users/{UserSid}/Bindings/{Sid}",
      { pathParams: { ServiceSid, UserSid, Sid } },
      options
    );
  }

  /** `GET /v2/Services/{ServiceSid}/Users/{UserSid}/Bindings/{Sid}` */
  fetchUserBinding(
    ServiceSid: string,
    UserSid: string,
    Sid: string,
    options: RequestOptions = {}
  ): Promise<UserBinding> {
    return this.request<UserBinding>(
      "GET",
      "/v2/Services/{ServiceSid}/Users/{UserSid}/Bindings/{Sid}",
      { pathParams: { ServiceSid, UserSid, Sid } },
      options
    );
  }

  /** `GET /v2/Services/{ServiceSid}/Users/{UserSid}/Channels` */
  listUserChannel(
    ServiceSid: string,
    UserSid: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListResult<UserChannel>> {
    return this.request<ListResult<UserChannel>>(
      "GET",
      "/v2/Services/{ServiceSid}/Users/{UserSid}/Channels",
      { pathParams: { ServiceSid, UserSid }, query: { ...params } },
      options
    );
  }

  /** `DELETE /v2/Services/{ServiceSid}/Users/{UserSid}/Channels/{ChannelSid}` */
  deleteUserChannel(
    ServiceSid: string,
    UserSid: string,
    ChannelSid: string,
    header: { "X-Twilio-Webhook-Enabled"?: WebhookEnabled } = {},
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/v2/Services/{ServiceSid}/Users/{UserSid}/Channels/{ChannelSid}",
      { pathParams: { ServiceSid, UserSid, ChannelSid }, header: webhookHeader(header as Record<string, string>) },
      options
    );
  }

  /** `GET /v2/Services/{ServiceSid}/Users/{UserSid}/Channels/{ChannelSid}` */
  fetchUserChannel(
    ServiceSid: string,
    UserSid: string,
    ChannelSid: string,
    options: RequestOptions = {}
  ): Promise<UserChannel> {
    return this.request<UserChannel>(
      "GET",
      "/v2/Services/{ServiceSid}/Users/{UserSid}/Channels/{ChannelSid}",
      { pathParams: { ServiceSid, UserSid, ChannelSid } },
      options
    );
  }

  /** `POST /v2/Services/{ServiceSid}/Users/{UserSid}/Channels/{ChannelSid}` */
  updateUserChannel(
    ServiceSid: string,
    UserSid: string,
    ChannelSid: string,
    body: FormBody,
    options: RequestOptions = {}
  ): Promise<UserChannel> {
    return this.request<UserChannel>(
      "POST",
      "/v2/Services/{ServiceSid}/Users/{UserSid}/Channels/{ChannelSid}",
      { pathParams: { ServiceSid, UserSid, ChannelSid }, form: body },
      options
    );
  }

  /** `DELETE /v2/Services/{Sid}` */
  deleteService(Sid: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/v2/Services/{Sid}", { pathParams: { Sid } }, options);
  }

  /** `GET /v2/Services/{Sid}` */
  fetchService(Sid: string, options: RequestOptions = {}): Promise<Service> {
    return this.request<Service>("GET", "/v2/Services/{Sid}", { pathParams: { Sid } }, options);
  }

  /** `POST /v2/Services/{Sid}` */
  updateService(Sid: string, body: FormBody, options: RequestOptions = {}): Promise<Service> {
    return this.request<Service>("POST", "/v2/Services/{Sid}", { pathParams: { Sid }, form: body }, options);
  }
}

/** Convenience factory mirroring `new TwilioChatClient(options)`. */
export function createClient(options: ClientOptions = {}): TwilioChatClient {
  return new TwilioChatClient(options);
}
