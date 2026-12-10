/**
 * Zero-dependency TypeScript SDK for the Clubhouse API
 * (`apisguru-apis-clubhouseapi.com-1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/call_phone_number_auth", operationId: "callPhoneNumberAuth" },
  { method: "GET", path: "/check_for_update", operationId: "checkForUpdate" },
  { method: "POST", path: "/check_waitlist_status", operationId: "checkWaitlistStatus" },
  { method: "POST", path: "/complete_phone_number_auth", operationId: "completePhoneNumberAuth" },
  { method: "POST", path: "/create_channel", operationId: "createChannel" },
  { method: "POST", path: "/follow", operationId: "follow" },
  { method: "GET", path: "/get_actionable_notifications", operationId: "getActionableNotifications" },
  { method: "GET", path: "/get_all_topics", operationId: "getAllTopics" },
  { method: "GET", path: "/get_channels", operationId: "getChannels" },
  { method: "POST", path: "/get_club", operationId: "getClub" },
  { method: "POST", path: "/get_clubs_for_topic", operationId: "getClubsForTopic" },
  { method: "POST", path: "/get_create_channel_targets", operationId: "getCreateChannelTargets" },
  { method: "GET", path: "/get_events", operationId: "getEvents" },
  { method: "POST", path: "/get_following", operationId: "getFollowing" },
  { method: "GET", path: "/get_notifications", operationId: "getNotifications" },
  { method: "POST", path: "/get_online_friends", operationId: "getOnlineFriends" },
  { method: "POST", path: "/get_profile", operationId: "getProfile" },
  { method: "POST", path: "/get_release_notes", operationId: "getReleaseNotes" },
  { method: "GET", path: "/get_settings", operationId: "getSettings" },
  { method: "POST", path: "/get_suggested_club_invites", operationId: "getSuggestedClubInvites" },
  { method: "GET", path: "/get_suggested_follows_all", operationId: "getSuggestedFollowsAll" },
  { method: "POST", path: "/get_suggested_follows_friends_only", operationId: "getSuggestedFollowsFriendsOnly" },
  { method: "POST", path: "/get_suggested_follows_similar", operationId: "getSuggestedFollowsSimilar" },
  { method: "POST", path: "/get_suggested_invites", operationId: "getSuggestedInvites" },
  { method: "POST", path: "/get_suggested_speakers", operationId: "getSuggestedSpeakers" },
  { method: "POST", path: "/get_topic", operationId: "getTopic" },
  { method: "GET", path: "/get_users_for_topic", operationId: "getUsersForTopic" },
  { method: "GET", path: "/get_welcome_channel", operationId: "getWelcomeChannel" },
  { method: "POST", path: "/invite_from_waitlist", operationId: "inviteFromWaitlist" },
  { method: "POST", path: "/invite_to_app", operationId: "inviteToApp" },
  { method: "POST", path: "/join_channel", operationId: "joinChannel" },
  { method: "POST", path: "/leave_channel", operationId: "leaveChannel" },
  { method: "POST", path: "/me", operationId: "me" },
  { method: "POST", path: "/record_action_trails", operationId: "recordActionTrails" },
  { method: "POST", path: "/refresh_token", operationId: "refreshToken" },
  { method: "POST", path: "/resend_phone_number_auth", operationId: "resendPhoneNumberAuth" },
  { method: "POST", path: "/search_clubs", operationId: "searchClubs" },
  { method: "POST", path: "/search_users", operationId: "searchUsers" },
  { method: "POST", path: "/start_phone_number_auth", operationId: "startPhoneNumberAuth" },
  { method: "POST", path: "/update_notifications", operationId: "updateNotifications" },
  { method: "POST", path: "/update_username", operationId: "updateUsername" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Generic JSON object returned by the API. */
export interface JsonRecord {
  readonly [key: string]: unknown;
}

/** Envelope shared by most Clubhouse responses. */
export interface ApiEnvelope extends JsonRecord {
  readonly success?: boolean;
  readonly error_message?: string | null;
}

/** Result of the phone-number authentication flow. */
export interface AuthSession extends ApiEnvelope {
  readonly access_token?: string;
  readonly auth_token?: string;
  readonly refresh_token?: string;
  readonly is_onboarding?: boolean;
  readonly is_verified?: boolean;
  readonly is_waitlisted?: boolean;
  readonly user_profile?: JsonRecord;
}

