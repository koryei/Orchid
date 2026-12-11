/**
 * Zero-dependency TypeScript SDK for the Twilio IP Messaging API (v1).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 *
 * Hardening notes (red-team round 1): every user-controlled value that ends up
 * in a URL path segment, a query/form key or a header is validated before use,
 * and auth material is redacted from every error message.
 */

export interface SDKEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export const DEFAULT_BASE_URL = "https://ip-messaging.twilio.com";

export type HttpMethod = "HEAD" | "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
export type ChannelType = "public" | "private";
export type CredentialPushService = "gcm" | "apn" | "fcm";
export type MessageOrder = "asc" | "desc";
export type RoleType = "channel" | "deployment";
export type UserChannelStatus = "joined" | "invited" | "not_participating";

export type QueryValue = string | number | boolean | readonly (string | number | boolean)[] | null | undefined;
export type QueryRecord = Record<string, QueryValue>;
export type FormValue = string | number | boolean | readonly string[] | null | undefined;
export type FormRecord = Record<string, FormValue>;

export interface Meta {
  first_page_url?: string;
  key?: string;
  next_page_url?: string | null;
  page?: number;
  page_size?: number;
  previous_page_url?: string | null;
  url?: string;
}

export interface Credential {
  account_sid?: string | null;
  date_created?: string | null;
  date_updated?: string | null;
  friendly_name?: string | null;
  sandbox?: string | null;
  sid?: string | null;
  type?: CredentialPushService | null;
  url?: string | null;
}

export interface Service {
  account_sid?: string | null;
  consumption_report_interval?: number | null;
  date_created?: string | null;
  date_updated?: string | null;
  default_channel_creator_role_sid?: string | null;
  default_channel_role_sid?: string | null;
  default_service_role_sid?: string | null;
  friendly_name?: string | null;
  limits?: unknown;
  links?: Record<string, string> | null;
  notifications?: unknown;
  post_webhook_url?: string | null;
  pre_webhook_url?: string | null;
  reachability_enabled?: boolean | null;
  read_status_enabled?: boolean | null;
  sid?: string | null;
  typing_indicator_timeout?: number | null;
  url?: string | null;
  webhook_filters?: string[] | null;
  webhook_method?: string | null;
  webhooks?: unknown;
}

export interface Channel {
  account_sid?: string | null;
  attributes?: string | null;
  created_by?: string | null;
  date_created?: string | null;
  date_updated?: string | null;
  friendly_name?: string | null;
  links?: Record<string, string> | null;
  members_count?: number | null;
  messages_count?: number | null;
  service_sid?: string | null;
  sid?: string | null;
  type?: ChannelType | null;
  unique_name?: string | null;
  url?: string | null;
}

export interface Invite {
  account_sid?: string | null;
  channel_sid?: string | null;
  created_by?: string | null;
  date_created?: string | null;
  date_updated?: string | null;
  identity?: string | null;
  role_sid?: string | null;
  service_sid?: string | null;
  sid?: string | null;
  url?: string | null;
}

export interface Member {
  account_sid?: string | null;
  channel_sid?: string | null;
  date_created?: string | null;
  date_updated?: string | null;
  identity?: string | null;
  last_consumed_message_index?: number | null;
  last_consumption_timestamp?: string | null;
  role_sid?: string | null;
  service_sid?: string | null;
  sid?: string | null;
  url?: string | null;
}

export interface Message {
  account_sid?: string | null;
  attributes?: string | null;
  body?: string | null;
  channel_sid?: string | null;
  date_created?: string | null;
  date_updated?: string | null;
  from?: string | null;
  index?: number | null;
  service_sid?: string | null;
  sid?: string | null;
  to?: string | null;
  url?: string | null;
  was_edited?: boolean | null;
}

export interface Role {
  account_sid?: string | null;
  date_created?: string | null;
  date_updated?: string | null;
  friendly_name?: string | null;
  permissions?: string[] | null;
  service_sid?: string | null;
  sid?: string | null;
  type?: RoleType | null;
  url?: string | null;
}

export interface User {
  account_sid?: string | null;
  attributes?: string | null;
  date_created?: string | null;
  date_updated?: string | null;
  friendly_name?: string | null;
  identity?: string | null;
  is_notifiable?: boolean | null;
  is_online?: boolean | null;
  joined_channels_count?: number | null;
  links?: Record<string, string> | null;
  role_sid?: string | null;
  service_sid?: string | null;
  sid?: string | null;
  url?: string | null;
}

export interface UserChannel {
  account_sid?: string | null;
  channel_sid?: string | null;
  last_consumed_message_index?: number | null;
  links?: Record<string, string> | null;
  member_sid?: string | null;
  service_sid?: string | null;
  status?: UserChannelStatus | null;
  unread_messages_count?: number | null;
}

