/** Resource models returned by the Blogger API v3. */
import type {
  BlogStatus,
  CommentStatus,
  PageStatus,
  PostStatus,
  ReaderComments,
  ViewType,
} from "./enums";

/** Author of a blog resource. */
export interface Author {
  displayName?: string;
  id?: string;
  url?: string;
  image?: { url?: string };
}

/** Blog locale settings. */
export interface Locale {
  country?: string;
  language?: string;
  variant?: string;
}

/** Container of the posts of a blog. */
export interface PostsContainer {
  items?: Post[];
  selfLink?: string;
  totalItems?: number;
}

/** Container of the pages of a blog. */
export interface PagesContainer {
  selfLink?: string;
  totalItems?: number;
}

/** A Blogger blog resource. */
export interface Blog {
  customMetaData?: string;
  description?: string;
  id?: string;
  kind?: string;
  locale?: Locale;
  name?: string;
  pages?: PagesContainer;
  posts?: PostsContainer;
  published?: string;
  selfLink?: string;
  status?: BlogStatus;
  updated?: string;
  url?: string;
}

/** Per-user information about a blog. */
export interface BlogPerUserInfo {
  blogId?: string;
  hasAdminAccess?: boolean;
  kind?: string;
  photosAlbumKey?: string;
  role?: ViewType;
  userId?: string;
}

/** A blog paired with per-user information. */
export interface BlogUserInfo {
  blog?: Blog;
  blog_user_info?: BlogPerUserInfo;
  kind?: string;
}

/** A list of blogs. */
export interface BlogList {
  blogUserInfos?: BlogUserInfo[];
  items?: Blog[];
  kind?: string;
}

/** A Blogger comment resource. */
export interface Comment {
  author?: Author;
  blog?: { id?: string };
  content?: string;
  id?: string;
  inReplyTo?: { id?: string };
  kind?: string;
  post?: { id?: string };
  published?: string;
  selfLink?: string;
  status?: CommentStatus;
  updated?: string;
}

/** A list of comments. */
export interface CommentList {
  etag?: string;
  items?: Comment[];
  kind?: string;
  nextPageToken?: string;
  prevPageToken?: string;
}

/** A Blogger page resource. */
export interface Page {
  author?: Author;
  blog?: { id?: string };
  content?: string;
  etag?: string;
  id?: string;
  kind?: string;
  published?: string;
  selfLink?: string;
  status?: PageStatus;
  title?: string;
  trashed?: string;
  updated?: string;
  url?: string;
}

/** A list of pages. */
export interface PageList {
  etag?: string;
  items?: Page[];
  kind?: string;
  nextPageToken?: string;
}

/** Page-view counters of a blog. */
export interface Pageviews {
  blogId?: string;
  counts?: { count?: string; timeRange?: "ALL_TIME" | "THIRTY_DAYS" | "SEVEN_DAYS" }[];
  kind?: string;
}

/** A Blogger post resource. */
export interface Post {
  author?: Author;
  blog?: { id?: string };
  content?: string;
  customMetaData?: string;
  etag?: string;
  id?: string;
  images?: { url?: string }[];
  kind?: string;
  labels?: string[];
  location?: { lat?: number; lng?: number; name?: string; span?: string };
  published?: string;
  readerComments?: ReaderComments;
  replies?: { items?: Comment[]; selfLink?: string; totalItems?: string };
  selfLink?: string;
  status?: PostStatus;
  title?: string;
  titleLink?: string;
  trashed?: string;
  updated?: string;
  url?: string;
}

/** A list of posts. */
export interface PostList {
  etag?: string;
  items?: Post[];
  kind?: string;
  nextPageToken?: string;
  prevPageToken?: string;
}

/** Per-user information about a post. */
export interface PostPerUserInfo {
  blogId?: string;
  hasEditAccess?: boolean;
  kind?: string;
  postId?: string;
  userId?: string;
}

/** A post paired with per-user information. */
export interface PostUserInfo {
  kind?: string;
  post?: Post;
  post_user_info?: PostPerUserInfo;
}

/** A list of posts paired with per-user information. */
export interface PostUserInfosList {
  items?: PostUserInfo[];
  kind?: string;
  nextPageToken?: string;
}

/** A Blogger user resource. */
export interface User {
  about?: string;
  blogs?: { selfLink?: string };
  created?: string;
  displayName?: string;
  id?: string;
  kind?: string;
  locale?: Locale;
  selfLink?: string;
  url?: string;
}
