/**
 * TypeScript types mirroring the Google Cloud Datastream v1 OpenAPI schemas.
 *
 * Nested, deeply recursive Google protobuf objects are represented as
 * {@link JsonObject} while the resource envelopes used by the SDK methods are
 * fully typed.
 */

/** Arbitrary JSON object, used for deeply nested protobuf messages. */
export type JsonObject = Record<string, unknown>;

/** RFC 3339 timestamp as emitted by google-datetime formatted fields. */
export type GoogleDateTime = string;

/** Duration string such as `60s` as emitted by google-duration formatted fields. */
export type GoogleDuration = string;

/** The `Status` type defines a logical error model used by gRPC and REST APIs. */
export interface Status {
  code?: number;
  message?: string;
  details?: JsonObject[];
}

/** A long-running operation returned by mutating Datastream calls. */
export interface Operation {
  name?: string;
  metadata?: JsonObject;
  done?: boolean;
  error?: Status;
  response?: JsonObject;
}

/** A generic empty message returned when a call has no payload. */
export interface Empty {}

/** A Google Cloud location resource. */
export interface Location {
  name?: string;
  locationId?: string;
  displayName?: string;
  labels?: Record<string, string>;
  metadata?: JsonObject;
}

/** Response message for `Locations.ListLocations`. */
export interface ListLocationsResponse {
  locations?: Location[];
  nextPageToken?: string;
}

/** Response message for `Operations.ListOperations`. */
export interface ListOperationsResponse {
  operations?: Operation[];
  nextPageToken?: string;
}

/** The request message for `Operations.CancelOperation`. */
export interface CancelOperationRequest {}

/** A user-facing error attached to a stream or stream object. */
export interface ErrorInfo {
  errorUuid?: string;
  message?: string;
  reason?: string;
  errorTime?: GoogleDateTime;
  details?: Record<string, string>;
}

/** Backfill job state values. */
export type BackfillJobState =
  | "STATE_UNSPECIFIED"
  | "NOT_STARTED"
  | "PENDING"
  | "ACTIVE"
  | "STOPPED"
  | "FAILED"
  | "COMPLETED"
  | "UNSUPPORTED";

/** Backfill job triggering reasons. */
export type BackfillJobTrigger = "TRIGGER_UNSPECIFIED" | "AUTOMATIC" | "MANUAL";

/** Represents a backfill job on a specific stream object. */
export interface BackfillJob {
  state?: BackfillJobState;
  trigger?: BackfillJobTrigger;
  lastStartTime?: GoogleDateTime;
  lastEndTime?: GoogleDateTime;
  errors?: ErrorInfo[];
}

/** Identifier of an object in a supported data source. */
export interface SourceObjectIdentifier {
  mysqlIdentifier?: JsonObject;
  oracleIdentifier?: JsonObject;
  postgresqlIdentifier?: JsonObject;
  sqlServerIdentifier?: JsonObject;
}

/** A specific stream object, for example a specific database table. */
export interface StreamObject {
  name?: string;
  createTime?: GoogleDateTime;
  updateTime?: GoogleDateTime;
  displayName?: string;
  backfillJob?: BackfillJob;
  sourceObject?: SourceObjectIdentifier;
  errors?: ErrorInfo[];
}

/** Stream source configuration. */
export interface SourceConfig {
  sourceConnectionProfile?: string;
  mysqlSourceConfig?: JsonObject;
  oracleSourceConfig?: JsonObject;
  postgresqlSourceConfig?: JsonObject;
  sqlServerSourceConfig?: JsonObject;
}

/** Stream destination configuration. */
export interface DestinationConfig {
  destinationConnectionProfile?: string;
  gcsDestinationConfig?: JsonObject;
  bigqueryDestinationConfig?: JsonObject;
}

/** Stream lifecycle states. */
export type StreamState =
  | "STATE_UNSPECIFIED"
  | "NOT_STARTED"
  | "RUNNING"
  | "PAUSED"
  | "MAINTENANCE"
  | "FAILED"
  | "FAILED_PERMANENTLY"
  | "STARTING"
  | "DRAINING";

/** A resource representing streaming data from a source to a destination. */
export interface Stream {
  name?: string;
  createTime?: GoogleDateTime;
  updateTime?: GoogleDateTime;
  displayName?: string;
  labels?: Record<string, string>;
  sourceConfig?: SourceConfig;
  destinationConfig?: DestinationConfig;
  state?: StreamState;
  backfillAll?: JsonObject;
  backfillNone?: JsonObject;
  errors?: ErrorInfo[];
  customerManagedEncryptionKey?: string;
  lastRecoveryTime?: GoogleDateTime;
}

/** A reusable connection configuration used as a stream source or destination. */
export interface ConnectionProfile {
  name?: string;
  createTime?: GoogleDateTime;
  updateTime?: GoogleDateTime;
  displayName?: string;
  labels?: Record<string, string>;
  gcsProfile?: JsonObject;
  bigqueryProfile?: JsonObject;
  mysqlProfile?: JsonObject;
  oracleProfile?: JsonObject;
  postgresqlProfile?: JsonObject;
  sqlServerProfile?: JsonObject;
  forwardSshConnectivity?: JsonObject;
  privateConnectivity?: JsonObject;
  staticServiceIpConnectivity?: JsonObject;
}

/** Private connection states. */
export type PrivateConnectionState =
  | "STATE_UNSPECIFIED"
  | "CREATING"
  | "CREATED"
  | "FAILED"
  | "DELETING"
  | "FAILED_TO_DELETE";