/** Refreshed access/refresh token pair. */
export interface TokenPair extends JsonRecord {
  readonly access?: string;
  readonly refresh?: string;
}

/** Channel payload returned when joining a room. */
export interface ChannelInfo extends ApiEnvelope {
  readonly channel?: string;
  readonly channel_id?: number;
  readonly token?: string;
  readonly rtm_token?: string;
  readonly pubnub_token?: string;
  readonly url?: string;
  readonly topic?: string;
}

/** One topic entry. */
export interface Topic extends JsonRecord {
  readonly id?: number;
  readonly title?: string;
  readonly abbreviated_title?: string;
}

/** Result of `/get_all_topics`. */
export interface TopicsResult extends JsonRecord {
  readonly topics?: readonly Topic[];
}

/** Result of `/get_channels`. */
export interface ChannelsResult extends ApiEnvelope {
  readonly channels?: readonly JsonRecord[];
  readonly events?: readonly JsonRecord[];
}

/** Paginated list envelope. */
export interface Paginated<T = JsonRecord> extends ApiEnvelope {
  readonly count?: number;
  readonly next?: number | string | null;
  readonly previous?: number | string | null;
  readonly users?: readonly T[];
  readonly clubs?: readonly T[];
  readonly events?: readonly T[];
}

/** Notification settings. */
export interface NotificationSettings extends ApiEnvelope {
  readonly notifications_enable_trending?: boolean;
  readonly notifications_frequency?: number;
  readonly notifications_is_paused?: boolean;
}

/** Body accepted by `/complete_phone_number_auth`. */
export interface CompletePhoneAuthParams {
  phone_number: string;
  verification_code: string;
}

/** Body accepted by `/start_phone_number_auth` and `/call_phone_number_auth`. */
export interface PhoneAuthParams {
  phone_number: string;
}

/** Body accepted by `/create_channel`. */
export interface CreateChannelParams {
  club_id?: number | null;
  event_id?: number | null;
  is_private?: boolean;
  is_social_mode?: boolean;
  topic?: string | null;
  user_ids?: readonly number[];
}

/** Body accepted by `/join_channel`. */
export interface JoinChannelParams {
  channel: string;
  attribution_details?: string;
  attribution_source?: string;
}

/** Body accepted by `/invite_to_app`. */
export interface InviteToAppParams {
  name: string;
  phone_number: string;
  message?: string | null;
}

/** Body accepted by `/update_notifications`. */
export interface UpdateNotificationsParams {
  apn_token?: string | null;
  enable_trending?: number;
  frequency?: number;
  is_sandbox?: boolean;
  pause_till?: number;
  system_enabled?: number;
}

/** Body accepted by `/me`. */
export interface MeParams {
  return_blocked_ids?: boolean;
  return_following_ids?: boolean;
  timezone_identifier?: string;
}

/** One analytics trail entry. */
export interface ActionTrail {
  trail_type: string;
  client_time_created: number;
  blob_data?: JsonRecord;
}

/** Body accepted by `/record_action_trails`. */
export interface RecordActionTrailsParams {
  action_trails: readonly ActionTrail[];
}

/** One uploaded contact. */
export interface Contact {
  phone_number: string;
  name?: string;
}

/** Body accepted by the contact-upload endpoints. */
export interface ContactsParams {
  club_id?: number | null;
  contacts: readonly Contact[];
  upload_contacts?: boolean;
}

/** Body accepted by `/search_clubs` and `/search_users`. */
export interface SearchParams {
  query: string;
  cofollows_only?: boolean;
  followers_only?: boolean;
  following_only?: boolean;
}

/** Query accepted by `/check_for_update`. */
export interface CheckForUpdateQuery {
  is_testflight?: number;
}

/** Query accepted by paginated GET endpoints. */
export interface PaginationQuery {
  page_size?: number;
  page?: number;
}

/** Query accepted by `/get_events`. */
export interface EventsQuery extends PaginationQuery {
  is_filtered?: boolean;
}

/** Query accepted by `/get_suggested_follows_all`. */
export interface SuggestedFollowsAllQuery extends PaginationQuery {
  in_onboarding?: boolean;
}

/** Query accepted by `/get_users_for_topic`. */
export interface UsersForTopicQuery extends PaginationQuery {
  topic_id?: number;
}

