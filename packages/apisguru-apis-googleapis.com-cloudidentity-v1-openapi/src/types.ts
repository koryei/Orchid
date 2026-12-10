/**
 * Hand-written domain types for the Google Cloud Identity API v1.
 *
 * Only the fields this SDK reads or writes are modelled; Google resources are
 * open by design, so every interface keeps an index signature so callers can
 * still reach vendor extensions without losing type safety on known fields.
 */

/** A long-running operation returned by many Cloud Identity mutations. */
export interface Operation {
  /** Server-assigned operation name. */
  name?: string;
  /** True once the operation completed. */
  done?: boolean;
  /** Error result when the operation failed. */
  error?: Status;
  /** Service-specific metadata (contains `@type`). */
  metadata?: Record<string, unknown>;
  /** Successful response payload (contains `@type`). */
  response?: Record<string, unknown>;
  [key: string]: unknown;
}

/** The `Status` error model used by Google APIs. */
export interface Status {
  /** `google.rpc.Code` value. */
  code?: number;
  /** Developer-facing English message. */
  message?: string;
  /** Structured error details. */
  details?: Array<Record<string, unknown>>;
  [key: string]: unknown;
}

/** A unique identifier for an entity: a group with an optional namespace, or a user. */
export interface EntityKey {
  /** Email address (Google-managed) or identity-source specific id. */
  id?: string;
  /** `identitysources/{identity_source}` for external-identity-mapped entities. */
  namespace?: string;
  [key: string]: unknown;
}

/** A group in the Cloud Identity Groups API. */
export interface Group {
  /** Output only. `groups/{group}`. */
  name?: string;
  /** The display name of the group. */
  displayName?: string;
  /** Extended description, at most 4096 characters. */
  description?: string;
  /** Required. The `EntityKey` of the group. */
  groupKey?: EntityKey;
  /** Required. `identitysources/{id}` or `customers/{customer_id}`. */
  parent?: string;
  /** Labels that apply to the group. */
  labels?: Record<string, string>;
  /** Output only. Additional group keys. */
  additionalGroupKeys?: EntityKey[];
  /** Output only. Creation timestamp (RFC 3339). */
  createTime?: string;
  /** Output only. Last update timestamp (RFC 3339). */
  updateTime?: string;
  /** Optional. Dynamic group metadata. */
  dynamicGroupMetadata?: DynamicGroupMetadata;
  [key: string]: unknown;
}

/** Dynamic group metadata such as membership queries and status. */
export interface DynamicGroupMetadata {
  /** The queries whose union defines the memberships. */
  queries?: DynamicGroupQuery[];
  /** Output only. Current status of the dynamic group. */
  status?: DynamicGroupStatus;
  [key: string]: unknown;
}

/** A single membership query for a dynamic group. */
export interface DynamicGroupQuery {
  /** CEL query that determines memberships. */
  query?: string;
  /** `RESOURCE_TYPE_UNSPECIFIED` or `USER`. */
  resourceType?: string;
  [key: string]: unknown;
}

/** Status of a dynamic group and the time it was observed. */
export interface DynamicGroupStatus {
  /** `STATUS_UNSPECIFIED`, `UP_TO_DATE`, `UPDATING_MEMBERSHIPS` or `INVALID_QUERY`. */
  status?: string;
  /** Latest time the status is guaranteed to hold (RFC 3339). */
  statusTime?: string;
  [key: string]: unknown;
}

/** Response message for `groups.list`. */
export interface ListGroupsResponse {
  /** Groups returned by the list request (unsorted). */
  groups?: Group[];
  /** Token for the next page, empty when exhausted. */
  nextPageToken?: string;
  [key: string]: unknown;
}

/** Response message for `groups.search`. */
export interface SearchGroupsResponse {
  /** Groups matching the query. */
  groups?: Group[];
  /** Continuation token, empty when exhausted. */
  nextPageToken?: string;
  [key: string]: unknown;
}

/** Response message for `groups.lookup`. */
export interface LookupGroupNameResponse {
  /** Resource name of the looked-up group. */
  name?: string;
  [key: string]: unknown;
}

