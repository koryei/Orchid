/**
 * Public types for the AWS Organizations SDK.
 *
 * Everything here is a compile-time-only declaration: it is erased from the
 * emitted JavaScript and therefore adds nothing to the gzipped SDK bundle.
 */

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of the SDK endpoint manifest. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Credentials and transport configuration for the client. */
export interface OrganizationsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** 12 digit AWS account identifier. */
export type AccountId = string;
/** Organization, root or OU identifier such as `o-abc1234567`. */
export type ResourceId = string;
/** Policy identifier such as `p-abc12345`. */
export type PolicyId = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Policy type discriminator. */
export type PolicyType =
  | "SERVICE_CONTROL_POLICY"
  | "AISERVICES_OPT_OUT_POLICY"
  | "BACKUP_POLICY"
  | "TAG_POLICY";

/** One key/value tag. */
export interface Tag {
  Key: string;
  Value: string;
}

/** A handshake party (account, email or organization). */
export interface HandshakeParty {
  Id: string;
  Type: "ACCOUNT" | "EMAIL" | "ORGANIZATION";
}

/** A policy summary as returned by the policy list operations. */
export interface PolicySummary extends JsonObject {
  Id?: PolicyId;
  Arn?: string;
  Name?: string;
  Description?: string;
  Type?: PolicyType;
  AwsManaged?: boolean;
}

/** An account that is a member of the organization. */
export interface Account extends JsonObject {
  Id?: AccountId;
  Arn?: string;
  Email?: string;
  Name?: string;
  Status?: "ACTIVE" | "SUSPENDED" | "PENDING_CLOSURE";
  JoinedMethod?: "INVITED" | "CREATED";
  JoinedTimestamp?: string;
}

/** A root of the organization tree. */
export interface Root extends JsonObject {
  Id?: string;
  Arn?: string;
  Name?: string;
  PolicyTypes?: Array<{ Type?: PolicyType; Status?: string }>;
}

/** An organizational unit. */
export interface OrganizationalUnit extends JsonObject {
  Id?: string;
  Arn?: string;
  Name?: string;
}

/** A parent reference for an account or OU. */
export interface Parent extends JsonObject {
  Id?: string;
  Type?: "ROOT" | "ORGANIZATIONAL_UNIT";
}

/** A child reference for an account or OU. */
export interface Child extends JsonObject {
  Id?: string;
  Type?: "ACCOUNT" | "ORGANIZATIONAL_UNIT";
}

/** A handshake between two accounts. */
export interface Handshake extends JsonObject {
  Id?: string;
  Arn?: string;
  Parties?: HandshakeParty[];
  State?: string;
  Action?: string;
}

/** Result of an asynchronous account creation request. */
export interface CreateAccountStatus extends JsonObject {
  Id?: string;
  AccountName?: string;
  State?: "IN_PROGRESS" | "SUCCEEDED" | "FAILED";
  AccountId?: AccountId;
  GovCloudAccountId?: AccountId;
  FailureReason?: string;
}

/** An organization record. */
export interface Organization extends JsonObject {
  Id?: string;
  Arn?: string;
  FeatureSet?: "ALL" | "CONSOLIDATED_BILLING";
  MasterAccountArn?: string;
  MasterAccountId?: AccountId;
  MasterAccountEmail?: string;
}

/** A service principal enabled for the organization. */
export interface EnabledServicePrincipal extends JsonObject {
  ServicePrincipal?: string;
  DateEnabled?: string;
}

/** A service for which an account is a delegated administrator. */
export interface DelegatedService extends JsonObject {
  ServicePrincipal?: string;
  DelegationEnabledDate?: string;
}

/** Pagination fields shared by every list request. */
export interface PageRequest extends JsonObject {
  NextToken?: NextToken;
  MaxResults?: number;
}

export interface AcceptHandshakeRequest extends JsonObject {
  HandshakeId: string;
}

export interface AttachPolicyRequest extends JsonObject {
  PolicyId: PolicyId;
  TargetId: ResourceId;
}

export interface CancelHandshakeRequest extends JsonObject {
  HandshakeId: string;
}

export interface CloseAccountRequest extends JsonObject {
  AccountId: AccountId;
}

export interface CreateAccountRequest extends JsonObject {
  Email: string;
  AccountName: string;
  RoleName?: string;
  IamUserAccessToBilling?: "ALLOW" | "DENY";
  Tags?: Tag[];
}

export interface CreateGovCloudAccountRequest extends JsonObject {
  Email: string;
  AccountName: string;
  RoleName?: string;
  IamUserAccessToBilling?: "ALLOW" | "DENY";
  Tags?: Tag[];
}

export interface CreateOrganizationRequest extends JsonObject {
  FeatureSet?: "ALL" | "CONSOLIDATED_BILLING";
}

export interface CreateOrganizationalUnitRequest extends JsonObject {
  ParentId: ResourceId;
  Name: string;
  Tags?: Tag[];
}

export interface CreatePolicyRequest extends JsonObject {
  Content: string;
  Description: string;
  Name: string;
  Type: PolicyType;
  Tags?: Tag[];
}

