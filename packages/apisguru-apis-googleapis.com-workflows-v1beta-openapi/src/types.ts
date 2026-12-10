/**
 * TypeScript types for the Google Cloud Workflows API v1beta.
 *
 * Derived from the OpenAPI 3.0 document served at
 * https://workflows.googleapis.com/ (specs/valid/apisguru-apis-googleapis.com-workflows-v1beta-openapi.json).
 */

/** Free-form JSON object used by the specification for untyped maps. */
export type JsonObject = Record<string, unknown>;

/** Generic empty response body. */
export type Empty = Record<string, never>;

/** Deployment state of a workflow. */
export type WorkflowState = "STATE_UNSPECIFIED" | "ACTIVE";

/** A workflow definition managed by the Workflows API. */
export interface Workflow {
  /** Resource name: projects/{project}/locations/{location}/workflows/{workflow}. */
  name?: string;
  /** User supplied description, at most 1000 unicode characters. */
  description?: string;
  /** Labels attached to the workflow (at most 64 entries). */
  labels?: Record<string, string>;
  /** Identity the workflow runs as. */
  serviceAccount?: string;
  /** Workflow code to be executed (128KB limit). */
  sourceContents?: string;
  /** Output only. Creation timestamp. */
  createTime?: string;
  /** Output only. Timestamp of the latest revision. */
  revisionCreateTime?: string;
  /** Output only. Revision identifier such as "000001-a4d". */
  revisionId?: string;
  /** Output only. Deployment state. */
  state?: WorkflowState;
  /** Output only. Last update timestamp. */
  updateTime?: string;
}

/** Writable subset of {@link Workflow} accepted by create and patch calls. */
export interface WorkflowInput {
  name?: string;
  description?: string;
  labels?: Record<string, string>;
  serviceAccount?: string;
  sourceContents?: string;
}

/** The `google.rpc.Status` error model. */
export interface Status {
  /** Enum value of `google.rpc.Code`. */
  code?: number;
  message?: string;
  details?: JsonObject[];
}

/** A long-running operation returned by mutating workflow calls. */
export interface Operation {
  name?: string;
  metadata?: JsonObject;
  done?: boolean;
  error?: Status;
  response?: JsonObject;
}

/** Metadata attached to workflow long-running operations. */
export interface OperationMetadata {
  apiVersion?: string;
  createTime?: string;
  endTime?: string;
  target?: string;
  verb?: string;
}

/** A Google Cloud location resource. */
export interface Location {
  name?: string;
  locationId?: string;
  displayName?: string;
  labels?: Record<string, string>;
  metadata?: JsonObject;
}

/** Response of `GET /v1beta/{name}/locations`. */
export interface ListLocationsResponse {
  locations?: Location[];
  nextPageToken?: string;
}

/** Response of `GET /v1beta/{name}/operations`. */
export interface ListOperationsResponse {
  operations?: Operation[];
  nextPageToken?: string;
}

/** Response of `GET /v1beta/{parent}/workflows`. */
export interface ListWorkflowsResponse {
  workflows?: Workflow[];
  nextPageToken?: string;
  unreachable?: string[];
}

/**
 * Common Google API query parameters shared by every operation.
 * The index signature lets these interfaces flow into the generic
 * `Record<string, ...>` query bag used by the transport.
 */
export interface GoogleQuery {
  [param: string]: string | number | boolean | undefined;
  "$.xgafv"?: "1" | "2";
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadType?: string;
  upload_protocol?: string;
}

/** Query parameters accepted by `GET /v1beta/{name}/locations`. */
export interface ListLocationsQuery extends GoogleQuery {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Query parameters accepted by `GET /v1beta/{name}/operations`. */
export interface ListOperationsQuery extends GoogleQuery {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Query parameters accepted by `GET /v1beta/{parent}/workflows`. */
export interface ListWorkflowsQuery extends GoogleQuery {
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Query parameters accepted by `POST /v1beta/{parent}/workflows`. */
export interface CreateWorkflowQuery extends GoogleQuery {
  workflowId?: string;
}

/** Query parameters accepted by `PATCH /v1beta/{name}`. */
export interface UpdateWorkflowQuery extends GoogleQuery {
  updateMask?: string;
}

/** Query parameters accepted by the read and delete workflow calls. */
export type WorkflowQuery = GoogleQuery;
