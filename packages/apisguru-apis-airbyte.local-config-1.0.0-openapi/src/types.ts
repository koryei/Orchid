/**
 * TypeScript types for the Airbyte Configuration API (info.version 1.0.0).
 *
 * Derived from the OpenAPI 3.0 document at
 * `specs/valid/apisguru-apis-airbyte.local-config-1.0.0-openapi.json`
 * (`https://raw.githubusercontent.com/airbytehq/airbyte/master/airbyte-api/src/main/openapi/config.yaml`).
 *
 * Only the shapes that are useful to SDK consumers are modelled explicitly;
 * free-form JSON payloads use {@link JsonObject} so callers can narrow them.
 */

/** A JSON primitive or nested JSON value. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** A free-form JSON object, as used by many Airbyte request/response bodies. */
export type JsonObject = Record<string, unknown>;

// ---- error envelopes -------------------------------------------------------

/** Generic exception envelope (`KnownExceptionInfo`). */
export interface KnownExceptionInfo {
  message: string;
  exceptionClassName?: string;
  exceptionStack?: string[];
  rootCauseExceptionClassName?: string;
  rootCauseExceptionStack?: string[];
}

/** 404 envelope (`NotFoundKnownExceptionInfo`). */
export interface NotFoundKnownExceptionInfo extends KnownExceptionInfo {
  id?: string;
}

/** A single invalid input property. */
export interface InvalidInputProperty {
  propertyPath: string;
  invalidValue?: string;
  message?: string;
}

/** 422 envelope (`InvalidInputExceptionInfo`). */
export interface InvalidInputExceptionInfo {
  message: string;
  validationErrors: InvalidInputProperty[];
  exceptionClassName?: string;
  exceptionStack?: string[];
}

// ---- small shared reads ----------------------------------------------------

/** `GET /v1/health` response. */
export interface HealthCheckRead {
  available: boolean;
}

/** Response used by internal worker endpoints. */
export interface InternalOperationResult {
  succeeded: boolean;
}

/** `POST /v1/operations/check` response. */
export interface CheckOperationRead {
  status: "succeeded" | "failed";
  message?: string;
}

/** `POST /v1/notifications/try` response. */
export interface NotificationRead {
  status: "succeeded" | "failed";
  message?: string;
}

/** Result of `POST /v1/sources/write_discover_catalog_result`. */
export interface DiscoverCatalogResult {
  catalogId: string;
}

/** Result of `POST /v1/sources/most_recent_source_actor_catalog`. */
export interface ActorCatalogWithUpdatedAt {
  catalog?: JsonObject;
  updatedAt?: number;
}

/** Result of both OAuth consent URL endpoints. */
export interface OAuthConsentRead {
  consentUrl: string;
}

/** Result of both OAuth completion endpoints. */
export type CompleteOAuthResponse = JsonObject;

// ---- common request bodies -------------------------------------------------

/** `{ workspaceId }` body shared by many workspace-scoped endpoints. */
export interface WorkspaceIdRequestBody {
  workspaceId: string;
}

/** `{ connectionId }` body shared by many connection-scoped endpoints. */
export interface ConnectionIdRequestBody {
  connectionId: string;
}

/** `{ sourceId }` body shared by many source-scoped endpoints. */
export interface SourceIdRequestBody {
  sourceId: string;
}

/** `{ destinationId }` body shared by many destination-scoped endpoints. */
export interface DestinationIdRequestBody {
  destinationId: string;
}

/** `{ operationId }` body shared by the operation endpoints. */
export interface OperationIdRequestBody {
  operationId: string;
}

/** `{ id }` body shared by the job endpoints. */
export interface JobIdRequestBody {
  id: number;
}

/** `{ slug }` body for workspace lookup by slug. */
export interface SlugRequestBody {
  slug: string;
}

/** Log source selector. */
export type LogType = "server" | "scheduler";

/** `POST /v1/logs/get` body. */
export interface LogsRequestBody {
  logType: LogType;
}

/** `POST /v1/workspaces/tag_feedback_status_as_done` body. */
export interface WorkspaceGiveFeedback {
  workspaceId: string;
}

// ---- jobs ------------------------------------------------------------------

/** Metadata about a connector job executed synchronously. */
export interface SynchronousJobRead {
  id: string;
  configType: string;
  createdAt: number;
  succeeded: boolean;
  endedAt?: number;
  configId?: string;
  connectorConfigurationUpdated?: boolean;
  logs?: { logLines: string[] };
}

