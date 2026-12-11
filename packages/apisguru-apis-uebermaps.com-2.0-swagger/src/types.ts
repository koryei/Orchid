/**
 * Public types of the uebermaps API v2 SDK
 * (`apisguru-apis-uebermaps.com-2.0-swagger`). Re-exported by `client.ts`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters substituted into an endpoint template. */
export type PathParams = Readonly<Record<string, string | number>>;

/** Query string parameters of one call. */
export type Query = Readonly<Record<string, QueryValue>>;

/** Per-call options shared by every SDK method. */
export interface Call<Body = unknown> {
  readonly path?: PathParams;
  readonly query?: Query;
  readonly body?: Body;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
}

/** Constructor options for the SDK client. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Authentication token sent as `Authorization: Token token=<token>`. */
  authToken?: string;
  /**
   * Supplies a fresh authentication token on demand. Concurrent requests share
   * a single in-flight refresh (single-flight mutex), so a token refresh can
   * never race with itself and hand out a stale token.
   */
  tokenProvider?: () => Promise<string> | string;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Map visibility setting. */
export type Visibility = "public" | "link" | "private";

/** Spot moderation status. */
export type SpotStatus = "approved" | "unapproved";

/** Collaborator permission group. */
export type CollaboratorGroup = "admin" | "editor";

/** Relation of the current user to a map. */
export type AccessGroup = "visitor" | "editor" | "admin";

/** Supported spot ordering. */
export type SpotOrder =
  | "created_at_asc"
  | "created_at_desc"
  | "updated_at_asc"
  | "updated_at_desc"
  | "title_asc"
  | "title_desc";

/** Map counter block. */
export interface MapCounts {
  readonly attachments?: number;
  readonly comments?: number;
  readonly impressions?: number;
  readonly respots?: number;
  readonly spots?: number;
  readonly subscriptions?: number;
}

/** Spot counter block. */
export interface SpotCounts {
  readonly attachments?: number;
  readonly comments?: number;
  readonly respot?: number;
}

/** Event counter block. */
export interface EventCounts {
  readonly attachments?: number;
  readonly comments?: number;
}

/** Per-map permission settings. */
export interface MapSettings {
  readonly editor_access?: string;
  readonly respotting_to_this_map?: boolean;
  readonly visitor_access?: string;
}

/** Relation of the authenticated user to a map. */
export interface MapRelation {
  readonly access?: string;
  readonly access_group?: AccessGroup;
  readonly subscribed?: boolean;
}

/** User counter block. */
export interface UserCounts {
  readonly maps?: number;
}

/** Public user profile. */
export interface User {
  readonly about?: string;
  readonly counts?: UserCounts;
  readonly header_picture?: string;
  readonly id?: number;
  readonly location?: string;
  readonly name?: string;
  readonly picture_url?: string;
  readonly screen_name?: string;
  readonly url?: string;
}

/** User profile returned by the authentication endpoint. */
export interface UserFullProfile extends User {
  readonly auth_token?: string;
  readonly language?: string;
  readonly time_zone?: string;
}

/** Map resource. */
export interface MapResource {
  readonly counts?: MapCounts;
  readonly created_at?: string;
  readonly description?: string;
  readonly id?: number;
  readonly map_settings?: MapSettings;
  readonly owner_id?: number;
  readonly picture_url?: string;
  readonly title?: string;
  readonly updated_at?: string;
  readonly visibility?: Visibility;
}

/** Map resource including the relation of the current user. */
export interface MapWithRelation extends MapResource {
  readonly relation?: MapRelation;
}

/** Map resource including a secret access token. */
export interface MapWithAuthToken {
  readonly counts?: MapCounts;
  readonly created_at?: string;
  readonly description?: string;
  readonly id?: number;
  readonly owner_id?: number;
  readonly picture_url?: string;
  readonly title?: string;
  readonly token?: string;
  readonly updated_at?: string;
  readonly visibility?: Visibility;
}

/** Spot resource. */
export interface Spot {
  readonly counts?: SpotCounts;
  readonly created_at?: string;
  readonly description?: string;
  readonly id?: number;
  readonly lat?: number;
  readonly lon?: number;
  readonly map_id?: number;
  readonly picture_url?: string;
  readonly status?: SpotStatus;
  readonly time_zone?: string;
  readonly title?: string;
  readonly updated_at?: string;
  readonly user?: User;
}

