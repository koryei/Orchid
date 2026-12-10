/**
 * TypeScript types for the Google Cloud Policy Analyzer API v1.
 *
 * Derived from the OpenAPI 3.0 document at
 * https://policyanalyzer.googleapis.com/ (specs/valid/apisguru-apis-googleapis.com-policyanalyzer-v1-openapi.json).
 */

/** A JSON primitive. */
export type JsonPrimitive = string | number | boolean | null;

/** Any JSON value, used where the specification keeps a free-form object. */
export type JsonValue = JsonPrimitive | JsonObject | JsonValue[];

/** Generic JSON object used where the specification keeps a free-form object. */
export interface JsonObject {
  [key: string]: JsonValue;
}

/** Represents a data observation period. */
export interface ObservationPeriod {
  /** The observation start time. The time in this timestamp is always `07:00:00Z`. */
  startTime?: string;
  /** The observation end time. The time in this timestamp is always `07:00:00Z`. */
  endTime?: string;
}

/** A single policy activity on a Google Cloud resource. */
export interface Activity {
  /** A struct of custom fields to explain the activity. */
  activity?: JsonObject;
  /** The type of the activity. */
  activityType?: string;
  /** The full resource name that identifies the resource. */
  fullResourceName?: string;
  /** The data observation period used to build the activity. */
  observationPeriod?: ObservationPeriod;
}

/** Response to the `QueryActivity` method. */
export interface QueryActivityResponse {
  /** The set of activities that match the filter included in the request. */
  activities?: Activity[];
  /**
   * Token for the next page of results. Pass it back as `pageToken` to
   * retrieve the next batch.
   */
  nextPageToken?: string;
}

/** Query parameters shared by every Google API v1 request in this document. */
export interface GoogleQueryParams {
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
  /** API key. Required unless an OAuth 2.0 token is supplied. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauth_token?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket for server-side quota accounting (max 40 characters). */
  quotaUser?: string;
  /** Upload protocol for media requests. */
  upload_protocol?: string;
  /** Legacy upload protocol for media requests. */
  uploadType?: string;
}

/** Parameters accepted by the `activities.query` operation. */
export interface QueryActivitiesParams extends GoogleQueryParams {
  /**
   * Required. Container on which to execute the request:
   * `projects/[PROJECT_ID|PROJECT_NUMBER]/locations/[LOCATION]/activityTypes/[ACTIVITY_TYPE]`.
   */
  parent: string;
  /** Filter expression restricting the returned activities. */
  filter?: string;
  /** Maximum number of results to return (max limit 1000). */
  pageSize?: number;
  /** Page token returned by the preceding call as `nextPageToken`. */
  pageToken?: string;
}
