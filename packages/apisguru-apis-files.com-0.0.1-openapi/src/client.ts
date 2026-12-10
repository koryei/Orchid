/**
 * Zero-dependency TypeScript SDK for the Files.com API (v0.0.1).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `URLSearchParams`,
 * `Headers`, `AbortController`.
 */

/** Default API origin including the REST version prefix. */
export const DEFAULT_BASE_URL = "https://app.files.com/api/rest/v1";

/** A single OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** An API key, or a (possibly async) provider for one. */
export type ApiKey = string | (() => string | Promise<string>);

/** Configuration for {@link FilesClient}. */
export interface FilesClientConfig {
  /** API origin, defaults to {@link DEFAULT_BASE_URL}. */
  baseUrl?: string;
  /** Files.com API key or a provider function invoked per request. */
  apiKey?: ApiKey;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-request timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/5xx/network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  baseDelayMs?: number;
}

/** Per-call options. */
export interface RequestOptions {
  /** Values substituted into `{name}` path placeholders. */
  pathParams?: Record<string, string | number | boolean>;
  /** Query parameters, including nested objects and arrays. */
  query?: Record<string, unknown>;
  /** Request body sent as JSON or form encoded. */
  body?: Record<string, unknown>;
  /** Body encoding, defaults to `json`. */
  contentType?: "json" | "form";
  /** Extra headers for this call. */
  headers?: Record<string, string>;
  /** Caller supplied abort signal. */
  signal?: AbortSignal;
  /** Overrides the configured timeout. */
  timeoutMs?: number;
}

/** Error thrown for non-2xx responses and malformed payloads. */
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

