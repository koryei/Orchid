/**
 * Zero-dependency TypeScript SDK for the Google Drive API v3
 * (`apisguru-apis-googleapis.com-drive-v3-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/about", operationId: "drive.about.get" },
  { method: "GET", path: "/apps", operationId: "drive.apps.list" },
  { method: "GET", path: "/apps/{appId}", operationId: "drive.apps.get" },
  { method: "GET", path: "/changes", operationId: "drive.changes.list" },
  { method: "GET", path: "/changes/startPageToken", operationId: "drive.changes.getStartPageToken" },
  { method: "POST", path: "/changes/watch", operationId: "drive.changes.watch" },
  { method: "POST", path: "/channels/stop", operationId: "drive.channels.stop" },
  { method: "GET", path: "/drives", operationId: "drive.drives.list" },
  { method: "POST", path: "/drives", operationId: "drive.drives.create" },
  { method: "DELETE", path: "/drives/{driveId}", operationId: "drive.drives.delete" },
  { method: "GET", path: "/drives/{driveId}", operationId: "drive.drives.get" },
  { method: "PATCH", path: "/drives/{driveId}", operationId: "drive.drives.update" },
  { method: "POST", path: "/drives/{driveId}/hide", operationId: "drive.drives.hide" },
  { method: "POST", path: "/drives/{driveId}/unhide", operationId: "drive.drives.unhide" },
  { method: "GET", path: "/files", operationId: "drive.files.list" },
  { method: "POST", path: "/files", operationId: "drive.files.create" },
  { method: "GET", path: "/files/generateIds", operationId: "drive.files.generateIds" },
  { method: "DELETE", path: "/files/trash", operationId: "drive.files.emptyTrash" },
  { method: "DELETE", path: "/files/{fileId}", operationId: "drive.files.delete" },
  { method: "GET", path: "/files/{fileId}", operationId: "drive.files.get" },
  { method: "PATCH", path: "/files/{fileId}", operationId: "drive.files.update" },
  { method: "GET", path: "/files/{fileId}/comments", operationId: "drive.comments.list" },
  { method: "POST", path: "/files/{fileId}/comments", operationId: "drive.comments.create" },
  { method: "DELETE", path: "/files/{fileId}/comments/{commentId}", operationId: "drive.comments.delete" },
  { method: "GET", path: "/files/{fileId}/comments/{commentId}", operationId: "drive.comments.get" },
  { method: "PATCH", path: "/files/{fileId}/comments/{commentId}", operationId: "drive.comments.update" },
  { method: "GET", path: "/files/{fileId}/comments/{commentId}/replies", operationId: "drive.replies.list" },
  { method: "POST", path: "/files/{fileId}/comments/{commentId}/replies", operationId: "drive.replies.create" },
  {
    method: "DELETE",
    path: "/files/{fileId}/comments/{commentId}/replies/{replyId}",
    operationId: "drive.replies.delete",
  },
  {
    method: "GET",
    path: "/files/{fileId}/comments/{commentId}/replies/{replyId}",
    operationId: "drive.replies.get",
  },
  {
    method: "PATCH",
    path: "/files/{fileId}/comments/{commentId}/replies/{replyId}",
    operationId: "drive.replies.update",
  },
  { method: "POST", path: "/files/{fileId}/copy", operationId: "drive.files.copy" },
  { method: "GET", path: "/files/{fileId}/export", operationId: "drive.files.export" },
  { method: "GET", path: "/files/{fileId}/listLabels", operationId: "drive.files.listLabels" },
  { method: "POST", path: "/files/{fileId}/modifyLabels", operationId: "drive.files.modifyLabels" },
  { method: "GET", path: "/files/{fileId}/permissions", operationId: "drive.permissions.list" },
  { method: "POST", path: "/files/{fileId}/permissions", operationId: "drive.permissions.create" },
  { method: "DELETE", path: "/files/{fileId}/permissions/{permissionId}", operationId: "drive.permissions.delete" },
  { method: "GET", path: "/files/{fileId}/permissions/{permissionId}", operationId: "drive.permissions.get" },
  { method: "PATCH", path: "/files/{fileId}/permissions/{permissionId}", operationId: "drive.permissions.update" },
  { method: "GET", path: "/files/{fileId}/revisions", operationId: "drive.revisions.list" },
  { method: "DELETE", path: "/files/{fileId}/revisions/{revisionId}", operationId: "drive.revisions.delete" },
  { method: "GET", path: "/files/{fileId}/revisions/{revisionId}", operationId: "drive.revisions.get" },
  { method: "PATCH", path: "/files/{fileId}/revisions/{revisionId}", operationId: "drive.revisions.update" },
  { method: "POST", path: "/files/{fileId}/watch", operationId: "drive.files.watch" },
  { method: "GET", path: "/teamdrives", operationId: "drive.teamdrives.list" },
  { method: "POST", path: "/teamdrives", operationId: "drive.teamdrives.create" },
  { method: "DELETE", path: "/teamdrives/{teamDriveId}", operationId: "drive.teamdrives.delete" },
  { method: "GET", path: "/teamdrives/{teamDriveId}", operationId: "drive.teamdrives.get" },
  { method: "PATCH", path: "/teamdrives/{teamDriveId}", operationId: "drive.teamdrives.update" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON object payload accepted by write operations. */
export type JsonObject = Record<string, unknown>;

/**
 * Query parameters shared by every Google API v3 method.
 * See https://cloud.google.com/apis/docs/system-parameters.
 */