/** Constructor options for {@link ClubhouseClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Bearer/token credential sent as `Authorization: Token <authToken>`. */
  authToken?: string;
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

const DEFAULT_BASE_URL = "https://www.clubhouseapi.com/api";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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

interface RequestInit2 {
  query?: Record<string, QueryValue>;
  body?: unknown;
  signal?: AbortSignal;
}

/**
 * Typed client for the Clubhouse API.
 *
 * @example
 * const client = new ClubhouseClient({ authToken });
 * const topics = await client.getAllTopics();
 */
export class ClubhouseClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly authToken: string | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.authToken = options.authToken;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /call_phone_number_auth` — request a verification call. */
  callPhoneNumberAuth(body: PhoneAuthParams = { phone_number: "" }, options: RequestOptions = {}): Promise<ApiEnvelope> {
    return this.request<ApiEnvelope>("POST", "/call_phone_number_auth", { body, signal: options.signal });
  }

  /** `GET /check_for_update` — check whether the app has an update. */
  checkForUpdate(query: CheckForUpdateQuery = {}, options: RequestOptions = {}): Promise<JsonRecord> {
    return this.request<JsonRecord>("GET", "/check_for_update", { query: { ...query }, signal: options.signal });
  }

  /** `POST /check_waitlist_status` — read the caller's waitlist state. */
  checkWaitlistStatus(options: RequestOptions = {}): Promise<ApiEnvelope> {
    return this.request<ApiEnvelope>("POST", "/check_waitlist_status", { signal: options.signal });
  }

  /** `POST /complete_phone_number_auth` — finish phone authentication. */
  completePhoneNumberAuth(body: CompletePhoneAuthParams, options: RequestOptions = {}): Promise<AuthSession> {
    return this.request<AuthSession>("POST", "/complete_phone_number_auth", { body, signal: options.signal });
  }

  /** `POST /create_channel` — create a room. */
  createChannel(body: CreateChannelParams = {}, options: RequestOptions = {}): Promise<ApiEnvelope> {
    return this.request<ApiEnvelope>("POST", "/create_channel", { body, signal: options.signal });
  }

  /** `POST /follow` — follow a user. */
  follow(body: { user_id: number }, options: RequestOptions = {}): Promise<ApiEnvelope> {
    return this.request<ApiEnvelope>("POST", "/follow", { body, signal: options.signal });
  }

  /** `GET /get_actionable_notifications` — actionable notifications feed. */
  getActionableNotifications(options: RequestOptions = {}): Promise<Paginated> {
    return this.request<Paginated>("GET", "/get_actionable_notifications", { signal: options.signal });
  }

  /** `GET /get_all_topics` — every topic known to the API. */
  getAllTopics(options: RequestOptions = {}): Promise<TopicsResult> {
    return this.request<TopicsResult>("GET", "/get_all_topics", { signal: options.signal });
  }

  /** `GET /get_channels` — open channels. */
  getChannels(options: RequestOptions = {}): Promise<ChannelsResult> {
    return this.request<ChannelsResult>("GET", "/get_channels", { signal: options.signal });
  }

  /** `POST /get_club` — club detail by id. */
  getClub(body: { club_id: number }, options: RequestOptions = {}): Promise<JsonRecord> {
    return this.request<JsonRecord>("POST", "/get_club", { body, signal: options.signal });
  }

  /** `POST /get_clubs_for_topic` — clubs tagged with a topic. */
  getClubsForTopic(body: { topic_id: number }, options: RequestOptions = {}): Promise<Paginated> {
    return this.request<Paginated>("POST", "/get_clubs_for_topic", { body, signal: options.signal });
  }

  /** `POST /get_create_channel_targets` — targets offered when creating a room. */
  getCreateChannelTargets(body: JsonRecord = {}, options: RequestOptions = {}): Promise<JsonRecord> {
    return this.request<JsonRecord>("POST", "/get_create_channel_targets", { body, signal: options.signal });
  }

  /** `GET /get_events` — upcoming events. */
  getEvents(query: EventsQuery = {}, options: RequestOptions = {}): Promise<Paginated> {
    return this.request<Paginated>("GET", "/get_events", { query: { ...query }, signal: options.signal });
  }

  /** `POST /get_following` — users and clubs the caller follows. */
  getFollowing(body: { user_id?: number } = {}, options: RequestOptions = {}): Promise<Paginated> {
    return this.request<Paginated>("POST", "/get_following", { body, signal: options.signal });
  }

  /** `GET /get_notifications` — notification feed. */
  getNotifications(query: PaginationQuery = {}, options: RequestOptions = {}): Promise<Paginated> {
    return this.request<Paginated>("GET", "/get_notifications", { query: { ...query }, signal: options.signal });
  }

  /** `POST /get_online_friends` — online friends on the home screen. */
  getOnlineFriends(body: JsonRecord = {}, options: RequestOptions = {}): Promise<JsonRecord> {
    return this.request<JsonRecord>("POST", "/get_online_friends", { body, signal: options.signal });
  }

  /** `POST /get_profile` — profile of a user. */
  getProfile(body: { user_id: number }, options: RequestOptions = {}): Promise<JsonRecord> {
    return this.request<JsonRecord>("POST", "/get_profile", { body, signal: options.signal });
  }

  /** `POST /get_release_notes` — release notes for the app. */
  getReleaseNotes(body: JsonRecord = {}, options: RequestOptions = {}): Promise<JsonRecord> {
    return this.request<JsonRecord>("POST", "/get_release_notes", { body, signal: options.signal });
  }

  /** `GET /get_settings` — notification settings. */
  getSettings(options: RequestOptions = {}): Promise<NotificationSettings> {
    return this.request<NotificationSettings>("GET", "/get_settings", { signal: options.signal });
  }

  /** `POST /get_suggested_club_invites` — suggested club invites from contacts. */
  getSuggestedClubInvites(body: ContactsParams, options: RequestOptions = {}): Promise<JsonRecord> {
    return this.request<JsonRecord>("POST", "/get_suggested_club_invites", { body, signal: options.signal });
  }

  /** `GET /get_suggested_follows_all` — suggested follows during signup. */
  getSuggestedFollowsAll(query: SuggestedFollowsAllQuery = {}, options: RequestOptions = {}): Promise<Paginated> {
    return this.request<Paginated>("GET", "/get_suggested_follows_all", {
      query: { ...query },
      signal: options.signal,
    });
  }

  /** `POST /get_suggested_follows_friends_only` — friends-only follow suggestions. */
  getSuggestedFollowsFriendsOnly(body: ContactsParams, options: RequestOptions = {}): Promise<Paginated> {
    return this.request<Paginated>("POST", "/get_suggested_follows_friends_only", { body, signal: options.signal });
  }

  /** `POST /get_suggested_follows_similar` — similar users to follow. */
  getSuggestedFollowsSimilar(body: { user_id?: number } = {}, options: RequestOptions = {}): Promise<Paginated> {
    return this.request<Paginated>("POST", "/get_suggested_follows_similar", { body, signal: options.signal });
  }

  /** `POST /get_suggested_invites` — invite suggestions from phone numbers. */
  getSuggestedInvites(body: ContactsParams, options: RequestOptions = {}): Promise<JsonRecord> {
    return this.request<JsonRecord>("POST", "/get_suggested_invites", { body, signal: options.signal });
  }

  /** `POST /get_suggested_speakers` — speaker suggestions for a private room. */
  getSuggestedSpeakers(body: { channel?: string | null } = {}, options: RequestOptions = {}): Promise<Paginated> {
    return this.request<Paginated>("POST", "/get_suggested_speakers", { body, signal: options.signal });
  }

  /** `POST /get_topic` — topic detail by id. */
  getTopic(body: { topic_id: number }, options: RequestOptions = {}): Promise<JsonRecord> {
    return this.request<JsonRecord>("POST", "/get_topic", { body, signal: options.signal });
  }

  /** `GET /get_users_for_topic` — users interested in a topic. */
  getUsersForTopic(query: UsersForTopicQuery = {}, options: RequestOptions = {}): Promise<Paginated> {
    return this.request<Paginated>("GET", "/get_users_for_topic", { query: { ...query }, signal: options.signal });
  }

  /** `GET /get_welcome_channel` — welcome channel used during signup. */
  getWelcomeChannel(options: RequestOptions = {}): Promise<ApiEnvelope> {
    return this.request<ApiEnvelope>("GET", "/get_welcome_channel", { signal: options.signal });
  }

  /** `POST /invite_from_waitlist` — wave a waitlisted user in. */
  inviteFromWaitlist(body: { user_id: number }, options: RequestOptions = {}): Promise<ApiEnvelope> {
    return this.request<ApiEnvelope>("POST", "/invite_from_waitlist", { body, signal: options.signal });
  }

  /** `POST /invite_to_app` — invite someone to Clubhouse. */
  inviteToApp(body: InviteToAppParams, options: RequestOptions = {}): Promise<ApiEnvelope> {
    return this.request<ApiEnvelope>("POST", "/invite_to_app", { body, signal: options.signal });
  }

  /** `POST /join_channel` — join a room. */
  joinChannel(body: JoinChannelParams, options: RequestOptions = {}): Promise<ChannelInfo> {
    return this.request<ChannelInfo>("POST", "/join_channel", { body, signal: options.signal });
  }

  /** `POST /leave_channel` — leave a room. */
  leaveChannel(body: { channel: string }, options: RequestOptions = {}): Promise<ApiEnvelope> {
    return this.request<ApiEnvelope>("POST", "/leave_channel", { body, signal: options.signal });
  }

  /** `POST /me` — the authenticated user's session. */
  me(body: MeParams = {}, options: RequestOptions = {}): Promise<JsonRecord> {
    return this.request<JsonRecord>("POST", "/me", { body, signal: options.signal });
  }

  /** `POST /record_action_trails` — analytics trails. */
  recordActionTrails(body: RecordActionTrailsParams, options: RequestOptions = {}): Promise<ApiEnvelope> {
    return this.request<ApiEnvelope>("POST", "/record_action_trails", { body, signal: options.signal });
  }

  /** `POST /refresh_token` — exchange a refresh token for an access token. */
  refreshToken(body: { refresh: string }, options: RequestOptions = {}): Promise<TokenPair> {
    return this.request<TokenPair>("POST", "/refresh_token", { body, signal: options.signal });
  }

  /** `POST /resend_phone_number_auth` — resend the verification code. */
  resendPhoneNumberAuth(body: PhoneAuthParams = { phone_number: "" }, options: RequestOptions = {}): Promise<ApiEnvelope> {
    return this.request<ApiEnvelope>("POST", "/resend_phone_number_auth", { body, signal: options.signal });
  }

  /** `POST /search_clubs` — club search. */
  searchClubs(body: SearchParams, options: RequestOptions = {}): Promise<Paginated> {
    return this.request<Paginated>("POST", "/search_clubs", { body, signal: options.signal });
  }

  /** `POST /search_users` — user search. */
  searchUsers(body: SearchParams, options: RequestOptions = {}): Promise<Paginated> {
    return this.request<Paginated>("POST", "/search_users", { body, signal: options.signal });
  }

  /** `POST /start_phone_number_auth` — begin phone authentication. */
  startPhoneNumberAuth(body: PhoneAuthParams, options: RequestOptions = {}): Promise<ApiEnvelope> {
    return this.request<ApiEnvelope>("POST", "/start_phone_number_auth", { body, signal: options.signal });
  }

  /** `POST /update_notifications` — update notification preferences. */
  updateNotifications(body: UpdateNotificationsParams, options: RequestOptions = {}): Promise<ApiEnvelope> {
    return this.request<ApiEnvelope>("POST", "/update_notifications", { body, signal: options.signal });
  }

  /** `POST /update_username` — set the caller's username. */
  updateUsername(body: { username: string }, options: RequestOptions = {}): Promise<ApiEnvelope> {
    return this.request<ApiEnvelope>("POST", "/update_username", { body, signal: options.signal });
  }

  private async request<T>(method: string, path: string, init: RequestInit2 = {}): Promise<T> {
    const url = this.buildUrl(path, init.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.authToken) {
          headers.set("Authorization", `Token ${sanitizeHeaderValue(this.authToken)}`);
        }
        headers.set("Accept", "application/json");

        const payload: RequestInit = { method, headers, signal: controller.signal };
        if (init.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload.body = JSON.stringify(init.body);
        }

        const response = await this.fetchFn(url, payload);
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
        init.signal?.removeEventListener("abort", forwardAbort);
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
}

/** Convenience factory mirroring `new ClubhouseClient(options)`. */
export function createClient(options: ClientOptions = {}): ClubhouseClient {
  return new ClubhouseClient(options);
}
