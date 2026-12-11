/**
 * Query-parameter shapes for every operation of the Cloud Identity API v1.
 *
 * Each interface mirrors the `query` parameters documented by the OpenAPI
 * operation it belongs to; every field is optional.
 */
import type { EntityKey, UserInvitation } from "./types";

/** Query parameters of `devices.list`. */
export interface ListDevicesParams {
  customer?: string;
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
  view?: "VIEW_UNSPECIFIED" | "COMPANY_INVENTORY" | "USER_ASSIGNED_DEVICES";
}

/** Query parameters of `devices.create`. */
export interface CreateDeviceParams {
  customer?: string;
}

/** Query parameters of `deviceUsers.list`. */
export interface ListDeviceUsersParams {
  customer?: string;
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Query parameters of `deviceUsers.lookup`. */
export interface LookupDeviceUsersParams {
  androidId?: string;
  pageSize?: number;
  pageToken?: string;
  rawResourceId?: string;
  userId?: string;
}

/** Query parameters of `deviceUsers.clientStates.list`. */
export interface ListClientStatesParams {
  customer?: string;
  filter?: string;
  orderBy?: string;
  pageToken?: string;
}

/** Query parameters of `groups.list`. */
export interface ListGroupsParams {
  pageSize?: number;
  pageToken?: string;
  parent?: string;
  view?: "VIEW_UNSPECIFIED" | "BASIC" | "FULL";
}

/** Query parameters of `groups.create`. */
export interface CreateGroupParams {
  initialGroupConfig?: "INITIAL_GROUP_CONFIG_UNSPECIFIED" | "WITH_INITIAL_OWNER" | "EMPTY";
}

/** Query parameters of `groups.lookup`. */
export interface LookupGroupParams {
  "groupKey.id"?: string;
  "groupKey.namespace"?: string;
}

/** Query parameters of `groups.search`. */
export interface SearchGroupsParams {
  pageSize?: number;
  pageToken?: string;
  query?: string;
  view?: "VIEW_UNSPECIFIED" | "BASIC" | "FULL";
}

/** Query parameters of `memberships.list`. */
export interface ListMembershipsParams {
  pageSize?: number;
  pageToken?: string;
  view?: "VIEW_UNSPECIFIED" | "BASIC" | "FULL";
}

/** Query parameters of `memberships.checkTransitiveMembership`. */
export interface CheckTransitiveMembershipParams {
  query?: string;
}

/** Query parameters of `memberships.getMembershipGraph`. */
export interface GetMembershipGraphParams {
  query?: string;
}

/** Query parameters of `memberships.lookup`. */
export interface LookupMembershipParams {
  "memberKey.id"?: string;
  "memberKey.namespace"?: string;
}

/** Query parameters of `memberships.searchDirectGroups`. */
export interface SearchDirectGroupsParams {
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
  query?: string;
}

/** Query parameters of `memberships.searchTransitiveGroups`. */
export interface SearchTransitiveGroupsParams {
  pageSize?: number;
  pageToken?: string;
  query?: string;
}

/** Query parameters of `memberships.searchTransitiveMemberships`. */
export interface SearchTransitiveMembershipsParams {
  pageSize?: number;
  pageToken?: string;
}

/** Query parameters of `userinvitations.list`. */
export interface ListUserInvitationsParams {
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Query parameters of `inboundSamlSsoProfiles.list`. */
export interface ListInboundSamlSsoProfilesParams {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Query parameters of `idpCredentials.list`. */
export interface ListIdpCredentialsParams {
  pageSize?: number;
  pageToken?: string;
}

/** Query parameters of `inboundSsoAssignments.list`. */
export interface ListInboundSsoAssignmentsParams {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Query parameters of `inboundSsoAssignments.get`. */
export interface GetInboundSsoAssignmentParams {
  readMask?: string;
}

/** Query parameters of `inboundSsoAssignments.delete`. */
export interface DeleteInboundSsoAssignmentParams {
  customer?: string;
}

/** Query parameters of `inboundSsoAssignments.patch`. */
export interface PatchInboundSsoAssignmentParams {
  updateMask?: string;
}

/** Re-exported entity key type used by lookup helpers. */
export type GroupEntityKey = EntityKey;

/** Re-exported invitation resource type. */
export type Invitation = UserInvitation;
