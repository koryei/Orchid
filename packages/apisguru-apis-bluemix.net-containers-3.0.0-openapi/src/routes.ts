/**
 * Compact route table shared by the SDK client and the MCP server.
 *
 * Each row is `METHOD /path operationId` with two optional suffixes:
 * `?a,b` lists the query parameters and `#j` / `#r` marks a JSON or raw body.
 * Path parameters are read straight from the `{name}` placeholders, so the
 * whole API surface stays a short table instead of 47 hand-written methods.
 */

/** One OpenAPI operation described by a table row. */
export interface Route {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly query: readonly string[];
  readonly body: "json" | "raw" | null;
}

const ROWS = `
POST /build buildImage?t,q,nocache,pull#r
POST /containers/create createContainer?name#j
GET /containers/floating-ips listFloatingIps?all
POST /containers/floating-ips/request requestFloatingIp
POST /containers/floating-ips/{ip}/release releaseFloatingIp
GET /containers/groups listContainerGroups
POST /containers/groups createContainerGroup#j
DELETE /containers/groups/{name_or_id} deleteContainerGroup?force
GET /containers/groups/{name_or_id} getContainerGroup
PATCH /containers/groups/{name_or_id} updateContainerGroup#j
POST /containers/groups/{name_or_id}/maproute mapContainerGroupRoute#j
POST /containers/groups/{name_or_id}/unmaproute unmapContainerGroupRoute#j
GET /containers/json listContainers?all,filters
GET /containers/messages listMessages
GET /containers/quota getQuota
PUT /containers/quota updateQuota#j
GET /containers/usage getUsage
GET /containers/version getVersion
GET /containers/{id}/status getContainerStatus
DELETE /containers/{name_or_id} deleteContainer?force
POST /containers/{name_or_id}/floating-ips/{ip}/bind bindFloatingIp
POST /containers/{name_or_id}/floating-ips/{ip}/unbind unbindFloatingIp
GET /containers/{name_or_id}/json inspectContainer
POST /containers/{name_or_id}/pause pauseContainer
POST /containers/{name_or_id}/rename renameContainer?name
POST /containers/{name_or_id}/restart restartContainer?t
POST /containers/{name_or_id}/start startContainer
POST /containers/{name_or_id}/stop stopContainer?t
POST /containers/{name_or_id}/unpause unpauseContainer
GET /images/json listImages
DELETE /images/{id} deleteImage
GET /images/{name_or_id}/json inspectImage
GET /registry/namespaces getNamespace
GET /registry/namespaces/{namespace} checkNamespace
PUT /registry/namespaces/{namespace} setNamespace
GET /tlskey getTlsKey
PUT /tlskey/refresh refreshTlsKey
POST /volumes/create createVolume?name,fsName
POST /volumes/fs/create createFileShare#j
GET /volumes/fs/flavors/json listFileShareFlavors
GET /volumes/fs/json listFileShares
DELETE /volumes/fs/{name} deleteFileShare
GET /volumes/fs/{name}/json inspectFileShare
GET /volumes/json listVolumes
DELETE /volumes/{name} deleteVolume
POST /volumes/{name} shareVolume#j
GET /volumes/{name}/json inspectVolume
`.trim();

function parseRow(row: string): Route {
  const first = row.indexOf(" ");
  const method = row.slice(0, first);
  const rest = row.slice(first + 1);
  const second = rest.indexOf(" ");
  const path = rest.slice(0, second);
  let tail = rest.slice(second + 1);

  let body: Route["body"] = null;
  const hash = tail.indexOf("#");
  if (hash >= 0) {
    body = tail.slice(hash + 1) === "j" ? "json" : "raw";
    tail = tail.slice(0, hash);
  }

  let query: string[] = [];
  let operationId = tail;
  const question = tail.indexOf("?");
  if (question >= 0) {
    operationId = tail.slice(0, question);
    query = tail.slice(question + 1).split(",");
  }

  return { method, path, operationId, query, body };
}

/** Every operation of the OpenAPI document, in table order. */
export const ROUTES: readonly Route[] = ROWS.split("\n").map(parseRow);

/** Names of the `{placeholder}` path parameters of a path template. */
export function pathParams(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}
