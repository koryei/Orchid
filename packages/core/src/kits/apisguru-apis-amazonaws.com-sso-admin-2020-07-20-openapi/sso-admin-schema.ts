/**
 * Zod vocabulary of the IAM Identity Center (SSO Admin) MCP surface.
 *
 * Every schema is anchored, linear-time and length-bounded (no nested
 * quantifiers, so a hostile string cannot trigger catastrophic backtracking),
 * and the bound of each parameter mirrors the OpenAPI constraints of the
 * service model. Keeping the vocabulary here lets each tool row stay one line.
 */
import { z } from "zod";

const ARN_PREFIX = /^arn:(aws|aws-us-gov|aws-cn|aws-iso|aws-iso-b):/;

/** ARN of an IAM Identity Center instance. */
export const instanceArnSchema = z
  .string()
  .min(10)
  .max(1224)
  .regex(/^arn:(aws|aws-us-gov|aws-cn|aws-iso|aws-iso-b):sso:::instance\/(sso)?ins-[a-zA-Z0-9-.]{16}$/)
  .describe(
    "ARN of the IAM Identity Center instance, e.g. arn:aws:sso:::instance/ssoins-1234567890abcdef."
  );

/** ARN of a permission set. */
export const permissionSetArnSchema = z
  .string()
  .min(10)
  .max(1224)
  .regex(
    /^arn:(aws|aws-us-gov|aws-cn|aws-iso|aws-iso-b):sso:::permissionSet\/(sso)?ins-[a-zA-Z0-9-.]{16}\/ps-[a-zA-Z0-9-./]{16}$/
  )
  .describe("ARN of the permission set, e.g. arn:aws:sso:::permissionSet/ssoins-.../ps-....");

/** ARN of an AWS managed IAM policy. */
export const managedPolicyArnSchema = z
  .string()
  .min(20)
  .max(2048)
  .regex(/^arn:(aws|aws-us-gov|aws-cn|aws-iso|aws-iso-b):iam::aws:policy\/[\w+=,.@/-]+$/)
  .describe("ARN of an AWS managed IAM policy.");

/** ARN of a taggable resource (a permission set). */
export const taggableResourceArnSchema = permissionSetArnSchema
  .max(2048)
  .describe("ARN of the taggable resource (a permission set).");

/** Twelve-digit AWS account identifier. */
export const accountIdSchema = z
  .string()
  .length(12)
  .regex(/^\d{12}$/)
  .describe("Twelve-digit AWS account identifier, e.g. 123456789012.");

/** Identifier of a user or group principal. */
export const principalIdSchema = z
  .string()
  .min(1)
  .max(47)
  .describe("Identifier of a user or group principal, typically a GUID.");

/** UUID identifying an asynchronous request. */
export const requestIdSchema = z
  .string()
  .length(36)
  .describe("UUID identifying an asynchronous request, as returned by the create/delete call.");

/** Opaque pagination token. */
export const tokenSchema = z
  .string()
  .max(2048)
  .regex(/^[-a-zA-Z0-9+=/_]*$/)
  .describe("Opaque pagination token returned by a previous truncated response.");

/** Page size of a list operation. */
export const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of results to return in one page (1-100).");

/** Name of a permission set. */
export const permissionSetNameSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[\w+=,.@-]+$/)
  .describe("Name of the permission set (1-32 characters).");

/** Description of a permission set. */
export const permissionSetDescriptionSchema = z
  .string()
  .min(1)
  .max(700)
  .describe("Description of the permission set (1-700 characters).");

/** ISO-8601 session duration. */
export const durationSchema = z
  .string()
  .min(1)
  .max(100)
  .describe("ISO-8601 duration, e.g. PT1H for a one hour session.");

/** Relay state used during federation. */
export const relayStateSchema = z
  .string()
  .min(1)
  .max(240)
  .describe("Relay state used to redirect users during federation.");

