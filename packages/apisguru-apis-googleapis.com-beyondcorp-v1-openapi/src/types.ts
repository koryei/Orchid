/**
 * TypeScript types for the Google Cloud BeyondCorp API v1.
 *
 * Every interface below mirrors a schema of
 * `specs/valid/apisguru-apis-googleapis.com-beyondcorp-v1-openapi.json`.
 * Free-form JSON maps use {@link JsonMap} so no `any` leaks into the SDK.
 */

/** A free-form JSON object, used for `additionalProperties` maps and `@type` payloads. */
export type JsonMap = Record<string, unknown>;

/** A generic empty message, mirroring `google.protobuf.Empty`. */
export type Empty = Record<string, never>;

/** The canonical error model returned by Google APIs. */
export interface GoogleRpcStatus {
  /** The status code, an enum value of `google.rpc.Code`. */
  code?: number;
  /** Developer-facing English error message. */
  message?: string;
  /** Messages carrying error details. */
  details?: JsonMap[];
}

/** A long-running operation returned by mutating calls. */
export interface GoogleLongrunningOperation {
  /** Server-assigned operation name. */
  name?: string;
  /** Service-specific metadata, typically progress information. */
  metadata?: JsonMap;
  /** True once the operation completed and `error` or `response` is available. */
  done?: boolean;
  /** The error result in case of failure or cancellation. */
  error?: GoogleRpcStatus;
  /** The normal, successful response of the operation. */
  response?: JsonMap;
}

/** The response message for `Operations.ListOperations`. */
export interface GoogleLongrunningListOperationsResponse {
  /** A list of operations matching the specified filter. */
  operations?: GoogleLongrunningOperation[];
  /** The standard list next-page token. */
  nextPageToken?: string;
}

/** The request message for `Operations.CancelOperation`. */
export type GoogleLongrunningCancelOperationRequest = Record<string, never>;

/** A resource that represents a Google Cloud location. */
export interface GoogleCloudLocationLocation {
  /** Resource name for the location. */
  name?: string;
  /** The canonical id for this location, for example `us-east1`. */
  locationId?: string;
  /** The friendly name for this location, typically a nearby city name. */
  displayName?: string;
  /** Cross-service attributes for the location. */
  labels?: Record<string, string>;
  /** Service-specific metadata, for example the available capacity. */
  metadata?: JsonMap;
}

/** The response message for `Locations.ListLocations`. */
export interface GoogleCloudLocationListLocationsResponse {
  /** A list of locations matching the specified filter. */
  locations?: GoogleCloudLocationLocation[];
  /** The standard list next-page token. */
  nextPageToken?: string;
}

/** Health information for an app connector resource and its sub-level resources. */
export interface GoogleCloudBeyondcorpAppconnectorsV1ResourceInfo {
  /** Unique id for the resource. */
  id?: string;
  /** Overall health status, derived from the sub level resources. */
  status?:
    | "HEALTH_STATUS_UNSPECIFIED"
    | "HEALTHY"
    | "UNHEALTHY"
    | "UNRESPONSIVE"
    | "DEGRADED"
    | (string & {});
  /** Specific details for the resource. */
  resource?: JsonMap;
  /** The timestamp at which the info was collected. */
  time?: string;
  /** Info for the sub level resources. */
  sub?: GoogleCloudBeyondcorpAppconnectorsV1ResourceInfo[];
}

/** Request to report the status of a connector. */
export interface GoogleCloudBeyondcorpAppconnectorsV1ReportStatusRequest {
  /** Optional request id used for idempotency. */
  requestId?: string;
  /** Resource info of the connector. */
  resourceInfo?: GoogleCloudBeyondcorpAppconnectorsV1ResourceInfo;
  /** Optional dry-run flag. */
  validateOnly?: boolean;
}

/** A GCP service account principal. */
export interface GoogleCloudBeyondcorpAppconnectorsV1AppConnectorPrincipalInfoServiceAccount {
  /** Email address of the service account. */
  email?: string;
}

