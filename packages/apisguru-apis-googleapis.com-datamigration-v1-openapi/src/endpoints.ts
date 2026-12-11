/**
 * Endpoint table for the Database Migration API (v1), derived from
 * `specs/valid/apisguru-apis-googleapis.com-datamigration-v1-openapi.json`.
 *
 * Every OpenAPI operation is one short row: HTTP method, path template and
 * operation id. The SDK and the MCP server are both built from this table.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

type Row = readonly [method: string, path: string, operationId: string];

const ROWS: readonly Row[] = [
  ["GET", "/v1/{conversionWorkspace}:describeConversionWorkspaceRevisions", "datamigration.projects.locations.conversionWorkspaces.describeConversionWorkspaceRevisions"],
  ["GET", "/v1/{conversionWorkspace}:describeDatabaseEntities", "datamigration.projects.locations.conversionWorkspaces.describeDatabaseEntities"],
  ["GET", "/v1/{conversionWorkspace}:searchBackgroundJobs", "datamigration.projects.locations.conversionWorkspaces.searchBackgroundJobs"],
  ["POST", "/v1/{migrationJob}:generateSshScript", "datamigration.projects.locations.migrationJobs.generateSshScript"],
  ["POST", "/v1/{migrationJob}:generateTcpProxyScript", "datamigration.projects.locations.migrationJobs.generateTcpProxyScript"],
  ["DELETE", "/v1/{name}", "datamigration.projects.locations.privateConnections.delete"],
  ["GET", "/v1/{name}", "datamigration.projects.locations.privateConnections.get"],
  ["PATCH", "/v1/{name}", "datamigration.projects.locations.migrationJobs.patch"],
  ["GET", "/v1/{name}/locations", "datamigration.projects.locations.list"],
  ["GET", "/v1/{name}/operations", "datamigration.projects.locations.operations.list"],
  ["POST", "/v1/{name}:apply", "datamigration.projects.locations.conversionWorkspaces.apply"],
  ["POST", "/v1/{name}:cancel", "datamigration.projects.locations.operations.cancel"],
  ["POST", "/v1/{name}:commit", "datamigration.projects.locations.conversionWorkspaces.commit"],
  ["POST", "/v1/{name}:convert", "datamigration.projects.locations.conversionWorkspaces.convert"],
  ["POST", "/v1/{name}:demoteDestination", "datamigration.projects.locations.migrationJobs.demoteDestination"],
  ["GET", "/v1/{name}:fetchStaticIps", "datamigration.projects.locations.fetchStaticIps"],
  ["POST", "/v1/{name}:promote", "datamigration.projects.locations.migrationJobs.promote"],
  ["POST", "/v1/{name}:restart", "datamigration.projects.locations.migrationJobs.restart"],
  ["POST", "/v1/{name}:resume", "datamigration.projects.locations.migrationJobs.resume"],
  ["POST", "/v1/{name}:rollback", "datamigration.projects.locations.conversionWorkspaces.rollback"],
  ["POST", "/v1/{name}:seed", "datamigration.projects.locations.conversionWorkspaces.seed"],
  ["POST", "/v1/{name}:start", "datamigration.projects.locations.migrationJobs.start"],
  ["POST", "/v1/{name}:stop", "datamigration.projects.locations.migrationJobs.stop"],
  ["POST", "/v1/{name}:verify", "datamigration.projects.locations.migrationJobs.verify"],
  ["GET", "/v1/{parent}/connectionProfiles", "datamigration.projects.locations.connectionProfiles.list"],
  ["POST", "/v1/{parent}/connectionProfiles", "datamigration.projects.locations.connectionProfiles.create"],
  ["GET", "/v1/{parent}/conversionWorkspaces", "datamigration.projects.locations.conversionWorkspaces.list"],
  ["POST", "/v1/{parent}/conversionWorkspaces", "datamigration.projects.locations.conversionWorkspaces.create"],
  ["GET", "/v1/{parent}/mappingRules", "datamigration.projects.locations.conversionWorkspaces.mappingRules.list"],
  ["POST", "/v1/{parent}/mappingRules", "datamigration.projects.locations.conversionWorkspaces.mappingRules.create"],
  ["POST", "/v1/{parent}/mappingRules:import", "datamigration.projects.locations.conversionWorkspaces.mappingRules.import"],
  ["GET", "/v1/{parent}/migrationJobs", "datamigration.projects.locations.migrationJobs.list"],
  ["POST", "/v1/{parent}/migrationJobs", "datamigration.projects.locations.migrationJobs.create"],
  ["GET", "/v1/{parent}/privateConnections", "datamigration.projects.locations.privateConnections.list"],
  ["POST", "/v1/{parent}/privateConnections", "datamigration.projects.locations.privateConnections.create"],
  ["GET", "/v1/{resource}:getIamPolicy", "datamigration.projects.locations.privateConnections.getIamPolicy"],
  ["POST", "/v1/{resource}:setIamPolicy", "datamigration.projects.locations.privateConnections.setIamPolicy"],
  ["POST", "/v1/{resource}:testIamPermissions", "datamigration.projects.locations.privateConnections.testIamPermissions"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));
