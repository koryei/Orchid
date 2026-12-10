/**
 * Zero-dependency TypeScript SDK for the Twitter API v1.1 (legacy).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers, AbortController.
 */

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";

export type QueryValue = string | number | boolean | undefined | null;

export type QueryParams = Record<string, QueryValue>;

export interface EndpointDescriptor {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface RequestOptions {
  readonly query?: QueryParams;
  readonly headers?: Record<string, string>;
  readonly body?: string;
  readonly signal?: AbortSignal;
  readonly timeoutMs?: number;
}

export interface SDKResponse<T> {
  readonly status: number;
  readonly ok: boolean;
  readonly headers: Headers;
  readonly data: T;
}

export interface TwitterSDKConfig {
  readonly baseUrl?: string;
  readonly bearerToken?: string;
  readonly consumerKey?: string;
  readonly consumerSecret?: string;
  readonly accessToken?: string;
  readonly accessTokenSecret?: string;
  readonly headers?: Record<string, string>;
  readonly timeoutMs?: number;
  readonly fetch?: typeof fetch;
}

export class TwitterApiError extends Error {
  readonly status: number;
  readonly data: unknown;

  constructor(status: number, message: string, data: unknown) {
    super(message);
    this.name = "TwitterApiError";
    this.status = status;
    this.data = data;
  }
}

export const DEFAULT_BASE_URL = "https://api.twitter.com/1.1";

export const SDK_ENDPOINTS: readonly EndpointDescriptor[] = [
  { method: "GET", path: "/account/settings.json", operationId: "account.settings.get" },
  { method: "POST", path: "/account/settings.json", operationId: "account.settings.post" },
  { method: "POST", path: "/account/update_delivery_device.json", operationId: "account.update_delivery_device" },
  { method: "POST", path: "/account/update_profile.json", operationId: "account.update_profile" },
  {
    method: "POST",
    path: "/account/update_profile_background_image.json",
    operationId: "accounts.update_profile_background_image",
  },
  { method: "POST", path: "/account/update_profile_colors.json", operationId: "accounts.update_profile_colors" },
  { method: "POST", path: "/account/update_profile_image.json", operationId: "accounts.update_profile_image" },
  { method: "GET", path: "/application/rate_limit_status.json", operationId: "application.rate_limit_status" },
  { method: "POST", path: "/blocks/create.json", operationId: "blocks.create" },
  { method: "POST", path: "/blocks/destroy.json", operationId: "blocks.destroy" },
  { method: "GET", path: "/blocks/ids.json", operationId: "blocks.ids" },
  { method: "GET", path: "/blocks/list.json", operationId: "blocks.list" },
  { method: "GET", path: "/direct_messages.json", operationId: "direct_messages" },
  { method: "POST", path: "/direct_messages/destroy.json", operationId: "direct_messages.destroy" },
  { method: "POST", path: "/direct_messages/new.json", operationId: "direct_messages.new" },
  { method: "GET", path: "/direct_messages/sent.json", operationId: "direct_messages.sent" },
  { method: "GET", path: "/direct_messages/show.json", operationId: "direct_messages.show" },
  { method: "POST", path: "/favorites/create.json", operationId: "favorites.create" },
  { method: "POST", path: "/favorites/destroy.json", operationId: "favorites.destroy" },
  { method: "GET", path: "/favorites/list.json", operationId: "favorites.list" },
  { method: "GET", path: "/followers/ids.json", operationId: "followers.ids" },
  { method: "GET", path: "/friends/ids.json", operationId: "friends.ids" },
  { method: "POST", path: "/friendships/create.json", operationId: "friendships.create" },
  { method: "POST", path: "/friendships/destroy.json", operationId: "friendships.destroy" },
  { method: "GET", path: "/friendships/incoming.json", operationId: "friendships.incoming" },
  { method: "GET", path: "/friendships/lookup.json", operationId: "friendships.lookup" },
  { method: "GET", path: "/friendships/outgoing.json", operationId: "friendships.outgoing" },
  { method: "GET", path: "/friendships/show.json", operationId: "friendships.show" },
  { method: "POST", path: "/friendships/update.json", operationId: "friendships.update" },
  { method: "GET", path: "/geo/id/{place_id}.json", operationId: "geo.place_id" },
  { method: "POST", path: "/geo/places.json", operationId: "geo.places" },
  { method: "GET", path: "/geo/reverse_geocode.json", operationId: "geo.reverse_geocode" },
  { method: "GET", path: "/geo/search.json", operationId: "geo.search" },
  { method: "GET", path: "/geo/similar_places.json", operationId: "geo.similar_places" },
  { method: "GET", path: "/help/configuration.json", operationId: "help.configurations" },
  { method: "GET", path: "/help/languages.json", operationId: "help.languages" },
  { method: "GET", path: "/help/privacy.json", operationId: "help.privacy" },
  { method: "GET", path: "/help/tos.json", operationId: "help.tos" },
  { method: "POST", path: "/lists/create.json", operationId: "lists.create" },
  { method: "POST", path: "/lists/destroy.json", operationId: "lists.destroy" },
  { method: "GET", path: "/lists/list.json", operationId: "lists.list" },
  { method: "GET", path: "/lists/members.json", operationId: "lists.members" },
  { method: "POST", path: "/lists/members/create.json", operationId: "lists.members.create" },
  { method: "POST", path: "/lists/members/create_all.json", operationId: "lists.members.create_all" },
  { method: "POST", path: "/lists/members/destroy.json", operationId: "lists.members.destroy" },
  { method: "POST", path: "/lists/members/destroy_all.json", operationId: "lists.members.destroy_all" },
  { method: "GET", path: "/lists/members/show.json", operationId: "lists.members.show" },
  { method: "GET", path: "/lists/memberships.json", operationId: "lists.memberships" },
  { method: "GET", path: "/lists/show.json", operationId: "lists.show" },
  { method: "GET", path: "/lists/statuses.json", operationId: "lists.statuses" },
  { method: "GET", path: "/lists/subscribers.json", operationId: "lists.subscribers" },
  { method: "POST", path: "/lists/subscribers/create.json", operationId: "lists.subscribers.create" },
  { method: "POST", path: "/lists/subscribers/destroy.json", operationId: "lists.subscribers.destroy" },
  { method: "GET", path: "/lists/subscribers/show.json", operationId: "lists.subscribers.show" },
  { method: "GET", path: "/lists/subscriptions.json", operationId: "lists.subscriptions" },
  { method: "POST", path: "/lists/update.json", operationId: "lists.update" },
  { method: "POST", path: "/saved_searches/create.json", operationId: "saved_searches.create" },
  { method: "POST", path: "/saved_searches/destroy/{id}.json", operationId: "saved_searches.destroy" },
  { method: "GET", path: "/saved_searches/list.json", operationId: "saved_searches.list" },
  { method: "GET", path: "/saved_searches/show/{id}.json", operationId: "savedsearchesid" },
  { method: "GET", path: "/search/tweets.json", operationId: "search.tweets" },
  { method: "POST", path: "/statuses/destroy/{id}.json", operationId: "statuses.destroy" },
  { method: "GET", path: "/statuses/home_timeline.json", operationId: "statuses.home_timeline" },
  { method: "GET", path: "/statuses/mentions_timeline.json", operationId: "statuses.mentions.timeline" },
  { method: "GET", path: "/statuses/oembed.json", operationId: "statuses.oembed" },
  { method: "POST", path: "/statuses/retweet/{id}.json", operationId: "statusesretweetid" },
  { method: "GET", path: "/statuses/retweets/{id}.json", operationId: "statuses.retweets" },
  { method: "GET", path: "/statuses/show/{id}.json", operationId: "statuses.show" },
  { method: "POST", path: "/statuses/update.json", operationId: "statuses.update" },
  { method: "POST", path: "/statuses/update_with_media.json", operationId: "statuses.update_with_media" },
  { method: "GET", path: "/statuses/user_timeline.json", operationId: "statuses.user_timeline" },
  { method: "GET", path: "/trends/available.json", operationId: "trends.available" },
  { method: "GET", path: "/trends/closest.json", operationId: "trends.closest" },
  { method: "GET", path: "/trends/place.json", operationId: "trends.place" },
  { method: "GET", path: "/users/contributees.json", operationId: "users.contributees" },
  { method: "GET", path: "/users/contributors.json", operationId: "users.contributors" },
  { method: "GET", path: "/users/lookup.json", operationId: "users.lookup" },
  { method: "POST", path: "/users/report_spam.json", operationId: "users.report_spam" },
  { method: "GET", path: "/users/search.json", operationId: "users.search" },
  { method: "GET", path: "/users/show.json", operationId: "users.show" },
  { method: "GET", path: "/users/suggestions.json", operationId: "users.suggestions" },
  { method: "GET", path: "/users/suggestions/{slug}.json", operationId: "users.suggestions.slug" },
  { method: "GET", path: "/users/suggestions/{slug}/members.json", operationId: "users.suggestionsslugmembers" },
];

export const PATH_PARAM_NAMES: readonly string[] = ["place_id", "id", "slug"];

function buildQuery(query: QueryParams | undefined): string {
  if (!query) return "";
  const search = new URLSearchParams();
  for (const key of Object.keys(query).sort()) {
    const value = query[key];
    if (value === undefined || value === null) continue;
    search.append(key, String(value));
  }
  const serialized = search.toString();
  return serialized ? `?${serialized}` : "";
}

export function fillPath(template: string, params: Record<string, string | number> | undefined): string {
  if (!params) return template;
  return template.replace(/\{([^}]+)\}/g, (match, name: string) => {
    const value = params[name];
    return value === undefined ? match : encodeURIComponent(String(value));
  });
}