/** Identity information about an app connector. */
export interface GoogleCloudBeyondcorpAppconnectorsV1AppConnectorPrincipalInfo {
  /** A GCP service account. */
  serviceAccount?: GoogleCloudBeyondcorpAppconnectorsV1AppConnectorPrincipalInfoServiceAccount;
}

/** A BeyondCorp connector resource facing the application environment. */
export interface GoogleCloudBeyondcorpAppconnectorsV1AppConnector {
  /** Unique resource name of the AppConnector. */
  name?: string;
  /** Output only. Timestamp when the resource was created. */
  createTime?: string;
  /** Output only. Timestamp when the resource was last modified. */
  updateTime?: string;
  /** Optional user-provided name, at most 64 characters. */
  displayName?: string;
  /** Optional resource labels. */
  labels?: Record<string, string>;
  /** Principal information about the identity of the AppConnector. */
  principalInfo?: GoogleCloudBeyondcorpAppconnectorsV1AppConnectorPrincipalInfo;
  /** Optional resource info of the connector. */
  resourceInfo?: GoogleCloudBeyondcorpAppconnectorsV1ResourceInfo;
  /** Output only. The current state of the AppConnector. */
  state?: "STATE_UNSPECIFIED" | "CREATING" | "CREATED" | "UPDATING" | "DELETING" | "DOWN" | (string & {});
  /** Output only. A unique identifier generated by the system. */
  uid?: string;
}

/** Control-plane container images to run for a connector. */
export interface GoogleCloudBeyondcorpAppconnectorsV1ImageConfig {
  /** The stable image the remote agent falls back to. */
  stableImage?: string;
  /** The initial image the remote agent attempts to run. */
  targetImage?: string;
}

/** Pub/Sub configuration used to notify a connector. */
export interface GoogleCloudBeyondcorpAppconnectorsV1NotificationConfigCloudPubSubNotificationConfig {
  /** The Pub/Sub subscription the AppConnector uses to receive notifications. */
  pubsubSubscription?: string;
}

/** Notification mechanisms for the instance agent. */
export interface GoogleCloudBeyondcorpAppconnectorsV1NotificationConfig {
  /** Cloud Pub/Sub configuration to receive notifications. */
  pubsubNotification?: GoogleCloudBeyondcorpAppconnectorsV1NotificationConfigCloudPubSubNotificationConfig;
}

/** Instance configuration of an AppConnector. */
export interface GoogleCloudBeyondcorpAppconnectorsV1AppConnectorInstanceConfig {
  /** Control plane images to run. */
  imageConfig?: GoogleCloudBeyondcorpAppconnectorsV1ImageConfig;
  /** The SLM instance agent configuration. */
  instanceConfig?: JsonMap;
  /** Notification mechanism the remote instance subscribes to. */
  notificationConfig?: GoogleCloudBeyondcorpAppconnectorsV1NotificationConfig;
  /** Monotonically increasing sequence number maintained by the API provider. */
  sequenceNumber?: string;
}

/** Response message for `BeyondCorp.ResolveInstanceConfig`. */
export interface GoogleCloudBeyondcorpAppconnectorsV1ResolveInstanceConfigResponse {
  /** The resolved instance configuration. */
  instanceConfig?: GoogleCloudBeyondcorpAppconnectorsV1AppConnectorInstanceConfig;
}

/** Response message for `BeyondCorp.ListAppConnectors`. */
export interface GoogleCloudBeyondcorpAppconnectorsV1ListAppConnectorsResponse {
  /** The AppConnectors in the project. */
  appConnectors?: GoogleCloudBeyondcorpAppconnectorsV1AppConnector[];
  /** Token to retrieve the next page of results. */
  nextPageToken?: string;
  /** Locations that could not be reached. */
  unreachable?: string[];
}

