import type { RequestBody } from "./_body";
import type { CommonParams } from "./_head";

/** Parameters of `Filesystem_List` (`GET /`). */
export interface FilesystemListParams extends CommonParams {
  /** The value must be "account" for all account operations. */
  resource?: "account";
  /** Filters results to filesystems within the specified prefix. */
  prefix?: string;
  /** Continuation token returned by a previous page. */
  continuation?: string;
  /** Maximum number of items to return. */
  maxResults?: number;
}

/** Parameters of `Filesystem_Delete` (`DELETE /{filesystem}`). */
export interface FilesystemDeleteParams extends CommonParams {
  /** The filesystem identifier. */
  filesystem: string;
  /** `If-Modified-Since` conditional header. */
  ifModifiedSince?: string;
  /** `If-Unmodified-Since` conditional header. */
  ifUnmodifiedSince?: string;
}

/** Parameters of `Path_List` (`GET /{filesystem}`). */
export interface PathListParams extends CommonParams {
  /** The filesystem identifier. */
  filesystem: string;
  /** Filters results to paths within the specified directory. */
  directory?: string;
  /** If true, all paths are listed, otherwise only the root. */
  recursive: boolean;
  /** Continuation token returned by a previous page. */
  continuation?: string;
  /** Maximum number of items to return. */
  maxResults?: number;
  /** Transforms owner/group values from object IDs to user principal names. */
  upn?: boolean;
}

/** Parameters of `Filesystem_GetProperties` (`HEAD /{filesystem}`). */
export interface FilesystemGetPropertiesParams extends CommonParams {
  /** The filesystem identifier. */
  filesystem: string;
}

/** Parameters of `Filesystem_SetProperties` (`PATCH /{filesystem}`). */
export interface FilesystemSetPropertiesParams extends CommonParams {
  /** The filesystem identifier. */
  filesystem: string;
  /** User-defined properties `n1=v1, n2=v2`. */
  properties?: string;
  /** `If-Modified-Since` conditional header. */
  ifModifiedSince?: string;
  /** `If-Unmodified-Since` conditional header. */
  ifUnmodifiedSince?: string;
}

/** Parameters of `Filesystem_Create` (`PUT /{filesystem}`). */
export interface FilesystemCreateParams extends CommonParams {
  /** The filesystem identifier. */
  filesystem: string;
  /** User-defined properties `n1=v1, n2=v2`. */
  properties?: string;
}

/** Parameters of `Path_Delete` (`DELETE /{filesystem}/{path}`). */
export interface PathDeleteParams extends CommonParams {
  /** The filesystem identifier. */
  filesystem: string;
  /** The file or directory path. */
  path: string;
  /** If true, all paths beneath the directory are deleted. */
  recursive?: boolean;
  /** Continuation token for a large directory delete. */
  continuation?: string;
  /** Lease ID when the path is leased. */
  leaseId?: string;
  /** `If-Match` conditional header. */
  ifMatch?: string;
  /** `If-None-Match` conditional header. */
  ifNoneMatch?: string;
  /** `If-Modified-Since` conditional header. */
  ifModifiedSince?: string;
  /** `If-Unmodified-Since` conditional header. */
  ifUnmodifiedSince?: string;
}

/** Parameters of `Path_Read` (`GET /{filesystem}/{path}`). */
export interface PathReadParams extends CommonParams {
  /** The filesystem identifier. */
  filesystem: string;
  /** The file path. */
  path: string;
  /** `Range` header requesting a byte range. */
  range?: string;
  /** Lease ID when the path is leased. */
  leaseId?: string;
  /** `x-ms-range-get-content-md5` header. */
  rangeGetContentMd5?: boolean;
  /** `If-Match` conditional header. */
  ifMatch?: string;
  /** `If-None-Match` conditional header. */
  ifNoneMatch?: string;
  /** `If-Modified-Since` conditional header. */
  ifModifiedSince?: string;
  /** `If-Unmodified-Since` conditional header. */
  ifUnmodifiedSince?: string;
}

/** Actions accepted by `Path_GetProperties`. */
export type PathGetPropertiesAction = "getAccessControl" | "getStatus" | "checkAccess";

/** Parameters of `Path_GetProperties` (`HEAD /{filesystem}/{path}`). */
export interface PathGetPropertiesParams extends CommonParams {
  /** The filesystem identifier. */
  filesystem: string;
  /** The file or directory path. */
  path: string;
  /** Selects which properties are returned. */
  action?: PathGetPropertiesAction;
  /** Transforms owner/group values to user principal names. */
  upn?: boolean;
  /** File system operation read/write/execute, e.g. `rwx`. */
  fsAction?: string;
  /** Lease ID when the path is leased. */
  leaseId?: string;
  /** `If-Match` conditional header. */
  ifMatch?: string;
  /** `If-None-Match` conditional header. */
  ifNoneMatch?: string;
  /** `If-Modified-Since` conditional header. */
  ifModifiedSince?: string;
  /** `If-Unmodified-Since` conditional header. */
  ifUnmodifiedSince?: string;
}

/** Actions accepted by `Path_Update`. */
export type PathUpdateAction = "append" | "flush" | "setProperties" | "setAccessControl";