export interface CredentialList {
  credentials?: Credential[];
  meta?: Meta;
}
export interface ServiceList {
  services?: Service[];
  meta?: Meta;
}
export interface ChannelList {
  channels?: Channel[];
  meta?: Meta;
}
export interface InviteList {
  invites?: Invite[];
  meta?: Meta;
}
export interface MemberList {
  members?: Member[];
  meta?: Meta;
}
export interface MessageList {
  messages?: Message[];
  meta?: Meta;
}
export interface RoleList {
  roles?: Role[];
  meta?: Meta;
}
export interface UserList {
  users?: User[];
  meta?: Meta;
}
export interface UserChannelList {
  channels?: UserChannel[];
  meta?: Meta;
}

export interface PageQuery {
  pageSize?: number;
  page?: number;
  pageToken?: string;
}

export interface CreateCredentialParams {
  type: CredentialPushService;
  apiKey?: string;
  certificate?: string;
  friendlyName?: string;
  privateKey?: string;
  sandbox?: boolean;
  secret?: string;
}

export interface UpdateCredentialParams {
  apiKey?: string;
  certificate?: string;
  friendlyName?: string;
  privateKey?: string;
  sandbox?: boolean;
  secret?: string;
}

export interface CreateServiceParams {
  friendlyName: string;
}

export interface UpdateServiceParams {
  consumptionReportInterval?: number;
  defaultChannelCreatorRoleSid?: string;
  defaultChannelRoleSid?: string;
  defaultServiceRoleSid?: string;
  friendlyName?: string;
  limitsChannelMembers?: number;
  limitsUserChannels?: number;
  notificationsAddedToChannelEnabled?: boolean;
  notificationsAddedToChannelTemplate?: string;
  notificationsInvitedToChannelEnabled?: boolean;
  notificationsInvitedToChannelTemplate?: string;
  notificationsNewMessageEnabled?: boolean;
  notificationsNewMessageTemplate?: string;
  notificationsRemovedFromChannelEnabled?: boolean;
  notificationsRemovedFromChannelTemplate?: string;
  postWebhookUrl?: string;
  preWebhookUrl?: string;
  reachabilityEnabled?: boolean;
  readStatusEnabled?: boolean;
  typingIndicatorTimeout?: number;
  webhookFilters?: string[];
  webhookMethod?: HttpMethod;
  webhooksOnChannelAddMethod?: HttpMethod;
  webhooksOnChannelAddUrl?: string;
  webhooksOnChannelAddedMethod?: HttpMethod;
  webhooksOnChannelAddedUrl?: string;
  webhooksOnChannelDestroyMethod?: HttpMethod;
  webhooksOnChannelDestroyUrl?: string;
  webhooksOnChannelDestroyedMethod?: HttpMethod;
  webhooksOnChannelDestroyedUrl?: string;
  webhooksOnChannelUpdateMethod?: HttpMethod;
  webhooksOnChannelUpdateUrl?: string;
  webhooksOnChannelUpdatedMethod?: HttpMethod;
  webhooksOnChannelUpdatedUrl?: string;
  webhooksOnMemberAddMethod?: HttpMethod;
  webhooksOnMemberAddUrl?: string;
  webhooksOnMemberAddedMethod?: HttpMethod;
  webhooksOnMemberAddedUrl?: string;
  webhooksOnMemberRemoveMethod?: HttpMethod;
  webhooksOnMemberRemoveUrl?: string;
  webhooksOnMemberRemovedMethod?: HttpMethod;
  webhooksOnMemberRemovedUrl?: string;
  webhooksOnMessageRemoveMethod?: HttpMethod;
  webhooksOnMessageRemoveUrl?: string;
  webhooksOnMessageRemovedMethod?: HttpMethod;
  webhooksOnMessageRemovedUrl?: string;
  webhooksOnMessageSendMethod?: HttpMethod;
  webhooksOnMessageSendUrl?: string;
  webhooksOnMessageSentMethod?: HttpMethod;
  webhooksOnMessageSentUrl?: string;
  webhooksOnMessageUpdateMethod?: HttpMethod;
  webhooksOnMessageUpdateUrl?: string;
  webhooksOnMessageUpdatedMethod?: HttpMethod;
  webhooksOnMessageUpdatedUrl?: string;
}

export interface ListChannelsQuery extends PageQuery {
  type?: readonly ChannelType[];
}

export interface ListInvitesQuery extends PageQuery {
  identity?: readonly string[];
}

export interface ListMembersQuery extends PageQuery {
  identity?: readonly string[];
}

