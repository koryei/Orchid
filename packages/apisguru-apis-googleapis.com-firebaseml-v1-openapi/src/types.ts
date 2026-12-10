/**
 * Types mirroring the Firebase ML API v1 OpenAPI schemas.
 */

/** A generic empty message returned by operations that carry no payload. */
export interface Empty {
  [key: string]: unknown;
}

/** The request message for `Operations.CancelOperation`. */
export interface CancelOperationRequest {
  [key: string]: unknown;
}

/** The `Status` type defines a logical error model for REST and RPC APIs. */
export interface Status {
  /** The status code, an enum value of `google.rpc.Code`. */
  code?: number;
  /** A developer-facing error message. */
  message?: string;
  /** Messages carrying the error details. */
  details?: Array<Record<string, unknown>>;
}

/** This resource represents a long-running operation. */
export interface Operation {
  /** The server-assigned name of the operation. */
  name?: string;
  /** Service-specific metadata associated with the operation. */
  metadata?: Record<string, unknown>;
  /** Whether the operation has completed. */
  done?: boolean;
  /** The error result of the operation, in case of failure or cancellation. */
  error?: Status;
  /** The normal, successful response of the operation. */
  response?: Record<string, unknown>;
}

/** The response message for `Operations.ListOperations`. */
export interface ListOperationsResponse {
  /** A list of operations matching the specified filter. */
  operations?: Operation[];
  /** The standard List next-page token. */
  nextPageToken?: string;
}

/** Metadata returned in long-running operations for model create/update. */
export interface ModelOperationMetadata {
  /** The name of the model being created or updated. */
  name?: string;
  /** The basic operation status. */
  basicOperationStatus?:
    | "BASIC_OPERATION_STATUS_UNSPECIFIED"
    | "BASIC_OPERATION_STATUS_UPLOADING"
    | "BASIC_OPERATION_STATUS_VERIFYING";
}

/** Standard Google API query parameters accepted by every operation. */
export interface GoogleApiQuery {
  /** V1 error format. */
  xgafv?: "1" | "2";
  /** OAuth access token. */
  access_token?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauth_token?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota-purpose user string. */
  quotaUser?: string;
  /** Upload protocol for media. */
  upload_protocol?: string;
  /** Legacy upload protocol for media. */
  uploadType?: string;
}

/** Options accepted by {@link ListOperations}. */
export interface ListOperationsOptions extends GoogleApiQuery {
  /** The standard list filter. */
  filter?: string;
  /** The standard list page size. */
  pageSize?: number;
  /** The standard list page token. */
  pageToken?: string;
}
