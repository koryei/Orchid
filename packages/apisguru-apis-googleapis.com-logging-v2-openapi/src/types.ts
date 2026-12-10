/**
 * Wire types for the Google Cloud Logging API v2.
 *
 * Google APIs are protobuf-JSON based, so every message is modelled as a
 * `Resource` (open-ended map of JSON fields) with the documented fields given
 * precise, optional TypeScript types.
 */

/** Any protobuf-JSON object: documented fields plus forward-compatible extras. */
export interface Resource {
  [field: string]: unknown;
}

/** Free-form JSON object used for `Struct` fields such as `jsonPayload`. */
export type JsonMap = Record<string, unknown>;

/** Log severity levels, in increasing order of importance. */
export type Severity = "DEFAULT" | "DEBUG" | "INFO" | "NOTICE" | "WARNING" | "ERROR" | "CRITICAL" | "ALERT" | "EMERGENCY";

/** Lifecycle state shared by buckets and links. */
export type LifecycleState = "LIFECYCLE_STATE_UNSPECIFIED" | "ACTIVE" | "DELETE_REQUESTED" | "UPDATING" | "CREATING" | "FAILED";

/** State of a long-running operation. */
export type OperationState =
  | "OPERATION_STATE_UNSPECIFIED"
  | "OPERATION_STATE_SCHEDULED"
  | "OPERATION_STATE_WAITING_FOR_PERMISSIONS"
  | "OPERATION_STATE_RUNNING"
  | "OPERATION_STATE_SUCCEEDED"
  | "OPERATION_STATE_FAILED"
  | "OPERATION_STATE_CANCELLED"
  | "OPERATION_STATE_PENDING";

/** The `google.rpc.Status` error model. */
export interface Status extends Resource {
  code?: number;
  message?: string;
  details?: JsonMap[];
}

/** A long-running operation returned by async Logging methods. */
export interface Operation extends Resource {
  name?: string;
  metadata?: JsonMap;
  done?: boolean;
  error?: Status;
  response?: JsonMap;
}

/** A generic empty response body. */
export type Empty = Resource;

/** An object representing a monitored resource, e.g. a VM instance. */
export interface MonitoredResource extends Resource {
  type?: string;
  labels?: Record<string, string>;
}

/** A label definition attached to a monitored resource descriptor. */
export interface LabelDescriptor extends Resource {
  key?: string;
  valueType?: "STRING" | "BOOL" | "INT64";
  description?: string;
}

/** The schema of a {@link MonitoredResource}. */
export interface MonitoredResourceDescriptor extends Resource {
  name?: string;
  type?: string;
  displayName?: string;
  description?: string;
  labels?: LabelDescriptor[];
  launchStage?: string;
}

/** Common fields of an HTTP request captured in a log entry. */
export interface HttpRequest extends Resource {
  requestMethod?: string;
  requestUrl?: string;
  requestSize?: string;
  status?: number;
  responseSize?: string;
  userAgent?: string;
  remoteIp?: string;
  serverIp?: string;
  referer?: string;
  latency?: string;
  cacheLookup?: boolean;
  cacheHit?: boolean;
  cacheValidatedWithOriginServer?: boolean;
  cacheFillBytes?: string;
  protocol?: string;
}

/** Operation metadata attached to a log entry. */
export interface LogEntryOperation extends Resource {
  id?: string;
  producer?: string;
  first?: boolean;
  last?: boolean;
}

/** Source code location attached to a log entry. */
export interface LogEntrySourceLocation extends Resource {
  file?: string;
  line?: string;
  function?: string;
}

/** Correlation data for log entries split from a single oversized entry. */
export interface LogSplit extends Resource {
  uid?: string;
  index?: number;
  totalSplits?: number;
}

/** An individual entry in a log. */
export interface LogEntry extends Resource {
  logName?: string;
  resource?: MonitoredResource;
  timestamp?: string;
  receiveTimestamp?: string;
  severity?: Severity;
  insertId?: string;
  httpRequest?: HttpRequest;
  labels?: Record<string, string>;
  operation?: LogEntryOperation;
  trace?: string;
  spanId?: string;
  traceSampled?: boolean;
  sourceLocation?: LogEntrySourceLocation;
  split?: LogSplit;
  textPayload?: string;
  jsonPayload?: JsonMap;
  protoPayload?: JsonMap;
}

/** The parameters to `entries.write`. */
export interface WriteLogEntriesRequest extends Resource {
  logName?: string;
  resource?: MonitoredResource;
  labels?: Record<string, string>;
  entries?: LogEntry[];
  partialSuccess?: boolean;
  dryRun?: boolean;
}

/** Result returned from `entries.write`. */
export type WriteLogEntriesResponse = Resource;

/** The parameters to `entries.list`. */
export interface ListLogEntriesRequest extends Resource {
  resourceNames?: string[];
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
  projectIds?: string[];
}

/** Result returned from `entries.list`. */
export interface ListLogEntriesResponse extends Resource {
  entries?: LogEntry[];
  nextPageToken?: string;
}

/** The parameters to `entries.tail`. */
export interface TailLogEntriesRequest extends Resource {
  resourceNames?: string[];
  filter?: string;
  bufferWindow?: string;
}

