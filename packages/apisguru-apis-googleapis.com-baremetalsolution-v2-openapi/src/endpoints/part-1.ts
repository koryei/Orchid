/**
 * Endpoint table (part 1 of 2) for the Bare Metal Solution API.
 *
 * One short row per OpenAPI operation: the SDK, the MCP server, the Zod
 * schemas and the tests are all derived from this table.
 */

/** One OpenAPI operation described as data. */
export interface EndpointRow {
  readonly method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  readonly path: string;
  readonly operationId: string;
  readonly summary: string;
  /** Query parameter names accepted by the operation, in spec order. */
  readonly query: readonly string[];
  /** True when the operation accepts a JSON request body. */
  readonly body: boolean;
}

export const PART_1: readonly EndpointRow[] = [
  {
    method: "POST",
    path: "/v2/{instance}:detachLun",
    operationId: "baremetalsolution.projects.locations.instances.detachLun",
    summary: "Detach a LUN from an instance.",
    query: [],
    body: true,
  },
  {
    method: "GET",
    path: "/v2/{location}/networks:listNetworkUsage",
    operationId: "baremetalsolution.projects.locations.networks.listNetworkUsage",
    summary: "List networks and the IPs used in each of them.",
    query: [],
    body: false,
  },
  {
    method: "DELETE",
    path: "/v2/{name}",
    operationId: "baremetalsolution.projects.locations.volumes.snapshots.delete",
    summary: "Delete a volume snapshot.",
    query: [],
    body: false,
  },
  {
    method: "GET",
    path: "/v2/{name}",
    operationId: "baremetalsolution.projects.locations.volumes.snapshots.get",
    summary: "Get a single volume snapshot.",
    query: [],
    body: false,
  },
  {
    method: "PATCH",
    path: "/v2/{name}",
    operationId: "baremetalsolution.projects.locations.volumes.patch",
    summary: "Update the details of a storage volume.",
    query: ["updateMask"],
    body: true,
  },
  {
    method: "GET",
    path: "/v2/{name}/locations",
    operationId: "baremetalsolution.projects.locations.list",
    summary: "List the locations supported by this service.",
    query: ["filter", "pageSize", "pageToken"],
    body: false,
  },
  {
    method: "POST",
    path: "/v2/{name}:disableInteractiveSerialConsole",
    operationId: "baremetalsolution.projects.locations.instances.disableInteractiveSerialConsole",
    summary: "Disable the interactive serial console on an instance.",
    query: [],
    body: true,
  },
  {
    method: "POST",
    path: "/v2/{name}:enableInteractiveSerialConsole",
    operationId: "baremetalsolution.projects.locations.instances.enableInteractiveSerialConsole",
    summary: "Enable the interactive serial console on an instance.",
    query: [],
    body: true,
  },
  {
    method: "POST",
    path: "/v2/{name}:evict",
    operationId: "baremetalsolution.projects.locations.volumes.luns.evict",
    summary: "Skip a LUN cool-off period and delete it immediately.",
    query: [],
    body: true,
  },
  {
    method: "GET",
    path: "/v2/{name}:loadAuthInfo",
    operationId: "baremetalsolution.projects.locations.instances.loadAuthInfo",
    summary: "Load the auth info (SSH keys, user accounts) of a server.",
    query: [],
    body: false,
  },
  {
    method: "POST",
    path: "/v2/{name}:rename",
    operationId: "baremetalsolution.projects.locations.volumes.rename",
    summary: "Rename a volume to a new id.",
    query: [],
    body: true,
  },
  {
    method: "POST",
    path: "/v2/{name}:reset",
    operationId: "baremetalsolution.projects.locations.instances.reset",
    summary: "Perform an ungraceful hard reset on a server.",
    query: [],
    body: true,
  },
  {
    method: "POST",
    path: "/v2/{name}:start",
    operationId: "baremetalsolution.projects.locations.instances.start",
    summary: "Start a server that was shut down.",
    query: [],
    body: true,
  },
  {
    method: "POST",
    path: "/v2/{name}:stop",
    operationId: "baremetalsolution.projects.locations.instances.stop",
    summary: "Stop a running server.",
    query: [],
    body: true,
  },
  {
    method: "GET",
    path: "/v2/{parent}/instances",
    operationId: "baremetalsolution.projects.locations.instances.list",
    summary: "List servers in a project and location.",
    query: ["filter", "pageSize", "pageToken"],
    body: false,
  },
];