export interface DeclineHandshakeRequest extends JsonObject {
  HandshakeId: string;
}

export interface DeleteOrganizationalUnitRequest extends JsonObject {
  OrganizationalUnitId: ResourceId;
}

export interface DeletePolicyRequest extends JsonObject {
  PolicyId: PolicyId;
}

export interface DeregisterDelegatedAdministratorRequest extends JsonObject {
  AccountId: AccountId;
  ServicePrincipal: string;
}

export interface DescribeAccountRequest extends JsonObject {
  AccountId: AccountId;
}

export interface DescribeCreateAccountStatusRequest extends JsonObject {
  CreateAccountRequestId: string;
}

export interface DescribeEffectivePolicyRequest extends JsonObject {
  PolicyType: PolicyType;
  TargetId?: ResourceId;
}

export interface DescribeHandshakeRequest extends JsonObject {
  HandshakeId: string;
}

export interface DescribeOrganizationalUnitRequest extends JsonObject {
  OrganizationalUnitId: ResourceId;
}

export interface DescribePolicyRequest extends JsonObject {
  PolicyId: PolicyId;
}

export interface DetachPolicyRequest extends JsonObject {
  PolicyId: PolicyId;
  TargetId: ResourceId;
}

export interface DisableAWSServiceAccessRequest extends JsonObject {
  ServicePrincipal: string;
}

export interface DisablePolicyTypeRequest extends JsonObject {
  RootId: ResourceId;
  PolicyType: PolicyType;
}

export interface EnableAWSServiceAccessRequest extends JsonObject {
  ServicePrincipal: string;
}

export interface EnablePolicyTypeRequest extends JsonObject {
  RootId: ResourceId;
  PolicyType: PolicyType;
}

export interface InviteAccountToOrganizationRequest extends JsonObject {
  Target: HandshakeParty;
  Notes?: string;
  Tags?: Tag[];
}

export interface ListAccountsForParentRequest extends JsonObject {
  ParentId: ResourceId;
  NextToken?: NextToken;
  MaxResults?: number;
}

export interface ListChildrenRequest extends JsonObject {
  ParentId: ResourceId;
  ChildType: "ACCOUNT" | "ORGANIZATIONAL_UNIT";
  NextToken?: NextToken;
  MaxResults?: number;
}

export interface ListCreateAccountStatusRequest extends JsonObject {
  States?: Array<"IN_PROGRESS" | "SUCCEEDED" | "FAILED">;
  NextToken?: NextToken;
  MaxResults?: number;
}

export interface ListDelegatedAdministratorsRequest extends JsonObject {
  ServicePrincipal?: string;
  NextToken?: NextToken;
  MaxResults?: number;
}

export interface ListDelegatedServicesForAccountRequest extends JsonObject {
  AccountId: AccountId;
  NextToken?: NextToken;
  MaxResults?: number;
}

export interface ListHandshakesFilter extends JsonObject {
  ActionType?: string;
  ParentHandshakeId?: string;
}

export interface ListHandshakesForAccountRequest extends JsonObject {
  Filter?: ListHandshakesFilter;
  NextToken?: NextToken;
  MaxResults?: number;
}

export interface ListHandshakesForOrganizationRequest extends JsonObject {
  Filter?: ListHandshakesFilter;
  NextToken?: NextToken;
  MaxResults?: number;
}

export interface ListOrganizationalUnitsForParentRequest extends JsonObject {
  ParentId: ResourceId;
  NextToken?: NextToken;
  MaxResults?: number;
}

export interface ListParentsRequest extends JsonObject {
  ChildId: ResourceId;
  NextToken?: NextToken;
  MaxResults?: number;
}

export interface ListPoliciesRequest extends JsonObject {
  Filter: PolicyType;
  NextToken?: NextToken;
  MaxResults?: number;
}

export interface ListPoliciesForTargetRequest extends JsonObject {
  TargetId: ResourceId;
  Filter: PolicyType;
  NextToken?: NextToken;
  MaxResults?: number;
}

export interface ListTagsForResourceRequest extends JsonObject {
  ResourceId: ResourceId;
  NextToken?: NextToken;
}

export interface ListTargetsForPolicyRequest extends JsonObject {
  PolicyId: PolicyId;
  NextToken?: NextToken;
  MaxResults?: number;
}

export interface MoveAccountRequest extends JsonObject {
  AccountId: AccountId;
  SourceParentId: ResourceId;
  DestinationParentId: ResourceId;
}

export interface PutResourcePolicyRequest extends JsonObject {
  Content: string;
  Tags?: Tag[];
}

export interface RegisterDelegatedAdministratorRequest extends JsonObject {
  AccountId: AccountId;
  ServicePrincipal: string;
}

export interface RemoveAccountFromOrganizationRequest extends JsonObject {
  AccountId: AccountId;
}

export interface TagResourceRequest extends JsonObject {
  ResourceId: ResourceId;
  Tags: Tag[];
}

export interface UntagResourceRequest extends JsonObject {
  ResourceId: ResourceId;
  TagKeys: string[];
}

