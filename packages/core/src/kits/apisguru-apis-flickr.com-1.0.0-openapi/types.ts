/** Payload and parameter types of the Flickr SDK. */

/** One OpenAPI operation exposed by the SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Constructor options for the Flickr client. */
export interface ClientOptions {
  baseUrl?: string;
  apiKey?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
}

/** Wrapper used by Flickr for attributes carrying their value in `_content`. */
export interface ContentWrapper {
  readonly _content?: string;
}

/** A Flickr context photo (previous/next navigation). */
export interface ContextPhoto {
  readonly id?: string;
  readonly owner?: string;
  readonly secret?: string;
  readonly server?: string;
  readonly farm?: string;
  readonly title?: string;
  readonly url?: string;
  readonly thumb?: string;
  readonly media?: string;
  readonly license?: number;
  readonly is_faved?: boolean;
  readonly safe?: boolean;
}

/** A tag attached to a photo. */
export interface PhotoTag {
  readonly id?: string;
  readonly author?: string;
  readonly authorname?: string;
  readonly raw?: string;
  readonly machine_tag?: boolean;
  readonly _content?: string;
}

/** A photo URL entry. */
export interface UrlEntry {
  readonly type?: string;
  readonly _content?: string;
}

/** A photo returned by the Flickr REST API. */
export interface Photo {
  readonly id?: string;
  readonly owner?: { readonly nsid?: string; readonly username?: string; readonly realname?: string };
  readonly secret?: string;
  readonly server?: string;
  readonly farm?: string;
  readonly title?: ContentWrapper;
  readonly description?: ContentWrapper;
  readonly ispublic?: boolean;
  readonly isfriend?: boolean;
  readonly isfamily?: boolean;
  readonly license?: string;
  readonly media?: string;
  readonly rotation?: string;
  readonly views?: string;
  readonly dateuploaded?: string;
  readonly tags?: { readonly tag?: readonly PhotoTag[] };
  readonly urls?: { readonly url?: readonly UrlEntry[] };
}

/** An album (photoset) returned by `flickr.photosets.getList`. */
export interface Album {
  readonly id?: string;
  readonly primary?: string;
  readonly secret?: string;
  readonly server?: string;
  readonly farm?: string;
  readonly photos?: number;
  readonly videos?: number;
  readonly title?: string;
  readonly description?: string;
  readonly count_views?: number;
  readonly count_comments?: number;
  readonly can_comment?: boolean;
  readonly date_create?: number;
  readonly date_update?: number;
}

/** A downloadable size of a photo. */
export interface Size {
  readonly label?: string;
  readonly width?: number;
  readonly height?: number;
  readonly source?: string;
  readonly url?: string;
  readonly media?: string;
}

/** A license entry returned by `flickr.photos.licenses.getInfo`. */
export interface License {
  readonly id?: number;
  readonly name?: string;
  readonly url?: string;
}

/** A group discussion topic. */
export interface Topic {
  readonly id?: string;
  readonly subject?: string;
  readonly message?: ContentWrapper;
  readonly author?: string;
  readonly authorname?: string;
  readonly author_is_deleted?: boolean;
  readonly author_path_alias?: string;
  readonly role?: string;
  readonly iconfarm?: string;
  readonly iconserver?: string;
  readonly count_replies?: number;
  readonly can_edit?: boolean;
  readonly can_delete?: boolean;
  readonly can_reply?: boolean;
  readonly is_pro?: boolean;
  readonly is_locked?: boolean;
  readonly is_sticky?: boolean;
  readonly datecreate?: string;
  readonly datelastpost?: string;
  readonly lastedit?: string;
  readonly last_reply?: string;
}

/** A reply inside a group discussion topic. */
export interface TopicReply {
  readonly id?: string;
  readonly message?: ContentWrapper;
  readonly author?: string;
  readonly authorname?: string;
  readonly author_is_deleted?: boolean;
  readonly author_path_alias?: string;
  readonly can_edit?: boolean;
  readonly can_delete?: boolean;
  readonly is_pro?: boolean;
  readonly iconfarm?: string;
  readonly iconserver?: string;
  readonly datecreate?: string;
  readonly lastedit?: string;
}

/** A Flickr group. */
export interface Group {
  readonly id?: string;
  readonly iconserver?: string;
  readonly iconfarm?: string;
  readonly lang?: string;
  readonly ispoolmoderated?: boolean;
  readonly name?: ContentWrapper;
  readonly description?: ContentWrapper;
  readonly rules?: ContentWrapper;
  readonly members?: ContentWrapper;
  readonly privacy?: ContentWrapper;
  readonly pool_count?: ContentWrapper;
  readonly topic_count?: ContentWrapper;
  readonly path_alias?: string;
  readonly is_admin?: boolean;
  readonly is_member?: boolean;
  readonly is_moderator?: boolean;
  readonly pool_rows?: number;
}

/** A Flickr person (user profile). */
export interface Person {
  readonly id?: string;
  readonly nsid?: string;
  readonly username?: ContentWrapper;
  readonly realname?: ContentWrapper;
  readonly location?: ContentWrapper;
  readonly description?: ContentWrapper;
  readonly photosurl?: ContentWrapper;
  readonly profileurl?: ContentWrapper;
  readonly mobileurl?: ContentWrapper;
  readonly photos?: {
    readonly count?: ContentWrapper;
    readonly views?: ContentWrapper;
    readonly firstdate?: ContentWrapper;
    readonly firstdatetaken?: ContentWrapper;
  };
  readonly ispro?: boolean;
  readonly is_ad_free?: boolean;
  readonly has_stats?: boolean;
  readonly can_buy_pro?: boolean;
  readonly expire?: boolean;
  readonly iconfarm?: string;
  readonly iconserver?: string;
  readonly path_alias?: string;
  readonly user_secret?: string;
  readonly yintl?: string;
  readonly timezone?: { readonly label?: string; readonly offset?: string; readonly timezone_id?: string };
}
