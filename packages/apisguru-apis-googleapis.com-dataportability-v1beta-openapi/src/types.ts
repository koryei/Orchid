/**
 * Request/response shapes for the Google Data Portability API v1beta,
 * transcribed from `specs/valid/apisguru-apis-googleapis.com-dataportability-v1beta-openapi.json`.
 */

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Flat, wire-named query string record accepted by the transport. */
export type QueryParams = Record<string, string | number | boolean | undefined>;

/** Response format selector for the `alt` query parameter. */
export type AltFormat = "json" | "media" | "proto";

/** Error format selector for the `$.xgafv` query parameter. */
export type ErrorFormat = "1" | "2";

/** Lifecycle state of a portability archive job. */
export type ArchiveState = "STATE_UNSPECIFIED" | "IN_PROGRESS" | "COMPLETE" | "FAILED" | "CANCELLED";

/**
 * Google's standard query parameters, shared by every operation.
 * Keys are camelCased here and mapped to their wire names when sending.
 */
export interface CommonQuery {
  /** V1 error format (`$.xgafv`). */
  xgafv?: ErrorFormat;
  /** OAuth access token (`access_token`). */
  accessToken?: string;
  /** Data format for response (`alt`). */
  alt?: AltFormat;
  /** JSONP callback (`callback`). */
  callback?: string;
  /** Selector specifying which fields to include in a partial response (`fields`). */
  fields?: string;
  /** API key (`key`). */
  key?: string;
  /** OAuth 2.0 token for the current user (`oauth_token`). */
  oauthToken?: string;
  /** Returns response with indentations and line breaks (`prettyPrint`). */
  prettyPrint?: boolean;
  /** Quota bucket for server-side applications, max 40 characters (`quotaUser`). */
  quotaUser?: string;
  /** Upload protocol, e.g. `raw` or `multipart` (`upload_protocol`). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media, e.g. `media` or `multipart` (`uploadType`). */
  uploadType?: string;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: QueryParams;
  body?: unknown;
  headers?: Record<string, string>;
}

/**
 * A generic empty message, as defined by the API spec. It carries no fields,
 * so it is modelled as an object with nothing on it.
 */
export interface Empty {}

/** Request to reset exhausted OAuth scopes. Carries no fields. */
export interface ResetAuthorizationRequest {}

/** Request to kick off an Archive job. */
export interface InitiatePortabilityArchiveRequest {
  /** The resources from which you're exporting data, 1:1 with OAuth scopes. */
  resources?: string[];
}

/** Response from initiating an Archive job. */
export interface InitiatePortabilityArchiveResponse {
  /** The archive job ID, usable with the state and retry endpoints. */
  archiveJobId?: string;
}

/** Resource that contains the state of an Archive job. */
export interface PortabilityArchiveState {
  /** Resource name, `archiveJobs/{archive_job}/portabilityArchiveState`. */
  name?: string;
  /** Current state of the Archive job. */
  state?: ArchiveState;
  /** Signed URLs of the exported objects, present once the state is complete. */
  urls?: string[];
}

/** Request to retry a failed Portability Archive job. Carries no fields. */
export interface RetryPortabilityArchiveRequest {}

/** Response from retrying a Portability Archive. */
export interface RetryPortabilityArchiveResponse {
  /** The archive job ID of the new job created by the retry. */
  archiveJobId?: string;
}