export interface UpdateOrganizationalUnitRequest extends JsonObject {
  OrganizationalUnitId: ResourceId;
  Name?: string;
}

export interface UpdatePolicyRequest extends JsonObject {
  PolicyId: PolicyId;
  Name?: string;
  Description?: string;
  Content?: string;
}

export interface AcceptHandshakeResponse extends JsonObject {
  Handshake?: Handshake;
}

export interface CancelHandshakeResponse extends JsonObject {
  Handshake?: Handshake;
}

export interface DeclineHandshakeResponse extends JsonObject {
  Handshake?: Handshake;
}

export interface CreateAccountResponse extends JsonObject {
  CreateAccountStatus?: CreateAccountStatus;
}

export interface CreateGovCloudAccountResponse extends JsonObject {
  CreateAccountStatus?: CreateAccountStatus;
}

export interface CreateOrganizationResponse extends JsonObject {
  Organization?: Organization;
}

export interface CreateOrganizationalUnitResponse extends JsonObject {
  OrganizationalUnit?: OrganizationalUnit;
}

export interface CreatePolicyResponse extends JsonObject {
  Policy?: JsonObject;
}

export interface DescribeAccountResponse extends JsonObject {
  Account?: Account;
}

export interface DescribeCreateAccountStatusResponse extends JsonObject {
  CreateAccountStatus?: CreateAccountStatus;
}

export interface DescribeEffectivePolicyResponse extends JsonObject {
  EffectivePolicy?: JsonObject;
}

export interface DescribeHandshakeResponse extends JsonObject {
  Handshake?: Handshake;
}

export interface DescribeOrganizationResponse extends JsonObject {
  Organization?: Organization;
}

export interface DescribeOrganizationalUnitResponse extends JsonObject {
  OrganizationalUnit?: OrganizationalUnit;
}

export interface DescribePolicyResponse extends JsonObject {
  Policy?: JsonObject;
}

export interface DescribeResourcePolicyResponse extends JsonObject {
  ResourcePolicy?: JsonObject;
}

export interface DisablePolicyTypeResponse extends JsonObject {
  Root?: Root;
}

export interface EnableAllFeaturesResponse extends JsonObject {
  Handshake?: Handshake;
}

export interface EnablePolicyTypeResponse extends JsonObject {
  Root?: Root;
}

export interface InviteAccountToOrganizationResponse extends JsonObject {
  Handshake?: Handshake;
}

export interface ListAWSServiceAccessForOrganizationResponse extends JsonObject {
  EnabledServicePrincipals?: EnabledServicePrincipal[];
  NextToken?: NextToken;
}

export interface ListAccountsResponse extends JsonObject {
  Accounts?: Account[];
  NextToken?: NextToken;
}

export interface ListAccountsForParentResponse extends JsonObject {
  Accounts?: Account[];
  NextToken?: NextToken;
}

export interface ListChildrenResponse extends JsonObject {
  Children?: Child[];
  NextToken?: NextToken;
}

export interface ListCreateAccountStatusResponse extends JsonObject {
  CreateAccountStatuses?: CreateAccountStatus[];
  NextToken?: NextToken;
}

export interface ListDelegatedAdministratorsResponse extends JsonObject {
  DelegatedAdministrators?: Account[];
  NextToken?: NextToken;
}

export interface ListDelegatedServicesForAccountResponse extends JsonObject {
  DelegatedServices?: DelegatedService[];
  NextToken?: NextToken;
}

export interface ListHandshakesForAccountResponse extends JsonObject {
  Handshakes?: Handshake[];
  NextToken?: NextToken;
}

export interface ListHandshakesForOrganizationResponse extends JsonObject {
  Handshakes?: Handshake[];
  NextToken?: NextToken;
}

export interface ListOrganizationalUnitsForParentResponse extends JsonObject {
  OrganizationalUnits?: OrganizationalUnit[];
  NextToken?: NextToken;
}

export interface ListParentsResponse extends JsonObject {
  Parents?: Parent[];
  NextToken?: NextToken;
}

export interface ListPoliciesResponse extends JsonObject {
  Policies?: PolicySummary[];
  NextToken?: NextToken;
}

export interface ListPoliciesForTargetResponse extends JsonObject {
  Policies?: PolicySummary[];
  NextToken?: NextToken;
}

export interface ListRootsResponse extends JsonObject {
  Roots?: Root[];
  NextToken?: NextToken;
}

export interface ListTagsForResourceResponse extends JsonObject {
  Tags?: Tag[];
  NextToken?: NextToken;
}

export interface ListTargetsForPolicyResponse extends JsonObject {
  Targets?: JsonObject[];
  NextToken?: NextToken;
}

export interface PutResourcePolicyResponse extends JsonObject {
  ResourcePolicy?: JsonObject;
}

export interface UpdateOrganizationalUnitResponse extends JsonObject {
  OrganizationalUnit?: OrganizationalUnit;
}

export interface UpdatePolicyResponse extends JsonObject {
  Policy?: JsonObject;
}

export type EmptyResponse = JsonObject;
