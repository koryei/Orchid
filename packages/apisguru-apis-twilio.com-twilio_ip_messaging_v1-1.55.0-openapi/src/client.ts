/**
 * Zero-dependency TypeScript SDK for the Twilio IP Messaging API (v1).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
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

export const SDK_ENDPOINTS: readonly SDKEndpoint[] = [
  { method: "GET", path: "/v1/Credentials", operationId: "ListCredential" },
  { method: "POST", path: "/v1/Credentials", operationId: "CreateCredential" },
  { method: "DELETE", path: "/v1/Credentials/{Sid}", operationId: "DeleteCredential" },
  { method: "GET", path: "/v1/Credentials/{Sid}", operationId: "FetchCredential" },
  { method: "POST", path: "/v1/Credentials/{Sid}", operationId: "UpdateCredential" },
  { method: "GET", path: "/v1/Services", operationId: "ListService" },
  { method: "POST", path: "/v1/Services", operationId: "CreateService" },
  { method: "GET", path: "/v1/Services/{ServiceSid}/Channels", operationId: "ListChannel" },
  { method: "POST", path: "/v1/Services/{ServiceSid}/Channels", operationId: "CreateChannel" },
  {
    method: "GET",
    path: "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Invites",
    operationId: "ListInvite",
  },
  {
    method: "POST",
    path: "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Invites",
    operationId: "CreateInvite",
  },
  {
    method: "DELETE",
    path: "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Invites/{Sid}",
    operationId: "DeleteInvite",
  },
  {
    method: "GET",
    path: "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Invites/{Sid}",
    operationId: "FetchInvite",
  },
  {
    method: "GET",
    path: "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Members",
    operationId: "ListMember",
  },
  {
    method: "POST",
    path: "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Members",
    operationId: "CreateMember",
  },
  {
    method: "DELETE",
    path: "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}",
    operationId: "DeleteMember",
  },
  {
    method: "GET",
    path: "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}",
    operationId: "FetchMember",
  },
  {
    method: "POST",
    path: "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}",
    operationId: "UpdateMember",
  },
  {
    method: "GET",
    path: "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Messages",
    operationId: "ListMessage",
  },
  {
    method: "POST",
    path: "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Messages",
    operationId: "CreateMessage",
  },
  {
    method: "DELETE",
    path: "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}",
    operationId: "DeleteMessage",
  },
  {
    method: "GET",
    path: "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}",
    operationId: "FetchMessage",
  },
  {
    method: "POST",
    path: "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}",
    operationId: "UpdateMessage",
  },
  { method: "DELETE", path: "/v1/Services/{ServiceSid}/Channels/{Sid}", operationId: "DeleteChannel" },
  { method: "GET", path: "/v1/Services/{ServiceSid}/Channels/{Sid}", operationId: "FetchChannel" },
  { method: "POST", path: "/v1/Services/{ServiceSid}/Channels/{Sid}", operationId: "UpdateChannel" },
  { method: "GET", path: "/v1/Services/{ServiceSid}/Roles", operationId: "ListRole" },
  { method: "POST", path: "/v1/Services/{ServiceSid}/Roles", operationId: "CreateRole" },
  { method: "DELETE", path: "/v1/Services/{ServiceSid}/Roles/{Sid}", operationId: "DeleteRole" },
  { method: "GET", path: "/v1/Services/{ServiceSid}/Roles/{Sid}", operationId: "FetchRole" },
  { method: "POST", path: "/v1/Services/{ServiceSid}/Roles/{Sid}", operationId: "UpdateRole" },
  { method: "GET", path: "/v1/Services/{ServiceSid}/Users", operationId: "ListUser" },
  { method: "POST", path: "/v1/Services/{ServiceSid}/Users", operationId: "CreateUser" },
  { method: "DELETE", path: "/v1/Services/{ServiceSid}/Users/{Sid}", operationId: "DeleteUser" },
  { method: "GET", path: "/v1/Services/{ServiceSid}/Users/{Sid}", operationId: "FetchUser" },
  { method: "POST", path: "/v1/Services/{ServiceSid}/Users/{Sid}", operationId: "UpdateUser" },
  {
    method: "GET",
    path: "/v1/Services/{ServiceSid}/Users/{UserSid}/Channels",
    operationId: "ListUserChannel",
  },
  { method: "DELETE", path: "/v1/Services/{Sid}", operationId: "DeleteService" },
  { method: "GET", path: "/v1/Services/{Sid}", operationId: "FetchService" },
  { method: "POST", path: "/v1/Services/{Sid}", operationId: "UpdateService" },
] as const;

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

function headerValue(value: string, name: string): string {
  if (/[\r\n]/.test(value)) {
    throw new IpMessagingError(`Invalid CRLF sequence in header ${name}`, 0, undefined);
  }
  return value;
}

function joinUrl(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new IpMessagingError(`Unsupported protocol: ${base.protocol}`, 0, undefined);
  }
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new IpMessagingError("URL origin mismatch", 0, undefined);
  }
  return url.toString();
}

function fillPath(template: string, params: Record<string, string | undefined>): string {
  return template.replace(/\{([^{}]+)\}/g, (_match: string, name: string): string => {
    const value = params[name];
    if (value === undefined || value === "") {
      throw new IpMessagingError(`Missing required path parameter: ${name}`, 0, undefined);
    }
    return encodeURIComponent(value);
  });
}

function toQueryString(query: QueryRecord | undefined): string {
  if (!query) return "";
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      for (const item of value) search.append(key, String(item));
    } else {
      search.append(key, String(value));
    }
  }
  const rendered = search.toString();
  return rendered.length > 0 ? `?${rendered}` : "";
}

function toFormBody(form: FormRecord | undefined): string | undefined {
  if (!form) return undefined;
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(form)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      for (const item of value) search.append(key, item);
    } else {
      search.append(key, String(value));
    }
  }
  return search.toString();
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface RequestOptions {
  readonly pathParams?: Record<string, string | undefined>;
  readonly query?: QueryRecord;
  readonly form?: FormRecord;
}

export class IpMessagingClient {
  private readonly cfg: SDKConfig;

  constructor(config: SDKConfig = {}) {
    this.cfg = config;
  }

  private async request<T>(method: string, template: string, options: RequestOptions = {}): Promise<T> {
    const fetchFn = this.cfg.fetch ?? globalThis.fetch;
    const maxRetries = this.cfg.maxRetries ?? 2;
    const baseDelayMs = this.cfg.baseDelayMs ?? 50;
    const timeoutMs = this.cfg.timeoutMs ?? 15_000;
    const path = fillPath(template, options.pathParams ?? {});
    const url = joinUrl(this.cfg.baseUrl ?? DEFAULT_BASE_URL, `${path}${toQueryString(options.query)}`);
    const payload = toFormBody(options.form);

    let lastError: unknown;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.cfg.headers ?? {})) {
        headers.set(key, headerValue(value, key));
      }
      const credentials = this.cfg.basicAuth ?? (
        this.cfg.accountSid !== undefined && this.cfg.authToken !== undefined
          ? `${this.cfg.accountSid}:${this.cfg.authToken}`
          : undefined
      );
      if (credentials !== undefined) {
        headers.set("Authorization", headerValue(`Basic ${btoa(credentials)}`, "Authorization"));
      }
      headers.set("Accept", "application/json");
      if (payload !== undefined) {
        headers.set("Content-Type", "application/x-www-form-urlencoded");
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new IpMessagingError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await delay(retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : baseDelayMs * (attempt + 1));
          continue;
        }
        throw new IpMessagingError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        const status = error instanceof IpMessagingError ? error.status : 0;
        const nonRetryable = error instanceof IpMessagingError && status !== 0 && status < 500 && status !== 429;
        if (nonRetryable) {
          throw error;
        }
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

  // ---------------------------------------------------------------- Credentials

  listCredentials(query: PageQuery = {}): Promise<CredentialList> {
    return this.request<CredentialList>("GET", "/v1/Credentials", { query: pageQuery(query) });
  }

  createCredential(params: CreateCredentialParams): Promise<Credential> {
    return this.request<Credential>("POST", "/v1/Credentials", {
      form: {
        Type: params.type,
        ApiKey: params.apiKey,
        Certificate: params.certificate,
        FriendlyName: params.friendlyName,
        PrivateKey: params.privateKey,
        Sandbox: params.sandbox,
        Secret: params.secret,
      },
    });
  }

  fetchCredential(sid: string): Promise<Credential> {
    return this.request<Credential>("GET", "/v1/Credentials/{Sid}", { pathParams: { Sid: sid } });
  }

  updateCredential(sid: string, params: UpdateCredentialParams = {}): Promise<Credential> {
    return this.request<Credential>("POST", "/v1/Credentials/{Sid}", {
      pathParams: { Sid: sid },
      form: {
        ApiKey: params.apiKey,
        Certificate: params.certificate,
        FriendlyName: params.friendlyName,
        PrivateKey: params.privateKey,
        Sandbox: params.sandbox,
        Secret: params.secret,
      },
    });
  }

  deleteCredential(sid: string): Promise<void> {
    return this.request<void>("DELETE", "/v1/Credentials/{Sid}", { pathParams: { Sid: sid } });
  }

  // ------------------------------------------------------------------ Services

  listServices(query: PageQuery = {}): Promise<ServiceList> {
    return this.request<ServiceList>("GET", "/v1/Services", { query: pageQuery(query) });
  }

  createService(params: CreateServiceParams): Promise<Service> {
    return this.request<Service>("POST", "/v1/Services", { form: { FriendlyName: params.friendlyName } });
  }

  fetchService(sid: string): Promise<Service> {
    return this.request<Service>("GET", "/v1/Services/{Sid}", { pathParams: { Sid: sid } });
  }

  updateService(sid: string, params: UpdateServiceParams = {}): Promise<Service> {
    return this.request<Service>("POST", "/v1/Services/{Sid}", {
      pathParams: { Sid: sid },
      form: {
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
      },
    });
  }

  deleteService(sid: string): Promise<void> {
    return this.request<void>("DELETE", "/v1/Services/{Sid}", { pathParams: { Sid: sid } });
  }

  // ------------------------------------------------------------------- Channels

  listChannels(serviceSid: string, query: ListChannelsQuery = {}): Promise<ChannelList> {
    return this.request<ChannelList>("GET", "/v1/Services/{ServiceSid}/Channels", {
      pathParams: { ServiceSid: serviceSid },
      query: { Type: query.type, ...pageQuery(query) },
    });
  }

  createChannel(serviceSid: string, params: CreateChannelParams = {}): Promise<Channel> {
    return this.request<Channel>("POST", "/v1/Services/{ServiceSid}/Channels", {
      pathParams: { ServiceSid: serviceSid },
      form: {
        Attributes: params.attributes,
        FriendlyName: params.friendlyName,
        Type: params.type,
        UniqueName: params.uniqueName,
      },
    });
  }

  fetchChannel(serviceSid: string, sid: string): Promise<Channel> {
    return this.request<Channel>("GET", "/v1/Services/{ServiceSid}/Channels/{Sid}", {
      pathParams: { ServiceSid: serviceSid, Sid: sid },
    });
  }

  updateChannel(serviceSid: string, sid: string, params: UpdateChannelParams = {}): Promise<Channel> {
    return this.request<Channel>("POST", "/v1/Services/{ServiceSid}/Channels/{Sid}", {
      pathParams: { ServiceSid: serviceSid, Sid: sid },
      form: {
        Attributes: params.attributes,
        FriendlyName: params.friendlyName,
        UniqueName: params.uniqueName,
      },
    });
  }

  deleteChannel(serviceSid: string, sid: string): Promise<void> {
    return this.request<void>("DELETE", "/v1/Services/{ServiceSid}/Channels/{Sid}", {
      pathParams: { ServiceSid: serviceSid, Sid: sid },
    });
  }

  // --------------------------------------------------------------------- Invites

  listInvites(serviceSid: string, channelSid: string, query: ListInvitesQuery = {}): Promise<InviteList> {
    return this.request<InviteList>("GET", "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Invites", {
      pathParams: { ServiceSid: serviceSid, ChannelSid: channelSid },
      query: { Identity: query.identity, ...pageQuery(query) },
    });
  }

  createInvite(serviceSid: string, channelSid: string, params: CreateInviteParams): Promise<Invite> {
    return this.request<Invite>("POST", "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Invites", {
      pathParams: { ServiceSid: serviceSid, ChannelSid: channelSid },
      form: { Identity: params.identity, RoleSid: params.roleSid },
    });
  }

  fetchInvite(serviceSid: string, channelSid: string, sid: string): Promise<Invite> {
    return this.request<Invite>("GET", "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Invites/{Sid}", {
      pathParams: { ServiceSid: serviceSid, ChannelSid: channelSid, Sid: sid },
    });
  }

  deleteInvite(serviceSid: string, channelSid: string, sid: string): Promise<void> {
    return this.request<void>("DELETE", "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Invites/{Sid}", {
      pathParams: { ServiceSid: serviceSid, ChannelSid: channelSid, Sid: sid },
    });
  }

  // --------------------------------------------------------------------- Members

  listMembers(serviceSid: string, channelSid: string, query: ListMembersQuery = {}): Promise<MemberList> {
    return this.request<MemberList>("GET", "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Members", {
      pathParams: { ServiceSid: serviceSid, ChannelSid: channelSid },
      query: { Identity: query.identity, ...pageQuery(query) },
    });
  }

  createMember(serviceSid: string, channelSid: string, params: CreateMemberParams): Promise<Member> {
    return this.request<Member>("POST", "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Members", {
      pathParams: { ServiceSid: serviceSid, ChannelSid: channelSid },
      form: { Identity: params.identity, RoleSid: params.roleSid },
    });
  }

  fetchMember(serviceSid: string, channelSid: string, sid: string): Promise<Member> {
    return this.request<Member>("GET", "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}", {
      pathParams: { ServiceSid: serviceSid, ChannelSid: channelSid, Sid: sid },
    });
  }

  updateMember(
    serviceSid: string,
    channelSid: string,
    sid: string,
    params: UpdateMemberParams = {}
  ): Promise<Member> {
    return this.request<Member>("POST", "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}", {
      pathParams: { ServiceSid: serviceSid, ChannelSid: channelSid, Sid: sid },
      form: {
        LastConsumedMessageIndex: params.lastConsumedMessageIndex,
        RoleSid: params.roleSid,
      },
    });
  }

  deleteMember(serviceSid: string, channelSid: string, sid: string): Promise<void> {
    return this.request<void>("DELETE", "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}", {
      pathParams: { ServiceSid: serviceSid, ChannelSid: channelSid, Sid: sid },
    });
  }

  // -------------------------------------------------------------------- Messages

  listMessages(serviceSid: string, channelSid: string, query: ListMessagesQuery = {}): Promise<MessageList> {
    return this.request<MessageList>("GET", "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Messages", {
      pathParams: { ServiceSid: serviceSid, ChannelSid: channelSid },
      query: { Order: query.order, ...pageQuery(query) },
    });
  }

  createMessage(serviceSid: string, channelSid: string, params: CreateMessageParams): Promise<Message> {
    return this.request<Message>("POST", "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Messages", {
      pathParams: { ServiceSid: serviceSid, ChannelSid: channelSid },
      form: { Attributes: params.attributes, Body: params.body, From: params.from },
    });
  }

  fetchMessage(serviceSid: string, channelSid: string, sid: string): Promise<Message> {
    return this.request<Message>("GET", "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}", {
      pathParams: { ServiceSid: serviceSid, ChannelSid: channelSid, Sid: sid },
    });
  }

  updateMessage(
    serviceSid: string,
    channelSid: string,
    sid: string,
    params: UpdateMessageParams = {}
  ): Promise<Message> {
    return this.request<Message>("POST", "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}", {
      pathParams: { ServiceSid: serviceSid, ChannelSid: channelSid, Sid: sid },
      form: { Attributes: params.attributes, Body: params.body },
    });
  }

  deleteMessage(serviceSid: string, channelSid: string, sid: string): Promise<void> {
    return this.request<void>("DELETE", "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}", {
      pathParams: { ServiceSid: serviceSid, ChannelSid: channelSid, Sid: sid },
    });
  }

  // ----------------------------------------------------------------------- Roles

  listRoles(serviceSid: string, query: PageQuery = {}): Promise<RoleList> {
    return this.request<RoleList>("GET", "/v1/Services/{ServiceSid}/Roles", {
      pathParams: { ServiceSid: serviceSid },
      query: pageQuery(query),
    });
  }

  createRole(serviceSid: string, params: CreateRoleParams): Promise<Role> {
    return this.request<Role>("POST", "/v1/Services/{ServiceSid}/Roles", {
      pathParams: { ServiceSid: serviceSid },
      form: {
        FriendlyName: params.friendlyName,
        Type: params.type,
        Permission: params.permission,
      },
    });
  }

  fetchRole(serviceSid: string, sid: string): Promise<Role> {
    return this.request<Role>("GET", "/v1/Services/{ServiceSid}/Roles/{Sid}", {
      pathParams: { ServiceSid: serviceSid, Sid: sid },
    });
  }

  updateRole(serviceSid: string, sid: string, params: UpdateRoleParams): Promise<Role> {
    return this.request<Role>("POST", "/v1/Services/{ServiceSid}/Roles/{Sid}", {
      pathParams: { ServiceSid: serviceSid, Sid: sid },
      form: { Permission: params.permission },
    });
  }

  deleteRole(serviceSid: string, sid: string): Promise<void> {
    return this.request<void>("DELETE", "/v1/Services/{ServiceSid}/Roles/{Sid}", {
      pathParams: { ServiceSid: serviceSid, Sid: sid },
    });
  }

  // ----------------------------------------------------------------------- Users

  listUsers(serviceSid: string, query: PageQuery = {}): Promise<UserList> {
    return this.request<UserList>("GET", "/v1/Services/{ServiceSid}/Users", {
      pathParams: { ServiceSid: serviceSid },
      query: pageQuery(query),
    });
  }

  createUser(serviceSid: string, params: CreateUserParams): Promise<User> {
    return this.request<User>("POST", "/v1/Services/{ServiceSid}/Users", {
      pathParams: { ServiceSid: serviceSid },
      form: {
        Attributes: params.attributes,
        FriendlyName: params.friendlyName,
        Identity: params.identity,
        RoleSid: params.roleSid,
      },
    });
  }

  fetchUser(serviceSid: string, sid: string): Promise<User> {
    return this.request<User>("GET", "/v1/Services/{ServiceSid}/Users/{Sid}", {
      pathParams: { ServiceSid: serviceSid, Sid: sid },
    });
  }

  updateUser(serviceSid: string, sid: string, params: UpdateUserParams = {}): Promise<User> {
    return this.request<User>("POST", "/v1/Services/{ServiceSid}/Users/{Sid}", {
      pathParams: { ServiceSid: serviceSid, Sid: sid },
      form: {
        Attributes: params.attributes,
        FriendlyName: params.friendlyName,
        RoleSid: params.roleSid,
      },
    });
  }

  deleteUser(serviceSid: string, sid: string): Promise<void> {
    return this.request<void>("DELETE", "/v1/Services/{ServiceSid}/Users/{Sid}", {
      pathParams: { ServiceSid: serviceSid, Sid: sid },
    });
  }

  // --------------------------------------------------------------- User channels

  listUserChannels(serviceSid: string, userSid: string, query: PageQuery = {}): Promise<UserChannelList> {
    return this.request<UserChannelList>("GET", "/v1/Services/{ServiceSid}/Users/{UserSid}/Channels", {
      pathParams: { ServiceSid: serviceSid, UserSid: userSid },
      query: pageQuery(query),
    });
  }
}

function pageQuery(query: PageQuery): QueryRecord {
  return { PageSize: query.pageSize, Page: query.page, PageToken: query.pageToken };
}

export function createClient(config: SDKConfig = {}): IpMessagingClient {
  return new IpMessagingClient(config);
}