export interface SystemParams {
  /** V1 error format: `1` or `2`. */
  dollarXgafv?: string;
  /** OAuth access token (alternative to the Authorization header). */
  accessToken?: string;
  /** Data format for response: `json`, `media` or `proto`. */
  alt?: string;
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key of the calling project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket for server-side applications (max 40 chars). */
  quotaUser?: string;
  /** Upload protocol for media requests (`raw`, `multipart`). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media requests (`media`, `multipart`). */
  uploadType?: string;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Parameters accepted by {@link DriveClient.aboutGet}. */
export interface AboutGetParams extends SystemParams {}

/** Parameters accepted by {@link DriveClient.appsList}. */
export interface AppsListParams extends SystemParams {
  appFilterExtensions?: string;
  appFilterMimeTypes?: string;
  languageCode?: string;
}

/** Parameters accepted by {@link DriveClient.appsGet}. */
export interface AppsGetParams extends SystemParams {
  appId: string;
}

/** Parameters accepted by {@link DriveClient.changesList} and {@link DriveClient.changesWatch}. */
export interface ChangesParams extends SystemParams {
  pageToken: string;
  driveId?: string;
  includeCorpusRemovals?: boolean;
  includeItemsFromAllDrives?: boolean;
  includeLabels?: string;
  includePermissionsForView?: string;
  includeRemoved?: boolean;
  includeTeamDriveItems?: boolean;
  pageSize?: number;
  restrictToMyDrive?: boolean;
  spaces?: string;
  supportsAllDrives?: boolean;
  supportsTeamDrives?: boolean;
  teamDriveId?: string;
}

/** Parameters accepted by {@link DriveClient.changesWatch}. */
export interface ChangesWatchParams extends ChangesParams {
  body?: JsonObject;
}

/** Parameters accepted by {@link DriveClient.changesGetStartPageToken}. */
export interface StartPageTokenParams extends SystemParams {
  driveId?: string;
  supportsAllDrives?: boolean;
  supportsTeamDrives?: boolean;
  teamDriveId?: string;
}

/** Parameters accepted by {@link DriveClient.channelsStop}. */
export interface ChannelsStopParams extends SystemParams {
  body?: JsonObject;
}

/** Parameters accepted by {@link DriveClient.drivesList}. */
export interface DrivesListParams extends SystemParams {
  pageSize?: number;
  pageToken?: string;
  q?: string;
  useDomainAdminAccess?: boolean;
}

/** Parameters accepted by {@link DriveClient.drivesCreate}. */
export interface DrivesWriteParams extends SystemParams {
  requestId: string;
  useDomainAdminAccess?: boolean;
  body?: JsonObject;
}

/** Parameters accepted by {@link DriveClient.drivesGet}, {@link DriveClient.drivesDelete}, hide and unhide. */
export interface DrivesGetParams extends SystemParams {
  driveId: string;
  allowItemDeletion?: boolean;
  useDomainAdminAccess?: boolean;
}

/** Parameters accepted by {@link DriveClient.drivesUpdate}. */
export interface DrivesUpdateParams extends DrivesGetParams {
  body?: JsonObject;
}

/** Parameters accepted by {@link DriveClient.filesList}. */
export interface FilesListParams extends SystemParams {
  corpora?: string;
  corpus?: string;
  driveId?: string;
  includeItemsFromAllDrives?: boolean;
  includeLabels?: string;
  includePermissionsForView?: string;
  includeTeamDriveItems?: boolean;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
  q?: string;
  spaces?: string;
  supportsAllDrives?: boolean;
  supportsTeamDrives?: boolean;
  teamDriveId?: string;
}

/** Parameters accepted by file write operations (create, copy, update). */
export interface FileWriteParams extends SystemParams {
  fileId?: string;
  addParents?: string;
  enforceSingleParent?: boolean;
  ignoreDefaultVisibility?: boolean;
  includeLabels?: string;
  includePermissionsForView?: string;
  keepRevisionForever?: boolean;
  ocrLanguage?: string;
  removeParents?: string;
  supportsAllDrives?: boolean;
  supportsTeamDrives?: boolean;
  useContentAsIndexableText?: boolean;
  body?: JsonObject;
}

/** Parameters accepted by {@link DriveClient.filesGenerateIds}. */
export interface GenerateIdsParams extends SystemParams {
  count?: number;
  space?: string;
  type?: string;
}

/** Parameters accepted by {@link DriveClient.filesEmptyTrash}. */
export interface EmptyTrashParams extends SystemParams {
  driveId?: string;
  enforceSingleParent?: boolean;
}

/** Parameters accepted by file-scoped single-resource calls. */
export interface FileIdParams extends SystemParams {
  fileId: string;
  acknowledgeAbuse?: boolean;
  includeLabels?: string;
  includePermissionsForView?: string;
  supportsAllDrives?: boolean;
  supportsTeamDrives?: boolean;
  useDomainAdminAccess?: boolean;
}

/** Parameters accepted by {@link DriveClient.filesExport}. */
export interface FilesExportParams extends SystemParams {
  fileId: string;
  mimeType: string;
}

/** Parameters accepted by {@link DriveClient.filesListLabels}. */
export interface FilesListLabelsParams extends SystemParams {
  fileId: string;
  maxResults?: number;
  pageToken?: string;
}

/** Parameters accepted by {@link DriveClient.filesModifyLabels}. */
export interface FilesModifyLabelsParams extends SystemParams {
  fileId: string;
  body?: JsonObject;
}

/** Parameters accepted by {@link DriveClient.filesWatch}. */
export interface FilesWatchParams extends FileIdParams {
  body?: JsonObject;
}

/** Parameters accepted by {@link DriveClient.commentsList}. */
export interface CommentsListParams extends SystemParams {
  fileId: string;
  includeDeleted?: boolean;
  pageSize?: number;
  pageToken?: string;
  startModifiedTime?: string;
}

/** Parameters accepted by comment calls. */
export interface CommentParams extends SystemParams {
  fileId: string;
  commentId: string;
  includeDeleted?: boolean;
  body?: JsonObject;
}

/** Parameters accepted by {@link DriveClient.commentsCreate}. */
export interface CommentCreateParams extends SystemParams {
  fileId: string;
  body?: JsonObject;
}

/** Parameters accepted by reply list calls. */
export interface RepliesListParams extends SystemParams {
  fileId: string;
  commentId: string;
  includeDeleted?: boolean;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters accepted by {@link DriveClient.repliesCreate}. */
export interface ReplyCreateParams extends SystemParams {
  fileId: string;
  commentId: string;
  body?: JsonObject;
}

/** Parameters accepted by reply calls targeting one reply. */
export interface ReplyParams extends SystemParams {
  fileId: string;
  commentId: string;
  replyId: string;
  includeDeleted?: boolean;
  body?: JsonObject;
}

/** Parameters accepted by permission collection calls. */
export interface PermissionsParams extends SystemParams {
  fileId: string;
  includePermissionsForView?: string;
  pageSize?: number;
  pageToken?: string;
  supportsAllDrives?: boolean;
  supportsTeamDrives?: boolean;
  useDomainAdminAccess?: boolean;
  emailMessage?: string;
  enforceSingleParent?: boolean;
  moveToNewOwnersRoot?: boolean;
  sendNotificationEmail?: boolean;
  transferOwnership?: boolean;
  body?: JsonObject;
}

/** Parameters accepted by permission calls targeting one permission. */
export interface PermissionParams extends SystemParams {
  fileId: string;
  permissionId: string;
  removeExpiration?: boolean;
  supportsAllDrives?: boolean;
  supportsTeamDrives?: boolean;
  transferOwnership?: boolean;
  useDomainAdminAccess?: boolean;
  body?: JsonObject;
}

/** Parameters accepted by {@link DriveClient.revisionsList}. */
export interface RevisionsListParams extends SystemParams {
  fileId: string;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters accepted by revision calls targeting one revision. */
export interface RevisionParams extends SystemParams {
  fileId: string;
  revisionId: string;
  acknowledgeAbuse?: boolean;
  body?: JsonObject;
}

/** Parameters accepted by {@link DriveClient.teamdrivesList}. */
export interface TeamdrivesListParams extends SystemParams {
  pageSize?: number;
  pageToken?: string;
  q?: string;
  useDomainAdminAccess?: boolean;
}

/** Parameters accepted by {@link DriveClient.teamdrivesCreate}. */
export interface TeamdrivesCreateParams extends SystemParams {
  requestId: string;
  body?: JsonObject;
}

/** Parameters accepted by Team Drive calls targeting one Team Drive. */
export interface TeamdriveParams extends SystemParams {
  teamDriveId: string;
  useDomainAdminAccess?: boolean;
  body?: JsonObject;
}

/** Constructor options for {@link DriveClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 access token sent as a bearer credential. */
  accessToken?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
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

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://www.googleapis.com/drive/v3";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const HTTP_METHODS = new Set<string>(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]);

/**
 * Query parameter mapping per operation key (`METHOD /path`), derived from the
 * parameter definitions of the OpenAPI document.
 */
const PARAM_MAP: Readonly<Record<string, readonly [string, string][]>> = {
  "GET /about": [],
  "GET /apps": [
    ["appFilterExtensions", "appFilterExtensions"],
    ["appFilterMimeTypes", "appFilterMimeTypes"],
    ["languageCode", "languageCode"],
  ],
  "GET /apps/{appId}": [],
  "GET /changes": [
    ["pageToken", "pageToken"],
    ["driveId", "driveId"],
    ["includeCorpusRemovals", "includeCorpusRemovals"],
    ["includeItemsFromAllDrives", "includeItemsFromAllDrives"],
    ["includeLabels", "includeLabels"],
    ["includePermissionsForView", "includePermissionsForView"],
    ["includeRemoved", "includeRemoved"],
    ["includeTeamDriveItems", "includeTeamDriveItems"],
    ["pageSize", "pageSize"],
    ["restrictToMyDrive", "restrictToMyDrive"],
    ["spaces", "spaces"],
    ["supportsAllDrives", "supportsAllDrives"],
    ["supportsTeamDrives", "supportsTeamDrives"],
    ["teamDriveId", "teamDriveId"],
  ],
  "GET /changes/startPageToken": [
    ["driveId", "driveId"],
    ["supportsAllDrives", "supportsAllDrives"],
    ["supportsTeamDrives", "supportsTeamDrives"],
    ["teamDriveId", "teamDriveId"],
  ],
  "POST /changes/watch": [
    ["pageToken", "pageToken"],
    ["driveId", "driveId"],
    ["includeCorpusRemovals", "includeCorpusRemovals"],
    ["includeItemsFromAllDrives", "includeItemsFromAllDrives"],
    ["includeLabels", "includeLabels"],
    ["includePermissionsForView", "includePermissionsForView"],
    ["includeRemoved", "includeRemoved"],
    ["includeTeamDriveItems", "includeTeamDriveItems"],
    ["pageSize", "pageSize"],
    ["restrictToMyDrive", "restrictToMyDrive"],
    ["spaces", "spaces"],
    ["supportsAllDrives", "supportsAllDrives"],
    ["supportsTeamDrives", "supportsTeamDrives"],
    ["teamDriveId", "teamDriveId"],
  ],
  "POST /channels/stop": [],
  "GET /drives": [
    ["pageSize", "pageSize"],
    ["pageToken", "pageToken"],
    ["q", "q"],
    ["useDomainAdminAccess", "useDomainAdminAccess"],
  ],
  "POST /drives": [["requestId", "requestId"]],
  "DELETE /drives/{driveId}": [
    ["allowItemDeletion", "allowItemDeletion"],
    ["useDomainAdminAccess", "useDomainAdminAccess"],
  ],
  "GET /drives/{driveId}": [["useDomainAdminAccess", "useDomainAdminAccess"]],
  "PATCH /drives/{driveId}": [["useDomainAdminAccess", "useDomainAdminAccess"]],
  "POST /drives/{driveId}/hide": [],
  "POST /drives/{driveId}/unhide": [],
  "GET /files": [
    ["corpora", "corpora"],
    ["corpus", "corpus"],
    ["driveId", "driveId"],
    ["includeItemsFromAllDrives", "includeItemsFromAllDrives"],
    ["includeLabels", "includeLabels"],
    ["includePermissionsForView", "includePermissionsForView"],
    ["includeTeamDriveItems", "includeTeamDriveItems"],
    ["orderBy", "orderBy"],
    ["pageSize", "pageSize"],
    ["pageToken", "pageToken"],
    ["q", "q"],
    ["spaces", "spaces"],
    ["supportsAllDrives", "supportsAllDrives"],
    ["supportsTeamDrives", "supportsTeamDrives"],
    ["teamDriveId", "teamDriveId"],
  ],
  "POST /files": [
    ["enforceSingleParent", "enforceSingleParent"],
    ["ignoreDefaultVisibility", "ignoreDefaultVisibility"],
    ["includeLabels", "includeLabels"],
    ["includePermissionsForView", "includePermissionsForView"],
    ["keepRevisionForever", "keepRevisionForever"],
    ["ocrLanguage", "ocrLanguage"],
    ["supportsAllDrives", "supportsAllDrives"],
    ["supportsTeamDrives", "supportsTeamDrives"],
    ["useContentAsIndexableText", "useContentAsIndexableText"],
  ],
  "GET /files/generateIds": [
    ["count", "count"],
    ["space", "space"],
    ["type", "type"],
  ],
  "DELETE /files/trash": [
    ["driveId", "driveId"],
    ["enforceSingleParent", "enforceSingleParent"],
  ],
  "DELETE /files/{fileId}": [
    ["enforceSingleParent", "enforceSingleParent"],
    ["supportsAllDrives", "supportsAllDrives"],
    ["supportsTeamDrives", "supportsTeamDrives"],
  ],
  "GET /files/{fileId}": [
    ["acknowledgeAbuse", "acknowledgeAbuse"],
    ["includeLabels", "includeLabels"],
    ["includePermissionsForView", "includePermissionsForView"],
    ["supportsAllDrives", "supportsAllDrives"],
    ["supportsTeamDrives", "supportsTeamDrives"],
  ],
  "PATCH /files/{fileId}": [
    ["addParents", "addParents"],
    ["enforceSingleParent", "enforceSingleParent"],
    ["includeLabels", "includeLabels"],
    ["includePermissionsForView", "includePermissionsForView"],
    ["keepRevisionForever", "keepRevisionForever"],
    ["ocrLanguage", "ocrLanguage"],
    ["removeParents", "removeParents"],
    ["supportsAllDrives", "supportsAllDrives"],
    ["supportsTeamDrives", "supportsTeamDrives"],
    ["useContentAsIndexableText", "useContentAsIndexableText"],
  ],
  "GET /files/{fileId}/comments": [
    ["includeDeleted", "includeDeleted"],
    ["pageSize", "pageSize"],
    ["pageToken", "pageToken"],
    ["startModifiedTime", "startModifiedTime"],
  ],
  "POST /files/{fileId}/comments": [],
  "DELETE /files/{fileId}/comments/{commentId}": [],
  "GET /files/{fileId}/comments/{commentId}": [["includeDeleted", "includeDeleted"]],
  "PATCH /files/{fileId}/comments/{commentId}": [],
  "GET /files/{fileId}/comments/{commentId}/replies": [
    ["includeDeleted", "includeDeleted"],
    ["pageSize", "pageSize"],
    ["pageToken", "pageToken"],
  ],
  "POST /files/{fileId}/comments/{commentId}/replies": [],
  "DELETE /files/{fileId}/comments/{commentId}/replies/{replyId}": [],
  "GET /files/{fileId}/comments/{commentId}/replies/{replyId}": [["includeDeleted", "includeDeleted"]],
  "PATCH /files/{fileId}/comments/{commentId}/replies/{replyId}": [],
  "POST /files/{fileId}/copy": [
    ["enforceSingleParent", "enforceSingleParent"],
    ["ignoreDefaultVisibility", "ignoreDefaultVisibility"],
    ["includeLabels", "includeLabels"],
    ["includePermissionsForView", "includePermissionsForView"],
    ["keepRevisionForever", "keepRevisionForever"],
    ["ocrLanguage", "ocrLanguage"],
    ["supportsAllDrives", "supportsAllDrives"],
    ["supportsTeamDrives", "supportsTeamDrives"],
  ],
  "GET /files/{fileId}/export": [["mimeType", "mimeType"]],
  "GET /files/{fileId}/listLabels": [
    ["maxResults", "maxResults"],
    ["pageToken", "pageToken"],
  ],
  "POST /files/{fileId}/modifyLabels": [],
  "GET /files/{fileId}/permissions": [
    ["includePermissionsForView", "includePermissionsForView"],
    ["pageSize", "pageSize"],
    ["pageToken", "pageToken"],
    ["supportsAllDrives", "supportsAllDrives"],
    ["supportsTeamDrives", "supportsTeamDrives"],
    ["useDomainAdminAccess", "useDomainAdminAccess"],
  ],
  "POST /files/{fileId}/permissions": [
    ["emailMessage", "emailMessage"],
    ["enforceSingleParent", "enforceSingleParent"],
    ["moveToNewOwnersRoot", "moveToNewOwnersRoot"],
    ["sendNotificationEmail", "sendNotificationEmail"],
    ["supportsAllDrives", "supportsAllDrives"],
    ["supportsTeamDrives", "supportsTeamDrives"],
    ["transferOwnership", "transferOwnership"],
    ["useDomainAdminAccess", "useDomainAdminAccess"],
  ],
  "DELETE /files/{fileId}/permissions/{permissionId}": [
    ["supportsAllDrives", "supportsAllDrives"],
    ["supportsTeamDrives", "supportsTeamDrives"],
    ["useDomainAdminAccess", "useDomainAdminAccess"],
  ],
  "GET /files/{fileId}/permissions/{permissionId}": [
    ["supportsAllDrives", "supportsAllDrives"],
    ["supportsTeamDrives", "supportsTeamDrives"],
    ["useDomainAdminAccess", "useDomainAdminAccess"],
  ],
  "PATCH /files/{fileId}/permissions/{permissionId}": [
    ["removeExpiration", "removeExpiration"],
    ["supportsAllDrives", "supportsAllDrives"],
    ["supportsTeamDrives", "supportsTeamDrives"],
    ["transferOwnership", "transferOwnership"],
    ["useDomainAdminAccess", "useDomainAdminAccess"],
  ],
  "GET /files/{fileId}/revisions": [
    ["pageSize", "pageSize"],
    ["pageToken", "pageToken"],
  ],
  "DELETE /files/{fileId}/revisions/{revisionId}": [],
  "GET /files/{fileId}/revisions/{revisionId}": [["acknowledgeAbuse", "acknowledgeAbuse"]],
  "PATCH /files/{fileId}/revisions/{revisionId}": [],
  "POST /files/{fileId}/watch": [
    ["acknowledgeAbuse", "acknowledgeAbuse"],
    ["includeLabels", "includeLabels"],
    ["includePermissionsForView", "includePermissionsForView"],
    ["supportsAllDrives", "supportsAllDrives"],
    ["supportsTeamDrives", "supportsTeamDrives"],
  ],
  "GET /teamdrives": [
    ["pageSize", "pageSize"],
    ["pageToken", "pageToken"],
    ["q", "q"],
    ["useDomainAdminAccess", "useDomainAdminAccess"],
  ],
  "POST /teamdrives": [["requestId", "requestId"]],
  "DELETE /teamdrives/{teamDriveId}": [],
  "GET /teamdrives/{teamDriveId}": [["useDomainAdminAccess", "useDomainAdminAccess"]],
  "PATCH /teamdrives/{teamDriveId}": [["useDomainAdminAccess", "useDomainAdminAccess"]],
};

/** Query parameter mapping per operation key (`METHOD /path`), shared with the MCP server. */
export const ENDPOINT_QUERY_PARAMS: Readonly<Record<string, readonly [string, string][]>> = PARAM_MAP;

/** System parameters (`$.xgafv`, `access_token`, ...) attached to every path of the document. */
const SYSTEM_PARAM_MAP: readonly [string, string][] = [
  ["$.xgafv", "dollarXgafv"],
  ["access_token", "accessToken"],
  ["alt", "alt"],
  ["callback", "callback"],
  ["fields", "fields"],
  ["key", "key"],
  ["oauth_token", "oauthToken"],
  ["prettyPrint", "prettyPrint"],
  ["quotaUser", "quotaUser"],
  ["upload_protocol", "uploadProtocol"],
  ["uploadType", "uploadType"],
];

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function encodePath(template: string, values: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const raw = values[name];
    if (raw === undefined || raw === "") {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeURIComponent(raw);
  });
}

/** Arguments accepted by {@link DriveClient.request}. */
export interface CallOptions {
  pathParams?: Record<string, string>;
  query?: object;
  body?: unknown;
  signal?: AbortSignal;
}

function asQueryBag(source: object | undefined): Record<string, unknown> {
  return { ...(source ?? {}) };
}

/**
 * Typed client for the Google Drive API v3, covering 100% of the operations
 * declared in the OpenAPI document.
 */
export class DriveClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Dispatch one operation by HTTP method and OpenAPI path template. */
  async request<T = unknown>(method: string, pathTemplate: string, options: CallOptions = {}): Promise<T> {
    const httpMethod = method.toUpperCase();
    if (!HTTP_METHODS.has(httpMethod)) {
      throw new Error(`Unsupported HTTP method: ${method}`);
    }
    const path = encodePath(pathTemplate, options.pathParams ?? {});
    const provided = asQueryBag(options.query);
    const query: Record<string, QueryValue> = {};
    for (const [paramName, propName] of SYSTEM_PARAM_MAP) {
      const value = provided[propName] as QueryValue;
      if (value !== undefined) {
        query[paramName] = value;
      }
    }
    for (const [paramName, propName] of PARAM_MAP[`${httpMethod} ${pathTemplate}`] ?? []) {
      const value = provided[propName] as QueryValue;
      if (value !== undefined) {
        query[paramName] = value;
      }
    }
    if (this.apiKey !== undefined && query.key === undefined) {
      query.key = this.apiKey;
    }
    return this.send<T>(httpMethod, path, query, options.body, options.signal);
  }

