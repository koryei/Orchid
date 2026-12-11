/**
 * Zero-dependency TypeScript SDK for the Twilio IP Messaging REST API (v2, 1.55.0).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`
 * and `AbortController`. No runtime npm dependencies.
 *
 * Hardened against hostile input: SSRF origin overrides, path traversal,
 * prototype pollution, CRLF header injection, oversized/deep-nested payloads
 * and auth-token leakage in errors.
 */
import type {
  Binding,
  BindingPage,
  BindingType,
  Channel,
  ChannelPage,
  ChannelType,
  ChannelWebhook,
  ChannelWebhookMethod,
  ChannelWebhookPage,
  ChannelWebhookType,
  Credential,
  CredentialPage,
  Invite,
  InvitePage,
  Member,
  MemberPage,
  Message,
  MessageOrder,
  MessagePage,
  NotificationLevel,
  PushServiceType,
  Role,
  RolePage,
  RoleType,
  Service,
  ServicePage,
  ServiceWebhookMethod,
  User,
  UserBinding,
  UserBindingPage,
  UserChannel,
  UserChannelPage,
  UserPage,
  WebhookEnabled,
} from "./types";

/** Default API origin for the IP Messaging service. */
export const DEFAULT_BASE_URL = "https://ip-messaging.twilio.com";

/** Maximum accepted response body size in bytes (default 4 MiB). */
export const MAX_RESPONSE_BYTES = 4 * 1024 * 1024;

/** Maximum accepted JSON nesting depth in a response body (default 32). */
export const MAX_RESPONSE_DEPTH = 32;

/** A single OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A single value accepted in a query string or form body. */
export type ParamValue = string | number | boolean | readonly string[] | undefined | null;

/** Credentials for HTTP basic auth (`accountSid`:`authToken`). */
export type AuthToken = string | (() => string | Promise<string>);

/** Configuration for {@link IpMessagingClient}. */
export interface IpMessagingClientConfig {
  /** API origin, defaults to {@link DEFAULT_BASE_URL}. */
  baseUrl?: string;
  /** Twilio account SID used for HTTP basic auth. */
  accountSid?: string;
  /** Twilio auth token (or an async provider) used for HTTP basic auth. */
  authToken?: AuthToken;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-request timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/5xx/network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound for any single backoff or Retry-After wait (default 2000). */
  maxDelayMs?: number;
  /** Maximum accepted response body size in bytes (default {@link MAX_RESPONSE_BYTES}). */
  maxResponseBytes?: number;
}

/** Per-call overrides. */
export interface RequestOptions {
  /** Abort signal propagated to `fetch`. */
  signal?: AbortSignal;
  /** Extra headers for this call (e.g. `X-Twilio-Webhook-Enabled`). */
  headers?: Record<string, string>;
  /** Timeout override in milliseconds. */
  timeoutMs?: number;
  /** Query string parameters. */
  query?: QueryValues;
  /** URL-encoded form body. */
  form?: FormValues;
  /** Values for `{Placeholder}` path segments. */
  pathParams?: PathParams;
}

/** Path parameter values. */
export type PathParams = Record<string, string | number | boolean>;

/** Query parameter values; arrays are repeated as separate entries. */
export type QueryValues = Record<string, ParamValue> | object;

/** Form body values; arrays are repeated as separate entries. */
export type FormValues = Record<string, ParamValue> | object;

/**
 * Error thrown for non-2xx responses and malformed payloads.
 *
 * Messages and bodies are redacted so credentials never leak into logs.
 */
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

/** Error raised when a response body exceeds the configured size limit. */
export class PayloadTooLargeError extends Error {
  constructor(limit: number) {
    super(`Response body exceeds the ${limit} byte limit`);
    this.name = "PayloadTooLargeError";
  }
}

function ep(method: string, path: string, operationId: string): EndpointSpec {
  return { method, path, operationId };
}

