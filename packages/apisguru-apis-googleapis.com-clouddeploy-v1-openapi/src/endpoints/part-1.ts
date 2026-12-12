/**
 * Endpoint table, part 1 of 2: operations whose path parameter is `name`.
 *
 * One row is one OpenAPI operation: the SDK method name, the HTTP method, the
 * path template, the path parameter, the operation id and whether the
 * operation accepts a request body.
 */
import type { EndpointRow } from "./row";

/** Operations addressed by a `{name}` path parameter. */
export const PART_1: readonly EndpointRow[] = [
  ["deleteTarget", "DELETE", "/v1/{name}", "name", "clouddeploy.projects.locations.targets.delete", false],
  ["getTarget", "GET", "/v1/{name}", "name", "clouddeploy.projects.locations.targets.get", false],
  ["patchTarget", "PATCH", "/v1/{name}", "name", "clouddeploy.projects.locations.targets.patch", true],
  ["listLocations", "GET", "/v1/{name}/locations", "name", "clouddeploy.projects.locations.list", false],
  ["listOperations", "GET", "/v1/{name}/operations", "name", "clouddeploy.projects.locations.operations.list", false],
  [
    "abandonRelease",
    "POST",
    "/v1/{name}:abandon",
    "name",
    "clouddeploy.projects.locations.deliveryPipelines.releases.abandon",
    true,
  ],
  [
    "advanceRollout",
    "POST",
    "/v1/{name}:advance",
    "name",
    "clouddeploy.projects.locations.deliveryPipelines.releases.rollouts.advance",
    true,
  ],
  [
    "approveRollout",
    "POST",
    "/v1/{name}:approve",
    "name",
    "clouddeploy.projects.locations.deliveryPipelines.releases.rollouts.approve",
    true,
  ],
  ["cancelOperation", "POST", "/v1/{name}:cancel", "name", "clouddeploy.projects.locations.operations.cancel", true],
  [
    "rollbackTarget",
    "POST",
    "/v1/{name}:rollbackTarget",
    "name",
    "clouddeploy.projects.locations.deliveryPipelines.rollbackTarget",
    true,
  ],
  [
    "terminateJobRun",
    "POST",
    "/v1/{name}:terminate",
    "name",
    "clouddeploy.projects.locations.deliveryPipelines.releases.rollouts.jobRuns.terminate",
    true,
  ],
];