  private async send<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [headerName, headerValue] of Object.entries(this.headers)) {
          headers.set(headerName, sanitizeHeaderValue(headerValue));
        }
        headers.set("Accept", "application/json");
        let payload: string | undefined;
        if (body !== undefined) {
          payload = typeof body === "string" ? body : JSON.stringify(body);
          headers.set("Content-Type", "application/json");
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** `GET /about` (drive.about.get) — information about the user, Drive and system capabilities. */
  async aboutGet(params: AboutGetParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/about", { query: params, signal: options.signal });
  }

  /** `GET /apps` (drive.apps.list) — lists a user's installed apps. */
  async appsList(params: AppsListParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/apps", { query: params, signal: options.signal });
  }

  /** `GET /apps/{appId}` (drive.apps.get) — gets a specific app. */
  async appsGet(params: AppsGetParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/apps/{appId}", {
      pathParams: { appId: params.appId },
      query: params,
      signal: options.signal,
    });
  }

  /** `GET /changes` (drive.changes.list) — lists the changes for a user or shared drive. */
  async changesList(params: ChangesParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/changes", { query: params, signal: options.signal });
  }

  /** `GET /changes/startPageToken` (drive.changes.getStartPageToken) — page token for future changes. */
  async changesGetStartPageToken(
    params: StartPageTokenParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("GET", "/changes/startPageToken", { query: params, signal: options.signal });
  }

  /** `POST /changes/watch` (drive.changes.watch) — subscribes to changes for a user. */
  async changesWatch(params: ChangesWatchParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/changes/watch", {
      query: params,
      body: params.body,
      signal: options.signal,
    });
  }

  /** `POST /channels/stop` (drive.channels.stop) — stops watching resources through this channel. */
  async channelsStop(params: ChannelsStopParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/channels/stop", { body: params.body, signal: options.signal });
  }

  /** `GET /drives` (drive.drives.list) — lists the user's shared drives. */
  async drivesList(params: DrivesListParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/drives", { query: params, signal: options.signal });
  }

  /** `POST /drives` (drive.drives.create) — creates a shared drive. */
  async drivesCreate(params: DrivesWriteParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/drives", {
      query: params,
      body: params.body,
      signal: options.signal,
    });
  }

  /** `DELETE /drives/{driveId}` (drive.drives.delete) — permanently deletes a shared drive. */
  async drivesDelete(params: DrivesGetParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("DELETE", "/drives/{driveId}", {
      pathParams: { driveId: params.driveId },
      query: params,
      signal: options.signal,
    });
  }

  /** `GET /drives/{driveId}` (drive.drives.get) — gets a shared drive's metadata by ID. */
  async drivesGet(params: DrivesGetParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/drives/{driveId}", {
      pathParams: { driveId: params.driveId },
      query: params,
      signal: options.signal,
    });
  }

  /** `PATCH /drives/{driveId}` (drive.drives.update) — updates the metadata for a shared drive. */
  async drivesUpdate(params: DrivesUpdateParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("PATCH", "/drives/{driveId}", {
      pathParams: { driveId: params.driveId },
      query: params,
      body: params.body,
      signal: options.signal,
    });
  }

  /** `POST /drives/{driveId}/hide` (drive.drives.hide) — hides a shared drive from the default view. */
  async drivesHide(params: DrivesGetParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/drives/{driveId}/hide", {
      pathParams: { driveId: params.driveId },
      signal: options.signal,
    });
  }

  /** `POST /drives/{driveId}/unhide` (drive.drives.unhide) — restores a shared drive to the default view. */
  async drivesUnhide(params: DrivesGetParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/drives/{driveId}/unhide", {
      pathParams: { driveId: params.driveId },
      signal: options.signal,
    });
  }

  /** `GET /files` (drive.files.list) — lists the user's files. */
  async filesList(params: FilesListParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/files", { query: params, signal: options.signal });
  }

  /** `POST /files` (drive.files.create) — creates a new file. */
  async filesCreate(params: FileWriteParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/files", {
      query: params,
      body: params.body,
      signal: options.signal,
    });
  }

  /** `GET /files/generateIds` (drive.files.generateIds) — generates IDs for create or copy requests. */
  async filesGenerateIds(params: GenerateIdsParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/files/generateIds", { query: params, signal: options.signal });
  }

  /** `DELETE /files/trash` (drive.files.emptyTrash) — permanently deletes all trashed files. */
  async filesEmptyTrash(params: EmptyTrashParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("DELETE", "/files/trash", { query: params, signal: options.signal });
  }

  /** `DELETE /files/{fileId}` (drive.files.delete) — permanently deletes a file owned by the user. */
  async filesDelete(params: FileIdParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("DELETE", "/files/{fileId}", {
      pathParams: { fileId: params.fileId },
      query: params,
      signal: options.signal,
    });
  }

  /** `GET /files/{fileId}` (drive.files.get) — gets a file's metadata or content by ID. */
  async filesGet(params: FileIdParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/files/{fileId}", {
      pathParams: { fileId: params.fileId },
      query: params,
      signal: options.signal,
    });
  }

  /** `PATCH /files/{fileId}` (drive.files.update) — updates a file's metadata and/or content. */
  async filesUpdate(params: FileWriteParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("PATCH", "/files/{fileId}", {
      pathParams: { fileId: params.fileId ?? "" },
      query: params,
      body: params.body,
      signal: options.signal,
    });
  }

  /** `GET /files/{fileId}/comments` (drive.comments.list) — lists a file's comments. */
  async commentsList(params: CommentsListParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/files/{fileId}/comments", {
      pathParams: { fileId: params.fileId },
      query: params,
      signal: options.signal,
    });
  }

  /** `POST /files/{fileId}/comments` (drive.comments.create) — creates a comment on a file. */
  async commentsCreate(params: CommentCreateParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/files/{fileId}/comments", {
      pathParams: { fileId: params.fileId },
      body: params.body,
      signal: options.signal,
    });
  }

  /** `DELETE /files/{fileId}/comments/{commentId}` (drive.comments.delete) — deletes a comment. */
  async commentsDelete(params: CommentParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("DELETE", "/files/{fileId}/comments/{commentId}", {
      pathParams: { fileId: params.fileId, commentId: params.commentId },
      signal: options.signal,
    });
  }

  /** `GET /files/{fileId}/comments/{commentId}` (drive.comments.get) — gets a comment by ID. */
  async commentsGet(params: CommentParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/files/{fileId}/comments/{commentId}", {
      pathParams: { fileId: params.fileId, commentId: params.commentId },
      query: { includeDeleted: params.includeDeleted },
      signal: options.signal,
    });
  }

  /** `PATCH /files/{fileId}/comments/{commentId}` (drive.comments.update) — updates a comment. */
  async commentsUpdate(params: CommentParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("PATCH", "/files/{fileId}/comments/{commentId}", {
      pathParams: { fileId: params.fileId, commentId: params.commentId },
      body: params.body,
      signal: options.signal,
    });
  }

  /** `GET /files/{fileId}/comments/{commentId}/replies` (drive.replies.list) — lists a comment's replies. */
  async repliesList(params: RepliesListParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/files/{fileId}/comments/{commentId}/replies", {
      pathParams: { fileId: params.fileId, commentId: params.commentId },
      query: params,
      signal: options.signal,
    });
  }

  /** `POST /files/{fileId}/comments/{commentId}/replies` (drive.replies.create) — creates a reply. */
  async repliesCreate(params: ReplyCreateParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/files/{fileId}/comments/{commentId}/replies", {
      pathParams: { fileId: params.fileId, commentId: params.commentId },
      body: params.body,
      signal: options.signal,
    });
  }

  /** `DELETE /files/{fileId}/comments/{commentId}/replies/{replyId}` (drive.replies.delete). */
  async repliesDelete(params: ReplyParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("DELETE", "/files/{fileId}/comments/{commentId}/replies/{replyId}", {
      pathParams: { fileId: params.fileId, commentId: params.commentId, replyId: params.replyId },
      signal: options.signal,
    });
  }

  /** `GET /files/{fileId}/comments/{commentId}/replies/{replyId}` (drive.replies.get). */
  async repliesGet(params: ReplyParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/files/{fileId}/comments/{commentId}/replies/{replyId}", {
      pathParams: { fileId: params.fileId, commentId: params.commentId, replyId: params.replyId },
      query: { includeDeleted: params.includeDeleted },
      signal: options.signal,
    });
  }

  /** `PATCH /files/{fileId}/comments/{commentId}/replies/{replyId}` (drive.replies.update). */
  async repliesUpdate(params: ReplyParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("PATCH", "/files/{fileId}/comments/{commentId}/replies/{replyId}", {
      pathParams: { fileId: params.fileId, commentId: params.commentId, replyId: params.replyId },
      body: params.body,
      signal: options.signal,
    });
  }

  /** `POST /files/{fileId}/copy` (drive.files.copy) — creates a copy of a file. */
  async filesCopy(params: FileWriteParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/files/{fileId}/copy", {
      pathParams: { fileId: params.fileId ?? "" },
      query: params,
      body: params.body,
      signal: options.signal,
    });
  }

  /** `GET /files/{fileId}/export` (drive.files.export) — exports a Workspace document to a MIME type. */
  async filesExport(params: FilesExportParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/files/{fileId}/export", {
      pathParams: { fileId: params.fileId },
      query: { mimeType: params.mimeType },
      signal: options.signal,
    });
  }

  /** `GET /files/{fileId}/listLabels` (drive.files.listLabels) — lists the labels on a file. */
  async filesListLabels(params: FilesListLabelsParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/files/{fileId}/listLabels", {
      pathParams: { fileId: params.fileId },
      query: params,
      signal: options.signal,
    });
  }

  /** `POST /files/{fileId}/modifyLabels` (drive.files.modifyLabels) — modifies a file's labels. */
  async filesModifyLabels(params: FilesModifyLabelsParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/files/{fileId}/modifyLabels", {
      pathParams: { fileId: params.fileId },
      body: params.body,
      signal: options.signal,
    });
  }

  /** `GET /files/{fileId}/permissions` (drive.permissions.list) — lists a file's permissions. */
  async permissionsList(params: PermissionsParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/files/{fileId}/permissions", {
      pathParams: { fileId: params.fileId },
      query: params,
      signal: options.signal,
    });
  }

  /** `POST /files/{fileId}/permissions` (drive.permissions.create) — creates a permission. */
  async permissionsCreate(params: PermissionsParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/files/{fileId}/permissions", {
      pathParams: { fileId: params.fileId },
      query: params,
      body: params.body,
      signal: options.signal,
    });
  }

  /** `DELETE /files/{fileId}/permissions/{permissionId}` (drive.permissions.delete). */
  async permissionsDelete(params: PermissionParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("DELETE", "/files/{fileId}/permissions/{permissionId}", {
      pathParams: { fileId: params.fileId, permissionId: params.permissionId },
      query: params,
      signal: options.signal,
    });
  }

  /** `GET /files/{fileId}/permissions/{permissionId}` (drive.permissions.get). */
  async permissionsGet(params: PermissionParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/files/{fileId}/permissions/{permissionId}", {
      pathParams: { fileId: params.fileId, permissionId: params.permissionId },
      query: params,
      signal: options.signal,
    });
  }

  /** `PATCH /files/{fileId}/permissions/{permissionId}` (drive.permissions.update). */
  async permissionsUpdate(params: PermissionParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("PATCH", "/files/{fileId}/permissions/{permissionId}", {
      pathParams: { fileId: params.fileId, permissionId: params.permissionId },
      query: params,
      body: params.body,
      signal: options.signal,
    });
  }

  /** `GET /files/{fileId}/revisions` (drive.revisions.list) — lists a file's revisions. */
  async revisionsList(params: RevisionsListParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/files/{fileId}/revisions", {
      pathParams: { fileId: params.fileId },
      query: params,
      signal: options.signal,
    });
  }

  /** `DELETE /files/{fileId}/revisions/{revisionId}` (drive.revisions.delete). */
  async revisionsDelete(params: RevisionParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("DELETE", "/files/{fileId}/revisions/{revisionId}", {
      pathParams: { fileId: params.fileId, revisionId: params.revisionId },
      signal: options.signal,
    });
  }

  /** `GET /files/{fileId}/revisions/{revisionId}` (drive.revisions.get). */
  async revisionsGet(params: RevisionParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/files/{fileId}/revisions/{revisionId}", {
      pathParams: { fileId: params.fileId, revisionId: params.revisionId },
      query: { acknowledgeAbuse: params.acknowledgeAbuse },
      signal: options.signal,
    });
  }

  /** `PATCH /files/{fileId}/revisions/{revisionId}` (drive.revisions.update). */
  async revisionsUpdate(params: RevisionParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("PATCH", "/files/{fileId}/revisions/{revisionId}", {
      pathParams: { fileId: params.fileId, revisionId: params.revisionId },
      body: params.body,
      signal: options.signal,
    });
  }

  /** `POST /files/{fileId}/watch` (drive.files.watch) — subscribes to changes to a file. */
  async filesWatch(params: FilesWatchParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/files/{fileId}/watch", {
      pathParams: { fileId: params.fileId },
      query: params,
      body: params.body,
      signal: options.signal,
    });
  }

  /** `GET /teamdrives` (drive.teamdrives.list) — lists Team Drives (deprecated, use drives.list). */
  async teamdrivesList(params: TeamdrivesListParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/teamdrives", { query: params, signal: options.signal });
  }

  /** `POST /teamdrives` (drive.teamdrives.create) — creates a Team Drive (deprecated). */
  async teamdrivesCreate(params: TeamdrivesCreateParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/teamdrives", {
      query: params,
      body: params.body,
      signal: options.signal,
    });
  }

  /** `DELETE /teamdrives/{teamDriveId}` (drive.teamdrives.delete) — deletes a Team Drive (deprecated). */
  async teamdrivesDelete(params: TeamdriveParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("DELETE", "/teamdrives/{teamDriveId}", {
      pathParams: { teamDriveId: params.teamDriveId },
      signal: options.signal,
    });
  }

  /** `GET /teamdrives/{teamDriveId}` (drive.teamdrives.get) — gets a Team Drive (deprecated). */
  async teamdrivesGet(params: TeamdriveParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/teamdrives/{teamDriveId}", {
      pathParams: { teamDriveId: params.teamDriveId },
      query: params,
      signal: options.signal,
    });
  }

  /** `PATCH /teamdrives/{teamDriveId}` (drive.teamdrives.update) — updates a Team Drive (deprecated). */
  async teamdrivesUpdate(params: TeamdriveParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("PATCH", "/teamdrives/{teamDriveId}", {
      pathParams: { teamDriveId: params.teamDriveId },
      query: params,
      body: params.body,
      signal: options.signal,
    });
  }
}

/** Convenience factory mirroring `new DriveClient(options)`. */
export function createClient(options: ClientOptions = {}): DriveClient {
  return new DriveClient(options);
}
