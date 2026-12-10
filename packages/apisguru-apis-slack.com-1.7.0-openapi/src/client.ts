/**
 * Zero-dependency TypeScript SDK for the Slack Web API
 * (`apisguru-apis-slack.com-1.7.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly required: readonly string[];
}

/** Scalar value accepted as a request parameter. */
export type ParamValue = string | number | boolean;

/** Parameter bag for a request (Slack uses query/form fields only). */
export type Params = Record<string, ParamValue | undefined>;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default bearer token applied to every request. */
  token?: string;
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

/**
 * Endpoint table: method, path, operationId and comma separated required
 * parameters for every operation of the OpenAPI document.
 */
const SPEC = [
  ["POST", "/admin.apps.approve", "admin_apps_approve", "token"],
  ["GET", "/admin.apps.approved.list", "admin_apps_approved_list", "token"],
  ["GET", "/admin.apps.requests.list", "admin_apps_requests_list", "token"],
  ["POST", "/admin.apps.restrict", "admin_apps_restrict", "token"],
  ["GET", "/admin.apps.restricted.list", "admin_apps_restricted_list", "token"],
  ["POST", "/admin.conversations.archive", "admin_conversations_archive", "token,channel_id"],
  ["POST", "/admin.conversations.convertToPrivate", "admin_conversations_convertToPrivate", "token,channel_id"],
  ["POST", "/admin.conversations.create", "admin_conversations_create", "token,name,is_private"],
  ["POST", "/admin.conversations.delete", "admin_conversations_delete", "token,channel_id"],
  ["POST", "/admin.conversations.disconnectShared", "admin_conversations_disconnectShared", "token,channel_id"],
  ["GET", "/admin.conversations.ekm.listOriginalConnectedChannelInfo", "admin_conversations_ekm_listOriginalConnectedChannelInfo", "token"],
  ["GET", "/admin.conversations.getConversationPrefs", "admin_conversations_getConversationPrefs", "token,channel_id"],
  ["GET", "/admin.conversations.getTeams", "admin_conversations_getTeams", "token,channel_id"],
  ["POST", "/admin.conversations.invite", "admin_conversations_invite", "token,user_ids,channel_id"],
  ["POST", "/admin.conversations.rename", "admin_conversations_rename", "token,channel_id,name"],
  ["POST", "/admin.conversations.restrictAccess.addGroup", "admin_conversations_restrictAccess_addGroup", "token,group_id,channel_id"],
  ["GET", "/admin.conversations.restrictAccess.listGroups", "admin_conversations_restrictAccess_listGroups", "token,channel_id"],
  ["POST", "/admin.conversations.restrictAccess.removeGroup", "admin_conversations_restrictAccess_removeGroup", "token,team_id,group_id,channel_id"],
  ["GET", "/admin.conversations.search", "admin_conversations_search", "token"],
  ["POST", "/admin.conversations.setConversationPrefs", "admin_conversations_setConversationPrefs", "token,channel_id,prefs"],
  ["POST", "/admin.conversations.setTeams", "admin_conversations_setTeams", "token,channel_id"],
  ["POST", "/admin.conversations.unarchive", "admin_conversations_unarchive", "token,channel_id"],
  ["POST", "/admin.emoji.add", "admin_emoji_add", "token,name,url"],
  ["POST", "/admin.emoji.addAlias", "admin_emoji_addAlias", "token,name,alias_for"],
  ["GET", "/admin.emoji.list", "admin_emoji_list", "token"],
  ["POST", "/admin.emoji.remove", "admin_emoji_remove", "token,name"],
  ["POST", "/admin.emoji.rename", "admin_emoji_rename", "token,name,new_name"],
  ["POST", "/admin.inviteRequests.approve", "admin_inviteRequests_approve", "token"],
  ["GET", "/admin.inviteRequests.approved.list", "admin_inviteRequests_approved_list", "token"],
  ["GET", "/admin.inviteRequests.denied.list", "admin_inviteRequests_denied_list", "token"],
  ["POST", "/admin.inviteRequests.deny", "admin_inviteRequests_deny", "token"],
  ["GET", "/admin.inviteRequests.list", "admin_inviteRequests_list", "token"],
  ["GET", "/admin.teams.admins.list", "admin_teams_admins_list", "token,team_id"],
  ["POST", "/admin.teams.create", "admin_teams_create", "token,team_domain,team_name"],
  ["GET", "/admin.teams.list", "admin_teams_list", "token"],
  ["GET", "/admin.teams.owners.list", "admin_teams_owners_list", "token,team_id"],
  ["GET", "/admin.teams.settings.info", "admin_teams_settings_info", "token,team_id"],
  ["POST", "/admin.teams.settings.setDefaultChannels", "admin_teams_settings_setDefaultChannels", "token,team_id,channel_ids"],
  ["POST", "/admin.teams.settings.setDescription", "admin_teams_settings_setDescription", "token,team_id,description"],
  ["POST", "/admin.teams.settings.setDiscoverability", "admin_teams_settings_setDiscoverability", "token,team_id,discoverability"],
  ["POST", "/admin.teams.settings.setIcon", "admin_teams_settings_setIcon", "token,image_url,team_id"],
  ["POST", "/admin.teams.settings.setName", "admin_teams_settings_setName", "token,team_id,name"],
  ["POST", "/admin.usergroups.addChannels", "admin_usergroups_addChannels", "token,usergroup_id,channel_ids"],
  ["POST", "/admin.usergroups.addTeams", "admin_usergroups_addTeams", "token,usergroup_id,team_ids"],
  ["GET", "/admin.usergroups.listChannels", "admin_usergroups_listChannels", "token,usergroup_id"],
  ["POST", "/admin.usergroups.removeChannels", "admin_usergroups_removeChannels", "token,usergroup_id,channel_ids"],
  ["POST", "/admin.users.assign", "admin_users_assign", "token,team_id,user_id"],
  ["POST", "/admin.users.invite", "admin_users_invite", "token,team_id,email,channel_ids"],
  ["GET", "/admin.users.list", "admin_users_list", "token,team_id"],
  ["POST", "/admin.users.remove", "admin_users_remove", "token,team_id,user_id"],
  ["POST", "/admin.users.session.invalidate", "admin_users_session_invalidate", "token,team_id,session_id"],
  ["POST", "/admin.users.session.reset", "admin_users_session_reset", "token,user_id"],
  ["POST", "/admin.users.setAdmin", "admin_users_setAdmin", "token,team_id,user_id"],
  ["POST", "/admin.users.setExpiration", "admin_users_setExpiration", "token,team_id,user_id,expiration_ts"],
  ["POST", "/admin.users.setOwner", "admin_users_setOwner", "token,team_id,user_id"],
  ["POST", "/admin.users.setRegular", "admin_users_setRegular", "token,team_id,user_id"],
  ["GET", "/api.test", "api_test", ""],
  ["GET", "/apps.event.authorizations.list", "apps_event_authorizations_list", "token,event_context"],
  ["GET", "/apps.permissions.info", "apps_permissions_info", ""],
  ["GET", "/apps.permissions.request", "apps_permissions_request", "token,scopes,trigger_id"],
  ["GET", "/apps.permissions.resources.list", "apps_permissions_resources_list", "token"],
  ["GET", "/apps.permissions.scopes.list", "apps_permissions_scopes_list", "token"],
  ["GET", "/apps.permissions.users.list", "apps_permissions_users_list", "token"],
  ["GET", "/apps.permissions.users.request", "apps_permissions_users_request", "token,scopes,trigger_id,user"],
  ["GET", "/apps.uninstall", "apps_uninstall", ""],
  ["GET", "/auth.revoke", "auth_revoke", "token"],
  ["GET", "/auth.test", "auth_test", "token"],
  ["GET", "/bots.info", "bots_info", "token"],
  ["POST", "/calls.add", "calls_add", "token,external_unique_id,join_url"],
  ["POST", "/calls.end", "calls_end", "token,id"],
  ["GET", "/calls.info", "calls_info", "token,id"],
  ["POST", "/calls.participants.add", "calls_participants_add", "token,id,users"],
  ["POST", "/calls.participants.remove", "calls_participants_remove", "token,id,users"],
  ["POST", "/calls.update", "calls_update", "token,id"],
  ["POST", "/chat.delete", "chat_delete", ""],
  ["POST", "/chat.deleteScheduledMessage", "chat_deleteScheduledMessage", "token"],
  ["GET", "/chat.getPermalink", "chat_getPermalink", "token,channel,message_ts"],
  ["POST", "/chat.meMessage", "chat_meMessage", ""],
  ["POST", "/chat.postEphemeral", "chat_postEphemeral", "token"],
  ["POST", "/chat.postMessage", "chat_postMessage", "token"],
  ["POST", "/chat.scheduleMessage", "chat_scheduleMessage", ""],
  ["GET", "/chat.scheduledMessages.list", "chat_scheduledMessages_list", ""],
  ["POST", "/chat.unfurl", "chat_unfurl", "token,channel,ts"],
  ["POST", "/chat.update", "chat_update", "token"],
  ["POST", "/conversations.archive", "conversations_archive", ""],
  ["POST", "/conversations.close", "conversations_close", ""],
  ["POST", "/conversations.create", "conversations_create", ""],
  ["GET", "/conversations.history", "conversations_history", ""],
  ["GET", "/conversations.info", "conversations_info", ""],
  ["POST", "/conversations.invite", "conversations_invite", ""],
  ["POST", "/conversations.join", "conversations_join", ""],
  ["POST", "/conversations.kick", "conversations_kick", ""],
  ["POST", "/conversations.leave", "conversations_leave", ""],
  ["GET", "/conversations.list", "conversations_list", ""],
  ["POST", "/conversations.mark", "conversations_mark", ""],
  ["GET", "/conversations.members", "conversations_members", ""],
  ["POST", "/conversations.open", "conversations_open", ""],
  ["POST", "/conversations.rename", "conversations_rename", ""],
  ["GET", "/conversations.replies", "conversations_replies", ""],
  ["POST", "/conversations.setPurpose", "conversations_setPurpose", ""],
  ["POST", "/conversations.setTopic", "conversations_setTopic", ""],
  ["POST", "/conversations.unarchive", "conversations_unarchive", ""],
  ["GET", "/dialog.open", "dialog_open", "token,dialog,trigger_id"],
  ["POST", "/dnd.endDnd", "dnd_endDnd", "token"],
  ["POST", "/dnd.endSnooze", "dnd_endSnooze", "token"],
  ["GET", "/dnd.info", "dnd_info", ""],
  ["POST", "/dnd.setSnooze", "dnd_setSnooze", "token,num_minutes"],
  ["GET", "/dnd.teamInfo", "dnd_teamInfo", ""],
  ["GET", "/emoji.list", "emoji_list", "token"],
  ["POST", "/files.comments.delete", "files_comments_delete", ""],
  ["POST", "/files.delete", "files_delete", ""],
  ["GET", "/files.info", "files_info", ""],
  ["GET", "/files.list", "files_list", ""],
  ["POST", "/files.remote.add", "files_remote_add", ""],
  ["GET", "/files.remote.info", "files_remote_info", ""],
  ["GET", "/files.remote.list", "files_remote_list", ""],
  ["POST", "/files.remote.remove", "files_remote_remove", ""],
  ["GET", "/files.remote.share", "files_remote_share", ""],
  ["POST", "/files.remote.update", "files_remote_update", ""],
  ["POST", "/files.revokePublicURL", "files_revokePublicURL", ""],
  ["POST", "/files.sharedPublicURL", "files_sharedPublicURL", ""],
  ["POST", "/files.upload", "files_upload", ""],
  ["GET", "/migration.exchange", "migration_exchange", "token,users"],
  ["GET", "/oauth.access", "oauth_access", ""],
  ["GET", "/oauth.token", "oauth_token", ""],
  ["GET", "/oauth.v2.access", "oauth_v2_access", "code"],
  ["POST", "/pins.add", "pins_add", "token,channel"],
  ["GET", "/pins.list", "pins_list", "token,channel"],
  ["POST", "/pins.remove", "pins_remove", "token,channel"],
  ["POST", "/reactions.add", "reactions_add", "token,channel,name,timestamp"],
  ["GET", "/reactions.get", "reactions_get", "token"],
  ["GET", "/reactions.list", "reactions_list", "token"],
  ["POST", "/reactions.remove", "reactions_remove", "token,name"],
  ["POST", "/reminders.add", "reminders_add", "token,text,time"],
  ["POST", "/reminders.complete", "reminders_complete", ""],
  ["POST", "/reminders.delete", "reminders_delete", ""],
  ["GET", "/reminders.info", "reminders_info", ""],
  ["GET", "/reminders.list", "reminders_list", ""],
  ["GET", "/rtm.connect", "rtm_connect", "token"],
  ["GET", "/search.messages", "search_messages", "token,query"],
  ["POST", "/stars.add", "stars_add", "token"],
  ["GET", "/stars.list", "stars_list", ""],
  ["POST", "/stars.remove", "stars_remove", "token"],
  ["GET", "/team.accessLogs", "team_accessLogs", "token"],
  ["GET", "/team.billableInfo", "team_billableInfo", "token"],
  ["GET", "/team.info", "team_info", "token"],
  ["GET", "/team.integrationLogs", "team_integrationLogs", "token"],
  ["GET", "/team.profile.get", "team_profile_get", "token"],
  ["POST", "/usergroups.create", "usergroups_create", "token"],
  ["POST", "/usergroups.disable", "usergroups_disable", "token"],
  ["POST", "/usergroups.enable", "usergroups_enable", "token"],
  ["GET", "/usergroups.list", "usergroups_list", "token"],
  ["POST", "/usergroups.update", "usergroups_update", "token"],
  ["GET", "/usergroups.users.list", "usergroups_users_list", "token,usergroup"],
  ["POST", "/usergroups.users.update", "usergroups_users_update", "token"],
  ["GET", "/users.conversations", "users_conversations", ""],
  ["POST", "/users.deletePhoto", "users_deletePhoto", "token"],
  ["GET", "/users.getPresence", "users_getPresence", "token"],
  ["GET", "/users.identity", "users_identity", ""],
  ["GET", "/users.info", "users_info", "token"],
  ["GET", "/users.list", "users_list", ""],
  ["GET", "/users.lookupByEmail", "users_lookupByEmail", "token,email"],
  ["GET", "/users.profile.get", "users_profile_get", "token"],
  ["POST", "/users.profile.set", "users_profile_set", "token"],
  ["POST", "/users.setActive", "users_setActive", "token"],
  ["POST", "/users.setPhoto", "users_setPhoto", "token"],
  ["POST", "/users.setPresence", "users_setPresence", "token,presence"],
  ["GET", "/views.open", "views_open", "token,trigger_id,view"],
  ["GET", "/views.publish", "views_publish", "token,user_id,view"],
  ["GET", "/views.push", "views_push", "token,trigger_id,view"],
  ["GET", "/views.update", "views_update", "token"],
  ["GET", "/workflows.stepCompleted", "workflows_stepCompleted", "token,workflow_step_execute_id"],
  ["GET", "/workflows.stepFailed", "workflows_stepFailed", "token,workflow_step_execute_id,error"],
  ["GET", "/workflows.updateStep", "workflows_updateStep", "token,workflow_step_edit_id"],
] as const;

