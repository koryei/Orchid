/**
 * Typed method surface of {@link CloudIdentityClient}, one method per
 * OpenAPI operation, generated from the same table that installs them.
 */
import type {
  AddIdpCredentialRequest,
  ApproveDeviceUserRequest,
  BlockDeviceUserRequest,
  CancelUserInvitationRequest,
  CancelWipeDeviceUserRequest,
  CheckTransitiveMembershipResponse,
  Device,
  GetMembershipGraphResponse,
  Group,
  InboundSamlSsoProfile,
  InboundSsoAssignment,
  IsInvitableUserResponse,
  ListClientStatesResponse,
  ListDeviceUsersResponse,
  ListDevicesResponse,
  ListGroupsResponse,
  ListIdpCredentialsResponse,
  ListInboundSamlSsoProfilesResponse,
  ListInboundSsoAssignmentsResponse,
  ListMembershipsResponse,
  ListUserInvitationsResponse,
  LookupGroupNameResponse,
  LookupMembershipNameResponse,
  LookupSelfDeviceUsersResponse,
  Membership,
  ModifyMembershipRolesRequest,
  ModifyMembershipRolesResponse,
  Operation,
  SearchDirectGroupsResponse,
  SearchGroupsResponse,
  SearchTransitiveGroupsResponse,
  SearchTransitiveMembershipsResponse,
  SendUserInvitationRequest,
  WipeDeviceUserRequest,
} from "./types";
import type {
  CheckTransitiveMembershipParams,
  CreateDeviceParams,
  CreateGroupParams,
  DeleteInboundSsoAssignmentParams,
  GetInboundSsoAssignmentParams,
  GetMembershipGraphParams,
  ListClientStatesParams,
  ListDeviceUsersParams,
  ListDevicesParams,
  ListGroupsParams,
  ListIdpCredentialsParams,
  ListInboundSamlSsoProfilesParams,
  ListInboundSsoAssignmentsParams,
  ListMembershipsParams,
  ListUserInvitationsParams,
  LookupDeviceUsersParams,
  LookupGroupParams,
  LookupMembershipParams,
  PatchInboundSsoAssignmentParams,
  SearchDirectGroupsParams,
  SearchGroupsParams,
  SearchTransitiveGroupsParams,
  SearchTransitiveMembershipsParams,
} from "./params";

/** Every typed operation method of the Cloud Identity client. */
export interface CloudIdentityMethods {
  listDevices(params?: ListDevicesParams): Promise<ListDevicesResponse>;
  createDevice(body: Device, params?: CreateDeviceParams): Promise<Operation>;
  listDeviceUsers(parent: string, params?: ListDeviceUsersParams): Promise<ListDeviceUsersResponse>;
  lookupDeviceUsers(parent: string, params?: LookupDeviceUsersParams): Promise<LookupSelfDeviceUsersResponse>;
  listClientStates(parent: string, params?: ListClientStatesParams): Promise<ListClientStatesResponse>;
  approveDeviceUser(name: string, body?: ApproveDeviceUserRequest): Promise<Operation>;
  blockDeviceUser(name: string, body?: BlockDeviceUserRequest): Promise<Operation>;
  cancelWipeDeviceUser(name: string, body?: CancelWipeDeviceUserRequest): Promise<Operation>;
  wipeDeviceUser(name: string, body?: WipeDeviceUserRequest): Promise<Operation>;
  listGroups(params?: ListGroupsParams): Promise<ListGroupsResponse>;
  createGroup(body: Group, params?: CreateGroupParams): Promise<Operation>;
  lookupGroup(params?: LookupGroupParams): Promise<LookupGroupNameResponse>;
  searchGroups(params?: SearchGroupsParams): Promise<SearchGroupsResponse>;
  listMemberships(parent: string, params?: ListMembershipsParams): Promise<ListMembershipsResponse>;
  createMembership(parent: string, body: Membership): Promise<Operation>;
  modifyMembershipRoles(name: string, body: ModifyMembershipRolesRequest): Promise<ModifyMembershipRolesResponse>;
  checkTransitiveMembership(
    parent: string,
    params?: CheckTransitiveMembershipParams
  ): Promise<CheckTransitiveMembershipResponse>;
  getMembershipGraph(parent: string, params?: GetMembershipGraphParams): Promise<GetMembershipGraphResponse>;
  lookupMembership(parent: string, params?: LookupMembershipParams): Promise<LookupMembershipNameResponse>;
  searchDirectGroups(parent: string, params?: SearchDirectGroupsParams): Promise<SearchDirectGroupsResponse>;
  searchTransitiveGroups(parent: string, params?: SearchTransitiveGroupsParams): Promise<SearchTransitiveGroupsResponse>;
  searchTransitiveMemberships(
    parent: string,
    params?: SearchTransitiveMembershipsParams
  ): Promise<SearchTransitiveMembershipsResponse>;
  listUserInvitations(parent: string, params?: ListUserInvitationsParams): Promise<ListUserInvitationsResponse>;
  cancelUserInvitation(name: string, body?: CancelUserInvitationRequest): Promise<Operation>;
  isInvitableUser(name: string): Promise<IsInvitableUserResponse>;
  sendUserInvitation(name: string, body?: SendUserInvitationRequest): Promise<Operation>;
  listInboundSamlSsoProfiles(params?: ListInboundSamlSsoProfilesParams): Promise<ListInboundSamlSsoProfilesResponse>;
  createInboundSamlSsoProfile(body: InboundSamlSsoProfile): Promise<Operation>;
  listIdpCredentials(parent: string, params?: ListIdpCredentialsParams): Promise<ListIdpCredentialsResponse>;
  addIdpCredential(parent: string, body: AddIdpCredentialRequest): Promise<Operation>;
  listInboundSsoAssignments(params?: ListInboundSsoAssignmentsParams): Promise<ListInboundSsoAssignmentsResponse>;
  createInboundSsoAssignment(body: InboundSsoAssignment): Promise<Operation>;
  getInboundSsoAssignment(name: string, params?: GetInboundSsoAssignmentParams): Promise<InboundSsoAssignment>;
  deleteInboundSsoAssignment(name: string, params?: DeleteInboundSsoAssignmentParams): Promise<Operation>;
  patchInboundSsoAssignment(
    name: string,
    body: InboundSsoAssignment,
    params?: PatchInboundSsoAssignmentParams
  ): Promise<Operation>;
}
