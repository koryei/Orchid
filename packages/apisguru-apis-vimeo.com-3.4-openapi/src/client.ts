import type { Body, OperationInfo, PathParams, PathValue, Query, RequestOptions } from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export type SdkEndpoint = OperationInfo;

/** Configuration for {@link VimeoClient}. */
export interface VimeoClientOptions {
  baseUrl?: string;
  token?: string;
  getToken?: () => Promise<string | undefined> | string | undefined;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

/** Error thrown for any non-2xx response or transport failure. */
export class VimeoApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "VimeoApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://api.vimeo.com";
const RETRYABLE = new Set([429, 502, 503, 504]);

function headerValue(value: string): string {
  if (/[\r\n]/.test(value)) throw new Error("Header value must not contain CR or LF");
  return value;
}

function pathValue(raw: string): string {
  if (raw.length === 0) throw new Error("Path parameter must not be empty");
  if (/[\r\n\\/%]|\.\./.test(raw)) throw new Error(`Unsafe path parameter: ${raw}`);
  return encodeURIComponent(raw);
}

/** Resolves a templated path against the base URL, rejecting SSRF/path traversal. */
export function buildUrl(baseUrl: string, pathTemplate: string, pathParams?: PathParams, query?: Query): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") throw new Error(`Unsupported protocol: ${base.protocol}`);
  const path = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value: PathValue | undefined = pathParams?.[name];
    if (value === undefined) throw new Error(`Missing required path parameter: ${name}`);
    return pathValue(String(value));
  });
  const root = base.origin + base.pathname.replace(/\/+$/, "");
  const url = new URL(root + (path.startsWith("/") ? path : `/${path}`));
  if (url.origin !== base.origin) throw new Error("URL escaped the configured origin");
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  return err instanceof VimeoApiError ? RETRYABLE.has(err.status) : err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Vimeo API v3.4. */
export class VimeoClient {
  readonly baseUrl: string;
  private readonly options: VimeoClientOptions;
  private readonly fetchFn: typeof globalThis.fetch;

  constructor(options: VimeoClientOptions = {}) {
    this.options = options;
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    const maxRetries = this.options.maxRetries ?? 2;
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.send<T>(method, url, opts);
      } catch (err) {
        if (attempt >= maxRetries || !isRetryable(err)) throw err;
        const delay =
          err instanceof VimeoApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : (this.options.baseDelayMs ?? 50) * (attempt + 1);
        await sleep(delay);
      }
    }
  }

  private async send<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries({ ...this.options.headers, ...opts.headers })) {
      headers.set(key, headerValue(value));
    }
    const token = this.options.token ?? (this.options.getToken ? await this.options.getToken() : undefined);
    if (token) headers.set("Authorization", headerValue(`Bearer ${token}`));
    let payload: Body;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.options.timeoutMs ?? 15_000);
    try {
      const response = await this.fetchFn(url, {
        method,
        headers,
        body: payload as RequestInit["body"],
        signal: controller.signal,
      });
      const parsed = parseBody(await response.text());
      if (response.ok) return parsed as T;
      const error = new VimeoApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE.has(response.status) && retryAfter > 0) error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }
}