/** Parameters of `Path_Update` (`PATCH /{filesystem}/{path}`). */
export interface PathUpdateParams extends CommonParams {
  /** The filesystem identifier. */
  filesystem: string;
  /** The file or directory path. */
  path: string;
  /** The update action. */
  action: PathUpdateAction;
  /** Position where data is appended or flushed. */
  position?: number;
  /** Retains uncommitted data after a flush. */
  retainUncommittedData?: boolean;
  /** Signals the final flush of a file stream. */
  close?: boolean;
  /** `Content-Length` of the request body. */
  contentLength?: number;
  /** `Content-MD5` of the request body. */
  contentMd5?: string;
  /** Lease ID when the path is leased. */
  leaseId?: string;
  /** `x-ms-cache-control` header. */
  cacheControl?: string;
  /** `x-ms-content-type` header. */
  contentType?: string;
  /** `x-ms-content-disposition` header. */
  contentDisposition?: string;
  /** `x-ms-content-encoding` header. */
  contentEncoding?: string;
  /** `x-ms-content-language` header. */
  contentLanguage?: string;
  /** `x-ms-content-md5` header. */
  propertiesMd5?: string;
  /** User-defined properties `n1=v1, n2=v2`. */
  properties?: string;
  /** `x-ms-owner` header. */
  owner?: string;
  /** `x-ms-group` header. */
  group?: string;
  /** `x-ms-permissions` header. */
  permissions?: string;
  /** `x-ms-acl` header. */
  acl?: string;
  /** `If-Match` conditional header. */
  ifMatch?: string;
  /** `If-None-Match` conditional header. */
  ifNoneMatch?: string;
  /** `If-Modified-Since` conditional header. */
  ifModifiedSince?: string;
  /** `If-Unmodified-Since` conditional header. */
  ifUnmodifiedSince?: string;
  /** Data appended to the file (append action only). */
  body?: RequestBody;
}

/** Lease actions accepted by `Path_Lease`. */
export type PathLeaseAction = "acquire" | "break" | "change" | "renew" | "release";

/** Parameters of `Path_Lease` (`POST /{filesystem}/{path}`). */
export interface PathLeaseParams extends CommonParams {
  /** The filesystem identifier. */
  filesystem: string;
  /** The file or directory path. */
  path: string;
  /** The lease action. */
  leaseAction: PathLeaseAction;
  /** Lease duration in seconds (15-60 or -1 for infinite). */
  leaseDuration?: number;
  /** Break period in seconds (0-60). */
  leaseBreakPeriod?: number;
  /** Current lease ID. */
  leaseId?: string;
  /** Proposed lease ID. */
  proposedLeaseId?: string;
  /** `If-Match` conditional header. */
  ifMatch?: string;
  /** `If-None-Match` conditional header. */
  ifNoneMatch?: string;
  /** `If-Modified-Since` conditional header. */
  ifModifiedSince?: string;
  /** `If-Unmodified-Since` conditional header. */
  ifUnmodifiedSince?: string;
}

/** Resource types accepted by `Path_Create`. */
export type PathResourceType = "directory" | "file";

/** Rename modes accepted by `Path_Create`. */
export type PathRenameMode = "legacy" | "posix";

/** Parameters of `Path_Create` (`PUT /{filesystem}/{path}`). */
export interface PathCreateParams extends CommonParams {
  /** The filesystem identifier. */
  filesystem: string;
  /** The file or directory path. */
  path: string;
  /** Resource type, required for create file/directory. */
  resource?: PathResourceType;
  /** Continuation token for a large directory rename. */
  continuation?: string;
  /** Rename mode. */
  mode?: PathRenameMode;
  /** `Cache-Control` header. */
  cacheControl?: string;
  /** `Content-Encoding` header. */
  contentEncoding?: string;
  /** `Content-Language` header. */
  contentLanguage?: string;
  /** `Content-Disposition` header. */
  contentDisposition?: string;
  /** `x-ms-cache-control` header. */
  msCacheControl?: string;
  /** `x-ms-content-type` header. */
  msContentType?: string;
  /** `x-ms-content-encoding` header. */
  msContentEncoding?: string;
  /** `x-ms-content-language` header. */
  msContentLanguage?: string;
  /** `x-ms-content-disposition` header. */
  msContentDisposition?: string;
  /** `x-ms-rename-source` header: `/{filesystem}/{path}`. */
  renameSource?: string;
  /** Lease ID for the destination path. */
  leaseId?: string;
  /** Lease ID for the source path. */
  sourceLeaseId?: string;
  /** User-defined properties `n1=v1, n2=v2`. */
  properties?: string;
  /** `x-ms-permissions` header. */
  permissions?: string;
  /** `x-ms-umask` header. */
  umask?: string;
  /** `If-Match` conditional header. */
  ifMatch?: string;
  /** `If-None-Match` conditional header. */
  ifNoneMatch?: string;
  /** `If-Modified-Since` conditional header. */
  ifModifiedSince?: string;
  /** `If-Unmodified-Since` conditional header. */
  ifUnmodifiedSince?: string;
  /** `x-ms-source-if-match` conditional header. */
  sourceIfMatch?: string;
  /** `x-ms-source-if-none-match` conditional header. */
  sourceIfNoneMatch?: string;
  /** `x-ms-source-if-modified-since` conditional header. */
  sourceIfModifiedSince?: string;
  /** `x-ms-source-if-unmodified-since` conditional header. */
  sourceIfUnmodifiedSince?: string;
}