/** Identifier of every operation in this API. */
export type OperationId = (typeof SPEC)[number][2];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = SPEC.map(([method, path, operationId, required]) => ({
  method,
  path,
  operationId,
  required: required.length > 0 ? required.split(",") : [],
}));

const DEFAULT_BASE_URL = "https://slack.com/api";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const BY_OPERATION: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

/** Error thrown for non-2xx responses, Slack `ok: false` payloads and malformed bodies. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly body: unknown;

  constructor(message: string, status: number, code: string, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function decodeBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

interface SlackEnvelope {
  readonly ok?: unknown;
  readonly error?: unknown;
}

function failureOf(payload: unknown): { error: string } | null {
  if (typeof payload !== "object" || payload === null) {
    return null;
  }
  const envelope = payload as SlackEnvelope;
  if (envelope.ok !== false) {
    return null;
  }
  return { error: typeof envelope.error === "string" ? envelope.error : "unknown_error" };
}

/** Typed client for the Slack Web API. */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    const base = options.baseUrl ?? DEFAULT_BASE_URL;
    this.baseUrl = base.endsWith("/") ? base.slice(0, -1) : base;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a URL for a known endpoint path, rejecting any origin change. */
  buildUrl(path: string, query: Params = {}): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    const prefix = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${prefix}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Perform a raw request against a path of the API. */
  async request<T = unknown>(
    method: string,
    path: string,
    params: Params = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const verb = method.toUpperCase();
    const fields: Params = { ...params };
    const token = typeof fields.token === "string" ? fields.token : this.token;
    delete fields.token;

    const query: Params = {};
    let body: URLSearchParams | undefined;
    if (verb === "GET" || verb === "HEAD" || verb === "DELETE") {
      Object.assign(query, fields);
    } else {
      body = new URLSearchParams();
      for (const [key, value] of Object.entries(fields)) {
        if (value !== undefined) {
          body.append(key, String(value));
        }
      }
    }
    const url = this.buildUrl(path, query);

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
        headers.set("Accept", "application/json");
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        if (body) {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
        }

        const response = await this.fetchFn(url, {
          method: verb,
          headers,
          body,
          signal: controller.signal,
        });
        const payload = decodeBody(await response.text());

        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        if (!response.ok) {
          throw new ApiError(
            `HTTP ${response.status} for ${verb} ${path}`,
            response.status,
            `http_${response.status}`,
            payload
          );
        }
        const failure = failureOf(payload);
        if (failure) {
          throw new ApiError(`Slack API error: ${failure.error}`, response.status, failure.error, payload);
        }
        return payload as T;
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (options.signal?.aborted) {
          throw error instanceof Error ? error : new Error(String(error));
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error instanceof Error ? error : new Error(String(error));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  /** Call an operation by its OpenAPI `operationId`. */
  async call<T = unknown>(operationId: OperationId, params: Params = {}, options: RequestOptions = {}): Promise<T> {
    const endpoint = BY_OPERATION.get(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.request<T>(endpoint.method, endpoint.path, params, options);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Every operation exposed as a typed method on a client instance. */
export type OperationMethods = {
  [K in OperationId]: <T = unknown>(params?: Params, options?: RequestOptions) => Promise<T>;
};

/** A client with one typed method per OpenAPI operation. */
export type SlackClient = OrchidClient & OperationMethods;

/** Create a client exposing 100% of the OpenAPI operations as methods. */
export function createClient(options: ClientOptions = {}): SlackClient {
  const client = new OrchidClient(options);
  const methods: Record<string, (params?: Params, requestOptions?: RequestOptions) => Promise<unknown>> = {};
  for (const endpoint of SDK_ENDPOINTS) {
    methods[endpoint.operationId] = (params, requestOptions) =>
      client.call(endpoint.operationId as OperationId, params, requestOptions);
  }
  return Object.assign(client, methods) as unknown as SlackClient;
}