/** A private connectivity configuration between Datastream and a customer VPC. */
export interface PrivateConnection {
  name?: string;
  createTime?: GoogleDateTime;
  updateTime?: GoogleDateTime;
  displayName?: string;
  labels?: Record<string, string>;
  state?: PrivateConnectionState;
  error?: ErrorInfo;
  vpcPeeringConfig?: JsonObject;
}

/** A route resource belonging to a private connection. */
export interface Route {
  name?: string;
  createTime?: GoogleDateTime;
  updateTime?: GoogleDateTime;
  displayName?: string;
  labels?: Record<string, string>;
  destinationAddress?: string;
  destinationPort?: number;
}

/** Response message for `ListConnectionProfiles`. */
export interface ListConnectionProfilesResponse {
  connectionProfiles?: ConnectionProfile[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** Response containing a list of private connection configurations. */
export interface ListPrivateConnectionsResponse {
  privateConnections?: PrivateConnection[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** Route list response. */
export interface ListRoutesResponse {
  routes?: Route[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** Response message for `ListStreams`. */
export interface ListStreamsResponse {
  streams?: Stream[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** Response containing the objects of a stream. */
export interface ListStreamObjectsResponse {
  streamObjects?: StreamObject[];
  nextPageToken?: string;
}

/** Response message for a `FetchStaticIps` call. */
export interface FetchStaticIpsResponse {
  staticIps?: string[];
  nextPageToken?: string;
}

/** Request message for running a stream. */
export interface RunStreamRequest {
  cdcStrategy?: JsonObject;
}

/** Request for manually initiating a backfill job for a stream object. */
export interface StartBackfillJobRequest {}

/** Response for manually initiating a backfill job for a stream object. */
export interface StartBackfillJobResponse {
  object?: StreamObject;
}

/** Request for manually stopping a running backfill job for a stream object. */
export interface StopBackfillJobRequest {}

/** Response for manually stopping a backfill job for a stream object. */
export interface StopBackfillJobResponse {
  object?: StreamObject;
}

/** Request for looking up a stream object by its source object identifier. */
export interface LookupStreamObjectRequest {
  sourceObjectIdentifier?: SourceObjectIdentifier;
}

/** Request message for a `discover` connection profile call. */
export interface DiscoverConnectionProfileRequest {
  connectionProfile?: ConnectionProfile;
  connectionProfileName?: string;
  fullHierarchy?: boolean;
  hierarchyDepth?: number;
  mysqlRdbms?: JsonObject;
  oracleRdbms?: JsonObject;
  postgresqlRdbms?: JsonObject;
}

/** Response from a discover request. */
export interface DiscoverConnectionProfileResponse {
  mysqlRdbms?: JsonObject;
  oracleRdbms?: JsonObject;
  postgresqlRdbms?: JsonObject;
}

/** Query string values accepted by the transport. */
export type QueryParams = Record<string, string | number | boolean | undefined>;

/** Query parameters shared by every Google API method. */
export type GoogleApiQuery = QueryParams & {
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
};

/** Query parameters for `DELETE /v1/{name}`. */
export type StreamDeleteQuery = GoogleApiQuery & { requestId?: string };

/** Query parameters for `GET /v1/{name}` and other parameter-less reads. */
export type ResourceGetQuery = GoogleApiQuery;

/** Query parameters for `PATCH /v1/{name}`. */
export type StreamPatchQuery = GoogleApiQuery & {
  force?: boolean;
  requestId?: string;
  updateMask?: string;
  validateOnly?: boolean;
};

/** Query parameters for `GET /v1/{name}/locations`. */
export type LocationsListQuery = GoogleApiQuery & {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
};

/** Query parameters for `GET /v1/{name}/operations`. */
export type OperationsListQuery = GoogleApiQuery & {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
};

/** Query parameters for `GET /v1/{name}:fetchStaticIps`. */
export type FetchStaticIpsQuery = GoogleApiQuery & {
  pageSize?: number;
  pageToken?: string;
};

/** Query parameters for `GET /v1/{parent}/connectionProfiles`. */
export type ConnectionProfilesListQuery = GoogleApiQuery & {
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
};

/** Query parameters for `POST /v1/{parent}/connectionProfiles`. */
export type ConnectionProfilesCreateQuery = GoogleApiQuery & {
  connectionProfileId?: string;
  force?: boolean;
  requestId?: string;
  validateOnly?: boolean;
};

/** Query parameters for `GET /v1/{parent}/objects`. */
export type StreamObjectsListQuery = GoogleApiQuery & {
  pageSize?: number;
  pageToken?: string;
};

/** Query parameters for `GET /v1/{parent}/privateConnections`. */
export type PrivateConnectionsListQuery = GoogleApiQuery & {
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
};

/** Query parameters for `POST /v1/{parent}/privateConnections`. */
export type PrivateConnectionsCreateQuery = GoogleApiQuery & {
  force?: boolean;
  privateConnectionId?: string;
  requestId?: string;
};

/** Query parameters for `GET /v1/{parent}/routes`. */
export type RoutesListQuery = GoogleApiQuery & {
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
};

/** Query parameters for `POST /v1/{parent}/routes`. */
export type RoutesCreateQuery = GoogleApiQuery & {
  requestId?: string;
  routeId?: string;
};

/** Query parameters for `GET /v1/{parent}/streams`. */
export type StreamsListQuery = GoogleApiQuery & {
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
};

/** Query parameters for `POST /v1/{parent}/streams`. */
export type StreamsCreateQuery = GoogleApiQuery & {
  force?: boolean;
  requestId?: string;
  streamId?: string;
  validateOnly?: boolean;
};
