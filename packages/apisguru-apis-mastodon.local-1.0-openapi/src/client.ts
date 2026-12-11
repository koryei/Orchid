/**
 * Zero-dependency TypeScript SDK for the Mastodon REST API.
 * Built exclusively on Web Standards: fetch, URL, Headers, AbortController.
 *
 * Every operation is one compact row in a route table. The generic request
 * function and a single installer turn those rows into typed client methods,
 * so endpoint parity and bundle size stay in lockstep.
 */
import {
  GuardError,
  assertSafeBaseUrl,
  assertSafeHeaderName,
  assertSafeHeaderValue,
  assertSafePayload,
  assertSafeQueryValue,
  encodePathParam,
  redactSecrets,
} from "./guards";

export { GuardError };

export interface SDKEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type QueryValue = string | number | boolean | undefined | ReadonlyArray<string | number>;

export type QueryParams = Record<string, QueryValue>;

export interface RequestOptions {
  readonly query?: QueryParams;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
  readonly signal?: AbortSignal;
}

export interface SDKErrorBody {
  readonly error?: string;
  readonly error_description?: string;
}

export class MastodonApiError extends Error {
  readonly status: number;
  readonly body: SDKErrorBody;

  constructor(status: number, body: SDKErrorBody, secret?: string) {
    const raw =
      body.error_description ?? body.error ?? `Mastodon API request failed with status ${status}`;
    super(redactSecrets(raw, secret));
    this.name = "MastodonApiError";
    this.status = status;
    this.body = body;
  }
}

export interface MastodonClientConfig {
  readonly baseUrl?: string;
  readonly accessToken?: string;
  readonly fetch?: typeof fetch;
  readonly headers?: Record<string, string>;
}

export const SDK_METHODS: ReadonlyArray<string> = [
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "HEAD",
  "OPTIONS",
];

