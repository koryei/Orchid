/**
 * Request parameter models of the Graph RBAC SDK: bodies, query shapes and
 * the constructor/per-call option bags. Type-only, so they cost nothing.
 */
import type { FetchLike, PathParams, Query } from "./models.js";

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

/** Constructor options for the Graph client. */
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

/** Options accepted by the low-level `request` dispatch. */
export interface DispatchOptions extends RequestOptions {
  pathParams?: PathParams;
  query?: Query;
  body?: unknown;
  expectEmpty?: boolean;
}
export type { KeyCredentialsUpdateParameters, PasswordCredentialsUpdateParameters } from "./models.js";
