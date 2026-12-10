/**
 * Endpoint manifest for the Cloud Spanner API (v1), covering 100% of the
 * operations defined in
 * `specs/valid/apisguru-apis-googleapis.com-spanner-v1-openapi.json`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** `<METHOD> <path> <operationId>` per line, in OpenAPI document order. */
const MANIFEST: readonly string[] = [
  "DELETE /v1/{database} spanner.projects.instances.databases.dropDatabase",
  "GET /v1/{database}/ddl spanner.projects.instances.databases.getDdl",
  "PATCH /v1/{database}/ddl spanner.projects.instances.databases.updateDdl",
  "GET /v1/{database}/sessions spanner.projects.instances.databases.sessions.list",
  "POST /v1/{database}/sessions spanner.projects.instances.databases.sessions.create",
  "POST /v1/{database}/sessions:batchCreate spanner.projects.instances.databases.sessions.batchCreate",
  "DELETE /v1/{name} spanner.projects.instances.operations.delete",
  "GET /v1/{name} spanner.projects.instances.operations.list",
  "PATCH /v1/{name} spanner.projects.instances.databases.patch",
  "GET /v1/{name}/scans spanner.projects.instances.databases.getScans",
  "POST /v1/{name}:cancel spanner.projects.instances.operations.cancel",
  "GET /v1/{parent} spanner.scans.list",
  "GET /v1/{parent}/backupOperations spanner.projects.instances.backupOperations.list",
  "GET /v1/{parent}/backups spanner.projects.instances.backups.list",
  "POST /v1/{parent}/backups spanner.projects.instances.backups.create",
  "POST /v1/{parent}/backups:copy spanner.projects.instances.backups.copy",
  "GET /v1/{parent}/databaseOperations spanner.projects.instances.databaseOperations.list",
  "GET /v1/{parent}/databaseRoles spanner.projects.instances.databases.databaseRoles.list",
  "GET /v1/{parent}/databases spanner.projects.instances.databases.list",
  "POST /v1/{parent}/databases spanner.projects.instances.databases.create",
  "POST /v1/{parent}/databases:restore spanner.projects.instances.databases.restore",
  "GET /v1/{parent}/instanceConfigOperations spanner.projects.instanceConfigOperations.list",
  "GET /v1/{parent}/instanceConfigs spanner.projects.instanceConfigs.list",
  "POST /v1/{parent}/instanceConfigs spanner.projects.instanceConfigs.create",
  "GET /v1/{parent}/instances spanner.projects.instances.list",
  "POST /v1/{parent}/instances spanner.projects.instances.create",
  "POST /v1/{resource}:getIamPolicy spanner.projects.instances.databases.getIamPolicy",
  "POST /v1/{resource}:setIamPolicy spanner.projects.instances.databases.setIamPolicy",
  "POST /v1/{resource}:testIamPermissions spanner.projects.instances.databases.databaseRoles.testIamPermissions",
  "POST /v1/{session}:batchWrite spanner.projects.instances.databases.sessions.batchWrite",
  "POST /v1/{session}:beginTransaction spanner.projects.instances.databases.sessions.beginTransaction",
  "POST /v1/{session}:commit spanner.projects.instances.databases.sessions.commit",
  "POST /v1/{session}:executeBatchDml spanner.projects.instances.databases.sessions.executeBatchDml",
  "POST /v1/{session}:executeSql spanner.projects.instances.databases.sessions.executeSql",
  "POST /v1/{session}:executeStreamingSql spanner.projects.instances.databases.sessions.executeStreamingSql",
  "POST /v1/{session}:partitionQuery spanner.projects.instances.databases.sessions.partitionQuery",
  "POST /v1/{session}:partitionRead spanner.projects.instances.databases.sessions.partitionRead",
  "POST /v1/{session}:read spanner.projects.instances.databases.sessions.read",
  "POST /v1/{session}:rollback spanner.projects.instances.databases.sessions.rollback",
  "POST /v1/{session}:streamingRead spanner.projects.instances.databases.sessions.streamingRead",
];

function parseManifest(lines: readonly string[]): readonly EndpointSpec[] {
  const endpoints: EndpointSpec[] = [];
  for (const line of lines) {
    const first = line.indexOf(" ");
    const second = line.indexOf(" ", first + 1);
    if (first < 0 || second < 0) {
      throw new Error(`Malformed manifest entry: ${line}`);
    }
    endpoints.push({
      method: line.slice(0, first),
      path: line.slice(first + 1, second),
      operationId: line.slice(second + 1),
    });
  }
  return endpoints;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = parseManifest(MANIFEST);