/** Inline IAM policy document. */
export const inlinePolicySchema = z
  .string()
  .min(1)
  .max(10240)
  .describe("Inline IAM policy document as a JSON string.");

/** Status of an asynchronous operation. */
export const statusValuesSchema = z
  .enum(["IN_PROGRESS", "FAILED", "SUCCEEDED"])
  .describe("Status of an asynchronous operation.");

/** Provisioning status filter. */
export const provisioningStatusSchema = z
  .enum(["LATEST_PERMISSION_SET_PROVISIONED", "LATEST_PERMISSION_SET_NOT_PROVISIONED"])
  .describe("Provisioning status filter for a permission set.");

/** Entity type of an assignment principal. */
export const principalTypeSchema = z
  .enum(["USER", "GROUP"])
  .describe("Entity type of the assignment principal.");

/** Entity type of an assignment target. */
export const targetTypeSchema = z.enum(["AWS_ACCOUNT"]).describe("Entity type of the assignment target.");

/** Target type accepted by ProvisionPermissionSet. */
export const provisionTargetTypeSchema = z
  .enum(["AWS_ACCOUNT", "ALL_PROVISIONED_ACCOUNTS"])
  .describe("Target type for provisioning: one account or every provisioned account.");

/** Reference to a customer managed IAM policy. */
export const customerManagedPolicyReferenceSchema = z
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

/** Permissions boundary of a permission set. */
export const permissionsBoundarySchema = z
  .object({
    CustomerManagedPolicyReference: customerManagedPolicyReferenceSchema.optional(),
    ManagedPolicyArn: managedPolicyArnSchema.optional(),
  })
  .describe(
    "Permissions boundary to attach: either a customer managed reference or an AWS managed ARN."
  );

/** Values mapped onto one ABAC attribute. */
export const accessControlAttributeValueSchema = z
  .object({
    Source: z
      .array(z.string().max(256))
      .length(1)
      .describe("Identity source attribute mapped onto the ABAC attribute."),
  })
  .describe("Value used to map an attribute to an identity source.");

/** One ABAC attribute. */
export const accessControlAttributeSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("Name of the attribute in the identity source."),
    Value: accessControlAttributeValueSchema,
  })
  .describe("An ABAC attribute configured on the instance.");

/** Full ABAC configuration of an instance. */
export const accessControlAttributeConfigurationSchema = z
  .object({
    AccessControlAttributes: z
      .array(accessControlAttributeSchema)
      .min(0)
      .max(50)
      .describe("Attributes configured for ABAC (max 50)."),
  })
  .describe("ABAC configuration of the instance.");

/** One key/value tag. */
export const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("Key of the tag."),
    Value: z.string().max(256).describe("Value of the tag."),
  })
  .describe("A key/value tag.");

/** Tags attached to a resource. */
export const tagListSchema = z
  .array(tagSchema)
  .min(0)
  .max(50)
  .describe("Tags attached to the resource.");

/** Keys of the tags to remove. */
export const tagKeyListSchema = z
  .array(z.string().min(1).max(128))
  .min(1)
  .max(50)
  .describe("Keys of the tags to remove.");

/** Status filter of an operation listing. */
export const operationStatusFilterSchema = z
  .object({ Status: statusValuesSchema.optional() })
  .describe("Filters an operation status listing by status.");

/** Pagination fields shared by every list operation. */
export const paginationShape = {
  MaxResults: maxResultsSchema.optional(),
  NextToken: tokenSchema.optional(),
};

/** Instance-scoped required fields. */
export const instanceScopedShape = { InstanceArn: instanceArnSchema };

/** Permission-set-scoped required fields. */
export const permissionSetScopedShape = {
  InstanceArn: instanceArnSchema,
  PermissionSetArn: permissionSetArnSchema,
};

/** True when `value` looks like an IAM Identity Center ARN prefix. */
export function hasArnPrefix(value: string): boolean {
  return ARN_PREFIX.test(value);
}