/** A remote application endpoint for an AppConnection. */
export interface GoogleCloudBeyondcorpAppconnectionsV1AppConnectionApplicationEndpoint {
  /** Hostname or IP address of the remote application endpoint. */
  host?: string;
  /** Port of the remote application endpoint. */
  port?: number;
}

/** Gateway component of an AppConnection. */
export interface GoogleCloudBeyondcorpAppconnectionsV1AppConnectionGateway {
  /** AppGateway name in `projects/{p}/locations/{l}/appGateways/{g}` form. */
  appGateway?: string;
  /** Output only. Ingress port reserved on the gateway. */
  ingressPort?: number;
  /** Output only. L7 private service connection for this resource. */
  l7psc?: string;
  /** The type of hosting used by the gateway. */
  type?: "TYPE_UNSPECIFIED" | "GCP_REGIONAL_MIG" | (string & {});
  /** Output only. Server-defined URI for this resource. */
  uri?: string;
}

/** A BeyondCorp AppConnection resource. */
export interface GoogleCloudBeyondcorpAppconnectionsV1AppConnection {
  /** Address of the remote application endpoint. */
  applicationEndpoint?: GoogleCloudBeyondcorpAppconnectionsV1AppConnectionApplicationEndpoint;
  /** Connectors authorised to be associated with this AppConnection. */
  connectors?: string[];
  /** Output only. Timestamp when the resource was created. */
  createTime?: string;
  /** Optional user-provided name, at most 64 characters. */
  displayName?: string;
  /** Optional gateway used by the AppConnection. */
  gateway?: GoogleCloudBeyondcorpAppconnectionsV1AppConnectionGateway;
  /** Optional resource labels. */
  labels?: Record<string, string>;
  /** Unique resource name of the AppConnection. */
  name?: string;
  /** Output only. The current state of the AppConnection. */
  state?: "STATE_UNSPECIFIED" | "CREATING" | "CREATED" | "UPDATING" | "DELETING" | "DOWN" | (string & {});
  /** The type of network connectivity used by the AppConnection. */
  type?: "TYPE_UNSPECIFIED" | "TCP_PROXY" | (string & {});
  /** Output only. A unique identifier generated by the system. */
  uid?: string;
  /** Output only. Timestamp when the resource was last modified. */
  updateTime?: string;
}

/** Response message for `BeyondCorp.ListAppConnections`. */
export interface GoogleCloudBeyondcorpAppconnectionsV1ListAppConnectionsResponse {
  /** The AppConnections in the project. */
  appConnections?: GoogleCloudBeyondcorpAppconnectionsV1AppConnection[];
  /** Token to retrieve the next page of results. */
  nextPageToken?: string;
  /** Locations that could not be reached. */
  unreachable?: string[];
}

/** Details of a resolved AppConnection. */
export interface GoogleCloudBeyondcorpAppconnectionsV1ResolveAppConnectionsResponseAppConnectionDetails {
  /** A BeyondCorp AppConnection in the project. */
  appConnection?: GoogleCloudBeyondcorpAppconnectionsV1AppConnection;
  /** Most recent VM instances when the connection type is `GCP_REGIONAL_MIG`. */
  recentMigVms?: string[];
}

/** Response message for `BeyondCorp.ResolveAppConnections`. */
export interface GoogleCloudBeyondcorpAppconnectionsV1ResolveAppConnectionsResponse {
  /** The AppConnections with details in the project. */
  appConnectionDetails?: GoogleCloudBeyondcorpAppconnectionsV1ResolveAppConnectionsResponseAppConnectionDetails[];
  /** Token to retrieve the next page of results. */
  nextPageToken?: string;
  /** Locations that could not be reached. */
  unreachable?: string[];
}

/** An allocated connection of an AppGateway. */
export interface AllocatedConnection {
  /** The ingress port of the allocated connection. */
  ingressPort?: number;
  /** The PSC uri of the allocated connection. */
  pscUri?: string;
}

