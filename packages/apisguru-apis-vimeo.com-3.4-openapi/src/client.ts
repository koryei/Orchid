/**
 * Zero-dependency TypeScript SDK for the Vimeo API v3.4.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * The operation table mirrors every `(METHOD, path)` pair of
 * `specs/valid/apisguru-apis-vimeo.com-3.4-openapi.json` and is exported as
 * {@link SDK_ENDPOINTS}.
 */
import type { Body, OperationInfo, PathParams, PathValue, Query, RequestOptions } from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export type SdkEndpoint = OperationInfo;

/** Configuration for {@link VimeoClient}. */
export interface VimeoClientOptions {
  /** API root, defaults to `https://api.vimeo.com`. */
  baseUrl?: string;
  /** Static OAuth bearer token. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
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

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://api.vimeo.com";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: PathParams,
  query?: Query
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value: PathValue | undefined = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof VimeoApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Vimeo API v3.4. */
export class VimeoClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: VimeoClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof VimeoApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: Body | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, {
        method,
        headers,
        body: payload as RequestInit["body"],
        signal: controller.signal,
      });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new VimeoApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/", operationId: "get_endpoints" },
  { method: "GET", path: "/categories", operationId: "get_categories" },
  { method: "GET", path: "/categories/{category}", operationId: "get_category" },
  { method: "GET", path: "/categories/{category}/channels", operationId: "get_category_channels" },
  { method: "GET", path: "/categories/{category}/groups", operationId: "get_category_groups" },
  { method: "GET", path: "/categories/{category}/videos", operationId: "get_category_videos" },
  { method: "GET", path: "/categories/{category}/videos/{video_id}", operationId: "check_category_for_video" },
  { method: "GET", path: "/channels", operationId: "get_channels" },
  { method: "POST", path: "/channels", operationId: "create_channel" },
  { method: "DELETE", path: "/channels/{channel_id}", operationId: "delete_channel" },
  { method: "GET", path: "/channels/{channel_id}", operationId: "get_channel" },
  { method: "PATCH", path: "/channels/{channel_id}", operationId: "edit_channel" },
  { method: "GET", path: "/channels/{channel_id}/categories", operationId: "get_channel_categories" },
  { method: "PUT", path: "/channels/{channel_id}/categories", operationId: "add_channel_categories" },
  { method: "DELETE", path: "/channels/{channel_id}/categories/{category}", operationId: "delete_channel_category" },
  { method: "PUT", path: "/channels/{channel_id}/categories/{category}", operationId: "categorize_channel" },
  { method: "DELETE", path: "/channels/{channel_id}/moderators", operationId: "remove_channel_moderators" },
  { method: "GET", path: "/channels/{channel_id}/moderators", operationId: "get_channel_moderators" },
  { method: "PATCH", path: "/channels/{channel_id}/moderators", operationId: "replace_channel_moderators" },
  { method: "PUT", path: "/channels/{channel_id}/moderators", operationId: "add_channel_moderators" },
  { method: "DELETE", path: "/channels/{channel_id}/moderators/{user_id}", operationId: "remove_channel_moderator" },
  { method: "GET", path: "/channels/{channel_id}/moderators/{user_id}", operationId: "get_channel_moderator" },
  { method: "PUT", path: "/channels/{channel_id}/moderators/{user_id}", operationId: "add_channel_moderator" },
  { method: "GET", path: "/channels/{channel_id}/privacy/users", operationId: "get_channel_privacy_users" },
  { method: "PUT", path: "/channels/{channel_id}/privacy/users", operationId: "set_channel_privacy_users" },
  { method: "DELETE", path: "/channels/{channel_id}/privacy/users/{user_id}", operationId: "delete_channel_privacy_user" },
  { method: "PUT", path: "/channels/{channel_id}/privacy/users/{user_id}", operationId: "set_channel_privacy_user" },
  { method: "GET", path: "/channels/{channel_id}/tags", operationId: "get_channel_tags" },
  { method: "PUT", path: "/channels/{channel_id}/tags", operationId: "add_tags_to_channel" },
  { method: "DELETE", path: "/channels/{channel_id}/tags/{word}", operationId: "delete_tag_from_channel" },
  { method: "GET", path: "/channels/{channel_id}/tags/{word}", operationId: "check_if_channel_has_tag" },
  { method: "PUT", path: "/channels/{channel_id}/tags/{word}", operationId: "add_channel_tag" },
  { method: "GET", path: "/channels/{channel_id}/users", operationId: "get_channel_subscribers" },
  { method: "DELETE", path: "/channels/{channel_id}/videos", operationId: "remove_videos_from_channel" },
  { method: "GET", path: "/channels/{channel_id}/videos", operationId: "get_channel_videos" },
  { method: "PUT", path: "/channels/{channel_id}/videos", operationId: "add_videos_to_channel" },
  { method: "DELETE", path: "/channels/{channel_id}/videos/{video_id}", operationId: "delete_video_from_channel" },
  { method: "GET", path: "/channels/{channel_id}/videos/{video_id}", operationId: "get_channel_video" },
  { method: "PUT", path: "/channels/{channel_id}/videos/{video_id}", operationId: "add_video_to_channel" },
  { method: "GET", path: "/channels/{channel_id}/videos/{video_id}/comments", operationId: "get_comments_alt1" },
  { method: "POST", path: "/channels/{channel_id}/videos/{video_id}/comments", operationId: "create_comment_alt1" },
  { method: "GET", path: "/channels/{channel_id}/videos/{video_id}/credits", operationId: "get_video_credits_alt1" },
  { method: "POST", path: "/channels/{channel_id}/videos/{video_id}/credits", operationId: "add_video_credit_alt1" },
  { method: "GET", path: "/channels/{channel_id}/videos/{video_id}/likes", operationId: "get_video_likes_alt1" },
  { method: "GET", path: "/channels/{channel_id}/videos/{video_id}/pictures", operationId: "get_video_thumbnails_alt1" },
  { method: "POST", path: "/channels/{channel_id}/videos/{video_id}/pictures", operationId: "create_video_thumbnail_alt1" },
  { method: "GET", path: "/channels/{channel_id}/videos/{video_id}/privacy/users", operationId: "get_video_privacy_users_alt1" },
  { method: "PUT", path: "/channels/{channel_id}/videos/{video_id}/privacy/users", operationId: "add_video_privacy_users_alt1" },
  { method: "GET", path: "/channels/{channel_id}/videos/{video_id}/texttracks", operationId: "get_text_tracks_alt1" },
  { method: "POST", path: "/channels/{channel_id}/videos/{video_id}/texttracks", operationId: "create_text_track_alt1" },
  { method: "GET", path: "/contentratings", operationId: "get_content_ratings" },
  { method: "GET", path: "/creativecommons", operationId: "get_cc_licenses" },
  { method: "GET", path: "/groups", operationId: "get_groups" },
  { method: "POST", path: "/groups", operationId: "create_group" },
  { method: "DELETE", path: "/groups/{group_id}", operationId: "delete_group" },
  { method: "GET", path: "/groups/{group_id}", operationId: "get_group" },
  { method: "GET", path: "/groups/{group_id}/users", operationId: "get_group_members" },
  { method: "GET", path: "/groups/{group_id}/videos", operationId: "get_group_videos" },
  { method: "DELETE", path: "/groups/{group_id}/videos/{video_id}", operationId: "delete_video_from_group" },
  { method: "GET", path: "/groups/{group_id}/videos/{video_id}", operationId: "get_group_video" },
  { method: "PUT", path: "/groups/{group_id}/videos/{video_id}", operationId: "add_video_to_group" },
  { method: "GET", path: "/languages", operationId: "get_languages" },
  { method: "GET", path: "/me", operationId: "get_user_alt1" },
  { method: "PATCH", path: "/me", operationId: "edit_user_alt1" },
  { method: "GET", path: "/me/albums", operationId: "get_albums_alt1" },
  { method: "POST", path: "/me/albums", operationId: "create_album_alt1" },
  { method: "DELETE", path: "/me/albums/{album_id}", operationId: "delete_album_alt1" },
  { method: "GET", path: "/me/albums/{album_id}", operationId: "get_album_alt1" },
  { method: "PATCH", path: "/me/albums/{album_id}", operationId: "edit_album_alt1" },
  { method: "GET", path: "/me/albums/{album_id}/videos", operationId: "get_album_videos_alt1" },
  { method: "PUT", path: "/me/albums/{album_id}/videos", operationId: "replace_videos_in_album_alt1" },
  { method: "DELETE", path: "/me/albums/{album_id}/videos/{video_id}", operationId: "remove_video_from_album_alt1" },
  { method: "GET", path: "/me/albums/{album_id}/videos/{video_id}", operationId: "get_album_video_alt1" },
  { method: "PUT", path: "/me/albums/{album_id}/videos/{video_id}", operationId: "add_video_to_album_alt1" },
  {
    method: "POST",
    path: "/me/albums/{album_id}/videos/{video_id}/set_album_thumbnail",
    operationId: "set_video_as_album_thumbnail_alt1",
  },
  { method: "GET", path: "/me/appearances", operationId: "get_appearances_alt1" },
  { method: "GET", path: "/me/categories", operationId: "get_category_subscriptions_alt1" },
  { method: "DELETE", path: "/me/categories/{category}", operationId: "unsubscribe_from_category_alt1" },
  { method: "GET", path: "/me/categories/{category}", operationId: "check_if_user_subscribed_to_category_alt1" },
  { method: "PUT", path: "/me/categories/{category}", operationId: "subscribe_to_category_alt1" },
  { method: "GET", path: "/me/channels", operationId: "get_channel_subscriptions_alt1" },
  { method: "DELETE", path: "/me/channels/{channel_id}", operationId: "unsubscribe_from_channel_alt1" },
  { method: "GET", path: "/me/channels/{channel_id}", operationId: "check_if_user_subscribed_to_channel_alt1" },
  { method: "PUT", path: "/me/channels/{channel_id}", operationId: "subscribe_to_channel_alt1" },
  { method: "GET", path: "/me/customlogos", operationId: "get_custom_logos_alt1" },
  { method: "POST", path: "/me/customlogos", operationId: "create_custom_logo_alt1" },
  { method: "GET", path: "/me/customlogos/{logo_id}", operationId: "get_custom_logo_alt1" },
  { method: "GET", path: "/me/feed", operationId: "get_feed_alt1" },
  { method: "GET", path: "/me/followers", operationId: "get_followers_alt1" },
  { method: "GET", path: "/me/following", operationId: "get_user_following_alt1" },
  { method: "POST", path: "/me/following", operationId: "follow_users_alt1" },
  { method: "DELETE", path: "/me/following/{follow_user_id}", operationId: "unfollow_user_alt1" },
  { method: "GET", path: "/me/following/{follow_user_id}", operationId: "check_if_user_is_following_alt1" },
  { method: "PUT", path: "/me/following/{follow_user_id}", operationId: "follow_user_alt1" },
  { method: "GET", path: "/me/groups", operationId: "get_user_groups_alt1" },
  { method: "DELETE", path: "/me/groups/{group_id}", operationId: "leave_group_alt1" },
  { method: "GET", path: "/me/groups/{group_id}", operationId: "check_if_user_joined_group_alt1" },
  { method: "PUT", path: "/me/groups/{group_id}", operationId: "join_group_alt1" },
  { method: "GET", path: "/me/likes", operationId: "get_likes_alt1" },
  { method: "DELETE", path: "/me/likes/{video_id}", operationId: "unlike_video_alt1" },
  { method: "GET", path: "/me/likes/{video_id}", operationId: "check_if_user_liked_video_alt1" },
  { method: "PUT", path: "/me/likes/{video_id}", operationId: "like_video_alt1" },
  { method: "GET", path: "/me/ondemand/pages", operationId: "get_user_vods_alt1" },
  { method: "POST", path: "/me/ondemand/pages", operationId: "create_vod_alt1" },
  { method: "GET", path: "/me/ondemand/purchases", operationId: "get_vod_purchases" },
  { method: "GET", path: "/me/ondemand/purchases/{ondemand_id}", operationId: "check_if_vod_was_purchased_alt1" },
  { method: "GET", path: "/me/pictures", operationId: "get_pictures_alt1" },
  { method: "POST", path: "/me/pictures", operationId: "create_picture_alt1" },
  { method: "DELETE", path: "/me/pictures/{portraitset_id}", operationId: "delete_picture_alt1" },
  { method: "GET", path: "/me/pictures/{portraitset_id}", operationId: "get_picture_alt1" },
  { method: "PATCH", path: "/me/pictures/{portraitset_id}", operationId: "edit_picture_alt1" },
  { method: "GET", path: "/me/portfolios", operationId: "get_portfolios_alt1" },
  { method: "GET", path: "/me/portfolios/{portfolio_id}", operationId: "get_portfolio_alt1" },
  { method: "GET", path: "/me/portfolios/{portfolio_id}/videos", operationId: "get_portfolio_videos_alt1" },
  { method: "DELETE", path: "/me/portfolios/{portfolio_id}/videos/{video_id}", operationId: "delete_video_from_portfolio_alt1" },
  { method: "GET", path: "/me/portfolios/{portfolio_id}/videos/{video_id}", operationId: "get_portfolio_video_alt1" },
  { method: "PUT", path: "/me/portfolios/{portfolio_id}/videos/{video_id}", operationId: "add_video_to_portfolio_alt1" },
  { method: "GET", path: "/me/presets", operationId: "get_embed_presets_alt1" },
  { method: "GET", path: "/me/presets/{preset_id}", operationId: "get_embed_preset_alt1" },
  { method: "PATCH", path: "/me/presets/{preset_id}", operationId: "edit_embed_preset_alt1" },
  { method: "GET", path: "/me/presets/{preset_id}/videos", operationId: "get_embed_preset_videos_alt1" },
  { method: "GET", path: "/me/projects", operationId: "get_projects_alt1" },
  { method: "POST", path: "/me/projects", operationId: "create_project_alt1" },
  { method: "DELETE", path: "/me/projects/{project_id}", operationId: "delete_project_alt1" },
  { method: "GET", path: "/me/projects/{project_id}", operationId: "get_project_alt1" },
  { method: "PATCH", path: "/me/projects/{project_id}", operationId: "edit_project_alt1" },
  { method: "DELETE", path: "/me/projects/{project_id}/videos", operationId: "remove_videos_from_project_alt1" },
  { method: "GET", path: "/me/projects/{project_id}/videos", operationId: "get_project_videos_alt1" },
  { method: "PUT", path: "/me/projects/{project_id}/videos", operationId: "add_videos_to_project_alt1" },
  { method: "DELETE", path: "/me/projects/{project_id}/videos/{video_id}", operationId: "remove_video_from_project_alt1" },
  { method: "PUT", path: "/me/projects/{project_id}/videos/{video_id}", operationId: "add_video_to_project_alt1" },
  { method: "GET", path: "/me/videos", operationId: "get_videos_alt1" },
  { method: "POST", path: "/me/videos", operationId: "upload_video_alt1" },
  { method: "GET", path: "/me/videos/{video_id}", operationId: "check_if_user_owns_video_alt1" },
  { method: "DELETE", path: "/me/watched/videos", operationId: "delete_watch_history" },
  { method: "GET", path: "/me/watched/videos", operationId: "get_watch_history" },
  { method: "DELETE", path: "/me/watched/videos/{video_id}", operationId: "delete_from_watch_history" },
  { method: "GET", path: "/me/watchlater", operationId: "get_watch_later_queue_alt1" },
  { method: "DELETE", path: "/me/watchlater/{video_id}", operationId: "delete_video_from_watch_later_alt1" },
  { method: "GET", path: "/me/watchlater/{video_id}", operationId: "check_watch_later_queue_alt1" },
  { method: "PUT", path: "/me/watchlater/{video_id}", operationId: "add_video_to_watch_later_alt1" },
  { method: "POST", path: "/oauth/access_token", operationId: "exchange_auth_code" },
  { method: "POST", path: "/oauth/authorize/client", operationId: "client_auth" },
  { method: "POST", path: "/oauth/authorize/vimeo_oauth1", operationId: "convert_access_token" },
  { method: "GET", path: "/oauth/verify", operationId: "verify_token" },
  { method: "GET", path: "/ondemand/genres", operationId: "get_vod_genres" },
  { method: "GET", path: "/ondemand/genres/{genre_id}", operationId: "get_vod_genre" },
  { method: "GET", path: "/ondemand/genres/{genre_id}/pages", operationId: "get_genre_vods" },
  { method: "GET", path: "/ondemand/genres/{genre_id}/pages/{ondemand_id}", operationId: "get_genre_vod" },
  { method: "DELETE", path: "/ondemand/pages/{ondemand_id}", operationId: "delete_vod_draft" },
  { method: "GET", path: "/ondemand/pages/{ondemand_id}", operationId: "get_vod" },
  { method: "PATCH", path: "/ondemand/pages/{ondemand_id}", operationId: "edit_vod" },
  { method: "GET", path: "/ondemand/pages/{ondemand_id}/backgrounds", operationId: "get_vod_backgrounds" },
  { method: "POST", path: "/ondemand/pages/{ondemand_id}/backgrounds", operationId: "create_vod_background" },
  { method: "DELETE", path: "/ondemand/pages/{ondemand_id}/backgrounds/{background_id}", operationId: "delete_vod_background" },
  { method: "GET", path: "/ondemand/pages/{ondemand_id}/backgrounds/{background_id}", operationId: "get_vod_background" },
  { method: "PATCH", path: "/ondemand/pages/{ondemand_id}/backgrounds/{background_id}", operationId: "edit_vod_background" },
  { method: "GET", path: "/ondemand/pages/{ondemand_id}/genres", operationId: "get_vod_genres_by_ondemand_id" },
  { method: "DELETE", path: "/ondemand/pages/{ondemand_id}/genres/{genre_id}", operationId: "delete_vod_genre" },
  { method: "GET", path: "/ondemand/pages/{ondemand_id}/genres/{genre_id}", operationId: "get_vod_genre_by_ondemand_id" },
  { method: "PUT", path: "/ondemand/pages/{ondemand_id}/genres/{genre_id}", operationId: "add_vod_genre" },
  { method: "GET", path: "/ondemand/pages/{ondemand_id}/likes", operationId: "get_vod_likes" },
  { method: "GET", path: "/ondemand/pages/{ondemand_id}/pictures", operationId: "get_vod_posters" },
  { method: "POST", path: "/ondemand/pages/{ondemand_id}/pictures", operationId: "add_vod_poster" },
  { method: "GET", path: "/ondemand/pages/{ondemand_id}/pictures/{poster_id}", operationId: "get_vod_poster" },
  { method: "PATCH", path: "/ondemand/pages/{ondemand_id}/pictures/{poster_id}", operationId: "edit_vod_poster" },
  { method: "GET", path: "/ondemand/pages/{ondemand_id}/promotions", operationId: "get_vod_promotions" },
  { method: "POST", path: "/ondemand/pages/{ondemand_id}/promotions", operationId: "create_vod_promotion" },
  { method: "DELETE", path: "/ondemand/pages/{ondemand_id}/promotions/{promotion_id}", operationId: "delete_vod_promotion" },
  { method: "GET", path: "/ondemand/pages/{ondemand_id}/promotions/{promotion_id}", operationId: "get_vod_promotion" },
  {
    method: "GET",
    path: "/ondemand/pages/{ondemand_id}/promotions/{promotion_id}/codes",
    operationId: "get_vod_promotion_codes",
  },
  { method: "DELETE", path: "/ondemand/pages/{ondemand_id}/regions", operationId: "delete_vod_regions" },
  { method: "GET", path: "/ondemand/pages/{ondemand_id}/regions", operationId: "get_vod_regions" },
  { method: "PUT", path: "/ondemand/pages/{ondemand_id}/regions", operationId: "set_vod_regions" },
  { method: "DELETE", path: "/ondemand/pages/{ondemand_id}/regions/{country}", operationId: "delete_vod_region" },
  { method: "GET", path: "/ondemand/pages/{ondemand_id}/regions/{country}", operationId: "get_vod_region" },
  { method: "PUT", path: "/ondemand/pages/{ondemand_id}/regions/{country}", operationId: "add_vod_region" },
  { method: "GET", path: "/ondemand/pages/{ondemand_id}/seasons", operationId: "get_vod_seasons" },
  { method: "GET", path: "/ondemand/pages/{ondemand_id}/seasons/{season_id}", operationId: "get_vod_season" },
  { method: "GET", path: "/ondemand/pages/{ondemand_id}/seasons/{season_id}/videos", operationId: "get_vod_season_videos" },
  { method: "GET", path: "/ondemand/pages/{ondemand_id}/videos", operationId: "get_vod_videos" },
  { method: "DELETE", path: "/ondemand/pages/{ondemand_id}/videos/{video_id}", operationId: "delete_video_from_vod" },
  { method: "GET", path: "/ondemand/pages/{ondemand_id}/videos/{video_id}", operationId: "get_vod_video" },
  { method: "PUT", path: "/ondemand/pages/{ondemand_id}/videos/{video_id}", operationId: "add_video_to_vod" },
  { method: "GET", path: "/ondemand/regions", operationId: "get_regions" },
  { method: "GET", path: "/ondemand/regions/{country}", operationId: "get_region" },
  { method: "GET", path: "/tags/{word}", operationId: "get_tag" },
  { method: "GET", path: "/tags/{word}/videos", operationId: "get_videos_with_tag" },
  { method: "DELETE", path: "/tokens", operationId: "delete_token" },
  { method: "GET", path: "/users", operationId: "search_users" },
  { method: "GET", path: "/users/{user_id}", operationId: "get_user" },
  { method: "PATCH", path: "/users/{user_id}", operationId: "edit_user" },
  { method: "GET", path: "/users/{user_id}/albums", operationId: "get_albums" },
  { method: "POST", path: "/users/{user_id}/albums", operationId: "create_album" },
  { method: "DELETE", path: "/users/{user_id}/albums/{album_id}", operationId: "delete_album" },
  { method: "GET", path: "/users/{user_id}/albums/{album_id}", operationId: "get_album" },
  { method: "PATCH", path: "/users/{user_id}/albums/{album_id}", operationId: "edit_album" },
  {
    method: "GET",
    path: "/users/{user_id}/albums/{album_id}/custom_thumbnails",
    operationId: "get_album_custom_thumbs",
  },
  {
    method: "POST",
    path: "/users/{user_id}/albums/{album_id}/custom_thumbnails",
    operationId: "create_album_custom_thumb",
  },
  {
    method: "DELETE",
    path: "/users/{user_id}/albums/{album_id}/custom_thumbnails/{thumbnail_id}",
    operationId: "delete_album_custom_thumbnail",
  },
  {
    method: "GET",
    path: "/users/{user_id}/albums/{album_id}/custom_thumbnails/{thumbnail_id}",
    operationId: "get_album_custom_thumbnail",
  },
  {
    method: "PATCH",
    path: "/users/{user_id}/albums/{album_id}/custom_thumbnails/{thumbnail_id}",
    operationId: "replace_album_custom_thumb",
  },
  { method: "GET", path: "/users/{user_id}/albums/{album_id}/logos", operationId: "get_album_logos" },
  { method: "POST", path: "/users/{user_id}/albums/{album_id}/logos", operationId: "create_album_logo" },
  { method: "DELETE", path: "/users/{user_id}/albums/{album_id}/logos/{logo_id}", operationId: "delete_album_logo" },
  { method: "GET", path: "/users/{user_id}/albums/{album_id}/logos/{logo_id}", operationId: "get_album_logo" },
  { method: "PATCH", path: "/users/{user_id}/albums/{album_id}/logos/{logo_id}", operationId: "replace_album_logo" },
  { method: "GET", path: "/users/{user_id}/albums/{album_id}/videos", operationId: "get_album_videos" },
  { method: "PUT", path: "/users/{user_id}/albums/{album_id}/videos", operationId: "replace_videos_in_album" },
  { method: "DELETE", path: "/users/{user_id}/albums/{album_id}/videos/{video_id}", operationId: "remove_video_from_album" },
  { method: "GET", path: "/users/{user_id}/albums/{album_id}/videos/{video_id}", operationId: "get_album_video" },
  { method: "PUT", path: "/users/{user_id}/albums/{album_id}/videos/{video_id}", operationId: "add_video_to_album" },
  {
    method: "POST",
    path: "/users/{user_id}/albums/{album_id}/videos/{video_id}/set_album_thumbnail",
    operationId: "set_video_as_album_thumbnail",
  },
  { method: "GET", path: "/users/{user_id}/appearances", operationId: "get_appearances" },
  { method: "GET", path: "/users/{user_id}/categories", operationId: "get_category_subscriptions" },
  { method: "DELETE", path: "/users/{user_id}/categories/{category}", operationId: "unsubscribe_from_category" },
  { method: "GET", path: "/users/{user_id}/categories/{category}", operationId: "check_if_user_subscribed_to_category" },
  { method: "PUT", path: "/users/{user_id}/categories/{category}", operationId: "subscribe_to_category" },
  { method: "GET", path: "/users/{user_id}/channels", operationId: "get_channel_subscriptions" },
  { method: "DELETE", path: "/users/{user_id}/channels/{channel_id}", operationId: "unsubscribe_from_channel" },
  { method: "GET", path: "/users/{user_id}/channels/{channel_id}", operationId: "check_if_user_subscribed_to_channel" },
  { method: "PUT", path: "/users/{user_id}/channels/{channel_id}", operationId: "subscribe_to_channel" },
  { method: "GET", path: "/users/{user_id}/customlogos", operationId: "get_custom_logos" },
  { method: "POST", path: "/users/{user_id}/customlogos", operationId: "create_custom_logo" },
  { method: "GET", path: "/users/{user_id}/customlogos/{logo_id}", operationId: "get_custom_logo" },
  { method: "GET", path: "/users/{user_id}/feed", operationId: "get_feed" },
  { method: "GET", path: "/users/{user_id}/followers", operationId: "get_followers" },
  { method: "GET", path: "/users/{user_id}/following", operationId: "get_user_following" },
  { method: "POST", path: "/users/{user_id}/following", operationId: "follow_users" },
  { method: "DELETE", path: "/users/{user_id}/following/{follow_user_id}", operationId: "unfollow_user" },
  { method: "GET", path: "/users/{user_id}/following/{follow_user_id}", operationId: "check_if_user_is_following" },
  { method: "PUT", path: "/users/{user_id}/following/{follow_user_id}", operationId: "follow_user" },
  { method: "GET", path: "/users/{user_id}/groups", operationId: "get_user_groups" },
  { method: "DELETE", path: "/users/{user_id}/groups/{group_id}", operationId: "leave_group" },
  { method: "GET", path: "/users/{user_id}/groups/{group_id}", operationId: "check_if_user_joined_group" },
  { method: "PUT", path: "/users/{user_id}/groups/{group_id}", operationId: "join_group" },
  { method: "GET", path: "/users/{user_id}/likes", operationId: "get_likes" },
  { method: "DELETE", path: "/users/{user_id}/likes/{video_id}", operationId: "unlike_video" },
  { method: "GET", path: "/users/{user_id}/likes/{video_id}", operationId: "check_if_user_liked_video" },
  { method: "PUT", path: "/users/{user_id}/likes/{video_id}", operationId: "like_video" },
  { method: "GET", path: "/users/{user_id}/ondemand/pages", operationId: "get_user_vods" },
  { method: "POST", path: "/users/{user_id}/ondemand/pages", operationId: "create_vod" },
  { method: "GET", path: "/users/{user_id}/ondemand/purchases", operationId: "check_if_vod_was_purchased" },
  { method: "GET", path: "/users/{user_id}/pictures", operationId: "get_pictures" },
  { method: "POST", path: "/users/{user_id}/pictures", operationId: "create_picture" },
  { method: "DELETE", path: "/users/{user_id}/pictures/{portraitset_id}", operationId: "delete_picture" },
  { method: "GET", path: "/users/{user_id}/pictures/{portraitset_id}", operationId: "get_picture" },
  { method: "PATCH", path: "/users/{user_id}/pictures/{portraitset_id}", operationId: "edit_picture" },
  { method: "GET", path: "/users/{user_id}/portfolios", operationId: "get_portfolios" },
  { method: "GET", path: "/users/{user_id}/portfolios/{portfolio_id}", operationId: "get_portfolio" },
  { method: "GET", path: "/users/{user_id}/portfolios/{portfolio_id}/videos", operationId: "get_portfolio_videos" },
  {
    method: "DELETE",
    path: "/users/{user_id}/portfolios/{portfolio_id}/videos/{video_id}",
    operationId: "delete_video_from_portfolio",
  },
  {
    method: "GET",
    path: "/users/{user_id}/portfolios/{portfolio_id}/videos/{video_id}",
    operationId: "get_portfolio_video",
  },
  {
    method: "PUT",
    path: "/users/{user_id}/portfolios/{portfolio_id}/videos/{video_id}",
    operationId: "add_video_to_portfolio",
  },
  { method: "GET", path: "/users/{user_id}/presets", operationId: "get_embed_presets" },
  { method: "GET", path: "/users/{user_id}/presets/{preset_id}", operationId: "get_embed_preset" },
  { method: "PATCH", path: "/users/{user_id}/presets/{preset_id}", operationId: "edit_embed_preset" },
  { method: "GET", path: "/users/{user_id}/presets/{preset_id}/videos", operationId: "get_embed_preset_videos" },
  { method: "GET", path: "/users/{user_id}/projects", operationId: "get_projects" },
  { method: "POST", path: "/users/{user_id}/projects", operationId: "create_project" },
  { method: "DELETE", path: "/users/{user_id}/projects/{project_id}", operationId: "delete_project" },
  { method: "GET", path: "/users/{user_id}/projects/{project_id}", operationId: "get_project" },
  { method: "PATCH", path: "/users/{user_id}/projects/{project_id}", operationId: "edit_project" },
  { method: "DELETE", path: "/users/{user_id}/projects/{project_id}/videos", operationId: "remove_videos_from_project" },
  { method: "GET", path: "/users/{user_id}/projects/{project_id}/videos", operationId: "get_project_videos" },
  { method: "PUT", path: "/users/{user_id}/projects/{project_id}/videos", operationId: "add_videos_to_project" },
  {
    method: "DELETE",
    path: "/users/{user_id}/projects/{project_id}/videos/{video_id}",
    operationId: "remove_video_from_project",
  },
  {
    method: "PUT",
    path: "/users/{user_id}/projects/{project_id}/videos/{video_id}",
    operationId: "add_video_to_project",
  },
  { method: "DELETE", path: "/users/{user_id}/uploads/{upload}", operationId: "complete_streaming_upload" },
  { method: "GET", path: "/users/{user_id}/uploads/{upload}", operationId: "get_upload_attempt" },
  { method: "GET", path: "/users/{user_id}/videos", operationId: "get_videos" },
  { method: "POST", path: "/users/{user_id}/videos", operationId: "upload_video" },
  { method: "GET", path: "/users/{user_id}/videos/{video_id}", operationId: "check_if_user_owns_video" },
  { method: "GET", path: "/users/{user_id}/watchlater", operationId: "get_watch_later_queue" },
  { method: "DELETE", path: "/users/{user_id}/watchlater/{video_id}", operationId: "delete_video_from_watch_later" },
  { method: "GET", path: "/users/{user_id}/watchlater/{video_id}", operationId: "check_watch_later_queue" },
  { method: "PUT", path: "/users/{user_id}/watchlater/{video_id}", operationId: "add_video_to_watch_later" },
  { method: "GET", path: "/videos", operationId: "search_videos" },
  { method: "DELETE", path: "/videos/{video_id}", operationId: "delete_video" },
  { method: "GET", path: "/videos/{video_id}", operationId: "get_video" },
  { method: "PATCH", path: "/videos/{video_id}", operationId: "edit_video" },
  { method: "GET", path: "/videos/{video_id}/available_channels", operationId: "get_available_video_channels" },
  { method: "GET", path: "/videos/{video_id}/categories", operationId: "get_video_categories" },
  { method: "PUT", path: "/videos/{video_id}/categories", operationId: "suggest_video_category" },
  { method: "GET", path: "/videos/{video_id}/comments", operationId: "get_comments" },
  { method: "POST", path: "/videos/{video_id}/comments", operationId: "create_comment" },
  { method: "DELETE", path: "/videos/{video_id}/comments/{comment_id}", operationId: "delete_comment" },
  { method: "GET", path: "/videos/{video_id}/comments/{comment_id}", operationId: "get_comment" },
  { method: "PATCH", path: "/videos/{video_id}/comments/{comment_id}", operationId: "edit_comment" },
  { method: "GET", path: "/videos/{video_id}/comments/{comment_id}/replies", operationId: "get_comment_replies" },
  { method: "POST", path: "/videos/{video_id}/comments/{comment_id}/replies", operationId: "create_comment_reply" },
  { method: "GET", path: "/videos/{video_id}/credits", operationId: "get_video_credits" },
  { method: "POST", path: "/videos/{video_id}/credits", operationId: "add_video_credit" },
  { method: "DELETE", path: "/videos/{video_id}/credits/{credit_id}", operationId: "delete_video_credit" },
  { method: "GET", path: "/videos/{video_id}/credits/{credit_id}", operationId: "get_video_credit" },
  { method: "PATCH", path: "/videos/{video_id}/credits/{credit_id}", operationId: "edit_video_credit" },
  { method: "GET", path: "/videos/{video_id}/likes", operationId: "get_video_likes" },
  { method: "GET", path: "/videos/{video_id}/pictures", operationId: "get_video_thumbnails" },
  { method: "POST", path: "/videos/{video_id}/pictures", operationId: "create_video_thumbnail" },
  { method: "DELETE", path: "/videos/{video_id}/pictures/{picture_id}", operationId: "delete_video_thumbnail" },
  { method: "GET", path: "/videos/{video_id}/pictures/{picture_id}", operationId: "get_video_thumbnail" },
  { method: "PATCH", path: "/videos/{video_id}/pictures/{picture_id}", operationId: "edit_video_thumbnail" },
  { method: "DELETE", path: "/videos/{video_id}/presets/{preset_id}", operationId: "delete_video_embed_preset" },
  { method: "GET", path: "/videos/{video_id}/presets/{preset_id}", operationId: "get_video_embed_preset" },
  { method: "PUT", path: "/videos/{video_id}/presets/{preset_id}", operationId: "add_video_embed_preset" },
  { method: "GET", path: "/videos/{video_id}/privacy/domains", operationId: "get_video_privacy_domains" },
  { method: "DELETE", path: "/videos/{video_id}/privacy/domains/{domain}", operationId: "delete_video_privacy_domain" },
  { method: "PUT", path: "/videos/{video_id}/privacy/domains/{domain}", operationId: "add_video_privacy_domain" },
  { method: "GET", path: "/videos/{video_id}/privacy/users", operationId: "get_video_privacy_users" },
  { method: "PUT", path: "/videos/{video_id}/privacy/users", operationId: "add_video_privacy_users" },
  { method: "DELETE", path: "/videos/{video_id}/privacy/users/{user_id}", operationId: "delete_video_privacy_user" },
  { method: "PUT", path: "/videos/{video_id}/privacy/users/{user_id}", operationId: "add_video_privacy_user" },
  { method: "GET", path: "/videos/{video_id}/tags", operationId: "get_video_tags" },
  { method: "PUT", path: "/videos/{video_id}/tags", operationId: "add_video_tags" },
  { method: "DELETE", path: "/videos/{video_id}/tags/{word}", operationId: "delete_video_tag" },
  { method: "GET", path: "/videos/{video_id}/tags/{word}", operationId: "check_video_for_tag" },
  { method: "PUT", path: "/videos/{video_id}/tags/{word}", operationId: "add_video_tag" },
  { method: "GET", path: "/videos/{video_id}/texttracks", operationId: "get_text_tracks" },
  { method: "POST", path: "/videos/{video_id}/texttracks", operationId: "create_text_track" },
  { method: "DELETE", path: "/videos/{video_id}/texttracks/{texttrack_id}", operationId: "delete_text_track" },
  { method: "GET", path: "/videos/{video_id}/texttracks/{texttrack_id}", operationId: "get_text_track" },
  { method: "PATCH", path: "/videos/{video_id}/texttracks/{texttrack_id}", operationId: "edit_text_track" },
  { method: "POST", path: "/videos/{video_id}/timelinethumbnails", operationId: "create_video_custom_logo" },
  {
    method: "GET",
    path: "/videos/{video_id}/timelinethumbnails/{thumbnail_id}",
    operationId: "get_video_custom_logo",
  },
  { method: "POST", path: "/videos/{video_id}/versions", operationId: "create_video_version" },
  { method: "GET", path: "/videos/{video_id}/videos", operationId: "get_related_videos" },
];
