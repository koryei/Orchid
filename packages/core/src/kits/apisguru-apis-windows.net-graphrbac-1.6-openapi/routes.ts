/**
 * The single route table of the Graph RBAC SDK: every OpenAPI operation is one
 * row of `[operationId, method, path, clientMethod, flags]`.
 *
 * `flags` is a bit set: `1` query parameters, `2` JSON body, `4` empty response.
 */
import type { EndpointSpec } from "./models.js";

const APPS = "/{tenantID}/applications";
const APP = `${APPS}/{applicationObjectId}`;
const DELETED = "/{tenantID}/deletedApplications";
const GROUPS = "/{tenantID}/groups";
const GROUP = `${GROUPS}/{objectId}`;
const SPS = "/{tenantID}/servicePrincipals";
const SP = `${SPS}/{objectId}`;
const USERS = "/{tenantID}/users";
const USER = `${USERS}/{upnOrObjectId}`;
const GRANTS = "/{tenantID}/oauth2PermissionGrants";
const DOMAINS = "/{tenantID}/domains";

/** Every operation of the API as `[operationId, method, path, method name, flags]`. */
export const ROUTES = [
  ["Applications_List", "GET", APPS, "listApplications", 1],
  ["Applications_Create", "POST", APPS, "createApplication", 2],
  ["Applications_Delete", "DELETE", APP, "deleteApplication", 4],
  ["Applications_Get", "GET", APP, "getApplication", 0],
  ["Applications_Patch", "PATCH", APP, "patchApplication", 6],
  ["Applications_AddOwner", "POST", `${APP}/$links/owners`, "addApplicationOwner", 6],
  ["Applications_RemoveOwner", "DELETE", `${APP}/$links/owners/{ownerObjectId}`, "removeApplicationOwner", 4],
  ["Applications_ListKeyCredentials", "GET", `${APP}/keyCredentials`, "listApplicationKeyCredentials", 0],
  ["Applications_UpdateKeyCredentials", "PATCH", `${APP}/keyCredentials`, "updateApplicationKeyCredentials", 6],
  ["Applications_ListOwners", "GET", `${APP}/owners`, "listApplicationOwners", 0],
  ["Applications_ListPasswordCredentials", "GET", `${APP}/passwordCredentials`, "listApplicationPasswordCredentials", 0],
  ["Applications_UpdatePasswordCredentials", "PATCH", `${APP}/passwordCredentials`, "updateApplicationPasswordCredentials", 6],
  ["Applications_GetServicePrincipalsIdByAppId", "GET", "/{tenantID}/servicePrincipalsByAppId/{applicationID}/objectId", "getServicePrincipalIdByAppId", 0],
  ["DeletedApplications_List", "GET", DELETED, "listDeletedApplications", 1],
  ["DeletedApplications_HardDelete", "DELETE", `${DELETED}/{applicationObjectId}`, "hardDeleteApplication", 4],
  ["DeletedApplications_Restore", "POST", `${DELETED}/{objectId}/restore`, "restoreDeletedApplication", 0],
  ["Domains_List", "GET", DOMAINS, "listDomains", 1],
  ["Domains_Get", "GET", `${DOMAINS}/{domainName}`, "getDomain", 0],
  ["Objects_GetObjectsByObjectIds", "POST", "/{tenantID}/getObjectsByObjectIds", "getObjectsByObjectIds", 2],
  ["Groups_List", "GET", GROUPS, "listGroups", 1],
  ["Groups_Create", "POST", GROUPS, "createGroup", 2],
  ["Groups_AddMember", "POST", `${GROUPS}/{groupObjectId}/$links/members`, "addGroupMember", 6],
  ["Groups_RemoveMember", "DELETE", `${GROUPS}/{groupObjectId}/$links/members/{memberObjectId}`, "removeGroupMember", 4],
  ["Groups_Delete", "DELETE", GROUP, "deleteGroup", 4],
  ["Groups_Get", "GET", GROUP, "getGroup", 0],
  ["Groups_AddOwner", "POST", `${GROUP}/$links/owners`, "addGroupOwner", 6],
  ["Groups_RemoveOwner", "DELETE", `${GROUP}/$links/owners/{ownerObjectId}`, "removeGroupOwner", 4],
  ["Groups_GetMemberGroups", "POST", `${GROUP}/getMemberGroups`, "getGroupMemberGroups", 2],
  ["Groups_GetGroupMembers", "GET", `${GROUP}/members`, "getGroupMembers", 0],
  ["Groups_ListOwners", "GET", `${GROUP}/owners`, "listGroupOwners", 0],
  ["Groups_IsMemberOf", "POST", "/{tenantID}/isMemberOf", "isMemberOf", 2],
  ["SignedInUser_Get", "GET", "/{tenantID}/me", "getSignedInUser", 0],
  ["SignedInUser_ListOwnedObjects", "GET", "/{tenantID}/me/ownedObjects", "listSignedInUserOwnedObjects", 0],
  ["OAuth2PermissionGrant_List", "GET", GRANTS, "listOAuth2PermissionGrants", 1],
  ["OAuth2PermissionGrant_Create", "POST", GRANTS, "createOAuth2PermissionGrant", 2],
  ["OAuth2PermissionGrant_Delete", "DELETE", `${GRANTS}/{objectId}`, "deleteOAuth2PermissionGrant", 4],
  ["ServicePrincipals_List", "GET", SPS, "listServicePrincipals", 1],
  ["ServicePrincipals_Create", "POST", SPS, "createServicePrincipal", 2],
  ["ServicePrincipals_Delete", "DELETE", SP, "deleteServicePrincipal", 4],
  ["ServicePrincipals_Get", "GET", SP, "getServicePrincipal", 0],
  ["ServicePrincipals_Update", "PATCH", SP, "updateServicePrincipal", 6],
  ["ServicePrincipals_AddOwner", "POST", `${SP}/$links/owners`, "addServicePrincipalOwner", 6],
  ["ServicePrincipals_RemoveOwner", "DELETE", `${SP}/$links/owners/{ownerObjectId}`, "removeServicePrincipalOwner", 4],
  ["ServicePrincipals_ListAppRoleAssignedTo", "GET", `${SP}/appRoleAssignedTo`, "listServicePrincipalAppRoleAssignedTo", 0],
  ["ServicePrincipals_ListAppRoleAssignments", "GET", `${SP}/appRoleAssignments`, "listServicePrincipalAppRoleAssignments", 0],
  ["ServicePrincipals_ListKeyCredentials", "GET", `${SP}/keyCredentials`, "listServicePrincipalKeyCredentials", 0],
  ["ServicePrincipals_UpdateKeyCredentials", "PATCH", `${SP}/keyCredentials`, "updateServicePrincipalKeyCredentials", 6],
  ["ServicePrincipals_ListOwners", "GET", `${SP}/owners`, "listServicePrincipalOwners", 0],
  ["ServicePrincipals_ListPasswordCredentials", "GET", `${SP}/passwordCredentials`, "listServicePrincipalPasswordCredentials", 0],
  ["ServicePrincipals_UpdatePasswordCredentials", "PATCH", `${SP}/passwordCredentials`, "updateServicePrincipalPasswordCredentials", 6],
  ["Users_List", "GET", USERS, "listUsers", 1],
  ["Users_Create", "POST", USERS, "createUser", 2],
  ["Users_GetMemberGroups", "POST", `${USERS}/{objectId}/getMemberGroups`, "getUserMemberGroups", 2],
  ["Users_Delete", "DELETE", USER, "deleteUser", 4],
  ["Users_Get", "GET", USER, "getUser", 0],
  ["Users_Update", "PATCH", USER, "updateUser", 6],
] as const;

/** Union of every operation identifier implemented by the SDK. */
export type OperationId = (typeof ROUTES)[number][0];

/** Every operation defined in the OpenAPI document (paths + methods). */
export const SDK_ENDPOINTS: readonly (EndpointSpec & { readonly operationId: OperationId })[] =
  ROUTES.map(([operationId, method, path]) => ({ method, path, operationId }));