const ENDPOINT_TABLE = `GET /action_notification_export_results GetActionNotificationExportResults
POST /action_notification_exports PostActionNotificationExports
GET /action_notification_exports/{id} GetActionNotificationExportsId
POST /action_webhook_failures/{id}/retry PostActionWebhookFailuresIdRetry
GET /api_key ApiKeyFindCurrent
PATCH /api_key ApiKeyUpdateCurrent
DELETE /api_key ApiKeyDeleteCurrent
GET /api_keys GetApiKeys
POST /api_keys PostApiKeys
GET /api_keys/{id} GetApiKeysId
PATCH /api_keys/{id} PatchApiKeysId
DELETE /api_keys/{id} DeleteApiKeysId
GET /apps GetApps
GET /as2_incoming_messages GetAs2IncomingMessages
GET /as2_outgoing_messages GetAs2OutgoingMessages
GET /as2_partners GetAs2Partners
POST /as2_partners PostAs2Partners
GET /as2_partners/{id} GetAs2PartnersId
PATCH /as2_partners/{id} PatchAs2PartnersId
DELETE /as2_partners/{id} DeleteAs2PartnersId
GET /as2_stations GetAs2Stations
POST /as2_stations PostAs2Stations
GET /as2_stations/{id} GetAs2StationsId
PATCH /as2_stations/{id} PatchAs2StationsId
DELETE /as2_stations/{id} DeleteAs2StationsId
GET /automation_runs GetAutomationRuns
GET /automation_runs/{id} GetAutomationRunsId
GET /automations GetAutomations
POST /automations PostAutomations
GET /automations/{id} GetAutomationsId
PATCH /automations/{id} PatchAutomationsId
DELETE /automations/{id} DeleteAutomationsId
GET /bandwidth_snapshots GetBandwidthSnapshots
GET /behaviors GetBehaviors
POST /behaviors PostBehaviors
GET /behaviors/folders/{path} BehaviorListForPath
POST /behaviors/webhook/test PostBehaviorsWebhookTest
GET /behaviors/{id} GetBehaviorsId
PATCH /behaviors/{id} PatchBehaviorsId
DELETE /behaviors/{id} DeleteBehaviorsId
GET /bundle_downloads GetBundleDownloads
GET /bundle_notifications GetBundleNotifications
POST /bundle_notifications PostBundleNotifications
GET /bundle_notifications/{id} GetBundleNotificationsId
PATCH /bundle_notifications/{id} PatchBundleNotificationsId
DELETE /bundle_notifications/{id} DeleteBundleNotificationsId
GET /bundle_recipients GetBundleRecipients
POST /bundle_recipients PostBundleRecipients
GET /bundle_registrations GetBundleRegistrations
GET /bundles GetBundles
POST /bundles PostBundles
GET /bundles/{id} GetBundlesId
PATCH /bundles/{id} PatchBundlesId
DELETE /bundles/{id} DeleteBundlesId
POST /bundles/{id}/share PostBundlesIdShare
GET /clickwraps GetClickwraps
POST /clickwraps PostClickwraps
GET /clickwraps/{id} GetClickwrapsId
PATCH /clickwraps/{id} PatchClickwrapsId
DELETE /clickwraps/{id} DeleteClickwrapsId
GET /dns_records GetDnsRecords
GET /external_events GetExternalEvents
POST /external_events PostExternalEvents
GET /external_events/{id} GetExternalEventsId
POST /file_actions/begin_upload/{path} FileActionBeginUpload
POST /file_actions/copy/{path} FileActionCopy
GET /file_actions/metadata/{path} FileActionFind
POST /file_actions/move/{path} FileActionMove
POST /file_comment_reactions PostFileCommentReactions
DELETE /file_comment_reactions/{id} DeleteFileCommentReactionsId
POST /file_comments PostFileComments
GET /file_comments/files/{path} FileCommentListForPath
PATCH /file_comments/{id} PatchFileCommentsId
DELETE /file_comments/{id} DeleteFileCommentsId
GET /file_migrations/{id} GetFileMigrationsId
GET /files/{path} FileDownload
POST /files/{path} PostFilesPath
PATCH /files/{path} PatchFilesPath
DELETE /files/{path} DeleteFilesPath
GET /folders/{path} FolderListForPath
POST /folders/{path} PostFoldersPath
GET /form_field_sets GetFormFieldSets
POST /form_field_sets PostFormFieldSets
GET /form_field_sets/{id} GetFormFieldSetsId
PATCH /form_field_sets/{id} PatchFormFieldSetsId
DELETE /form_field_sets/{id} DeleteFormFieldSetsId
GET /group_users GetGroupUsers
POST /group_users PostGroupUsers
PATCH /group_users/{id} PatchGroupUsersId
DELETE /group_users/{id} DeleteGroupUsersId
GET /groups GetGroups
POST /groups PostGroups
PATCH /groups/{group_id}/memberships/{user_id} PatchGroupsGroupIdMembershipsUserId
DELETE /groups/{group_id}/memberships/{user_id} DeleteGroupsGroupIdMembershipsUserId
GET /groups/{group_id}/permissions GetGroupsGroupIdPermissions
GET /groups/{group_id}/users GetGroupsGroupIdUsers
POST /groups/{group_id}/users PostGroupsGroupIdUsers
GET /groups/{id} GetGroupsId
PATCH /groups/{id} PatchGroupsId
DELETE /groups/{id} DeleteGroupsId
GET /history HistoryList
GET /history/files/{path} HistoryListForFile
GET /history/folders/{path} HistoryListForFolder
GET /history/login HistoryListLogins
GET /history/users/{user_id} HistoryListForUser
GET /history_export_results GetHistoryExportResults
POST /history_exports PostHistoryExports
GET /history_exports/{id} GetHistoryExportsId
GET /inbox_recipients GetInboxRecipients
POST /inbox_recipients PostInboxRecipients
GET /inbox_registrations GetInboxRegistrations
GET /inbox_uploads GetInboxUploads
GET /invoices GetInvoices
GET /invoices/{id} GetInvoicesId
GET /ip_addresses GetIpAddresses
GET /ip_addresses/exavault-reserved GetIpAddressesExavaultReserved
GET /ip_addresses/reserved GetIpAddressesReserved
GET /locks/{path} LockListForPath
POST /locks/{path} PostLocksPath
DELETE /locks/{path} DeleteLocksPath
GET /message_comment_reactions GetMessageCommentReactions
POST /message_comment_reactions PostMessageCommentReactions
GET /message_comment_reactions/{id} GetMessageCommentReactionsId
DELETE /message_comment_reactions/{id} DeleteMessageCommentReactionsId
GET /message_comments GetMessageComments
POST /message_comments PostMessageComments
GET /message_comments/{id} GetMessageCommentsId
PATCH /message_comments/{id} PatchMessageCommentsId
DELETE /message_comments/{id} DeleteMessageCommentsId
GET /message_reactions GetMessageReactions
POST /message_reactions PostMessageReactions
GET /message_reactions/{id} GetMessageReactionsId
DELETE /message_reactions/{id} DeleteMessageReactionsId
GET /messages GetMessages
POST /messages PostMessages
GET /messages/{id} GetMessagesId
PATCH /messages/{id} PatchMessagesId
DELETE /messages/{id} DeleteMessagesId
GET /notifications GetNotifications
POST /notifications PostNotifications
GET /notifications/{id} GetNotificationsId
PATCH /notifications/{id} PatchNotificationsId
DELETE /notifications/{id} DeleteNotificationsId
GET /payments GetPayments
GET /payments/{id} GetPaymentsId
GET /permissions GetPermissions
POST /permissions PostPermissions
DELETE /permissions/{id} DeletePermissionsId
GET /priorities GetPriorities
GET /projects GetProjects
POST /projects PostProjects
GET /projects/{id} GetProjectsId
PATCH /projects/{id} PatchProjectsId
DELETE /projects/{id} DeleteProjectsId
GET /public_keys GetPublicKeys
POST /public_keys PostPublicKeys
GET /public_keys/{id} GetPublicKeysId
PATCH /public_keys/{id} PatchPublicKeysId
DELETE /public_keys/{id} DeletePublicKeysId
GET /remote_bandwidth_snapshots GetRemoteBandwidthSnapshots
GET /remote_servers GetRemoteServers
POST /remote_servers PostRemoteServers
GET /remote_servers/{id} GetRemoteServersId
PATCH /remote_servers/{id} PatchRemoteServersId
DELETE /remote_servers/{id} DeleteRemoteServersId
GET /remote_servers/{id}/configuration_file GetRemoteServersIdConfigurationFile
POST /remote_servers/{id}/configuration_file PostRemoteServersIdConfigurationFile
GET /requests GetRequests
POST /requests PostRequests
GET /requests/folders/{path} GetRequestsFoldersPath
DELETE /requests/{id} DeleteRequestsId
POST /sessions PostSessions
DELETE /sessions DeleteSessions
GET /settings_changes GetSettingsChanges
GET /sftp_host_keys GetSftpHostKeys
POST /sftp_host_keys PostSftpHostKeys
GET /sftp_host_keys/{id} GetSftpHostKeysId
PATCH /sftp_host_keys/{id} PatchSftpHostKeysId
DELETE /sftp_host_keys/{id} DeleteSftpHostKeysId
GET /site GetSite
PATCH /site PatchSite
GET /site/api_keys GetSiteApiKeys
POST /site/api_keys PostSiteApiKeys
GET /site/dns_records GetSiteDnsRecords
GET /site/ip_addresses GetSiteIpAddresses
POST /site/test-webhook PostSiteTestWebhook
GET /site/usage GetSiteUsage
GET /sso_strategies GetSsoStrategies
GET /sso_strategies/{id} GetSsoStrategiesId
POST /sso_strategies/{id}/sync PostSsoStrategiesIdSync
GET /styles/{path} GetStylesPath
PATCH /styles/{path} PatchStylesPath
DELETE /styles/{path} DeleteStylesPath
GET /usage_daily_snapshots GetUsageDailySnapshots
GET /usage_snapshots GetUsageSnapshots
PATCH /user PatchUser
GET /user/api_keys GetUserApiKeys
POST /user/api_keys PostUserApiKeys
GET /user/groups GetUserGroups
GET /user/public_keys GetUserPublicKeys
POST /user/public_keys PostUserPublicKeys
GET /user_cipher_uses GetUserCipherUses
GET /user_requests GetUserRequests
POST /user_requests PostUserRequests
GET /user_requests/{id} GetUserRequestsId
DELETE /user_requests/{id} DeleteUserRequestsId
GET /users GetUsers
POST /users PostUsers
GET /users/{id} GetUsersId
PATCH /users/{id} PatchUsersId
DELETE /users/{id} DeleteUsersId
POST /users/{id}/2fa/reset PostUsersId2faReset
POST /users/{id}/resend_welcome_email PostUsersIdResendWelcomeEmail
POST /users/{id}/unlock PostUsersIdUnlock
GET /users/{user_id}/api_keys GetUsersUserIdApiKeys
POST /users/{user_id}/api_keys PostUsersUserIdApiKeys
GET /users/{user_id}/cipher_uses GetUsersUserIdCipherUses
GET /users/{user_id}/groups GetUsersUserIdGroups
GET /users/{user_id}/permissions GetUsersUserIdPermissions
GET /users/{user_id}/public_keys GetUsersUserIdPublicKeys
POST /users/{user_id}/public_keys PostUsersUserIdPublicKeys
POST /webhook_tests PostWebhookTests`;

