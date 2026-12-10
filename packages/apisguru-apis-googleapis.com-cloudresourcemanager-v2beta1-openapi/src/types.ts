/**
 * JSON schema types for the Google Cloud Resource Manager API v2beta1,
 * transcribed from `specs/valid/apisguru-apis-googleapis.com-cloudresourcemanager-v2beta1-openapi.json`.
 */

/** Lifecycle states a Folder can be in. */
export type FolderLifecycleState = "LIFECYCLE_STATE_UNSPECIFIED" | "ACTIVE" | "DELETE_REQUESTED";

/** Audit log types that can be enabled. */
export type AuditLogType = "LOG_TYPE_UNSPECIFIED" | "ADMIN_READ" | "DATA_WRITE" | "DATA_READ";

/** A Folder in an Organization's resource hierarchy. */
export interface Folder {
  /** Output only. Timestamp when the Folder was created. */
  createTime?: string;
  /** The folder's display name, unique amongst its siblings. */
  displayName?: string;
  /** Output only. The lifecycle state of the folder. */
  lifecycleState?: FolderLifecycleState;
  /** Output only. The resource name of the Folder, e.g. `folders/1234`. */
  name?: string;
  /** Required. The Folder's parent's resource name. */
  parent?: string;
}

/** The `Status` type defines a logical error model. */
export interface Status {
  /** The status code, an enum value of google.rpc.Code. */
  code?: number;
  /** Messages carrying the error details. */
  details?: Record<string, unknown>[];
  /** A developer-facing error message. */
  message?: string;
}

/** A long-running operation returned by create, move and undelete calls. */
export interface Operation {
  /** True when the operation is completed. */
  done?: boolean;
  /** The error result of the operation in case of failure. */
  error?: Status;
  /** Service-specific metadata associated with the operation. */
  metadata?: Record<string, unknown>;
  /** The server-assigned name of the operation. */
  name?: string;
  /** The normal, successful response of the operation. */
  response?: Record<string, unknown>;
}

/** A textual expression in the Common Expression Language. */
export interface Expr {
  /** Optional. Description of the expression. */
  description?: string;
  /** Textual representation of an expression. */
  expression?: string;
  /** Optional. Location of the expression for error reporting. */
  location?: string;
  /** Optional. Title for the expression. */
  title?: string;
}

/** Associates members, or principals, with a role. */
export interface Binding {
  /** The condition associated with this binding. */
  condition?: Expr;
  /** The principals requesting access for a Google Cloud resource. */
  members?: string[];
  /** Role assigned to the list of members, e.g. `roles/viewer`. */
  role?: string;
}

/** Provides the configuration for logging a type of permissions. */
export interface AuditLogConfig {
  /** Identities that do not cause logging for this type of permission. */
  exemptedMembers?: string[];
  /** The log type that this config enables. */
  logType?: AuditLogType;
}

/** Specifies the audit configuration for a service. */
export interface AuditConfig {
  /** The configuration for logging of each type of permission. */
  auditLogConfigs?: AuditLogConfig[];
  /** A service that will be enabled for audit logging, e.g. `allServices`. */
  service?: string;
}

/** An Identity and Access Management (IAM) policy. */
export interface Policy {
  /** Cloud audit logging configuration for this policy. */
  auditConfigs?: AuditConfig[];
  /** Associates members, or principals, with a role. */
  bindings?: Binding[];
  /** Used for optimistic concurrency control. */
  etag?: string;
  /** Specifies the format of the policy: 0, 1 or 3. */
  version?: number;
}

/** Encapsulates settings provided to GetIamPolicy. */
export interface GetPolicyOptions {
  /** Optional. The maximum policy version used to format the policy. */
  requestedPolicyVersion?: number;
}

/** Request message for `GetIamPolicy` method. */
export interface GetIamPolicyRequest {
  /** OPTIONAL: options for `GetIamPolicy`. */
  options?: GetPolicyOptions;
}

/** Request message for `SetIamPolicy` method. */
export interface SetIamPolicyRequest {
  /** REQUIRED: The complete policy to be applied to the resource. */
  policy?: Policy;
  /** OPTIONAL: A FieldMask specifying which fields of the policy to modify. */
  updateMask?: string;
}

/** Request message for `TestIamPermissions` method. */
export interface TestIamPermissionsRequest {
  /** The set of permissions to check for the resource. */
  permissions?: string[];
}

/** Response message for `TestIamPermissions` method. */
export interface TestIamPermissionsResponse {
  /** A subset of the requested permissions that the caller is allowed. */
  permissions?: string[];
}

/** The ListFolders response message. */
export interface ListFoldersResponse {
  /** A possibly paginated list of Folders that are direct descendants of the parent. */
  folders?: Folder[];
  /** A pagination token for a subsequent `ListFolders` call. */
  nextPageToken?: string;
}

/** The request message for searching folders. */
export interface SearchFoldersRequest {
  /** Optional. The maximum number of folders to return in the response. */
  pageSize?: number;
  /** Optional. A pagination token from a previous `SearchFolders` call. */
  pageToken?: string;
  /** Search criteria used to select the Folders to return. */
  query?: string;
}

/** The response message for searching folders. */
export interface SearchFoldersResponse {
  /** A possibly paginated folder search results. */
  folders?: Folder[];
  /** A pagination token for a subsequent `SearchFolders` call. */
  nextPageToken?: string;
}

/** The MoveFolder request message. */
export interface MoveFolderRequest {
  /** Required. Resource name of the Folder or Organization to reparent under. */
  destinationParent?: string;
}

/** The UndeleteFolder request message. */
export interface UndeleteFolderRequest {
  /** Reserved by the API; the message currently carries no fields. */
  readonly reserved?: never;
}
