/**
 * Operation manifest, per-operation request/response shapes and the typed
 * method surface of the SSO Admin SDK. Every operation is a JSON `POST` to the
 * service root selected by the `X-Amz-Target` header, so the runtime table is a
 * flat list of operation ids and everything else is erased at compile time.
 */
import type {
  AccountAssignmentList,
  AccountAssignmentOperationStatus,
  AccountAssignmentOperationStatusList,
  AccountId,
  AccountList,
  AttachedManagedPolicyList,
  CustomerManagedPolicyReference,
  CustomerManagedPolicyReferenceList,
  Duration,
  EmptyResponse,
  InstanceAccessControlAttributeConfiguration,
  InstanceAccessControlAttributeConfigurationStatus,
  InstanceArn,
  InstanceList,
  ManagedPolicyArn,
  MaxResults,
  OperationStatusFilter,
  PermissionSet,
  PermissionSetArn,
  PermissionSetDescription,
  PermissionSetList,
  PermissionSetName,
  PermissionSetPolicyDocument,
  PermissionSetProvisioningStatus,
  PermissionSetProvisioningStatusList,
  PermissionsBoundary,
  PrincipalId,
  PrincipalType,
  ProvisionTargetType,
  ProvisioningStatus,
  RelayState,
  RequestOptions,
  TagKeyList,
  TagList,
  TaggableResourceArn,
  TargetId,
  TargetType,
  Token,
  UUId,
} from "./types";

/** Every operation id defined by the SSO Admin API. */
export const OPERATION_IDS = [
  "AttachCustomerManagedPolicyReferenceToPermissionSet",
  "AttachManagedPolicyToPermissionSet",
  "CreateAccountAssignment",
  "CreateInstanceAccessControlAttributeConfiguration",
  "CreatePermissionSet",
  "DeleteAccountAssignment",
  "DeleteInlinePolicyFromPermissionSet",
  "DeleteInstanceAccessControlAttributeConfiguration",
  "DeletePermissionSet",
  "DeletePermissionsBoundaryFromPermissionSet",
  "DescribeAccountAssignmentCreationStatus",
  "DescribeAccountAssignmentDeletionStatus",
  "DescribeInstanceAccessControlAttributeConfiguration",
  "DescribePermissionSet",
  "DescribePermissionSetProvisioningStatus",
  "DetachCustomerManagedPolicyReferenceFromPermissionSet",
  "DetachManagedPolicyFromPermissionSet",
  "GetInlinePolicyForPermissionSet",
  "GetPermissionsBoundaryForPermissionSet",
  "ListAccountAssignmentCreationStatus",
  "ListAccountAssignmentDeletionStatus",
  "ListAccountAssignments",
  "ListAccountsForProvisionedPermissionSet",
  "ListCustomerManagedPolicyReferencesInPermissionSet",
  "ListInstances",
  "ListManagedPoliciesInPermissionSet",
  "ListPermissionSetProvisioningStatus",
  "ListPermissionSets",
  "ListPermissionSetsProvisionedToAccount",
  "ListTagsForResource",
  "ProvisionPermissionSet",
  "PutInlinePolicyToPermissionSet",
  "PutPermissionsBoundaryToPermissionSet",
  "TagResource",
  "UntagResource",
  "UpdateInstanceAccessControlAttributeConfiguration",
  "UpdatePermissionSet",
] as const;

/** Union of the operation ids exposed by this SDK. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Common pagination input fields. */
interface PagedInput {
  MaxResults?: MaxResults;
  NextToken?: Token;
}

/** Inputs scoped to one IAM Identity Center instance. */
interface InstanceScoped {
  InstanceArn: InstanceArn;
}

/** Inputs scoped to one permission set of an instance. */
interface PermissionSetScoped extends InstanceScoped {
  PermissionSetArn: PermissionSetArn;
}

/** Responses that may carry the next page token. */
interface PagedOutput {
  NextToken?: Token;
}

