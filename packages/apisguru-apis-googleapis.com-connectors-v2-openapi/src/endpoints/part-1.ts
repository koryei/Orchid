import type { Row } from "./types";

/** Connection-scoped operations of the Connectors API (v2), part 1. */
export const PART_1: readonly Row[] = [
  ["POST", "/v2/{connection}:executeSqlQuery", "connectors.projects.locations.connections.executeSqlQuery", 1],
  [
    "POST",
    "/v2/{entityType}/entities:deleteEntitiesWithConditions",
    "connectors.projects.locations.connections.entityTypes.entities.deleteEntitiesWithConditions",
  ],
  [
    "POST",
    "/v2/{entityType}/entities:updateEntitiesWithConditions",
    "connectors.projects.locations.connections.entityTypes.entities.updateEntitiesWithConditions",
    1,
  ],
  ["DELETE", "/v2/{name}", "connectors.projects.locations.connections.entityTypes.entities.delete"],
  ["GET", "/v2/{name}", "connectors.projects.locations.connections.entityTypes.entities.get"],
  ["PATCH", "/v2/{name}", "connectors.projects.locations.connections.entityTypes.entities.patch", 1],
  ["GET", "/v2/{name}:checkReadiness", "connectors.projects.locations.connections.checkReadiness"],
  ["GET", "/v2/{name}:checkStatus", "connectors.projects.locations.connections.checkStatus"],
];
