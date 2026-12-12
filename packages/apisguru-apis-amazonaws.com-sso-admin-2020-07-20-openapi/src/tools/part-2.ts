/**
 * MCP tool rows, part 2: permission-set operations.
 */
import { z } from "zod";
import {
  accountIdSchema,
  customerManagedPolicyReferenceSchema,
  durationSchema,
  inlinePolicySchema,
  instanceScopedShape,
  managedPolicyArnSchema,
  paginationShape,
  permissionSetDescriptionSchema,
  permissionSetNameSchema,
  permissionSetScopedShape,
  permissionsBoundarySchema,
  principalIdSchema,
  principalTypeSchema,
  provisionTargetTypeSchema,
  provisioningStatusSchema,
  relayStateSchema,
  tagListSchema,
  targetTypeSchema,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-sso-admin-2020-07-20-openapi/sso-admin-schema";
import type { ToolSpec } from "@factory/core/kits/apisguru-apis-amazonaws.com-sso-admin-2020-07-20-openapi/sso-admin-mcp";

export const TOOL_ROWS_2: readonly ToolSpec[] = [
  {
    name: "AttachCustomerManagedPolicyReferenceToPermissionSet",
    description: "Attaches the specified customer managed policy to a permission set.",
    inputSchema: z.object({
      ...permissionSetScopedShape,
      CustomerManagedPolicyReference: customerManagedPolicyReferenceSchema,
    }),
  },
  {
    name: "AttachManagedPolicyToPermissionSet",
    description:
      "Attaches an AWS managed policy ARN to a permission set; call ProvisionPermissionSet afterwards to push the change to assigned accounts.",
    inputSchema: z.object({
      ...permissionSetScopedShape,
      ManagedPolicyArn: managedPolicyArnSchema,
    }),
  },
  {
    name: "CreateAccountAssignment",
    description:
      "Assigns access to a principal for an AWS account using a permission set, then poll DescribeAccountAssignmentCreationStatus.",
    inputSchema: z.object({
      ...permissionSetScopedShape,
      TargetId: accountIdSchema,
      TargetType: targetTypeSchema,
      PrincipalType: principalTypeSchema,
      PrincipalId: principalIdSchema,
    }),
  },
  {
    name: "CreatePermissionSet",
    description: "Creates a permission set inside the specified IAM Identity Center instance.",
    inputSchema: z.object({
      ...instanceScopedShape,
      Name: permissionSetNameSchema,
      Description: permissionSetDescriptionSchema.optional(),
      SessionDuration: durationSchema.optional(),
      RelayState: relayStateSchema.optional(),
      Tags: tagListSchema.optional(),
    }),
  },
  {
    name: "DeleteAccountAssignment",
    description:
      "Deletes a principal's access from an AWS account using a permission set, then poll the deletion status.",
    inputSchema: z.object({
      ...permissionSetScopedShape,
      TargetId: accountIdSchema,
      TargetType: targetTypeSchema,
      PrincipalType: principalTypeSchema,
      PrincipalId: principalIdSchema,
    }),
  },
  {
    name: "DeleteInlinePolicyFromPermissionSet",
    description: "Deletes the inline policy from a permission set.",
    inputSchema: z.object({ ...permissionSetScopedShape }),
  },
  {
    name: "DeletePermissionSet",
    description: "Deletes the specified permission set.",
    inputSchema: z.object({ ...permissionSetScopedShape }),
  },
  {
    name: "DeletePermissionsBoundaryFromPermissionSet",
    description: "Deletes the permissions boundary from a permission set.",
    inputSchema: z.object({ ...permissionSetScopedShape }),
  },
  {
    name: "DetachCustomerManagedPolicyReferenceFromPermissionSet",
    description: "Detaches the specified customer managed policy from a permission set.",
    inputSchema: z.object({
      ...permissionSetScopedShape,
      CustomerManagedPolicyReference: customerManagedPolicyReferenceSchema,
    }),
  },
  {
    name: "DetachManagedPolicyFromPermissionSet",
    description: "Detaches the attached AWS managed policy ARN from a permission set.",
    inputSchema: z.object({
      ...permissionSetScopedShape,
      ManagedPolicyArn: managedPolicyArnSchema,
    }),
  },
  {
    name: "GetInlinePolicyForPermissionSet",
    description: "Obtains the inline policy assigned to a permission set.",
    inputSchema: z.object({ ...permissionSetScopedShape }),
  },
  {
    name: "GetPermissionsBoundaryForPermissionSet",
    description: "Obtains the permissions boundary for a permission set.",
    inputSchema: z.object({ ...permissionSetScopedShape }),
  },
  {
    name: "ListAccountAssignments",
    description: "Lists the assignees of an AWS account with the specified permission set.",
    inputSchema: z.object({
      ...permissionSetScopedShape,
      AccountId: accountIdSchema,
      ...paginationShape,
    }),
  },
  {
    name: "ListAccountsForProvisionedPermissionSet",
    description: "Lists every AWS account where the specified permission set is provisioned.",
    inputSchema: z.object({
      ...permissionSetScopedShape,
      ProvisioningStatus: provisioningStatusSchema.optional(),
      ...paginationShape,
    }),
  },
  {
    name: "ListCustomerManagedPolicyReferencesInPermissionSet",
    description: "Lists every customer managed policy attached to a permission set.",
    inputSchema: z.object({
      ...permissionSetScopedShape,
      ...paginationShape,
    }),
  },
  {
    name: "ListManagedPoliciesInPermissionSet",
    description: "Lists the AWS managed policies attached to a permission set.",
    inputSchema: z.object({
      ...permissionSetScopedShape,
      ...paginationShape,
    }),
  },
  {
    name: "ProvisionPermissionSet",
    description: "Provisions a permission set to the specified target accounts.",
    inputSchema: z.object({
      ...permissionSetScopedShape,
      TargetId: accountIdSchema.optional(),
      TargetType: provisionTargetTypeSchema,
    }),
  },
  {
    name: "PutInlinePolicyToPermissionSet",
    description:
      "Attaches an inline policy to a permission set; call ProvisionPermissionSet afterwards to apply it to assigned accounts.",
    inputSchema: z.object({
      ...permissionSetScopedShape,
      InlinePolicy: inlinePolicySchema,
    }),
  },
  {
    name: "PutPermissionsBoundaryToPermissionSet",
    description: "Attaches a managed or customer managed policy as the permission set's boundary.",
    inputSchema: z.object({
      ...permissionSetScopedShape,
      PermissionsBoundary: permissionsBoundarySchema,
    }),
  },
  {
    name: "UpdatePermissionSet",
    description:
      "Updates an existing permission set's description, session duration or relay state.",
    inputSchema: z.object({
      ...permissionSetScopedShape,
      Description: permissionSetDescriptionSchema.optional(),
      SessionDuration: durationSchema.optional(),
      RelayState: relayStateSchema.optional(),
    }),
  },
];