export interface ListMessagesQuery extends PageQuery {
  order?: MessageOrder;
}

export interface CreateChannelParams {
  attributes?: string;
  friendlyName?: string;
  type?: ChannelType;
  uniqueName?: string;
}

export interface UpdateChannelParams {
  attributes?: string;
  friendlyName?: string;
  uniqueName?: string;
}

export interface CreateInviteParams {
  identity: string;
  roleSid?: string;
}

export interface CreateMemberParams {
  identity: string;
  roleSid?: string;
}

export interface UpdateMemberParams {
  lastConsumedMessageIndex?: number;
  roleSid?: string;
}

export interface CreateMessageParams {
  body: string;
  attributes?: string;
  from?: string;
}

export interface UpdateMessageParams {
  attributes?: string;
  body?: string;
}

export interface CreateRoleParams {
  friendlyName: string;
  type: RoleType;
  permission: readonly string[];
}

export interface UpdateRoleParams {
  permission: readonly string[];
}

export interface CreateUserParams {
  identity: string;
  attributes?: string;
  friendlyName?: string;
  roleSid?: string;
}

export interface UpdateUserParams {
  attributes?: string;
  friendlyName?: string;
  roleSid?: string;
}

/**
 * Compact route table: one `"METHOD /path OperationId"` line per OpenAPI
 * operation. `SDK_ENDPOINTS` is derived from it so the manifest can never
 * drift from the request table.
 */
const ROUTES = [
  "GET /v1/Credentials ListCredential",
  "POST /v1/Credentials CreateCredential",
  "DELETE /v1/Credentials/{Sid} DeleteCredential",
  "GET /v1/Credentials/{Sid} FetchCredential",
  "POST /v1/Credentials/{Sid} UpdateCredential",
  "GET /v1/Services ListService",
  "POST /v1/Services CreateService",
  "GET /v1/Services/{ServiceSid}/Channels ListChannel",
  "POST /v1/Services/{ServiceSid}/Channels CreateChannel",
  "GET /v1/Services/{ServiceSid}/Channels/{ChannelSid}/Invites ListInvite",
  "POST /v1/Services/{ServiceSid}/Channels/{ChannelSid}/Invites CreateInvite",
  "DELETE /v1/Services/{ServiceSid}/Channels/{ChannelSid}/Invites/{Sid} DeleteInvite",
  "GET /v1/Services/{ServiceSid}/Channels/{ChannelSid}/Invites/{Sid} FetchInvite",
  "GET /v1/Services/{ServiceSid}/Channels/{ChannelSid}/Members ListMember",
  "POST /v1/Services/{ServiceSid}/Channels/{ChannelSid}/Members CreateMember",
  "DELETE /v1/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid} DeleteMember",
  "GET /v1/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid} FetchMember",
  "POST /v1/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid} UpdateMember",
  "GET /v1/Services/{ServiceSid}/Channels/{ChannelSid}/Messages ListMessage",
  "POST /v1/Services/{ServiceSid}/Channels/{ChannelSid}/Messages CreateMessage",
  "DELETE /v1/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid} DeleteMessage",
  "GET /v1/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid} FetchMessage",
  "POST /v1/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid} UpdateMessage",
  "DELETE /v1/Services/{ServiceSid}/Channels/{Sid} DeleteChannel",
  "GET /v1/Services/{ServiceSid}/Channels/{Sid} FetchChannel",
  "POST /v1/Services/{ServiceSid}/Channels/{Sid} UpdateChannel",
  "GET /v1/Services/{ServiceSid}/Roles ListRole",
  "POST /v1/Services/{ServiceSid}/Roles CreateRole",
  "DELETE /v1/Services/{ServiceSid}/Roles/{Sid} DeleteRole",
  "GET /v1/Services/{ServiceSid}/Roles/{Sid} FetchRole",
  "POST /v1/Services/{ServiceSid}/Roles/{Sid} UpdateRole",
  "GET /v1/Services/{ServiceSid}/Users ListUser",
  "POST /v1/Services/{ServiceSid}/Users CreateUser",
  "DELETE /v1/Services/{ServiceSid}/Users/{Sid} DeleteUser",
  "GET /v1/Services/{ServiceSid}/Users/{Sid} FetchUser",
  "POST /v1/Services/{ServiceSid}/Users/{Sid} UpdateUser",
  "GET /v1/Services/{ServiceSid}/Users/{UserSid}/Channels ListUserChannel",
  "DELETE /v1/Services/{Sid} DeleteService",
  "GET /v1/Services/{Sid} FetchService",
  "POST /v1/Services/{Sid} UpdateService",
];