const EP_LIST_CREDENTIAL = ep("GET", "/v2/Credentials", "ListCredential");
const EP_CREATE_CREDENTIAL = ep("POST", "/v2/Credentials", "CreateCredential");
const EP_DELETE_CREDENTIAL = ep("DELETE", "/v2/Credentials/{Sid}", "DeleteCredential");
const EP_FETCH_CREDENTIAL = ep("GET", "/v2/Credentials/{Sid}", "FetchCredential");
const EP_UPDATE_CREDENTIAL = ep("POST", "/v2/Credentials/{Sid}", "UpdateCredential");
const EP_LIST_SERVICE = ep("GET", "/v2/Services", "ListService");
const EP_CREATE_SERVICE = ep("POST", "/v2/Services", "CreateService");
const EP_LIST_BINDING = ep("GET", "/v2/Services/{ServiceSid}/Bindings", "ListBinding");
const EP_DELETE_BINDING = ep("DELETE", "/v2/Services/{ServiceSid}/Bindings/{Sid}", "DeleteBinding");
const EP_FETCH_BINDING = ep("GET", "/v2/Services/{ServiceSid}/Bindings/{Sid}", "FetchBinding");
const EP_LIST_CHANNEL = ep("GET", "/v2/Services/{ServiceSid}/Channels", "ListChannel");
const EP_CREATE_CHANNEL = ep("POST", "/v2/Services/{ServiceSid}/Channels", "CreateChannel");
const EP_LIST_INVITE = ep("GET", "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Invites", "ListInvite");
const EP_CREATE_INVITE = ep("POST", "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Invites", "CreateInvite");
const EP_DELETE_INVITE = ep("DELETE", "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Invites/{Sid}", "DeleteInvite");
const EP_FETCH_INVITE = ep("GET", "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Invites/{Sid}", "FetchInvite");
const EP_LIST_MEMBER = ep("GET", "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members", "ListMember");
const EP_CREATE_MEMBER = ep("POST", "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members", "CreateMember");
const EP_DELETE_MEMBER = ep("DELETE", "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}", "DeleteMember");
const EP_FETCH_MEMBER = ep("GET", "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}", "FetchMember");
const EP_UPDATE_MEMBER = ep("POST", "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}", "UpdateMember");
const EP_LIST_MESSAGE = ep("GET", "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages", "ListMessage");
const EP_CREATE_MESSAGE = ep("POST", "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages", "CreateMessage");
const EP_DELETE_MESSAGE = ep("DELETE", "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}", "DeleteMessage");
const EP_FETCH_MESSAGE = ep("GET", "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}", "FetchMessage");
const EP_UPDATE_MESSAGE = ep("POST", "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}", "UpdateMessage");
const EP_LIST_CHANNEL_WEBHOOK = ep("GET", "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks", "ListChannelWebhook");
const EP_CREATE_CHANNEL_WEBHOOK = ep("POST", "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks", "CreateChannelWebhook");
const EP_DELETE_CHANNEL_WEBHOOK = ep("DELETE", "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks/{Sid}", "DeleteChannelWebhook");
const EP_FETCH_CHANNEL_WEBHOOK = ep("GET", "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks/{Sid}", "FetchChannelWebhook");
const EP_UPDATE_CHANNEL_WEBHOOK = ep("POST", "/v2/Services/{ServiceSid}/Channels/{ChannelSid}/Webhooks/{Sid}", "UpdateChannelWebhook");
const EP_DELETE_CHANNEL = ep("DELETE", "/v2/Services/{ServiceSid}/Channels/{Sid}", "DeleteChannel");
const EP_FETCH_CHANNEL = ep("GET", "/v2/Services/{ServiceSid}/Channels/{Sid}", "FetchChannel");
const EP_UPDATE_CHANNEL = ep("POST", "/v2/Services/{ServiceSid}/Channels/{Sid}", "UpdateChannel");
const EP_LIST_ROLE = ep("GET", "/v2/Services/{ServiceSid}/Roles", "ListRole");
const EP_CREATE_ROLE = ep("POST", "/v2/Services/{ServiceSid}/Roles", "CreateRole");
const EP_DELETE_ROLE = ep("DELETE", "/v2/Services/{ServiceSid}/Roles/{Sid}", "DeleteRole");
const EP_FETCH_ROLE = ep("GET", "/v2/Services/{ServiceSid}/Roles/{Sid}", "FetchRole");
const EP_UPDATE_ROLE = ep("POST", "/v2/Services/{ServiceSid}/Roles/{Sid}", "UpdateRole");
const EP_LIST_USER = ep("GET", "/v2/Services/{ServiceSid}/Users", "ListUser");
const EP_CREATE_USER = ep("POST", "/v2/Services/{ServiceSid}/Users", "CreateUser");
const EP_DELETE_USER = ep("DELETE", "/v2/Services/{ServiceSid}/Users/{Sid}", "DeleteUser");
const EP_FETCH_USER = ep("GET", "/v2/Services/{ServiceSid}/Users/{Sid}", "FetchUser");
const EP_UPDATE_USER = ep("POST", "/v2/Services/{ServiceSid}/Users/{Sid}", "UpdateUser");
const EP_LIST_USER_BINDING = ep("GET", "/v2/Services/{ServiceSid}/Users/{UserSid}/Bindings", "ListUserBinding");
const EP_DELETE_USER_BINDING = ep("DELETE", "/v2/Services/{ServiceSid}/Users/{UserSid}/Bindings/{Sid}", "DeleteUserBinding");
const EP_FETCH_USER_BINDING = ep("GET", "/v2/Services/{ServiceSid}/Users/{UserSid}/Bindings/{Sid}", "FetchUserBinding");
const EP_LIST_USER_CHANNEL = ep("GET", "/v2/Services/{ServiceSid}/Users/{UserSid}/Channels", "ListUserChannel");
const EP_DELETE_USER_CHANNEL = ep("DELETE", "/v2/Services/{ServiceSid}/Users/{UserSid}/Channels/{ChannelSid}", "DeleteUserChannel");
const EP_FETCH_USER_CHANNEL = ep("GET", "/v2/Services/{ServiceSid}/Users/{UserSid}/Channels/{ChannelSid}", "FetchUserChannel");
const EP_UPDATE_USER_CHANNEL = ep("POST", "/v2/Services/{ServiceSid}/Users/{UserSid}/Channels/{ChannelSid}", "UpdateUserChannel");
const EP_DELETE_SERVICE = ep("DELETE", "/v2/Services/{Sid}", "DeleteService");
const EP_FETCH_SERVICE = ep("GET", "/v2/Services/{Sid}", "FetchService");
const EP_UPDATE_SERVICE = ep("POST", "/v2/Services/{Sid}", "UpdateService");

/** Manifest of every OpenAPI operation implemented by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  EP_LIST_CREDENTIAL,
  EP_CREATE_CREDENTIAL,
  EP_DELETE_CREDENTIAL,
  EP_FETCH_CREDENTIAL,
  EP_UPDATE_CREDENTIAL,
  EP_LIST_SERVICE,
  EP_CREATE_SERVICE,
  EP_LIST_BINDING,
  EP_DELETE_BINDING,
  EP_FETCH_BINDING,
  EP_LIST_CHANNEL,
  EP_CREATE_CHANNEL,
  EP_LIST_INVITE,
  EP_CREATE_INVITE,
  EP_DELETE_INVITE,
  EP_FETCH_INVITE,
  EP_LIST_MEMBER,
  EP_CREATE_MEMBER,
  EP_DELETE_MEMBER,
  EP_FETCH_MEMBER,
  EP_UPDATE_MEMBER,
  EP_LIST_MESSAGE,
  EP_CREATE_MESSAGE,
  EP_DELETE_MESSAGE,
  EP_FETCH_MESSAGE,
  EP_UPDATE_MESSAGE,
  EP_LIST_CHANNEL_WEBHOOK,
  EP_CREATE_CHANNEL_WEBHOOK,
  EP_DELETE_CHANNEL_WEBHOOK,
  EP_FETCH_CHANNEL_WEBHOOK,
  EP_UPDATE_CHANNEL_WEBHOOK,
  EP_DELETE_CHANNEL,
  EP_FETCH_CHANNEL,
  EP_UPDATE_CHANNEL,
  EP_LIST_ROLE,
  EP_CREATE_ROLE,
  EP_DELETE_ROLE,
  EP_FETCH_ROLE,
  EP_UPDATE_ROLE,
  EP_LIST_USER,
  EP_CREATE_USER,
  EP_DELETE_USER,
  EP_FETCH_USER,
  EP_UPDATE_USER,
  EP_LIST_USER_BINDING,
  EP_DELETE_USER_BINDING,
  EP_FETCH_USER_BINDING,
  EP_LIST_USER_CHANNEL,
  EP_DELETE_USER_CHANNEL,
  EP_FETCH_USER_CHANNEL,
  EP_UPDATE_USER_CHANNEL,
  EP_DELETE_SERVICE,
  EP_FETCH_SERVICE,
  EP_UPDATE_SERVICE,
];

/** Generic paging query accepted by every list operation. */
export interface PageQuery {
  /** How many resources to return in each list page (1-1000, default 50). */
  PageSize?: number;
  /** The page index, used for client state. */
  Page?: number;
  /** The page token provided by the API. */
  PageToken?: string;
}

