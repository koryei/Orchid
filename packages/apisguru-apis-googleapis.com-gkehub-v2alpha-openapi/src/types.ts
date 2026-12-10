/**
 * Hand-written TypeScript models for the GKE Hub API v2alpha document at
 * `specs/valid/apisguru-apis-googleapis.com-gkehub-v2alpha-openapi.json`.
 *
 * Only the schemas actually referenced by the four exposed operations are
 * modelled: `Operation`, `GoogleRpcStatus`, `ListLocationsResponse`,
 * `Location`, `ListOperationsResponse`, `CancelOperationRequest` and `Empty`.
 */

/** Arbitrary object bag used for `metadata` / `response` / `details` payloads. */
export type JsonObject = Record<string, unknown>;

/**
 * The `Status` type defines a logical error model that is suitable for
 * different programming environments, including REST APIs and RPC APIs.
 */
export interface GoogleRpcStatus {
  /** The status code, which should be an enum value of google.rpc.Code. */
  code?: number;
  /** A list of messages that carry the error details. */
  details?: JsonObject[];
  /** A developer-facing error message, which should be in English. */
  message?: string;
}

/** This resource represents a long-running operation that is the result of a network API call. */
export interface Operation {
  /** True when the operation is completed and either `error` or `response` is available. */
  done?: boolean;
  /** The error result of the operation in case of failure or cancellation. */
  error?: GoogleRpcStatus;
  /** Service-specific metadata associated with the operation. */
  metadata?: JsonObject;
  /** The server-assigned name, which is only unique within the same service that originally returns it. */
  name?: string;
  /** The normal, successful response of the operation. */
  response?: JsonObject;
}

/** A resource that represents a Google Cloud location. */
export interface Location {
  /** The friendly name for this location, typically a nearby city name. */
  displayName?: string;
  /** Cross-service attributes for the location. */
  labels?: Record<string, string>;
  /** The canonical id for this location, for example `us-east1`. */
  locationId?: string;
  /** Service-specific metadata, for example the available capacity at the location. */
  metadata?: JsonObject;
  /** Resource name for the location, for example `projects/example/locations/us-east1`. */
  name?: string;
}

/** The response message for Locations.ListLocations. */
export interface ListLocationsResponse {
  /** A list of locations that matches the specified filter in the request. */
  locations?: Location[];
  /** The standard List next-page token. */
  nextPageToken?: string;
}

/** The response message for Operations.ListOperations. */
export interface ListOperationsResponse {
  /** The standard List next-page token. */
  nextPageToken?: string;
  /** A list of operations that matches the specified filter in the request. */
  operations?: Operation[];
}

/** The request message for Operations.CancelOperation. */
export interface CancelOperationRequest extends JsonObject {}

/** A generic empty message that you can re-use to avoid defining duplicated empty messages. */
export interface Empty extends JsonObject {}

/** Query parameters shared by every GKE Hub v2alpha discovery endpoint. */
export interface SystemParameters {
  /** V1 error format. */
  "$.xgafv"?: "1" | "2";
  /** OAuth access token. */
  access_token?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key for quota and access. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauth_token?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary string for quota purposes on the server side. */
  quotaUser?: string;
  /** Upload protocol for media, for example `raw` or `multipart`. */
  upload_protocol?: string;
  /** Legacy upload protocol for media, for example `media` or `multipart`. */
  uploadType?: string;
}

/** Query parameters accepted by the `locations.list` operation. */
export interface ListLocationsParams extends SystemParameters {
  /** A filter to narrow down results to a preferred subset, documented in AIP-160. */
  filter?: string;
  /** The maximum number of results to return. */
  pageSize?: number;
  /** A page token received from the `next_page_token` field in the response. */
  pageToken?: string;
}

/** Query parameters accepted by the `operations.list` operation. */
export interface ListOperationsParams extends SystemParameters {
  /** The standard list filter. */
  filter?: string;
  /** The standard list page size. */
  pageSize?: number;
  /** The standard list page token. */
  pageToken?: string;
}
