/**
 * Structural TypeScript types for the Google Connectors API v1 resources.
 *
 * The OpenAPI document is a Google discovery-style document: nearly every
 * resource is an open JSON object, so these interfaces model the documented
 * fields while leaving unknown server-side fields out of the way.
 */

/** A generic empty message, used as a request or response type. */
export interface Empty {}

/** The `google.rpc.Status` error model attached to failed operations. */
export interface Status {
  code?: number;
  message?: string;
  details?: Record<string, unknown>[];
}

/** A long-running operation returned by mutating Connectors calls. */
export interface Operation {
  name?: string;
  metadata?: Record<string, unknown>;
  done?: boolean;
  error?: Status;
  response?: Record<string, unknown>;
}

/** Metadata attached to a Connectors long-running operation. */
export interface OperationMetadata {
  createTime?: string;
  endTime?: string;
  target?: string;
  verb?: string;
  requestedCancellation?: boolean;
  statusMessage?: string;
  apiVersion?: string;
}

/** Request message for `Operations.CancelOperation`. */
export interface CancelOperationRequest {}

/** A Google Cloud location resource. */
export interface Location {
  name?: string;
  locationId?: string;
  displayName?: string;
  labels?: Record<string, string>;
  metadata?: Record<string, unknown>;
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

/** A textual CEL expression, optionally with title and description. */
export interface Expr {
  expression?: string;
  title?: string;
  description?: string;
  location?: string;
}

/** Associates a list of principals with a role. */
export interface Binding {
  role?: string;
  members?: string[];
  condition?: Expr;
}

/** Configuration for logging a single permission type. */
export interface AuditLogConfig {
  logType?: string;
  exemptedMembers?: string[];
}

/** Audit logging configuration for a service. */
export interface AuditConfig {
  service?: string;
  auditLogConfigs?: AuditLogConfig[];
}

/** An IAM policy attached to a Connectors resource. */
export interface Policy {
  version?: number;
  bindings?: Binding[];
  auditConfigs?: AuditConfig[];
  etag?: string;
}

/** Request message for `SetIamPolicy`. */
export interface SetIamPolicyRequest {
  policy?: Policy;
  updateMask?: string;
}

/** Request message for `TestIamPermissions`. */
export interface TestIamPermissionsRequest {
  permissions?: string[];
}

/** Response message for `TestIamPermissions`. */
export interface TestIamPermissionsResponse {
  permissions?: string[];
}

/** A Connectors connection: an instance of a connector. */
export interface Connection {
  name?: string;
  description?: string;
  connectorVersion?: string;
  configVariables?: Record<string, unknown>[];
  authConfig?: Record<string, unknown>;
  destinationConfigs?: Record<string, unknown>[];
  serviceAccount?: string;
  labels?: Record<string, string>;
  suspended?: boolean;
  createTime?: string;
  updateTime?: string;
}

/** Response message for `Connections.List`. */
export interface ListConnectionsResponse {
  connections?: Connection[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** A managed DNS zone owned by a connection. */
export interface ManagedZone {
  name?: string;
  description?: string;
  dns?: string;
  targetProject?: string;
  targetVpc?: string;
  labels?: Record<string, string>;
  createTime?: string;
  updateTime?: string;
}

/** Response message for `ManagedZones.List`. */
export interface ListManagedZonesResponse {
  managedZones?: ManagedZone[];
  nextPageToken?: string;
}

/** A customer-defined connector (BYOC). */
export interface CustomConnector {
  name?: string;
  displayName?: string;
  description?: string;
  customConnectorType?: string;
  activeConnectorVersions?: string[];
  labels?: Record<string, string>;
  logo?: string;
  createTime?: string;
  updateTime?: string;
}

/** Response message for `CustomConnectors.List`. */
export interface ListCustomConnectorsResponse {
  customConnectors?: CustomConnector[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** A specific version of a customer-defined connector. */
export interface CustomConnectorVersion {
  name?: string;
  authConfig?: Record<string, unknown>;
  backendVariableTemplates?: Record<string, unknown>[];
  destinationConfigs?: Record<string, unknown>[];
  enableBackendDestinationConfig?: boolean;
  serviceAccount?: string;
  specLocation?: string;
  state?: string;
  labels?: Record<string, string>;
  createTime?: string;
  updateTime?: string;
}

/** Response message for `CustomConnectorVersions.List`. */
export interface ListCustomConnectorVersionsResponse {
  customConnectorVersions?: CustomConnectorVersion[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** A Private Service Connect endpoint attachment. */
export interface EndpointAttachment {
  name?: string;
  description?: string;
  serviceAttachment?: string;
  endpointIp?: string;
  labels?: Record<string, string>;
  createTime?: string;
  updateTime?: string;
}

/** Response message for `EndpointAttachments.List`. */
export interface ListEndpointAttachmentsResponse {
  endpointAttachments?: EndpointAttachment[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** A subscription delivering connector events to a destination. */
export interface EventSubscription {
  name?: string;
  eventTypeId?: string;
  destination?: Record<string, unknown>;
  jms?: Record<string, unknown>;
  subscriber?: string;
  subscriberLink?: string;
  status?: Record<string, unknown>;
  createTime?: string;
  updateTime?: string;
}

/** Response message for `EventSubscriptions.List`. */
export interface ListEventSubscriptionsResponse {
  eventSubscriptions?: EventSubscription[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** An event type published by a connector version. */
export interface EventType {
  name?: string;
  eventTypeId?: string;
  entityType?: string;
  eventPayloadSchema?: string;
  enrichedEventPayloadSchema?: string;
  idPath?: string;
  createTime?: string;
  updateTime?: string;
}

/** Response message for `EventTypes.List`. */
export interface ListEventTypesResponse {
  eventTypes?: EventType[];
  nextPageToken?: string;
}

/** A provider that publishes connectors. */
export interface Provider {
  name?: string;
  displayName?: string;
  description?: string;
  documentationUri?: string;
  externalUri?: string;
  launchStage?: string;
  labels?: Record<string, string>;
  webAssetsLocation?: string;
  createTime?: string;
  updateTime?: string;
}

/** Response message for `Providers.List`. */
export interface ListProvidersResponse {
  providers?: Provider[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** A specific connector type published by a provider. */
export interface Connector {
  name?: string;
  displayName?: string;
  description?: string;
  documentationUri?: string;
  externalUri?: string;
  launchStage?: string;
  labels?: Record<string, string>;
  webAssetsLocation?: string;
  createTime?: string;
  updateTime?: string;
}

/** Response message for `Connectors.List`. */
export interface ListConnectorsResponse {
  connectors?: Connector[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** A specific version of a connector. */
export interface ConnectorVersion {
  name?: string;
  displayName?: string;
  releaseVersion?: string;
  launchStage?: string;
  labels?: Record<string, string>;
  authConfigTemplates?: Record<string, unknown>[];
  configVariableTemplates?: Record<string, unknown>[];
  destinationConfigTemplates?: Record<string, unknown>[];
  createTime?: string;
  updateTime?: string;
}

/** Response message for `ConnectorVersions.List`. */
export interface ListConnectorVersionsResponse {
  connectorVersions?: ConnectorVersion[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** Schema of a runtime action exposed by a connection. */
export interface RuntimeActionSchema {
  action?: string;
  description?: string;
  displayName?: string;
  inputJsonSchema?: Record<string, unknown>;
  resultJsonSchema?: Record<string, unknown>;
  inputParameters?: Record<string, unknown>[];
  resultMetadata?: Record<string, unknown>[];
}

/** Response message for `RuntimeActionSchemas.List`. */
export interface ListRuntimeActionSchemasResponse {
  runtimeActionSchemas?: RuntimeActionSchema[];
  nextPageToken?: string;
}

/** Schema of a runtime entity exposed by a connection. */
export interface RuntimeEntitySchema {
  entity?: string;
  fields?: Record<string, unknown>[];
  jsonSchema?: Record<string, unknown>;
}

/** Response message for `RuntimeEntitySchemas.List`. */
export interface ListRuntimeEntitySchemasResponse {
  runtimeEntitySchemas?: RuntimeEntitySchema[];
  nextPageToken?: string;
}

/** Response message for `ConnectionSchemaMetadata.ListActions`. */
export interface ListActionsResponse {
  actions?: RuntimeActionSchema[];
  nextPageToken?: string;
}

/** Response message for `ConnectionSchemaMetadata.ListEntityTypes`. */
export interface ListEntityTypesResponse {
  entityTypes?: RuntimeEntitySchema[];
  nextPageToken?: string;
}

/** Request message for `ConnectionSchemaMetadata.Refresh`. */
export interface RefreshConnectionSchemaMetadataRequest {}

/** Request message for `Connections.RepairEventing`. */
export interface RepairEventingRequest {}

/** Request message for `EventSubscriptions.Retry`. */
export interface RetryEventSubscriptionRequest {}

/** Request message for `Connections.ListenEvent`. */
export interface ListenEventRequest {
  payload?: Record<string, unknown>;
}

/** Response message for `Connections.ListenEvent`. */
export interface ListenEventResponse {}