/** A membership of an entity in a group. */
export interface Membership {
  /** Output only. `groups/{group}/memberships/{membership}`. */
  name?: string;
  /** Required. Immutable. The `EntityKey` of the member. */
  preferredMemberKey?: EntityKey;
  /** The roles that apply to the membership; defaults to `MEMBER`. */
  roles?: MembershipRole[];
  /** Output only. `TYPE_UNSPECIFIED`, `USER`, `SERVICE_ACCOUNT`, `GROUP`, `SHARED_DRIVE` or `OTHER`. */
  type?: string;
  /** Output only. Delivery setting (`ALL_MAIL`, `DIGEST`, `DAILY`, `NONE`, `DISABLED`). */
  deliverySetting?: string;
  /** Output only. Creation timestamp (RFC 3339). */
  createTime?: string;
  /** Output only. Last update timestamp (RFC 3339). */
  updateTime?: string;
  [key: string]: unknown;
}

/** A role granted to a membership. */
export interface MembershipRole {
  /** `OWNER`, `MANAGER` or `MEMBER`. */
  name?: string;
  /** Expiry details, only supported for the `MEMBER` role. */
  expiryDetail?: ExpiryDetail;
  /** Evaluations of restrictions applied to the parent group. */
  restrictionEvaluations?: RestrictionEvaluations;
  [key: string]: unknown;
}

/** The `MembershipRole` expiry details. */
export interface ExpiryDetail {
  /** Time at which the role expires (RFC 3339). */
  expireTime?: string;
  [key: string]: unknown;
}

/** Evaluations of restrictions applied to the parent group. */
export interface RestrictionEvaluations {
  /** Evaluation of the member restriction applied to this membership. */
  memberRestrictionEvaluation?: MembershipRoleRestrictionEvaluation;
  [key: string]: unknown;
}

/** The evaluated state of a restriction. */
export interface MembershipRoleRestrictionEvaluation {
  /** `STATE_UNSPECIFIED`, `COMPLIANT`, `FORWARD_COMPLIANT`, `NON_COMPLIANT` or `EVALUATING`. */
  state?: string;
  [key: string]: unknown;
}

/** Response message for `memberships.list`. */
export interface ListMembershipsResponse {
  /** Memberships under the requested parent. */
  memberships?: Membership[];
  /** Continuation token, empty when exhausted. */
  nextPageToken?: string;
  [key: string]: unknown;
}

/** Response message for `memberships.lookup`. */
export interface LookupMembershipNameResponse {
  /** `groups/{group}/memberships/{membership}`. */
  name?: string;
  [key: string]: unknown;
}

/** Request message for `memberships.modifyMembershipRoles`. */
export interface ModifyMembershipRolesRequest {
  /** Roles to add. Mutually exclusive with `removeRoles` and `updateRolesParams`. */
  addRoles?: MembershipRole[];
  /** Names of roles to remove. Mutually exclusive with `addRoles` and `updateRolesParams`. */
  removeRoles?: string[];
  /** Roles to update. Mutually exclusive with `addRoles` and `removeRoles`. */
  updateRolesParams?: UpdateMembershipRolesParams[];
  [key: string]: unknown;
}

/** Details of an update to a `MembershipRole`. */
export interface UpdateMembershipRolesParams {
  /** Fully-qualified field names to update, e.g. `expiry_detail.expire_time`. */
  fieldMask?: string;
  /** The role to update; only `MEMBER` is currently updatable. */
  membershipRole?: MembershipRole;
  [key: string]: unknown;
}

/** Response message for `memberships.modifyMembershipRoles`. */
export interface ModifyMembershipRolesResponse {
  /** The membership after its roles were modified. */
  membership?: Membership;
  [key: string]: unknown;
}

/** Response message for `memberships.checkTransitiveMembership`. */
export interface CheckTransitiveMembershipResponse {
  /** Whether a transitive membership exists between the group and the member. */
  hasMembership?: boolean;
  [key: string]: unknown;
}

/** Response message for `memberships.getMembershipGraph`. */
export interface GetMembershipGraphResponse {
  /** Path information as an adjacency list. */
  adjacencyList?: MembershipAdjacencyList[];
  /** The groups referenced by the adjacency list. */
  groups?: Group[];
  [key: string]: unknown;
}