const RAW = `GET / get_endpoints
GET /categories get_categories
GET /categories/{category} get_category
GET /categories/{category}/channels get_category_channels
GET /categories/{category}/groups get_category_groups
GET /categories/{category}/videos get_category_videos
GET /categories/{category}/videos/{video_id} check_category_for_video
GET /channels get_channels
POST /channels create_channel
DELETE /channels/{channel_id} delete_channel
GET /channels/{channel_id} get_channel
PATCH /channels/{channel_id} edit_channel
GET /channels/{channel_id}/categories get_channel_categories
PUT /channels/{channel_id}/categories add_channel_categories
DELETE /channels/{channel_id}/categories/{category} delete_channel_category
PUT /channels/{channel_id}/categories/{category} categorize_channel
DELETE /channels/{channel_id}/moderators remove_channel_moderators
GET /channels/{channel_id}/moderators get_channel_moderators
PATCH /channels/{channel_id}/moderators replace_channel_moderators
PUT /channels/{channel_id}/moderators add_channel_moderators
DELETE /channels/{channel_id}/moderators/{user_id} remove_channel_moderator
GET /channels/{channel_id}/moderators/{user_id} get_channel_moderator
PUT /channels/{channel_id}/moderators/{user_id} add_channel_moderator
GET /channels/{channel_id}/privacy/users get_channel_privacy_users
PUT /channels/{channel_id}/privacy/users set_channel_privacy_users
DELETE /channels/{channel_id}/privacy/users/{user_id} delete_channel_privacy_user
PUT /channels/{channel_id}/privacy/users/{user_id} set_channel_privacy_user
GET /channels/{channel_id}/tags get_channel_tags
PUT /channels/{channel_id}/tags add_tags_to_channel
DELETE /channels/{channel_id}/tags/{word} delete_tag_from_channel
GET /channels/{channel_id}/tags/{word} check_if_channel_has_tag
PUT /channels/{channel_id}/tags/{word} add_channel_tag
GET /channels/{channel_id}/users get_channel_subscribers
DELETE /channels/{channel_id}/videos remove_videos_from_channel
GET /channels/{channel_id}/videos get_channel_videos
PUT /channels/{channel_id}/videos add_videos_to_channel
DELETE /channels/{channel_id}/videos/{video_id} delete_video_from_channel
GET /channels/{channel_id}/videos/{video_id} get_channel_video
PUT /channels/{channel_id}/videos/{video_id} add_video_to_channel
GET /channels/{channel_id}/videos/{video_id}/comments get_comments_alt1
POST /channels/{channel_id}/videos/{video_id}/comments create_comment_alt1
GET /channels/{channel_id}/videos/{video_id}/credits get_video_credits_alt1
POST /channels/{channel_id}/videos/{video_id}/credits add_video_credit_alt1
GET /channels/{channel_id}/videos/{video_id}/likes get_video_likes_alt1
GET /channels/{channel_id}/videos/{video_id}/pictures get_video_thumbnails_alt1
POST /channels/{channel_id}/videos/{video_id}/pictures create_video_thumbnail_alt1
GET /channels/{channel_id}/videos/{video_id}/privacy/users get_video_privacy_users_alt1
PUT /channels/{channel_id}/videos/{video_id}/privacy/users add_video_privacy_users_alt1
GET /channels/{channel_id}/videos/{video_id}/texttracks get_text_tracks_alt1
POST /channels/{channel_id}/videos/{video_id}/texttracks create_text_track_alt1
GET /contentratings get_content_ratings
GET /creativecommons get_cc_licenses
GET /groups get_groups
POST /groups create_group
DELETE /groups/{group_id} delete_group
GET /groups/{group_id} get_group
GET /groups/{group_id}/users get_group_members
GET /groups/{group_id}/videos get_group_videos
DELETE /groups/{group_id}/videos/{video_id} delete_video_from_group
GET /groups/{group_id}/videos/{video_id} get_group_video
PUT /groups/{group_id}/videos/{video_id} add_video_to_group
GET /languages get_languages
GET /me get_user_alt1
PATCH /me edit_user_alt1
GET /me/albums get_albums_alt1
POST /me/albums create_album_alt1
DELETE /me/albums/{album_id} delete_album_alt1
GET /me/albums/{album_id} get_album_alt1
PATCH /me/albums/{album_id} edit_album_alt1
GET /me/albums/{album_id}/videos get_album_videos_alt1
PUT /me/albums/{album_id}/videos replace_videos_in_album_alt1
DELETE /me/albums/{album_id}/videos/{video_id} remove_video_from_album_alt1
GET /me/albums/{album_id}/videos/{video_id} get_album_video_alt1
PUT /me/albums/{album_id}/videos/{video_id} add_video_to_album_alt1
POST /me/albums/{album_id}/videos/{video_id}/set_album_thumbnail set_video_as_album_thumbnail_alt1
GET /me/appearances get_appearances_alt1
GET /me/categories get_category_subscriptions_alt1
DELETE /me/categories/{category} unsubscribe_from_category_alt1
GET /me/categories/{category} check_if_user_subscribed_to_category_alt1
PUT /me/categories/{category} subscribe_to_category_alt1
GET /me/channels get_channel_subscriptions_alt1
DELETE /me/channels/{channel_id} unsubscribe_from_channel_alt1
GET /me/channels/{channel_id} check_if_user_subscribed_to_channel_alt1
PUT /me/channels/{channel_id} subscribe_to_channel_alt1
GET /me/customlogos get_custom_logos_alt1
POST /me/customlogos create_custom_logo_alt1
GET /me/customlogos/{logo_id} get_custom_logo_alt1
GET /me/feed get_feed_alt1
GET /me/followers get_followers_alt1
GET /me/following get_user_following_alt1
POST /me/following follow_users_alt1
DELETE /me/following/{follow_user_id} unfollow_user_alt1
GET /me/following/{follow_user_id} check_if_user_is_following_alt1
PUT /me/following/{follow_user_id} follow_user_alt1
GET /me/groups get_user_groups_alt1
DELETE /me/groups/{group_id} leave_group_alt1
GET /me/groups/{group_id} check_if_user_joined_group_alt1
PUT /me/groups/{group_id} join_group_alt1
GET /me/likes get_likes_alt1
DELETE /me/likes/{video_id} unlike_video_alt1
GET /me/likes/{video_id} check_if_user_liked_video_alt1
PUT /me/likes/{video_id} like_video_alt1
GET /me/ondemand/pages get_user_vods_alt1
POST /me/ondemand/pages create_vod_alt1
GET /me/ondemand/purchases get_vod_purchases
GET /me/ondemand/purchases/{ondemand_id} check_if_vod_was_purchased_alt1
GET /me/pictures get_pictures_alt1
POST /me/pictures create_picture_alt1
DELETE /me/pictures/{portraitset_id} delete_picture_alt1
GET /me/pictures/{portraitset_id} get_picture_alt1
PATCH /me/pictures/{portraitset_id} edit_picture_alt1
GET /me/portfolios get_portfolios_alt1
GET /me/portfolios/{portfolio_id} get_portfolio_alt1
GET /me/portfolios/{portfolio_id}/videos get_portfolio_videos_alt1
DELETE /me/portfolios/{portfolio_id}/videos/{video_id} delete_video_from_portfolio_alt1
GET /me/portfolios/{portfolio_id}/videos/{video_id} get_portfolio_video_alt1
PUT /me/portfolios/{portfolio_id}/videos/{video_id} add_video_to_portfolio_alt1
GET /me/presets get_embed_presets_alt1
GET /me/presets/{preset_id} get_embed_preset_alt1
PATCH /me/presets/{preset_id} edit_embed_preset_alt1
GET /me/presets/{preset_id}/videos get_embed_preset_videos_alt1
GET /me/projects get_projects_alt1
POST /me/projects create_project_alt1
DELETE /me/projects/{project_id} delete_project_alt1
GET /me/projects/{project_id} get_project_alt1
PATCH /me/projects/{project_id} edit_project_alt1
DELETE /me/projects/{project_id}/videos remove_videos_from_project_alt1
GET /me/projects/{project_id}/videos get_project_videos_alt1
PUT /me/projects/{project_id}/videos add_videos_to_project_alt1
DELETE /me/projects/{project_id}/videos/{video_id} remove_video_from_project_alt1
PUT /me/projects/{project_id}/videos/{video_id} add_video_to_project_alt1
GET /me/videos get_videos_alt1
POST /me/videos upload_video_alt1
GET /me/videos/{video_id} check_if_user_owns_video_alt1
DELETE /me/watched/videos delete_watch_history
GET /me/watched/videos get_watch_history
DELETE /me/watched/videos/{video_id} delete_from_watch_history
GET /me/watchlater get_watch_later_queue_alt1
DELETE /me/watchlater/{video_id} delete_video_from_watch_later_alt1
GET /me/watchlater/{video_id} check_watch_later_queue_alt1
PUT /me/watchlater/{video_id} add_video_to_watch_later_alt1
POST /oauth/access_token exchange_auth_code
POST /oauth/authorize/client client_auth
POST /oauth/authorize/vimeo_oauth1 convert_access_token
GET /oauth/verify verify_token
GET /ondemand/genres get_vod_genres
GET /ondemand/genres/{genre_id} get_vod_genre
GET /ondemand/genres/{genre_id}/pages get_genre_vods
GET /ondemand/genres/{genre_id}/pages/{ondemand_id} get_genre_vod
DELETE /ondemand/pages/{ondemand_id} delete_vod_draft
GET /ondemand/pages/{ondemand_id} get_vod
PATCH /ondemand/pages/{ondemand_id} edit_vod
GET /ondemand/pages/{ondemand_id}/backgrounds get_vod_backgrounds
POST /ondemand/pages/{ondemand_id}/backgrounds create_vod_background
DELETE /ondemand/pages/{ondemand_id}/backgrounds/{background_id} delete_vod_background
GET /ondemand/pages/{ondemand_id}/backgrounds/{background_id} get_vod_background
PATCH /ondemand/pages/{ondemand_id}/backgrounds/{background_id} edit_vod_background
GET /ondemand/pages/{ondemand_id}/genres get_vod_genres_by_ondemand_id
DELETE /ondemand/pages/{ondemand_id}/genres/{genre_id} delete_vod_genre
GET /ondemand/pages/{ondemand_id}/genres/{genre_id} get_vod_genre_by_ondemand_id
PUT /ondemand/pages/{ondemand_id}/genres/{genre_id} add_vod_genre
GET /ondemand/pages/{ondemand_id}/likes get_vod_likes
GET /ondemand/pages/{ondemand_id}/pictures get_vod_posters
POST /ondemand/pages/{ondemand_id}/pictures add_vod_poster
GET /ondemand/pages/{ondemand_id}/pictures/{poster_id} get_vod_poster
PATCH /ondemand/pages/{ondemand_id}/pictures/{poster_id} edit_vod_poster
GET /ondemand/pages/{ondemand_id}/promotions get_vod_promotions
POST /ondemand/pages/{ondemand_id}/promotions create_vod_promotion
DELETE /ondemand/pages/{ondemand_id}/promotions/{promotion_id} delete_vod_promotion
GET /ondemand/pages/{ondemand_id}/promotions/{promotion_id} get_vod_promotion
GET /ondemand/pages/{ondemand_id}/promotions/{promotion_id}/codes get_vod_promotion_codes
DELETE /ondemand/pages/{ondemand_id}/regions delete_vod_regions
GET /ondemand/pages/{ondemand_id}/regions get_vod_regions
PUT /ondemand/pages/{ondemand_id}/regions set_vod_regions
DELETE /ondemand/pages/{ondemand_id}/regions/{country} delete_vod_region
GET /ondemand/pages/{ondemand_id}/regions/{country} get_vod_region
PUT /ondemand/pages/{ondemand_id}/regions/{country} add_vod_region
GET /ondemand/pages/{ondemand_id}/seasons get_vod_seasons
GET /ondemand/pages/{ondemand_id}/seasons/{season_id} get_vod_season
GET /ondemand/pages/{ondemand_id}/seasons/{season_id}/videos get_vod_season_videos
GET /ondemand/pages/{ondemand_id}/videos get_vod_videos
DELETE /ondemand/pages/{ondemand_id}/videos/{video_id} delete_video_from_vod
GET /ondemand/pages/{ondemand_id}/videos/{video_id} get_vod_video
PUT /ondemand/pages/{ondemand_id}/videos/{video_id} add_video_to_vod
GET /ondemand/regions get_regions
GET /ondemand/regions/{country} get_region
GET /tags/{word} get_tag
GET /tags/{word}/videos get_videos_with_tag
DELETE /tokens delete_token
GET /users search_users
GET /users/{user_id} get_user
PATCH /users/{user_id} edit_user
GET /users/{user_id}/albums get_albums
POST /users/{user_id}/albums create_album
DELETE /users/{user_id}/albums/{album_id} delete_album
GET /users/{user_id}/albums/{album_id} get_album
PATCH /users/{user_id}/albums/{album_id} edit_album
GET /users/{user_id}/albums/{album_id}/custom_thumbnails get_album_custom_thumbs
POST /users/{user_id}/albums/{album_id}/custom_thumbnails create_album_custom_thumb
DELETE /users/{user_id}/albums/{album_id}/custom_thumbnails/{thumbnail_id} delete_album_custom_thumbnail
GET /users/{user_id}/albums/{album_id}/custom_thumbnails/{thumbnail_id} get_album_custom_thumbnail
PATCH /users/{user_id}/albums/{album_id}/custom_thumbnails/{thumbnail_id} replace_album_custom_thumb
GET /users/{user_id}/albums/{album_id}/logos get_album_logos
POST /users/{user_id}/albums/{album_id}/logos create_album_logo
DELETE /users/{user_id}/albums/{album_id}/logos/{logo_id} delete_album_logo
GET /users/{user_id}/albums/{album_id}/logos/{logo_id} get_album_logo
PATCH /users/{user_id}/albums/{album_id}/logos/{logo_id} replace_album_logo
GET /users/{user_id}/albums/{album_id}/videos get_album_videos
PUT /users/{user_id}/albums/{album_id}/videos replace_videos_in_album
DELETE /users/{user_id}/albums/{album_id}/videos/{video_id} remove_video_from_album
GET /users/{user_id}/albums/{album_id}/videos/{video_id} get_album_video
PUT /users/{user_id}/albums/{album_id}/videos/{video_id} add_video_to_album
POST /users/{user_id}/albums/{album_id}/videos/{video_id}/set_album_thumbnail set_video_as_album_thumbnail
GET /users/{user_id}/appearances get_appearances
GET /users/{user_id}/categories get_category_subscriptions
DELETE /users/{user_id}/categories/{category} unsubscribe_from_category
GET /users/{user_id}/categories/{category} check_if_user_subscribed_to_category
PUT /users/{user_id}/categories/{category} subscribe_to_category
GET /users/{user_id}/channels get_channel_subscriptions
DELETE /users/{user_id}/channels/{channel_id} unsubscribe_from_channel
GET /users/{user_id}/channels/{channel_id} check_if_user_subscribed_to_channel
PUT /users/{user_id}/channels/{channel_id} subscribe_to_channel
GET /users/{user_id}/customlogos get_custom_logos
POST /users/{user_id}/customlogos create_custom_logo
GET /users/{user_id}/customlogos/{logo_id} get_custom_logo
GET /users/{user_id}/feed get_feed
GET /users/{user_id}/followers get_followers
GET /users/{user_id}/following get_user_following
POST /users/{user_id}/following follow_users
DELETE /users/{user_id}/following/{follow_user_id} unfollow_user
GET /users/{user_id}/following/{follow_user_id} check_if_user_is_following
PUT /users/{user_id}/following/{follow_user_id} follow_user
GET /users/{user_id}/groups get_user_groups
DELETE /users/{user_id}/groups/{group_id} leave_group
GET /users/{user_id}/groups/{group_id} check_if_user_joined_group
PUT /users/{user_id}/groups/{group_id} join_group
GET /users/{user_id}/likes get_likes
DELETE /users/{user_id}/likes/{video_id} unlike_video
GET /users/{user_id}/likes/{video_id} check_if_user_liked_video
PUT /users/{user_id}/likes/{video_id} like_video
GET /users/{user_id}/ondemand/pages get_user_vods
POST /users/{user_id}/ondemand/pages create_vod
GET /users/{user_id}/ondemand/purchases check_if_vod_was_purchased
GET /users/{user_id}/pictures get_pictures
POST /users/{user_id}/pictures create_picture
DELETE /users/{user_id}/pictures/{portraitset_id} delete_picture
GET /users/{user_id}/pictures/{portraitset_id} get_picture
PATCH /users/{user_id}/pictures/{portraitset_id} edit_picture
GET /users/{user_id}/portfolios get_portfolios
GET /users/{user_id}/portfolios/{portfolio_id} get_portfolio
GET /users/{user_id}/portfolios/{portfolio_id}/videos get_portfolio_videos
DELETE /users/{user_id}/portfolios/{portfolio_id}/videos/{video_id} delete_video_from_portfolio
GET /users/{user_id}/portfolios/{portfolio_id}/videos/{video_id} get_portfolio_video
PUT /users/{user_id}/portfolios/{portfolio_id}/videos/{video_id} add_video_to_portfolio
GET /users/{user_id}/presets get_embed_presets
GET /users/{user_id}/presets/{preset_id} get_embed_preset
PATCH /users/{user_id}/presets/{preset_id} edit_embed_preset
GET /users/{user_id}/presets/{preset_id}/videos get_embed_preset_videos
GET /users/{user_id}/projects get_projects
POST /users/{user_id}/projects create_project
DELETE /users/{user_id}/projects/{project_id} delete_project
GET /users/{user_id}/projects/{project_id} get_project
PATCH /users/{user_id}/projects/{project_id} edit_project
DELETE /users/{user_id}/projects/{project_id}/videos remove_videos_from_project
GET /users/{user_id}/projects/{project_id}/videos get_project_videos
PUT /users/{user_id}/projects/{project_id}/videos add_videos_to_project
DELETE /users/{user_id}/projects/{project_id}/videos/{video_id} remove_video_from_project
PUT /users/{user_id}/projects/{project_id}/videos/{video_id} add_video_to_project
DELETE /users/{user_id}/uploads/{upload} complete_streaming_upload
GET /users/{user_id}/uploads/{upload} get_upload_attempt
GET /users/{user_id}/videos get_videos
POST /users/{user_id}/videos upload_video
GET /users/{user_id}/videos/{video_id} check_if_user_owns_video
GET /users/{user_id}/watchlater get_watch_later_queue
DELETE /users/{user_id}/watchlater/{video_id} delete_video_from_watch_later
GET /users/{user_id}/watchlater/{video_id} check_watch_later_queue
PUT /users/{user_id}/watchlater/{video_id} add_video_to_watch_later
GET /videos search_videos
DELETE /videos/{video_id} delete_video
GET /videos/{video_id} get_video
PATCH /videos/{video_id} edit_video
GET /videos/{video_id}/available_channels get_available_video_channels
GET /videos/{video_id}/categories get_video_categories
PUT /videos/{video_id}/categories suggest_video_category
GET /videos/{video_id}/comments get_comments
POST /videos/{video_id}/comments create_comment
DELETE /videos/{video_id}/comments/{comment_id} delete_comment
GET /videos/{video_id}/comments/{comment_id} get_comment
PATCH /videos/{video_id}/comments/{comment_id} edit_comment
GET /videos/{video_id}/comments/{comment_id}/replies get_comment_replies
POST /videos/{video_id}/comments/{comment_id}/replies create_comment_reply
GET /videos/{video_id}/credits get_video_credits
POST /videos/{video_id}/credits add_video_credit
DELETE /videos/{video_id}/credits/{credit_id} delete_video_credit
GET /videos/{video_id}/credits/{credit_id} get_video_credit
PATCH /videos/{video_id}/credits/{credit_id} edit_video_credit
GET /videos/{video_id}/likes get_video_likes
GET /videos/{video_id}/pictures get_video_thumbnails
POST /videos/{video_id}/pictures create_video_thumbnail
DELETE /videos/{video_id}/pictures/{picture_id} delete_video_thumbnail
GET /videos/{video_id}/pictures/{picture_id} get_video_thumbnail
PATCH /videos/{video_id}/pictures/{picture_id} edit_video_thumbnail
DELETE /videos/{video_id}/presets/{preset_id} delete_video_embed_preset
GET /videos/{video_id}/presets/{preset_id} get_video_embed_preset
PUT /videos/{video_id}/presets/{preset_id} add_video_embed_preset
GET /videos/{video_id}/privacy/domains get_video_privacy_domains
DELETE /videos/{video_id}/privacy/domains/{domain} delete_video_privacy_domain
PUT /videos/{video_id}/privacy/domains/{domain} add_video_privacy_domain
GET /videos/{video_id}/privacy/users get_video_privacy_users
PUT /videos/{video_id}/privacy/users add_video_privacy_users
DELETE /videos/{video_id}/privacy/users/{user_id} delete_video_privacy_user
PUT /videos/{video_id}/privacy/users/{user_id} add_video_privacy_user
GET /videos/{video_id}/tags get_video_tags
PUT /videos/{video_id}/tags add_video_tags
DELETE /videos/{video_id}/tags/{word} delete_video_tag
GET /videos/{video_id}/tags/{word} check_video_for_tag
PUT /videos/{video_id}/tags/{word} add_video_tag
GET /videos/{video_id}/texttracks get_text_tracks
POST /videos/{video_id}/texttracks create_text_track
DELETE /videos/{video_id}/texttracks/{texttrack_id} delete_text_track
GET /videos/{video_id}/texttracks/{texttrack_id} get_text_track
PATCH /videos/{video_id}/texttracks/{texttrack_id} edit_text_track
POST /videos/{video_id}/timelinethumbnails create_video_custom_logo
GET /videos/{video_id}/timelinethumbnails/{thumbnail_id} get_video_custom_logo
POST /videos/{video_id}/versions create_video_version
GET /videos/{video_id}/videos get_related_videos`;

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = RAW.split("\n").map((line) => {
  const [method, path, operationId] = line.split(" ");
  return { method: method ?? "", path: path ?? "", operationId: operationId ?? "" };
});
