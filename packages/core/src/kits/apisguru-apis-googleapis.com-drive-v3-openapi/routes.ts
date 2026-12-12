/**
 * Declarative route table for the Google Drive API v3: one row per OpenAPI
 * operation plus the query parameter names each operation accepts.
 */

/** One OpenAPI operation exposed by the Drive SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Operation-id namespace used by the Drive document. */
export const OPERATION_PREFIX = "drive.";

/** Compact `[method, path, operationId suffix]` route table for the whole document. */
export const DRIVE_ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", "/about", "about.get"],
  ["GET", "/apps", "apps.list"],
  ["GET", "/apps/{appId}", "apps.get"],
  ["GET", "/changes", "changes.list"],
  ["GET", "/changes/startPageToken", "changes.getStartPageToken"],
  ["POST", "/changes/watch", "changes.watch"],
  ["POST", "/channels/stop", "channels.stop"],
  ["GET", "/drives", "drives.list"],
  ["POST", "/drives", "drives.create"],
  ["DELETE", "/drives/{driveId}", "drives.delete"],
  ["GET", "/drives/{driveId}", "drives.get"],
  ["PATCH", "/drives/{driveId}", "drives.update"],
  ["POST", "/drives/{driveId}/hide", "drives.hide"],
  ["POST", "/drives/{driveId}/unhide", "drives.unhide"],
  ["GET", "/files", "files.list"],
  ["POST", "/files", "files.create"],
  ["GET", "/files/generateIds", "files.generateIds"],
  ["DELETE", "/files/trash", "files.emptyTrash"],
  ["DELETE", "/files/{fileId}", "files.delete"],
  ["GET", "/files/{fileId}", "files.get"],
  ["PATCH", "/files/{fileId}", "files.update"],
  ["GET", "/files/{fileId}/comments", "comments.list"],
  ["POST", "/files/{fileId}/comments", "comments.create"],
  ["DELETE", "/files/{fileId}/comments/{commentId}", "comments.delete"],
  ["GET", "/files/{fileId}/comments/{commentId}", "comments.get"],
  ["PATCH", "/files/{fileId}/comments/{commentId}", "comments.update"],
  ["GET", "/files/{fileId}/comments/{commentId}/replies", "replies.list"],
  ["POST", "/files/{fileId}/comments/{commentId}/replies", "replies.create"],
  ["DELETE", "/files/{fileId}/comments/{commentId}/replies/{replyId}", "replies.delete"],
  ["GET", "/files/{fileId}/comments/{commentId}/replies/{replyId}", "replies.get"],
  ["PATCH", "/files/{fileId}/comments/{commentId}/replies/{replyId}", "replies.update"],
  ["POST", "/files/{fileId}/copy", "files.copy"],
  ["GET", "/files/{fileId}/export", "files.export"],
  ["GET", "/files/{fileId}/listLabels", "files.listLabels"],
  ["POST", "/files/{fileId}/modifyLabels", "files.modifyLabels"],
  ["GET", "/files/{fileId}/permissions", "permissions.list"],
  ["POST", "/files/{fileId}/permissions", "permissions.create"],
  ["DELETE", "/files/{fileId}/permissions/{permissionId}", "permissions.delete"],
  ["GET", "/files/{fileId}/permissions/{permissionId}", "permissions.get"],
  ["PATCH", "/files/{fileId}/permissions/{permissionId}", "permissions.update"],
  ["GET", "/files/{fileId}/revisions", "revisions.list"],
  ["DELETE", "/files/{fileId}/revisions/{revisionId}", "revisions.delete"],
  ["GET", "/files/{fileId}/revisions/{revisionId}", "revisions.get"],
  ["PATCH", "/files/{fileId}/revisions/{revisionId}", "revisions.update"],
  ["POST", "/files/{fileId}/watch", "files.watch"],
  ["GET", "/teamdrives", "teamdrives.list"],
  ["POST", "/teamdrives", "teamdrives.create"],
  ["DELETE", "/teamdrives/{teamDriveId}", "teamdrives.delete"],
  ["GET", "/teamdrives/{teamDriveId}", "teamdrives.get"],
  ["PATCH", "/teamdrives/{teamDriveId}", "teamdrives.update"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = DRIVE_ROUTES.map(
  ([method, path, operationId]) => ({
    method,
    path,
    operationId: `${OPERATION_PREFIX}${operationId}`,
  })
);

/**
 * Space-separated query parameter names per operation key (`METHOD /path`),
 * derived from the parameter definitions of the OpenAPI document.
 */
const QUERY_TABLE: Readonly<Record<string, string>> = {
  "GET /apps": "appFilterExtensions appFilterMimeTypes languageCode",
  "GET /changes":
    "pageToken driveId includeCorpusRemovals includeItemsFromAllDrives includeLabels includePermissionsForView includeRemoved includeTeamDriveItems pageSize restrictToMyDrive spaces supportsAllDrives supportsTeamDrives teamDriveId",
  "GET /changes/startPageToken": "driveId supportsAllDrives supportsTeamDrives teamDriveId",
  "POST /changes/watch":
    "pageToken driveId includeCorpusRemovals includeItemsFromAllDrives includeLabels includePermissionsForView includeRemoved includeTeamDriveItems pageSize restrictToMyDrive spaces supportsAllDrives supportsTeamDrives teamDriveId",
  "GET /drives": "pageSize pageToken q useDomainAdminAccess",
  "POST /drives": "requestId",
  "DELETE /drives/{driveId}": "allowItemDeletion useDomainAdminAccess",
  "GET /drives/{driveId}": "useDomainAdminAccess",
  "PATCH /drives/{driveId}": "useDomainAdminAccess",
  "GET /files":
    "corpora corpus driveId includeItemsFromAllDrives includeLabels includePermissionsForView includeTeamDriveItems orderBy pageSize pageToken q spaces supportsAllDrives supportsTeamDrives teamDriveId",
  "POST /files":
    "enforceSingleParent ignoreDefaultVisibility includeLabels includePermissionsForView keepRevisionForever ocrLanguage supportsAllDrives supportsTeamDrives useContentAsIndexableText",
  "GET /files/generateIds": "count space type",
  "DELETE /files/trash": "driveId enforceSingleParent",
  "DELETE /files/{fileId}": "enforceSingleParent supportsAllDrives supportsTeamDrives",
  "GET /files/{fileId}":
    "acknowledgeAbuse includeLabels includePermissionsForView supportsAllDrives supportsTeamDrives",
  "PATCH /files/{fileId}":
    "addParents enforceSingleParent includeLabels includePermissionsForView keepRevisionForever ocrLanguage removeParents supportsAllDrives supportsTeamDrives useContentAsIndexableText",
  "GET /files/{fileId}/comments": "includeDeleted pageSize pageToken startModifiedTime",
  "GET /files/{fileId}/comments/{commentId}": "includeDeleted",
  "GET /files/{fileId}/comments/{commentId}/replies": "includeDeleted pageSize pageToken",
  "GET /files/{fileId}/comments/{commentId}/replies/{replyId}": "includeDeleted",
  "POST /files/{fileId}/copy":
    "enforceSingleParent ignoreDefaultVisibility includeLabels includePermissionsForView keepRevisionForever ocrLanguage supportsAllDrives supportsTeamDrives",
  "GET /files/{fileId}/export": "mimeType",
  "GET /files/{fileId}/listLabels": "maxResults pageToken",
  "GET /files/{fileId}/permissions":
    "includePermissionsForView pageSize pageToken supportsAllDrives supportsTeamDrives useDomainAdminAccess",
  "POST /files/{fileId}/permissions":
    "emailMessage enforceSingleParent moveToNewOwnersRoot sendNotificationEmail supportsAllDrives supportsTeamDrives transferOwnership useDomainAdminAccess",
  "DELETE /files/{fileId}/permissions/{permissionId}":
    "supportsAllDrives supportsTeamDrives useDomainAdminAccess",
  "GET /files/{fileId}/permissions/{permissionId}":
    "supportsAllDrives supportsTeamDrives useDomainAdminAccess",
  "PATCH /files/{fileId}/permissions/{permissionId}":
    "removeExpiration supportsAllDrives supportsTeamDrives transferOwnership useDomainAdminAccess",
  "GET /files/{fileId}/revisions": "pageSize pageToken",
  "GET /files/{fileId}/revisions/{revisionId}": "acknowledgeAbuse",
  "POST /files/{fileId}/watch":
    "acknowledgeAbuse includeLabels includePermissionsForView supportsAllDrives supportsTeamDrives",
  "GET /teamdrives": "pageSize pageToken q useDomainAdminAccess",
  "POST /teamdrives": "requestId",
  "GET /teamdrives/{teamDriveId}": "useDomainAdminAccess",
  "PATCH /teamdrives/{teamDriveId}": "useDomainAdminAccess",
};

const QUERY_MAP: Record<string, readonly string[]> = {};
for (const [key, names] of Object.entries(QUERY_TABLE)) {
  QUERY_MAP[key] = names.split(" ");
}

/** Query parameter names per operation key (`METHOD /path`), shared with the MCP server. */
export const ENDPOINT_QUERY_PARAMS: Readonly<Record<string, readonly string[]>> = QUERY_MAP;