/** Membership graph path information as an adjacency list. */
export interface MembershipAdjacencyList {
  /** Resource name of the group the edges belong to. */
  group?: string;
  /** The membership edges leaving this group. */
  edges?: Membership[];
  [key: string]: unknown;
}

/** Response message for `memberships.searchDirectGroups`. */
export interface SearchDirectGroupsResponse {
  /** Direct groups satisfying the query. */
  memberships?: MembershipRelation[];
  /** Token for the next page, empty when exhausted. */
  nextPageToken?: string;
  [key: string]: unknown;
}

/** A membership relation between a group and a member. */
export interface MembershipRelation {
  /** Resource name of the membership. */
  membership?: string;
  /** Resource name of the group. */
  group?: string;
  /** The `EntityKey` of the group. */
  groupKey?: EntityKey;
  /** Display name of the group. */
  displayName?: string;
  /** Extended description of the group. */
  description?: string;
  /** Labels that apply to the group. */
  labels?: Record<string, string>;
  /** Roles that apply to the membership. */
  roles?: MembershipRole[];
  [key: string]: unknown;
}

/** Response message for `memberships.searchTransitiveGroups`. */
export interface SearchTransitiveGroupsResponse {
  /** Transitive groups satisfying the query. */
  memberships?: GroupRelation[];
  /** Token for the next page, empty when exhausted. */
  nextPageToken?: string;
  [key: string]: unknown;
}

/** A transitive group of a user or group. */
export interface GroupRelation {
  /** Resource name of the group. */
  group?: string;
  /** The `EntityKey` of the group. */
  groupKey?: EntityKey;
  /** Display name of the group. */
  displayName?: string;
  /** Labels for the group. */
  labels?: Record<string, string>;
  /** `RELATION_TYPE_UNSPECIFIED`, `DIRECT`, `INDIRECT` or `DIRECT_AND_INDIRECT`. */
  relationType?: string;
  /** Roles of the member for the group. */
  roles?: TransitiveMembershipRole[];
  [key: string]: unknown;
}

/** Response message for `memberships.searchTransitiveMemberships`. */
export interface SearchTransitiveMembershipsResponse {
  /** Transitive members satisfying the query. */
  memberships?: MemberRelation[];
  /** Token for the next page, empty when exhausted. */
  nextPageToken?: string;
  [key: string]: unknown;
}

/** A transitive membership of a group. */
export interface MemberRelation {
  /** Resource name of the member. */
  member?: string;
  /** Entity keys of the member. */
  preferredMemberKey?: EntityKey[];
  /** `RELATION_TYPE_UNSPECIFIED`, `DIRECT`, `INDIRECT` or `DIRECT_AND_INDIRECT`. */
  relationType?: string;
  /** Role details of the membership. */
  roles?: TransitiveMembershipRole[];
  [key: string]: unknown;
}

/** The role of a transitive membership. */
export interface TransitiveMembershipRole {
  /** Currently `MEMBER`, `OWNER` or `MANAGER`. */
  role?: string;
  [key: string]: unknown;
}

/** A device known to Cloud Identity. */
export interface Device {
  /** Output only. `devices/{device}`. */
  name?: string;
  /** Unique identifier for the device. */
  deviceId?: string;
  /** Asset tag of the device. */
  assetTag?: string;
  /** Host name of the device. */
  hostname?: string;
  /** Serial number of the device. */
  serialNumber?: string;
  /** Output only. `DEVICE_TYPE_UNSPECIFIED`, `ANDROID`, `IOS`, `GOOGLE_SYNC`, `WINDOWS`, `MAC_OS`, `LINUX` or `CHROME_OS`. */
  deviceType?: string;
  /** Output only. Management state (`APPROVED`, `BLOCKED`, `PENDING`, `UNPROVISIONED`, `WIPING`, `WIPED`). */
  managementState?: string;
  /** Output only. Whether the device is compromised. */
  compromisedState?: string;
  /** Output only. Whether the device is company owned or BYOD. */
  ownerType?: string;
  /** Most recent time the device synced (RFC 3339). */
  lastSyncTime?: string;
  /** Output only. When a company-owned device was imported (RFC 3339). */
  createTime?: string;
  /** WiFi MAC addresses of the device. */
  wifiMacAddresses?: string[];
  /** Output only. Android-specific attributes. */
  androidSpecificAttributes?: AndroidAttributes;
  [key: string]: unknown;
}

