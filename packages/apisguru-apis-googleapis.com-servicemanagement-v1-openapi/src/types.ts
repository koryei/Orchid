/**
 * Structural types for the Google Service Management API v1 payloads.
 *
 * The upstream API is deeply recursive (`Service` references dozens of
 * sub-messages), so nested documents are typed as {@link JsonObject} while the
 * top-level envelopes carry their well-known scalar fields.
 */

/** Any JSON object, used for deeply nested configuration documents. */
export type JsonObject = Record<string, unknown>;

/** A JSON value as accepted by the API. */
export type JsonValue = string | number | boolean | null | JsonObject | JsonValue[];

/** Standard list envelope: `nextPageToken` plus a typed item array. */
export interface Page<T> {
  nextPageToken?: string;
  items?: T[];
}

/** `google.longrunning.Operation` - result of an asynchronous management call. */
export interface Operation {
  name?: string;
  done?: boolean;
  metadata?: JsonObject;
  response?: JsonObject;
  error?: Status;
}

/** `google.rpc.Status` - error detail attached to a failed operation. */
export interface Status {
  code?: number;
  message?: string;
  details?: JsonObject[];
}

/** `ListOperationsResponse` - operations matching a filter. */
export interface ListOperationsResponse {
  operations?: Operation[];
  nextPageToken?: string;
}

/** `ManagedService` - a service registered with Service Management. */
export interface ManagedService {
  serviceName?: string;
  producerProjectId?: string;
}

/** `ListServicesResponse` - managed services page. */
export interface ListServicesResponse {
  services?: ManagedService[];
  nextPageToken?: string;
}

/** `Service` - the root Google API service configuration document. */
export interface ServiceConfig {
  name?: string;
  title?: string;
  producerProjectId?: string;
  id?: string;
  configVersion?: number;
}

/** `ListServiceConfigsResponse` - configuration history page. */
export interface ListServiceConfigsResponse {
  serviceConfigs?: ServiceConfig[];
  nextPageToken?: string;
}

/** `Rollout` - pushes a configuration version to the control plane. */
export interface Rollout {
  rolloutId?: string;
  serviceName?: string;
  createTime?: string;
  createdBy?: string;
  status?: string;
  trafficPercentStrategy?: JsonObject;
  deleteServiceStrategy?: JsonObject;
}

/** `ListServiceRolloutsResponse` - rollout history page. */
export interface ListServiceRolloutsResponse {
  rollouts?: Rollout[];
  nextPageToken?: string;
}

/** `SubmitConfigSourceRequest` - source files to compile into a config. */
export interface SubmitConfigSourceRequest {
  configSource?: JsonObject;
  validateOnly?: boolean;
}

/** `GenerateConfigReportRequest` - new/old config pair to diff. */
export interface GenerateConfigReportRequest {
  newConfig?: JsonObject;
  oldConfig?: JsonObject;
}

/** `GenerateConfigReportResponse` - change reports and diagnostics. */
export interface GenerateConfigReportResponse {
  id?: string;
  serviceName?: string;
  changeReports?: JsonObject[];
  diagnostics?: JsonObject[];
}

/** `GetIamPolicyRequest` - options for reading a policy. */
export interface GetIamPolicyRequest {
  options?: JsonObject;
}

/** `SetIamPolicyRequest` - the policy to write. */
export interface SetIamPolicyRequest {
  policy?: Policy;
  updateMask?: string;
}

/** `TestIamPermissionsRequest` - permissions to probe. */
export interface TestIamPermissionsRequest {
  permissions?: string[];
}

/** `TestIamPermissionsResponse` - the subset the caller holds. */
export interface TestIamPermissionsResponse {
  permissions?: string[];
}

/** `Policy` - an IAM policy document. */
export interface Policy {
  version?: number;
  etag?: string;
  bindings?: JsonObject[];
  auditConfigs?: JsonObject[];
}

/**
 * Query parameters shared by every method (Google's standard parameters).
 *
 * Declared as a type alias so it stays assignable to index-signature based
 * query maps.
 */
export type StandardQuery = {
  "$.xgafv"?: string;
  access_token?: string;
  alt?: string;
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
};
