/**
 * Semantic MCP server for the AWS IAM Identity Center (SSO Admin) API
 * (2020-07-20).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client.
 *
 * Hardening: every schema regex is anchored, linear-time and length-bounded
 * (no nested quantifiers, so a hostile string cannot trigger catastrophic
 * backtracking), and every handler refuses oversized, deeply nested or
 * prototype-polluting payloads before Zod validation runs.
 */
import { z } from "zod";
import { SsoAdminClient, assertSafePayload, endpointPath } from "./client";
import type { OperationId } from "./operations";
import type { InstanceArn, JsonObject, PermissionSetArn } from "./types";

const instanceArnSchema = z
  .string()
  .min(10)
  .max(1224)
  .regex(/^arn:(aws|aws-us-gov|aws-cn|aws-iso|aws-iso-b):sso:::instance\/(sso)?ins-[a-zA-Z0-9-.]{16}$/)
  .describe("ARN of the IAM Identity Center instance, e.g. arn:aws:sso:::instance/ssoins-1234567890abcdef.");

const permissionSetArnSchema = z
  .string()
  .min(10)
  .max(1224)
  .regex(
    /^arn:(aws|aws-us-gov|aws-cn|aws-iso|aws-iso-b):sso:::permissionSet\/(sso)?ins-[a-zA-Z0-9-.]{16}\/ps-[a-zA-Z0-9-./]{16}$/
  )
  .describe("ARN of the permission set, e.g. arn:aws:sso:::permissionSet/ssoins-.../ps-....");

const managedPolicyArnSchema = z
  .string()
  .min(20)
  .max(2048)
  .regex(/^arn:(aws|aws-us-gov|aws-cn|aws-iso|aws-iso-b):iam::aws:policy\/[\w+=,.@/-]+$/)
  .describe("ARN of an AWS managed IAM policy.");

const taggableResourceArnSchema = permissionSetArnSchema
  .max(2048)
  .describe("ARN of the taggable resource (a permission set).");

const accountIdSchema = z
  .string()
  .length(12)
  .regex(/^\d{12}$/)
  .describe("Twelve-digit AWS account identifier, e.g. 123456789012.");

const principalIdSchema = z
  .string()
  .min(1)
  .max(47)
  .describe("Identifier of a user or group principal, typically a GUID.");

const requestIdSchema = z
  .string()
  .length(36)
  .describe("UUID identifying an asynchronous request, as returned by the create/delete call.");

const tokenSchema = z
  .string()
  .max(2048)
  .regex(/^[-a-zA-Z0-9+=/_]*$/)
  .describe("Opaque pagination token returned by a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of results to return in one page (1-100).");

const permissionSetNameSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[\w+=,.@-]+$/)
  .describe("Name of the permission set (1-32 characters).");

const permissionSetDescriptionSchema = z
  .string()
  .min(1)
  .max(700)
  .describe("Description of the permission set (1-700 characters).");

const durationSchema = z
  .string()
  .min(1)
  .max(100)
  .describe("ISO-8601 duration, e.g. PT1H for a one hour session.");

const relayStateSchema = z
  .string()
  .min(1)
  .max(240)
  .describe("Relay state used to redirect users during federation.");

const inlinePolicySchema = z
  .string()
  .min(1)
  .max(10240)
  .describe("Inline IAM policy document as a JSON string.");

const statusValuesSchema = z
  .enum(["IN_PROGRESS", "FAILED", "SUCCEEDED"])
  .describe("Status of an asynchronous operation.");

const provisioningStatusSchema = z
  .enum(["LATEST_PERMISSION_SET_PROVISIONED", "LATEST_PERMISSION_SET_NOT_PROVISIONED"])
  .describe("Provisioning status filter for a permission set.");

const principalTypeSchema = z
  .enum(["USER", "GROUP"])
  .describe("Entity type of the assignment principal.");

const targetTypeSchema = z.enum(["AWS_ACCOUNT"]).describe("Entity type of the assignment target.");

const provisionTargetTypeSchema = z
  .enum(["AWS_ACCOUNT", "ALL_PROVISIONED_ACCOUNTS"])
  .describe("Target type for provisioning: one account or every provisioned account.");

const customerManagedPolicyReferenceSchema = z
  .object({
    Name: z
      .string()
      .min(1)
      .max(128)
      .regex(/^[\w+=,.@-]+$/)
      .describe("Name of the customer managed IAM policy."),
    Path: z
      .string()
      .min(1)
      .max(512)
      .optional()
      .describe("Path of the policy in IAM; defaults to /."),
  })
  .describe("Name and path of a customer managed policy.");

