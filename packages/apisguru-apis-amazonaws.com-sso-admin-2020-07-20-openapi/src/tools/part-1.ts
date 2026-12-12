/**
 * MCP tool rows, part 1: instance-scoped, ABAC and tagging operations.
 */
import { z } from "zod";
import {
  accessControlAttributeConfigurationSchema,
  accountIdSchema,
  instanceScopedShape,
  maxResultsSchema,
  operationStatusFilterSchema,
  paginationShape,
  permissionSetScopedShape,
  requestIdSchema,
  tagKeyListSchema,
  tagListSchema,
  taggableResourceArnSchema,
  tokenSchema,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-sso-admin-2020-07-20-openapi/sso-admin-schema";
import type { ToolSpec } from "@factory/core/kits/apisguru-apis-amazonaws.com-sso-admin-2020-07-20-openapi/sso-admin-mcp";

export const TOOL_ROWS_1: readonly ToolSpec[] = [
  {
    name: "CreateInstanceAccessControlAttributeConfiguration",
    description:
      "Enables attribute-based access control for the instance and configures its attribute mappings.",
    inputSchema: z.object({
      ...instanceScopedShape,
      InstanceAccessControlAttributeConfiguration: accessControlAttributeConfigurationSchema,
    }),
  },
  {
    name: "DeleteInstanceAccessControlAttributeConfiguration",
    description:
      "Disables attribute-based access control for the instance and deletes every configured mapping.",
    inputSchema: z.object({ ...instanceScopedShape }),
  },
  {
    name: "DescribeInstanceAccessControlAttributeConfiguration",
    description:
      "Returns the identity store attributes configured for attribute-based access control.",
    inputSchema: z.object({ ...instanceScopedShape }),
  },
  {
    name: "UpdateInstanceAccessControlAttributeConfiguration",
    description: "Updates the identity store attributes used for attribute-based access control.",
    inputSchema: z.object({
      ...instanceScopedShape,
      InstanceAccessControlAttributeConfiguration: accessControlAttributeConfigurationSchema,
    }),
  },
  {
    name: "DescribeAccountAssignmentCreationStatus",
    description: "Describes the status of an account assignment creation request.",
    inputSchema: z.object({
      ...instanceScopedShape,
      AccountAssignmentCreationRequestId: requestIdSchema,
    }),
  },
  {
    name: "DescribeAccountAssignmentDeletionStatus",
    description: "Describes the status of an account assignment deletion request.",
    inputSchema: z.object({
      ...instanceScopedShape,
      AccountAssignmentDeletionRequestId: requestIdSchema,
    }),
  },
  {
    name: "DescribePermissionSetProvisioningStatus",
    description: "Describes the status of a permission set provisioning request.",
    inputSchema: z.object({
      ...instanceScopedShape,
      ProvisionPermissionSetRequestId: requestIdSchema,
    }),
  },
  {
    name: "ListAccountAssignmentCreationStatus",
    description: "Lists the account assignment creation requests for an instance, in pages.",
    inputSchema: z.object({
      ...instanceScopedShape,
      ...paginationShape,
      Filter: operationStatusFilterSchema.optional(),
    }),
  },
  {
    name: "ListAccountAssignmentDeletionStatus",
    description: "Lists the account assignment deletion requests for an instance, in pages.",
    inputSchema: z.object({
      ...instanceScopedShape,
      ...paginationShape,
      Filter: operationStatusFilterSchema.optional(),
    }),
  },
  {
    name: "ListPermissionSetProvisioningStatus",
    description: "Lists the permission set provisioning requests for an instance, in pages.",
    inputSchema: z.object({
      ...instanceScopedShape,
      ...paginationShape,
      Filter: operationStatusFilterSchema.optional(),
    }),
  },
  {
    name: "ListPermissionSets",
    description: "Lists the permission sets in an IAM Identity Center instance.",
    inputSchema: z.object({
      ...instanceScopedShape,
      NextToken: tokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
  },
  {
    name: "ListPermissionSetsProvisionedToAccount",
    description: "Lists every permission set provisioned to an AWS account.",
    inputSchema: z.object({
      ...instanceScopedShape,
      AccountId: accountIdSchema,
      ProvisioningStatus: z
        .enum(["LATEST_PERMISSION_SET_PROVISIONED", "LATEST_PERMISSION_SET_NOT_PROVISIONED"])
        .optional(),
      ...paginationShape,
    }),
  },
  {
    name: "ListTagsForResource",
    description: "Lists the tags attached to a resource.",
    inputSchema: z.object({
      ...instanceScopedShape,
      ResourceArn: taggableResourceArnSchema,
      NextToken: tokenSchema.optional(),
    }),
  },
  {
    name: "TagResource",
    description: "Associates a set of tags with a resource.",
    inputSchema: z.object({
      ...instanceScopedShape,
      ResourceArn: taggableResourceArnSchema,
      Tags: tagListSchema,
    }),
  },
  {
    name: "UntagResource",
    description: "Disassociates a set of tags from a resource.",
    inputSchema: z.object({
      ...instanceScopedShape,
      ResourceArn: taggableResourceArnSchema,
      TagKeys: tagKeyListSchema,
    }),
  },
  {
    name: "ListInstances",
    description: "Lists the IAM Identity Center instances the caller has access to.",
    inputSchema: z.object({ ...paginationShape }),
  },
  {
    name: "DescribePermissionSet",
    description: "Gets the details of a permission set.",
    inputSchema: z.object({ ...permissionSetScopedShape }),
  },
];