/** Event resource. */
export interface Event {
  readonly counts?: EventCounts;
  readonly created_at?: string;
  readonly description?: string;
  readonly ends_at?: string;
  readonly id?: number;
  readonly lat?: number;
  readonly lon?: number;
  readonly owner_id?: number;
  readonly picture_url?: string;
  readonly spot?: Spot;
  readonly starts_at?: string;
  readonly time_zone?: string;
  readonly title?: string;
  readonly updated_at?: string;
  readonly user?: User;
}

/** Comment resource. */
export interface Comment {
  readonly body?: string;
  readonly created_at?: string;
  readonly id?: number;
  readonly status?: SpotStatus;
  readonly updated_at?: string;
  readonly user?: User;
}

/** Attachment resource. */
export interface Attachment {
  readonly attachable_id?: number;
  readonly attachable_type?: string;
  readonly created_at?: string;
  readonly description?: string;
  readonly file_url?: string;
  readonly id?: number;
  readonly map_id?: number;
  readonly sizes?: Readonly<Record<string, { readonly w?: number; readonly h?: number }>>;
  readonly spot?: Spot;
  readonly status?: SpotStatus;
  readonly user?: User;
}

/** Map collaborator resource. */
export interface Collaborator {
  readonly created_at?: string;
  readonly group?: CollaboratorGroup;
  readonly id?: number;
  readonly is_admin?: boolean;
  readonly map?: MapResource;
  readonly map_id?: number;
  readonly updated_at?: string;
  readonly user?: User;
  readonly user_id?: number;
}

/** Collaborator invitation resource. */
export interface CollaboratorInvitation {
  readonly accepted?: boolean;
  readonly created_at?: string;
  readonly email?: string;
  readonly group?: CollaboratorGroup;
  readonly id?: number;
  readonly invited_by_user?: User;
  readonly map?: MapResource;
  readonly sent?: boolean;
  readonly updated_at?: string;
  readonly user?: User;
}

/** Respot resource. */
export interface Respot {
  readonly created_at?: string;
  readonly id?: number;
  readonly map?: MapResource;
  readonly map_id?: number;
  readonly spot?: Spot;
  readonly updated_at?: string;
  readonly user?: User;
}

/** Subscription resource. */
export interface Subscription {
  readonly created_at?: string;
  readonly id?: number;
  readonly map?: MapResource;
  readonly updated_at?: string;
  readonly user?: User;
  readonly user_id?: number;
}

/** Editable user attributes. */
export interface UserEditable {
  readonly about?: string;
  readonly header?: string;
  readonly language?: string;
  readonly location?: string;
  readonly name?: string;
  readonly picture?: string;
  readonly screen_name?: string;
  readonly time_zone?: string;
  readonly url?: string;
}

/** Sign-in credentials. */
export interface UserAuthentication {
  readonly email: string;
  readonly password: string;
}

/** Editable map attributes. */
export interface MapEditable {
  readonly description?: string;
  readonly map_settings?: MapSettings;
  readonly picture?: string;
  readonly title?: string;
  readonly visibility?: Visibility;
}

/** Editable spot attributes. */
export interface SpotEditable {
  readonly description?: string;
  readonly lat?: number;
  readonly lon?: number;
  readonly picture?: string;
  readonly time_zone?: string;
  readonly title?: string;
}

/** Editable comment attributes. */
export interface CommentEditable {
  readonly body?: string;
}

/** Editable collaborator attributes. */
export interface CollaboratorEditable {
  readonly group?: CollaboratorGroup;
}

/** Editable event attributes. */
export interface EventEditable {
  readonly description?: string;
  readonly ends_at?: string;
  readonly lat?: number;
  readonly lon?: number;
  readonly picture?: string;
  readonly starts_at?: string;
  readonly time_zone?: string;
  readonly title?: string;
  readonly user_id?: number;
}

/** Collaborator invitation payload. */
export interface CollaboratorInvitationCreate {
  readonly emails?: string;
  readonly is_admin?: boolean;
  readonly map_id?: number;
  readonly user_ids?: string;
}

/** Query filters of the event listings. */
export interface EventFilters {
  readonly timeframe_start?: string;
  readonly timeframe_end?: string;
  readonly bounds?: string;
}

/** Query filters of the map search. */
export interface GeoSearch {
  readonly q?: string;
  readonly d?: number;
  readonly lat?: number;
  readonly lon?: number;
}

/** Query filters of the spot listings. */
export interface SpotFilters {
  readonly order?: SpotOrder;
}

/** Query filters of the subscription listing. */
export interface SubscriptionFilters {
  readonly user_id?: number;
  readonly map_id?: number;
}