const permissionsBoundarySchema = z
  .object({
    CustomerManagedPolicyReference: customerManagedPolicyReferenceSchema.optional(),
    ManagedPolicyArn: managedPolicyArnSchema.optional(),
  })
  .describe("Permissions boundary to attach: either a customer managed reference or an AWS managed ARN.");

const accessControlAttributeValueSchema = z
  .object({
    Source: z
      .array(z.string().max(256))
      .length(1)
      .describe("Identity source attribute mapped onto the ABAC attribute."),
  })
  .describe("Value used to map an attribute to an identity source.");

const accessControlAttributeSchema = z
  .object({
    Key: z
      .string()
      .min(1)
      .max(128)
      .describe("Name of the attribute in the identity source."),
    Value: accessControlAttributeValueSchema,
  })
  .describe("An ABAC attribute configured on the instance.");

const accessControlAttributeConfigurationSchema = z
  .object({
    AccessControlAttributes: z
      .array(accessControlAttributeSchema)
      .min(0)
      .max(50)
      .describe("Attributes configured for ABAC (max 50)."),
  })
  .describe("ABAC configuration of the instance.");

const tagSchema = z
  .object({
    Key: z
      .string()
      .min(1)
      .max(128)
      .describe("Key of the tag."),
    Value: z
      .string()
      .max(256)
      .describe("Value of the tag."),
  })
  .describe("A key/value tag.");

const tagListSchema = z.array(tagSchema).min(0).max(50).describe("Tags attached to the resource.");

const tagKeyListSchema = z
  .array(z.string().min(1).max(128))
  .min(1)
  .max(50)
  .describe("Keys of the tags to remove.");

const operationStatusFilterSchema = z
  .object({ Status: statusValuesSchema.optional() })
  .describe("Filters an operation status listing by status.");

const paginationShape = {
  MaxResults: maxResultsSchema.optional(),
  NextToken: tokenSchema.optional(),
};

const instanceScopedShape = { InstanceArn: instanceArnSchema };
const permissionSetScopedShape = {
  InstanceArn: instanceArnSchema,
  PermissionSetArn: permissionSetArnSchema,
};

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: SsoAdminClient) => Promise<unknown>;
}

interface ToolSpec {
  readonly name: OperationId;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

let sharedClient: SsoAdminClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): SsoAdminClient {
  if (sharedClient === null) {
    sharedClient = new SsoAdminClient();
  }
  return sharedClient;
}

/**
 * Refuses hostile raw input before Zod sees it: prototype-polluting keys,
 * deeply nested objects and oversized strings all throw.
 *
 * @throws Error when the input is unsafe.
 */
export function assertSafeToolInput(input: unknown): void {
  if (input === null || typeof input !== "object") {
    return;
  }
  assertSafePayload(input);
}