/** A single sync attempt. */
export interface AttemptRead {
  id: number;
  status: string;
  createdAt: number;
  updatedAt: number;
  endedAt?: number;
  bytesSynced?: number;
  recordsSynced?: number;
  failureSummary?: JsonObject;
  totalStats?: JsonObject;
  streamStats?: JsonObject[];
}

/** A job record. */
export interface JobRead {
  id: number;
  configType: string;
  configId: string;
  createdAt: number;
  updatedAt: number;
  status: string;
  startedAt?: number;
  resetConfig?: JsonObject;
}

/** `job/get`, `connections/sync`, `connections/reset` and friends. */
export interface JobInfoRead {
  job: JobRead;
  attempts: AttemptRead[];
}

/** `jobs/get_light` response. */
export interface JobInfoLightRead {
  job: JobRead;
}

/** `jobs/get_last_replication_job` response. */
export interface JobOptionalRead {
  job?: JobRead;
}

/** `jobs/list` response. */
export interface JobReadList {
  jobs: JsonObject[];
  totalJobCount: number;
}

/** `jobs/get_debug_info` response. */
export interface JobDebugInfoRead {
  job: JsonObject;
  attempts: JsonObject[];
  workflowState?: JsonObject;
}

/** `jobs/get_normalization_status` response. */
export interface AttemptNormalizationStatusReadList {
  attemptNormalizationStatuses?: JsonObject[];
}

// ---- connections -----------------------------------------------------------

/** A configured connection between a source and a destination. */
export interface ConnectionRead {
  connectionId: string;
  name: string;
  sourceId: string;
  destinationId: string;
  status: string;
  breakingChange: boolean;
  syncCatalog?: JsonObject;
  schedule?: JsonObject;
  scheduleType?: string;
  scheduleData?: JsonObject;
  namespaceDefinition?: string;
  namespaceFormat?: string | null;
  prefix?: string;
  operationIds?: string[];
  geography?: string;
  nonBreakingChangesPreference?: string;
  notifySchemaChanges?: boolean;
  resourceRequirements?: JsonObject;
  sourceCatalogId?: string;
}

/** Wrapper returned by the connection list/search endpoints. */
export interface ConnectionReadList {
  connections: ConnectionRead[];
}

/** Connection state blob. */
export interface ConnectionState {
  connectionId: string;
  stateType: ConnectionStateType;
  state?: JsonObject;
  streamState?: JsonObject[];
  globalState?: JsonObject;
}

/** Discriminator for {@link ConnectionState}. */
export type ConnectionStateType = "global" | "stream" | "legacy" | "not_set";

// ---- sources and destinations ---------------------------------------------

/** A configured source. */
export interface SourceRead {
  sourceDefinitionId: string;
  sourceId: string;
  workspaceId: string;
  connectionConfiguration: JsonObject;
  name: string;
  sourceName: string;
  icon?: string;
}

/** Wrapper returned by the source list/search endpoints. */
export interface SourceReadList {
  sources: SourceRead[];
}

/** A configured destination. */
export interface DestinationRead {
  destinationDefinitionId: string;
  destinationId: string;
  workspaceId: string;
  connectionConfiguration: JsonObject;
  name: string;
  destinationName: string;
  icon?: string;
}

/** Wrapper returned by the destination list/search endpoints. */
export interface DestinationReadList {
  destinations: DestinationRead[];
}

/** Result of a check-connection call. */
export interface CheckConnectionRead {
  status: "succeeded" | "failed";
  jobInfo: SynchronousJobRead;
  message?: string;
}

// ---- definitions -----------------------------------------------------------

/** A source connector definition. */
export interface SourceDefinitionRead {
  sourceDefinitionId: string;
  name: string;
  dockerRepository: string;
  dockerImageTag: string;
  documentationUrl?: string;
  icon?: string;
  releaseStage?: string;
  releaseDate?: string;
  protocolVersion?: string;
  resourceRequirements?: JsonObject;
  sourceType?: string;
}

/** `source_definitions/list` and friends. */
export interface SourceDefinitionReadList {
  sourceDefinitions: SourceDefinitionRead[];
}

