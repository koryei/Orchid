/**
 * Type-only declarations of the Graph RBAC SDK: request/response models,
 * query parameter shapes and the typed client surface.
 *
 * Nothing here survives compilation, so it adds nothing to the bundle.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query parameters of a request. */
export type Query = Readonly<Record<string, QueryValue>>;

/** Path parameters of a request, keyed by template placeholder name. */
export type PathParams = Readonly<Record<string, string | number>>;

/** Arbitrary JSON object accepted or returned by the Graph API. */
export type JsonObject = Record<string, unknown>;

/** Base shape of an Active Directory object. */
export interface DirectoryObject {
  objectId?: string;
  objectType?: string;
  deletionTimestamp?: string | null;
  [key: string]: unknown;
}

/** Active Directory application information. */
export interface Application extends DirectoryObject {
  appId?: string;
  displayName?: string;
  identifierUris?: readonly string[];
  homepage?: string;
  availableToOtherTenants?: boolean;
}

/** Active Directory group information. */
export interface ADGroup extends DirectoryObject {
  displayName?: string;
  mail?: string;
  mailEnabled?: boolean;
  mailNickname?: string;
  securityEnabled?: boolean;
}

/** Active Directory user information. */
export interface User extends DirectoryObject {
  accountEnabled?: boolean;
  displayName?: string;
  mail?: string;
  mailNickname?: string;
  userPrincipalName?: string;
  userType?: string;
}

/** Active Directory service principal information. */
export interface ServicePrincipal extends DirectoryObject {
  appId?: string;
  displayName?: string;
  servicePrincipalNames?: readonly string[];
  accountEnabled?: boolean;
}

/** Active Directory domain information. */
export interface Domain {
  name?: string;
  authenticationType?: string;
  isDefault?: boolean;
  isVerified?: boolean;
}

/** Application list operation result. */
export interface ApplicationListResult {
  value?: readonly Application[];
  "odata.nextLink"?: string;
}

/** Group list operation result. */
export interface GroupListResult {
  value?: readonly ADGroup[];
  "odata.nextLink"?: string;
}

/** User list operation result. */
export interface UserListResult {
  value?: readonly User[];
  "odata.nextLink"?: string;
}

/** Service principal list operation result. */
export interface ServicePrincipalListResult {
  value?: readonly ServicePrincipal[];
  "odata.nextLink"?: string;
}

/** Directory object list operation result. */
export interface DirectoryObjectListResult {
  value?: readonly DirectoryObject[];
  "odata.nextLink"?: string;
}

/** Domain list operation result. */
export interface DomainListResult {
  value?: readonly Domain[];
}

/** App role assignment information. */
export interface AppRoleAssignment extends DirectoryObject {
  id?: string;
  principalDisplayName?: string;
  principalId?: string;
  principalType?: string;
  resourceDisplayName?: string;
  resourceId?: string;
}

/** App role assignment list operation result. */
export interface AppRoleAssignmentListResult {
  value?: readonly AppRoleAssignment[];
  "odata.nextLink"?: string;
}

/** Active Directory key credential information. */
export interface KeyCredential {
  customKeyIdentifier?: string;
  endDate?: string;
  keyId?: string;
  startDate?: string;
  type?: string;
  usage?: string;
  value?: string;
}

/** Active Directory password credential information. */
export interface PasswordCredential {
  customKeyIdentifier?: string;
  endDate?: string;
  keyId?: string;
  startDate?: string;
  value?: string;
}

/** Key credential list operation result. */
export interface KeyCredentialListResult {
  value?: readonly KeyCredential[];
}

/** Password credential list operation result. */
export interface PasswordCredentialListResult {
  value?: readonly PasswordCredential[];
}

/** Request parameters for a KeyCredentials update operation. */
export interface KeyCredentialsUpdateParameters {
  value: readonly KeyCredential[];
}

/** Request parameters for a PasswordCredentials update operation. */
export interface PasswordCredentialsUpdateParameters {
  value: readonly PasswordCredential[];
}

/** Represents an OAuth 2.0 permission grant. */
export interface OAuth2PermissionGrant {
  objectId?: string;
  clientId?: string;
  consentType?: string;
  expiryTime?: string;
  principalId?: string | null;
  resourceId?: string;
  scope?: string;
  startTime?: string;
  "odata.type"?: string;
}

/** OAuth2 permission grant list operation result. */
export interface OAuth2PermissionGrantListResult {
  value?: readonly OAuth2PermissionGrant[];
  "odata.nextLink"?: string;
}

/** Service principal object result. */
export interface ServicePrincipalObjectResult {
  value?: string;
  "odata.metadata"?: string;
}

/** Server response for the IsMemberOf API call. */
export interface CheckGroupMembershipResult {
  value?: boolean;
}

/** Server response for a GetMemberGroups API call. */
export interface MemberGroupsResult {
  value?: readonly string[];
}

/** Active Directory error message. */
export interface ErrorMessage {
  value?: string;
}

