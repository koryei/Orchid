import type { Row } from "./types";

/** Connection-scoped operations of the Connectors API (v2), part 2. */
export const PART_2: readonly Row[] = [
  ["POST", "/v2/{name}:exchangeAuthCode", "connectors.projects.locations.connections.exchangeAuthCode", 1],
  ["POST", "/v2/{name}:execute", "connectors.projects.locations.connections.actions.execute", 1],
  ["POST", "/v2/{name}:refreshAccessToken", "connectors.projects.locations.connections.refreshAccessToken", 1],
  ["GET", "/v2/{parent}/actions", "connectors.projects.locations.connections.actions.list"],
  ["GET", "/v2/{parent}/entities", "connectors.projects.locations.connections.entityTypes.entities.list"],
  ["POST", "/v2/{parent}/entities", "connectors.projects.locations.connections.entityTypes.entities.create", 1],
  ["GET", "/v2/{parent}/entityTypes", "connectors.projects.locations.connections.entityTypes.list"],
];
