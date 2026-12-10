/**
 * Resource entity types and path templates for the Azure API Center
 * resource manager (`Microsoft.ApiCenter`, API version `2024-03-15-preview`).
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUB = "{subscriptionId}";
const RG = "{resourceGroupName}";
const SERVICE = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiCenter/services`;
const SVC = `${SERVICE}/{serviceName}`;
const WS = `${SVC}/workspaces/{workspaceName}`;
const API = `${WS}/apis/{apiName}`;
const VERSION = `${API}/versions/{versionName}`;

/** Every path template defined in the OpenAPI document. */
export const PATHS = {
  operations: "/providers/Microsoft.ApiCenter/operations",
  deletedBySubscription: `/subscriptions/${SUB}/providers/Microsoft.ApiCenter/deletedServices`,
  servicesBySubscription: `/subscriptions/${SUB}/providers/Microsoft.ApiCenter/services`,
  deletedByGroup: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiCenter/deletedServices`,
  deletedItem: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiCenter/deletedServices/{deletedServiceName}`,
  servicesByGroup: SERVICE,
  serviceItem: SVC,
  exportSchema: `${SVC}/exportMetadataSchema`,
  schemas: `${SVC}/metadataSchemas`,
  schemaItem: `${SVC}/metadataSchemas/{metadataSchemaName}`,
  workspaces: `${SVC}/workspaces`,
  workspaceItem: WS,
  apis: `${WS}/apis`,
  apiItem: API,
  deployments: `${API}/deployments`,
  deploymentItem: `${API}/deployments/{deploymentName}`,
  versions: `${API}/versions`,
  versionItem: VERSION,
  definitions: `${VERSION}/definitions`,
  definitionItem: `${VERSION}/definitions/{definitionName}`,
  exportSpecification: `${VERSION}/definitions/{definitionName}/exportSpecification`,
  importSpecification: `${VERSION}/definitions/{definitionName}/importSpecification`,
  environments: `${WS}/environments`,
  environmentItem: `${WS}/environments/{environmentName}`,
} as const;

/** Human descriptions of every path parameter used by the API. */
export const PARAM_DESCRIPTIONS: Readonly<Record<string, string>> = {
  subscriptionId: "The ID of the target subscription.",
  resourceGroupName: "The name of the resource group. The name is case insensitive.",
  serviceName: "The name of Azure API Center service.",
  deletedServiceName: "The name of the deleted service.",
  metadataSchemaName: "The name of the metadata schema.",
  workspaceName: "The name of the workspace.",
  apiName: "The name of the API.",
  versionName: "The name of the API version.",
  definitionName: "The name of the API definition.",
  deploymentName: "The name of the API deployment.",
  environmentName: "The name of the environment.",
};

/** ARM system-data envelope present on every resource. */
export interface SystemData {
  readonly createdBy?: string;
  readonly createdByType?: string;
  readonly createdAt?: string;
  readonly lastModifiedBy?: string;
  readonly lastModifiedByType?: string;
  readonly lastModifiedAt?: string;
}

/** The base shape of a proxy (non tracked) ARM resource. */
export interface ProxyResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly systemData?: SystemData;
}

/** The base shape of a tracked ARM resource. */
export interface TrackedResource extends ProxyResource {
  readonly location: string;
  readonly tags?: Record<string, string>;
}

/** One operation returned by `Operations_List`. */
export interface Operation {
  readonly name?: string;
  readonly isDataAction?: boolean;
  readonly display?: {
    readonly provider?: string;
    readonly resource?: string;
    readonly operation?: string;
    readonly description?: string;
  };
  readonly origin?: string;
}

/** A page of operations. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** An ARM error response. */
export interface ErrorResponse {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
    readonly target?: string;
  };
}

/** Properties of an API Center service. */
export interface ServiceProperties {
  readonly provisioningState?: string;
  readonly restore?: boolean;
}

/** The API Center service entity. */
export interface Service extends TrackedResource {
  readonly properties?: ServiceProperties;
  readonly identity?: Record<string, unknown>;
}

/** A page of services. */
export interface ServiceListResult {
  readonly value: readonly Service[];
  readonly nextLink?: string;
}

/** The updatable properties of a service. */
export interface ServiceUpdateProperties {
  readonly restore?: boolean;
}

/** Patch payload for a service. */
export interface ServiceUpdate {
  readonly identity?: Record<string, unknown>;
  readonly tags?: Record<string, string>;
  readonly properties?: ServiceUpdateProperties;
}

/** A soft-deleted service. */
export interface DeletedService extends ProxyResource {
  readonly properties?: {
    readonly scheduledPurgeDate?: string;
    readonly softDeletionDate?: string;
  };
}

/** A page of soft-deleted services. */
export interface DeletedServiceListResult {
  readonly value: readonly DeletedService[];
  readonly nextLink?: string;
}