function defineTool(spec: ToolSpec): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: "POST",
    path: endpointPath(spec.name),
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: SsoAdminClient): Promise<unknown> => {
      assertSafeToolInput(input);
      const parsed = spec.inputSchema.parse(input) as JsonObject;
      const target = client ?? getSharedClient();
      const method = spec.name.charAt(0).toLowerCase() + spec.name.slice(1) as keyof SsoAdminClient;
      const call = target[method] as unknown as (
        payload: JsonObject
      ) => Promise<unknown>;
      return call.call(target, parsed);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AttachCustomerManagedPolicyReferenceToPermissionSet",
    description: "Attaches the specified customer managed policy to a permission set.",
    inputSchema: z.object({
      ...permissionSetScopedShape,
      CustomerManagedPolicyReference: customerManagedPolicyReferenceSchema,
    }),
  }),
  defineTool({
    name: "AttachManagedPolicyToPermissionSet",
    description:
      "Attaches an AWS managed policy ARN to a permission set; call ProvisionPermissionSet afterwards to push the change to assigned accounts.",
    inputSchema: z.object({
      ...permissionSetScopedShape,
      ManagedPolicyArn: managedPolicyArnSchema,
    }),
  }),
  defineTool({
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
  }),
  defineTool({
    name: "CreateInstanceAccessControlAttributeConfiguration",
    description:
      "Enables attribute-based access control for the instance and configures its attribute mappings.",
    inputSchema: z.object({
      ...instanceScopedShape,
      InstanceAccessControlAttributeConfiguration: accessControlAttributeConfigurationSchema,
    }),
  }),
  defineTool({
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
  }),
  defineTool({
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
  }),
  defineTool({
    name: "DeleteInlinePolicyFromPermissionSet",
    description: "Deletes the inline policy from a permission set.",
    inputSchema: z.object({ ...permissionSetScopedShape }),
  }),
  defineTool({
    name: "DeleteInstanceAccessControlAttributeConfiguration",
    description:
      "Disables attribute-based access control for the instance and deletes every configured mapping.",
    inputSchema: z.object({ ...instanceScopedShape }),
  }),
  defineTool({
    name: "DeletePermissionSet",
    description: "Deletes the specified permission set.",
    inputSchema: z.object({ ...permissionSetScopedShape }),
  }),
  defineTool({
    name: "DeletePermissionsBoundaryFromPermissionSet",
    description: "Deletes the permissions boundary from a permission set.",
    inputSchema: z.object({ ...permissionSetScopedShape }),
  }),
  defineTool({
    name: "DescribeAccountAssignmentCreationStatus",
    description: "Describes the status of an account assignment creation request.",
    inputSchema: z.object({
      ...instanceScopedShape,
      AccountAssignmentCreationRequestId: requestIdSchema,
    }),
  }),
  defineTool({
    name: "DescribeAccountAssignmentDeletionStatus",
    description: "Describes the status of an account assignment deletion request.",
    inputSchema: z.object({
      ...instanceScopedShape,
      AccountAssignmentDeletionRequestId: requestIdSchema,
    }),
  }),
  defineTool({
    name: "DescribeInstanceAccessControlAttributeConfiguration",
    description: "Returns the identity store attributes configured for attribute-based access control.",
    inputSchema: z.object({ ...instanceScopedShape }),
  }),
  defineTool({
    name: "DescribePermissionSet",
    description: "Gets the details of a permission set.",
    inputSchema: z.object({ ...permissionSetScopedShape }),
  }),
  defineTool({
    name: "DescribePermissionSetProvisioningStatus",
    description: "Describes the status of a permission set provisioning request.",
    inputSchema: z.object({
      ...instanceScopedShape,
      ProvisionPermissionSetRequestId: requestIdSchema,
    }),
  }),
  defineTool({
    name: "DetachCustomerManagedPolicyReferenceFromPermissionSet",
    description: "Detaches the specified customer managed policy from a permission set.",
    inputSchema: z.object({
      ...permissionSetScopedShape,
      CustomerManagedPolicyReference: customerManagedPolicyReferenceSchema,
    }),
  }),
  defineTool({
    name: "DetachManagedPolicyFromPermissionSet",
    description: "Detaches the attached AWS managed policy ARN from a permission set.",
    inputSchema: z.object({
      ...permissionSetScopedShape,
      ManagedPolicyArn: managedPolicyArnSchema,
    }),
  }),
  defineTool({
    name: "GetInlinePolicyForPermissionSet",
    description: "Obtains the inline policy assigned to a permission set.",
    inputSchema: z.object({ ...permissionSetScopedShape }),
  }),
  defineTool({
    name: "GetPermissionsBoundaryForPermissionSet",
    description: "Obtains the permissions boundary for a permission set.",
    inputSchema: z.object({ ...permissionSetScopedShape }),
  }),
  defineTool({
    name: "ListAccountAssignmentCreationStatus",
    description: "Lists the account assignment creation requests for an instance, in pages.",
    inputSchema: z.object({
      ...instanceScopedShape,
      ...paginationShape,
      Filter: operationStatusFilterSchema.optional(),
    }),
  }),
  defineTool({
    name: "ListAccountAssignmentDeletionStatus",
    description: "Lists the account assignment deletion requests for an instance, in pages.",
    inputSchema: z.object({
      ...instanceScopedShape,
      ...paginationShape,
      Filter: operationStatusFilterSchema.optional(),
    }),
  }),
  defineTool({
    name: "ListAccountAssignments",
    description: "Lists the assignees of an AWS account with the specified permission set.",
    inputSchema: z.object({
      ...permissionSetScopedShape,
      AccountId: accountIdSchema,
      ...paginationShape,
    }),
  }),
  defineTool({
    name: "ListAccountsForProvisionedPermissionSet",
    description: "Lists every AWS account where the specified permission set is provisioned.",
    inputSchema: z.object({
      ...permissionSetScopedShape,
      ProvisioningStatus: provisioningStatusSchema.optional(),
      ...paginationShape,
    }),
  }),
  defineTool({
    name: "ListCustomerManagedPolicyReferencesInPermissionSet",
    description: "Lists every customer managed policy attached to a permission set.",
    inputSchema: z.object({
      ...permissionSetScopedShape,
      ...paginationShape,
    }),
  }),
  defineTool({
    name: "ListInstances",
    description: "Lists the IAM Identity Center instances the caller has access to.",
    inputSchema: z.object({ ...paginationShape }),
  }),
  defineTool({
    name: "ListManagedPoliciesInPermissionSet",
    description: "Lists the AWS managed policies attached to a permission set.",
    inputSchema: z.object({
      ...permissionSetScopedShape,
      ...paginationShape,
    }),
  }),
  defineTool({
    name: "ListPermissionSetProvisioningStatus",
    description: "Lists the permission set provisioning requests for an instance, in pages.",
    inputSchema: z.object({
      ...instanceScopedShape,
      ...paginationShape,
      Filter: operationStatusFilterSchema.optional(),
    }),
  }),
  defineTool({
    name: "ListPermissionSets",
    description: "Lists the permission sets in an IAM Identity Center instance.",
    inputSchema: z.object({
      ...instanceScopedShape,
      NextToken: tokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
  }),
  defineTool({
    name: "ListPermissionSetsProvisionedToAccount",
    description: "Lists every permission set provisioned to an AWS account.",
    inputSchema: z.object({
      ...instanceScopedShape,
      AccountId: accountIdSchema,
      ProvisioningStatus: provisioningStatusSchema.optional(),
      ...paginationShape,
    }),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tags attached to a resource.",
    inputSchema: z.object({
      ...instanceScopedShape,
      ResourceArn: taggableResourceArnSchema,
      NextToken: tokenSchema.optional(),
    }),
  }),
  defineTool({
    name: "ProvisionPermissionSet",
    description: "Provisions a permission set to the specified target accounts.",
    inputSchema: z.object({
      ...permissionSetScopedShape,
      TargetId: accountIdSchema.optional(),
      TargetType: provisionTargetTypeSchema,
    }),
  }),
  defineTool({
    name: "PutInlinePolicyToPermissionSet",
    description:
      "Attaches an inline policy to a permission set; call ProvisionPermissionSet afterwards to apply it to assigned accounts.",
    inputSchema: z.object({
      ...permissionSetScopedShape,
      InlinePolicy: inlinePolicySchema,
    }),
  }),
  defineTool({
    name: "PutPermissionsBoundaryToPermissionSet",
    description: "Attaches a managed or customer managed policy as the permission set's boundary.",
    inputSchema: z.object({
      ...permissionSetScopedShape,
      PermissionsBoundary: permissionsBoundarySchema,
    }),
  }),
  defineTool({
    name: "TagResource",
    description: "Associates a set of tags with a resource.",
    inputSchema: z.object({
      ...instanceScopedShape,
      ResourceArn: taggableResourceArnSchema,
      Tags: tagListSchema,
    }),
  }),
  defineTool({
    name: "UntagResource",
    description: "Disassociates a set of tags from a resource.",
    inputSchema: z.object({
      ...instanceScopedShape,
      ResourceArn: taggableResourceArnSchema,
      TagKeys: tagKeyListSchema,
    }),
  }),
  defineTool({
    name: "UpdateInstanceAccessControlAttributeConfiguration",
    description: "Updates the identity store attributes used for attribute-based access control.",
    inputSchema: z.object({
      ...instanceScopedShape,
      InstanceAccessControlAttributeConfiguration: accessControlAttributeConfigurationSchema,
    }),
  }),
  defineTool({
    name: "UpdatePermissionSet",
    description: "Updates an existing permission set's description, session duration or relay state.",
    inputSchema: z.object({
      ...permissionSetScopedShape,
      Description: permissionSetDescriptionSchema.optional(),
      SessionDuration: durationSchema.optional(),
      RelayState: relayStateSchema.optional(),
    }),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: SsoAdminClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

/** Instance ARN type, re-exported for tool consumers. */
export type SsoAdminInstanceArn = InstanceArn;
/** Permission set ARN type, re-exported for tool consumers. */
export type SsoAdminPermissionSetArn = PermissionSetArn;
