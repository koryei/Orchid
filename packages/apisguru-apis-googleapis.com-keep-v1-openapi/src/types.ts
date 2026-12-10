/**
 * Domain types mirroring the Google Keep API v1 component schemas.
 * Declared structurally so the SDK stays zero-dependency.
 */

/** An attachment to a note. */
export interface Attachment {
  /** The MIME types (IANA media types) in which the attachment is available. */
  mimeType?: string[];
  /** The resource name of the attachment. */
  name?: string;
}

/** The block of text for a single text section or list item. */
export interface TextContent {
  /** The text of the note. */
  text?: string;
}

/** A single list item in a note's list. */
export interface ListItem {
  /** Whether this item has been checked off or not. */
  checked?: boolean;
  /** List items nested under this list item (one level of nesting). */
  childListItems?: ListItem[];
  /** The text of this item. */
  text?: TextContent;
}

/** The list of items for a single list note. */
export interface ListContent {
  /** The items in the list. */
  listItems?: ListItem[];
}

/** The content of the note. */
export interface Section {
  /** Used if this section's content is a list. */
  list?: ListContent;
  /** Used if this section's content is a block of text. */
  text?: TextContent;
}

/** Describes a single Google Family. */
export type Family = Record<string, unknown>;

/** Describes a single Group. */
export interface Group {
  /** The group email. */
  email?: string;
}

/** Describes a single user. */
export interface User {
  /** The user's email. */
  email?: string;
}

/** The role granted by a permission. */
export type PermissionRole = "ROLE_UNSPECIFIED" | "OWNER" | "WRITER";

/** A single permission on the note, associating a member with a role. */
export interface Permission {
  /** Whether this member has been deleted. */
  deleted?: boolean;
  /** The email associated with the member. */
  email?: string;
  /** The Google Family to which this role applies. */
  family?: Family;
  /** The group to which this role applies. */
  group?: Group;
  /** The resource name of the permission. */
  name?: string;
  /** The role granted by this permission. */
  role?: PermissionRole;
  /** The user to whom this role applies. */
  user?: User;
}

/** A single note. */
export interface Note {
  /** The attachments attached to this note. */
  attachments?: Attachment[];
  /** The body of the note. */
  body?: Section;
  /** When this note was created. */
  createTime?: string;
  /** The resource name of this note. */
  name?: string;
  /** The list of permissions set on the note. */
  permissions?: Permission[];
  /** The title of the note. */
  title?: string;
  /** When this note was trashed. */
  trashTime?: string;
  /** `true` if this note has been trashed. */
  trashed?: boolean;
  /** When this note was last modified. */
  updateTime?: string;
}

/** The response when listing a page of notes. */
export interface ListNotesResponse {
  /** Next page's `page_token` field. */
  nextPageToken?: string;
  /** A page of notes. */
  notes?: Note[];
}

/** The request to add a single permission on the note. */
export interface CreatePermissionRequest {
  /** The parent note where this permission will be created. */
  parent?: string;
  /** The permission to create. */
  permission?: Permission;
}

/** The request to add one or more permissions on the note. */
export interface BatchCreatePermissionsRequest {
  /** The request message specifying the resources to create. */
  requests?: CreatePermissionRequest[];
}

/** The response for creating permissions on a note. */
export interface BatchCreatePermissionsResponse {
  /** Permissions created. */
  permissions?: Permission[];
}

/** The request to remove one or more permissions from a note. */
export interface BatchDeletePermissionsRequest {
  /** The names of the permissions to delete. */
  names?: string[];
}

/** A generic empty message. */
export type Empty = Record<string, never>;

/**
 * Common Google API system query parameters accepted by every operation.
 * See `components/parameters` in the OpenAPI document.
 */
export interface SystemQueryParams {
  /** V1 error format. */
  "$.xgafv"?: "1" | "2";
  /** OAuth access token. */
  access_token?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key identifying your project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauth_token?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Opaque quota identifier for server-side applications. */
  quotaUser?: string;
  /** Upload protocol for media. */
  upload_protocol?: string;
  /** Legacy upload protocol for media. */
  uploadType?: string;
}

/** Query parameters accepted by `keep.notes.list`. */
export interface ListNotesParams extends SystemQueryParams {
  /** Filter for list results (AIP-160 syntax). */
  filter?: string;
  /** The maximum number of results to return. */
  pageSize?: number;
  /** The previous page's `next_page_token` field. */
  pageToken?: string;
}

/** Query parameters accepted by `keep.notes.get`. */
export interface GetNoteParams extends SystemQueryParams {
  /** The IANA MIME type format requested when downloading attachment media. */
  mimeType?: string;
}