/** One metadata assignment. */
export interface MetadataAssignment {
  readonly entity?: string;
  readonly required?: boolean;
  readonly deprecated?: boolean;
}

/** Metadata schema properties. */
export interface MetadataSchemaProperties {
  readonly schema: string;
  readonly assignedTo?: readonly MetadataAssignment[];
}

/** The metadata schema entity. */
export interface MetadataSchema extends ProxyResource {
  readonly properties?: MetadataSchemaProperties;
}

/** A page of metadata schemas. */
export interface MetadataSchemaListResult {
  readonly value: readonly MetadataSchema[];
  readonly nextLink?: string;
}

/** Request body of the metadata schema export action. */
export interface MetadataSchemaExportRequest {
  readonly assignedTo?: string;
}

/** Result of the metadata schema export action. */
export interface MetadataSchemaExportResult {
  readonly format?: string;
  readonly value?: string;
}

/** Workspace properties. */
export interface WorkspaceProperties {
  readonly title: string;
  readonly description?: string;
}

/** The workspace entity. */
export interface Workspace extends ProxyResource {
  readonly properties?: WorkspaceProperties;
}

/** A page of workspaces. */
export interface WorkspaceListResult {
  readonly value: readonly Workspace[];
  readonly nextLink?: string;
}

/** API properties. */
export interface ApiProperties {
  readonly title: string;
  readonly kind: string;
  readonly description?: string;
  readonly summary?: string;
  readonly lifecycleStage?: string;
  readonly termsOfService?: { readonly url: string };
  readonly externalDocumentation?: readonly {
    readonly title?: string;
    readonly description?: string;
    readonly url: string;
  }[];
  readonly contacts?: readonly {
    readonly name?: string;
    readonly url?: string;
    readonly email?: string;
  }[];
  readonly license?: {
    readonly name?: string;
    readonly url?: string;
    readonly identifier?: string;
  };
  readonly customProperties?: Record<string, unknown>;
}

/** The API entity. */
export interface Api extends ProxyResource {
  readonly properties?: ApiProperties;
}

/** A page of APIs. */
export interface ApiListResult {
  readonly value: readonly Api[];
  readonly nextLink?: string;
}

/** API version properties. */
export interface ApiVersionProperties {
  readonly title: string;
  readonly lifecycleStage: string;
}

/** The API version entity. */
export interface ApiVersion extends ProxyResource {
  readonly properties?: ApiVersionProperties;
}

/** A page of API versions. */
export interface ApiVersionListResult {
  readonly value: readonly ApiVersion[];
  readonly nextLink?: string;
}

/** API definition properties. */
export interface ApiDefinitionProperties {
  readonly title: string;
  readonly description?: string;
  readonly specification?: { readonly name?: string; readonly version?: string };
}

/** The API definition entity. */
export interface ApiDefinition extends ProxyResource {
  readonly properties?: ApiDefinitionProperties;
}

/** A page of API definitions. */
export interface ApiDefinitionListResult {
  readonly value: readonly ApiDefinition[];
  readonly nextLink?: string;
}

/** Result of the specification export action. */
export interface ApiSpecExportResult {
  readonly format?: string;
  readonly value?: string;
}

/** Request body of the specification import action. */
export interface ApiSpecImportRequest {
  readonly value?: string;
  readonly format?: string;
  readonly specification?: { readonly name?: string; readonly version?: string };
}

/** Deployment properties. */
export interface DeploymentProperties {
  readonly title?: string;
  readonly description?: string;
  readonly environmentId?: string;
  readonly definitionId?: string;
  readonly state?: string;
  readonly server?: { readonly runtimeUri?: readonly string[] };
  readonly customProperties?: Record<string, unknown>;
}

/** The deployment entity. */
export interface Deployment extends ProxyResource {
  readonly properties?: DeploymentProperties;
}

/** A page of deployments. */
export interface DeploymentListResult {
  readonly value: readonly Deployment[];
  readonly nextLink?: string;
}

/** Environment properties. */
export interface EnvironmentProperties {
  readonly title: string;
  readonly kind: string;
  readonly description?: string;
  readonly server?: {
    readonly type?: string;
    readonly managementPortalUri?: readonly string[];
  };
  readonly onboarding?: {
    readonly instructions?: string;
    readonly developerPortalUri?: readonly string[];
  };
  readonly customProperties?: Record<string, unknown>;
}

/** The environment entity. */
export interface Environment extends ProxyResource {
  readonly properties?: EnvironmentProperties;
}

/** A page of environments. */
export interface EnvironmentListResult {
  readonly value: readonly Environment[];
  readonly nextLink?: string;
}

