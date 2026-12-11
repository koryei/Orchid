/**
 * Zero-dependency TypeScript SDK for the Azure AD Graph RBAC API
 * (`apisguru-apis-windows.net-graphrbac-1.6-openapi`).
 *
 * Implements 100% of the operations described by the OpenAPI 3.0 document
 * (`GraphRbacManagementClient`, version 1.6) using only Web Standards:
 * `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Default Graph API version sent as the `api-version` query parameter. */
export const API_VERSION = "1.6";

/** Default API root taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://graph.windows.net";

const APPS = "/{tenantID}/applications";
const APP = `${APPS}/{applicationObjectId}`;
const DELETED = "/{tenantID}/deletedApplications";
const GROUPS = "/{tenantID}/groups";
const GROUP = `${GROUPS}/{objectId}`;
const SPS = "/{tenantID}/servicePrincipals";
const SP = `${SPS}/{objectId}`;
const USERS = "/{tenantID}/users";
const USER = `${USERS}/{upnOrObjectId}`;

/**
 * Single source of truth: `[operationId, method, path, clientMethod, flags]`.
 *
 * `flags` is a bit set: `1` query parameters, `2` JSON body, `4` empty response.
 */
const ROUTES = [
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
  ["DeletedApplications_List", "GET", DELETED, "listDeletedApplications", 1],
  ["DeletedApplications_HardDelete", "DELETE", `${DELETED}/{applicationObjectId}`, "hardDeleteApplication", 4],
  ["DeletedApplications_Restore", "POST", `${DELETED}/{objectId}/restore`, "restoreDeletedApplication", 0],
  ["Domains_List", "GET", "/{tenantID}/domains", "listDomains", 1],
  ["Domains_Get", "GET", "/{tenantID}/domains/{domainName}", "getDomain", 0],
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
  ["OAuth2PermissionGrant_List", "GET", "/{tenantID}/oauth2PermissionGrants", "listOAuth2PermissionGrants", 1],
  ["OAuth2PermissionGrant_Create", "POST", "/{tenantID}/oauth2PermissionGrants", "createOAuth2PermissionGrant", 2],
  ["OAuth2PermissionGrant_Delete", "DELETE", "/{tenantID}/oauth2PermissionGrants/{objectId}", "deleteOAuth2PermissionGrant", 4],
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
  ["Applications_GetServicePrincipalsIdByAppId", "GET", "/{tenantID}/servicePrincipalsByAppId/{applicationID}/objectId", "getServicePrincipalIdByAppId", 0],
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

/** Options accepted by {@link GraphClient.request}. */
export interface DispatchOptions extends RequestOptions {
  pathParams?: PathParams;
  query?: Query;
  body?: unknown;
  expectEmpty?: boolean;
}

/** Error thrown for non-2xx responses. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const UNSAFE_PARAM = /[/\\\0]|\.\.|%2e|%2f|%5c/i;
const PLACEHOLDER = /\{([^}]+)\}/g;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const MAX_QUERY_LENGTH = 8192;
const MAX_DEPTH = 32;

/** Path placeholders of one operation, excluding the tenant identifier. */
function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(PLACEHOLDER)) {
    const name = match[1] ?? "";
    if (name.length > 0 && name !== "tenantID") {
      names.push(name);
    }
  }
  return names;
}

/** Reject CR/LF sequences so header values cannot be injected. */
function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject header names that could smuggle a second header. */
function sanitizeHeaderName(name: string): string {
  if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) {
    throw new Error(`Invalid header name: ${name}`);
  }
  return name;
}

/** Encode one path parameter, rejecting traversal and separator payloads. */
function encodePathParam(value: string | number): string {
  const raw = String(value);
  if (raw.length === 0 || UNSAFE_PARAM.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/** True when the key is a prototype-polluting property name. */
function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/**
 * Deep-copy JSON input while dropping `__proto__`, `constructor` and
 * `prototype` keys, so untrusted payloads cannot pollute object prototypes.
 */
export function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeJson(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const copy: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      if (isForbiddenKey(key)) {
        continue;
      }
      copy[key] = sanitizeJson(source[key], depth + 1);
    }
    return copy;
  }
  return value;
}