/** Information about entries omitted from a tail session. */
export interface SuppressionInfo extends Resource {
  reason?: "REASON_UNSPECIFIED" | "RATE_LIMIT" | "NOT_CONSUMED";
  suppressedCount?: number;
}

/** Result returned from `entries.tail`. */
export interface TailLogEntriesResponse extends Resource {
  entries?: LogEntry[];
  suppressionInfo?: SuppressionInfo[];
}

/** The parameters to `entries.copy`. */
export interface CopyLogEntriesRequest extends Resource {
  name?: string;
  filter?: string;
  destination?: string;
}

/** Describes a repository in which log entries are stored. */
export interface LogBucket extends Resource {
  name?: string;
  description?: string;
  createTime?: string;
  updateTime?: string;
  retentionDays?: number;
  locked?: boolean;
  lifecycleState?: LifecycleState;
  analyticsEnabled?: boolean;
  restrictedFields?: string[];
  cmekSettings?: CmekSettings;
}

/** Describes a view over log entries in a bucket. */
export interface LogView extends Resource {
  name?: string;
  description?: string;
  createTime?: string;
  updateTime?: string;
  filter?: string;
}

/** Customer-managed encryption key settings. */
export interface CmekSettings extends Resource {
  name?: string;
  kmsKeyName?: string;
  kmsKeyVersionName?: string;
  serviceAccountId?: string;
}

/** Describes the settings associated with a project, folder or organization. */
export interface Settings extends Resource {
  name?: string;
  kmsKeyName?: string;
  kmsServiceAccountId?: string;
  storageLocation?: string;
  disableDefaultSink?: boolean;
  loggingServiceAccountId?: string;
}

/** A set of log entries filtered out by a sink. */
export interface LogExclusion extends Resource {
  name?: string;
  description?: string;
  filter?: string;
  disabled?: boolean;
  createTime?: string;
  updateTime?: string;
}

/** A logs-based metric. */
export interface LogMetric extends Resource {
  name?: string;
  description?: string;
  filter?: string;
  disabled?: boolean;
  bucketName?: string;
  valueExtractor?: string;
  labelExtractors?: Record<string, string>;
  createTime?: string;
  updateTime?: string;
  version?: "V2" | "V1";
}

/** A sink used to export log entries to a destination. */
export interface LogSink extends Resource {
  name?: string;
  destination?: string;
  filter?: string;
  description?: string;
  disabled?: boolean;
  exclusions?: LogExclusion[];
  includeChildren?: boolean;
  createTime?: string;
  updateTime?: string;
  writerIdentity?: string;
  bigqueryOptions?: Resource;
}

/** A link connected to an analytics-enabled bucket. */
export interface Link extends Resource {
  name?: string;
  description?: string;
  createTime?: string;
  lifecycleState?: LifecycleState;
  bigqueryDataset?: Resource;
}

/** A query saved by a user. */
export interface SavedQuery extends Resource {
  name?: string;
  description?: string;
  displayName?: string;
  createTime?: string;
  updateTime?: string;
  visibility?: "VISIBILITY_UNSPECIFIED" | "PRIVATE" | "SHARED";
  loggingQuery?: Resource;
  opsAnalyticsQuery?: Resource;
}

/** The request message for cancelling an operation. */
export type CancelOperationRequest = Resource;

/** The parameters to `buckets.undelete`. */
export type UndeleteBucketRequest = Resource;

/** A Google Cloud location. */
export interface Location extends Resource {
  name?: string;
  locationId?: string;
  displayName?: string;
  labels?: Record<string, string>;
  metadata?: JsonMap;
}

/** Response message for listing locations. */
export interface ListLocationsResponse extends Resource {
  locations?: Location[];
  nextPageToken?: string;
}

/** Response message for listing operations. */
export interface ListOperationsResponse extends Resource {
  operations?: Operation[];
  nextPageToken?: string;
}

/** Response from listing buckets. */
export interface ListBucketsResponse extends Resource {
  buckets?: LogBucket[];
  nextPageToken?: string;
}

/** Response from listing exclusions. */
export interface ListExclusionsResponse extends Resource {
  exclusions?: LogExclusion[];
  nextPageToken?: string;
}

/** Response from listing links. */
export interface ListLinksResponse extends Resource {
  links?: Link[];
  nextPageToken?: string;
}

/** Response from listing log names. */
export interface ListLogsResponse extends Resource {
  logNames?: string[];
  nextPageToken?: string;
}

/** Response from listing logs-based metrics. */
export interface ListLogMetricsResponse extends Resource {
  metrics?: LogMetric[];
  nextPageToken?: string;
}

/** Response from listing recent queries. */
export interface ListRecentQueriesResponse extends Resource {
  recentQueries?: Resource[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** Response from listing saved queries. */
export interface ListSavedQueriesResponse extends Resource {
  savedQueries?: SavedQuery[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** Response from listing sinks. */
export interface ListSinksResponse extends Resource {
  sinks?: LogSink[];
  nextPageToken?: string;
}

/** Response from listing views. */
export interface ListViewsResponse extends Resource {
  views?: LogView[];
  nextPageToken?: string;
}

/** Response from listing monitored resource descriptors. */
export interface ListMonitoredResourceDescriptorsResponse extends Resource {
  resourceDescriptors?: MonitoredResourceDescriptor[];
  nextPageToken?: string;
}