/** Android-specific attributes of a device. */
export interface AndroidAttributes {
  /** Whether the device passes Android CTS compliance. */
  ctsProfileMatch?: boolean;
  /** Whether unknown sources can install applications. */
  enabledUnknownSources?: boolean;
  /** Whether potentially harmful apps were detected. */
  hasPotentiallyHarmfulApps?: boolean;
  /** Whether this account is an owner/primary profile. */
  ownerProfileAccount?: boolean;
  /** `OWNERSHIP_PRIVILEGE_UNSPECIFIED`, `DEVICE_ADMINISTRATOR`, `PROFILE_OWNER` or `DEVICE_OWNER`. */
  ownershipPrivilege?: string;
  /** Whether the device supports Android work profiles. */
  supportsWorkProfile?: boolean;
  /** Whether Android verified boot status is GREEN. */
  verifiedBoot?: boolean;
  /** Whether Google Play Protect Verify Apps is enabled. */
  verifyAppsEnabled?: boolean;
  [key: string]: unknown;
}

/** Response message for `devices.list`. */
export interface ListDevicesResponse {
  /** Devices meeting the list restrictions. */
  devices?: Device[];
  /** Token for the next page, empty when exhausted. */
  nextPageToken?: string;
  [key: string]: unknown;
}

/** A user's use of a device. */
export interface DeviceUser {
  /** Output only. `devices/{device}/deviceUsers/{device_user}`. */
  name?: string;
  /** Email address of the user registered on the device. */
  userEmail?: string;
  /** Output only. Management state of the user on the device. */
  managementState?: string;
  /** Compromised state of the `DeviceUser`. */
  compromisedState?: string;
  /** Password state of the `DeviceUser`. */
  passwordState?: string;
  /** When the user first signed in to the device (RFC 3339). */
  createTime?: string;
  /** Output only. Most recent time the user registered (RFC 3339). */
  firstSyncTime?: string;
  /** Output only. Last time the user synced with policies (RFC 3339). */
  lastSyncTime?: string;
  /** Output only. Default locale in IETF BCP-47 format. */
  languageCode?: string;
  /** Output only. User agent on the device for this user. */
  userAgent?: string;
  [key: string]: unknown;
}

/** Response message for `deviceUsers.list`. */
export interface ListDeviceUsersResponse {
  /** Device users meeting the list restrictions. */
  deviceUsers?: DeviceUser[];
  /** Token for the next page, empty when exhausted. */
  nextPageToken?: string;
  [key: string]: unknown;
}

/** Response message for `deviceUsers.lookup`. */
export interface LookupSelfDeviceUsersResponse {
  /** Customer resource name usable in other Devices API methods. */
  customer?: string;
  /** `devices/{device}/deviceUsers/{user_resource}` resource names. */
  names?: string[];
  /** Token for the next page, empty when exhausted. */
  nextPageToken?: string;
  [key: string]: unknown;
}

/** State associated with an API client calling the Devices API. */
export interface ClientState {
  /** Output only. `devices/{device}/deviceUsers/{user}/clientState/{partner}`. */
  name?: string;
  /** Caller-specified asset tags. */
  assetTags?: string[];
  /** Caller-specified compliance state. */
  complianceState?: string;
  /** Unique identifier for the resource within the custom attributes field. */
  customId?: string;
  /** Token for concurrency control on updates. */
  etag?: string;
  /** Caller-specified health score. */
  healthScore?: string;
  /** Key/value attributes stored by the caller (max 10KB serialized). */
  keyValuePairs?: Record<string, CustomAttributeValue>;
  /** Caller-specified management state. */
  managed?: string;
  /** Output only. Owner of the client state. */
  ownerType?: string;
  /** Descriptive cause of the health score. */
  scoreReason?: string;
  /** Output only. Creation timestamp (RFC 3339). */
  createTime?: string;
  /** Output only. Last update timestamp (RFC 3339). */
  lastUpdateTime?: string;
  [key: string]: unknown;
}