/** Query for {@link IpMessagingClient.listBindings}. */
export interface ListBindingsQuery extends PageQuery {
  BindingType?: readonly BindingType[];
  Identity?: readonly string[];
}

/** Query for {@link IpMessagingClient.listChannels}. */
export interface ListChannelsQuery extends PageQuery {
  Type?: readonly ChannelType[];
}

/** Query for {@link IpMessagingClient.listInvites}. */
export interface ListInvitesQuery extends PageQuery {
  Identity?: readonly string[];
}

/** Query for {@link IpMessagingClient.listMembers}. */
export interface ListMembersQuery extends PageQuery {
  Identity?: readonly string[];
}

/** Query for {@link IpMessagingClient.listMessages}. */
export interface ListMessagesQuery extends PageQuery {
  Order?: MessageOrder;
}

/** Query for {@link IpMessagingClient.listUserBindings}. */
export interface ListUserBindingsQuery extends PageQuery {
  BindingType?: readonly BindingType[];
}

/** Form body for {@link IpMessagingClient.createCredential}. */
export interface CreateCredentialForm {
  Type: PushServiceType;
  ApiKey?: string;
  Certificate?: string;
  FriendlyName?: string;
  PrivateKey?: string;
  Sandbox?: boolean;
  Secret?: string;
}

/** Form body for {@link IpMessagingClient.updateCredential}. */
export interface UpdateCredentialForm {
  ApiKey?: string;
  Certificate?: string;
  FriendlyName?: string;
  PrivateKey?: string;
  Sandbox?: boolean;
  Secret?: string;
}

/** Form body for {@link IpMessagingClient.createService}. */
export interface CreateServiceForm {
  FriendlyName: string;
}

/** Form body for {@link IpMessagingClient.updateService}. */
export interface UpdateServiceForm {
  ConsumptionReportInterval?: number;
  DefaultChannelCreatorRoleSid?: string;
  DefaultChannelRoleSid?: string;
  DefaultServiceRoleSid?: string;
  FriendlyName?: string;
  "Limits.ChannelMembers"?: number;
  "Limits.UserChannels"?: number;
  "Media.CompatibilityMessage"?: string;
  "Notifications.AddedToChannel.Enabled"?: boolean;
  "Notifications.AddedToChannel.Sound"?: string;
  "Notifications.AddedToChannel.Template"?: string;
  "Notifications.InvitedToChannel.Enabled"?: boolean;
  "Notifications.InvitedToChannel.Sound"?: string;
  "Notifications.InvitedToChannel.Template"?: string;
  "Notifications.LogEnabled"?: boolean;
  "Notifications.NewMessage.BadgeCountEnabled"?: boolean;
  "Notifications.NewMessage.Enabled"?: boolean;
  "Notifications.NewMessage.Sound"?: string;
  "Notifications.NewMessage.Template"?: string;
  "Notifications.RemovedFromChannel.Enabled"?: boolean;
  "Notifications.RemovedFromChannel.Sound"?: string;
  "Notifications.RemovedFromChannel.Template"?: string;
  PostWebhookRetryCount?: number;
  PostWebhookUrl?: string;
  PreWebhookRetryCount?: number;
  PreWebhookUrl?: string;
  ReachabilityEnabled?: boolean;
  ReadStatusEnabled?: boolean;
  TypingIndicatorTimeout?: number;
  WebhookFilters?: readonly string[];
  WebhookMethod?: ServiceWebhookMethod;
}

/** Form body for {@link IpMessagingClient.createChannel}. */
export interface CreateChannelForm {
  Attributes?: string;
  CreatedBy?: string;
  DateCreated?: string;
  DateUpdated?: string;
  FriendlyName?: string;
  Type?: ChannelType;
  UniqueName?: string;
}

/** Form body for {@link IpMessagingClient.updateChannel}. */
export interface UpdateChannelForm {
  Attributes?: string;
  CreatedBy?: string;
  DateCreated?: string;
  DateUpdated?: string;
  FriendlyName?: string;
  UniqueName?: string;
}

/** Form body for {@link IpMessagingClient.createInvite}. */
export interface CreateInviteForm {
  Identity: string;
  RoleSid?: string;
}

/** Form body for {@link IpMessagingClient.createMember}. */
export interface CreateMemberForm {
  Identity: string;
  Attributes?: string;
  DateCreated?: string;
  DateUpdated?: string;
  LastConsumedMessageIndex?: number | null;
  LastConsumptionTimestamp?: string;
  RoleSid?: string;
}

/** Form body for {@link IpMessagingClient.updateMember}. */
export interface UpdateMemberForm {
  Attributes?: string;
  DateCreated?: string;
  DateUpdated?: string;
  LastConsumedMessageIndex?: number | null;
  LastConsumptionTimestamp?: string;
  RoleSid?: string;
}

