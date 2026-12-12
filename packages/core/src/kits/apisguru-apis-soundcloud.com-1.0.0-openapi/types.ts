/**
 * Domain and transport types shared by the SoundCloud SDK and its MCP server.
 *
 * The interfaces mirror the public SoundCloud API resources. Every field is
 * optional because the API omits fields per resource and per access level.
 */

/** One OpenAPI operation exposed by the SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Range filter serialised as a `deepObject` query parameter. */
export interface RangeFilter {
  from?: string | number;
  to?: string | number;
}

/** Value accepted as a query-string parameter. */
export type QueryValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly (string | number | boolean)[]
  | RangeFilter;

/** SoundCloud error envelope. */
export interface SoundCloudErrorBody {
  code?: number;
  message?: string;
  link?: string;
  status?: string;
  error?: string | null;
  errors?: unknown[];
  spam_warning_urn?: string;
}

/** Minimal SoundCloud user representation embedded in other resources. */
export interface MetaUser {
  id?: number;
  kind?: string;
  username?: string;
  permalink?: string;
  permalink_url?: string;
  avatar_url?: string;
  uri?: string;
  created_at?: string;
  last_modified?: string;
}

/** Subscription attached to a user account. */
export interface Subscription {
  product?: { id?: string; name?: string };
  recurring?: boolean;
}

/** SoundCloud user object. */
export interface User extends MetaUser {
  full_name?: string;
  first_name?: string;
  last_name?: string;
  city?: string;
  country?: string;
  description?: string;
  discogs_name?: string;
  myspace_name?: string;
  followers_count?: number;
  followings_count?: number;
  track_count?: number;
  playlist_count?: number;
  public_favorites_count?: number;
  reposts_count?: number;
  plan?: string;
  website?: string;
  website_title?: string;
  locale?: string;
  primary_email_confirmed?: boolean;
  private_playlists_count?: number;
  private_tracks_count?: number;
  upload_seconds_left?: number;
  quota?: { unlimited_upload_quota?: boolean; upload_seconds_left?: number; upload_seconds_used?: number };
  subscriptions?: Subscription[];
}

/** SoundCloud track object. */
export interface Track {
  id?: number;
  kind?: string;
  title?: string;
  uri?: string;
  permalink_url?: string;
  artwork_url?: string;
  waveform_url?: string;
  stream_url?: string;
  download_url?: string;
  secret_uri?: string;
  description?: string;
  genre?: string;
  tag_list?: string;
  license?: string;
  label_name?: string;
  isrc?: string;
  key_signature?: string;
  bpm?: number;
  duration?: number;
  comment_count?: number;
  commentable?: boolean;
  created_at?: string;
  download_count?: number;
  downloadable?: string;
  embeddable_by?: string;
  favoritings_count?: number;
  playback_count?: number;
  reposts_count?: number;
  sharing?: string;
  streamable?: boolean;
  user_favorite?: boolean;
  user_playback_count?: number;
  purchase_title?: string;
  purchase_url?: string;
  release?: string;
  release_day?: number;
  release_month?: number;
  release_year?: number;
  available_country_codes?: string;
  access?: "playable" | "preview" | "blocked" | null;
  user?: MetaUser;
}

/** SoundCloud playlist (set) object. */
export interface Playlist {
  id?: number;
  kind?: string;
  title?: string;
  uri?: string;
  permalink?: string;
  permalink_url?: string;
  tracks_uri?: string | null;
  artwork_url?: string;
  description?: string;
  genre?: string;
  tag_list?: string;
  tags?: string | null;
  license?: string;
  label?: MetaUser;
  label_id?: number;
  label_name?: string;
  created_at?: string;
  last_modified?: string;
  duration?: number;
  downloadable?: boolean;
  ean?: string;
  embeddable_by?: string;
  likes_count?: number;
  playlist_type?: string;
  purchase_title?: string;
  purchase_url?: string;
  release?: string;
  release_day?: number;
  release_month?: number;
  release_year?: number;
  sharing?: string;
  streamable?: boolean;
  track_count?: number;
  type?: string;
  user?: MetaUser;
  user_id?: number;
  tracks?: Track[];
}

