/**
 * Typed client surface: one method signature per OpenAPI operation.
 * Type-only, so it is erased at compile time.
 */
import type {
  ADGroup,
  AppRoleAssignmentListResult,
  Application,
  ApplicationListResult,
  CheckGroupMembershipResult,
  DirectoryObjectListResult,
  Domain,
  DomainListResult,
  GroupListResult,
  KeyCredentialListResult,
  MemberGroupsResult,
  OAuth2PermissionGrant,
  OAuth2PermissionGrantListResult,
  PasswordCredentialListResult,
  ServicePrincipal,
  ServicePrincipalListResult,
  ServicePrincipalObjectResult,
  User,
  UserListResult,
} from "./models.js";
import type {
  AddOwnerParameters,
  ApplicationCreateParameters,
  ApplicationUpdateParameters,
  CheckGroupMembershipParameters,
  GetObjectsParameters,
  GroupAddMemberParameters,
  GroupCreateParameters,
  GroupGetMemberGroupsParameters,
  KeyCredentialsUpdateParameters,
  PasswordCredentialsUpdateParameters,
  RequestOptions,
  ServicePrincipalCreateParameters,
  ServicePrincipalUpdateParameters,
  UserCreateParameters,
  UserGetMemberGroupsParameters,
  UserUpdateParameters,
} from "./params.js";
import type { QueryValue } from "./models.js";

