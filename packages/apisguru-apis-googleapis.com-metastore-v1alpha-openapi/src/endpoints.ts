/**
 * Endpoint manifest for the Dataproc Metastore API (v1alpha), covering 100% of
 * the operations declared in
 * `specs/valid/apisguru-apis-googleapis.com-metastore-v1alpha-openapi.json`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "DELETE",
    path: "/v1alpha/{name}",
    operationId: "metastore.projects.locations.services.migrationExecutions.delete",
  },
  {
    method: "GET",
    path: "/v1alpha/{name}",
    operationId: "metastore.projects.locations.services.metadataImports.get",
  },
  {
    method: "PATCH",
    path: "/v1alpha/{name}",
    operationId: "metastore.projects.locations.services.metadataImports.patch",
  },
  {
    method: "GET",
    path: "/v1alpha/{name}/locations",
    operationId: "metastore.projects.locations.list",
  },
  {
    method: "GET",
    path: "/v1alpha/{name}/operations",
    operationId: "metastore.projects.locations.operations.list",
  },
  {
    method: "POST",
    path: "/v1alpha/{name}:cancel",
    operationId: "metastore.projects.locations.operations.cancel",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/backups",
    operationId: "metastore.projects.locations.services.backups.list",
  },
  {
    method: "POST",
    path: "/v1alpha/{parent}/backups",
    operationId: "metastore.projects.locations.services.backups.create",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/federations",
    operationId: "metastore.projects.locations.federations.list",
  },
  {
    method: "POST",
    path: "/v1alpha/{parent}/federations",
    operationId: "metastore.projects.locations.federations.create",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/metadataImports",
    operationId: "metastore.projects.locations.services.metadataImports.list",
  },
  {
    method: "POST",
    path: "/v1alpha/{parent}/metadataImports",
    operationId: "metastore.projects.locations.services.metadataImports.create",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/services",
    operationId: "metastore.projects.locations.services.list",
  },
  {
    method: "POST",
    path: "/v1alpha/{parent}/services",
    operationId: "metastore.projects.locations.services.create",
  },
  {
    method: "GET",
    path: "/v1alpha/{resource}:getIamPolicy",
    operationId: "metastore.projects.locations.services.databases.tables.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v1alpha/{resource}:removeIamPolicy",
    operationId: "metastore.projects.locations.services.removeIamPolicy",
  },
  {
    method: "POST",
    path: "/v1alpha/{resource}:setIamPolicy",
    operationId: "metastore.projects.locations.services.databases.tables.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v1alpha/{resource}:testIamPermissions",
    operationId: "metastore.projects.locations.services.databases.tables.testIamPermissions",
  },
  {
    method: "POST",
    path: "/v1alpha/{service}:alterLocation",
    operationId: "metastore.projects.locations.services.alterLocation",
  },
  {
    method: "POST",
    path: "/v1alpha/{service}:alterTableProperties",
    operationId: "metastore.projects.locations.services.alterTableProperties",
  },
  {
    method: "POST",
    path: "/v1alpha/{service}:exportMetadata",
    operationId: "metastore.projects.locations.services.exportMetadata",
  },
  {
    method: "POST",
    path: "/v1alpha/{service}:moveTableToDatabase",
    operationId: "metastore.projects.locations.services.moveTableToDatabase",
  },
  {
    method: "POST",
    path: "/v1alpha/{service}:queryMetadata",
    operationId: "metastore.projects.locations.services.queryMetadata",
  },
  {
    method: "POST",
    path: "/v1alpha/{service}:restore",
    operationId: "metastore.projects.locations.services.restore",
  },
];