/** One operation entry of the OpenAPI document. */
export interface OperationSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document, in spec order. */
export const OPERATIONS: readonly OperationSpec[] = [
  { method: "GET", path: PATHS.operations, operationId: "Operations_List" },
  { method: "GET", path: PATHS.deletedBySubscription, operationId: "DeletedServices_ListBySubscription" },
  { method: "GET", path: PATHS.servicesBySubscription, operationId: "Services_ListBySubscription" },
  { method: "GET", path: PATHS.deletedByGroup, operationId: "DeletedServices_List" },
  { method: "GET", path: PATHS.deletedItem, operationId: "DeletedServices_Get" },
  { method: "DELETE", path: PATHS.deletedItem, operationId: "DeletedServices_Delete" },
  { method: "GET", path: PATHS.servicesByGroup, operationId: "Services_ListByResourceGroup" },
  { method: "GET", path: PATHS.serviceItem, operationId: "Services_Get" },
  { method: "PUT", path: PATHS.serviceItem, operationId: "Services_CreateOrUpdate" },
  { method: "PATCH", path: PATHS.serviceItem, operationId: "Services_Update" },
  { method: "DELETE", path: PATHS.serviceItem, operationId: "Services_Delete" },
  { method: "POST", path: PATHS.exportSchema, operationId: "Services_ExportMetadataSchema" },
  { method: "GET", path: PATHS.schemas, operationId: "MetadataSchemas_List" },
  { method: "GET", path: PATHS.schemaItem, operationId: "MetadataSchemas_Get" },
  { method: "PUT", path: PATHS.schemaItem, operationId: "MetadataSchemas_CreateOrUpdate" },
  { method: "DELETE", path: PATHS.schemaItem, operationId: "MetadataSchemas_Delete" },
  { method: "HEAD", path: PATHS.schemaItem, operationId: "MetadataSchemas_Head" },
  { method: "GET", path: PATHS.workspaces, operationId: "Workspaces_List" },
  { method: "GET", path: PATHS.workspaceItem, operationId: "Workspaces_Get" },
  { method: "PUT", path: PATHS.workspaceItem, operationId: "Workspaces_CreateOrUpdate" },
  { method: "DELETE", path: PATHS.workspaceItem, operationId: "Workspaces_Delete" },
  { method: "HEAD", path: PATHS.workspaceItem, operationId: "Workspaces_Head" },
  { method: "GET", path: PATHS.apis, operationId: "Apis_List" },
  { method: "GET", path: PATHS.apiItem, operationId: "Apis_Get" },
  { method: "PUT", path: PATHS.apiItem, operationId: "Apis_CreateOrUpdate" },
  { method: "DELETE", path: PATHS.apiItem, operationId: "Apis_Delete" },
  { method: "HEAD", path: PATHS.apiItem, operationId: "Apis_Head" },
  { method: "GET", path: PATHS.deployments, operationId: "Deployments_List" },
  { method: "GET", path: PATHS.deploymentItem, operationId: "Deployments_Get" },
  { method: "PUT", path: PATHS.deploymentItem, operationId: "Deployments_CreateOrUpdate" },
  { method: "DELETE", path: PATHS.deploymentItem, operationId: "Deployments_Delete" },
  { method: "HEAD", path: PATHS.deploymentItem, operationId: "Deployments_Head" },
  { method: "GET", path: PATHS.versions, operationId: "ApiVersions_List" },
  { method: "GET", path: PATHS.versionItem, operationId: "ApiVersions_Get" },
  { method: "PUT", path: PATHS.versionItem, operationId: "ApiVersions_CreateOrUpdate" },
  { method: "DELETE", path: PATHS.versionItem, operationId: "ApiVersions_Delete" },
  { method: "HEAD", path: PATHS.versionItem, operationId: "ApiVersions_Head" },
  { method: "GET", path: PATHS.definitions, operationId: "ApiDefinitions_List" },
  { method: "GET", path: PATHS.definitionItem, operationId: "ApiDefinitions_Get" },
  { method: "PUT", path: PATHS.definitionItem, operationId: "ApiDefinitions_CreateOrUpdate" },
  { method: "DELETE", path: PATHS.definitionItem, operationId: "ApiDefinitions_Delete" },
  { method: "HEAD", path: PATHS.definitionItem, operationId: "ApiDefinitions_Head" },
  { method: "POST", path: PATHS.exportSpecification, operationId: "ApiDefinitions_ExportSpecification" },
  { method: "POST", path: PATHS.importSpecification, operationId: "ApiDefinitions_ImportSpecification" },
  { method: "GET", path: PATHS.environments, operationId: "Environments_List" },
  { method: "GET", path: PATHS.environmentItem, operationId: "Environments_Get" },
  { method: "PUT", path: PATHS.environmentItem, operationId: "Environments_CreateOrUpdate" },
  { method: "DELETE", path: PATHS.environmentItem, operationId: "Environments_Delete" },
  { method: "HEAD", path: PATHS.environmentItem, operationId: "Environments_Head" },
];