/** SoundCloud comment object. */
export interface Comment {
  id?: number;
  kind?: string;
  body?: string;
  created_at?: string;
  timestamp?: string | number;
  track_id?: number;
  user_id?: number;
  uri?: string;
  user?: MetaUser & { followers_count?: number; followings_count?: number; reposts_count?: number };
}

/** SoundCloud connection object. */
export interface Connection {
  id?: number;
  kind?: string;
  created_at?: string;
  display_name?: string;
  service?: string;
  type?: string;
  uri?: string;
  post_favorite?: boolean;
  post_publish?: boolean;
}

/** Web profile link attached to a user. */
export interface WebProfile {
  id?: number;
  kind?: string;
  created_at?: string;
  service?: string;
  title?: string;
  url?: string;
  username?: string;
}

/** Streamable URLs of a track. */
export interface Streams {
  hls_mp3_128_url?: string;
  hls_opus_64_url?: string;
  http_mp3_128_url?: string;
  preview_mp3_128_url?: string;
}

/** User activity entry. */
export interface Activity {
  created_at?: string;
  origin?: Track | Playlist;
  type?: string;
}

/** Paginated SoundCloud collection envelope. */
export interface Collection<T> {
  collection?: T[];
  next_href?: string;
  future_href?: string;
}

/** OAuth2 access token response. */
export interface OAuthToken {
  access_token?: string;
  expires_in?: number;
  refresh_token?: string;
  scope?: string;
  token_type?: string;
}

/** Form payload accepted by `POST /oauth2/token`. */
export interface OAuthTokenRequest {
  grant_type: "authorization_code" | "refresh_token" | "client_credentials" | "password";
  client_id: string;
  client_secret: string;
  code?: string;
  redirect_uri?: string;
  refresh_token?: string;
  username?: string;
  password?: string;
}

/** Playlist body accepted by create/update playlist operations. */
export interface PlaylistPayload {
  playlist?: {
    title?: string;
    description?: string;
    sharing?: "public" | "private";
    tracks?: { id: string | number }[];
  };
}

/** Track metadata body accepted by `PUT /tracks/{track_id}`. */
export interface TrackMetadataPayload {
  track?: {
    title?: string;
    description?: string;
    genre?: string;
    tag_list?: string;
    license?: string;
    permalink?: string;
    purchase_url?: string;
    release?: string;
    release_date?: string;
    sharing?: "public" | "private";
    streamable?: boolean;
    downloadable?: boolean;
    commentable?: boolean;
    embeddable_by?: "all" | "me" | "none";
    isrc?: string;
    label_name?: string;
  };
}

/** Track upload body accepted by `POST /tracks` (multipart form fields). */
export type TrackUploadPayload = Record<string, string | number | boolean | Blob | null | undefined>;

/** Comment body accepted by `POST /tracks/{track_id}/comments`. */
export interface CommentPayload {
  comment: { body: string; timestamp?: string | number };
}

/** Common pagination / access query parameters. */
export interface QueryParams {
  access?: string | readonly string[];
  limit?: number;
  offset?: number;
  linked_partitioning?: boolean;
  secret_token?: string;
  q?: string;
  ids?: string;
  genres?: string;
  tags?: string;
  bpm?: RangeFilter;
  duration?: RangeFilter;
  created_at?: RangeFilter;
  url?: string;
  client_id?: string;
  redirect_uri?: string;
  response_type?: "code" | "token" | "code_and_token";
  scope?: string;
  state?: string;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for the SoundCloud client. */
export interface ClientOptions {
  /** API root, defaults to `https://api.soundcloud.com`. */
  baseUrl?: string;
  /** OAuth client id sent as `client_id` when an operation needs it. */
  clientId?: string;
  /** OAuth access token sent as `Authorization: OAuth <token>`. */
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