export interface AttachCustomerManagedPolicyReferenceToPermissionSetRequest
  extends PermissionSetScoped {
  CustomerManagedPolicyReference: CustomerManagedPolicyReference;
}
export type AttachCustomerManagedPolicyReferenceToPermissionSetResponse = EmptyResponse;

export interface AttachManagedPolicyToPermissionSetRequest extends PermissionSetScoped {
  ManagedPolicyArn: ManagedPolicyArn;
}
export type AttachManagedPolicyToPermissionSetResponse = EmptyResponse;

export interface CreateAccountAssignmentRequest extends PermissionSetScoped {
  TargetId: TargetId;
  TargetType: TargetType;
  PrincipalType: PrincipalType;
  PrincipalId: PrincipalId;
}
export interface CreateAccountAssignmentResponse {
  AccountAssignmentCreationStatus?: AccountAssignmentOperationStatus;
}

export interface CreateInstanceAccessControlAttributeConfigurationRequest extends InstanceScoped {
  InstanceAccessControlAttributeConfiguration: InstanceAccessControlAttributeConfiguration;
}
export type CreateInstanceAccessControlAttributeConfigurationResponse = EmptyResponse;

export interface CreatePermissionSetRequest extends InstanceScoped {
  Name: PermissionSetName;
  Description?: PermissionSetDescription;
  SessionDuration?: Duration;
  RelayState?: RelayState;
  Tags?: TagList;
}
export interface CreatePermissionSetResponse {
  PermissionSet?: PermissionSet;
}

export type DeleteAccountAssignmentRequest = CreateAccountAssignmentRequest;
export interface DeleteAccountAssignmentResponse {
  AccountAssignmentDeletionStatus?: AccountAssignmentOperationStatus;
}

export type DeleteInlinePolicyFromPermissionSetRequest = PermissionSetScoped;
export type DeleteInlinePolicyFromPermissionSetResponse = EmptyResponse;

export type DeleteInstanceAccessControlAttributeConfigurationRequest = InstanceScoped;
export type DeleteInstanceAccessControlAttributeConfigurationResponse = EmptyResponse;

export type DeletePermissionSetRequest = PermissionSetScoped;
export type DeletePermissionSetResponse = EmptyResponse;

export type DeletePermissionsBoundaryFromPermissionSetRequest = PermissionSetScoped;
export type DeletePermissionsBoundaryFromPermissionSetResponse = EmptyResponse;

export interface DescribeAccountAssignmentCreationStatusRequest extends InstanceScoped {
  AccountAssignmentCreationRequestId: UUId;
}
export interface DescribeAccountAssignmentCreationStatusResponse {
  AccountAssignmentCreationStatus?: AccountAssignmentOperationStatus;
}

export interface DescribeAccountAssignmentDeletionStatusRequest extends InstanceScoped {
  AccountAssignmentDeletionRequestId: UUId;
}
export interface DescribeAccountAssignmentDeletionStatusResponse {
  AccountAssignmentDeletionStatus?: AccountAssignmentOperationStatus;
}

export type DescribeInstanceAccessControlAttributeConfigurationRequest = InstanceScoped;
export interface DescribeInstanceAccessControlAttributeConfigurationResponse {
  Status?: InstanceAccessControlAttributeConfigurationStatus;
  StatusReason?: string;
  InstanceAccessControlAttributeConfiguration?: InstanceAccessControlAttributeConfiguration;
}

export type DescribePermissionSetRequest = PermissionSetScoped;
export interface DescribePermissionSetResponse {
  PermissionSet?: PermissionSet;
}

export interface DescribePermissionSetProvisioningStatusRequest extends InstanceScoped {
  ProvisionPermissionSetRequestId: UUId;
}
export interface DescribePermissionSetProvisioningStatusResponse {
  PermissionSetProvisioningStatus?: PermissionSetProvisioningStatus;
}

export interface DetachCustomerManagedPolicyReferenceFromPermissionSetRequest
  extends PermissionSetScoped {
  CustomerManagedPolicyReference: CustomerManagedPolicyReference;
}
export type DetachCustomerManagedPolicyReferenceFromPermissionSetResponse = EmptyResponse;

