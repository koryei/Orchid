/**
 * Zero-dependency TypeScript SDK for the Stream Chat API (v80.2.0).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type PathParams = Record<string, string | number>;
export type QueryParams = Record<string, string | number | boolean | undefined>;

export interface RequestOptions {
  readonly pathParams?: PathParams;
  readonly query?: QueryParams;
  readonly body?: unknown;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  apiKey?: string;
  token?: string;
  authType?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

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

const ENDPOINT_TABLE: ReadonlyArray<readonly [string, string, string]> = [
  ["GET", "/app", "GetApp"],
  ["PATCH", "/app", "UpdateApp"],
  ["GET", "/blocklists", "ListBlockLists"],
  ["POST", "/blocklists", "CreateBlockList"],
  ["DELETE", "/blocklists/{name}", "DeleteBlockList"],
  ["GET", "/blocklists/{name}", "GetBlockList"],
  ["PUT", "/blocklists/{name}", "UpdateBlockList"],
  ["POST", "/calls/", "GetCallToken__1"],
  ["POST", "/calls/{call_id}", "GetCallToken_call_id_0"],
  ["GET", "/campaigns", "QueryCampaigns"],
  ["POST", "/campaigns", "CreateCampaign"],
  ["DELETE", "/campaigns/{id}", "DeleteCampaign"],
  ["PUT", "/campaigns/{id}", "UpdateCampaign"],
  ["PATCH", "/campaigns/{id}/resume", "ResumeCampaign"],
  ["PATCH", "/campaigns/{id}/schedule", "ScheduleCampaign"],
  ["PATCH", "/campaigns/{id}/stop", "StopCampaign"],
  ["POST", "/campaigns/{id}/test", "TestCampaign"],
  ["POST", "/channels", "QueryChannels"],
  ["POST", "/channels/delete", "DeleteChannels"],
  ["POST", "/channels/read", "MarkChannelsRead"],
  ["POST", "/channels/{type}/query", "GetOrCreateChannel_type_1"],
  ["DELETE", "/channels/{type}/{id}", "DeleteChannel"],
  ["PATCH", "/channels/{type}/{id}", "UpdateChannelPartial"],
  ["POST", "/channels/{type}/{id}", "UpdateChannel"],
  ["POST", "/channels/{type}/{id}/call", "CreateCall"],
  ["POST", "/channels/{type}/{id}/event", "SendEvent"],
  ["DELETE", "/channels/{type}/{id}/file", "DeleteFile"],
  ["POST", "/channels/{type}/{id}/file", "UploadFile"],
  ["POST", "/channels/{type}/{id}/hide", "HideChannel"],
  ["DELETE", "/channels/{type}/{id}/image", "DeleteImage"],
  ["POST", "/channels/{type}/{id}/image", "UploadImage"],
  ["POST", "/channels/{type}/{id}/message", "SendMessage"],
  ["GET", "/channels/{type}/{id}/messages", "GetManyMessages"],
  ["POST", "/channels/{type}/{id}/query", "GetOrCreateChannel_type_id_0"],
  ["POST", "/channels/{type}/{id}/read", "MarkRead"],
  ["POST", "/channels/{type}/{id}/show", "ShowChannel"],
  ["POST", "/channels/{type}/{id}/stop-watching", "StopWatchingChannel"],
  ["POST", "/channels/{type}/{id}/truncate", "TruncateChannel"],
  ["POST", "/channels/{type}/{id}/unread", "MarkUnread"],
  ["GET", "/channeltypes", "ListChannelTypes"],
  ["POST", "/channeltypes", "CreateChannelType"],
  ["DELETE", "/channeltypes/{name}", "DeleteChannelType"],
  ["GET", "/channeltypes/{name}", "GetChannelType"],
  ["PUT", "/channeltypes/{name}", "UpdateChannelType"],
  ["POST", "/check_push", "CheckPush"],
  ["POST", "/check_sqs", "CheckSQS"],
  ["GET", "/commands", "ListCommands"],
  ["POST", "/commands", "CreateCommand"],
  ["DELETE", "/commands/{name}", "DeleteCommand"],
  ["GET", "/commands/{name}", "GetCommand"],
  ["PUT", "/commands/{name}", "UpdateCommand"],
  ["GET", "/connect", "Connect"],
  ["DELETE", "/devices", "DeleteDevice"],
  ["GET", "/devices", "ListDevices"],
  ["POST", "/devices", "CreateDevice"],
  ["POST", "/export/users", "ExportUser"],
  ["POST", "/export_channels", "ExportChannels"],
  ["GET", "/export_channels/{id}", "GetExportChannelsStatus"],
  ["POST", "/guest", "CreateGuest"],
  ["POST", "/import_urls", "CreateImportURL"],
  ["GET", "/imports", "ListImports"],
  ["POST", "/imports", "CreateImport"],
  ["GET", "/imports/{id}", "GetImport"],
  ["GET", "/longpoll", "LongPoll"],
  ["GET", "/members", "QueryMembers"],
  ["DELETE", "/messages/{id}", "DeleteMessage"],
  ["GET", "/messages/{id}", "GetMessage"],
  ["POST", "/messages/{id}", "UpdateMessage"],
  ["PUT", "/messages/{id}", "UpdateMessagePartial"],
  ["POST", "/messages/{id}/action", "RunMessageAction"],
  ["POST", "/messages/{id}/commit", "CommitMessage"],
  ["POST", "/messages/{id}/reaction", "SendReaction"],
  ["DELETE", "/messages/{id}/reaction/{type}", "DeleteReaction"],
  ["GET", "/messages/{id}/reactions", "GetReactions"],
  ["POST", "/messages/{id}/translate", "TranslateMessage"],
  ["GET", "/messages/{parent_id}/replies", "GetReplies"],
  ["DELETE", "/moderation/ban", "Unban"],
  ["POST", "/moderation/ban", "Ban"],
  ["POST", "/moderation/flag", "Flag"],
  ["GET", "/moderation/flags/message", "QueryMessageFlags"],
  ["POST", "/moderation/mute", "MuteUser"],
  ["POST", "/moderation/mute/channel", "MuteChannel"],
  ["POST", "/moderation/unflag", "Unflag"],
  ["POST", "/moderation/unmute", "UnmuteUser"],
  ["POST", "/moderation/unmute/channel", "UnmuteChannel"],
  ["GET", "/og", "GetOG"],
  ["GET", "/permissions", "ListPermissions"],
  ["GET", "/permissions/{id}", "GetPermission"],
  ["GET", "/push_providers", "ListPushProviders"],
  ["POST", "/push_providers", "UpsertPushProvider"],
  ["DELETE", "/push_providers/{type}/{name}", "DeletePushProvider"],
  ["GET", "/query_banned_users", "QueryBannedUsers"],
  ["GET", "/rate_limits", "GetRateLimits"],
  ["GET", "/recipients", "QueryRecipients"],
  ["GET", "/roles", "ListRoles"],
  ["POST", "/roles", "CreateRole"],
  ["DELETE", "/roles/{name}", "DeleteRole"],
  ["GET", "/search", "Search"],
  ["GET", "/segments", "QuerySegments"],
  ["POST", "/segments", "CreateSegment"],
  ["DELETE", "/segments/{id}", "DeleteSegment"],
  ["PUT", "/segments/{id}", "UpdateSegment"],
  ["POST", "/sync", "Sync"],
  ["GET", "/tasks/{id}", "GetTask"],
  ["GET", "/users", "QueryUsers"],
  ["PATCH", "/users", "UpdateUsersPartial"],
  ["POST", "/users", "UpdateUsers"],
  ["POST", "/users/deactivate", "DeactivateUsers"],
  ["POST", "/users/delete", "DeleteUsers"],
  ["POST", "/users/reactivate", "ReactivateUsers"],
  ["POST", "/users/restore", "RestoreUsers"],
  ["DELETE", "/users/{user_id}", "DeleteUser"],
  ["POST", "/users/{user_id}/deactivate", "DeactivateUser"],
  ["POST", "/users/{user_id}/event", "SendUserCustomEvent"],
  ["GET", "/users/{user_id}/export", "ExportUser"],
  ["POST", "/users/{user_id}/reactivate", "ReactivateUser"],
];

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ENDPOINT_TABLE.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

const DEFAULT_BASE_URL = "https://chat.stream-io-api.com";

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function expandPath(template: string, pathParams: PathParams | undefined): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawName: string) => {
    const value = pathParams?.[rawName];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing path parameter: ${rawName}`);
    }
    return encodeURIComponent(String(value));
  });
}

function buildUrl(
  baseUrl: string,
  path: string,
  query: QueryParams | undefined
): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export type CallResult = Record<string, unknown>;

export class StreamChatClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const headers: Record<string, string> = { ...(options.headers ?? {}) };
    if (options.apiKey !== undefined) headers["X-API-Key"] = options.apiKey;
    if (options.token !== undefined) headers.Authorization = options.token;
    headers["stream-auth-type"] = options.authType ?? (options.token !== undefined ? "jwt" : "api_key");
    this.headers = headers;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const expanded = expandPath(path, options.pathParams);
    const url = buildUrl(this.baseUrl, expanded, options.query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      let bodyText: string | undefined;
      if (options.body !== undefined) {
        headers.set("Content-Type", "application/json");
        bodyText = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Invoke any documented endpoint by its HTTP method and OpenAPI path template. */
  async call<T = CallResult>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    return this.request<T>(method.toUpperCase(), path, options);
  }
}

export function createClient(options: ClientOptions = {}): StreamChatClient {
  return new StreamChatClient(options);
}
