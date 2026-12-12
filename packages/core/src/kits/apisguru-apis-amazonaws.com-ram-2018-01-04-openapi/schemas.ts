/**
 * Zod input schemas of the RAM MCP tools, generated from the endpoint table.
 *
 * Every field kind of the table maps to one strict schema, so the tool surface
 * is derived from the same rows that drive the SDK instead of being typed out
 * operation by operation.
 */
import { z } from "zod";
import type { FieldSpec } from "./endpoints";

const arnSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Amazon Resource Name (ARN), e.g. arn:aws:ram:us-east-1:123456789012:resource-share/abc.");

const stringSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Identifier or ARN of a resource, principal or account.");

const tokenSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Unique, case-sensitive idempotency token; reuse the same token to retry safely.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Opaque pagination token from a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(500)
  .describe("Maximum number of results per page, between 1 and 500.");

const versionSchema = z.number().int().min(1).describe("Managed permission version number.");

const tagSchema = z
  .object({
    key: z.string().min(1).max(128).describe("Tag key; case sensitive."),
    value: z.string().max(256).describe("Tag value; may be empty."),
  })
  .describe("A tag key and value pair.");

const tagFilterSchema = z
  .object({
    tagKey: z.string().min(1).max(128).describe("Tag key to filter on."),
    tagValues: z.array(z.string().max(256)).optional().describe("Accepted values for the key."),
  })
  .describe("A tag key and optional list of values used to filter results.");

/** Schema of one table field kind. */
const KIND_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  arn: arnSchema,
  str: stringSchema,
  token: tokenSchema,
  next: nextTokenSchema,
  max: maxResultsSchema,
  version: versionSchema,
  bool: z.boolean().describe("Boolean switch for the operation."),
  tags: z.array(tagSchema).describe("List of tag key and value pairs."),
  tagFilters: z.array(tagFilterSchema).describe("List of tag filters."),
  tagKeys: z.array(z.string().min(1).max(128)).describe("Tag keys to remove."),
  arnList: z.array(arnSchema).describe("List of Amazon Resource Names (ARNs)."),
  strList: z.array(stringSchema).describe("List of identifiers or ARNs."),
  workIds: z.array(z.string().min(1)).describe("Work IDs returned by ReplacePermissionAssociations."),
  name36: z.string().min(1).max(36).describe("Unique name of the customer managed permission."),
  name150: z.string().min(1).max(150).describe("Name of the resource share or permission."),
  resourceType: z.string().min(1).describe("Resource type, e.g. ec2:subnet."),
  policy: z
    .string()
    .min(1)
    .describe("JSON policy template containing Effect and Action (and optional Condition)."),
  owner: z
    .enum(["SELF", "OTHER-ACCOUNTS"])
    .describe("Whether to look at shares your account owns or ones shared with you."),
  shareStatus: z
    .enum(["PENDING", "ACTIVE", "FAILED", "DELETING", "DELETED"])
    .describe("Lifecycle status of a resource share."),
  assocStatus: z
    .enum(["ASSOCIATING", "ASSOCIATED", "FAILED", "DISASSOCIATING", "DISASSOCIATED"])
    .describe("Lifecycle status of a principal or resource association."),
  assocType: z
    .enum(["PRINCIPAL", "RESOURCE"])
    .describe("Whether the association involves a principal or a resource."),
  featureSet: z
    .enum(["CREATED_FROM_POLICY", "PROMOTING_TO_STANDARD", "STANDARD"])
    .describe("Feature set of a managed permission."),
  permType: z
    .enum(["ALL", "AWS_MANAGED", "CUSTOMER_MANAGED"])
    .describe("Restrict to AWS managed, customer managed or all permissions."),
  regionScope: z
    .enum(["ALL", "REGIONAL", "GLOBAL"])
    .describe("Restrict results to regional, global or all resources."),
  workStatus: z
    .enum(["IN_PROGRESS", "COMPLETED", "FAILED"])
    .describe("Status of an asynchronous permission replacement task."),
};

/** Schema of one table field, looked up by its kind. */
export function fieldSchema(field: FieldSpec): z.ZodTypeAny {
  const schema = KIND_SCHEMAS[field.kind];
  if (schema === undefined) {
    throw new Error(`Unknown field kind: ${field.kind}`);
  }
  return schema;
}

/**
 * Strict object schema of one operation: required fields stay required, the
 * optional ones are wrapped, and unknown keys are rejected.
 */
export function operationSchema(fields: readonly FieldSpec[]): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const field of fields) {
    const schema = fieldSchema(field);
    shape[field.name] = field.required ? schema : schema.optional();
  }
  return z.object(shape).strict();
}
