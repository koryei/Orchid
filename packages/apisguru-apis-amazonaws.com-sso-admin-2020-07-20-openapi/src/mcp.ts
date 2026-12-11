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
import {
  SsoAdminClient,
  assertSafePayload,
  endpointPath,
  type InstanceArn,
  type JsonObject,
  type OperationId,
  type PermissionSetArn,
} from "./client";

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

const targetIdSchema = z
  .string()
  .length(12)
  .regex(/^\d{12}$/)
  .describe("Twelve-digit AWS account identifier, e.g. 123456789012.");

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

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: SsoAdminClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: OperationId;
  readonly description: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: SsoAdminClient) => Promise<unknown>;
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

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: "POST",
    path: endpointPath(spec.name),
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: SsoAdminClient): Promise<unknown> => {
      assertSafeToolInput(input);
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AttachCustomerManagedPolicyReferenceToPermissionSet",
    description: "Attaches the specified customer managed policy to a permission set.",
    inputSchema: z.object({
      InstanceArn: instanceArnSchema,
      PermissionSetArn: permissionSetArnSchema,
      CustomerManagedPolicyReference: customerManagedPolicyReferenceSchema,
    }),
    handler: (input, client) => client.attachCustomerManagedPolicyReferenceToPermissionSet(input),
  }),
  defineTool({
    name: "AttachManagedPolicyToPermissionSet",
    description:
      "Attaches an AWS managed policy ARN to a permission set; call ProvisionPermissionSet afterwards to push the change to assigned accounts.",
    inputSchema: z.object({
      InstanceArn: instanceArnSchema,
      PermissionSetArn: permissionSetArnSchema,
      ManagedPolicyArn: managedPolicyArnSchema,
    }),
    handler: (input, client) => client.attachManagedPolicyToPermissionSet(input),
  }),
  defineTool({
    name: "CreateAccountAssignment",
    description:
      "Assigns access to a principal for an AWS account using a permission set, then poll DescribeAccountAssignmentCreationStatus.",
    inputSchema: z.object({
      InstanceArn: instanceArnSchema,
      TargetId: targetIdSchema,
      TargetType: targetTypeSchema,
      PermissionSetArn: permissionSetArnSchema,
      PrincipalType: principalTypeSchema,
      PrincipalId: principalIdSchema,
    }),
    handler: (input, client) => client.createAccountAssignment(input),
  }),
  defineTool({
    name: "CreateInstanceAccessControlAttributeConfiguration",
    description:
      "Enables attribute-based access control for the instance and configures its attribute mappings.",
    inputSchema: z.object({
      InstanceArn: instanceArnSchema,
      InstanceAccessControlAttributeConfiguration: accessControlAttributeConfigurationSchema,
    }),
    handler: (input, client) => client.createInstanceAccessControlAttributeConfiguration(input),
  }),
  defineTool({
    name: "CreatePermissionSet",
    description: "Creates a permission set inside the specified IAM Identity Center instance.",
    inputSchema: z.object({
      Name: permissionSetNameSchema,
      Description: permissionSetDescriptionSchema.optional(),
      InstanceArn: instanceArnSchema,
      SessionDuration: durationSchema.optional(),
      RelayState: relayStateSchema.optional(),
      Tags: tagListSchema.optional(),
    }),
    handler: (input, client) => client.createPermissionSet(input),
  }),
  defineTool({
    name: "DeleteAccountAssignment",
    description:
      "Deletes a principal's access from an AWS account using a permission set, then poll the deletion status.",
    inputSchema: z.object({
      InstanceArn: instanceArnSchema,
      TargetId: targetIdSchema,
      TargetType: targetTypeSchema,
      PermissionSetArn: permissionSetArnSchema,
      PrincipalType: principalTypeSchema,
      PrincipalId: principalIdSchema,
    }),
    handler: (input, client) => client.deleteAccountAssignment(input),
  }),
  defineTool({
    name: "DeleteInlinePolicyFromPermissionSet",
    description: "Deletes the inline policy from a permission set.",
    inputSchema: z.object({
      InstanceArn: instanceArnSchema,
      PermissionSetArn: permissionSetArnSchema,
    }),
    handler: (input, client) => client.deleteInlinePolicyFromPermissionSet(input),
  }),
  defineTool({
    name: "DeleteInstanceAccessControlAttributeConfiguration",
    description:
      "Disables attribute-based access control for the instance and deletes every configured mapping.",
    inputSchema: z.object({ InstanceArn: instanceArnSchema }),
    handler: (input, client) => client.deleteInstanceAccessControlAttributeConfiguration(input),
  }),
  defineTool({
    name: "DeletePermissionSet",
    description: "Deletes the specified permission set.",
    inputSchema: z.object({
      InstanceArn: instanceArnSchema,
      PermissionSetArn: permissionSetArnSchema,
    }),
    handler: (input, client) => client.deletePermissionSet(input),
  }),
  defineTool({
    name: "DeletePermissionsBoundaryFromPermissionSet",
    description: "Deletes the permissions boundary from a permission set.",
    inputSchema: z.object({
      InstanceArn: instanceArnSchema,
      PermissionSetArn: permissionSetArnSchema,
    }),
    handler: (input, client) => client.deletePermissionsBoundaryFromPermissionSet(input),
  }),
  defineTool({
    name: "DescribeAccountAssignmentCreationStatus",
    description: "Describes the status of an account assignment creation request.",
    inputSchema: z.object({
      InstanceArn: instanceArnSchema,
      AccountAssignmentCreationRequestId: requestIdSchema,
    }),
    handler: (input, client) => client.describeAccountAssignmentCreationStatus(input),
  }),
  defineTool({
    name: "DescribeAccountAssignmentDeletionStatus",
    description: "Describes the status of an account assignment deletion request.",
    inputSchema: z.object({
      InstanceArn: instanceArnSchema,
      AccountAssignmentDeletionRequestId: requestIdSchema,
    }),
    handler: (input, client) => client.describeAccountAssignmentDeletionStatus(input),
  }),
  defineTool({
    name: "DescribeInstanceAccessControlAttributeConfiguration",
    description: "Returns the identity store attributes configured for attribute-based access control.",
    inputSchema: z.object({ InstanceArn: instanceArnSchema }),
    handler: (input, client) => client.describeInstanceAccessControlAttributeConfiguration(input),
  }),
  defineTool({
    name: "DescribePermissionSet",
    description: "Gets the details of a permission set.",
    inputSchema: z.object({
      InstanceArn: instanceArnSchema,
      PermissionSetArn: permissionSetArnSchema,
    }),
    handler: (input, client) => client.describePermissionSet(input),
  }),
  defineTool({
    name: "DescribePermissionSetProvisioningStatus",
    description: "Describes the status of a permission set provisioning request.",
    inputSchema: z.object({
      InstanceArn: instanceArnSchema,
      ProvisionPermissionSetRequestId: requestIdSchema,
    }),
    handler: (input, client) => client.describePermissionSetProvisioningStatus(input),
  }),
  defineTool({
    name: "DetachCustomerManagedPolicyReferenceFromPermissionSet",
    description: "Detaches the specified customer managed policy from a permission set.",
    inputSchema: z.object({
      InstanceArn: instanceArnSchema,
      PermissionSetArn: permissionSetArnSchema,
      CustomerManagedPolicyReference: customerManagedPolicyReferenceSchema,
    }),
    handler: (input, client) => client.detachCustomerManagedPolicyReferenceFromPermissionSet(input),
  }),
  defineTool({
    name: "DetachManagedPolicyFromPermissionSet",
    description: "Detaches the attached AWS managed policy ARN from a permission set.",
    inputSchema: z.object({
      InstanceArn: instanceArnSchema,
      PermissionSetArn: permissionSetArnSchema,
      ManagedPolicyArn: managedPolicyArnSchema,
    }),
    handler: (input, client) => client.detachManagedPolicyFromPermissionSet(input),
  }),
  defineTool({
    name: "GetInlinePolicyForPermissionSet",
    description: "Obtains the inline policy assigned to a permission set.",
    inputSchema: z.object({
      InstanceArn: instanceArnSchema,
      PermissionSetArn: permissionSetArnSchema,
    }),
    handler: (input, client) => client.getInlinePolicyForPermissionSet(input),
  }),
  defineTool({
    name: "GetPermissionsBoundaryForPermissionSet",
    description: "Obtains the permissions boundary for a permission set.",
    inputSchema: z.object({
      InstanceArn: instanceArnSchema,
      PermissionSetArn: permissionSetArnSchema,
    }),
    handler: (input, client) => client.getPermissionsBoundaryForPermissionSet(input),
  }),
  defineTool({
    name: "ListAccountAssignmentCreationStatus",
    description: "Lists the account assignment creation requests for an instance, in pages.",
    inputSchema: z.object({
      InstanceArn: instanceArnSchema,
      ...paginationShape,
      Filter: operationStatusFilterSchema.optional(),
    }),
    handler: (input, client) => client.listAccountAssignmentCreationStatus(input),
  }),
  defineTool({
    name: "ListAccountAssignmentDeletionStatus",
    description: "Lists the account assignment deletion requests for an instance, in pages.",
    inputSchema: z.object({
      InstanceArn: instanceArnSchema,
      ...paginationShape,
      Filter: operationStatusFilterSchema.optional(),
    }),
    handler: (input, client) => client.listAccountAssignmentDeletionStatus(input),
  }),
  defineTool({
    name: "ListAccountAssignments",
    description: "Lists the assignees of an AWS account with the specified permission set.",
    inputSchema: z.object({
      InstanceArn: instanceArnSchema,
      AccountId: accountIdSchema,
      PermissionSetArn: permissionSetArnSchema,
      ...paginationShape,
    }),
    handler: (input, client) => client.listAccountAssignments(input),
  }),
  defineTool({
    name: "ListAccountsForProvisionedPermissionSet",
    description: "Lists every AWS account where the specified permission set is provisioned.",
    inputSchema: z.object({
      InstanceArn: instanceArnSchema,
      PermissionSetArn: permissionSetArnSchema,
      ProvisioningStatus: provisioningStatusSchema.optional(),
      ...paginationShape,
    }),
    handler: (input, client) => client.listAccountsForProvisionedPermissionSet(input),
  }),
  defineTool({
    name: "ListCustomerManagedPolicyReferencesInPermissionSet",
    description: "Lists every customer managed policy attached to a permission set.",
    inputSchema: z.object({
      InstanceArn: instanceArnSchema,
      PermissionSetArn: permissionSetArnSchema,
      ...paginationShape,
    }),
    handler: (input, client) => client.listCustomerManagedPolicyReferencesInPermissionSet(input),
  }),
  defineTool({
    name: "ListInstances",
    description: "Lists the IAM Identity Center instances the caller has access to.",
    inputSchema: z.object({ ...paginationShape }),
    handler: (input, client) => client.listInstances(input),
  }),
  defineTool({
    name: "ListManagedPoliciesInPermissionSet",
    description: "Lists the AWS managed policies attached to a permission set.",
    inputSchema: z.object({
      InstanceArn: instanceArnSchema,
      PermissionSetArn: permissionSetArnSchema,
      ...paginationShape,
    }),
    handler: (input, client) => client.listManagedPoliciesInPermissionSet(input),
  }),
  defineTool({
    name: "ListPermissionSetProvisioningStatus",
    description: "Lists the permission set provisioning requests for an instance, in pages.",
    inputSchema: z.object({
      InstanceArn: instanceArnSchema,
      ...paginationShape,
      Filter: operationStatusFilterSchema.optional(),
    }),
    handler: (input, client) => client.listPermissionSetProvisioningStatus(input),
  }),
  defineTool({
    name: "ListPermissionSets",
    description: "Lists the permission sets in an IAM Identity Center instance.",
    inputSchema: z.object({
      InstanceArn: instanceArnSchema,
      NextToken: tokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listPermissionSets(input),
  }),
  defineTool({
    name: "ListPermissionSetsProvisionedToAccount",
    description: "Lists every permission set provisioned to an AWS account.",
    inputSchema: z.object({
      InstanceArn: instanceArnSchema,
      AccountId: accountIdSchema,
      ProvisioningStatus: provisioningStatusSchema.optional(),
      ...paginationShape,
    }),
    handler: (input, client) => client.listPermissionSetsProvisionedToAccount(input),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tags attached to a resource.",
    inputSchema: z.object({
      InstanceArn: instanceArnSchema,
      ResourceArn: taggableResourceArnSchema,
      NextToken: tokenSchema.optional(),
    }),
    handler: (input, client) => client.listTagsForResource(input),
  }),
  defineTool({
    name: "ProvisionPermissionSet",
    description: "Provisions a permission set to the specified target accounts.",
    inputSchema: z.object({
      InstanceArn: instanceArnSchema,
      PermissionSetArn: permissionSetArnSchema,
      TargetId: targetIdSchema.optional(),
      TargetType: provisionTargetTypeSchema,
    }),
    handler: (input, client) => client.provisionPermissionSet(input),
  }),
  defineTool({
    name: "PutInlinePolicyToPermissionSet",
    description:
      "Attaches an inline policy to a permission set; call ProvisionPermissionSet afterwards to apply it to assigned accounts.",
    inputSchema: z.object({
      InstanceArn: instanceArnSchema,
      PermissionSetArn: permissionSetArnSchema,
      InlinePolicy: inlinePolicySchema,
    }),
    handler: (input, client) => client.putInlinePolicyToPermissionSet(input),
  }),
  defineTool({
    name: "PutPermissionsBoundaryToPermissionSet",
    description: "Attaches a managed or customer managed policy as the permission set's boundary.",
    inputSchema: z.object({
      InstanceArn: instanceArnSchema,
      PermissionSetArn: permissionSetArnSchema,
      PermissionsBoundary: permissionsBoundarySchema,
    }),
    handler: (input, client) => client.putPermissionsBoundaryToPermissionSet(input),
  }),
  defineTool({
    name: "TagResource",
    description: "Associates a set of tags with a resource.",
    inputSchema: z.object({
      InstanceArn: instanceArnSchema,
      ResourceArn: taggableResourceArnSchema,
      Tags: tagListSchema,
    }),
    handler: (input, client) => client.tagResource(input),
  }),
  defineTool({
    name: "UntagResource",
    description: "Disassociates a set of tags from a resource.",
    inputSchema: z.object({
      InstanceArn: instanceArnSchema,
      ResourceArn: taggableResourceArnSchema,
      TagKeys: tagKeyListSchema,
    }),
    handler: (input, client) => client.untagResource(input),
  }),
  defineTool({
    name: "UpdateInstanceAccessControlAttributeConfiguration",
    description: "Updates the identity store attributes used for attribute-based access control.",
    inputSchema: z.object({
      InstanceArn: instanceArnSchema,
      InstanceAccessControlAttributeConfiguration: accessControlAttributeConfigurationSchema,
    }),
    handler: (input, client) => client.updateInstanceAccessControlAttributeConfiguration(input),
  }),
  defineTool({
    name: "UpdatePermissionSet",
    description: "Updates an existing permission set's description, session duration or relay state.",
    inputSchema: z.object({
      InstanceArn: instanceArnSchema,
      PermissionSetArn: permissionSetArnSchema,
      Description: permissionSetDescriptionSchema.optional(),
      SessionDuration: durationSchema.optional(),
      RelayState: relayStateSchema.optional(),
    }),
    handler: (input, client) => client.updatePermissionSet(input),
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