/** A caller-defined attribute value. */
export interface CustomAttributeValue {
  /** Boolean value. */
  boolValue?: boolean;
  /** Double value. */
  numberValue?: number;
  /** String value. */
  stringValue?: string;
  [key: string]: unknown;
}

/** Response message for `clientStates.list`. */
export interface ListClientStatesResponse {
  /** Client states meeting the list restrictions. */
  clientStates?: ClientState[];
  /** Token for the next page, empty when exhausted. */
  nextPageToken?: string;
  [key: string]: unknown;
}

/** Request message for `deviceUsers.approve`. */
export interface ApproveDeviceUserRequest {
  /** Optional. `customers/my_customer` or `customers/{customer}`. */
  customer?: string;
  [key: string]: unknown;
}

/** Request message for `deviceUsers.block`. */
export interface BlockDeviceUserRequest {
  /** Optional. `customers/my_customer` or `customers/{customer}`. */
  customer?: string;
  [key: string]: unknown;
}

/** Request message for `deviceUsers.cancelWipe`. */
export interface CancelWipeDeviceUserRequest {
  /** Optional. `customers/my_customer` or `customers/{customer}`. */
  customer?: string;
  [key: string]: unknown;
}

/** Request message for `deviceUsers.wipe`. */
export interface WipeDeviceUserRequest {
  /** Optional. `customers/my_customer` or `customers/{customer}`. */
  customer?: string;
  [key: string]: unknown;
}

/** Request to cancel a sent invitation. */
export interface CancelUserInvitationRequest {
  [key: string]: unknown;
}

/** Request to send an invitation email. */
export interface SendUserInvitationRequest {
  [key: string]: unknown;
}

/** Response for `userinvitations.isInvitableUser`. */
export interface IsInvitableUserResponse {
  /** True when the email address is invitable. */
  isInvitableUser?: boolean;
  [key: string]: unknown;
}

/** An invitation to an unmanaged user to join the customer's account. */
export interface UserInvitation {
  /** `customers/{customer}/userinvitations/{user_email_address}`. */
  name?: string;
  /** Number of invitation emails sent (int64 encoded as string). */
  mailsSentCount?: string;
  /** `STATE_UNSPECIFIED`, `NOT_YET_SENT`, `INVITED`, `ACCEPTED` or `DECLINED`. */
  state?: string;
  /** Last update timestamp (RFC 3339). */
  updateTime?: string;
  [key: string]: unknown;
}

/** Response message for `userinvitations.list`. */
export interface ListUserInvitationsResponse {
  /** The invitation resources. */
  userInvitations?: UserInvitation[];
  /** Token for the next page, empty when exhausted. */
  nextPageToken?: string;
  [key: string]: unknown;
}

/** A SAML 2.0 federation between a Google customer and a SAML IdP. */
export interface InboundSamlSsoProfile {
  /** Output only. Resource name of the profile. */
  name?: string;
  /** Immutable. `customers/C0123abc`. */
  customer?: string;
  /** Human-readable name of the SAML SSO profile. */
  displayName?: string;
  /** SAML identity provider configuration. */
  idpConfig?: SamlIdpConfig;
  /** SAML service provider configuration. */
  spConfig?: SamlSpConfig;
  [key: string]: unknown;
}

/** SAML IdP configuration. */
export interface SamlIdpConfig {
  /** Required. The SAML entity id of the identity provider. */
  entityId?: string;
  /** Required. The `SingleSignOnService` endpoint (sign-in page URL), HTTPS only. */
  singleSignOnServiceUri?: string;
  /** The change password URL, HTTPS only. */
  changePasswordUri?: string;
  /** The logout redirect URL, HTTPS only. */
  logoutRedirectUri?: string;
  [key: string]: unknown;
}

/** SAML SP configuration supplied by Google. */
export interface SamlSpConfig {
  /** Output only. The assertion consumer service URL. */
  assertionConsumerServiceUri?: string;
  /** Output only. The SAML entity id of this service provider. */
  entityId?: string;
  [key: string]: unknown;
}

