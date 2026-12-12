/**
 * Zod field catalogue of the Azure Container Registry API.
 *
 * Path parameters and body fields are described once here; each MCP tool's
 * strict input schema is then generated from its row by `rowSchema`.
 */
import { z } from "zod";
import { rowSchema, type ToolRow } from "./tooling";

/** Registry, replication and webhook names are alphanumeric only. */
const name = /^[a-zA-Z0-9]*$/;
const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; defaults to the client subscription when omitted");
const resourceGroupName = z.string().min(1).max(90).describe("The name of the resource group");
const registryName = z.string().min(5).max(50).regex(name).describe("The name of the container registry");
const replicationName = z.string().min(5).max(50).regex(name).describe("The name of the replication");
const webhookName = z.string().min(5).max(50).regex(name).describe("The name of the webhook");
const tags = z.record(z.string()).optional().describe("The tags of the resource");
const location = z.string().describe("The location of the resource");
const status = z.enum(["enabled", "disabled"]).optional();
const actions = z.array(z.enum(["push", "delete", "quarantine", "chart_push", "chart_delete"]));
const sku = z
  .object({
    name: z.enum(["Classic", "Basic", "Standard", "Premium"]),
    tier: z.enum(["Classic", "Basic", "Standard", "Premium"]).optional(),
  })
  .strict()
  .describe("The SKU of the container registry");
const networkRuleSet = z
  .object({
    defaultAction: z.enum(["Allow", "Deny"]),
    ipRules: z.array(z.object({ action: z.enum(["Allow"]).optional(), value: z.string() }).strict()).optional(),
    virtualNetworkRules: z
      .array(z.object({ action: z.enum(["Allow"]).optional(), id: z.string() }).strict())
      .optional(),
  })
  .strict();
const registryProperties = z
  .object({
    adminUserEnabled: z.boolean().optional(),
    networkRuleSet: networkRuleSet.optional(),
    storageAccount: z.object({ id: z.string() }).strict().optional(),
  })
  .strict()
  .optional();
const webhookProperties = z
  .object({
    actions,
    customHeaders: z.record(z.string()).optional(),
    scope: z.string().optional(),
    serviceUri: z.string(),
    status,
  })
  .strict();
const source = z
  .object({
    sourceImage: z.string(),
    registryUri: z.string().optional(),
    resourceId: z.string().optional(),
    credentials: z.object({ username: z.string().optional(), password: z.string() }).strict().optional(),
  })
  .strict();
const policy = z.object({ status: z.enum(["enabled", "disabled"]).optional() }).strict();
const credentialName = z.enum(["password", "password2"]);

/** Schemas shared by every row, keyed by path parameter or body field name. */
export const FIELDS: Readonly<Record<string, z.ZodTypeAny>> = {
  subscriptionId,
  resourceGroupName,
  registryName,
  replicationName,
  webhookName,
  name: z.string().min(5).max(50).regex(name).describe("The name of the container registry"),
  type: z.literal("Microsoft.ContainerRegistry/registries"),
  location,
  tags,
  sku,
  properties: registryProperties,
  mode: z.enum(["NoForce", "Force"]).optional(),
  source,
  targetTags: z.array(z.string()).optional(),
  untaggedTargetRepositories: z.array(z.string()).optional(),
  quarantinePolicy: policy.optional(),
  trustPolicy: z
    .object({ status: z.enum(["enabled", "disabled"]).optional(), type: z.enum(["Notary"]).optional() })
    .strict()
    .optional(),
};

/** Per-operation overrides where a field name means something different. */
export const OVERRIDES: Readonly<Record<string, Readonly<Record<string, z.ZodTypeAny>>>> = {
  Registries_RegenerateCredential: {
    name: credentialName.describe("The password to regenerate"),
  },
  Webhooks_Create: { properties: webhookProperties },
  Webhooks_Update: {
    properties: z
      .object({
        actions: actions.optional(),
        customHeaders: z.record(z.string()).optional(),
        scope: z.string().optional(),
        serviceUri: z.string().optional(),
        status,
      })
      .strict()
      .optional(),
  },
};

/** Field catalogue of one operation, with its overrides applied. */
export function fieldsFor(operationId: string): Record<string, z.ZodTypeAny> {
  return { ...FIELDS, ...(OVERRIDES[operationId] ?? {}) };
}

/** Strict input schema of one row, generated from its path and body fields. */
export function schemaFor(row: RowLike): z.ZodTypeAny {
  return rowSchema(row as ToolRow, fieldsFor(row.operationId));
}

/** The parts of a table row the schema generator reads. */
export interface RowLike {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly call: string;
  readonly body?: readonly string[];
}
