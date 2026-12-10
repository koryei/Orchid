/**
 * TypeScript types mirroring the Eventarc v1 OpenAPI schemas
 * (`specs/valid/apisguru-apis-googleapis.com-eventarc-v1-openapi.json`).
 *
 * Every interface is structural, JSON-shaped and free of runtime dependencies
 * so it can be re-used by both the zero-dependency SDK client and the MCP server.
 */

/** Arbitrary JSON object, used for opaque Google API maps. */
export type JsonObject = Record<string, unknown>;

/** A generic empty message. */
export type Empty = Record<string, unknown>;

/** The request message for `Operations.CancelOperation`. */
export type GoogleLongrunningCancelOperationRequest = Record<string, unknown>;

/** The `Status` type defines a logical error model used by gRPC and REST APIs. */
export interface GoogleRpcStatus {
  /** The status code, an enum value of `google.rpc.Code`. */
  code?: number;
  /** A developer-facing error message in English. */
  message?: string;
  /** Messages carrying the error details. */
  details?: JsonObject[];
}

/** This resource represents a long-running operation. */
export interface GoogleLongrunningOperation {
  /** The server-assigned name, unique within the service that returns it. */
  name?: string;
  /** Service-specific metadata associated with the operation. */
  metadata?: JsonObject;
  /** `false` while in progress, `true` once complete. */
  done?: boolean;
  /** The error result of the operation in case of failure or cancellation. */
  error?: GoogleRpcStatus;
  /** The normal, successful response of the operation. */
  response?: JsonObject;
}

/** The response message for `Operations.ListOperations`. */
export interface GoogleLongrunningListOperationsResponse {
  /** A list of operations matching the specified filter. */
  operations?: GoogleLongrunningOperation[];
  /** The standard List next-page token. */
  nextPageToken?: string;
}

/** A resource that represents a Google Cloud location. */
export interface Location {
  /** Resource name for the location. */
  name?: string;
  /** The canonical id for this location, for example `"us-east1"`. */
  locationId?: string;
  /** The friendly name for this location, typically a nearby city name. */
  displayName?: string;
  /** Cross-service attributes for the location. */
  labels?: Record<string, string>;
  /** Service-specific metadata. */
  metadata?: JsonObject;
}

/** The response message for `Locations.ListLocations`. */
export interface ListLocationsResponse {
  /** A list of locations that matches the specified filter. */
  locations?: Location[];
  /** The standard List next-page token. */
  nextPageToken?: string;
}

/** Represents a textual expression in the Common Expression Language syntax. */
export interface Expr {
  /** Textual representation of an expression in CEL syntax. */
  expression?: string;
  /** Title for the expression, a short string describing its purpose. */
  title?: string;
  /** Description of the expression. */
  description?: string;
  /** String indicating the location of the expression for error reporting. */
  location?: string;
}

/** Specifies the audit configuration for a service. */
export interface AuditConfig {
  /** The configuration for logging of each type of permission. */
  auditLogConfigs?: AuditLogConfig[];
  /** A service enabled for audit logging, or `allServices`. */
  service?: string;
}

/** The log type that an audit log configuration enables. */
export type AuditLogType = "LOG_TYPE_UNSPECIFIED" | "ADMIN_READ" | "DATA_WRITE" | "DATA_READ";

/** Provides the configuration for logging a type of permissions. */
export interface AuditLogConfig {
  /** Identities that do not cause logging for this type of permission. */
  exemptedMembers?: string[];
  /** The log type that this config enables. */
  logType?: AuditLogType;
}

/** Associates `members`, or principals, with a `role`. */
export interface Binding {
  /** The condition associated with this binding. */
  condition?: Expr;
  /** Principals requesting access for a Google Cloud resource. */
  members?: string[];
  /** Role assigned to the list of `members`. */
  role?: string;
}

/** An Identity and Access Management (IAM) policy. */
export interface Policy {
  /** Cloud audit logging configuration for this policy. */
  auditConfigs?: AuditConfig[];
  /** Associates a list of principals with a role. */
  bindings?: Binding[];
  /** Used for optimistic concurrency control. */
  etag?: string;
  /** Specifies the format of the policy. */
  version?: number;
}

/** Request message for `SetIamPolicy`. */
export interface SetIamPolicyRequest {
  /** The complete policy to be applied to the resource. */
  policy?: Policy;
  /** A FieldMask specifying which fields of the policy to modify. */
  updateMask?: string;
}