/** Active Directory OData error information. */
export interface OdataError {
  code?: string;
  message?: ErrorMessage;
}

/** Active Directory error information. */
export interface GraphError {
  "odata.error"?: OdataError;
}

/** Owner link request parameters. */
export interface AddOwnerParameters {
  url: string;
  [key: string]: unknown;
}

/** Request parameters for adding a member to a group. */
export interface GroupAddMemberParameters {
  url: string;
  [key: string]: unknown;
}

/** Request parameters for creating a new group. */
export interface GroupCreateParameters {
  displayName: string;
  mailEnabled: boolean;
  mailNickname: string;
  securityEnabled: boolean;
  [key: string]: unknown;
}

/** Request parameters for the GetObjectsByObjectIds API. */
export interface GetObjectsParameters {
  includeDirectoryObjectReferences?: boolean;
  objectIds?: readonly string[];
  types?: readonly string[];
  [key: string]: unknown;
}

/** Request parameters for the IsMemberOf API call. */
export interface CheckGroupMembershipParameters {
  groupId: string;
  memberId: string;
  [key: string]: unknown;
}

/** Request parameters for a GetMemberGroups API call. */
export interface GroupGetMemberGroupsParameters {
  securityEnabledOnly: boolean;
  [key: string]: unknown;
}

/** Request parameters for a user GetMemberGroups API call. */
export interface UserGetMemberGroupsParameters {
  securityEnabledOnly: boolean;
  [key: string]: unknown;
}

/** The password profile associated with a user. */
export interface PasswordProfile {
  password: string;
  forceChangePasswordNextLogin?: boolean;
  [key: string]: unknown;
}

/** Request parameters for creating a new application. */
export interface ApplicationCreateParameters {
  displayName: string;
  identifierUris?: readonly string[];
  [key: string]: unknown;
}

/** Request parameters for updating an existing application. */
export interface ApplicationUpdateParameters {
  displayName?: string;
  identifierUris?: readonly string[];
  [key: string]: unknown;
}

/** Request parameters for creating a new service principal. */
export interface ServicePrincipalCreateParameters {
  appId: string;
  [key: string]: unknown;
}

/** Request parameters for updating an existing service principal. */
export interface ServicePrincipalUpdateParameters {
  accountEnabled?: boolean;
  appRoleAssignmentRequired?: boolean;
  [key: string]: unknown;
}

/** Request parameters for creating a work or school account user. */
export interface UserCreateParameters {
  accountEnabled: boolean;
  displayName: string;
  mailNickname: string;
  passwordProfile: PasswordProfile;
  userPrincipalName: string;
  mail?: string;
  [key: string]: unknown;
}

/** Request parameters for updating an existing user. */
export interface UserUpdateParameters {
  accountEnabled?: boolean;
  displayName?: string;
  mail?: string;
  mailNickname?: string;
  passwordProfile?: PasswordProfile;
  userPrincipalName?: string;
  [key: string]: unknown;
}

/** Query parameters of `GET /{tenantID}/applications`. */
export type ApplicationsListParams = { "$filter"?: string };

/** Query parameters of `GET /{tenantID}/deletedApplications`. */
export type DeletedApplicationsListParams = { "$filter"?: string };

/** Query parameters of `GET /{tenantID}/domains`. */
export type DomainsListParams = { "$filter"?: string };

/** Query parameters of `GET /{tenantID}/groups`. */
export type GroupsListParams = { "$filter"?: string };

/** Query parameters of `GET /{tenantID}/servicePrincipals`. */
export type ServicePrincipalsListParams = { "$filter"?: string };

/** Query parameters of `GET /{tenantID}/users`. */
export type UsersListParams = { "$filter"?: string; "$expand"?: string; "$top"?: number };

/** Query parameters of `GET /{tenantID}/oauth2PermissionGrants`. */
export type OAuth2PermissionGrantListParams = { "$filter"?: string };

/**
 * Acquires (and caches) a bearer token.
 *
 * Concurrent callers share a single in-flight acquisition so a token refresh
 * can never race itself or leak a stale token.
 */
export interface TokenProvider {
  getToken(signal?: AbortSignal): Promise<string>;
  invalidate(): void;
}
/** Constructor options for {@link GraphClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://graph.windows.net`. */
  baseUrl?: string;
  /** Tenant identifier used to expand the `{tenantID}` path parameter. */
  tenantId?: string;
  /** OAuth2 bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /** Optional async token source used instead of `accessToken`. */
  tokenProvider?: TokenProvider;
  /** Graph API version sent as `api-version` (default `1.6`). */
  apiVersion?: string;
  /** Extra headers merged into every request. */
  headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
  headers?: Readonly<Record<string, string>>;
}

/** Options accepted by `GraphClient.request`. */
export interface DispatchOptions extends RequestOptions {
  pathParams?: PathParams;
  query?: Query;
  body?: unknown;
  expectEmpty?: boolean;
}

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