/** A destination connector definition. */
export interface DestinationDefinitionRead {
  destinationDefinitionId: string;
  name: string;
  dockerRepository: string;
  dockerImageTag: string;
  supportsDbt: boolean;
  documentationUrl?: string;
  icon?: string;
  releaseStage?: string;
  releaseDate?: string;
  protocolVersion?: string;
  normalizationConfig?: JsonObject;
  resourceRequirements?: JsonObject;
}

/** `destination_definitions/list` and friends. */
export interface DestinationDefinitionReadList {
  destinationDefinitions: DestinationDefinitionRead[];
}

/** Connector specification for a source definition. */
export interface SourceDefinitionSpecificationRead {
  sourceDefinitionId: string;
  jobInfo: SynchronousJobRead;
  connectionSpecification?: JsonObject;
  documentationUrl?: string;
  authSpecification?: JsonObject;
  advancedAuth?: JsonObject;
}

/** Connector specification for a destination definition. */
export interface DestinationDefinitionSpecificationRead {
  destinationDefinitionId: string;
  jobInfo: SynchronousJobRead;
  connectionSpecification?: JsonObject;
  documentationUrl?: string;
  authSpecification?: JsonObject;
  advancedAuth?: JsonObject;
  supportedDestinationSyncModes?: string[];
}

/** A private source definition plus the caller's grant flag. */
export interface PrivateSourceDefinitionRead {
  sourceDefinition: SourceDefinitionRead;
  granted: boolean;
}

/** `source_definitions/list_private` response. */
export interface PrivateSourceDefinitionReadList {
  sourceDefinitions: PrivateSourceDefinitionRead[];
}

/** A private destination definition plus the caller's grant flag. */
export interface PrivateDestinationDefinitionRead {
  destinationDefinition: DestinationDefinitionRead;
  granted: boolean;
}

/** `destination_definitions/list_private` response. */
export interface PrivateDestinationDefinitionReadList {
  destinationDefinitions: PrivateDestinationDefinitionRead[];
}

// ---- operations ------------------------------------------------------------

/** A normalization/dbt/webhook operation. */
export interface OperationRead {
  operationId: string;
  name: string;
  operatorConfiguration: JsonObject;
  workspaceId: string;
}

/** `operations/list` response. */
export interface OperationReadList {
  operations: OperationRead[];
}

// ---- workspaces ------------------------------------------------------------

/** A workspace (tenant) record. */
export interface WorkspaceRead {
  workspaceId: string;
  customerId: string;
  name: string;
  slug: string;
  initialSetupComplete: boolean;
  email?: string;
  anonymousDataCollection?: boolean;
  news?: boolean;
  securityUpdates?: boolean;
  displaySetupWizard?: boolean;
  feedbackDone?: boolean;
  firstCompletedSync?: boolean;
  defaultGeography?: string;
  notifications?: NotificationRead[];
  webhookConfigs?: JsonObject[];
}

/** `workspaces/list` response. */
export interface WorkspaceReadList {
  workspaces: WorkspaceRead[];
}

// ---- web backend -----------------------------------------------------------

/** A connection as rendered by the web application backend. */
export interface WebBackendConnectionRead {
  connectionId: string;
  name: string;
  sourceId: string;
  destinationId: string;
  status: string;
  isSyncing: boolean;
  schemaChange: string;
  notifySchemaChanges: boolean;
  nonBreakingChangesPreference: string;
  syncCatalog?: JsonObject;
  schedule?: JsonObject;
  scheduleType?: string;
  scheduleData?: JsonObject;
  operationIds?: string[];
  operations?: OperationRead[];
  source?: SourceRead;
  destination?: DestinationRead;
  catalogId?: string;
  catalogDiff?: JsonObject;
  geography?: string;
  latestSyncJobCreatedAt?: number;
  latestSyncJobStatus?: string;
  namespaceDefinition?: string;
  namespaceFormat?: string | null;
  prefix?: string;
  resourceRequirements?: JsonObject;
}

/** `web_backend/connections/list` response. */
export interface WebBackendConnectionReadList {
  connections: JsonObject[];
}

/** `web_backend/check_updates` response. */
export interface WebBackendCheckUpdatesRead {
  destinationDefinitions: number;
  sourceDefinitions: number;
}

/** `web_backend/geographies/list` response. */
export interface WebBackendGeographiesListResult {
  geographies: string[];
}

/** `web_backend/workspace/state` response. */
export interface WebBackendWorkspaceStateResult {
  hasConnections: boolean;
  hasSources: boolean;
  hasDestinations: boolean;
}