export const SDK_ENDPOINTS: readonly SDKEndpoint[] = ROUTES.map((route) => {
  const [method = "", path = "", operationId = ""] = route.split(" ");
  return { method, path, operationId };
});

export interface SDKConfig {
  /** Base URL of the service, defaults to https://ip-messaging.twilio.com. */
  baseUrl?: string;
  /** Account SID used for HTTP basic auth. */
  accountSid?: string;
  /** Auth token used for HTTP basic auth. */
  authToken?: string;
  /** Pre-encoded basic auth credentials (`user:password`). */
  basicAuth?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-request timeout in milliseconds. */
  timeoutMs?: number;
  /** Retries for retryable status codes (429/502/503/504). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds. */
  baseDelayMs?: number;
  /** Injectable fetch implementation (defaults to globalThis.fetch). */
  fetch?: typeof globalThis.fetch;
}

export class IpMessagingError extends Error {
  readonly status: number;
  readonly body: unknown;
  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "IpMessagingError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE = new Set([429, 502, 503, 504]);

export const REDACTED = "[redacted]";

/** Secrets registered for redaction; error messages never echo them back. */
const secrets = new Set<string>();

function rememberSecret(value: string | undefined): void {
  if (value !== undefined && value.length > 0) secrets.add(value);
}

/** Replaces every known secret (and its base64 form) inside a message. */
export function redact(message: string): string {
  let out = message;
  for (const secret of secrets) {
    if (secret.length === 0) continue;
    if (out.includes(secret)) out = out.split(secret).join(REDACTED);
    let encoded = "";
    try {
      encoded = btoa(secret);
    } catch {
      encoded = "";
    }
    if (encoded.length > 0 && out.includes(encoded)) out = out.split(encoded).join(REDACTED);
  }
  return out;
}

function fail(message: string, status = 0): IpMessagingError {
  return new IpMessagingError(redact(message), status, undefined);
}

function headerValue(value: string, name: string): string {
  if (/[\r\n\u0000]/.test(value)) throw fail(`Invalid CRLF sequence in header ${name}`);
  return value;
}

/** Rejects dot segments, encoded traversal and separator smuggling in a path segment. */
function pathSegment(value: string, name: string): string {
  const lowered = value.toLowerCase();
  if (value.includes("\u0000") || /[\r\n]/.test(value)) throw fail(`Invalid control character in path parameter ${name}`);
  if (lowered.includes("..") || lowered.includes("%2e") || lowered.includes("%2f") || lowered.includes("%5c")) {
    throw fail(`Path traversal attempt in path parameter ${name}`);
  }
  if (/[/\\]/.test(value)) throw fail(`Path separator in path parameter ${name}`);
  return encodeURIComponent(value);
}

const FORBIDDEN_KEYS = new Set(["__proto__", "prototype", "constructor"]);

function safeKey(key: string): string {
  if (FORBIDDEN_KEYS.has(key)) throw fail(`Forbidden parameter name: ${key}`);
  if (key.includes("\u0000") || /[\r\n]/.test(key)) throw fail(`Invalid control character in parameter name: ${key}`);
  return key;
}

function safeValue(value: string, key: string): string {
  if (value.includes("\u0000") || /[\r\n]/.test(value)) throw fail(`Invalid control character in parameter ${key}`);
  return value;
}

function joinUrl(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") throw fail(`Unsupported protocol: ${base.protocol}`);
  const prefix = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${prefix}${path.startsWith("/") ? path : `/${path}`}`);
  if (url.origin !== base.origin) throw fail("URL origin mismatch");
  return url.toString();
}

function fillPath(template: string, ids: Record<string, string | undefined>): string {
  return template.replace(/\{([^{}]+)\}/g, (_m: string, name: string): string => {
    const value = ids[name];
    if (value === undefined || value === "") throw fail(`Missing required path parameter: ${name}`);
    return pathSegment(value, name);
  });
}

/** Serialises query/form records: repeats arrays, drops undefined and null. */
function encode(record: Record<string, unknown>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(record)) {
    if (value === undefined || value === null) continue;
    const name = safeKey(key);
    if (Array.isArray(value)) for (const item of value) search.append(name, safeValue(String(item), name));
    else search.append(name, safeValue(String(value), name));
  }
  return search.toString();
}

function queryString(query: QueryRecord | undefined): string {
  const rendered = encode(query ?? {});
  return rendered.length > 0 ? `?${rendered}` : "";
}

function formBody(record: FormRecord | undefined): string | undefined {
  return record ? encode(record) : undefined;
}

/** Maps camelCase Twilio parameters to the PascalCase form fields the API expects. */
function form(params: object | undefined): FormRecord {
  const out: Record<string, FormValue> = {};
  for (const [key, value] of Object.entries(params ?? {})) {
    out[safeKey(key.charAt(0).toUpperCase() + key.slice(1))] = value as FormValue;
  }
  return out;
}

function pageQuery(query: PageQuery): QueryRecord {
  return { PageSize: query.pageSize, Page: query.page, PageToken: query.pageToken };
}

function paging(query: PageQuery, extra: QueryRecord = {}): QueryRecord {
  return { ...extra, ...pageQuery(query) };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface RequestOptions {
  readonly pathParams?: Record<string, string | undefined>;
  readonly query?: QueryRecord | undefined;
  readonly form?: FormRecord | undefined;
}

export class IpMessagingClient {
  private readonly cfg: SDKConfig;
  private refresh: Promise<string> | undefined;

  constructor(config: SDKConfig = {}) {
    this.cfg = config;
    rememberSecret(config.authToken);
    rememberSecret(config.basicAuth);
  }

  /**
   * Resolves the basic-auth credential once per client, so concurrent callers
   * share a single refresh instead of racing (and never see a half-written value).
   */
  private credentials(): Promise<string | undefined> {
    if (this.cfg.basicAuth !== undefined) return Promise.resolve(this.cfg.basicAuth);
    if (this.cfg.accountSid === undefined || this.cfg.authToken === undefined) return Promise.resolve(undefined);
    this.refresh ??= Promise.resolve(`${this.cfg.accountSid}:${this.cfg.authToken}`).finally(() => {
      this.refresh = undefined;
    });
    return this.refresh;
  }

  private async request<T>(method: string, template: string, options: RequestOptions = {}): Promise<T> {
    const fetchFn = this.cfg.fetch ?? globalThis.fetch;
    const maxRetries = this.cfg.maxRetries ?? 2;
    const baseDelayMs = this.cfg.baseDelayMs ?? 50;
    const timeoutMs = this.cfg.timeoutMs ?? 15_000;
    const url = joinUrl(this.cfg.baseUrl ?? DEFAULT_BASE_URL, `${fillPath(template, options.pathParams ?? {})}${queryString(options.query)}`);
    const payload = formBody(options.form);
    const credentials = await this.credentials();

    let lastError: unknown;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.cfg.headers ?? {})) headers.set(key, headerValue(value, key));
      if (credentials !== undefined) headers.set("Authorization", headerValue(`Basic ${btoa(credentials)}`, "Authorization"));
      headers.set("Accept", "application/json");
      if (payload !== undefined) headers.set("Content-Type", "application/x-www-form-urlencoded");

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) throw new IpMessagingError(`Malformed JSON response (${response.status})`, response.status, text);
            parsed = text;
          }
        }
        if (response.ok) return parsed as T;
        if (RETRYABLE.has(response.status) && attempt < maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await delay(retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : baseDelayMs * (attempt + 1));
          continue;
        }
        throw new IpMessagingError(`HTTP ${response.status}`, response.status, redactBody(parsed));
      } catch (error) {
        lastError = error;
        const status = error instanceof IpMessagingError ? error.status : 0;
        if (status !== 0 && status < 500 && status !== 429) throw error;
        if (attempt < maxRetries) {
          await delay(baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  private call<T>(
    method: string,
    template: string,
    ids?: Record<string, string | undefined>,
    query?: QueryRecord,
    formRecord?: FormRecord
  ): Promise<T> {
    return this.request<T>(method, template, { pathParams: ids, query, form: formRecord });
  }

  // ---------------------------------------------------------------- Credentials

  listCredentials(query: PageQuery = {}): Promise<CredentialList> {
    return this.call("GET", "/v1/Credentials", undefined, pageQuery(query));
  }

  createCredential(params: CreateCredentialParams): Promise<Credential> {
    return this.call("POST", "/v1/Credentials", undefined, undefined, form(params));
  }

  fetchCredential(sid: string): Promise<Credential> {
    return this.call("GET", "/v1/Credentials/{Sid}", { Sid: sid });
  }

  updateCredential(sid: string, params: UpdateCredentialParams = {}): Promise<Credential> {
    return this.call("POST", "/v1/Credentials/{Sid}", { Sid: sid }, undefined, form(params));
  }

  deleteCredential(sid: string): Promise<void> {
    return this.call("DELETE", "/v1/Credentials/{Sid}", { Sid: sid });
  }

  // ------------------------------------------------------------------ Services

  listServices(query: PageQuery = {}): Promise<ServiceList> {
    return this.call("GET", "/v1/Services", undefined, pageQuery(query));
  }

  createService(params: CreateServiceParams): Promise<Service> {
    return this.call("POST", "/v1/Services", undefined, undefined, form(params));
  }

  fetchService(sid: string): Promise<Service> {
    return this.call("GET", "/v1/Services/{Sid}", { Sid: sid });
  }

  updateService(sid: string, params: UpdateServiceParams = {}): Promise<Service> {
    return this.call("POST", "/v1/Services/{Sid}", { Sid: sid }, undefined, serviceForm(params));
  }

  deleteService(sid: string): Promise<void> {
    return this.call("DELETE", "/v1/Services/{Sid}", { Sid: sid });
  }

  // ------------------------------------------------------------------- Channels

  listChannels(serviceSid: string, query: ListChannelsQuery = {}): Promise<ChannelList> {
    return this.call("GET", "/v1/Services/{ServiceSid}/Channels", { ServiceSid: serviceSid }, paging(query, { Type: query.type }));
  }

  createChannel(serviceSid: string, params: CreateChannelParams = {}): Promise<Channel> {
    return this.call("POST", "/v1/Services/{ServiceSid}/Channels", { ServiceSid: serviceSid }, undefined, form(params));
  }

  fetchChannel(serviceSid: string, sid: string): Promise<Channel> {
    return this.call("GET", "/v1/Services/{ServiceSid}/Channels/{Sid}", { ServiceSid: serviceSid, Sid: sid });
  }

  updateChannel(serviceSid: string, sid: string, params: UpdateChannelParams = {}): Promise<Channel> {
    return this.call("POST", "/v1/Services/{ServiceSid}/Channels/{Sid}", { ServiceSid: serviceSid, Sid: sid }, undefined, form(params));
  }

  deleteChannel(serviceSid: string, sid: string): Promise<void> {
    return this.call("DELETE", "/v1/Services/{ServiceSid}/Channels/{Sid}", { ServiceSid: serviceSid, Sid: sid });
  }

  // --------------------------------------------------------------------- Invites

  listInvites(serviceSid: string, channelSid: string, query: ListInvitesQuery = {}): Promise<InviteList> {
    return this.call(
      "GET",
      "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Invites",
      { ServiceSid: serviceSid, ChannelSid: channelSid },
      paging(query, { Identity: query.identity })
    );
  }

  createInvite(serviceSid: string, channelSid: string, params: CreateInviteParams): Promise<Invite> {
    return this.call(
      "POST",
      "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Invites",
      { ServiceSid: serviceSid, ChannelSid: channelSid },
      undefined,
      form(params)
    );
  }

  fetchInvite(serviceSid: string, channelSid: string, sid: string): Promise<Invite> {
    return this.call("GET", "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Invites/{Sid}", {
      ServiceSid: serviceSid,
      ChannelSid: channelSid,
      Sid: sid,
    });
  }

  deleteInvite(serviceSid: string, channelSid: string, sid: string): Promise<void> {
    return this.call("DELETE", "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Invites/{Sid}", {
      ServiceSid: serviceSid,
      ChannelSid: channelSid,
      Sid: sid,
    });
  }

  // --------------------------------------------------------------------- Members

  listMembers(serviceSid: string, channelSid: string, query: ListMembersQuery = {}): Promise<MemberList> {
    return this.call(
      "GET",
      "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Members",
      { ServiceSid: serviceSid, ChannelSid: channelSid },
      paging(query, { Identity: query.identity })
    );
  }

  createMember(serviceSid: string, channelSid: string, params: CreateMemberParams): Promise<Member> {
    return this.call(
      "POST",
      "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Members",
      { ServiceSid: serviceSid, ChannelSid: channelSid },
      undefined,
      form(params)
    );
  }

  fetchMember(serviceSid: string, channelSid: string, sid: string): Promise<Member> {
    return this.call("GET", "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}", {
      ServiceSid: serviceSid,
      ChannelSid: channelSid,
      Sid: sid,
    });
  }

  updateMember(serviceSid: string, channelSid: string, sid: string, params: UpdateMemberParams = {}): Promise<Member> {
    return this.call(
      "POST",
      "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}",
      { ServiceSid: serviceSid, ChannelSid: channelSid, Sid: sid },
      undefined,
      form(params)
    );
  }

  deleteMember(serviceSid: string, channelSid: string, sid: string): Promise<void> {
    return this.call("DELETE", "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}", {
      ServiceSid: serviceSid,
      ChannelSid: channelSid,
      Sid: sid,
    });
  }

  // -------------------------------------------------------------------- Messages

  listMessages(serviceSid: string, channelSid: string, query: ListMessagesQuery = {}): Promise<MessageList> {
    return this.call(
      "GET",
      "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Messages",
      { ServiceSid: serviceSid, ChannelSid: channelSid },
      paging(query, { Order: query.order })
    );
  }

  createMessage(serviceSid: string, channelSid: string, params: CreateMessageParams): Promise<Message> {
    return this.call(
      "POST",
      "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Messages",
      { ServiceSid: serviceSid, ChannelSid: channelSid },
      undefined,
      form(params)
    );
  }

  fetchMessage(serviceSid: string, channelSid: string, sid: string): Promise<Message> {
    return this.call("GET", "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}", {
      ServiceSid: serviceSid,
      ChannelSid: channelSid,
      Sid: sid,
    });
  }

  updateMessage(serviceSid: string, channelSid: string, sid: string, params: UpdateMessageParams = {}): Promise<Message> {
    return this.call(
      "POST",
      "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}",
      { ServiceSid: serviceSid, ChannelSid: channelSid, Sid: sid },
      undefined,
      form(params)
    );
  }

  deleteMessage(serviceSid: string, channelSid: string, sid: string): Promise<void> {
    return this.call("DELETE", "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}", {
      ServiceSid: serviceSid,
      ChannelSid: channelSid,
      Sid: sid,
    });
  }

  // ----------------------------------------------------------------------- Roles

  listRoles(serviceSid: string, query: PageQuery = {}): Promise<RoleList> {
    return this.call("GET", "/v1/Services/{ServiceSid}/Roles", { ServiceSid: serviceSid }, pageQuery(query));
  }

  createRole(serviceSid: string, params: CreateRoleParams): Promise<Role> {
    return this.call("POST", "/v1/Services/{ServiceSid}/Roles", { ServiceSid: serviceSid }, undefined, form(params));
  }

  fetchRole(serviceSid: string, sid: string): Promise<Role> {
    return this.call("GET", "/v1/Services/{ServiceSid}/Roles/{Sid}", { ServiceSid: serviceSid, Sid: sid });
  }

  updateRole(serviceSid: string, sid: string, params: UpdateRoleParams): Promise<Role> {
    return this.call("POST", "/v1/Services/{ServiceSid}/Roles/{Sid}", { ServiceSid: serviceSid, Sid: sid }, undefined, form(params));
  }

  deleteRole(serviceSid: string, sid: string): Promise<void> {
    return this.call("DELETE", "/v1/Services/{ServiceSid}/Roles/{Sid}", { ServiceSid: serviceSid, Sid: sid });
  }

  // ----------------------------------------------------------------------- Users

  listUsers(serviceSid: string, query: PageQuery = {}): Promise<UserList> {
    return this.call("GET", "/v1/Services/{ServiceSid}/Users", { ServiceSid: serviceSid }, pageQuery(query));
  }

  createUser(serviceSid: string, params: CreateUserParams): Promise<User> {
    return this.call("POST", "/v1/Services/{ServiceSid}/Users", { ServiceSid: serviceSid }, undefined, form(params));
  }

  fetchUser(serviceSid: string, sid: string): Promise<User> {
    return this.call("GET", "/v1/Services/{ServiceSid}/Users/{Sid}", { ServiceSid: serviceSid, Sid: sid });
  }

  updateUser(serviceSid: string, sid: string, params: UpdateUserParams = {}): Promise<User> {
    return this.call("POST", "/v1/Services/{ServiceSid}/Users/{Sid}", { ServiceSid: serviceSid, Sid: sid }, undefined, form(params));
  }

  deleteUser(serviceSid: string, sid: string): Promise<void> {
    return this.call("DELETE", "/v1/Services/{ServiceSid}/Users/{Sid}", { ServiceSid: serviceSid, Sid: sid });
  }

  // --------------------------------------------------------------- User channels

  listUserChannels(serviceSid: string, userSid: string, query: PageQuery = {}): Promise<UserChannelList> {
    return this.call("GET", "/v1/Services/{ServiceSid}/Users/{UserSid}/Channels", { ServiceSid: serviceSid, UserSid: userSid }, pageQuery(query));
  }
}

/** Redacts secrets that an upstream error body may have echoed back. */
function redactBody(body: unknown): unknown {
  if (typeof body === "string") return redact(body);
  if (body === null || typeof body !== "object") return body;
  return JSON.parse(redact(JSON.stringify(body))) as unknown;
}

/** Twilio's service update form uses dotted field names, so it is mapped explicitly. */
function serviceForm(params: UpdateServiceParams): FormRecord {
  return {
    ConsumptionReportInterval: params.consumptionReportInterval,
    DefaultChannelCreatorRoleSid: params.defaultChannelCreatorRoleSid,
    DefaultChannelRoleSid: params.defaultChannelRoleSid,
    DefaultServiceRoleSid: params.defaultServiceRoleSid,
    FriendlyName: params.friendlyName,
    "Limits.ChannelMembers": params.limitsChannelMembers,
    "Limits.UserChannels": params.limitsUserChannels,
    "Notifications.AddedToChannel.Enabled": params.notificationsAddedToChannelEnabled,
    "Notifications.AddedToChannel.Template": params.notificationsAddedToChannelTemplate,
    "Notifications.InvitedToChannel.Enabled": params.notificationsInvitedToChannelEnabled,
    "Notifications.InvitedToChannel.Template": params.notificationsInvitedToChannelTemplate,
    "Notifications.NewMessage.Enabled": params.notificationsNewMessageEnabled,
    "Notifications.NewMessage.Template": params.notificationsNewMessageTemplate,
    "Notifications.RemovedFromChannel.Enabled": params.notificationsRemovedFromChannelEnabled,
    "Notifications.RemovedFromChannel.Template": params.notificationsRemovedFromChannelTemplate,
    PostWebhookUrl: params.postWebhookUrl,
    PreWebhookUrl: params.preWebhookUrl,
    ReachabilityEnabled: params.reachabilityEnabled,
    ReadStatusEnabled: params.readStatusEnabled,
    TypingIndicatorTimeout: params.typingIndicatorTimeout,
    WebhookFilters: params.webhookFilters,
    WebhookMethod: params.webhookMethod,
    "Webhooks.OnChannelAdd.Method": params.webhooksOnChannelAddMethod,
    "Webhooks.OnChannelAdd.Url": params.webhooksOnChannelAddUrl,
    "Webhooks.OnChannelAdded.Method": params.webhooksOnChannelAddedMethod,
    "Webhooks.OnChannelAdded.Url": params.webhooksOnChannelAddedUrl,
    "Webhooks.OnChannelDestroy.Method": params.webhooksOnChannelDestroyMethod,
    "Webhooks.OnChannelDestroy.Url": params.webhooksOnChannelDestroyUrl,
    "Webhooks.OnChannelDestroyed.Method": params.webhooksOnChannelDestroyedMethod,
    "Webhooks.OnChannelDestroyed.Url": params.webhooksOnChannelDestroyedUrl,
    "Webhooks.OnChannelUpdate.Method": params.webhooksOnChannelUpdateMethod,
    "Webhooks.OnChannelUpdate.Url": params.webhooksOnChannelUpdateUrl,
    "Webhooks.OnChannelUpdated.Method": params.webhooksOnChannelUpdatedMethod,
    "Webhooks.OnChannelUpdated.Url": params.webhooksOnChannelUpdatedUrl,
    "Webhooks.OnMemberAdd.Method": params.webhooksOnMemberAddMethod,
    "Webhooks.OnMemberAdd.Url": params.webhooksOnMemberAddUrl,
    "Webhooks.OnMemberAdded.Method": params.webhooksOnMemberAddedMethod,
    "Webhooks.OnMemberAdded.Url": params.webhooksOnMemberAddedUrl,
    "Webhooks.OnMemberRemove.Method": params.webhooksOnMemberRemoveMethod,
    "Webhooks.OnMemberRemove.Url": params.webhooksOnMemberRemoveUrl,
    "Webhooks.OnMemberRemoved.Method": params.webhooksOnMemberRemovedMethod,
    "Webhooks.OnMemberRemoved.Url": params.webhooksOnMemberRemovedUrl,
    "Webhooks.OnMessageRemove.Method": params.webhooksOnMessageRemoveMethod,
    "Webhooks.OnMessageRemove.Url": params.webhooksOnMessageRemoveUrl,
    "Webhooks.OnMessageRemoved.Method": params.webhooksOnMessageRemovedMethod,
    "Webhooks.OnMessageRemoved.Url": params.webhooksOnMessageRemovedUrl,
    "Webhooks.OnMessageSend.Method": params.webhooksOnMessageSendMethod,
    "Webhooks.OnMessageSend.Url": params.webhooksOnMessageSendUrl,
    "Webhooks.OnMessageSent.Method": params.webhooksOnMessageSentMethod,
    "Webhooks.OnMessageSent.Url": params.webhooksOnMessageSentUrl,
    "Webhooks.OnMessageUpdate.Method": params.webhooksOnMessageUpdateMethod,
    "Webhooks.OnMessageUpdate.Url": params.webhooksOnMessageUpdateUrl,
    "Webhooks.OnMessageUpdated.Method": params.webhooksOnMessageUpdatedMethod,
    "Webhooks.OnMessageUpdated.Url": params.webhooksOnMessageUpdatedUrl,
  };
}

export function createClient(config: SDKConfig = {}): IpMessagingClient {
  return new IpMessagingClient(config);
}
