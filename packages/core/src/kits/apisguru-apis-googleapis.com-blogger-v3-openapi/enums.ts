/** Literal unions of the Blogger API v3. */

/** Visibility scope of a blog resource. */
export type ViewType = "VIEW_TYPE_UNSPECIFIED" | "READER" | "AUTHOR" | "ADMIN";

/** Status of a blog. */
export type BlogStatus = "LIVE" | "DELETED";

/** Status of a post. */
export type PostStatus = "LIVE" | "DRAFT" | "SCHEDULED" | "SOFT_TRASHED";

/** Status of a page. */
export type PageStatus = "LIVE" | "DRAFT" | "SOFT_TRASHED";

/** Status of a comment. */
export type CommentStatus = "LIVE" | "EMPTIED" | "PENDING" | "SPAM";

/** Ordering of a post collection. */
export type OrderBy = "ORDER_BY_UNSPECIFIED" | "PUBLISHED" | "UPDATED";

/** Sort direction applied to a post list. */
export type SortOption = "SORT_OPTION_UNSPECIFIED" | "DESCENDING" | "ASCENDING";

/** Time range of a page-view report. */
export type PageViewRange = "all" | "30DAYS" | "7DAYS";

/** Data format of the response. */
export type AltFormat = "json" | "media" | "proto";

/** Google error format. */
export type Xgafv = "1" | "2";

/** Reader comment setting of a post. */
export type ReaderComments = "ALLOW" | "DONT_ALLOW_SHOW_EXISTING" | "DONT_ALLOW_HIDE_EXISTING";
