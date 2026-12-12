/**
 * Type-only declarations of the Graph RBAC SDK: request/response models.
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