/** Form body for {@link IpMessagingClient.createMessage}. */
export interface CreateMessageForm {
  Attributes?: string;
  Body?: string;
  DateCreated?: string;
  DateUpdated?: string;
  From?: string;
  LastUpdatedBy?: string;
  MediaSid?: string;
}

/** Form body for {@link IpMessagingClient.updateMessage}. */
export interface UpdateMessageForm {
  Attributes?: string;
  Body?: string;
  DateCreated?: string;
  DateUpdated?: string;
  From?: string;
  LastUpdatedBy?: string;
}

/** Form body shared by channel webhook create/update. */
export interface ChannelWebhookForm {
  "Configuration.Filters"?: readonly string[];
  "Configuration.FlowSid"?: string;
  "Configuration.Method"?: ChannelWebhookMethod;
  "Configuration.RetryCount"?: number;
  "Configuration.Triggers"?: readonly string[];
  "Configuration.Url"?: string;
}

/** Form body for {@link IpMessagingClient.createChannelWebhook}. */
export interface CreateChannelWebhookForm extends ChannelWebhookForm {
  Type: ChannelWebhookType;
}

/** Form body for {@link IpMessagingClient.updateChannelWebhook}. */
export type UpdateChannelWebhookForm = ChannelWebhookForm;

/** Form body for {@link IpMessagingClient.createRole}. */
export interface CreateRoleForm {
  FriendlyName: string;
  Type: RoleType;
  Permission: readonly string[];
}

/** Form body for {@link IpMessagingClient.updateRole}. */
export interface UpdateRoleForm {
  Permission: readonly string[];
}

/** Form body for {@link IpMessagingClient.createUser}. */
export interface CreateUserForm {
  Identity: string;
  Attributes?: string;
  FriendlyName?: string;
  RoleSid?: string;
}

/** Form body for {@link IpMessagingClient.updateUser}. */
export interface UpdateUserForm {
  Attributes?: string;
  FriendlyName?: string;
  RoleSid?: string;
}

/** Form body for {@link IpMessagingClient.updateUserChannel}. */
export interface UpdateUserChannelForm {
  LastConsumedMessageIndex?: number | null;
  LastConsumptionTimestamp?: string;
  NotificationLevel?: NotificationLevel;
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

const POLLUTION_KEYS = new Set(["__proto__", "prototype", "constructor"]);

const ALLOWED_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]);

/** Matches any CR, LF, NUL or other C0 control character. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Matches credential-shaped fragments inside an error message. */
const SECRET_PATTERNS: readonly RegExp[] = [
  /\b(?:basic|bearer)\s+[A-Za-z0-9+/=._-]{4,}/gi,
  /\b(?:token|secret|password|apikey|api_key|auth)\b\s*[:=]\s*["']?[A-Za-z0-9+/=._-]{4,}/gi,
];

/** Strip credentials from an arbitrary string before it reaches a caller or a log. */
export function redactSecrets(value: string): string {
  let out = value;
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern, (match) => `${match.slice(0, match.search(/[\s:=]/) + 1)}[redacted]`);
  }
  return out;
}

/** Reject CRLF / control-character header injection. */
export function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character (CRLF injection) in header value");
  }
  return value;
}

/** Reject header names that could smuggle a second header. */
export function sanitizeHeaderName(name: string): string {
  if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) {
    throw new Error(`Invalid header name: ${redactSecrets(name)}`);
  }
  return name;
}

/** True when a key could pollute an object prototype. */
export function isPollutingKey(key: string): boolean {
  return POLLUTION_KEYS.has(key);
}

/**
 * Encode a path parameter, rejecting traversal (`..`, encoded dots, slashes),
 * control characters and empty values before they reach the URL.
 */
export function encodePathSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (CONTROL_CHARS.test(raw)) {
    throw new Error(`Unsafe path parameter: ${redactSecrets(raw)}`);
  }
  let decoded = raw;
  for (let i = 0; i < 3; i += 1) {
    let next = decoded;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      break;
    }
    if (next === decoded) break;
    decoded = next;
  }
  if (/[/\\@]/.test(decoded) || decoded.includes("..") || decoded.includes("\u0000")) {
    throw new Error(`Unsafe path parameter: ${redactSecrets(raw)}`);
  }
  if (/%2f|%5c|%2e/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${redactSecrets(raw)}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Append query/form values, skipping prototype-polluting keys. */
function appendParams(target: URLSearchParams, values: object | undefined): void {
  if (!values) return;
  for (const [key, value] of Object.entries(values) as [string, ParamValue][]) {
    if (isPollutingKey(key)) continue;
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      for (const item of value) {
        target.append(key, String(item));
      }
    } else {
      target.append(key, String(value));
    }
  }
}

function extractErrorMessage(body: unknown): string | undefined {
  if (body && typeof body === "object") {
    const record = body as { message?: unknown; error?: unknown; code?: unknown };
    if (typeof record.message === "string" && record.message.length > 0) {
      return redactSecrets(record.message);
    }
    if (typeof record.code === "number" && typeof record.error === "string") {
      return redactSecrets(`Twilio error ${record.code}: ${record.error}`);
    }
  }
  if (typeof body === "string" && body.length > 0) {
    return redactSecrets(body.slice(0, 512));
  }
  return undefined;
}

function basicAuth(accountSid: string, authToken: string): string {
  return `Basic ${btoa(`${accountSid}:${authToken}`)}`;
}

/** Parse a `Retry-After` header (delta-seconds or HTTP-date) into milliseconds. */
function parseRetryAfter(value: string | null): number | undefined {
  if (!value) return undefined;
  if (/^\d+(\.\d+)?$/.test(value.trim())) {
    const seconds = Number(value);
    if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000;
  }
  const epoch = Date.parse(value);
  if (Number.isFinite(epoch)) return Math.max(0, epoch - Date.now());
  return undefined;
}

/** True for AbortController-driven failures (timeout or caller abort). */
function isAbortError(error: unknown): boolean {
  return error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError");
}

