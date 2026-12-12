/**
 * Operation manifest of the SSO Admin SDK and its typed method surface.
 *
 * Every operation is a JSON `POST` to the service root selected by the
 * `X-Amz-Target` header, so the runtime table is a flat list of operation ids
 * and the request/response shapes are erased at compile time.
 */
import type { JsonObject } from "./reexports";
import type { SsoAdminInput, SsoAdminRequestOptions, SsoAdminResponse } from "./types";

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

/** Operation ids whose request may carry a page token. */
export const PAGINATED: ReadonlySet<OperationId> = new Set<OperationId>(
  OPERATION_IDS.filter((id) => id.startsWith("List"))
);

/** Typed method surface of the client, one method per operation. */
export type SsoAdminMethods = {
  [Id in OperationId as Uncapitalize<Id>]: (
    input?: SsoAdminInput | JsonObject,
    options?: SsoAdminRequestOptions
  ) => Promise<SsoAdminResponse>;
};

/** Argument tuple of one generated SDK method. */
export type MethodArgs<Id extends OperationId> = Parameters<SsoAdminMethods[Uncapitalize<Id>]>;
