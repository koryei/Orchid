/**
 * TypeScript types for the BigQuery Data Transfer API v1.
 *
 * Mirrors the schemas declared in
 * `specs/valid/apisguru-apis-googleapis.com-bigquerydatatransfer-v1-openapi.json`.
 * Everything here is type-only surface: nothing in this file is emitted at runtime.
 */

/** Any JSON scalar, array or object. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** A JSON object with arbitrary keys. */
export interface JsonObject {
  [key: string]: JsonValue | undefined;
}

/** A generic empty message. */
export interface Empty {
  [key: string]: JsonValue | undefined;
}

/** Query parameters shared by every Google API method. */
export interface CommonQuery {
  /** V1 error format (`"1"` or `"2"`). */
  "$.xgafv"?: "1" | "2";
  /** OAuth access token. */
  access_token?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauth_token?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket for the request. */
  quotaUser?: string;
  /** Upload protocol (`"raw"` or `"multipart"`). */
  upload_protocol?: string;
  /** Legacy upload protocol (`"media"` or `"multipart"`). */
  uploadType?: string;
}

/** Pagination parameters common to list methods. */
export interface PageQuery {
  /** Maximum number of results to return. */
  pageSize?: number;
  /** Token from a previous response's `nextPageToken`. */
  pageToken?: string;
}

/** Query parameters for `projects.locations.list`. */
export interface ListLocationsQuery extends CommonQuery {
  /** Filter narrowing results to a preferred subset, e.g. `displayName=tokyo`. */
  filter?: string;
  /** Maximum number of results to return. */
  pageSize?: number;
  /** Page token from a previous response. */
  pageToken?: string;
}

/** Query parameters for `projects.locations.dataSources.list`. */
export interface ListDataSourcesQuery extends CommonQuery, PageQuery {}

/** Transfer run states reported by the service. */
export type TransferState =
  | "TRANSFER_STATE_UNSPECIFIED"
  | "PENDING"
  | "RUNNING"
  | "SUCCEEDED"
  | "FAILED"
  | "CANCELLED";

/** Query parameters for `projects.transferConfigs.runs.list`. */
export interface ListTransferRunsQuery extends CommonQuery, PageQuery {
  /** How run attempts are pulled. */
  runAttempt?: "RUN_ATTEMPT_UNSPECIFIED" | "LATEST";
  /** Only return runs in these states. */
  states?: readonly TransferState[];
}

/** Query parameters for `projects.transferConfigs.list`. */
export interface ListTransferConfigsQuery extends CommonQuery, PageQuery {
  /** Only return configurations of these data sources. */
  dataSourceIds?: readonly string[];
}

/** Transfer log severities. */
export type MessageSeverity = "MESSAGE_SEVERITY_UNSPECIFIED" | "INFO" | "WARNING" | "ERROR";

/** Query parameters for `projects.transferConfigs.runs.transferLogs.list`. */
export interface ListTransferLogsQuery extends CommonQuery, PageQuery {
  /** Message severities to return. */
  messageTypes?: readonly MessageSeverity[];
}

/** Query parameters for `projects.transferConfigs.create`. */
export interface CreateTransferConfigQuery extends CommonQuery {
  /** Optional OAuth2 authorization code. */
  authorizationCode?: string;
  /** Optional service account email. */
  serviceAccountName?: string;
  /** Optional version info. */
  versionInfo?: string;
}

/** Query parameters for `projects.transferConfigs.patch`. */
export interface PatchTransferConfigQuery extends CreateTransferConfigQuery {
  /** Required list of fields to be updated. */
  updateMask?: string;
}

/** A Google Cloud location resource. */
export interface Location {
  displayName?: string;
  labels?: Record<string, string>;
  locationId?: string;
  metadata?: Record<string, JsonValue>;
  name?: string;
}

/** Response message for `Locations.ListLocations`. */
export interface ListLocationsResponse {
  locations?: Location[];
  nextPageToken?: string;
}

/** A parameter used to define custom fields in a data source definition. */
export interface DataSourceParameter {
  allowedValues?: string[];
  deprecated?: boolean;
  description?: string;
  displayName?: string;
  fields?: DataSourceParameter[];
  immutable?: boolean;
  maxValue?: number;
  minValue?: number;
  paramId?: string;
  recurse?: boolean;
  repeated?: boolean;
  required?: boolean;
  type?: string;
  validationDescription?: string;
  validationHelpUrl?: string;
  validationRegex?: string;
}