/** Request message for `TestIamPermissions`. */
export interface TestIamPermissionsRequest {
  /** The set of permissions to check for the resource. */
  permissions?: string[];
}

/** Response message for `TestIamPermissions`. */
export interface TestIamPermissionsResponse {
  /** A subset of the requested permissions that the caller is allowed. */
  permissions?: string[];
}

/** A representation of the Channel resource. */
export type ChannelState = "STATE_UNSPECIFIED" | "PENDING" | "ACTIVE" | "INACTIVE";

/** A representation of the Channel resource. */
export interface Channel {
  /** The activation token for the channel. */
  activationToken?: string;
  /** The creation time. */
  createTime?: string;
  /** Resource name of a KMS crypto key used to encrypt event data. */
  cryptoKeyName?: string;
  /** The resource name of the channel. */
  name?: string;
  /** The name of the event provider associated with the channel. */
  provider?: string;
  /** The Pub/Sub topic created and managed by Eventarc. */
  pubsubTopic?: string;
  /** The state of the Channel. */
  state?: ChannelState;
  /** Server assigned unique identifier for the channel. */
  uid?: string;
  /** The last-modified time. */
  updateTime?: string;
}

/** The response message for the `ListChannels` method. */
export interface ListChannelsResponse {
  /** The requested channels. */
  channels?: Channel[];
  /** A page token that can be sent to request the next page. */
  nextPageToken?: string;
  /** Unreachable resources, if any. */
  unreachable?: string[];
}

/** A representation of the ChannelConnection resource. */
export interface ChannelConnection {
  /** Activation token for the channel. */
  activationToken?: string;
  /** The name of the connected subscriber Channel. */
  channel?: string;
  /** The creation time. */
  createTime?: string;
  /** The name of the connection. */
  name?: string;
  /** Server assigned ID of the resource. */
  uid?: string;
  /** The last-modified time. */
  updateTime?: string;
}

/** The response message for the `ListChannelConnections` method. */
export interface ListChannelConnectionsResponse {
  /** The requested channel connections. */
  channelConnections?: ChannelConnection[];
  /** A page token that can be sent to request the next page. */
  nextPageToken?: string;
  /** Unreachable resources, if any. */
  unreachable?: string[];
}

/** A representation of the FilteringAttribute resource. */
export interface FilteringAttribute {
  /** Attribute used for filtering the event type. */
  attribute?: string;
  /** Description of the purpose of the attribute. */
  description?: string;
  /** If true, the attribute accepts matching expressions in the PathPattern format. */
  pathPatternSupported?: boolean;
  /** If true, triggers for this provider should always specify a filter on these attributes. */
  required?: boolean;
}

/** A representation of the event type resource. */
export interface EventType {
  /** Human friendly description of what the event type is about. */
  description?: string;
  /** URI for the event schema. */
  eventSchemaUri?: string;
  /** Filtering attributes for the event type. */
  filteringAttributes?: FilteringAttribute[];
  /** The full name of the event type. */
  type?: string;
}

/** A representation of the Provider resource. */
export interface Provider {
  /** Human friendly name for the Provider. */
  displayName?: string;
  /** Event types for this provider. */
  eventTypes?: EventType[];
  /** The provider resource name. */
  name?: string;
}

/** The response message for the `ListProviders` method. */
export interface ListProvidersResponse {
  /** A page token that can be sent to request the next page. */
  nextPageToken?: string;
  /** The requested providers. */
  providers?: Provider[];
  /** Unreachable resources, if any. */
  unreachable?: string[];
}

/** Represents a Cloud Run destination. */
export interface CloudRun {
  /** The relative path on the Cloud Run service the events should be sent to. */
  path?: string;
  /** The region the Cloud Run service is deployed in. */
  region?: string;
  /** The name of the Cloud Run service being addressed. */
  service?: string;
}

/** Represents a GKE destination. */
export interface GKE {
  /** The name of the cluster the GKE service is running in. */
  cluster?: string;
  /** The Google Compute Engine location in which the cluster resides. */
  location?: string;
  /** The namespace the GKE service is running in. */
  namespace?: string;
  /** The relative path on the GKE service the events should be sent to. */
  path?: string;
  /** Name of the GKE service. */
  service?: string;
}

/** Represents a HTTP endpoint destination. */
export interface HttpEndpoint {
  /** The URI of the HTTP endpoint. */
  uri?: string;
}

/** Represents a network config used for destination resolution and connectivity. */
export interface NetworkConfig {
  /** Name of the NetworkAttachment that allows access to the destination VPC. */
  networkAttachment?: string;
}