/** Reject oversized query values before they reach the URL. */
function encodeQueryValue(value: QueryValue): string {
  const text = String(value);
  if (text.length > MAX_QUERY_LENGTH) {
    throw new Error("Query parameter too long");
  }
  return text;
}

/** Remove credentials from a message before it is surfaced to callers. */
export function redactSecrets(message: string, secrets: readonly string[] = []): string {
  let result = message.replace(/(Bearer\s+)[^\s"',;]+/gi, "$1[redacted]");
  result = result.replace(/((?:access_token|refresh_token|id_token|client_secret|password)=)[^&\s"']+/gi, "$1[redacted]");
  for (const secret of secrets) {
    if (secret.length > 0) {
      result = result.split(secret).join("[redacted]");
    }
  }
  return result;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** Arguments for the internal request helper. */
interface CallArgs {
  method: string;
  path: string;
  pathParams?: PathParams;
  query?: Query;
  body?: unknown;
  signal?: AbortSignal;
  headers?: Readonly<Record<string, string>>;
  expectEmpty?: boolean;
}

/** Runtime signature of a generated client method. */
type Wrapper = (this: GraphClient, ...args: unknown[]) => Promise<unknown>;

/**
 * Build one typed client method from its route descriptor.
 *
 * Argument order is `pathParams..., query | body, options` and mirrors the
 * hand-written wrappers of the generated SDK surface.
 */
function method(operationId: OperationId, path: string, flags: number): Wrapper {
  const names = pathParamNames(path);
  const required = names.length + (flags & 1 ? 1 : 0) + (flags & 2 ? 1 : 0);
  return function (this: GraphClient, ...args: unknown[]): Promise<unknown> {
    const dispatch: DispatchOptions = args.length > required ? { ...(args.pop() as RequestOptions) } : {};
    if (names.length > 0) {
      const pathParams: Record<string, string> = {};
      names.forEach((name, index) => {
        pathParams[name] = String(args[index]);
      });
      dispatch.pathParams = pathParams;
    }
    let next = names.length;
    if (flags & 1) {
      dispatch.query = args[next++] as Query;
    }
    if (flags & 2) {
      dispatch.body = args[next];
    }
    if (flags & 4) {
      dispatch.expectEmpty = true;
    }
    return this.request(operationId, dispatch);
  };
}

/** Typed client surface of the Azure AD Graph RBAC API. */
export interface GraphClient {
  /** `GET /{tenantID}/applications` */
  listApplications(params?: ApplicationsListParams, options?: RequestOptions): Promise<ApplicationListResult>;
  /** `POST /{tenantID}/applications` */
  createApplication(body: ApplicationCreateParameters, options?: RequestOptions): Promise<Application>;
  /** `DELETE /{tenantID}/applications/{applicationObjectId}` */
  deleteApplication(applicationObjectId: string, options?: RequestOptions): Promise<void>;
  /** `GET /{tenantID}/applications/{applicationObjectId}` */
  getApplication(applicationObjectId: string, options?: RequestOptions): Promise<Application>;
  /** `PATCH /{tenantID}/applications/{applicationObjectId}` */
  patchApplication(
    applicationObjectId: string,
    body: ApplicationUpdateParameters,
    options?: RequestOptions
  ): Promise<void>;
  /** `POST /{tenantID}/applications/{applicationObjectId}/$links/owners` */
  addApplicationOwner(
    applicationObjectId: string,
    body: AddOwnerParameters,
    options?: RequestOptions
  ): Promise<void>;
  /** `DELETE /{tenantID}/applications/{applicationObjectId}/$links/owners/{ownerObjectId}` */
  removeApplicationOwner(
    applicationObjectId: string,
    ownerObjectId: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET /{tenantID}/applications/{applicationObjectId}/keyCredentials` */
  listApplicationKeyCredentials(
    applicationObjectId: string,
    options?: RequestOptions
  ): Promise<KeyCredentialListResult>;
  /** `PATCH /{tenantID}/applications/{applicationObjectId}/keyCredentials` */
  updateApplicationKeyCredentials(
    applicationObjectId: string,
    body: KeyCredentialsUpdateParameters,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET /{tenantID}/applications/{applicationObjectId}/owners` */
  listApplicationOwners(
    applicationObjectId: string,
    options?: RequestOptions
  ): Promise<DirectoryObjectListResult>;
  /** `GET /{tenantID}/applications/{applicationObjectId}/passwordCredentials` */
  listApplicationPasswordCredentials(
    applicationObjectId: string,
    options?: RequestOptions
  ): Promise<PasswordCredentialListResult>;
  /** `PATCH /{tenantID}/applications/{applicationObjectId}/passwordCredentials` */
  updateApplicationPasswordCredentials(
    applicationObjectId: string,
    body: PasswordCredentialsUpdateParameters,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET /{tenantID}/deletedApplications` */
  listDeletedApplications(
    params?: DeletedApplicationsListParams,
    options?: RequestOptions
  ): Promise<ApplicationListResult>;
  /** `DELETE /{tenantID}/deletedApplications/{applicationObjectId}` */
  hardDeleteApplication(applicationObjectId: string, options?: RequestOptions): Promise<void>;
  /** `POST /{tenantID}/deletedApplications/{objectId}/restore` */
  restoreDeletedApplication(objectId: string, options?: RequestOptions): Promise<Application>;
  /** `GET /{tenantID}/domains` */
  listDomains(params?: DomainsListParams, options?: RequestOptions): Promise<DomainListResult>;
  /** `GET /{tenantID}/domains/{domainName}` */
  getDomain(domainName: string, options?: RequestOptions): Promise<Domain>;
  /** `POST /{tenantID}/getObjectsByObjectIds` */
  getObjectsByObjectIds(
    body: GetObjectsParameters,
    options?: RequestOptions
  ): Promise<DirectoryObjectListResult>;
  /** `GET /{tenantID}/groups` */
  listGroups(params?: GroupsListParams, options?: RequestOptions): Promise<GroupListResult>;
  /** `POST /{tenantID}/groups` */
  createGroup(body: GroupCreateParameters, options?: RequestOptions): Promise<ADGroup>;
  /** `POST /{tenantID}/groups/{groupObjectId}/$links/members` */
  addGroupMember(
    groupObjectId: string,
    body: GroupAddMemberParameters,
    options?: RequestOptions
  ): Promise<void>;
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
  getGroupMemberGroups(
    objectId: string,
    body: GroupGetMemberGroupsParameters,
    options?: RequestOptions
  ): Promise<MemberGroupsResult>;
  /** `GET /{tenantID}/groups/{objectId}/members` */
  getGroupMembers(objectId: string, options?: RequestOptions): Promise<DirectoryObjectListResult>;
  /** `GET /{tenantID}/groups/{objectId}/owners` */
  listGroupOwners(objectId: string, options?: RequestOptions): Promise<DirectoryObjectListResult>;
  /** `POST /{tenantID}/isMemberOf` */
  isMemberOf(
    body: CheckGroupMembershipParameters,
    options?: RequestOptions
  ): Promise<CheckGroupMembershipResult>;
  /** `GET /{tenantID}/me` */
  getSignedInUser(options?: RequestOptions): Promise<User>;
  /** `GET /{tenantID}/me/ownedObjects` */
  listSignedInUserOwnedObjects(options?: RequestOptions): Promise<DirectoryObjectListResult>;
  /** `GET /{tenantID}/oauth2PermissionGrants` */
  listOAuth2PermissionGrants(
    params?: OAuth2PermissionGrantListParams,
    options?: RequestOptions
  ): Promise<OAuth2PermissionGrantListResult>;
  /** `POST /{tenantID}/oauth2PermissionGrants` */
  createOAuth2PermissionGrant(
    body: OAuth2PermissionGrant,
    options?: RequestOptions
  ): Promise<OAuth2PermissionGrant>;
  /** `DELETE /{tenantID}/oauth2PermissionGrants/{objectId}` */
  deleteOAuth2PermissionGrant(objectId: string, options?: RequestOptions): Promise<void>;
  /** `GET /{tenantID}/servicePrincipals` */
  listServicePrincipals(
    params?: ServicePrincipalsListParams,
    options?: RequestOptions
  ): Promise<ServicePrincipalListResult>;
  /** `POST /{tenantID}/servicePrincipals` */
  createServicePrincipal(
    body: ServicePrincipalCreateParameters,
    options?: RequestOptions
  ): Promise<ServicePrincipal>;
  /** `DELETE /{tenantID}/servicePrincipals/{objectId}` */
  deleteServicePrincipal(objectId: string, options?: RequestOptions): Promise<void>;
  /** `GET /{tenantID}/servicePrincipals/{objectId}` */
  getServicePrincipal(objectId: string, options?: RequestOptions): Promise<ServicePrincipal>;
  /** `PATCH /{tenantID}/servicePrincipals/{objectId}` */
  updateServicePrincipal(
    objectId: string,
    body: ServicePrincipalUpdateParameters,
    options?: RequestOptions
  ): Promise<void>;
  /** `POST /{tenantID}/servicePrincipals/{objectId}/$links/owners` */
  addServicePrincipalOwner(
    objectId: string,
    body: AddOwnerParameters,
    options?: RequestOptions
  ): Promise<void>;
  /** `DELETE /{tenantID}/servicePrincipals/{objectId}/$links/owners/{ownerObjectId}` */
  removeServicePrincipalOwner(
    objectId: string,
    ownerObjectId: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET /{tenantID}/servicePrincipals/{objectId}/appRoleAssignedTo` */
  listServicePrincipalAppRoleAssignedTo(
    objectId: string,
    options?: RequestOptions
  ): Promise<AppRoleAssignmentListResult>;
  /** `GET /{tenantID}/servicePrincipals/{objectId}/appRoleAssignments` */
  listServicePrincipalAppRoleAssignments(
    objectId: string,
    options?: RequestOptions
  ): Promise<AppRoleAssignmentListResult>;
  /** `GET /{tenantID}/servicePrincipals/{objectId}/keyCredentials` */
  listServicePrincipalKeyCredentials(
    objectId: string,
    options?: RequestOptions
  ): Promise<KeyCredentialListResult>;
  /** `PATCH /{tenantID}/servicePrincipals/{objectId}/keyCredentials` */
  updateServicePrincipalKeyCredentials(
    objectId: string,
    body: KeyCredentialsUpdateParameters,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET /{tenantID}/servicePrincipals/{objectId}/owners` */
  listServicePrincipalOwners(objectId: string, options?: RequestOptions): Promise<DirectoryObjectListResult>;
  /** `GET /{tenantID}/servicePrincipals/{objectId}/passwordCredentials` */
  listServicePrincipalPasswordCredentials(
    objectId: string,
    options?: RequestOptions
  ): Promise<PasswordCredentialListResult>;
  /** `PATCH /{tenantID}/servicePrincipals/{objectId}/passwordCredentials` */
  updateServicePrincipalPasswordCredentials(
    objectId: string,
    body: PasswordCredentialsUpdateParameters,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET /{tenantID}/servicePrincipalsByAppId/{applicationID}/objectId` */
  getServicePrincipalIdByAppId(
    applicationID: string,
    options?: RequestOptions
  ): Promise<ServicePrincipalObjectResult>;
  /** `GET /{tenantID}/users` */
  listUsers(params?: UsersListParams, options?: RequestOptions): Promise<UserListResult>;
  /** `POST /{tenantID}/users` */
  createUser(body: UserCreateParameters, options?: RequestOptions): Promise<User>;
  /** `POST /{tenantID}/users/{objectId}/getMemberGroups` */
  getUserMemberGroups(
    objectId: string,
    body: UserGetMemberGroupsParameters,
    options?: RequestOptions
  ): Promise<MemberGroupsResult>;
  /** `DELETE /{tenantID}/users/{upnOrObjectId}` */
  deleteUser(upnOrObjectId: string, options?: RequestOptions): Promise<void>;
  /** `GET /{tenantID}/users/{upnOrObjectId}` */
  getUser(upnOrObjectId: string, options?: RequestOptions): Promise<User>;
  /** `PATCH /{tenantID}/users/{upnOrObjectId}` */
  updateUser(upnOrObjectId: string, body: UserUpdateParameters, options?: RequestOptions): Promise<void>;
}

/**
 * Typed client for the Azure AD Graph RBAC API.
 *
 * @example
 * const client = new GraphClient({ tenantId: "contoso.onmicrosoft.com", accessToken: token });
 * const { value } = await client.listApplications({ "$filter": "startswith(displayName,'a')" });
 */
export class GraphClient {
  readonly baseUrl: string;
  readonly tenantId: string | undefined;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly tokenProvider: TokenProvider | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.tenantId = options.tenantId;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.accessToken = options.accessToken;
    this.tokenProvider = options.tokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * `{tenantID}` defaults to the configured tenant; every other placeholder
   * must be supplied in `pathParams` and is validated for traversal payloads.
   */
  buildUrl(pathTemplate: string, pathParams?: PathParams, query?: Query): URL {
    const base = new URL(this.baseUrl.endsWith("/") ? this.baseUrl : `${this.baseUrl}/`);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username.length > 0 || base.password.length > 0) {
      throw new Error("Credentials in base URL are not allowed");
    }
    const params: Record<string, string | number | undefined> = Object.create(null);
    for (const [key, value] of Object.entries(pathParams ?? {})) {
      if (isForbiddenKey(key)) {
        throw new Error(`Unsafe path parameter name: ${key}`);
      }
      params[key] = value;
    }
    if (params.tenantID === undefined && this.tenantId !== undefined) {
      params.tenantID = this.tenantId;
    }
    const resolved = pathTemplate.replace(PLACEHOLDER, (_match, key: string) => {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathParam(value);
    });
    const url = new URL(`${base.origin}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
    if (url.origin !== base.origin || url.host !== base.host) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (isForbiddenKey(key)) {
        throw new Error(`Unsafe query parameter name: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, encodeQueryValue(value));
      }
    }
    return url;
  }

  /** Low-level typed dispatch for any operation in {@link SDK_ENDPOINTS}. */
  async request<TOut = JsonObject>(operationId: OperationId, options: DispatchOptions = {}): Promise<TOut> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return (await this.call({ ...options, method: endpoint.method, path: endpoint.path })) as TOut;
  }

  private async resolveToken(): Promise<string | undefined> {
    if (this.tokenProvider !== undefined) {
      return this.tokenProvider.getToken();
    }
    return this.accessToken;
  }

  private async call(args: CallArgs): Promise<unknown> {
    const url = this.buildUrl(args.path, args.pathParams, args.query);
    const payload = args.body === undefined ? undefined : JSON.stringify(sanitizeJson(args.body));
    const extraHeaders = args.headers ?? {};
    let token = await this.resolveToken();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      args.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...extraHeaders })) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method: args.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());

        if (response.ok) {
          return args.expectEmpty || parsed === undefined ? undefined : parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          token = await this.resolveToken();
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${args.method} ${args.path}`, [token ?? ""]),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          token = await this.resolveToken();
          continue;
        }
        if (error instanceof Error) {
          throw new Error(redactSecrets(error.message, [token ?? ""]));
        }
        throw error;
      } finally {
        clearTimeout(timer);
        args.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(redactSecrets(lastError.message, [token ?? ""]));
    }
    throw new Error(`Request failed: ${args.method} ${args.path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/**
 * Create a single-flight token provider around an async token source.
 *
 * Concurrent callers await the same promise, so a burst of 429 responses can
 * never trigger parallel refreshes that invalidate each other's tokens. An
 * acquisition started before {@link TokenProvider.invalidate} can never
 * repopulate the cache afterwards: a generation counter discards its result.
 */
export function createTokenProvider(acquire: (signal?: AbortSignal) => Promise<string>): TokenProvider {
  let cached: string | undefined;
  let pending: Promise<string> | undefined;
  let generation = 0;
  return {
    getToken(signal?: AbortSignal): Promise<string> {
      if (cached !== undefined) {
        return Promise.resolve(cached);
      }
      if (pending === undefined) {
        const current = generation;
        pending = acquire(signal).then(
          (token) => {
            if (current === generation) {
              cached = token;
              pending = undefined;
            }
            return token;
          },
          (error: unknown) => {
            if (current === generation) {
              pending = undefined;
            }
            throw error;
          }
        );
      }
      return pending;
    },
    invalidate(): void {
      generation += 1;
      cached = undefined;
      pending = undefined;
    },
  };
}

const prototype = GraphClient.prototype as unknown as Record<string, Wrapper>;
for (const [operationId, , path, name, flags] of ROUTES) {
  prototype[name] = method(operationId, path, flags);
}

/** Convenience factory mirroring `new GraphClient(options)`. */
export function createClient(options: ClientOptions = {}): GraphClient {
  return new GraphClient(options);
}