export interface DetachManagedPolicyFromPermissionSetRequest extends PermissionSetScoped {
  ManagedPolicyArn: ManagedPolicyArn;
}
export type DetachManagedPolicyFromPermissionSetResponse = EmptyResponse;

export type GetInlinePolicyForPermissionSetRequest = PermissionSetScoped;
export interface GetInlinePolicyForPermissionSetResponse {
  InlinePolicy?: PermissionSetPolicyDocument;
}

export type GetPermissionsBoundaryForPermissionSetRequest = PermissionSetScoped;
export interface GetPermissionsBoundaryForPermissionSetResponse {
  PermissionsBoundary?: PermissionsBoundary;
}

export interface ListAccountAssignmentCreationStatusRequest extends InstanceScoped, PagedInput {
  Filter?: OperationStatusFilter;
}
export interface ListAccountAssignmentCreationStatusResponse extends PagedOutput {
  AccountAssignmentsCreationStatus?: AccountAssignmentOperationStatusList;
}

export interface ListAccountAssignmentDeletionStatusRequest extends InstanceScoped, PagedInput {
  Filter?: OperationStatusFilter;
}
export interface ListAccountAssignmentDeletionStatusResponse extends PagedOutput {
  AccountAssignmentsDeletionStatus?: AccountAssignmentOperationStatusList;
}

export interface ListAccountAssignmentsRequest extends PermissionSetScoped, PagedInput {
  AccountId: AccountId;
}
export interface ListAccountAssignmentsResponse extends PagedOutput {
  AccountAssignments?: AccountAssignmentList;
}

export interface ListAccountsForProvisionedPermissionSetRequest
  extends PermissionSetScoped,
    PagedInput {
  ProvisioningStatus?: ProvisioningStatus;
}
export interface ListAccountsForProvisionedPermissionSetResponse extends PagedOutput {
  AccountIds?: AccountList;
}

export interface ListCustomerManagedPolicyReferencesInPermissionSetRequest
  extends PermissionSetScoped,
    PagedInput {}
export interface ListCustomerManagedPolicyReferencesInPermissionSetResponse extends PagedOutput {
  CustomerManagedPolicyReferences?: CustomerManagedPolicyReferenceList;
}

export type ListInstancesRequest = PagedInput;
export interface ListInstancesResponse extends PagedOutput {
  Instances?: InstanceList;
}

export interface ListManagedPoliciesInPermissionSetRequest extends PermissionSetScoped, PagedInput {}
export interface ListManagedPoliciesInPermissionSetResponse extends PagedOutput {
  AttachedManagedPolicies?: AttachedManagedPolicyList;
}

export interface ListPermissionSetProvisioningStatusRequest extends InstanceScoped, PagedInput {
  Filter?: OperationStatusFilter;
}
export interface ListPermissionSetProvisioningStatusResponse extends PagedOutput {
  PermissionSetsProvisioningStatus?: PermissionSetProvisioningStatusList;
}

export interface ListPermissionSetsRequest extends InstanceScoped, PagedInput {}
export interface ListPermissionSetsResponse extends PagedOutput {
  PermissionSets?: PermissionSetList;
}

export interface ListPermissionSetsProvisionedToAccountRequest extends InstanceScoped, PagedInput {
  AccountId: AccountId;
  ProvisioningStatus?: ProvisioningStatus;
}
export interface ListPermissionSetsProvisionedToAccountResponse extends PagedOutput {
  PermissionSets?: PermissionSetList;
}

export interface ListTagsForResourceRequest extends InstanceScoped {
  ResourceArn: TaggableResourceArn;
  NextToken?: Token;
}
export interface ListTagsForResourceResponse extends PagedOutput {
  Tags?: TagList;
}

export interface ProvisionPermissionSetRequest extends PermissionSetScoped {
  TargetId?: TargetId;
  TargetType: ProvisionTargetType;
}
export interface ProvisionPermissionSetResponse {
  PermissionSetProvisioningStatus?: PermissionSetProvisioningStatus;
}

