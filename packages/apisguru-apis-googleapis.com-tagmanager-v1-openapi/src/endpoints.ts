/**
 * Compact route table for the Google Tag Manager API v1.
 *
 * Each row is `[method, path, operationId, methodName, hasBody]`. The table is
 * the single source of truth for `SDK_ENDPOINTS`, the runtime client methods
 * and the semantic MCP tool catalogue, so no endpoint is ever written twice.
 */

/** One OpenAPI operation: `[method, path, operationId, methodName, hasBody]`. */
export type Route = readonly [
  method: string,
  path: string,
  operationId: string,
  methodName: string,
  hasBody: 0 | 1
];

const A = "/tagmanager/v1/accounts";
const C = `${A}/{accountId}/containers`;
const E = `${C}/{containerId}/environments`;
const F = `${C}/{containerId}/folders`;
const T = `${C}/{containerId}/tags`;
const R = `${C}/{containerId}/triggers`;
const V = `${C}/{containerId}/variables`;
const S = `${C}/{containerId}/versions`;
const P = `${A}/{accountId}/permissions`;

/** 100% of the operations defined in the OpenAPI document. */
export const ROUTES: readonly Route[] = [
  ["GET", A, "tagmanager.accounts.list", "accountsList", 0],
  ["GET", `${A}/{accountId}`, "tagmanager.accounts.get", "accountsGet", 0],
  ["PUT", `${A}/{accountId}`, "tagmanager.accounts.update", "accountsUpdate", 1],

  ["GET", C, "tagmanager.accounts.containers.list", "containersList", 0],
  ["POST", C, "tagmanager.accounts.containers.create", "containersCreate", 1],
  ["DELETE", `${C}/{containerId}`, "tagmanager.accounts.containers.delete", "containersDelete", 0],
  ["GET", `${C}/{containerId}`, "tagmanager.accounts.containers.get", "containersGet", 0],
  ["PUT", `${C}/{containerId}`, "tagmanager.accounts.containers.update", "containersUpdate", 1],

  ["GET", E, "tagmanager.accounts.containers.environments.list", "environmentsList", 0],
  ["POST", E, "tagmanager.accounts.containers.environments.create", "environmentsCreate", 1],
  ["DELETE", `${E}/{environmentId}`, "tagmanager.accounts.containers.environments.delete", "environmentsDelete", 0],
  ["GET", `${E}/{environmentId}`, "tagmanager.accounts.containers.environments.get", "environmentsGet", 0],
  ["PUT", `${E}/{environmentId}`, "tagmanager.accounts.containers.environments.update", "environmentsUpdate", 1],

  ["GET", F, "tagmanager.accounts.containers.folders.list", "foldersList", 0],
  ["POST", F, "tagmanager.accounts.containers.folders.create", "foldersCreate", 1],
  ["DELETE", `${F}/{folderId}`, "tagmanager.accounts.containers.folders.delete", "foldersDelete", 0],
  ["GET", `${F}/{folderId}`, "tagmanager.accounts.containers.folders.get", "foldersGet", 0],
  ["PUT", `${F}/{folderId}`, "tagmanager.accounts.containers.folders.update", "foldersUpdate", 1],
  ["GET", `${F}/{folderId}/entities`, "tagmanager.accounts.containers.folders.entities.list", "folderEntitiesList", 0],

  ["PUT", `${C}/{containerId}/move_folders/{folderId}`, "tagmanager.accounts.containers.move_folders.update", "moveFoldersUpdate", 1],
  ["PUT", `${C}/{containerId}/reauthorize_environments/{environmentId}`, "tagmanager.accounts.containers.reauthorize_environments.update", "reauthorizeEnvironmentsUpdate", 1],

  ["GET", T, "tagmanager.accounts.containers.tags.list", "tagsList", 0],
  ["POST", T, "tagmanager.accounts.containers.tags.create", "tagsCreate", 1],
  ["DELETE", `${T}/{tagId}`, "tagmanager.accounts.containers.tags.delete", "tagsDelete", 0],
  ["GET", `${T}/{tagId}`, "tagmanager.accounts.containers.tags.get", "tagsGet", 0],
  ["PUT", `${T}/{tagId}`, "tagmanager.accounts.containers.tags.update", "tagsUpdate", 1],

  ["GET", R, "tagmanager.accounts.containers.triggers.list", "triggersList", 0],
  ["POST", R, "tagmanager.accounts.containers.triggers.create", "triggersCreate", 1],
  ["DELETE", `${R}/{triggerId}`, "tagmanager.accounts.containers.triggers.delete", "triggersDelete", 0],
  ["GET", `${R}/{triggerId}`, "tagmanager.accounts.containers.triggers.get", "triggersGet", 0],
  ["PUT", `${R}/{triggerId}`, "tagmanager.accounts.containers.triggers.update", "triggersUpdate", 1],

  ["GET", V, "tagmanager.accounts.containers.variables.list", "variablesList", 0],
  ["POST", V, "tagmanager.accounts.containers.variables.create", "variablesCreate", 1],
  ["DELETE", `${V}/{variableId}`, "tagmanager.accounts.containers.variables.delete", "variablesDelete", 0],
  ["GET", `${V}/{variableId}`, "tagmanager.accounts.containers.variables.get", "variablesGet", 0],
  ["PUT", `${V}/{variableId}`, "tagmanager.accounts.containers.variables.update", "variablesUpdate", 1],

  ["GET", S, "tagmanager.accounts.containers.versions.list", "versionsList", 0],
  ["POST", S, "tagmanager.accounts.containers.versions.create", "versionsCreate", 1],
  ["DELETE", `${S}/{containerVersionId}`, "tagmanager.accounts.containers.versions.delete", "versionsDelete", 0],
  ["GET", `${S}/{containerVersionId}`, "tagmanager.accounts.containers.versions.get", "versionsGet", 0],
  ["PUT", `${S}/{containerVersionId}`, "tagmanager.accounts.containers.versions.update", "versionsUpdate", 1],
  ["POST", `${S}/{containerVersionId}/publish`, "tagmanager.accounts.containers.versions.publish", "versionsPublish", 0],
  ["POST", `${S}/{containerVersionId}/restore`, "tagmanager.accounts.containers.versions.restore", "versionsRestore", 0],
  ["POST", `${S}/{containerVersionId}/undelete`, "tagmanager.accounts.containers.versions.undelete", "versionsUndelete", 0],

  ["GET", P, "tagmanager.accounts.permissions.list", "permissionsList", 0],
  ["POST", P, "tagmanager.accounts.permissions.create", "permissionsCreate", 1],
  ["DELETE", `${P}/{permissionId}`, "tagmanager.accounts.permissions.delete", "permissionsDelete", 0],
  ["GET", `${P}/{permissionId}`, "tagmanager.accounts.permissions.get", "permissionsGet", 0],
  ["PUT", `${P}/{permissionId}`, "tagmanager.accounts.permissions.update", "permissionsUpdate", 1]
];
