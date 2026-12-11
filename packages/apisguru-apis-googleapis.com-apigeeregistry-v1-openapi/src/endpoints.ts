/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Operation catalogue: `METHOD path operationId`, one row per operation. */
const ROWS: readonly string[] = [
  "DELETE /v1/{name} apigeeregistry.projects.locations.operations.delete",
  "GET /v1/{name} apigeeregistry.projects.locations.operations.get",
  "PATCH /v1/{name} apigeeregistry.projects.locations.apis.versions.specs.patch",
  "PUT /v1/{name} apigeeregistry.projects.locations.artifacts.replaceArtifact",
  "GET /v1/{name}/locations apigeeregistry.projects.locations.list",
  "GET /v1/{name}/operations apigeeregistry.projects.locations.operations.list",
  "POST /v1/{name}:cancel apigeeregistry.projects.locations.operations.cancel",
  "DELETE /v1/{name}:deleteRevision apigeeregistry.projects.locations.apis.versions.specs.deleteRevision",
  "GET /v1/{name}:getContents apigeeregistry.projects.locations.artifacts.getContents",
  "GET /v1/{name}:listRevisions apigeeregistry.projects.locations.apis.versions.specs.listRevisions",
  "POST /v1/{name}:rollback apigeeregistry.projects.locations.apis.versions.specs.rollback",
  "POST /v1/{name}:tagRevision apigeeregistry.projects.locations.apis.versions.specs.tagRevision",
  "GET /v1/{parent}/apis apigeeregistry.projects.locations.apis.list",
  "POST /v1/{parent}/apis apigeeregistry.projects.locations.apis.create",
  "GET /v1/{parent}/artifacts apigeeregistry.projects.locations.artifacts.list",
  "POST /v1/{parent}/artifacts apigeeregistry.projects.locations.artifacts.create",
  "GET /v1/{parent}/deployments apigeeregistry.projects.locations.apis.deployments.list",
  "POST /v1/{parent}/deployments apigeeregistry.projects.locations.apis.deployments.create",
  "POST /v1/{parent}/instances apigeeregistry.projects.locations.instances.create",
  "GET /v1/{parent}/specs apigeeregistry.projects.locations.apis.versions.specs.list",
  "POST /v1/{parent}/specs apigeeregistry.projects.locations.apis.versions.specs.create",
  "GET /v1/{parent}/versions apigeeregistry.projects.locations.apis.versions.list",
  "POST /v1/{parent}/versions apigeeregistry.projects.locations.apis.versions.create",
  "GET /v1/{resource}:getIamPolicy apigeeregistry.projects.locations.runtime.getIamPolicy",
  "POST /v1/{resource}:setIamPolicy apigeeregistry.projects.locations.runtime.setIamPolicy",
  "POST /v1/{resource}:testIamPermissions apigeeregistry.projects.locations.runtime.testIamPermissions",
];

/** Split one catalogue row into its three fields without index juggling. */
function parseRow(row: string): EndpointSpec {
  const [method = "", path = "", operationId = ""] = row.split(" ");
  return { method, path, operationId };
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(parseRow);
