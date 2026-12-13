---
name: apisguru-apis-amazonaws-com-sso-admin-2020-07-20-openapi
description: Call the AWS Single Sign-On Admin API (version 2020-07-20, 37 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-sso-admin-2020-07-20-openapi. Use when a task mentions AWS Single Sign-On Admin or operations such as AttachCustomerManagedPolicyReferenceToPermissionSet, AttachManagedPolicyToPermissionSet, CreateAccountAssignment.
---

# AWS Single Sign-On Admin

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Single Sign-On Admin API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-sso-admin-2020-07-20-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-sso-admin-2020-07-20-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://sso.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 37 shown)

- `AttachCustomerManagedPolicyReferenceToPermissionSet` — `POST /#X-Amz-Target=SWBExternalService.AttachCustomerManagedPolicyReferenceToPermissionSet`: Attaches the specified customer managed policy to the specified PermissionSet .
- `AttachManagedPolicyToPermissionSet` — `POST /#X-Amz-Target=SWBExternalService.AttachManagedPolicyToPermissionSet`: Attaches an AWS managed policy ARN to a permission set.
- `CreateAccountAssignment` — `POST /#X-Amz-Target=SWBExternalService.CreateAccountAssignment`: Assigns access to a principal for a specified AWS account using a specified permission set.
- `CreateInstanceAccessControlAttributeConfiguration` — `POST /#X-Amz-Target=SWBExternalService.CreateInstanceAccessControlAttributeConfiguration`: Enables the attributes-based access control (ABAC) feature for the specified IAM Identity Center…
- `CreatePermissionSet` — `POST /#X-Amz-Target=SWBExternalService.CreatePermissionSet`: Creates a permission set within a specified IAM Identity Center instance.
- `DeleteAccountAssignment` — `POST /#X-Amz-Target=SWBExternalService.DeleteAccountAssignment`: Deletes a principal's access from a specified AWS account using a specified permission set.
- `DeleteInlinePolicyFromPermissionSet` — `POST /#X-Amz-Target=SWBExternalService.DeleteInlinePolicyFromPermissionSet`: Deletes the inline policy from a specified permission set.
- `DeleteInstanceAccessControlAttributeConfiguration` — `POST /#X-Amz-Target=SWBExternalService.DeleteInstanceAccessControlAttributeConfiguration`: Disables the attributes-based access control (ABAC) feature for the specified IAM Identity Center…
- `DeletePermissionSet` — `POST /#X-Amz-Target=SWBExternalService.DeletePermissionSet`: Deletes the specified permission set.
- `DeletePermissionsBoundaryFromPermissionSet` — `POST /#X-Amz-Target=SWBExternalService.DeletePermissionsBoundaryFromPermissionSet`: Deletes the permissions boundary from a specified PermissionSet .
- `DescribeAccountAssignmentCreationStatus` — `POST /#X-Amz-Target=SWBExternalService.DescribeAccountAssignmentCreationStatus`: Describes the status of the assignment creation request.
- `DescribeAccountAssignmentDeletionStatus` — `POST /#X-Amz-Target=SWBExternalService.DescribeAccountAssignmentDeletionStatus`: Describes the status of the assignment deletion request.
- `DescribeInstanceAccessControlAttributeConfiguration` — `POST /#X-Amz-Target=SWBExternalService.DescribeInstanceAccessControlAttributeConfiguration`: Returns the list of IAM Identity Center identity store attributes that have been configured to…
- `DescribePermissionSet` — `POST /#X-Amz-Target=SWBExternalService.DescribePermissionSet`: Gets the details of the permission set.
- `DescribePermissionSetProvisioningStatus` — `POST /#X-Amz-Target=SWBExternalService.DescribePermissionSetProvisioningStatus`: Describes the status for the given permission set provisioning request.
- `DetachCustomerManagedPolicyReferenceFromPermissionSet` — `POST /#X-Amz-Target=SWBExternalService.DetachCustomerManagedPolicyReferenceFromPermissionSet`: Detaches the specified customer managed policy from the specified PermissionSet .
- `DetachManagedPolicyFromPermissionSet` — `POST /#X-Amz-Target=SWBExternalService.DetachManagedPolicyFromPermissionSet`: Detaches the attached AWS managed policy ARN from the specified permission set.
- `GetInlinePolicyForPermissionSet` — `POST /#X-Amz-Target=SWBExternalService.GetInlinePolicyForPermissionSet`: Obtains the inline policy assigned to the permission set.
- `GetPermissionsBoundaryForPermissionSet` — `POST /#X-Amz-Target=SWBExternalService.GetPermissionsBoundaryForPermissionSet`: Obtains the permissions boundary for a specified PermissionSet .
- `ListAccountAssignmentCreationStatus` — `POST /#X-Amz-Target=SWBExternalService.ListAccountAssignmentCreationStatus`: Lists the status of the AWS account assignment creation requests for a specified IAM Identity…
- `ListAccountAssignmentDeletionStatus` — `POST /#X-Amz-Target=SWBExternalService.ListAccountAssignmentDeletionStatus`: Lists the status of the AWS account assignment deletion requests for a specified IAM Identity…
- `ListAccountAssignments` — `POST /#X-Amz-Target=SWBExternalService.ListAccountAssignments`: Lists the assignee of the specified AWS account with the specified permission set.
- `ListAccountsForProvisionedPermissionSet` — `POST /#X-Amz-Target=SWBExternalService.ListAccountsForProvisionedPermissionSet`: Lists all the AWS accounts where the specified permission set is provisioned.
- `ListCustomerManagedPolicyReferencesInPermissionSet` — `POST /#X-Amz-Target=SWBExternalService.ListCustomerManagedPolicyReferencesInPermissionSet`: Lists all customer managed policies attached to a specified PermissionSet .
- `ListInstances` — `POST /#X-Amz-Target=SWBExternalService.ListInstances`: Lists the IAM Identity Center instances that the caller has access to.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-sso-admin-2020-07-20-openapi/`.