export interface PutInlinePolicyToPermissionSetRequest extends PermissionSetScoped {
  InlinePolicy: PermissionSetPolicyDocument;
}
export type PutInlinePolicyToPermissionSetResponse = EmptyResponse;

export interface PutPermissionsBoundaryToPermissionSetRequest extends PermissionSetScoped {
  PermissionsBoundary: PermissionsBoundary;
}
export type PutPermissionsBoundaryToPermissionSetResponse = EmptyResponse;

export interface TagResourceRequest extends InstanceScoped {
  ResourceArn: TaggableResourceArn;
  Tags: TagList;
}
export type TagResourceResponse = EmptyResponse;

export interface UntagResourceRequest extends InstanceScoped {
  ResourceArn: TaggableResourceArn;
  TagKeys: TagKeyList;
}
export type UntagResourceResponse = EmptyResponse;

export interface UpdateInstanceAccessControlAttributeConfigurationRequest extends InstanceScoped {
  InstanceAccessControlAttributeConfiguration: InstanceAccessControlAttributeConfiguration;
}
export type UpdateInstanceAccessControlAttributeConfigurationResponse = EmptyResponse;

export interface UpdatePermissionSetRequest extends PermissionSetScoped {
  Description?: PermissionSetDescription;
  SessionDuration?: Duration;
  RelayState?: RelayState;
}
export type UpdatePermissionSetResponse = EmptyResponse;