/**
 * Maximum JSON nesting depth of a raw document, computed without parsing so a
 * hostile deeply-nested body can never exhaust the call stack.
 */
export function jsonDepth(text: string): number {
  let depth = 0;
  let max = 0;
  let inString = false;
  let escaped = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === "{" || ch === "[") {
      depth += 1;
      if (depth > max) max = depth;
    } else if (ch === "}" || ch === "]") {
      depth -= 1;
    }
  }
  return max;
}

/** Client for the Twilio IP Messaging REST API. */
export class IpMessagingClient {
  readonly baseUrl: string;
  private readonly config: IpMessagingClientConfig;
  private tokenInFlight: Promise<string> | undefined;

  constructor(config: IpMessagingClientConfig = {}) {
    this.config = config;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  }

  /**
   * Resolve the auth token exactly once per refresh cycle: concurrent callers
   * share a single in-flight promise (single-flight token refresh mutex).
   */
  private resolveToken(): Promise<string> {
    const { authToken } = this.config;
    if (!authToken) return Promise.resolve("");
    if (typeof authToken === "string") return Promise.resolve(authToken);
    if (this.tokenInFlight) return this.tokenInFlight;
    const pending = Promise.resolve()
      .then(() => authToken())
      .then(
        (token) => {
          this.tokenInFlight = undefined;
          return token;
        },
        (error: unknown) => {
          this.tokenInFlight = undefined;
          throw error;
        },
      );
    this.tokenInFlight = pending;
    return pending;
  }

  private async authHeader(): Promise<string | undefined> {
    const { accountSid } = this.config;
    if (!accountSid) return undefined;
    const token = await this.resolveToken();
    if (token.length === 0) return undefined;
    return basicAuth(accountSid, token);
  }