/** Manifest of every OpenAPI operation implemented by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_TABLE.split("\n").map((line) => {
  const [method, path, operationId] = line.split(" ");
  return { method: method ?? "", path: path ?? "", operationId: operationId ?? "" };
});

const ENDPOINTS_BY_ID: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint]),
);

/** Look up an operation by its OpenAPI `operationId`. */
export function findEndpoint(operationId: string): EndpointSpec | undefined {
  return ENDPOINTS_BY_ID.get(operationId);
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Encode a path parameter, stripping traversal segments and hostile bytes. */
function encodePathValue(value: string | number | boolean): string {
  const raw = String(value).replace(/\\/g, "/").replace(/\0/g, "");
  const segments = raw
    .split("/")
    .filter((segment) => segment.length > 0 && segment !== "." && segment !== "..");
  if (segments.length === 0) {
    throw new Error(`Unsafe path parameter: ${String(value)}`);
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
}

function appendQuery(search: URLSearchParams, key: string, value: unknown): void {
  if (value === undefined || value === null) return;
  if (Array.isArray(value)) {
    for (const item of value) appendQuery(search, key, item);
    return;
  }
  if (typeof value === "object") {
    for (const [childKey, childValue] of Object.entries(value as Record<string, unknown>)) {
      appendQuery(search, `${key}[${childKey}]`, childValue);
    }
    return;
  }
  search.append(key, String(value));
}

function errorMessage(body: unknown): string | undefined {
  if (body && typeof body === "object") {
    const record = body as Record<string, unknown>;
    for (const key of ["error", "message", "error_message"]) {
      const value = record[key];
      if (typeof value === "string" && value.length > 0) return value;
    }
  }
  if (typeof body === "string" && body.length > 0) return body;
  return undefined;
}

/** Client for the Files.com REST API. */
export class FilesClient {
  readonly baseUrl: string;
  private readonly config: FilesClientConfig;

  constructor(config: FilesClientConfig = {}) {
    this.config = config;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  }

  private async authHeader(): Promise<string | undefined> {
    const apiKey = this.config.apiKey;
    if (!apiKey) return undefined;
    const value = typeof apiKey === "function" ? await apiKey() : apiKey;
    return value.length > 0 ? value : undefined;
  }

  /** Resolve an endpoint path template plus parameters into an absolute URL. */
  buildUrl(
    path: string,
    pathParams?: Record<string, string | number | boolean>,
    query?: Record<string, unknown>,
  ): string {
    const origin = new URL(this.baseUrl);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathValue(value);
    });
    const url = new URL(`${this.baseUrl}${resolved}`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      appendQuery(url.searchParams, key, value);
    }
    return url.toString();
  }

  /** Execute an arbitrary HTTP request against the API. */
  async request<T = unknown>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const fetchFn = this.config.fetch ?? globalThis.fetch;
    const maxRetries = this.config.maxRetries ?? 2;
    const baseDelayMs = this.config.baseDelayMs ?? 100;
    const timeoutMs = options.timeoutMs ?? this.config.timeoutMs ?? 30_000;
    const url = this.buildUrl(path, options.pathParams, options.query);
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.config.headers ?? {})) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    const auth = await this.authHeader();
    if (auth) headers.set("X-FilesAPI-Key", sanitizeHeaderValue(auth));

    let payload: string | undefined;
    if (options.body !== undefined) {
      if (options.contentType === "form") {
        const form = new URLSearchParams();
        for (const [key, value] of Object.entries(options.body)) appendQuery(form, key, value);
        payload = form.toString();
        headers.set("Content-Type", "application/x-www-form-urlencoded");
      } else {
        payload = JSON.stringify(options.body);
        headers.set("Content-Type", "application/json");
      }
    }

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const onAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", onAbort, { once: true });
      try {
        const response = await fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const body = await this.parseBody(response);
        if (response.ok) return body as T;
        if (RETRYABLE_STATUS.has(response.status) && attempt < maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : baseDelayMs * (attempt + 1);
          await sleep(delay);
          continue;
        }
        throw new ApiError(errorMessage(body) ?? `HTTP ${response.status}`, response.status, body);
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt >= maxRetries) throw error;
        await sleep(baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
      }
    }
  }

  private async parseBody(response: Response): Promise<unknown> {
    if (response.status === 204) return undefined;
    const text = await response.text();
    if (text.length === 0) return undefined;
    try {
      return JSON.parse(text);
    } catch {
      if (response.ok) return text;
      return text;
    }
  }

  /** Execute an operation identified by its OpenAPI `operationId`. */
  call<T = unknown>(operationId: string, options: RequestOptions = {}): Promise<T> {
    const endpoint = findEndpoint(operationId);
    if (!endpoint) {
      return Promise.reject(new Error(`Unknown operationId: ${operationId}`));
    }
    return this.request<T>(endpoint.method, endpoint.path, options);
  }
}

/** Create a {@link FilesClient}. */
export function createClient(config: FilesClientConfig = {}): FilesClient {
  return new FilesClient(config);
}
