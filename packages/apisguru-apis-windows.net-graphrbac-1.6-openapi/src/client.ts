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

/** Every operation defined in the OpenAPI document (paths + methods). */
export const SDK_ENDPOINTS = [
  { method: "GET", path: "/{tenantID}/applications", operationId: "Applications_List" },
  { method: "POST", path: "/{tenantID}/applications", operationId: "Applications_Create" },
  {
    method: "DELETE",
    path: "/{tenantID}/applications/{applicationObjectId}",
    operationId: "Applications_Delete",
  },
  {
    method: "GET",
    path: "/{tenantID}/applications/{applicationObjectId}",
    operationId: "Applications_Get",
  },
  {
    method: "PATCH",
    path: "/{tenantID}/applications/{applicationObjectId}",
    operationId: "Applications_Patch",
  },
  {
    method: "POST",
    path: "/{tenantID}/applications/{applicationObjectId}/$links/owners",
    operationId: "Applications_AddOwner",
  },
  {
    method: "DELETE",
    path: "/{tenantID}/applications/{applicationObjectId}/$links/owners/{ownerObjectId}",
    operationId: "Applications_RemoveOwner",
  },
  {
    method: "GET",
    path: "/{tenantID}/applications/{applicationObjectId}/keyCredentials",
    operationId: "Applications_ListKeyCredentials",
  },
  {
    method: "PATCH",
    path: "/{tenantID}/applications/{applicationObjectId}/keyCredentials",
    operationId: "Applications_UpdateKeyCredentials",
  },
  {
    method: "GET",
    path: "/{tenantID}/applications/{applicationObjectId}/owners",
    operationId: "Applications_ListOwners",
  },
  {
    method: "GET",
    path: "/{tenantID}/applications/{applicationObjectId}/passwordCredentials",
    operationId: "Applications_ListPasswordCredentials",
  },
  {
    method: "PATCH",
    path: "/{tenantID}/applications/{applicationObjectId}/passwordCredentials",
    operationId: "Applications_UpdatePasswordCredentials",
  },
  { method: "GET", path: "/{tenantID}/deletedApplications", operationId: "DeletedApplications_List" },
  {
    method: "DELETE",
    path: "/{tenantID}/deletedApplications/{applicationObjectId}",
    operationId: "DeletedApplications_HardDelete",
  },
  {
    method: "POST",
    path: "/{tenantID}/deletedApplications/{objectId}/restore",
    operationId: "DeletedApplications_Restore",
  },
  { method: "GET", path: "/{tenantID}/domains", operationId: "Domains_List" },
  { method: "GET", path: "/{tenantID}/domains/{domainName}", operationId: "Domains_Get" },
  { method: "POST", path: "/{tenantID}/getObjectsByObjectIds", operationId: "Objects_GetObjectsByObjectIds" },
  { method: "GET", path: "/{tenantID}/groups", operationId: "Groups_List" },
  { method: "POST", path: "/{tenantID}/groups", operationId: "Groups_Create" },
  {
    method: "POST",
    path: "/{tenantID}/groups/{groupObjectId}/$links/members",
    operationId: "Groups_AddMember",
  },
  {
    method: "DELETE",
    path: "/{tenantID}/groups/{groupObjectId}/$links/members/{memberObjectId}",
    operationId: "Groups_RemoveMember",
  },
  { method: "DELETE", path: "/{tenantID}/groups/{objectId}", operationId: "Groups_Delete" },
  { method: "GET", path: "/{tenantID}/groups/{objectId}", operationId: "Groups_Get" },
  { method: "POST", path: "/{tenantID}/groups/{objectId}/$links/owners", operationId: "Groups_AddOwner" },
  {
    method: "DELETE",
    path: "/{tenantID}/groups/{objectId}/$links/owners/{ownerObjectId}",
    operationId: "Groups_RemoveOwner",
  },
  {
    method: "POST",
    path: "/{tenantID}/groups/{objectId}/getMemberGroups",
    operationId: "Groups_GetMemberGroups",
  },
  { method: "GET", path: "/{tenantID}/groups/{objectId}/members", operationId: "Groups_GetGroupMembers" },
  { method: "GET", path: "/{tenantID}/groups/{objectId}/owners", operationId: "Groups_ListOwners" },
  { method: "POST", path: "/{tenantID}/isMemberOf", operationId: "Groups_IsMemberOf" },
  { method: "GET", path: "/{tenantID}/me", operationId: "SignedInUser_Get" },
  { method: "GET", path: "/{tenantID}/me/ownedObjects", operationId: "SignedInUser_ListOwnedObjects" },
  { method: "GET", path: "/{tenantID}/oauth2PermissionGrants", operationId: "OAuth2PermissionGrant_List" },
  { method: "POST", path: "/{tenantID}/oauth2PermissionGrants", operationId: "OAuth2PermissionGrant_Create" },
  {
    method: "DELETE",
    path: "/{tenantID}/oauth2PermissionGrants/{objectId}",
    operationId: "OAuth2PermissionGrant_Delete",
  },
  { method: "GET", path: "/{tenantID}/servicePrincipals", operationId: "ServicePrincipals_List" },
  { method: "POST", path: "/{tenantID}/servicePrincipals", operationId: "ServicePrincipals_Create" },
  { method: "DELETE", path: "/{tenantID}/servicePrincipals/{objectId}", operationId: "ServicePrincipals_Delete" },
  { method: "GET", path: "/{tenantID}/servicePrincipals/{objectId}", operationId: "ServicePrincipals_Get" },
  { method: "PATCH", path: "/{tenantID}/servicePrincipals/{objectId}", operationId: "ServicePrincipals_Update" },
  {
    method: "POST",
    path: "/{tenantID}/servicePrincipals/{objectId}/$links/owners",
    operationId: "ServicePrincipals_AddOwner",
  },
  {
    method: "DELETE",
    path: "/{tenantID}/servicePrincipals/{objectId}/$links/owners/{ownerObjectId}",
    operationId: "ServicePrincipals_RemoveOwner",
  },
  {
    method: "GET",
    path: "/{tenantID}/servicePrincipals/{objectId}/appRoleAssignedTo",
    operationId: "ServicePrincipals_ListAppRoleAssignedTo",
  },
  {
    method: "GET",
    path: "/{tenantID}/servicePrincipals/{objectId}/appRoleAssignments",
    operationId: "ServicePrincipals_ListAppRoleAssignments",
  },
  {
    method: "GET",
    path: "/{tenantID}/servicePrincipals/{objectId}/keyCredentials",
    operationId: "ServicePrincipals_ListKeyCredentials",
  },
  {
    method: "PATCH",
    path: "/{tenantID}/servicePrincipals/{objectId}/keyCredentials",
    operationId: "ServicePrincipals_UpdateKeyCredentials",
  },
  {
    method: "GET",
    path: "/{tenantID}/servicePrincipals/{objectId}/owners",
    operationId: "ServicePrincipals_ListOwners",
  },
  {
    method: "GET",
    path: "/{tenantID}/servicePrincipals/{objectId}/passwordCredentials",
    operationId: "ServicePrincipals_ListPasswordCredentials",
  },
  {
    method: "PATCH",
    path: "/{tenantID}/servicePrincipals/{objectId}/passwordCredentials",
    operationId: "ServicePrincipals_UpdatePasswordCredentials",
  },
  {
    method: "GET",
    path: "/{tenantID}/servicePrincipalsByAppId/{applicationID}/objectId",
    operationId: "Applications_GetServicePrincipalsIdByAppId",
  },
  { method: "GET", path: "/{tenantID}/users", operationId: "Users_List" },
  { method: "POST", path: "/{tenantID}/users", operationId: "Users_Create" },
  { method: "POST", path: "/{tenantID}/users/{objectId}/getMemberGroups", operationId: "Users_GetMemberGroups" },
  { method: "DELETE", path: "/{tenantID}/users/{upnOrObjectId}", operationId: "Users_Delete" },
  { method: "GET", path: "/{tenantID}/users/{upnOrObjectId}", operationId: "Users_Get" },
  { method: "PATCH", path: "/{tenantID}/users/{upnOrObjectId}", operationId: "Users_Update" },
] as const satisfies readonly EndpointSpec[];