/** A BeyondCorp AppGateway resource. */
export interface AppGateway {
  /** Output only. Connections allocated for the gateway. */
  allocatedConnections?: AllocatedConnection[];
  /** Output only. Timestamp when the resource was created. */
  createTime?: string;
  /** Optional user-provided name, at most 64 characters. */
  displayName?: string;
  /** The type of hosting used by the AppGateway. */
  hostType?: "HOST_TYPE_UNSPECIFIED" | "GCP_REGIONAL_MIG" | (string & {});
  /** Optional resource labels. */
  labels?: Record<string, string>;
  /** Unique resource name of the AppGateway. */
  name?: string;
  /** Output only. The current state of the AppGateway. */
  state?: "STATE_UNSPECIFIED" | "CREATING" | "CREATED" | "UPDATING" | "DELETING" | "DOWN" | (string & {});
  /** The type of network connectivity used by the AppGateway. */
  type?: "TYPE_UNSPECIFIED" | "TCP_PROXY" | (string & {});
  /** Output only. A unique identifier generated by the system. */
  uid?: string;
  /** Output only. Timestamp when the resource was last modified. */
  updateTime?: string;
  /** Output only. Server-defined URI for this resource. */
  uri?: string;
}

/** Response message for `BeyondCorp.ListAppGateways`. */
export interface ListAppGatewaysResponse {
  /** The AppGateways in the project. */
  appGateways?: AppGateway[];
  /** Token to retrieve the next page of results. */
  nextPageToken?: string;
  /** Locations that could not be reached. */
  unreachable?: string[];
}

/** Represents a textual expression in the Common Expression Language. */
export interface GoogleTypeExpr {
  /** Textual representation of the expression. */
  expression?: string;
  /** Title for the expression. */
  title?: string;
  /** Longer description of the expression. */
  description?: string;
  /** Location of the expression for error reporting. */
  location?: string;
}

/** Associates members (principals) with a role. */
export interface GoogleIamV1Binding {
  /** Role assigned to the members, for example `roles/viewer`. */
  role?: string;
  /** Principals requesting access. */
  members?: string[];
  /** Condition that must evaluate to true for this binding to apply. */
  condition?: GoogleTypeExpr;
}

/** Configuration of audit logging for one log type. */
export interface GoogleIamV1AuditLogConfig {
  /** The log type this config enables. */
  logType?: "LOG_TYPE_UNSPECIFIED" | "ADMIN_READ" | "DATA_WRITE" | "DATA_READ" | (string & {});
  /** Identities exempted from logging. */
  exemptedMembers?: string[];
}

/** Audit configuration for a service. */
export interface GoogleIamV1AuditConfig {
  /** Service enabled for audit logging, for example `storage.googleapis.com`. */
  service?: string;
  /** Logging configuration for each type of permission. */
  auditLogConfigs?: GoogleIamV1AuditLogConfig[];
}

/** An Identity and Access Management policy. */
export interface GoogleIamV1Policy {
  /** Specifies the format of the policy. */
  version?: number;
  /** Associates a list of members with a role. */
  bindings?: GoogleIamV1Binding[];
  /** Cloud audit logging configuration for this policy. */
  auditConfigs?: GoogleIamV1AuditConfig[];
  /** Used for optimistic concurrency control. */
  etag?: string;
}

/** Request message for `SetIamPolicy`. */
export interface GoogleIamV1SetIamPolicyRequest {
  /** The complete policy to be applied to the resource. */
  policy?: GoogleIamV1Policy;
  /** Field mask specifying which fields of the policy to modify. */
  updateMask?: string;
}

/** Request message for `TestIamPermissions`. */
export interface GoogleIamV1TestIamPermissionsRequest {
  /** The set of permissions to check for the resource. */
  permissions?: string[];
}

/** Response message for `TestIamPermissions`. */
export interface GoogleIamV1TestIamPermissionsResponse {
  /** A subset of the requested permissions that the caller is allowed. */
  permissions?: string[];
}