/** Compact route table: `METHOD /path operationId` per row. */
const ROUTES = [
  "GET /api/oembed getOembed",
  "GET /api/proofs getProofs",
  "POST /api/v1/accounts createAccount",
  "GET /api/v1/accounts/relationships getAccountRelationships",
  "GET /api/v1/accounts/search searchAccounts",
  "PATCH /api/v1/accounts/update_credentials updateCredentials",
  "GET /api/v1/accounts/verify_credentials verifyCredentials",
  "GET /api/v1/accounts/{id} getAccount",
  "POST /api/v1/accounts/{id}/block blockAccount",
  "GET /api/v1/accounts/{id}/featured_tags getAccountFeaturedTags",
  "POST /api/v1/accounts/{id}/follow followAccount",
  "GET /api/v1/accounts/{id}/followers getAccountFollowers",
  "GET /api/v1/accounts/{id}/following getAccountFollowing",
  "GET /api/v1/accounts/{id}/identity_proofs getAccountIdentityProofs",
  "GET /api/v1/accounts/{id}/lists getAccountLists",
  "POST /api/v1/accounts/{id}/mute muteAccount",
  "POST /api/v1/accounts/{id}/note setAccountNote",
  "POST /api/v1/accounts/{id}/pin pinAccount",
  "GET /api/v1/accounts/{id}/statuses getAccountStatuses",
  "POST /api/v1/accounts/{id}/unblock unblockAccount",
  "POST /api/v1/accounts/{id}/unfollow unfollowAccount",
  "POST /api/v1/accounts/{id}/unmute unmuteAccount",
  "POST /api/v1/accounts/{id}/unpin unpinAccount",
  "GET /api/v1/admin/accounts getAdminAccounts",
  "GET /api/v1/admin/accounts/{id} getAdminAccount",
  "POST /api/v1/admin/accounts/{id}/action actOnAdminAccount",
  "POST /api/v1/admin/accounts/{id}/approve approveAdminAccount",
  "POST /api/v1/admin/accounts/{id}/enable enableAdminAccount",
  "POST /api/v1/admin/accounts/{id}/reject rejectAdminAccount",
  "POST /api/v1/admin/accounts/{id}/unsilence unsilenceAdminAccount",
  "POST /api/v1/admin/accounts/{id}/unsuspend unsuspendAdminAccount",
  "GET /api/v1/admin/reports getAdminReports",
  "GET /api/v1/admin/reports/{id} getAdminReport",
  "POST /api/v1/admin/reports/{id}/assign_to_self assignAdminReportToSelf",
  "POST /api/v1/admin/reports/{id}/reopen reopenAdminReport",
  "POST /api/v1/admin/reports/{id}/resolve resolveAdminReport",
  "POST /api/v1/admin/reports/{id}/unassign unassignAdminReport",
  "GET /api/v1/announcements getAnnouncements",
  "POST /api/v1/announcements/{id}/dismiss dismissAnnouncement",
  "DELETE /api/v1/announcements/{id}/reactions/{name} deleteAnnouncementReaction",
  "PUT /api/v1/announcements/{id}/reactions/{name} putAnnouncementReaction",
  "POST /api/v1/apps createApp",
  "GET /api/v1/apps/verify_credentials verifyAppCredentials",
  "GET /api/v1/blocks getBlocks",
  "GET /api/v1/bookmarks getBookmarks",
  "GET /api/v1/conversations getConversations",
  "DELETE /api/v1/conversations/{id} deleteConversation",
  "POST /api/v1/conversations/{id}/read readConversation",
  "GET /api/v1/custom_emojis getCustomEmojis",
  "GET /api/v1/directory getDirectory",
  "DELETE /api/v1/domain_blocks deleteDomainBlock",
  "GET /api/v1/domain_blocks getDomainBlocks",
  "POST /api/v1/domain_blocks createDomainBlock",
  "GET /api/v1/endorsements getEndorsements",
  "GET /api/v1/favourites getFavourites",
  "GET /api/v1/featured_tags getFeaturedTags",
  "POST /api/v1/featured_tags createFeaturedTag",
  "GET /api/v1/featured_tags/suggestions getFeaturedTagSuggestions",
  "DELETE /api/v1/featured_tags/{id} deleteFeaturedTag",
  "GET /api/v1/filters getFilters",
  "POST /api/v1/filters createFilter",
  "DELETE /api/v1/filters/{id} deleteFilter",
  "GET /api/v1/filters/{id} getFilter",
  "PUT /api/v1/filters/{id} updateFilter",
  "GET /api/v1/follow_requests getFollowRequests",
  "POST /api/v1/follow_requests/{id}/authorize authorizeFollowRequest",
  "POST /api/v1/follow_requests/{id}/reject rejectFollowRequest",
  "GET /api/v1/instance getInstance",
  "GET /api/v1/instance/activity getInstanceActivity",
  "GET /api/v1/instance/peers getInstancePeers",
  "DELETE /api/v1/lists deleteList",
  "GET /api/v1/lists getLists",
  "POST /api/v1/lists createList",
  "PUT /api/v1/lists updateList",
  "GET /api/v1/lists/{id} getList",
  "DELETE /api/v1/lists/{id}/accounts deleteListAccounts",
  "GET /api/v1/lists/{id}/accounts getListAccounts",
  "POST /api/v1/lists/{id}/accounts addListAccounts",
  "GET /api/v1/markers getMarkers",
  "POST /api/v1/markers createMarkers",
  "POST /api/v1/media createMedia",
  "GET /api/v1/media/{id} getMedia",
  "POST /api/v1/media/{id} updateMedia",
  "GET /api/v1/mutes getMutes",
  "GET /api/v1/notifications getNotifications",
  "POST /api/v1/notifications/clear clearNotifications",
  "GET /api/v1/notifications/{id} getNotification",
  "POST /api/v1/notifications/{id}/dismiss dismissNotification",
  "GET /api/v1/polls/{id} getPoll",
  "POST /api/v1/polls/{id} votePoll",
  "GET /api/v1/preferences getPreferences",
  "DELETE /api/v1/push/subscription deletePushSubscription",
  "GET /api/v1/push/subscription getPushSubscription",
  "POST /api/v1/push/subscription createPushSubscription",
  "PUT /api/v1/push/subscription updatePushSubscription",
  "POST /api/v1/reports createReport",
  "GET /api/v1/scheduled_statuses getScheduledStatuses",
  "DELETE /api/v1/scheduled_statuses/{id} deleteScheduledStatus",
  "GET /api/v1/scheduled_statuses/{id} getScheduledStatus",
  "PUT /api/v1/scheduled_statuses/{id} updateScheduledStatus",
  "POST /api/v1/statuses createStatus",
  "DELETE /api/v1/statuses/{id} deleteStatus",
  "GET /api/v1/statuses/{id} getStatus",
  "POST /api/v1/statuses/{id}/bookmark bookmarkStatus",
  "GET /api/v1/statuses/{id}/context getStatusContext",
  "POST /api/v1/statuses/{id}/favourite favouriteStatus",
  "GET /api/v1/statuses/{id}/favourited_by getStatusFavouritedBy",
  "POST /api/v1/statuses/{id}/mute muteStatus",
  "POST /api/v1/statuses/{id}/pin pinStatus",
  "POST /api/v1/statuses/{id}/reblog reblogStatus",
  "GET /api/v1/statuses/{id}/reblogged_by getStatusRebloggedBy",
  "POST /api/v1/statuses/{id}/unbookmark unbookmarkStatus",
  "POST /api/v1/statuses/{id}/unfavourite unfavouriteStatus",
  "POST /api/v1/statuses/{id}/unmute unmuteStatus",
  "POST /api/v1/statuses/{id}/unpin unpinStatus",
  "POST /api/v1/statuses/{id}/unreblog unreblogStatus",
  "GET /api/v1/suggestions getSuggestions",
  "DELETE /api/v1/suggestions/{id} deleteSuggestion",
  "GET /api/v1/timelines/home getHomeTimeline",
  "GET /api/v1/timelines/list/{list_id} getListTimeline",
  "GET /api/v1/timelines/public getPublicTimeline",
  "GET /api/v1/timelines/tag/{hashtag} getTagTimeline",
  "GET /api/v1/trends getTrends",
  "GET /api/v2/search searchV2",
  "GET /oauth/authorize authorizeOAuth",
  "POST /oauth/revoke revokeOAuthToken",
  "POST /oauth/token createOAuthToken",
] as const;