/** Union of every operation identifier implemented by the SDK. */
export type OperationId = (typeof SDK_ENDPOINTS)[number]["operationId"];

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

/** Constructor options for {@link GraphClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://graph.windows.net`. */
  baseUrl?: string;
  /** Tenant identifier used to expand the `{tenantID}` path parameter. */
  tenantId?: string;
  /** OAuth2 bearer token sent in the `Authorization` header. */
  accessToken?: string;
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

const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

/** Reject CR/LF sequences so header values cannot be injected. */
function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Encode one path parameter, rejecting traversal and separator payloads. */
function encodePathParam(value: string | number): string {
  const raw = String(value);
  const lower = raw.toLowerCase();
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("/") ||
    raw.includes("\\") ||
    raw.includes("\0") ||
    lower.includes("%2e") ||
    lower.includes("%2f") ||
    lower.includes("%5c")
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
    const params: Record<string, string | number | undefined> = { ...pathParams };
    if (params.tenantID === undefined && this.tenantId !== undefined) {
      params.tenantID = this.tenantId;
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathParam(value);
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Low-level typed dispatch for any operation in {@link SDK_ENDPOINTS}. */
  async request<TOut = JsonObject>(
    operationId: OperationId,
    options: DispatchOptions = {}
  ): Promise<TOut> {
    const endpoint: EndpointSpec | undefined = SDK_ENDPOINTS.find(
      (entry) => entry.operationId === operationId
    );
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const args: CallArgs = {
      method: endpoint.method,
      path: endpoint.path,
      pathParams: options.pathParams,
      query: options.query,
      body: options.body,
      signal: options.signal,
      headers: options.headers,
      expectEmpty: options.expectEmpty,
    };
    return (await this.call(args)) as TOut;
  }

  /** `GET /{tenantID}/applications` */
  listApplications(params: ApplicationsListParams = {}, options: RequestOptions = {}): Promise<ApplicationListResult> {
    return this.request("Applications_List", { ...options, query: params });
  }

  /** `POST /{tenantID}/applications` */
  createApplication(body: ApplicationCreateParameters, options: RequestOptions = {}): Promise<Application> {
    return this.request("Applications_Create", { ...options, body });
  }

  /** `DELETE /{tenantID}/applications/{applicationObjectId}` */
  deleteApplication(applicationObjectId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("Applications_Delete", {
      ...options,
      pathParams: { applicationObjectId },
      expectEmpty: true,
    });
  }

  /** `GET /{tenantID}/applications/{applicationObjectId}` */
  getApplication(applicationObjectId: string, options: RequestOptions = {}): Promise<Application> {
    return this.request("Applications_Get", { ...options, pathParams: { applicationObjectId } });
  }

  /** `PATCH /{tenantID}/applications/{applicationObjectId}` */
  patchApplication(
    applicationObjectId: string,
    body: ApplicationUpdateParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("Applications_Patch", {
      ...options,
      pathParams: { applicationObjectId },
      body,
      expectEmpty: true,
    });
  }

  /** `POST /{tenantID}/applications/{applicationObjectId}/$links/owners` */
  addApplicationOwner(
    applicationObjectId: string,
    body: AddOwnerParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("Applications_AddOwner", {
      ...options,
      pathParams: { applicationObjectId },
      body,
      expectEmpty: true,
    });
  }

  /** `DELETE /{tenantID}/applications/{applicationObjectId}/$links/owners/{ownerObjectId}` */
  removeApplicationOwner(
    applicationObjectId: string,
    ownerObjectId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("Applications_RemoveOwner", {
      ...options,
      pathParams: { applicationObjectId, ownerObjectId },
      expectEmpty: true,
    });
  }

  /** `GET /{tenantID}/applications/{applicationObjectId}/keyCredentials` */
  listApplicationKeyCredentials(
    applicationObjectId: string,
    options: RequestOptions = {}
  ): Promise<KeyCredentialListResult> {
    return this.request("Applications_ListKeyCredentials", { ...options, pathParams: { applicationObjectId } });
  }

  /** `PATCH /{tenantID}/applications/{applicationObjectId}/keyCredentials` */
  updateApplicationKeyCredentials(
    applicationObjectId: string,
    body: KeyCredentialsUpdateParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("Applications_UpdateKeyCredentials", {
      ...options,
      pathParams: { applicationObjectId },
      body,
      expectEmpty: true,
    });
  }

  /** `GET /{tenantID}/applications/{applicationObjectId}/owners` */
  listApplicationOwners(
    applicationObjectId: string,
    options: RequestOptions = {}
  ): Promise<DirectoryObjectListResult> {
    return this.request("Applications_ListOwners", { ...options, pathParams: { applicationObjectId } });
  }

  /** `GET /{tenantID}/applications/{applicationObjectId}/passwordCredentials` */
  listApplicationPasswordCredentials(
    applicationObjectId: string,
    options: RequestOptions = {}
  ): Promise<PasswordCredentialListResult> {
    return this.request("Applications_ListPasswordCredentials", {
      ...options,
      pathParams: { applicationObjectId },
    });
  }

  /** `PATCH /{tenantID}/applications/{applicationObjectId}/passwordCredentials` */
  updateApplicationPasswordCredentials(
    applicationObjectId: string,
    body: PasswordCredentialsUpdateParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("Applications_UpdatePasswordCredentials", {
      ...options,
      pathParams: { applicationObjectId },
      body,
      expectEmpty: true,
    });
  }

  /** `GET /{tenantID}/deletedApplications` */
  listDeletedApplications(
    params: DeletedApplicationsListParams = {},
    options: RequestOptions = {}
  ): Promise<ApplicationListResult> {
    return this.request("DeletedApplications_List", { ...options, query: params });
  }

  /** `DELETE /{tenantID}/deletedApplications/{applicationObjectId}` */
  hardDeleteApplication(applicationObjectId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DeletedApplications_HardDelete", {
      ...options,
      pathParams: { applicationObjectId },
      expectEmpty: true,
    });
  }

  /** `POST /{tenantID}/deletedApplications/{objectId}/restore` */
  restoreDeletedApplication(objectId: string, options: RequestOptions = {}): Promise<Application> {
    return this.request("DeletedApplications_Restore", { ...options, pathParams: { objectId } });
  }

  /** `GET /{tenantID}/domains` */
  listDomains(params: DomainsListParams = {}, options: RequestOptions = {}): Promise<DomainListResult> {
    return this.request("Domains_List", { ...options, query: params });
  }

  /** `GET /{tenantID}/domains/{domainName}` */
  getDomain(domainName: string, options: RequestOptions = {}): Promise<Domain> {
    return this.request("Domains_Get", { ...options, pathParams: { domainName } });
  }

  /** `POST /{tenantID}/getObjectsByObjectIds` */
  getObjectsByObjectIds(
    body: GetObjectsParameters,
    options: RequestOptions = {}
  ): Promise<DirectoryObjectListResult> {
    return this.request("Objects_GetObjectsByObjectIds", { ...options, body });
  }

  /** `GET /{tenantID}/groups` */
  listGroups(params: GroupsListParams = {}, options: RequestOptions = {}): Promise<GroupListResult> {
    return this.request("Groups_List", { ...options, query: params });
  }

  /** `POST /{tenantID}/groups` */
  createGroup(body: GroupCreateParameters, options: RequestOptions = {}): Promise<ADGroup> {
    return this.request("Groups_Create", { ...options, body });
  }

  /** `POST /{tenantID}/groups/{groupObjectId}/$links/members` */
  addGroupMember(
    groupObjectId: string,
    body: GroupAddMemberParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("Groups_AddMember", {
      ...options,
      pathParams: { groupObjectId },
      body,
      expectEmpty: true,
    });
  }

  /** `DELETE /{tenantID}/groups/{groupObjectId}/$links/members/{memberObjectId}` */
  removeGroupMember(
    groupObjectId: string,
    memberObjectId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("Groups_RemoveMember", {
      ...options,
      pathParams: { groupObjectId, memberObjectId },
      expectEmpty: true,
    });
  }

  /** `DELETE /{tenantID}/groups/{objectId}` */
  deleteGroup(objectId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("Groups_Delete", {
      ...options,
      pathParams: { objectId },
      expectEmpty: true,
    });
  }

  /** `GET /{tenantID}/groups/{objectId}` */
  getGroup(objectId: string, options: RequestOptions = {}): Promise<ADGroup> {
    return this.request("Groups_Get", { ...options, pathParams: { objectId } });
  }

  /** `POST /{tenantID}/groups/{objectId}/$links/owners` */
  addGroupOwner(objectId: string, body: AddOwnerParameters, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("Groups_AddOwner", {
      ...options,
      pathParams: { objectId },
      body,
      expectEmpty: true,
    });
  }

  /** `DELETE /{tenantID}/groups/{objectId}/$links/owners/{ownerObjectId}` */
  removeGroupOwner(objectId: string, ownerObjectId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("Groups_RemoveOwner", {
      ...options,
      pathParams: { objectId, ownerObjectId },
      expectEmpty: true,
    });
  }

  /** `POST /{tenantID}/groups/{objectId}/getMemberGroups` */
  getGroupMemberGroups(
    objectId: string,
    body: GroupGetMemberGroupsParameters,
    options: RequestOptions = {}
  ): Promise<MemberGroupsResult> {
    return this.request("Groups_GetMemberGroups", { ...options, pathParams: { objectId }, body });
  }

  /** `GET /{tenantID}/groups/{objectId}/members` */
  getGroupMembers(objectId: string, options: RequestOptions = {}): Promise<DirectoryObjectListResult> {
    return this.request("Groups_GetGroupMembers", { ...options, pathParams: { objectId } });
  }

  /** `GET /{tenantID}/groups/{objectId}/owners` */
  listGroupOwners(objectId: string, options: RequestOptions = {}): Promise<DirectoryObjectListResult> {
    return this.request("Groups_ListOwners", { ...options, pathParams: { objectId } });
  }

  /** `POST /{tenantID}/isMemberOf` */
  isMemberOf(
    body: CheckGroupMembershipParameters,
    options: RequestOptions = {}
  ): Promise<CheckGroupMembershipResult> {
    return this.request("Groups_IsMemberOf", { ...options, body });
  }

  /** `GET /{tenantID}/me` */
  getSignedInUser(options: RequestOptions = {}): Promise<User> {
    return this.request("SignedInUser_Get", options);
  }

  /** `GET /{tenantID}/me/ownedObjects` */
  listSignedInUserOwnedObjects(options: RequestOptions = {}): Promise<DirectoryObjectListResult> {
    return this.request("SignedInUser_ListOwnedObjects", options);
  }

  /** `GET /{tenantID}/oauth2PermissionGrants` */
  listOAuth2PermissionGrants(
    params: OAuth2PermissionGrantListParams = {},
    options: RequestOptions = {}
  ): Promise<OAuth2PermissionGrantListResult> {
    return this.request("OAuth2PermissionGrant_List", { ...options, query: params });
  }

  /** `POST /{tenantID}/oauth2PermissionGrants` */
  createOAuth2PermissionGrant(
    body: OAuth2PermissionGrant,
    options: RequestOptions = {}
  ): Promise<OAuth2PermissionGrant> {
    return this.request("OAuth2PermissionGrant_Create", { ...options, body });
  }

  /** `DELETE /{tenantID}/oauth2PermissionGrants/{objectId}` */
  deleteOAuth2PermissionGrant(objectId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("OAuth2PermissionGrant_Delete", {
      ...options,
      pathParams: { objectId },
      expectEmpty: true,
    });
  }

  /** `GET /{tenantID}/servicePrincipals` */
  listServicePrincipals(
    params: ServicePrincipalsListParams = {},
    options: RequestOptions = {}
  ): Promise<ServicePrincipalListResult> {
    return this.request("ServicePrincipals_List", { ...options, query: params });
  }

  /** `POST /{tenantID}/servicePrincipals` */
  createServicePrincipal(
    body: ServicePrincipalCreateParameters,
    options: RequestOptions = {}
  ): Promise<ServicePrincipal> {
    return this.request("ServicePrincipals_Create", { ...options, body });
  }

  /** `DELETE /{tenantID}/servicePrincipals/{objectId}` */
  deleteServicePrincipal(objectId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("ServicePrincipals_Delete", {
      ...options,
      pathParams: { objectId },
      expectEmpty: true,
    });
  }

  /** `GET /{tenantID}/servicePrincipals/{objectId}` */
  getServicePrincipal(objectId: string, options: RequestOptions = {}): Promise<ServicePrincipal> {
    return this.request("ServicePrincipals_Get", { ...options, pathParams: { objectId } });
  }

  /** `PATCH /{tenantID}/servicePrincipals/{objectId}` */
  updateServicePrincipal(
    objectId: string,
    body: ServicePrincipalUpdateParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("ServicePrincipals_Update", {
      ...options,
      pathParams: { objectId },
      body,
      expectEmpty: true,
    });
  }

  /** `POST /{tenantID}/servicePrincipals/{objectId}/$links/owners` */
  addServicePrincipalOwner(
    objectId: string,
    body: AddOwnerParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("ServicePrincipals_AddOwner", {
      ...options,
      pathParams: { objectId },
      body,
      expectEmpty: true,
    });
  }

  /** `DELETE /{tenantID}/servicePrincipals/{objectId}/$links/owners/{ownerObjectId}` */
  removeServicePrincipalOwner(
    objectId: string,
    ownerObjectId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("ServicePrincipals_RemoveOwner", {
      ...options,
      pathParams: { objectId, ownerObjectId },
      expectEmpty: true,
    });
  }

  /** `GET /{tenantID}/servicePrincipals/{objectId}/appRoleAssignedTo` */
  listServicePrincipalAppRoleAssignedTo(
    objectId: string,
    options: RequestOptions = {}
  ): Promise<AppRoleAssignmentListResult> {
    return this.request("ServicePrincipals_ListAppRoleAssignedTo", {
      ...options,
      pathParams: { objectId },
    });
  }

  /** `GET /{tenantID}/servicePrincipals/{objectId}/appRoleAssignments` */
  listServicePrincipalAppRoleAssignments(
    objectId: string,
    options: RequestOptions = {}
  ): Promise<AppRoleAssignmentListResult> {
    return this.request("ServicePrincipals_ListAppRoleAssignments", {
      ...options,
      pathParams: { objectId },
    });
  }

  /** `GET /{tenantID}/servicePrincipals/{objectId}/keyCredentials` */
  listServicePrincipalKeyCredentials(
    objectId: string,
    options: RequestOptions = {}
  ): Promise<KeyCredentialListResult> {
    return this.request("ServicePrincipals_ListKeyCredentials", { ...options, pathParams: { objectId } });
  }

  /** `PATCH /{tenantID}/servicePrincipals/{objectId}/keyCredentials` */
  updateServicePrincipalKeyCredentials(
    objectId: string,
    body: KeyCredentialsUpdateParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("ServicePrincipals_UpdateKeyCredentials", {
      ...options,
      pathParams: { objectId },
      body,
      expectEmpty: true,
    });
  }

  /** `GET /{tenantID}/servicePrincipals/{objectId}/owners` */
  listServicePrincipalOwners(objectId: string, options: RequestOptions = {}): Promise<DirectoryObjectListResult> {
    return this.request("ServicePrincipals_ListOwners", { ...options, pathParams: { objectId } });
  }

  /** `GET /{tenantID}/servicePrincipals/{objectId}/passwordCredentials` */
  listServicePrincipalPasswordCredentials(
    objectId: string,
    options: RequestOptions = {}
  ): Promise<PasswordCredentialListResult> {
    return this.request("ServicePrincipals_ListPasswordCredentials", {
      ...options,
      pathParams: { objectId },
    });
  }

  /** `PATCH /{tenantID}/servicePrincipals/{objectId}/passwordCredentials` */
  updateServicePrincipalPasswordCredentials(
    objectId: string,
    body: PasswordCredentialsUpdateParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("ServicePrincipals_UpdatePasswordCredentials", {
      ...options,
      pathParams: { objectId },
      body,
      expectEmpty: true,
    });
  }

  /** `GET /{tenantID}/servicePrincipalsByAppId/{applicationID}/objectId` */
  getServicePrincipalIdByAppId(
    applicationID: string,
    options: RequestOptions = {}
  ): Promise<ServicePrincipalObjectResult> {
    return this.request("Applications_GetServicePrincipalsIdByAppId", {
      ...options,
      pathParams: { applicationID },
    });
  }

  /** `GET /{tenantID}/users` */
  listUsers(params: UsersListParams = {}, options: RequestOptions = {}): Promise<UserListResult> {
    return this.request("Users_List", { ...options, query: params });
  }

  /** `POST /{tenantID}/users` */
  createUser(body: UserCreateParameters, options: RequestOptions = {}): Promise<User> {
    return this.request("Users_Create", { ...options, body });
  }

  /** `POST /{tenantID}/users/{objectId}/getMemberGroups` */
  getUserMemberGroups(
    objectId: string,
    body: UserGetMemberGroupsParameters,
    options: RequestOptions = {}
  ): Promise<MemberGroupsResult> {
    return this.request("Users_GetMemberGroups", { ...options, pathParams: { objectId }, body });
  }

  /** `DELETE /{tenantID}/users/{upnOrObjectId}` */
  deleteUser(upnOrObjectId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("Users_Delete", {
      ...options,
      pathParams: { upnOrObjectId },
      expectEmpty: true,
    });
  }

  /** `GET /{tenantID}/users/{upnOrObjectId}` */
  getUser(upnOrObjectId: string, options: RequestOptions = {}): Promise<User> {
    return this.request("Users_Get", { ...options, pathParams: { upnOrObjectId } });
  }

  /** `PATCH /{tenantID}/users/{upnOrObjectId}` */
  updateUser(
    upnOrObjectId: string,
    body: UserUpdateParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("Users_Update", {
      ...options,
      pathParams: { upnOrObjectId },
      body,
      expectEmpty: true,
    });
  }

  private async call(args: CallArgs): Promise<unknown> {
    const url = this.buildUrl(args.path, args.pathParams, args.query);
    const payload = args.body === undefined ? undefined : JSON.stringify(args.body);
    const extraHeaders = args.headers ?? {};
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      args.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...extraHeaders })) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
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
        const text = await response.text();
        const parsed = parseBody(text);

        if (response.ok) {
          if (args.expectEmpty || parsed === undefined) {
            return undefined;
          }
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${args.method} ${args.path}`,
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
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        args.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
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

/** Convenience factory mirroring `new GraphClient(options)`. */
export function createClient(options: ClientOptions = {}): GraphClient {
  return new GraphClient(options);
}
