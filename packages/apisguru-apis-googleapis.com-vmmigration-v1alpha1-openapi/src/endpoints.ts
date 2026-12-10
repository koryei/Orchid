/** Descriptor for one OpenAPI operation exposed by the SDK. */
export interface EndpointSpec {
  /** HTTP method, upper-cased. */
  readonly method: string;
  /** Templated path, e.g. `/v1alpha1/{parent}/sources`. */
  readonly path: string;
  /** OpenAPI `operationId`. */
  readonly operationId: string;
  /** Path parameter names required by the path template. */
  readonly pathParams: readonly string[];
  /** Schema name of the JSON request body, when the operation accepts one. */
  readonly requestBody?: string;
}

/**
 * Complete manifest of every `(METHOD, path)` pair defined by the VM Migration
 * API v1alpha1 OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: "/v1alpha1/{datacenterConnector}:upgradeAppliance",
    operationId: "vmmigration.projects.locations.sources.datacenterConnectors.upgradeAppliance",
    pathParams: ["datacenterConnector"],
    requestBody: "UpgradeApplianceRequest",
  },
  {
    method: "POST",
    path: "/v1alpha1/{group}:addGroupMigration",
    operationId: "vmmigration.projects.locations.groups.addGroupMigration",
    pathParams: ["group"],
    requestBody: "AddGroupMigrationRequest",
  },
  {
    method: "POST",
    path: "/v1alpha1/{group}:removeGroupMigration",
    operationId: "vmmigration.projects.locations.groups.removeGroupMigration",
    pathParams: ["group"],
    requestBody: "RemoveGroupMigrationRequest",
  },
  {
    method: "POST",
    path: "/v1alpha1/{migratingVm}:finalizeMigration",
    operationId: "vmmigration.projects.locations.sources.migratingVms.finalizeMigration",
    pathParams: ["migratingVm"],
    requestBody: "FinalizeMigrationRequest",
  },
  {
    method: "POST",
    path: "/v1alpha1/{migratingVm}:pauseMigration",
    operationId: "vmmigration.projects.locations.sources.migratingVms.pauseMigration",
    pathParams: ["migratingVm"],
    requestBody: "PauseMigrationRequest",
  },
  {
    method: "POST",
    path: "/v1alpha1/{migratingVm}:resumeMigration",
    operationId: "vmmigration.projects.locations.sources.migratingVms.resumeMigration",
    pathParams: ["migratingVm"],
    requestBody: "ResumeMigrationRequest",
  },
  {
    method: "POST",
    path: "/v1alpha1/{migratingVm}:startMigration",
    operationId: "vmmigration.projects.locations.sources.migratingVms.startMigration",
    pathParams: ["migratingVm"],
    requestBody: "StartMigrationRequest",
  },
  {
    method: "DELETE",
    path: "/v1alpha1/{name}",
    operationId: "vmmigration.projects.locations.targetProjects.delete",
    pathParams: ["name"],
  },
  {
    method: "GET",
    path: "/v1alpha1/{name}",
    operationId: "vmmigration.projects.locations.targetProjects.get",
    pathParams: ["name"],
  },
  {
    method: "PATCH",
    path: "/v1alpha1/{name}",
    operationId: "vmmigration.projects.locations.targetProjects.patch",
    pathParams: ["name"],
    requestBody: "TargetProject",
  },
  {
    method: "GET",
    path: "/v1alpha1/{name}/locations",
    operationId: "vmmigration.projects.locations.list",
    pathParams: ["name"],
  },
  {
    method: "GET",
    path: "/v1alpha1/{name}/operations",
    operationId: "vmmigration.projects.locations.operations.list",
    pathParams: ["name"],
  },
  {
    method: "POST",
    path: "/v1alpha1/{name}:cancel",
    operationId: "vmmigration.projects.locations.sources.migratingVms.cutoverJobs.cancel",
    pathParams: ["name"],
    requestBody: "CancelCutoverJobRequest",
  },
  {
    method: "GET",
    path: "/v1alpha1/{parent}/cloneJobs",
    operationId: "vmmigration.projects.locations.sources.migratingVms.cloneJobs.list",
    pathParams: ["parent"],
  },
  {
    method: "POST",
    path: "/v1alpha1/{parent}/cloneJobs",
    operationId: "vmmigration.projects.locations.sources.migratingVms.cloneJobs.create",
    pathParams: ["parent"],
    requestBody: "CloneJob",
  },
  {
    method: "GET",
    path: "/v1alpha1/{parent}/cutoverJobs",
    operationId: "vmmigration.projects.locations.sources.migratingVms.cutoverJobs.list",
    pathParams: ["parent"],
  },
  {
    method: "POST",
    path: "/v1alpha1/{parent}/cutoverJobs",
    operationId: "vmmigration.projects.locations.sources.migratingVms.cutoverJobs.create",
    pathParams: ["parent"],
    requestBody: "CutoverJob",
  },
  {
    method: "GET",
    path: "/v1alpha1/{parent}/datacenterConnectors",
    operationId: "vmmigration.projects.locations.sources.datacenterConnectors.list",
    pathParams: ["parent"],
  },
  {
    method: "POST",
    path: "/v1alpha1/{parent}/datacenterConnectors",
    operationId: "vmmigration.projects.locations.sources.datacenterConnectors.create",
    pathParams: ["parent"],
    requestBody: "DatacenterConnector",
  },
  {
    method: "GET",
    path: "/v1alpha1/{parent}/groups",
    operationId: "vmmigration.projects.locations.groups.list",
    pathParams: ["parent"],
  },
  {
    method: "POST",
    path: "/v1alpha1/{parent}/groups",
    operationId: "vmmigration.projects.locations.groups.create",
    pathParams: ["parent"],
    requestBody: "Group",
  },
  {
    method: "GET",
    path: "/v1alpha1/{parent}/imageImportJobs",
    operationId: "vmmigration.projects.locations.imageImports.imageImportJobs.list",
    pathParams: ["parent"],
  },
  {
    method: "GET",
    path: "/v1alpha1/{parent}/imageImports",
    operationId: "vmmigration.projects.locations.imageImports.list",
    pathParams: ["parent"],
  },
  {
    method: "POST",
    path: "/v1alpha1/{parent}/imageImports",
    operationId: "vmmigration.projects.locations.imageImports.create",
    pathParams: ["parent"],
    requestBody: "ImageImport",
  },
  {
    method: "GET",
    path: "/v1alpha1/{parent}/migratingVms",
    operationId: "vmmigration.projects.locations.sources.migratingVms.list",
    pathParams: ["parent"],
  },
  {
    method: "POST",
    path: "/v1alpha1/{parent}/migratingVms",
    operationId: "vmmigration.projects.locations.sources.migratingVms.create",
    pathParams: ["parent"],
    requestBody: "MigratingVm",
  },
  {
    method: "GET",
    path: "/v1alpha1/{parent}/replicationCycles",
    operationId: "vmmigration.projects.locations.sources.migratingVms.replicationCycles.list",
    pathParams: ["parent"],
  },
  {
    method: "GET",
    path: "/v1alpha1/{parent}/sources",
    operationId: "vmmigration.projects.locations.sources.list",
    pathParams: ["parent"],
  },
  {
    method: "POST",
    path: "/v1alpha1/{parent}/sources",
    operationId: "vmmigration.projects.locations.sources.create",
    pathParams: ["parent"],
    requestBody: "Source",
  },
  {
    method: "GET",
    path: "/v1alpha1/{parent}/targetProjects",
    operationId: "vmmigration.projects.locations.targetProjects.list",
    pathParams: ["parent"],
  },
  {
    method: "POST",
    path: "/v1alpha1/{parent}/targetProjects",
    operationId: "vmmigration.projects.locations.targetProjects.create",
    pathParams: ["parent"],
    requestBody: "TargetProject",
  },
  {
    method: "GET",
    path: "/v1alpha1/{parent}/utilizationReports",
    operationId: "vmmigration.projects.locations.sources.utilizationReports.list",
    pathParams: ["parent"],
  },
  {
    method: "POST",
    path: "/v1alpha1/{parent}/utilizationReports",
    operationId: "vmmigration.projects.locations.sources.utilizationReports.create",
    pathParams: ["parent"],
    requestBody: "UtilizationReport",
  },
  {
    method: "GET",
    path: "/v1alpha1/{source}:fetchInventory",
    operationId: "vmmigration.projects.locations.sources.fetchInventory",
    pathParams: ["source"],
  },
];