/** Typed surface of every generated client method. */
export interface ClientSurface {
  /** `GET /{tenantID}/applications` */
  listApplications(params?: Record<string, QueryValue>, options?: RequestOptions): Promise<ApplicationListResult>;
  /** `POST /{tenantID}/applications` */
  createApplication(body: ApplicationCreateParameters, options?: RequestOptions): Promise<Application>;
  /** `DELETE /{tenantID}/applications/{applicationObjectId}` */
  deleteApplication(applicationObjectId: string, options?: RequestOptions): Promise<void>;
  /** `GET /{tenantID}/applications/{applicationObjectId}` */
  getApplication(applicationObjectId: string, options?: RequestOptions): Promise<Application>;
  /** `PATCH /{tenantID}/applications/{applicationObjectId}` */
  patchApplication(applicationObjectId: string, body: ApplicationUpdateParameters, options?: RequestOptions): Promise<void>;
  /** `POST /{tenantID}/applications/{applicationObjectId}/$links/owners` */
  addApplicationOwner(applicationObjectId: string, body: AddOwnerParameters, options?: RequestOptions): Promise<void>;
  /** `DELETE /{tenantID}/applications/{applicationObjectId}/$links/owners/{ownerObjectId}` */
  removeApplicationOwner(applicationObjectId: string, ownerObjectId: string, options?: RequestOptions): Promise<void>;
  /** `GET /{tenantID}/applications/{applicationObjectId}/keyCredentials` */
  listApplicationKeyCredentials(applicationObjectId: string, options?: RequestOptions): Promise<KeyCredentialListResult>;
  /** `PATCH /{tenantID}/applications/{applicationObjectId}/keyCredentials` */
  updateApplicationKeyCredentials(applicationObjectId: string, body: KeyCredentialsUpdateParameters, options?: RequestOptions): Promise<void>;
  /** `GET /{tenantID}/applications/{applicationObjectId}/owners` */
  listApplicationOwners(applicationObjectId: string, options?: RequestOptions): Promise<DirectoryObjectListResult>;
  /** `GET /{tenantID}/applications/{applicationObjectId}/passwordCredentials` */
  listApplicationPasswordCredentials(applicationObjectId: string, options?: RequestOptions): Promise<PasswordCredentialListResult>;
  /** `PATCH /{tenantID}/applications/{applicationObjectId}/passwordCredentials` */
  updateApplicationPasswordCredentials(applicationObjectId: string, body: PasswordCredentialsUpdateParameters, options?: RequestOptions): Promise<void>;
  /** `GET /{tenantID}/deletedApplications` */
  listDeletedApplications(params?: Record<string, QueryValue>, options?: RequestOptions): Promise<ApplicationListResult>;
  /** `DELETE /{tenantID}/deletedApplications/{applicationObjectId}` */
  hardDeleteApplication(applicationObjectId: string, options?: RequestOptions): Promise<void>;
  /** `POST /{tenantID}/deletedApplications/{objectId}/restore` */
  restoreDeletedApplication(objectId: string, options?: RequestOptions): Promise<Application>;
  /** `GET /{tenantID}/domains` */
  listDomains(params?: Record<string, QueryValue>, options?: RequestOptions): Promise<DomainListResult>;
  /** `GET /{tenantID}/domains/{domainName}` */
  getDomain(domainName: string, options?: RequestOptions): Promise<Domain>;
  /** `POST /{tenantID}/getObjectsByObjectIds` */
  getObjectsByObjectIds(body: GetObjectsParameters, options?: RequestOptions): Promise<DirectoryObjectListResult>;
  /** `GET /{tenantID}/groups` */
  listGroups(params?: Record<string, QueryValue>, options?: RequestOptions): Promise<GroupListResult>;
  /** `POST /{tenantID}/groups` */
  createGroup(body: GroupCreateParameters, options?: RequestOptions): Promise<ADGroup>;
  /** `POST /{tenantID}/groups/{groupObjectId}/$links/members` */
  addGroupMember(groupObjectId: string, body: GroupAddMemberParameters, options?: RequestOptions): Promise<void>;
  /** `DELETE /{tenantID}/groups/{groupObjectId}/$links/members/{memberObjectId}` */
  removeGroupMember(groupObjectId: string, memberObjectId: string, options?: RequestOptions): Promise<void>;
  /** `DELETE /{tenantID}/groups/{objectId}` */
  deleteGroup(objectId: string, options?: RequestOptions): Promise<void>;
  /** `GET /{tenantID}/groups/{objectId}` */
  getGroup(objectId: string, options?: RequestOptions): Promise<ADGroup>;
  /** `POST /{tenantID}/groups/{objectId}/$links/owners` */
  addGroupOwner(objectId: string, body: AddOwnerParameters, options?: RequestOptions): Promise<void>;
  /** `DELETE /{tenantID}/groups/{objectId}/$links/owners/{ownerObjectId}` */
  removeGroupOwner(objectId: string, ownerObjectId: string, options?: RequestOptions): Promise<void>;
  /** `POST /{tenantID}/groups/{objectId}/getMemberGroups` */
  getGroupMemberGroups(objectId: string, body: GroupGetMemberGroupsParameters, options?: RequestOptions): Promise<MemberGroupsResult>;
  /** `GET /{tenantID}/groups/{objectId}/members` */
  getGroupMembers(objectId: string, options?: RequestOptions): Promise<DirectoryObjectListResult>;
  /** `GET /{tenantID}/groups/{objectId}/owners` */
  listGroupOwners(objectId: string, options?: RequestOptions): Promise<DirectoryObjectListResult>;
  /** `POST /{tenantID}/isMemberOf` */
  isMemberOf(body: CheckGroupMembershipParameters, options?: RequestOptions): Promise<CheckGroupMembershipResult>;
  /** `GET /{tenantID}/me` */
  getSignedInUser(options?: RequestOptions): Promise<User>;
  /** `GET /{tenantID}/me/ownedObjects` */
  listSignedInUserOwnedObjects(options?: RequestOptions): Promise<DirectoryObjectListResult>;
  /** `GET /{tenantID}/oauth2PermissionGrants` */
  listOAuth2PermissionGrants(params?: Record<string, QueryValue>, options?: RequestOptions): Promise<OAuth2PermissionGrantListResult>;
  /** `POST /{tenantID}/oauth2PermissionGrants` */
  createOAuth2PermissionGrant(body: OAuth2PermissionGrant, options?: RequestOptions): Promise<OAuth2PermissionGrant>;
  /** `DELETE /{tenantID}/oauth2PermissionGrants/{objectId}` */
  deleteOAuth2PermissionGrant(objectId: string, options?: RequestOptions): Promise<void>;
  /** `GET /{tenantID}/servicePrincipals` */
  listServicePrincipals(params?: Record<string, QueryValue>, options?: RequestOptions): Promise<ServicePrincipalListResult>;
  /** `POST /{tenantID}/servicePrincipals` */
  createServicePrincipal(body: ServicePrincipalCreateParameters, options?: RequestOptions): Promise<ServicePrincipal>;
  /** `DELETE /{tenantID}/servicePrincipals/{objectId}` */
  deleteServicePrincipal(objectId: string, options?: RequestOptions): Promise<void>;
  /** `GET /{tenantID}/servicePrincipals/{objectId}` */
  getServicePrincipal(objectId: string, options?: RequestOptions): Promise<ServicePrincipal>;
  /** `PATCH /{tenantID}/servicePrincipals/{objectId}` */
  updateServicePrincipal(objectId: string, body: ServicePrincipalUpdateParameters, options?: RequestOptions): Promise<void>;
  /** `POST /{tenantID}/servicePrincipals/{objectId}/$links/owners` */
  addServicePrincipalOwner(objectId: string, body: AddOwnerParameters, options?: RequestOptions): Promise<void>;
  /** `DELETE /{tenantID}/servicePrincipals/{objectId}/$links/owners/{ownerObjectId}` */
  removeServicePrincipalOwner(objectId: string, ownerObjectId: string, options?: RequestOptions): Promise<void>;
  /** `GET /{tenantID}/servicePrincipals/{objectId}/appRoleAssignedTo` */
  listServicePrincipalAppRoleAssignedTo(objectId: string, options?: RequestOptions): Promise<AppRoleAssignmentListResult>;
  /** `GET /{tenantID}/servicePrincipals/{objectId}/appRoleAssignments` */
  listServicePrincipalAppRoleAssignments(objectId: string, options?: RequestOptions): Promise<AppRoleAssignmentListResult>;
  /** `GET /{tenantID}/servicePrincipals/{objectId}/keyCredentials` */
  listServicePrincipalKeyCredentials(objectId: string, options?: RequestOptions): Promise<KeyCredentialListResult>;
  /** `PATCH /{tenantID}/servicePrincipals/{objectId}/keyCredentials` */
  updateServicePrincipalKeyCredentials(objectId: string, body: KeyCredentialsUpdateParameters, options?: RequestOptions): Promise<void>;
  /** `GET /{tenantID}/servicePrincipals/{objectId}/owners` */
  listServicePrincipalOwners(objectId: string, options?: RequestOptions): Promise<DirectoryObjectListResult>;
  /** `GET /{tenantID}/servicePrincipals/{objectId}/passwordCredentials` */
  listServicePrincipalPasswordCredentials(objectId: string, options?: RequestOptions): Promise<PasswordCredentialListResult>;
  /** `PATCH /{tenantID}/servicePrincipals/{objectId}/passwordCredentials` */
  updateServicePrincipalPasswordCredentials(objectId: string, body: PasswordCredentialsUpdateParameters, options?: RequestOptions): Promise<void>;
  /** `GET /{tenantID}/servicePrincipalsByAppId/{applicationID}/objectId` */
  getServicePrincipalIdByAppId(applicationID: string, options?: RequestOptions): Promise<ServicePrincipalObjectResult>;
  /** `GET /{tenantID}/users` */
  listUsers(params?: Record<string, QueryValue>, options?: RequestOptions): Promise<UserListResult>;
  /** `POST /{tenantID}/users` */
  createUser(body: UserCreateParameters, options?: RequestOptions): Promise<User>;
  /** `POST /{tenantID}/users/{objectId}/getMemberGroups` */
  getUserMemberGroups(objectId: string, body: UserGetMemberGroupsParameters, options?: RequestOptions): Promise<MemberGroupsResult>;
  /** `DELETE /{tenantID}/users/{upnOrObjectId}` */
  deleteUser(upnOrObjectId: string, options?: RequestOptions): Promise<void>;
  /** `GET /{tenantID}/users/{upnOrObjectId}` */
  getUser(upnOrObjectId: string, options?: RequestOptions): Promise<User>;
  /** `PATCH /{tenantID}/users/{upnOrObjectId}` */
  updateUser(upnOrObjectId: string, body: UserUpdateParameters, options?: RequestOptions): Promise<void>;
}