function base64(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

export class TwitterClient {
  private readonly config: TwitterSDKConfig;

  constructor(config: TwitterSDKConfig = {}) {
    this.config = config;
  }

  get baseUrl(): string {
    return (this.config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  }

  private authHeaders(): Record<string, string> {
    const headers: Record<string, string> = {};
    if (this.config.bearerToken) {
      headers["Authorization"] = `Bearer ${this.config.bearerToken}`;
      return headers;
    }
    const key = this.config.consumerKey;
    const secret = this.config.consumerSecret;
    const token = this.config.accessToken;
    const tokenSecret = this.config.accessTokenSecret;
    if (key && secret && token && tokenSecret) {
      const credentials = `${encodeURIComponent(key)}:${encodeURIComponent(secret)}`;
      const tokenCredentials = `${encodeURIComponent(token)}:${encodeURIComponent(tokenSecret)}`;
      headers["Authorization"] = `Basic ${base64(`${credentials}|${tokenCredentials}`)}`;
    }
    return headers;
  }

  async request<T = unknown>(
    method: string,
    pathTemplate: string,
    options: RequestOptions & { pathParams?: Record<string, string | number> } = {}
  ): Promise<SDKResponse<T>> {
    const path = fillPath(pathTemplate, options.pathParams);
    const url = new URL(`${this.baseUrl}${path}${buildQuery(options.query)}`);
    const headers = new Headers({ Accept: "application/json", ...this.authHeaders(), ...this.config.headers });
    for (const [name, value] of Object.entries(options.headers ?? {})) {
      headers.set(name, value);
    }
    const controller = new AbortController();
    const timeoutMs = options.timeoutMs ?? this.config.timeoutMs;
    const timer = timeoutMs ? setTimeout(() => controller.abort(), timeoutMs) : null;
    if (options.signal) {
      options.signal.addEventListener("abort", () => controller.abort(), { once: true });
    }
    const doFetch = this.config.fetch ?? fetch;
    try {
      const upper = method.toUpperCase();
      const init: RequestInit = { method: upper, headers, signal: controller.signal };
      if (upper !== "GET" && upper !== "HEAD" && options.body !== undefined) {
        init.body = options.body;
      }
      const response = await doFetch(url.toString(), init);
      const text = await response.text();
      let data: unknown = text;
      if (text.length > 0) {
        try {
          data = JSON.parse(text);
        } catch {
          data = text;
        }
      }
      return {
        status: response.status,
        ok: response.ok,
        headers: response.headers,
        data: data as T,
      };
    } finally {
      if (timer !== null) clearTimeout(timer);
    }
  }

  async requestOrThrow<T = unknown>(
    method: string,
    pathTemplate: string,
    options: RequestOptions & { pathParams?: Record<string, string | number> } = {}
  ): Promise<T> {
    const res = await this.request<T>(method, pathTemplate, options);
    if (!res.ok) {
      throw new TwitterApiError(res.status, `Twitter API request failed: ${method} ${pathTemplate}`, res.data);
    }
    return res.data;
  }

  getAccountSettings(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/account/settings.json", { query });
  }

  updateAccountSettings(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("POST", "/account/settings.json", { query });
  }

  updateDeliveryDevice(query: QueryParams): Promise<unknown> {
    return this.requestOrThrow("POST", "/account/update_delivery_device.json", { query });
  }

  updateProfile(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("POST", "/account/update_profile.json", { query });
  }

  updateProfileBackgroundImage(query?: QueryParams, headers?: Record<string, string>): Promise<unknown> {
    return this.requestOrThrow("POST", "/account/update_profile_background_image.json", { query, headers });
  }

  updateProfileColors(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("POST", "/account/update_profile_colors.json", { query });
  }

  updateProfileImage(query?: QueryParams, headers?: Record<string, string>): Promise<unknown> {
    return this.requestOrThrow("POST", "/account/update_profile_image.json", { query, headers });
  }

  rateLimitStatus(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/application/rate_limit_status.json", { query });
  }

  createBlock(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("POST", "/blocks/create.json", { query });
  }

  destroyBlock(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("POST", "/blocks/destroy.json", { query });
  }

  blockedIds(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/blocks/ids.json", { query });
  }

  blockedList(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/blocks/list.json", { query });
  }

  directMessages(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/direct_messages.json", { query });
  }

  destroyDirectMessage(query: QueryParams): Promise<unknown> {
    return this.requestOrThrow("POST", "/direct_messages/destroy.json", { query });
  }

  newDirectMessage(query: QueryParams): Promise<unknown> {
    return this.requestOrThrow("POST", "/direct_messages/new.json", { query });
  }

  sentDirectMessages(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/direct_messages/sent.json", { query });
  }

  showDirectMessage(query: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/direct_messages/show.json", { query });
  }

  createFavorite(query: QueryParams): Promise<unknown> {
    return this.requestOrThrow("POST", "/favorites/create.json", { query });
  }

  destroyFavorite(query: QueryParams): Promise<unknown> {
    return this.requestOrThrow("POST", "/favorites/destroy.json", { query });
  }

  listFavorites(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/favorites/list.json", { query });
  }

  followerIds(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/followers/ids.json", { query });
  }

  friendIds(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/friends/ids.json", { query });
  }

  createFriendship(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("POST", "/friendships/create.json", { query });
  }

  destroyFriendship(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("POST", "/friendships/destroy.json", { query });
  }

  incomingFriendships(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/friendships/incoming.json", { query });
  }

  lookupFriendships(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/friendships/lookup.json", { query });
  }

  outgoingFriendships(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/friendships/outgoing.json", { query });
  }

  showFriendship(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/friendships/show.json", { query });
  }

  updateFriendship(query: QueryParams): Promise<unknown> {
    return this.requestOrThrow("POST", "/friendships/update.json", { query });
  }

  geoPlace(placeId: string): Promise<unknown> {
    return this.requestOrThrow("GET", "/geo/id/{place_id}.json", { pathParams: { place_id: placeId } });
  }

  createGeoPlace(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("POST", "/geo/places.json", { query });
  }

  reverseGeocode(query: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/geo/reverse_geocode.json", { query });
  }

  searchGeo(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/geo/search.json", { query });
  }

  similarPlaces(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/geo/similar_places.json", { query });
  }

  configuration(): Promise<unknown> {
    return this.requestOrThrow("GET", "/help/configuration.json");
  }

  supportedLanguages(): Promise<unknown> {
    return this.requestOrThrow("GET", "/help/languages.json");
  }

  privacyPolicy(): Promise<unknown> {
    return this.requestOrThrow("GET", "/help/privacy.json");
  }

  termsOfService(): Promise<unknown> {
    return this.requestOrThrow("GET", "/help/tos.json");
  }

  createList(query: QueryParams): Promise<unknown> {
    return this.requestOrThrow("POST", "/lists/create.json", { query });
  }

  destroyList(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("POST", "/lists/destroy.json", { query });
  }

  listLists(query: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/lists/list.json", { query });
  }

  listMembers(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/lists/members.json", { query });
  }

  addListMember(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("POST", "/lists/members/create.json", { query });
  }

  addListMembers(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("POST", "/lists/members/create_all.json", { query });
  }

  removeListMember(query: QueryParams): Promise<unknown> {
    return this.requestOrThrow("POST", "/lists/members/destroy.json", { query });
  }

  removeListMembers(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("POST", "/lists/members/destroy_all.json", { query });
  }

  showListMember(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/lists/members/show.json", { query });
  }

  listMemberships(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/lists/memberships.json", { query });
  }

  showList(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/lists/show.json", { query });
  }

  listStatuses(query: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/lists/statuses.json", { query });
  }

  listSubscribers(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/lists/subscribers.json", { query });
  }

  subscribeToList(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("POST", "/lists/subscribers/create.json", { query });
  }

  unsubscribeFromList(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("POST", "/lists/subscribers/destroy.json", { query });
  }

  showListSubscriber(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/lists/subscribers/show.json", { query });
  }

  listSubscriptions(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/lists/subscriptions.json", { query });
  }

  updateList(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("POST", "/lists/update.json", { query });
  }

  createSavedSearch(query: QueryParams): Promise<unknown> {
    return this.requestOrThrow("POST", "/saved_searches/create.json", { query });
  }

  destroySavedSearch(id: string): Promise<unknown> {
    return this.requestOrThrow("POST", "/saved_searches/destroy/{id}.json", { pathParams: { id } });
  }

  listSavedSearches(): Promise<unknown> {
    return this.requestOrThrow("GET", "/saved_searches/list.json");
  }

  showSavedSearch(id: string): Promise<unknown> {
    return this.requestOrThrow("GET", "/saved_searches/show/{id}.json", { pathParams: { id } });
  }

  searchTweets(query: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/search/tweets.json", { query });
  }

  destroyStatus(id: string, query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("POST", "/statuses/destroy/{id}.json", { pathParams: { id }, query });
  }

  homeTimeline(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/statuses/home_timeline.json", { query });
  }

  mentionsTimeline(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/statuses/mentions_timeline.json", { query });
  }

  oembed(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/statuses/oembed.json", { query });
  }

  retweet(id: string, query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("POST", "/statuses/retweet/{id}.json", { pathParams: { id }, query });
  }

  retweetsOf(id: string, query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/statuses/retweets/{id}.json", { pathParams: { id }, query });
  }

  showStatus(id: string, query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/statuses/show/{id}.json", { pathParams: { id }, query });
  }

  updateStatus(query: QueryParams): Promise<unknown> {
    return this.requestOrThrow("POST", "/statuses/update.json", { query });
  }

  updateStatusWithMedia(query: QueryParams, headers?: Record<string, string>): Promise<unknown> {
    return this.requestOrThrow("POST", "/statuses/update_with_media.json", { query, headers });
  }

  userTimeline(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/statuses/user_timeline.json", { query });
  }

  availableTrends(): Promise<unknown> {
    return this.requestOrThrow("GET", "/trends/available.json");
  }

  closestTrends(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/trends/closest.json", { query });
  }

  trendsPlace(query: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/trends/place.json", { query });
  }

  userContributees(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/users/contributees.json", { query });
  }

  userContributors(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/users/contributors.json", { query });
  }

  lookupUsers(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/users/lookup.json", { query });
  }

  reportSpam(): Promise<unknown> {
    return this.requestOrThrow("POST", "/users/report_spam.json");
  }

  searchUsers(query: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/users/search.json", { query });
  }

  showUser(query: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/users/show.json", { query });
  }

  suggestedUsers(query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/users/suggestions.json", { query });
  }

  suggestedUsersBySlug(slug: string, query?: QueryParams): Promise<unknown> {
    return this.requestOrThrow("GET", "/users/suggestions/{slug}.json", { pathParams: { slug }, query });
  }

  suggestedUsersMembers(slug: string): Promise<unknown> {
    return this.requestOrThrow("GET", "/users/suggestions/{slug}/members.json", { pathParams: { slug } });
  }
}

export function createTwitterClient(config: TwitterSDKConfig = {}): TwitterClient {
  return new TwitterClient(config);
}