  private buildUrl(endpoint: EndpointSpec, options: RequestOptions): string {
    const method = endpoint.method.toUpperCase();
    if (!ALLOWED_METHODS.has(method)) {
      throw new Error(`Unsupported HTTP method: ${method}`);
    }
    const origin = new URL(this.baseUrl);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    if (origin.username || origin.password) {
      throw new Error("Credentials in the base URL are not allowed");
    }
    const resolved = endpoint.path.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = options.pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathSegment(value);
    });
    if (!resolved.startsWith("/")) {
      throw new Error("Endpoint path must be absolute");
    }
    const url = new URL(`${this.baseUrl}${resolved}`);
    if (url.origin !== origin.origin || url.protocol !== origin.protocol) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendParams(url.searchParams, options.query);
    return url.toString();
  }

  /**
   * Execute a single OpenAPI operation with bounded retries, Retry-After aware
   * backoff, AbortController timeouts, response size/depth limits and
   * defensive JSON handling.
   */
  async request<T>(endpoint: EndpointSpec, options: RequestOptions = {}): Promise<T> {
    const fetchFn = this.config.fetch ?? globalThis.fetch;
    const maxRetries = Math.max(0, this.config.maxRetries ?? 2);
    const baseDelayMs = Math.max(0, this.config.baseDelayMs ?? 50);
    const maxDelayMs = Math.max(0, this.config.maxDelayMs ?? 2_000);
    const timeoutMs = options.timeoutMs ?? this.config.timeoutMs ?? 15_000;
    const maxBytes = this.config.maxResponseBytes ?? MAX_RESPONSE_BYTES;
    const url = this.buildUrl(endpoint, options);
    const formParams = new URLSearchParams();
    appendParams(formParams, options.form);
    const payload = formParams.toString();

    if (options.signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }

    const backoff = (attempt: number, retryAfterMs?: number): number => {
      if (retryAfterMs !== undefined) return Math.min(retryAfterMs, maxDelayMs);
      return Math.min(baseDelayMs * 2 ** attempt, maxDelayMs);
    };

    let lastError: unknown = undefined;

    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.config.headers ?? {})) {
        headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
      }
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
      }
      const auth = await this.authHeader();
      if (auth) headers.set("Authorization", sanitizeHeaderValue(auth));
      if (payload.length > 0) headers.set("Content-Type", "application/x-www-form-urlencoded");

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const onAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", onAbort, { once: true });

      try {
        const response = await fetchFn(url, {
          method: endpoint.method.toUpperCase(),
          headers,
          body: payload.length > 0 ? payload : undefined,
          signal: controller.signal,
        });
        const declared = Number(response.headers.get("Content-Length") ?? "");
        if (Number.isFinite(declared) && declared > maxBytes) {
          throw new PayloadTooLargeError(maxBytes);
        }
        const text = await response.text();
        if (text.length > maxBytes) {
          throw new PayloadTooLargeError(maxBytes);
        }
        let parsed: unknown = undefined;
        let malformed = false;
        if (text.length > 0) {
          if (jsonDepth(text) > MAX_RESPONSE_DEPTH) {
            throw new Error(`Response JSON nesting exceeds ${MAX_RESPONSE_DEPTH} levels`);
          }
          try {
            parsed = JSON.parse(text);
          } catch {
            malformed = true;
            parsed = text;
          }
        }
        if (response.ok) {
          if (!malformed) return parsed as T;
          const error = new ApiError(`Malformed JSON response (${response.status})`, response.status, text.slice(0, 512));
          if (attempt < maxRetries) {
            lastError = error;
            await sleep(backoff(attempt));
            continue;
          }
          throw error;
        }
        const message = extractErrorMessage(parsed) ?? `HTTP ${response.status}`;
        const error = new ApiError(message, response.status, parsed);
        if (RETRYABLE_STATUS.has(response.status) && attempt < maxRetries) {
          lastError = error;
          await sleep(backoff(attempt, parseRetryAfter(response.headers.get("Retry-After"))));
          continue;
        }
        throw error;
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (error instanceof PayloadTooLargeError) throw error;
        if (error instanceof Error && error.message.startsWith("Response JSON nesting")) throw error;
        lastError = error;
        const externallyAborted = options.signal?.aborted === true;
        if (externallyAborted || isAbortError(error) || attempt >= maxRetries) throw error;
        await sleep(backoff(attempt));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
      }
    }

    throw lastError instanceof Error ? lastError : new Error("Request failed");
  }

  /** List push credentials. */
  listCredentials(query: PageQuery = {}, options: RequestOptions = {}): Promise<CredentialPage> {
    return this.request<CredentialPage>(EP_LIST_CREDENTIAL, { ...options, query });
  }

  /** Create a push credential. */
  createCredential(form: CreateCredentialForm, options: RequestOptions = {}): Promise<Credential> {
    return this.request<Credential>(EP_CREATE_CREDENTIAL, { ...options, form });
  }

  /** Delete a push credential. */
  deleteCredential(sid: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(EP_DELETE_CREDENTIAL, { ...options, pathParams: { Sid: sid } });
  }

  /** Fetch a push credential. */
  fetchCredential(sid: string, options: RequestOptions = {}): Promise<Credential> {
    return this.request<Credential>(EP_FETCH_CREDENTIAL, { ...options, pathParams: { Sid: sid } });
  }

  /** Update a push credential. */
  updateCredential(sid: string, form: UpdateCredentialForm, options: RequestOptions = {}): Promise<Credential> {
    return this.request<Credential>(EP_UPDATE_CREDENTIAL, { ...options, pathParams: { Sid: sid }, form });
  }

  /** List services. */
  listServices(query: PageQuery = {}, options: RequestOptions = {}): Promise<ServicePage> {
    return this.request<ServicePage>(EP_LIST_SERVICE, { ...options, query });
  }

  /** Create a service. */
  createService(form: CreateServiceForm, options: RequestOptions = {}): Promise<Service> {
    return this.request<Service>(EP_CREATE_SERVICE, { ...options, form });
  }

  /** List bindings of a service. */
  listBindings(serviceSid: string, query: ListBindingsQuery = {}, options: RequestOptions = {}): Promise<BindingPage> {
    return this.request<BindingPage>(EP_LIST_BINDING, { ...options, pathParams: { ServiceSid: serviceSid }, query });
  }

  /** Delete a service binding. */
  deleteBinding(serviceSid: string, sid: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(EP_DELETE_BINDING, { ...options, pathParams: { ServiceSid: serviceSid, Sid: sid } });
  }

  /** Fetch a service binding. */
  fetchBinding(serviceSid: string, sid: string, options: RequestOptions = {}): Promise<Binding> {
    return this.request<Binding>(EP_FETCH_BINDING, { ...options, pathParams: { ServiceSid: serviceSid, Sid: sid } });
  }

  /** List channels of a service. */
  listChannels(serviceSid: string, query: ListChannelsQuery = {}, options: RequestOptions = {}): Promise<ChannelPage> {
    return this.request<ChannelPage>(EP_LIST_CHANNEL, { ...options, pathParams: { ServiceSid: serviceSid }, query });
  }

  /** Create a channel in a service. */
  createChannel(serviceSid: string, form: CreateChannelForm, options: RequestOptions = {}): Promise<Channel> {
    return this.request<Channel>(EP_CREATE_CHANNEL, { ...options, pathParams: { ServiceSid: serviceSid }, form });
  }

  /** List invites of a channel. */
  listInvites(
    serviceSid: string,
    channelSid: string,
    query: ListInvitesQuery = {},
    options: RequestOptions = {},
  ): Promise<InvitePage> {
    return this.request<InvitePage>(EP_LIST_INVITE, {
      ...options,
      pathParams: { ServiceSid: serviceSid, ChannelSid: channelSid },
      query,
    });
  }

  /** Invite an identity to a channel. */
  createInvite(
    serviceSid: string,
    channelSid: string,
    form: CreateInviteForm,
    options: RequestOptions = {},
  ): Promise<Invite> {
    return this.request<Invite>(EP_CREATE_INVITE, {
      ...options,
      pathParams: { ServiceSid: serviceSid, ChannelSid: channelSid },
      form,
    });
  }

  /** Delete a channel invite. */
  deleteInvite(serviceSid: string, channelSid: string, sid: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(EP_DELETE_INVITE, {
      ...options,
      pathParams: { ServiceSid: serviceSid, ChannelSid: channelSid, Sid: sid },
    });
  }

  /** Fetch a channel invite. */
  fetchInvite(serviceSid: string, channelSid: string, sid: string, options: RequestOptions = {}): Promise<Invite> {
    return this.request<Invite>(EP_FETCH_INVITE, {
      ...options,
      pathParams: { ServiceSid: serviceSid, ChannelSid: channelSid, Sid: sid },
    });
  }

  /** List members of a channel. */
  listMembers(
    serviceSid: string,
    channelSid: string,
    query: ListMembersQuery = {},
    options: RequestOptions = {},
  ): Promise<MemberPage> {
    return this.request<MemberPage>(EP_LIST_MEMBER, {
      ...options,
      pathParams: { ServiceSid: serviceSid, ChannelSid: channelSid },
      query,
    });
  }

  /** Add a member to a channel. */
  createMember(
    serviceSid: string,
    channelSid: string,
    form: CreateMemberForm,
    options: RequestOptions = {},
  ): Promise<Member> {
    return this.request<Member>(EP_CREATE_MEMBER, {
      ...options,
      pathParams: { ServiceSid: serviceSid, ChannelSid: channelSid },
      form,
    });
  }

  /** Remove a member from a channel. */
  deleteMember(serviceSid: string, channelSid: string, sid: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(EP_DELETE_MEMBER, {
      ...options,
      pathParams: { ServiceSid: serviceSid, ChannelSid: channelSid, Sid: sid },
    });
  }

  /** Fetch a channel member. */
  fetchMember(serviceSid: string, channelSid: string, sid: string, options: RequestOptions = {}): Promise<Member> {
    return this.request<Member>(EP_FETCH_MEMBER, {
      ...options,
      pathParams: { ServiceSid: serviceSid, ChannelSid: channelSid, Sid: sid },
    });
  }

  /** Update a channel member. */
  updateMember(
    serviceSid: string,
    channelSid: string,
    sid: string,
    form: UpdateMemberForm,
    options: RequestOptions = {},
  ): Promise<Member> {
    return this.request<Member>(EP_UPDATE_MEMBER, {
      ...options,
      pathParams: { ServiceSid: serviceSid, ChannelSid: channelSid, Sid: sid },
      form,
    });
  }

  /** List messages of a channel. */
  listMessages(
    serviceSid: string,
    channelSid: string,
    query: ListMessagesQuery = {},
    options: RequestOptions = {},
  ): Promise<MessagePage> {
    return this.request<MessagePage>(EP_LIST_MESSAGE, {
      ...options,
      pathParams: { ServiceSid: serviceSid, ChannelSid: channelSid },
      query,
    });
  }

  /** Send a message to a channel. */
  createMessage(
    serviceSid: string,
    channelSid: string,
    form: CreateMessageForm,
    options: RequestOptions = {},
  ): Promise<Message> {
    return this.request<Message>(EP_CREATE_MESSAGE, {
      ...options,
      pathParams: { ServiceSid: serviceSid, ChannelSid: channelSid },
      form,
    });
  }

  /** Delete a message. */
  deleteMessage(serviceSid: string, channelSid: string, sid: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(EP_DELETE_MESSAGE, {
      ...options,
      pathParams: { ServiceSid: serviceSid, ChannelSid: channelSid, Sid: sid },
    });
  }

  /** Fetch a message. */
  fetchMessage(serviceSid: string, channelSid: string, sid: string, options: RequestOptions = {}): Promise<Message> {
    return this.request<Message>(EP_FETCH_MESSAGE, {
      ...options,
      pathParams: { ServiceSid: serviceSid, ChannelSid: channelSid, Sid: sid },
    });
  }

  /** Update a message. */
  updateMessage(
    serviceSid: string,
    channelSid: string,
    sid: string,
    form: UpdateMessageForm,
    options: RequestOptions = {},
  ): Promise<Message> {
    return this.request<Message>(EP_UPDATE_MESSAGE, {
      ...options,
      pathParams: { ServiceSid: serviceSid, ChannelSid: channelSid, Sid: sid },
      form,
    });
  }

  /** List webhooks configured on a channel. */
  listChannelWebhooks(
    serviceSid: string,
    channelSid: string,
    query: PageQuery = {},
    options: RequestOptions = {},
  ): Promise<ChannelWebhookPage> {
    return this.request<ChannelWebhookPage>(EP_LIST_CHANNEL_WEBHOOK, {
      ...options,
      pathParams: { ServiceSid: serviceSid, ChannelSid: channelSid },
      query,
    });
  }

  /** Create a webhook on a channel. */
  createChannelWebhook(
    serviceSid: string,
    channelSid: string,
    form: CreateChannelWebhookForm,
    options: RequestOptions = {},
  ): Promise<ChannelWebhook> {
    return this.request<ChannelWebhook>(EP_CREATE_CHANNEL_WEBHOOK, {
      ...options,
      pathParams: { ServiceSid: serviceSid, ChannelSid: channelSid },
      form,
    });
  }

  /** Delete a channel webhook. */
  deleteChannelWebhook(
    serviceSid: string,
    channelSid: string,
    sid: string,
    options: RequestOptions = {},
  ): Promise<void> {
    return this.request<void>(EP_DELETE_CHANNEL_WEBHOOK, {
      ...options,
      pathParams: { ServiceSid: serviceSid, ChannelSid: channelSid, Sid: sid },
    });
  }

  /** Fetch a channel webhook. */
  fetchChannelWebhook(
    serviceSid: string,
    channelSid: string,
    sid: string,
    options: RequestOptions = {},
  ): Promise<ChannelWebhook> {
    return this.request<ChannelWebhook>(EP_FETCH_CHANNEL_WEBHOOK, {
      ...options,
      pathParams: { ServiceSid: serviceSid, ChannelSid: channelSid, Sid: sid },
    });
  }

  /** Update a channel webhook. */
  updateChannelWebhook(
    serviceSid: string,
    channelSid: string,
    sid: string,
    form: UpdateChannelWebhookForm,
    options: RequestOptions = {},
  ): Promise<ChannelWebhook> {
    return this.request<ChannelWebhook>(EP_UPDATE_CHANNEL_WEBHOOK, {
      ...options,
      pathParams: { ServiceSid: serviceSid, ChannelSid: channelSid, Sid: sid },
      form,
    });
  }

  /** Delete a channel. */
  deleteChannel(serviceSid: string, sid: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(EP_DELETE_CHANNEL, { ...options, pathParams: { ServiceSid: serviceSid, Sid: sid } });
  }

  /** Fetch a channel. */
  fetchChannel(serviceSid: string, sid: string, options: RequestOptions = {}): Promise<Channel> {
    return this.request<Channel>(EP_FETCH_CHANNEL, { ...options, pathParams: { ServiceSid: serviceSid, Sid: sid } });
  }

  /** Update a channel. */
  updateChannel(
    serviceSid: string,
    sid: string,
    form: UpdateChannelForm,
    options: RequestOptions = {},
  ): Promise<Channel> {
    return this.request<Channel>(EP_UPDATE_CHANNEL, {
      ...options,
      pathParams: { ServiceSid: serviceSid, Sid: sid },
      form,
    });
  }

  /** List roles of a service. */
  listRoles(serviceSid: string, query: PageQuery = {}, options: RequestOptions = {}): Promise<RolePage> {
    return this.request<RolePage>(EP_LIST_ROLE, { ...options, pathParams: { ServiceSid: serviceSid }, query });
  }

  /** Create a role in a service. */
  createRole(serviceSid: string, form: CreateRoleForm, options: RequestOptions = {}): Promise<Role> {
    return this.request<Role>(EP_CREATE_ROLE, { ...options, pathParams: { ServiceSid: serviceSid }, form });
  }

  /** Delete a role. */
  deleteRole(serviceSid: string, sid: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(EP_DELETE_ROLE, { ...options, pathParams: { ServiceSid: serviceSid, Sid: sid } });
  }

  /** Fetch a role. */
  fetchRole(serviceSid: string, sid: string, options: RequestOptions = {}): Promise<Role> {
    return this.request<Role>(EP_FETCH_ROLE, { ...options, pathParams: { ServiceSid: serviceSid, Sid: sid } });
  }

  /** Update a role's permissions. */
  updateRole(serviceSid: string, sid: string, form: UpdateRoleForm, options: RequestOptions = {}): Promise<Role> {
    return this.request<Role>(EP_UPDATE_ROLE, {
      ...options,
      pathParams: { ServiceSid: serviceSid, Sid: sid },
      form,
    });
  }

  /** List users of a service. */
  listUsers(serviceSid: string, query: PageQuery = {}, options: RequestOptions = {}): Promise<UserPage> {
    return this.request<UserPage>(EP_LIST_USER, { ...options, pathParams: { ServiceSid: serviceSid }, query });
  }

  /** Create a user in a service. */
  createUser(serviceSid: string, form: CreateUserForm, options: RequestOptions = {}): Promise<User> {
    return this.request<User>(EP_CREATE_USER, { ...options, pathParams: { ServiceSid: serviceSid }, form });
  }

  /** Delete a user. */
  deleteUser(serviceSid: string, sid: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(EP_DELETE_USER, { ...options, pathParams: { ServiceSid: serviceSid, Sid: sid } });
  }

  /** Fetch a user. */
  fetchUser(serviceSid: string, sid: string, options: RequestOptions = {}): Promise<User> {
    return this.request<User>(EP_FETCH_USER, { ...options, pathParams: { ServiceSid: serviceSid, Sid: sid } });
  }

  /** Update a user. */
  updateUser(serviceSid: string, sid: string, form: UpdateUserForm, options: RequestOptions = {}): Promise<User> {
    return this.request<User>(EP_UPDATE_USER, {
      ...options,
      pathParams: { ServiceSid: serviceSid, Sid: sid },
      form,
    });
  }

  /** List bindings of a user. */
  listUserBindings(
    serviceSid: string,
    userSid: string,
    query: ListUserBindingsQuery = {},
    options: RequestOptions = {},
  ): Promise<UserBindingPage> {
    return this.request<UserBindingPage>(EP_LIST_USER_BINDING, {
      ...options,
      pathParams: { ServiceSid: serviceSid, UserSid: userSid },
      query,
    });
  }

  /** Delete a user binding. */
  deleteUserBinding(serviceSid: string, userSid: string, sid: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(EP_DELETE_USER_BINDING, {
      ...options,
      pathParams: { ServiceSid: serviceSid, UserSid: userSid, Sid: sid },
    });
  }

  /** Fetch a user binding. */
  fetchUserBinding(
    serviceSid: string,
    userSid: string,
    sid: string,
    options: RequestOptions = {},
  ): Promise<UserBinding> {
    return this.request<UserBinding>(EP_FETCH_USER_BINDING, {
      ...options,
      pathParams: { ServiceSid: serviceSid, UserSid: userSid, Sid: sid },
    });
  }

  /** List channels a user participates in. */
  listUserChannels(
    serviceSid: string,
    userSid: string,
    query: PageQuery = {},
    options: RequestOptions = {},
  ): Promise<UserChannelPage> {
    return this.request<UserChannelPage>(EP_LIST_USER_CHANNEL, {
      ...options,
      pathParams: { ServiceSid: serviceSid, UserSid: userSid },
      query,
    });
  }

  /** Remove a user from a channel. */
  deleteUserChannel(
    serviceSid: string,
    userSid: string,
    channelSid: string,
    options: RequestOptions = {},
  ): Promise<void> {
    return this.request<void>(EP_DELETE_USER_CHANNEL, {
      ...options,
      pathParams: { ServiceSid: serviceSid, UserSid: userSid, ChannelSid: channelSid },
    });
  }

  /** Fetch a user's channel membership. */
  fetchUserChannel(
    serviceSid: string,
    userSid: string,
    channelSid: string,
    options: RequestOptions = {},
  ): Promise<UserChannel> {
    return this.request<UserChannel>(EP_FETCH_USER_CHANNEL, {
      ...options,
      pathParams: { ServiceSid: serviceSid, UserSid: userSid, ChannelSid: channelSid },
    });
  }

  /** Update a user's channel membership. */
  updateUserChannel(
    serviceSid: string,
    userSid: string,
    channelSid: string,
    form: UpdateUserChannelForm,
    options: RequestOptions = {},
  ): Promise<UserChannel> {
    return this.request<UserChannel>(EP_UPDATE_USER_CHANNEL, {
      ...options,
      pathParams: { ServiceSid: serviceSid, UserSid: userSid, ChannelSid: channelSid },
      form,
    });
  }

  /** Delete a service. */
  deleteService(sid: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(EP_DELETE_SERVICE, { ...options, pathParams: { Sid: sid } });
  }

  /** Fetch a service. */
  fetchService(sid: string, options: RequestOptions = {}): Promise<Service> {
    return this.request<Service>(EP_FETCH_SERVICE, { ...options, pathParams: { Sid: sid } });
  }

  /** Update a service configuration. */
  updateService(sid: string, form: UpdateServiceForm, options: RequestOptions = {}): Promise<Service> {
    return this.request<Service>(EP_UPDATE_SERVICE, { ...options, pathParams: { Sid: sid }, form });
  }
}

/** Create an {@link IpMessagingClient}. */
export function createClient(config: IpMessagingClientConfig = {}): IpMessagingClient {
  return new IpMessagingClient(config);
}

/** Convenience helper building the `X-Twilio-Webhook-Enabled` header. */
export function webhookEnabledHeader(value: WebhookEnabled): Record<string, string> {
  return { "X-Twilio-Webhook-Enabled": value };
}