/** Properties and custom parameters of a data source. */
export interface DataSource {
  authorizationType?: string;
  clientId?: string;
  dataRefreshType?: string;
  dataSourceId?: string;
  defaultDataRefreshWindowDays?: number;
  defaultSchedule?: string;
  description?: string;
  displayName?: string;
  helpUrl?: string;
  manualRunsDisabled?: boolean;
  minimumScheduleInterval?: string;
  name?: string;
  parameters?: DataSourceParameter[];
  scopes?: string[];
  supportsCustomSchedule?: boolean;
  supportsMultipleTransfers?: boolean;
  transferType?: string;
  updateDeadlineSeconds?: number;
}

/** Response message listing supported data sources. */
export interface ListDataSourcesResponse {
  dataSources?: DataSource[];
  nextPageToken?: string;
}

/** Email notification preferences for transfer run events. */
export interface EmailPreferences {
  enableFailureEmail?: boolean;
}

/** Encryption configuration for a transfer. */
export interface EncryptionConfiguration {
  kmsKeyName?: string;
}

/** Options customizing the data transfer schedule. */
export interface ScheduleOptions {
  disableAutoScheduling?: boolean;
  endTime?: string;
  startTime?: string;
}

/** Information about a user. */
export interface UserInfo {
  email?: string;
}

/** The logical error model returned by Google APIs. */
export interface Status {
  code?: number;
  details?: Record<string, JsonValue>[];
  message?: string;
}

/** A data transfer configuration. */
export interface TransferConfig {
  dataRefreshWindowDays?: number;
  dataSourceId?: string;
  datasetRegion?: string;
  destinationDatasetId?: string;
  disabled?: boolean;
  displayName?: string;
  emailPreferences?: EmailPreferences;
  encryptionConfiguration?: EncryptionConfiguration;
  name?: string;
  nextRunTime?: string;
  notificationPubsubTopic?: string;
  ownerInfo?: UserInfo;
  params?: Record<string, JsonValue>;
  schedule?: string;
  scheduleOptions?: ScheduleOptions;
  state?: TransferState;
  updateTime?: string;
  userId?: string;
}

/** Response message listing transfer configurations. */
export interface ListTransferConfigsResponse {
  nextPageToken?: string;
  transferConfigs?: TransferConfig[];
}

/** A data transfer run. */
export interface TransferRun {
  dataSourceId?: string;
  destinationDatasetId?: string;
  emailPreferences?: EmailPreferences;
  endTime?: string;
  errorStatus?: Status;
  name?: string;
  notificationPubsubTopic?: string;
  params?: Record<string, JsonValue>;
  runTime?: string;
  schedule?: string;
  scheduleTime?: string;
  startTime?: string;
  state?: TransferState;
  updateTime?: string;
  userId?: string;
}

/** Response message listing transfer runs. */
export interface ListTransferRunsResponse {
  nextPageToken?: string;
  transferRuns?: TransferRun[];
}

/** A user facing message for a transfer run. */
export interface TransferMessage {
  messageText?: string;
  messageTime?: string;
  severity?: MessageSeverity;
}

/** Response message listing transfer run log messages. */
export interface ListTransferLogsResponse {
  nextPageToken?: string;
  transferMessages?: TransferMessage[];
}

/** Request to determine whether the user has valid credentials. */
export interface CheckValidCredsRequest {
  [key: string]: JsonValue | undefined;
}

/** Response indicating whether the credentials exist and are valid. */
export interface CheckValidCredsResponse {
  hasValidCreds?: boolean;
}

/** Request enrolling a set of data sources. */
export interface EnrollDataSourcesRequest {
  dataSourceIds?: string[];
}

/** Request unenrolling a set of data sources. */
export interface UnenrollDataSourcesRequest {
  dataSourceIds?: string[];
}

/** A time range used when requesting transfer runs. */
export interface TimeRange {
  endTime?: string;
  startTime?: string;
}

/** Request to schedule transfer runs for a time range. */
export interface ScheduleTransferRunsRequest {
  endTime?: string;
  startTime?: string;
}

/** Response to scheduling transfer runs. */
export interface ScheduleTransferRunsResponse {
  runs?: TransferRun[];
}

/** Request to start manual transfer runs. */
export interface StartManualTransferRunsRequest {
  requestedRunTime?: string;
  requestedTimeRange?: TimeRange;
}

/** Response to starting manual transfer runs. */
export interface StartManualTransferRunsResponse {
  runs?: TransferRun[];
}
