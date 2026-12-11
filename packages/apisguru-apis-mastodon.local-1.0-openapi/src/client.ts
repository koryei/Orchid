/**
 * Zero-dependency TypeScript SDK for the Mastodon REST API.
 * Built exclusively on Web Standards: fetch, URL, Headers, AbortController.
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

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;

const OPERATIONS: ReadonlyArray<readonly [string, string, string]> = [
  ["GET", "/api/oembed", "getOembed"],
  ["GET", "/api/proofs", "getProofs"],
  ["POST", "/api/v1/accounts", "createAccount"],
  ["GET", "/api/v1/accounts/relationships", "getAccountRelationships"],
  ["GET", "/api/v1/accounts/search", "searchAccounts"],
  ["PATCH", "/api/v1/accounts/update_credentials", "updateCredentials"],
  ["GET", "/api/v1/accounts/verify_credentials", "verifyCredentials"],
  ["GET", "/api/v1/accounts/{id}", "getAccount"],
  ["POST", "/api/v1/accounts/{id}/block", "blockAccount"],
  ["GET", "/api/v1/accounts/{id}/featured_tags", "getAccountFeaturedTags"],
  ["POST", "/api/v1/accounts/{id}/follow", "followAccount"],
  ["GET", "/api/v1/accounts/{id}/followers", "getAccountFollowers"],
  ["GET", "/api/v1/accounts/{id}/following", "getAccountFollowing"],
  ["GET", "/api/v1/accounts/{id}/identity_proofs", "getAccountIdentityProofs"],
  ["GET", "/api/v1/accounts/{id}/lists", "getAccountLists"],
  ["POST", "/api/v1/accounts/{id}/mute", "muteAccount"],
  ["POST", "/api/v1/accounts/{id}/note", "setAccountNote"],
  ["POST", "/api/v1/accounts/{id}/pin", "pinAccount"],
  ["GET", "/api/v1/accounts/{id}/statuses", "getAccountStatuses"],
  ["POST", "/api/v1/accounts/{id}/unblock", "unblockAccount"],
  ["POST", "/api/v1/accounts/{id}/unfollow", "unfollowAccount"],
  ["POST", "/api/v1/accounts/{id}/unmute", "unmuteAccount"],
  ["POST", "/api/v1/accounts/{id}/unpin", "unpinAccount"],
  ["GET", "/api/v1/admin/accounts", "getAdminAccounts"],
  ["GET", "/api/v1/admin/accounts/{id}", "getAdminAccount"],
  ["POST", "/api/v1/admin/accounts/{id}/action", "actOnAdminAccount"],
  ["POST", "/api/v1/admin/accounts/{id}/approve", "approveAdminAccount"],
  ["POST", "/api/v1/admin/accounts/{id}/enable", "enableAdminAccount"],
  ["POST", "/api/v1/admin/accounts/{id}/reject", "rejectAdminAccount"],
  ["POST", "/api/v1/admin/accounts/{id}/unsilence", "unsilenceAdminAccount"],
  ["POST", "/api/v1/admin/accounts/{id}/unsuspend", "unsuspendAdminAccount"],
  ["GET", "/api/v1/admin/reports", "getAdminReports"],
  ["GET", "/api/v1/admin/reports/{id}", "getAdminReport"],
  ["POST", "/api/v1/admin/reports/{id}/assign_to_self", "assignAdminReportToSelf"],
  ["POST", "/api/v1/admin/reports/{id}/reopen", "reopenAdminReport"],
  ["POST", "/api/v1/admin/reports/{id}/resolve", "resolveAdminReport"],
  ["POST", "/api/v1/admin/reports/{id}/unassign", "unassignAdminReport"],
  ["GET", "/api/v1/announcements", "getAnnouncements"],
  ["POST", "/api/v1/announcements/{id}/dismiss", "dismissAnnouncement"],
  ["DELETE", "/api/v1/announcements/{id}/reactions/{name}", "deleteAnnouncementReaction"],
  ["PUT", "/api/v1/announcements/{id}/reactions/{name}", "putAnnouncementReaction"],
  ["POST", "/api/v1/apps", "createApp"],
  ["GET", "/api/v1/apps/verify_credentials", "verifyAppCredentials"],
  ["GET", "/api/v1/blocks", "getBlocks"],
  ["GET", "/api/v1/bookmarks", "getBookmarks"],
  ["GET", "/api/v1/conversations", "getConversations"],
  ["DELETE", "/api/v1/conversations/{id}", "deleteConversation"],
  ["POST", "/api/v1/conversations/{id}/read", "readConversation"],
  ["GET", "/api/v1/custom_emojis", "getCustomEmojis"],
  ["GET", "/api/v1/directory", "getDirectory"],
  ["DELETE", "/api/v1/domain_blocks", "deleteDomainBlock"],
  ["GET", "/api/v1/domain_blocks", "getDomainBlocks"],
  ["POST", "/api/v1/domain_blocks", "createDomainBlock"],
  ["GET", "/api/v1/endorsements", "getEndorsements"],
  ["GET", "/api/v1/favourites", "getFavourites"],
  ["GET", "/api/v1/featured_tags", "getFeaturedTags"],
  ["POST", "/api/v1/featured_tags", "createFeaturedTag"],
  ["GET", "/api/v1/featured_tags/suggestions", "getFeaturedTagSuggestions"],
  ["DELETE", "/api/v1/featured_tags/{id}", "deleteFeaturedTag"],
  ["GET", "/api/v1/filters", "getFilters"],
  ["POST", "/api/v1/filters", "createFilter"],
  ["DELETE", "/api/v1/filters/{id}", "deleteFilter"],
  ["GET", "/api/v1/filters/{id}", "getFilter"],
  ["PUT", "/api/v1/filters/{id}", "updateFilter"],
  ["GET", "/api/v1/follow_requests", "getFollowRequests"],
  ["POST", "/api/v1/follow_requests/{id}/authorize", "authorizeFollowRequest"],
  ["POST", "/api/v1/follow_requests/{id}/reject", "rejectFollowRequest"],
  ["GET", "/api/v1/instance", "getInstance"],
  ["GET", "/api/v1/instance/activity", "getInstanceActivity"],
  ["GET", "/api/v1/instance/peers", "getInstancePeers"],
  ["DELETE", "/api/v1/lists", "deleteList"],
  ["GET", "/api/v1/lists", "getLists"],
  ["POST", "/api/v1/lists", "createList"],
  ["PUT", "/api/v1/lists", "updateList"],
  ["GET", "/api/v1/lists/{id}", "getList"],
  ["DELETE", "/api/v1/lists/{id}/accounts", "deleteListAccounts"],
  ["GET", "/api/v1/lists/{id}/accounts", "getListAccounts"],
  ["POST", "/api/v1/lists/{id}/accounts", "addListAccounts"],
  ["GET", "/api/v1/markers", "getMarkers"],
  ["POST", "/api/v1/markers", "createMarkers"],
  ["POST", "/api/v1/media", "createMedia"],
  ["GET", "/api/v1/media/{id}", "getMedia"],
  ["POST", "/api/v1/media/{id}", "updateMedia"],
  ["GET", "/api/v1/mutes", "getMutes"],
  ["GET", "/api/v1/notifications", "getNotifications"],
  ["POST", "/api/v1/notifications/clear", "clearNotifications"],
  ["GET", "/api/v1/notifications/{id}", "getNotification"],
  ["POST", "/api/v1/notifications/{id}/dismiss", "dismissNotification"],
  ["GET", "/api/v1/polls/{id}", "getPoll"],
  ["POST", "/api/v1/polls/{id}", "votePoll"],
  ["GET", "/api/v1/preferences", "getPreferences"],
  ["DELETE", "/api/v1/push/subscription", "deletePushSubscription"],
  ["GET", "/api/v1/push/subscription", "getPushSubscription"],
  ["POST", "/api/v1/push/subscription", "createPushSubscription"],
  ["PUT", "/api/v1/push/subscription", "updatePushSubscription"],
  ["POST", "/api/v1/reports", "createReport"],
  ["GET", "/api/v1/scheduled_statuses", "getScheduledStatuses"],
  ["DELETE", "/api/v1/scheduled_statuses/{id}", "deleteScheduledStatus"],
  ["GET", "/api/v1/scheduled_statuses/{id}", "getScheduledStatus"],
  ["PUT", "/api/v1/scheduled_statuses/{id}", "updateScheduledStatus"],
  ["POST", "/api/v1/statuses", "createStatus"],
  ["DELETE", "/api/v1/statuses/{id}", "deleteStatus"],
  ["GET", "/api/v1/statuses/{id}", "getStatus"],
  ["POST", "/api/v1/statuses/{id}/bookmark", "bookmarkStatus"],
  ["GET", "/api/v1/statuses/{id}/context", "getStatusContext"],
  ["POST", "/api/v1/statuses/{id}/favourite", "favouriteStatus"],
  ["GET", "/api/v1/statuses/{id}/favourited_by", "getStatusFavouritedBy"],
  ["POST", "/api/v1/statuses/{id}/mute", "muteStatus"],
  ["POST", "/api/v1/statuses/{id}/pin", "pinStatus"],
  ["POST", "/api/v1/statuses/{id}/reblog", "reblogStatus"],
  ["GET", "/api/v1/statuses/{id}/reblogged_by", "getStatusRebloggedBy"],
  ["POST", "/api/v1/statuses/{id}/unbookmark", "unbookmarkStatus"],
  ["POST", "/api/v1/statuses/{id}/unfavourite", "unfavouriteStatus"],
  ["POST", "/api/v1/statuses/{id}/unmute", "unmuteStatus"],
  ["POST", "/api/v1/statuses/{id}/unpin", "unpinStatus"],
  ["POST", "/api/v1/statuses/{id}/unreblog", "unreblogStatus"],
  ["GET", "/api/v1/suggestions", "getSuggestions"],
  ["DELETE", "/api/v1/suggestions/{id}", "deleteSuggestion"],
  ["GET", "/api/v1/timelines/home", "getHomeTimeline"],
  ["GET", "/api/v1/timelines/list/{list_id}", "getListTimeline"],
  ["GET", "/api/v1/timelines/public", "getPublicTimeline"],
  ["GET", "/api/v1/timelines/tag/{hashtag}", "getTagTimeline"],
  ["GET", "/api/v1/trends", "getTrends"],
  ["GET", "/api/v2/search", "searchV2"],
  ["GET", "/oauth/authorize", "authorizeOAuth"],
  ["POST", "/oauth/revoke", "revokeOAuthToken"],
  ["POST", "/oauth/token", "createOAuthToken"],
];

export const SDK_ENDPOINTS: ReadonlyArray<SDKEndpoint> = OPERATIONS.map(
  ([method, path, operationId]) => ({ method, path, operationId })
);

export const SDK_METHODS: ReadonlyArray<string> = METHODS;

export const withPath = (template: string, values: Record<string, string>): string =>
  template.replace(/\{([^}]+)\}/g, (_match: string, key: string) =>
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

  private buildHeaders(options: RequestOptions): Headers {
    const headers = new Headers(this.defaultHeaders);
    if (this.accessToken) headers.set("Authorization", `Bearer ${this.accessToken}`);
    if (options.body !== undefined) headers.set("Content-Type", "application/json");
    for (const key of Object.keys(options.headers ?? {})) {
      const value = (options.headers ?? {})[key];
      if (value === undefined) continue;
      headers.set(assertSafeHeaderName(key), assertSafeHeaderValue(key, value));
    }
    return headers;
  }

  async request<T = unknown>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    if (!path.startsWith("/")) {
      throw new GuardError("Request path rejected: must be root-relative");
    }
    const url = new URL(`${path}${buildQuery(options.query)}`, `${this.baseUrl}/`);
    if (url.origin !== new URL(this.baseUrl).origin) {
      throw new GuardError("Request origin rejected: base URL origin mismatch");
    }
    const init: RequestInit = {
      method,
      headers: this.buildHeaders(options),
    };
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

  getOembed(query?: QueryParams): Promise<unknown> {
    return this.request("GET", "/api/oembed", { query });
  }

  getProofs(query?: QueryParams): Promise<unknown> {
    return this.request("GET", "/api/proofs", { query });
  }

  createAccount(body?: unknown): Promise<unknown> {
    return this.request("POST", "/api/v1/accounts", { body });
  }

  getAccountRelationships(query?: QueryParams): Promise<unknown> {
    return this.request("GET", "/api/v1/accounts/relationships", { query });
  }

  searchAccounts(query?: QueryParams): Promise<unknown> {
    return this.request("GET", "/api/v1/accounts/search", { query });
  }

  updateCredentials(body?: unknown): Promise<unknown> {
    return this.request("PATCH", "/api/v1/accounts/update_credentials", { body });
  }

  verifyCredentials(): Promise<unknown> {
    return this.request("GET", "/api/v1/accounts/verify_credentials");
  }

  getAccount(id: string): Promise<unknown> {
    return this.request("GET", withPath("/api/v1/accounts/{id}", { id }));
  }

  blockAccount(id: string): Promise<unknown> {
    return this.request("POST", withPath("/api/v1/accounts/{id}/block", { id }));
  }

  getAccountFeaturedTags(id: string): Promise<unknown> {
    return this.request("GET", withPath("/api/v1/accounts/{id}/featured_tags", { id }));
  }

  followAccount(id: string, body?: unknown): Promise<unknown> {
    return this.request("POST", withPath("/api/v1/accounts/{id}/follow", { id }), { body });
  }

  getAccountFollowers(id: string, query?: QueryParams): Promise<unknown> {
    return this.request("GET", withPath("/api/v1/accounts/{id}/followers", { id }), { query });
  }

  getAccountFollowing(id: string, query?: QueryParams): Promise<unknown> {
    return this.request("GET", withPath("/api/v1/accounts/{id}/following", { id }), { query });
  }

  getAccountIdentityProofs(id: string): Promise<unknown> {
    return this.request("GET", withPath("/api/v1/accounts/{id}/identity_proofs", { id }));
  }

  getAccountLists(id: string): Promise<unknown> {
    return this.request("GET", withPath("/api/v1/accounts/{id}/lists", { id }));
  }

  muteAccount(id: string, body?: unknown): Promise<unknown> {
    return this.request("POST", withPath("/api/v1/accounts/{id}/mute", { id }), { body });
  }

  setAccountNote(id: string, body?: unknown): Promise<unknown> {
    return this.request("POST", withPath("/api/v1/accounts/{id}/note", { id }), { body });
  }

  pinAccount(id: string): Promise<unknown> {
    return this.request("POST", withPath("/api/v1/accounts/{id}/pin", { id }));
  }

  getAccountStatuses(id: string, query?: QueryParams): Promise<unknown> {
    return this.request("GET", withPath("/api/v1/accounts/{id}/statuses", { id }), { query });
  }

  unblockAccount(id: string): Promise<unknown> {
    return this.request("POST", withPath("/api/v1/accounts/{id}/unblock", { id }));
  }

  unfollowAccount(id: string): Promise<unknown> {
    return this.request("POST", withPath("/api/v1/accounts/{id}/unfollow", { id }));
  }

  unmuteAccount(id: string): Promise<unknown> {
    return this.request("POST", withPath("/api/v1/accounts/{id}/unmute", { id }));
  }

  unpinAccount(id: string): Promise<unknown> {
    return this.request("POST", withPath("/api/v1/accounts/{id}/unpin", { id }));
  }

  getAdminAccounts(query?: QueryParams): Promise<unknown> {
    return this.request("GET", "/api/v1/admin/accounts", { query });
  }

  getAdminAccount(id: string): Promise<unknown> {
    return this.request("GET", withPath("/api/v1/admin/accounts/{id}", { id }));
  }

  actOnAdminAccount(id: string, body?: unknown): Promise<unknown> {
    return this.request("POST", withPath("/api/v1/admin/accounts/{id}/action", { id }), { body });
  }

  approveAdminAccount(id: string): Promise<unknown> {
    return this.request("POST", withPath("/api/v1/admin/accounts/{id}/approve", { id }));
  }

  enableAdminAccount(id: string): Promise<unknown> {
    return this.request("POST", withPath("/api/v1/admin/accounts/{id}/enable", { id }));
  }

  rejectAdminAccount(id: string): Promise<unknown> {
    return this.request("POST", withPath("/api/v1/admin/accounts/{id}/reject", { id }));
  }

  unsilenceAdminAccount(id: string): Promise<unknown> {
    return this.request("POST", withPath("/api/v1/admin/accounts/{id}/unsilence", { id }));
  }

  unsuspendAdminAccount(id: string): Promise<unknown> {
    return this.request("POST", withPath("/api/v1/admin/accounts/{id}/unsuspend", { id }));
  }

  getAdminReports(query?: QueryParams): Promise<unknown> {
    return this.request("GET", "/api/v1/admin/reports", { query });
  }

  getAdminReport(id: string): Promise<unknown> {
    return this.request("GET", withPath("/api/v1/admin/reports/{id}", { id }));
  }

  assignAdminReportToSelf(id: string): Promise<unknown> {
    return this.request("POST", withPath("/api/v1/admin/reports/{id}/assign_to_self", { id }));
  }

  reopenAdminReport(id: string): Promise<unknown> {
    return this.request("POST", withPath("/api/v1/admin/reports/{id}/reopen", { id }));
  }

  resolveAdminReport(id: string): Promise<unknown> {
    return this.request("POST", withPath("/api/v1/admin/reports/{id}/resolve", { id }));
  }

  unassignAdminReport(id: string): Promise<unknown> {
    return this.request("POST", withPath("/api/v1/admin/reports/{id}/unassign", { id }));
  }

  getAnnouncements(query?: QueryParams): Promise<unknown> {
    return this.request("GET", "/api/v1/announcements", { query });
  }

  dismissAnnouncement(id: string): Promise<unknown> {
    return this.request("POST", withPath("/api/v1/announcements/{id}/dismiss", { id }));
  }

  deleteAnnouncementReaction(id: string, name: string): Promise<unknown> {
    return this.request("DELETE", withPath("/api/v1/announcements/{id}/reactions/{name}", { id, name }));
  }

  putAnnouncementReaction(id: string, name: string): Promise<unknown> {
    return this.request("PUT", withPath("/api/v1/announcements/{id}/reactions/{name}", { id, name }));
  }

  createApp(body?: unknown): Promise<unknown> {
    return this.request("POST", "/api/v1/apps", { body });
  }

  verifyAppCredentials(): Promise<unknown> {
    return this.request("GET", "/api/v1/apps/verify_credentials");
  }

  getBlocks(query?: QueryParams): Promise<unknown> {
    return this.request("GET", "/api/v1/blocks", { query });
  }

  getBookmarks(query?: QueryParams): Promise<unknown> {
    return this.request("GET", "/api/v1/bookmarks", { query });
  }

  getConversations(query?: QueryParams): Promise<unknown> {
    return this.request("GET", "/api/v1/conversations", { query });
  }

  deleteConversation(id: string): Promise<unknown> {
    return this.request("DELETE", withPath("/api/v1/conversations/{id}", { id }));
  }

  readConversation(id: string): Promise<unknown> {
    return this.request("POST", withPath("/api/v1/conversations/{id}/read", { id }));
  }

  getCustomEmojis(): Promise<unknown> {
    return this.request("GET", "/api/v1/custom_emojis");
  }

  getDirectory(query?: QueryParams): Promise<unknown> {
    return this.request("GET", "/api/v1/directory", { query });
  }

  deleteDomainBlock(query?: QueryParams): Promise<unknown> {
    return this.request("DELETE", "/api/v1/domain_blocks", { query });
  }

  getDomainBlocks(query?: QueryParams): Promise<unknown> {
    return this.request("GET", "/api/v1/domain_blocks", { query });
  }

  createDomainBlock(body?: unknown): Promise<unknown> {
    return this.request("POST", "/api/v1/domain_blocks", { body });
  }

  getEndorsements(query?: QueryParams): Promise<unknown> {
    return this.request("GET", "/api/v1/endorsements", { query });
  }

  getFavourites(query?: QueryParams): Promise<unknown> {
    return this.request("GET", "/api/v1/favourites", { query });
  }

  getFeaturedTags(): Promise<unknown> {
    return this.request("GET", "/api/v1/featured_tags");
  }

  createFeaturedTag(body?: unknown): Promise<unknown> {
    return this.request("POST", "/api/v1/featured_tags", { body });
  }

  getFeaturedTagSuggestions(): Promise<unknown> {
    return this.request("GET", "/api/v1/featured_tags/suggestions");
  }

  deleteFeaturedTag(id: string): Promise<unknown> {
    return this.request("DELETE", withPath("/api/v1/featured_tags/{id}", { id }));
  }

  getFilters(): Promise<unknown> {
    return this.request("GET", "/api/v1/filters");
  }

  createFilter(body?: unknown): Promise<unknown> {
    return this.request("POST", "/api/v1/filters", { body });
  }

  deleteFilter(id: string): Promise<unknown> {
    return this.request("DELETE", withPath("/api/v1/filters/{id}", { id }));
  }

  getFilter(id: string): Promise<unknown> {
    return this.request("GET", withPath("/api/v1/filters/{id}", { id }));
  }

  updateFilter(id: string, body?: unknown): Promise<unknown> {
    return this.request("PUT", withPath("/api/v1/filters/{id}", { id }), { body });
  }

  getFollowRequests(query?: QueryParams): Promise<unknown> {
    return this.request("GET", "/api/v1/follow_requests", { query });
  }

  authorizeFollowRequest(id: string): Promise<unknown> {
    return this.request("POST", withPath("/api/v1/follow_requests/{id}/authorize", { id }));
  }

  rejectFollowRequest(id: string): Promise<unknown> {
    return this.request("POST", withPath("/api/v1/follow_requests/{id}/reject", { id }));
  }

  getInstance(): Promise<unknown> {
    return this.request("GET", "/api/v1/instance");
  }

  getInstanceActivity(): Promise<unknown> {
    return this.request("GET", "/api/v1/instance/activity");
  }

  getInstancePeers(): Promise<unknown> {
    return this.request("GET", "/api/v1/instance/peers");
  }

  deleteList(): Promise<unknown> {
    return this.request("DELETE", "/api/v1/lists");
  }

  getLists(): Promise<unknown> {
    return this.request("GET", "/api/v1/lists");
  }

  createList(body?: unknown): Promise<unknown> {
    return this.request("POST", "/api/v1/lists", { body });
  }

  updateList(body?: unknown): Promise<unknown> {
    return this.request("PUT", "/api/v1/lists", { body });
  }

  getList(id: string): Promise<unknown> {
    return this.request("GET", withPath("/api/v1/lists/{id}", { id }));
  }

  deleteListAccounts(id: string, query?: QueryParams): Promise<unknown> {
    return this.request("DELETE", withPath("/api/v1/lists/{id}/accounts", { id }), { query });
  }

  getListAccounts(id: string, query?: QueryParams): Promise<unknown> {
    return this.request("GET", withPath("/api/v1/lists/{id}/accounts", { id }), { query });
  }

  addListAccounts(id: string, body?: unknown): Promise<unknown> {
    return this.request("POST", withPath("/api/v1/lists/{id}/accounts", { id }), { body });
  }

  getMarkers(query?: QueryParams): Promise<unknown> {
    return this.request("GET", "/api/v1/markers", { query });
  }

  createMarkers(body?: unknown): Promise<unknown> {
    return this.request("POST", "/api/v1/markers", { body });
  }

  createMedia(body?: unknown): Promise<unknown> {
    return this.request("POST", "/api/v1/media", { body });
  }

  getMedia(id: string): Promise<unknown> {
    return this.request("GET", withPath("/api/v1/media/{id}", { id }));
  }

  updateMedia(id: string, body?: unknown): Promise<unknown> {
    return this.request("POST", withPath("/api/v1/media/{id}", { id }), { body });
  }

  getMutes(query?: QueryParams): Promise<unknown> {
    return this.request("GET", "/api/v1/mutes", { query });
  }

  getNotifications(query?: QueryParams): Promise<unknown> {
    return this.request("GET", "/api/v1/notifications", { query });
  }

  clearNotifications(): Promise<unknown> {
    return this.request("POST", "/api/v1/notifications/clear");
  }

  getNotification(id: string): Promise<unknown> {
    return this.request("GET", withPath("/api/v1/notifications/{id}", { id }));
  }

  dismissNotification(id: string): Promise<unknown> {
    return this.request("POST", withPath("/api/v1/notifications/{id}/dismiss", { id }));
  }

  getPoll(id: string): Promise<unknown> {
    return this.request("GET", withPath("/api/v1/polls/{id}", { id }));
  }

  votePoll(id: string, body?: unknown): Promise<unknown> {
    return this.request("POST", withPath("/api/v1/polls/{id}", { id }), { body });
  }

  getPreferences(): Promise<unknown> {
    return this.request("GET", "/api/v1/preferences");
  }

  deletePushSubscription(): Promise<unknown> {
    return this.request("DELETE", "/api/v1/push/subscription");
  }

  getPushSubscription(): Promise<unknown> {
    return this.request("GET", "/api/v1/push/subscription");
  }

  createPushSubscription(body?: unknown): Promise<unknown> {
    return this.request("POST", "/api/v1/push/subscription", { body });
  }

  updatePushSubscription(body?: unknown): Promise<unknown> {
    return this.request("PUT", "/api/v1/push/subscription", { body });
  }

  createReport(body?: unknown): Promise<unknown> {
    return this.request("POST", "/api/v1/reports", { body });
  }

  getScheduledStatuses(query?: QueryParams): Promise<unknown> {
    return this.request("GET", "/api/v1/scheduled_statuses", { query });
  }

  deleteScheduledStatus(id: string): Promise<unknown> {
    return this.request("DELETE", withPath("/api/v1/scheduled_statuses/{id}", { id }));
  }

  getScheduledStatus(id: string): Promise<unknown> {
    return this.request("GET", withPath("/api/v1/scheduled_statuses/{id}", { id }));
  }

  updateScheduledStatus(id: string, body?: unknown): Promise<unknown> {
    return this.request("PUT", withPath("/api/v1/scheduled_statuses/{id}", { id }), { body });
  }

  createStatus(body?: unknown, headers?: Record<string, string>): Promise<unknown> {
    return this.request("POST", "/api/v1/statuses", { body, headers });
  }

  deleteStatus(id: string): Promise<unknown> {
    return this.request("DELETE", withPath("/api/v1/statuses/{id}", { id }));
  }

  getStatus(id: string): Promise<unknown> {
    return this.request("GET", withPath("/api/v1/statuses/{id}", { id }));
  }

  bookmarkStatus(id: string): Promise<unknown> {
    return this.request("POST", withPath("/api/v1/statuses/{id}/bookmark", { id }));
  }

  getStatusContext(id: string): Promise<unknown> {
    return this.request("GET", withPath("/api/v1/statuses/{id}/context", { id }));
  }

  favouriteStatus(id: string): Promise<unknown> {
    return this.request("POST", withPath("/api/v1/statuses/{id}/favourite", { id }));
  }

  getStatusFavouritedBy(id: string): Promise<unknown> {
    return this.request("GET", withPath("/api/v1/statuses/{id}/favourited_by", { id }));
  }

  muteStatus(id: string): Promise<unknown> {
    return this.request("POST", withPath("/api/v1/statuses/{id}/mute", { id }));
  }

  pinStatus(id: string): Promise<unknown> {
    return this.request("POST", withPath("/api/v1/statuses/{id}/pin", { id }));
  }

  reblogStatus(id: string, body?: unknown): Promise<unknown> {
    return this.request("POST", withPath("/api/v1/statuses/{id}/reblog", { id }), { body });
  }

  getStatusRebloggedBy(id: string): Promise<unknown> {
    return this.request("GET", withPath("/api/v1/statuses/{id}/reblogged_by", { id }));
  }

  unbookmarkStatus(id: string): Promise<unknown> {
    return this.request("POST", withPath("/api/v1/statuses/{id}/unbookmark", { id }));
  }

  unfavouriteStatus(id: string): Promise<unknown> {
    return this.request("POST", withPath("/api/v1/statuses/{id}/unfavourite", { id }));
  }

  unmuteStatus(id: string): Promise<unknown> {
    return this.request("POST", withPath("/api/v1/statuses/{id}/unmute", { id }));
  }

  unpinStatus(id: string): Promise<unknown> {
    return this.request("POST", withPath("/api/v1/statuses/{id}/unpin", { id }));
  }

  unreblogStatus(id: string): Promise<unknown> {
    return this.request("POST", withPath("/api/v1/statuses/{id}/unreblog", { id }));
  }

  getSuggestions(query?: QueryParams): Promise<unknown> {
    return this.request("GET", "/api/v1/suggestions", { query });
  }

  deleteSuggestion(id: string): Promise<unknown> {
    return this.request("DELETE", withPath("/api/v1/suggestions/{id}", { id }));
  }

  getHomeTimeline(query?: QueryParams): Promise<unknown> {
    return this.request("GET", "/api/v1/timelines/home", { query });
  }

  getListTimeline(list_id: string, query?: QueryParams): Promise<unknown> {
    return this.request("GET", withPath("/api/v1/timelines/list/{list_id}", { list_id }), { query });
  }

  getPublicTimeline(query?: QueryParams): Promise<unknown> {
    return this.request("GET", "/api/v1/timelines/public", { query });
  }

  getTagTimeline(hashtag: string, query?: QueryParams): Promise<unknown> {
    return this.request("GET", withPath("/api/v1/timelines/tag/{hashtag}", { hashtag }), { query });
  }

  getTrends(query?: QueryParams): Promise<unknown> {
    return this.request("GET", "/api/v1/trends", { query });
  }

  searchV2(query?: QueryParams): Promise<unknown> {
    return this.request("GET", "/api/v2/search", { query });
  }

  authorizeOAuth(query?: QueryParams): Promise<unknown> {
    return this.request("GET", "/oauth/authorize", { query });
  }

  revokeOAuthToken(body?: unknown): Promise<unknown> {
    return this.request("POST", "/oauth/revoke", { body });
  }

  createOAuthToken(body?: unknown): Promise<unknown> {
    return this.request("POST", "/oauth/token", { body });
  }
}

export const createMastodonClient = (config: MastodonClientConfig = {}): MastodonClient =>
  new MastodonClient(config);