type RouteRow = (typeof ROUTES)[number];

/** Operation names parsed straight out of the route table at the type level. */
type OperationName = RouteRow extends `${string} ${string} ${infer Id}` ? Id : never;

type OperationFn = (...args: unknown[]) => Promise<unknown>;

const PATH_PARAMS = /\{([^}]+)\}/g;

const pathParamsOf = (path: string): ReadonlyArray<string> =>
  Array.from(path.matchAll(PATH_PARAMS), (match) => match[1] ?? "");

export const withPath = (template: string, values: Record<string, string>): string =>
  template.replace(PATH_PARAMS, (_match: string, key: string) =>
    encodePathParam(key, values[key] ?? "")
  );

export const buildQuery = (query: QueryParams | undefined): string => {
  if (!query) return "";
  const params = new URLSearchParams();
  for (const key of Object.keys(query)) {
    const value = query[key];
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const item of value) params.append(key, assertSafeQueryValue(key, String(item)));
    } else {
      params.append(key, assertSafeQueryValue(key, String(value)));
    }
  }
  const serialized = params.toString();
  return serialized ? `?${serialized}` : "";
};

export class MastodonClient {
  readonly baseUrl: string;
  readonly accessToken: string | undefined;
  private readonly fetchImpl: typeof fetch;
  private readonly defaultHeaders: Record<string, string>;

  constructor(config: MastodonClientConfig = {}) {
    this.baseUrl = assertSafeBaseUrl(config.baseUrl ?? "https://mastodon.social");
    this.accessToken = config.accessToken;
    this.fetchImpl = config.fetch ?? fetch;
    const headers: Record<string, string> = {};
    for (const key of Object.keys(config.headers ?? {})) {
      headers[key] = assertSafeHeaderValue(
        assertSafeHeaderName(key),
        (config.headers ?? {})[key] ?? ""
      );
    }
    this.defaultHeaders = headers;
  }

  /** The single generic request function every endpoint method funnels through. */
  async request<T = unknown>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    if (!path.startsWith("/")) {
      throw new GuardError("Request path rejected: must be root-relative");
    }
    const url = new URL(`${path}${buildQuery(options.query)}`, `${this.baseUrl}/`);
    if (url.origin !== new URL(this.baseUrl).origin) {
      throw new GuardError("Request origin rejected: base URL origin mismatch");
    }
    const headers = new Headers(this.defaultHeaders);
    if (this.accessToken) headers.set("Authorization", `Bearer ${this.accessToken}`);
    if (options.body !== undefined) headers.set("Content-Type", "application/json");
    for (const key of Object.keys(options.headers ?? {})) {
      const value = (options.headers ?? {})[key];
      if (value === undefined) continue;
      headers.set(assertSafeHeaderName(key), assertSafeHeaderValue(key, value));
    }
    const init: RequestInit = { method, headers };
    if (options.body !== undefined) init.body = JSON.stringify(assertSafePayload(options.body));
    if (options.signal !== undefined) init.signal = options.signal;
    const response = await this.fetchImpl(url.toString(), init);
    const text = await response.text();
    let parsed: unknown = undefined;
    if (text.length > 0) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = text;
      }
    }
    if (!response.ok) {
      const errorBody = parsed !== null && typeof parsed === "object" ? (parsed as SDKErrorBody) : {};
      throw new MastodonApiError(response.status, errorBody, this.accessToken);
    }
    return parsed as T;
  }
}

/** Typed operation methods, generated from the route table. */
export interface MastodonClient extends Record<OperationName, OperationFn> {}

const parseRow = (row: string): readonly [string, string, string] => {
  const first = row.indexOf(" ");
  const second = row.indexOf(" ", first + 1);
  return [row.slice(0, first), row.slice(first + 1, second), row.slice(second + 1)];
};

const install = (row: string): void => {
  const [method, path, operationId] = parseRow(row);
  const params = pathParamsOf(path);
  const query = method === "GET" || method === "HEAD" || method === "DELETE";
  const operation = function (this: MastodonClient, ...args: unknown[]): Promise<unknown> {
    const values: Record<string, string> = {};
    for (let index = 0; index < params.length; index += 1) {
      values[params[index] ?? ""] = String(args[index]);
    }
    const extra = args[params.length];
    const headers = args[params.length + 1] as Record<string, string> | undefined;
    const options: RequestOptions = query
      ? { headers, query: extra as QueryParams | undefined }
      : { headers, body: extra };
    const target = params.length === 0 ? path : withPath(path, values);
    return this.request(method, target, options);
  };
  Object.defineProperty(MastodonClient.prototype, operationId, {
    value: operation,
    writable: true,
    configurable: true,
  });
};

for (const row of ROUTES) install(row);

export const SDK_ENDPOINTS: ReadonlyArray<SDKEndpoint> = ROUTES.map((row) => {
  const [method, path, operationId] = parseRow(row);
  return { method, path, operationId };
});

export const createMastodonClient = (config: MastodonClientConfig = {}): MastodonClient =>
  new MastodonClient(config);