/** Represents a target of an invocation over HTTP. */
export interface Destination {
  /** The Cloud Function resource name. */
  cloudFunction?: string;
  /** Cloud Run fully-managed resource that receives the events. */
  cloudRun?: CloudRun;
  /** A GKE service capable of receiving events. */
  gke?: GKE;
  /** An HTTP endpoint destination described by an URI. */
  httpEndpoint?: HttpEndpoint;
  /** Network config used to resolve and connect to the destination. */
  networkConfig?: NetworkConfig;
  /** The resource name of the Workflow whose Executions are triggered by the events. */
  workflow?: string;
}

/** Represents a Pub/Sub transport. */
export interface Pubsub {
  /** The name of the Pub/Sub subscription created and managed by Eventarc. */
  subscription?: string;
  /** The name of the Pub/Sub topic created and managed by Eventarc. */
  topic?: string;
}

/** Represents the transport intermediaries created for the trigger. */
export interface Transport {
  /** The Pub/Sub topic and subscription used as a transport intermediary. */
  pubsub?: Pubsub;
}

/** Filters events based on exact matches on the CloudEvents attributes. */
export interface EventFilter {
  /** The name of a CloudEvents attribute. */
  attribute?: string;
  /** The operator used for matching the events with the value of the filter. */
  operator?: string;
  /** The value for the attribute. */
  value?: string;
}

/** The canonical code of a trigger state condition. */
export type StateConditionCode =
  | "OK"
  | "CANCELLED"
  | "UNKNOWN"
  | "INVALID_ARGUMENT"
  | "DEADLINE_EXCEEDED"
  | "NOT_FOUND"
  | "ALREADY_EXISTS"
  | "PERMISSION_DENIED"
  | "UNAUTHENTICATED"
  | "RESOURCE_EXHAUSTED"
  | "FAILED_PRECONDITION"
  | "ABORTED"
  | "OUT_OF_RANGE"
  | "UNIMPLEMENTED"
  | "INTERNAL"
  | "UNAVAILABLE"
  | "DATA_LOSS";

/** A condition that is part of the trigger state computation. */
export interface StateCondition {
  /** The canonical code of the condition. */
  code?: StateConditionCode;
  /** Human-readable message. */
  message?: string;
}

/** A representation of the trigger resource. */
export interface Trigger {
  /** The name of the channel associated with the trigger. */
  channel?: string;
  /** The reason(s) why a trigger is in FAILED state. */
  conditions?: Record<string, StateCondition>;
  /** The creation time. */
  createTime?: string;
  /** Destination specifies where the events should be sent to. */
  destination?: Destination;
  /** The checksum computed by the server based on the value of other fields. */
  etag?: string;
  /** The type of payload in MIME format expected from the CloudEvent data field. */
  eventDataContentType?: string;
  /** The list of filters that applies to event attributes. */
  eventFilters?: EventFilter[];
  /** User labels attached to the trigger. */
  labels?: Record<string, string>;
  /** The resource name of the trigger. */
  name?: string;
  /** The IAM service account email associated with the trigger. */
  serviceAccount?: string;
  /** The transport intermediary used to deliver messages. */
  transport?: Transport;
  /** Server-assigned unique identifier for the trigger. */
  uid?: string;
  /** The last-modified time. */
  updateTime?: string;
}

/** The response message for the `ListTriggers` method. */
export interface ListTriggersResponse {
  /** A page token that can be sent to request the next page. */
  nextPageToken?: string;
  /** The requested triggers. */
  triggers?: Trigger[];
  /** Unreachable resources, if any. */
  unreachable?: string[];
}

/** A GoogleChannelConfig stores custom settings respected by first-party triggers. */
export interface GoogleChannelConfig {
  /** Resource name of a KMS crypto key used to encrypt/decrypt event data. */
  cryptoKeyName?: string;
  /** The resource name of the config. */
  name?: string;
  /** The last-modified time. */
  updateTime?: string;
}

/** Represents the metadata of a long-running operation. */
export interface OperationMetadata {
  /** API version used to start the operation. */
  apiVersion?: string;
  /** The time the operation was created. */
  createTime?: string;
  /** The time the operation finished running. */
  endTime?: string;
  /** Whether the user has requested cancellation of the operation. */
  requestedCancellation?: boolean;
  /** Human-readable status of the operation, if any. */
  statusMessage?: string;
  /** Server-defined resource path for the target of the operation. */
  target?: string;
  /** Name of the verb executed by the operation. */
  verb?: string;
}
