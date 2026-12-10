/**
 * Endpoint manifest for the Google Cloud Notebooks API (v1), derived from
 * `specs/valid/apisguru-apis-googleapis.com-notebooks-v1-openapi.json`.
 *
 * Every `(METHOD, path)` pair of the OpenAPI document appears exactly once, so
 * consumers can audit 100% parity against the upstream specification.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** `METHOD path operationId`, one operation per line, in specification order. */
const TABLE = `DELETE /v1/{name} notebooks.projects.locations.schedules.delete
GET /v1/{name} notebooks.projects.locations.schedules.get
PATCH /v1/{name} notebooks.projects.locations.runtimes.patch
GET /v1/{name}/locations notebooks.projects.locations.list
GET /v1/{name}/operations notebooks.projects.locations.operations.list
POST /v1/{name}:cancel notebooks.projects.locations.operations.cancel
POST /v1/{name}:diagnose notebooks.projects.locations.runtimes.diagnose
GET /v1/{name}:getInstanceHealth notebooks.projects.locations.instances.getInstanceHealth
POST /v1/{name}:migrate notebooks.projects.locations.runtimes.migrate
POST /v1/{name}:refreshRuntimeTokenInternal notebooks.projects.locations.runtimes.refreshRuntimeTokenInternal
POST /v1/{name}:report notebooks.projects.locations.instances.report
POST /v1/{name}:reportEvent notebooks.projects.locations.runtimes.reportEvent
POST /v1/{name}:reset notebooks.projects.locations.runtimes.reset
POST /v1/{name}:rollback notebooks.projects.locations.instances.rollback
PATCH /v1/{name}:setAccelerator notebooks.projects.locations.instances.setAccelerator
PATCH /v1/{name}:setLabels notebooks.projects.locations.instances.setLabels
PATCH /v1/{name}:setMachineType notebooks.projects.locations.instances.setMachineType
POST /v1/{name}:start notebooks.projects.locations.runtimes.start
POST /v1/{name}:stop notebooks.projects.locations.runtimes.stop
POST /v1/{name}:switch notebooks.projects.locations.runtimes.switch
POST /v1/{name}:trigger notebooks.projects.locations.schedules.trigger
PATCH /v1/{name}:updateConfig notebooks.projects.locations.instances.updateConfig
PATCH /v1/{name}:updateMetadataItems notebooks.projects.locations.instances.updateMetadataItems
PATCH /v1/{name}:updateShieldedInstanceConfig notebooks.projects.locations.instances.updateShieldedInstanceConfig
POST /v1/{name}:upgrade notebooks.projects.locations.runtimes.upgrade
POST /v1/{name}:upgradeInternal notebooks.projects.locations.instances.upgradeInternal
GET /v1/{notebookInstance}:isUpgradeable notebooks.projects.locations.instances.isUpgradeable
GET /v1/{parent}/environments notebooks.projects.locations.environments.list
POST /v1/{parent}/environments notebooks.projects.locations.environments.create
GET /v1/{parent}/executions notebooks.projects.locations.executions.list
POST /v1/{parent}/executions notebooks.projects.locations.executions.create
GET /v1/{parent}/instances notebooks.projects.locations.instances.list
POST /v1/{parent}/instances notebooks.projects.locations.instances.create
POST /v1/{parent}/instances:register notebooks.projects.locations.instances.register
GET /v1/{parent}/runtimes notebooks.projects.locations.runtimes.list
POST /v1/{parent}/runtimes notebooks.projects.locations.runtimes.create
GET /v1/{parent}/schedules notebooks.projects.locations.schedules.list
POST /v1/{parent}/schedules notebooks.projects.locations.schedules.create
GET /v1/{resource}:getIamPolicy notebooks.projects.locations.runtimes.getIamPolicy
POST /v1/{resource}:setIamPolicy notebooks.projects.locations.runtimes.setIamPolicy
POST /v1/{resource}:testIamPermissions notebooks.projects.locations.runtimes.testIamPermissions`;

function parseTable(table: string): readonly EndpointSpec[] {
  return table
    .split("\n")
    .filter((line) => line.trim().length > 0)
    .map((line) => {
      const [method, path, operationId] = line.trim().split(" ");
      if (method === undefined || path === undefined || operationId === undefined) {
        throw new Error(`Malformed endpoint row: ${line}`);
      }
      return { method, path, operationId };
    });
}

/** 100% of the operations defined in the Notebooks API OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = parseTable(TABLE);
