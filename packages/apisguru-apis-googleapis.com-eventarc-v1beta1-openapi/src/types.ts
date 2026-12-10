/**
 * Type definitions mirroring the schemas of the Google Cloud Eventarc API
 * v1beta1 OpenAPI document.
 */

/** Properties of an object, keyed by field name (arbitrary JSON payloads). */
export interface JsonObject {
  [key: string]: JsonValue | undefined;
}

export type JsonValue = string | number | boolean | null | JsonObject | JsonValue[];

/** V1 error format selector. */
export type Xgafv = "1" | "2";

/** Response data format. */
export type Alt = "json" | "media" | "proto";

/** Query parameters shared by every Eventarc operation (Google API conventions). */
export interface StandardQueryParams {
  "$.xgafv"?: Xgafv;
  access_token?: string;
  alt?: Alt;
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
}

/** Request options for one operation invocation. */
export interface CallOptions extends StandardQueryParams {
  /** Abort signal forwarded to `fetch`. */
  signal?: AbortSignal;
  /** Extra request headers merged into this call only. */
  headers?: Record<string, string>;
}

/** Options for the paginated list operations (`Locations.ListLocations`, `Operations.ListOperations`). */
export interface ListOptions extends CallOptions {
  /** Standard list filter expression. */
  filter?: string;
  /** Maximum number of results per page. */
  pageSize?: number;
  /** Page token received from a previous list call. */
  pageToken?: string;
}

/** The `Status` type defines a logical error model used by Google APIs. */
export interface Status {
  code?: number;
  message?: string;
  details?: JsonObject[];
}

/** A long-running operation returned by mutating Eventarc calls. */
export interface Operation {
  name?: string;
  metadata?: JsonObject;
  done?: boolean;
  error?: Status;
  response?: JsonObject;
}

/** Metadata attached to Eventarc long-running operations. */
export interface OperationMetadata {
  createTime?: string;
  endTime?: string;
  target?: string;
  verb?: string;
  statusMessage?: string;
  requestedCancellation?: boolean;
  apiVersion?: string;
}

/** Response for `Operations.ListOperations`. */
export interface ListOperationsResponse {
  operations?: Operation[];
  nextPageToken?: string;
}

/** The request message for `Operations.CancelOperation`. */
export interface CancelOperationRequest {
  [key: string]: JsonValue | undefined;
}

/** A generic empty message. */
export interface Empty {
  [key: string]: JsonValue | undefined;
}

/** A resource representing a Google Cloud location. */
export interface Location {
  name?: string;
  locationId?: string;
  displayName?: string;
  labels?: Record<string, string>;
  metadata?: JsonObject;
}

/** Response for `Locations.ListLocations`. */
export interface ListLocationsResponse {
  locations?: Location[];
  nextPageToken?: string;
}

/** Represents a textual expression in the Common Expression Language. */
export interface Expr {
  expression?: string;
  title?: string;
  description?: string;
  location?: string;
}

/** Associates members, or principals, with a role. */
export interface Binding {
  role?: string;
  members?: string[];
  condition?: Expr;
}

/** Provides the configuration for logging a type of permissions. */
export interface AuditLogConfig {
  logType?: "LOG_TYPE_UNSPECIFIED" | "ADMIN_READ" | "DATA_WRITE" | "DATA_READ";
  exemptedMembers?: string[];
}

/** Specifies the audit configuration for a service. */
export interface AuditConfig {
  service?: string;
  auditLogConfigs?: AuditLogConfig[];
}

/** An Identity and Access Management policy. */
export interface Policy {
  version?: number;
  bindings?: Binding[];
  auditConfigs?: AuditConfig[];
  etag?: string;
}

/** Request message for `SetIamPolicy`. */
export interface SetIamPolicyRequest {
  policy?: Policy;
  updateMask?: string;
}

/** Request message for `TestIamPermissions`. */
export interface TestIamPermissionsRequest {
  permissions?: string[];
}

/** Response message for `TestIamPermissions`. */
export interface TestIamPermissionsResponse {
  permissions?: string[];
}

/** Matches events based on exact matches on CloudEvents attributes. */
export interface MatchingCriteria {
  attribute?: string;
  value?: string;
}

/** Represents a Cloud Run service destination. */
export interface CloudRunService {
  service?: string;
  region?: string;
  path?: string;
}

/** Represents a target of an invocation over HTTP. */
export interface Destination {
  cloudRunService?: CloudRunService;
}

/** Represents a Pub/Sub transport. */
export interface Pubsub {
  topic?: string;
  subscription?: string;
}

/** Represents transport intermediaries created to deliver events. */
export interface Transport {
  pubsub?: Pubsub;
}

/** A representation of the trigger resource. */
export interface Trigger {
  name?: string;
  uid?: string;
  createTime?: string;
  updateTime?: string;
  destination?: Destination;
  matchingCriteria?: MatchingCriteria[];
  serviceAccount?: string;
  transport?: Transport;
  labels?: Record<string, string>;
  etag?: string;
}

/** Response for `ListTriggers`. */
export interface ListTriggersResponse {
  triggers?: Trigger[];
  nextPageToken?: string;
  unreachable?: string[];
}
