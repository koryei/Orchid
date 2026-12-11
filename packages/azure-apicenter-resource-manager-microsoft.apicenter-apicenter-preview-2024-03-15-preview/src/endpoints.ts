/**
 * Compact endpoint table for the Azure API Center resource manager.
 *
 * Every row is `[method, path template, operationId]`. The SDK client and the
 * MCP server both derive their manifests from this single table, so endpoint
 * parity is structural instead of hand-maintained.
 */

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const PROVIDER = `${RG}/providers/Microsoft.ApiCenter`;
const SVC = `${PROVIDER}/services/{serviceName}`;
const DELETED = `${PROVIDER}/deletedServices`;
const WS = `${SVC}/workspaces/{workspaceName}`;
const API = `${WS}/apis/{apiName}`;
const VERSION = `${API}/versions/{versionName}`;
const DEFINITION = `${VERSION}/definitions/{definitionName}`;

/** Every path template defined in the OpenAPI document. */
export const PATHS = {
  operations: "/providers/Microsoft.ApiCenter/operations",
  deletedBySubscription: `${SUB}/providers/Microsoft.ApiCenter/deletedServices`,
  servicesBySubscription: `${SUB}/providers/Microsoft.ApiCenter/services`,
  deletedByGroup: DELETED,
  deletedItem: `${DELETED}/{deletedServiceName}`,
  servicesByGroup: `${PROVIDER}/services`,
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
  definitionItem: DEFINITION,
  exportSpecification: `${DEFINITION}/exportSpecification`,
  importSpecification: `${DEFINITION}/importSpecification`,
  environments: `${WS}/environments`,
  environmentItem: `${WS}/environments/{environmentName}`,
};

/** One compact table row: `[method, path template, operationId]`. */
export type Row = readonly [string, string, string];

/** 100% of the operations of the OpenAPI document, in spec order. */
export const ROWS: readonly Row[] = [
  ["GET", PATHS.operations, "Operations_List"],
  ["GET", PATHS.deletedBySubscription, "DeletedServices_ListBySubscription"],
  ["GET", PATHS.servicesBySubscription, "Services_ListBySubscription"],
  ["GET", PATHS.deletedByGroup, "DeletedServices_List"],
  ["GET", PATHS.deletedItem, "DeletedServices_Get"],
  ["DELETE", PATHS.deletedItem, "DeletedServices_Delete"],
  ["GET", PATHS.servicesByGroup, "Services_ListByResourceGroup"],
  ["GET", PATHS.serviceItem, "Services_Get"],
  ["PUT", PATHS.serviceItem, "Services_CreateOrUpdate"],
  ["PATCH", PATHS.serviceItem, "Services_Update"],
  ["DELETE", PATHS.serviceItem, "Services_Delete"],
  ["POST", PATHS.exportSchema, "Services_ExportMetadataSchema"],
  ["GET", PATHS.schemas, "MetadataSchemas_List"],
  ["GET", PATHS.schemaItem, "MetadataSchemas_Get"],
  ["PUT", PATHS.schemaItem, "MetadataSchemas_CreateOrUpdate"],
  ["DELETE", PATHS.schemaItem, "MetadataSchemas_Delete"],
  ["HEAD", PATHS.schemaItem, "MetadataSchemas_Head"],
  ["GET", PATHS.workspaces, "Workspaces_List"],
  ["GET", PATHS.workspaceItem, "Workspaces_Get"],
  ["PUT", PATHS.workspaceItem, "Workspaces_CreateOrUpdate"],
  ["DELETE", PATHS.workspaceItem, "Workspaces_Delete"],
  ["HEAD", PATHS.workspaceItem, "Workspaces_Head"],
  ["GET", PATHS.apis, "Apis_List"],
  ["GET", PATHS.apiItem, "Apis_Get"],
  ["PUT", PATHS.apiItem, "Apis_CreateOrUpdate"],
  ["DELETE", PATHS.apiItem, "Apis_Delete"],
  ["HEAD", PATHS.apiItem, "Apis_Head"],
  ["GET", PATHS.deployments, "Deployments_List"],
  ["GET", PATHS.deploymentItem, "Deployments_Get"],
  ["PUT", PATHS.deploymentItem, "Deployments_CreateOrUpdate"],
  ["DELETE", PATHS.deploymentItem, "Deployments_Delete"],
  ["HEAD", PATHS.deploymentItem, "Deployments_Head"],
  ["GET", PATHS.versions, "ApiVersions_List"],
  ["GET", PATHS.versionItem, "ApiVersions_Get"],
  ["PUT", PATHS.versionItem, "ApiVersions_CreateOrUpdate"],
  ["DELETE", PATHS.versionItem, "ApiVersions_Delete"],
  ["HEAD", PATHS.versionItem, "ApiVersions_Head"],
  ["GET", PATHS.definitions, "ApiDefinitions_List"],
  ["GET", PATHS.definitionItem, "ApiDefinitions_Get"],
  ["PUT", PATHS.definitionItem, "ApiDefinitions_CreateOrUpdate"],
  ["DELETE", PATHS.definitionItem, "ApiDefinitions_Delete"],
  ["HEAD", PATHS.definitionItem, "ApiDefinitions_Head"],
  ["POST", PATHS.exportSpecification, "ApiDefinitions_ExportSpecification"],
  ["POST", PATHS.importSpecification, "ApiDefinitions_ImportSpecification"],
  ["GET", PATHS.environments, "Environments_List"],
  ["GET", PATHS.environmentItem, "Environments_Get"],
  ["PUT", PATHS.environmentItem, "Environments_CreateOrUpdate"],
  ["DELETE", PATHS.environmentItem, "Environments_Delete"],
  ["HEAD", PATHS.environmentItem, "Environments_Head"],
];