/** Response message for `inboundSamlSsoProfiles.list`. */
export interface ListInboundSamlSsoProfilesResponse {
  /** The profiles. */
  inboundSamlSsoProfiles?: InboundSamlSsoProfile[];
  /** Token for the next page, empty when exhausted. */
  nextPageToken?: string;
  [key: string]: unknown;
}

/** Request to add an IdP credential with its certificate payload. */
export interface AddIdpCredentialRequest {
  /** PEM encoded x509 certificate with the IdP public key. */
  pemData?: string;
  [key: string]: unknown;
}

/** A credential for verifying IdP signatures. */
export interface IdpCredential {
  /** Output only. Resource name of the credential. */
  name?: string;
  /** Output only. DSA public key information. */
  dsaKeyInfo?: DsaPublicKeyInfo;
  /** Output only. RSA public key information. */
  rsaKeyInfo?: RsaPublicKeyInfo;
  /** Output only. Last update timestamp (RFC 3339). */
  updateTime?: string;
  [key: string]: unknown;
}

/** Information about a DSA public key. */
export interface DsaPublicKeyInfo {
  /** Key size in bits (size of parameter P). */
  keySize?: number;
  [key: string]: unknown;
}

/** Information about an RSA public key. */
export interface RsaPublicKeyInfo {
  /** Key size in bits (size of the modulus). */
  keySize?: number;
  [key: string]: unknown;
}

/** Response message for `idpCredentials.list`. */
export interface ListIdpCredentialsResponse {
  /** Credentials of the requested profile. */
  idpCredentials?: IdpCredential[];
  /** Token for the next page, empty when exhausted. */
  nextPageToken?: string;
  [key: string]: unknown;
}

/** An inbound SSO assignment for a group or org unit. */
export interface InboundSsoAssignment {
  /** Output only. Resource name of the assignment. */
  name?: string;
  /** Immutable. `customers/C0123abc`. */
  customer?: string;
  /** Zero for org-unit targets, at least one for group targets. */
  rank?: number;
  /** SAML SSO details; set if and only if `ssoMode` is `SAML_SSO`. */
  samlSsoInfo?: SamlSsoInfo;
  /** Controls when Google redirects users to the IdP. */
  signInBehavior?: SignInBehavior;
  /** `SSO_MODE_UNSPECIFIED`, `SSO_OFF`, `SAML_SSO` or `DOMAIN_WIDE_SAML_IF_ENABLED`. */
  ssoMode?: string;
  /** Immutable. `groups/{group}`. */
  targetGroup?: string;
  /** Immutable. `orgUnits/{org_unit}`. */
  targetOrgUnit?: string;
  [key: string]: unknown;
}

/** Details applicable when `ssoMode` is `SAML_SSO`. */
export interface SamlSsoInfo {
  /** Required. `inboundSamlSsoProfiles/{inbound_saml_sso_profile}`. */
  inboundSamlSsoProfile?: string;
  [key: string]: unknown;
}

/** Controls sign-in behavior. */
export interface SignInBehavior {
  /** When to redirect sign-ins to the IdP (`REDIRECT_CONDITION_UNSPECIFIED` or `NEVER`). */
  redirectCondition?: string;
  [key: string]: unknown;
}

/** Response message for `inboundSsoAssignments.list`. */
export interface ListInboundSsoAssignmentsResponse {
  /** The assignments. */
  inboundSsoAssignments?: InboundSsoAssignment[];
  /** Token for the next page, empty when exhausted. */
  nextPageToken?: string;
  [key: string]: unknown;
}

/** Common Google API request parameters accepted by every endpoint. */
export interface GoogleApiParams {
  /** V1 error format (`1` or `2`). */
  "$.xgafv"?: string;
  /** OAuth access token. */
  access_token?: string;
  /** Data format for the response (`json`, `media` or `proto`). */
  alt?: string;
  /** JSONP callback. */
  callback?: string;
  /** Selector for the fields to include in the response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauth_token?: string;
  /** Returns the response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary quota identifier, at most 40 characters. */
  quotaUser?: string;
  /** Upload protocol (`raw` or `multipart`). */
  upload_protocol?: string;
  /** Legacy upload protocol (`media` or `multipart`). */
  uploadType?: string;
}
