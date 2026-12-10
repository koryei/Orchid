/**
 * TypeScript models for the Google Cloud Runtime Configuration API v1beta1.
 *
 * Derived from the OpenAPI 3.0 document served at
 * https://runtimeconfig.googleapis.com/
 * (specs/valid/apisguru-apis-googleapis.com-runtimeconfig-v1beta1-openapi.json).
 */

/** Generic JSON object used where the specification keeps a free-form object. */
export type JsonObject = Record<string, unknown>;

/** Serialisable value accepted for a query parameter. */
export type QueryValue = string | number | boolean | undefined;

/** A generic empty message, used as the response of `waiters.delete`. */
export type Empty = JsonObject;

/** The `google.rpc.Status` error model. */
export interface Status {
  code?: number;
  message?: string;
  details?: JsonObject[];
}

/** A RuntimeConfig resource: metadata plus a hierarchy of variables. */
export interface RuntimeConfig {
  name?: string;
  description?: string;
}

/** Current state of a variable as reported by `variables.watch`. */
export type VariableState = "VARIABLE_STATE_UNSPECIFIED" | "UPDATED" | "DELETED";

/** A single variable inside a RuntimeConfig resource. */
export interface Variable {
  name?: string;
  value?: string;
  text?: string;
  updateTime?: string;
  state?: VariableState;
}

/** Cardinality condition for a Waiter. */
export interface Cardinality {
  path?: string;
  number?: number;
}

/** End condition of a Waiter (success or failure). */
export interface EndCondition {
  cardinality?: Cardinality;
}

/** A Waiter resource that blocks until an end condition is met. */
export interface Waiter {
  name?: string;
  timeout?: string;
  done?: boolean;
  error?: Status;
  success?: EndCondition;
  failure?: EndCondition;
  createTime?: string;
}

/** A long-running operation returned by `waiters.create`. */
export interface Operation {
  name?: string;
  metadata?: JsonObject;
  done?: boolean;
  error?: Status;
  response?: JsonObject;
}

/** Response for `configs.list`. */
export interface ListConfigsResponse {
  configs?: RuntimeConfig[];
  nextPageToken?: string;
}

/** Response for `variables.list`. */
export interface ListVariablesResponse {
  variables?: Variable[];
  nextPageToken?: string;
}

/** Response for `waiters.list`. */
export interface ListWaitersResponse {
  waiters?: Waiter[];
  nextPageToken?: string;
}

/** A textual CEL expression attached to a policy binding. */
export interface Expr {
  expression?: string;
  title?: string;
  description?: string;
  location?: string;
}

/** Associates principals with a role. */
export interface Binding {
  role?: string;
  members?: string[];
  condition?: Expr;
}

/** An Identity and Access Management policy. */
export interface Policy {
  version?: number;
  bindings?: Binding[];
  etag?: string;
}

/** Request for `setIamPolicy`. */
export interface SetIamPolicyRequest {
  policy?: Policy;
}

/** Request for `testIamPermissions`. */
export interface TestIamPermissionsRequest {
  permissions?: string[];
}

/** Response for `testIamPermissions`. */
export interface TestIamPermissionsResponse {
  permissions?: string[];
}

/** Request for `variables.watch`. */
export interface WatchVariableRequest {
  newerThan?: string;
}

/** Query parameters shared by every Google API method. */
export interface CommonQueryParams {
  [param: string]: QueryValue;
  "$.xgafv"?: "1" | "2";
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
}

/** Options for `waiters.delete`. */
export interface DeleteWaiterOptions extends CommonQueryParams {
  recursive?: boolean;
}

/** Options for `configs.list`. */
export interface ListConfigsOptions extends CommonQueryParams {
  pageSize?: number;
  pageToken?: string;
}

/** Options for `configs.create`. */
export interface CreateConfigOptions extends CommonQueryParams {
  requestId?: string;
}

/** Options for `variables.list`. */
export interface ListVariablesOptions extends CommonQueryParams {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
  returnValues?: boolean;
}

/** Options for `variables.create`. */
export interface CreateVariableOptions extends CommonQueryParams {
  requestId?: string;
}

/** Options for `waiters.list`. */
export interface ListWaitersOptions extends CommonQueryParams {
  pageSize?: number;
  pageToken?: string;
}

/** Options for `waiters.create`. */
export interface CreateWaiterOptions extends CommonQueryParams {
  requestId?: string;
}

/** Options for `getIamPolicy`. */
export interface GetIamPolicyOptions extends CommonQueryParams {
  "options.requestedPolicyVersion"?: number;
}