/** Request/response pair for every operation, keyed by operation id. */
export interface OperationTypes {
  AttachCustomerManagedPolicyReferenceToPermissionSet: [
    AttachCustomerManagedPolicyReferenceToPermissionSetRequest,
    AttachCustomerManagedPolicyReferenceToPermissionSetResponse,
  ];
  AttachManagedPolicyToPermissionSet: [
    AttachManagedPolicyToPermissionSetRequest,
    AttachManagedPolicyToPermissionSetResponse,
  ];
  CreateAccountAssignment: [CreateAccountAssignmentRequest, CreateAccountAssignmentResponse];
  CreateInstanceAccessControlAttributeConfiguration: [
    CreateInstanceAccessControlAttributeConfigurationRequest,
    CreateInstanceAccessControlAttributeConfigurationResponse,
  ];
  CreatePermissionSet: [CreatePermissionSetRequest, CreatePermissionSetResponse];
  DeleteAccountAssignment: [DeleteAccountAssignmentRequest, DeleteAccountAssignmentResponse];
  DeleteInlinePolicyFromPermissionSet: [
    DeleteInlinePolicyFromPermissionSetRequest,
    DeleteInlinePolicyFromPermissionSetResponse,
  ];
  DeleteInstanceAccessControlAttributeConfiguration: [
    DeleteInstanceAccessControlAttributeConfigurationRequest,
    DeleteInstanceAccessControlAttributeConfigurationResponse,
  ];
  DeletePermissionSet: [DeletePermissionSetRequest, DeletePermissionSetResponse];
  DeletePermissionsBoundaryFromPermissionSet: [
    DeletePermissionsBoundaryFromPermissionSetRequest,
    DeletePermissionsBoundaryFromPermissionSetResponse,
  ];
  DescribeAccountAssignmentCreationStatus: [
    DescribeAccountAssignmentCreationStatusRequest,
    DescribeAccountAssignmentCreationStatusResponse,
  ];
  DescribeAccountAssignmentDeletionStatus: [
    DescribeAccountAssignmentDeletionStatusRequest,
    DescribeAccountAssignmentDeletionStatusResponse,
  ];
  DescribeInstanceAccessControlAttributeConfiguration: [
    DescribeInstanceAccessControlAttributeConfigurationRequest,
    DescribeInstanceAccessControlAttributeConfigurationResponse,
  ];
  DescribePermissionSet: [DescribePermissionSetRequest, DescribePermissionSetResponse];
  DescribePermissionSetProvisioningStatus: [
    DescribePermissionSetProvisioningStatusRequest,
    DescribePermissionSetProvisioningStatusResponse,
  ];
  DetachCustomerManagedPolicyReferenceFromPermissionSet: [
    DetachCustomerManagedPolicyReferenceFromPermissionSetRequest,
    DetachCustomerManagedPolicyReferenceFromPermissionSetResponse,
  ];
  DetachManagedPolicyFromPermissionSet: [
    DetachManagedPolicyFromPermissionSetRequest,
    DetachManagedPolicyFromPermissionSetResponse,
  ];
  GetInlinePolicyForPermissionSet: [
    GetInlinePolicyForPermissionSetRequest,
    GetInlinePolicyForPermissionSetResponse,
  ];
  GetPermissionsBoundaryForPermissionSet: [
    GetPermissionsBoundaryForPermissionSetRequest,
    GetPermissionsBoundaryForPermissionSetResponse,
  ];
  ListAccountAssignmentCreationStatus: [
    ListAccountAssignmentCreationStatusRequest,
    ListAccountAssignmentCreationStatusResponse,
  ];
  ListAccountAssignmentDeletionStatus: [
    ListAccountAssignmentDeletionStatusRequest,
    ListAccountAssignmentDeletionStatusResponse,
  ];
  ListAccountAssignments: [ListAccountAssignmentsRequest, ListAccountAssignmentsResponse];
  ListAccountsForProvisionedPermissionSet: [
    ListAccountsForProvisionedPermissionSetRequest,
    ListAccountsForProvisionedPermissionSetResponse,
  ];
  ListCustomerManagedPolicyReferencesInPermissionSet: [
    ListCustomerManagedPolicyReferencesInPermissionSetRequest,
    ListCustomerManagedPolicyReferencesInPermissionSetResponse,
  ];
  ListInstances: [ListInstancesRequest, ListInstancesResponse];
  ListManagedPoliciesInPermissionSet: [
    ListManagedPoliciesInPermissionSetRequest,
    ListManagedPoliciesInPermissionSetResponse,
  ];
  ListPermissionSetProvisioningStatus: [
    ListPermissionSetProvisioningStatusRequest,
    ListPermissionSetProvisioningStatusResponse,
  ];
  ListPermissionSets: [ListPermissionSetsRequest, ListPermissionSetsResponse];
  ListPermissionSetsProvisionedToAccount: [
    ListPermissionSetsProvisionedToAccountRequest,
    ListPermissionSetsProvisionedToAccountResponse,
  ];
  ListTagsForResource: [ListTagsForResourceRequest, ListTagsForResourceResponse];
  ProvisionPermissionSet: [ProvisionPermissionSetRequest, ProvisionPermissionSetResponse];
  PutInlinePolicyToPermissionSet: [
    PutInlinePolicyToPermissionSetRequest,
    PutInlinePolicyToPermissionSetResponse,
  ];
  PutPermissionsBoundaryToPermissionSet: [
    PutPermissionsBoundaryToPermissionSetRequest,
    PutPermissionsBoundaryToPermissionSetResponse,
  ];
  TagResource: [TagResourceRequest, TagResourceResponse];
  UntagResource: [UntagResourceRequest, UntagResourceResponse];
  UpdateInstanceAccessControlAttributeConfiguration: [
    UpdateInstanceAccessControlAttributeConfigurationRequest,
    UpdateInstanceAccessControlAttributeConfigurationResponse,
  ];
  UpdatePermissionSet: [UpdatePermissionSetRequest, UpdatePermissionSetResponse];
}

/** Argument tuple of one generated SDK method. */
type MethodArgs<Id extends OperationId> = Id extends "ListInstances"
  ? [input?: ListInstancesRequest, options?: RequestOptions]
  : [input: OperationTypes[Id][0], options?: RequestOptions];

/** Typed method surface of the client, one method per operation. */
export type SsoAdminMethods = {
  [Id in OperationId as Uncapitalize<Id>]: (
    ...args: MethodArgs<Id>
  ) => Promise<OperationTypes[Id][1]>;
};
