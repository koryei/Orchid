/**
 * Zod building blocks of the MySQL MCP server: bounded scalar schemas and the
 * strict object schemas of the request bodies, shared by every generated tool.
 */
import { z } from "zod";
import { isUnsafeKey } from "./guards";

/** Maximum number of entries in a bounded collection. */
export const MAX_COLLECTION = 64;

/** Longest identifier accepted for an Azure resource name or id. */
export const IDENTIFIER = 512;

/** Longest free text accepted for a secret or a policy field. */
export const LONG_TEXT = 4_096;

/** A bounded string, optionally described for the tool catalogue. */
export function safeText(max: number, message?: string): z.ZodString {
  const base = z.string().max(max);
  return message === undefined ? base : base.describe(message);
}

/** Azure resource identifier. */
export const resourceId = safeText(IDENTIFIER, "Azure resource identifier").min(1);

/** Dotted-quad IPv4 address. */
export const ipv4 = /^(\d{1,3}\.){3}\d{1,3}$/;

/** Path parameters shared by every server-scoped operation. */
export const serverScope = {
  subscriptionId: resourceId.describe("The subscription ID that identifies an Azure subscription"),
  resourceGroupName: resourceId.describe("The name of the resource group that contains the resource"),
  serverName: resourceId.describe("The name of the server"),
};

/** Reject a record carrying a prototype-polluting key. */
function hasUnsafeKey(value: Readonly<Record<string, unknown>>): boolean {
  return Object.keys(value).some((key) => isUnsafeKey(key));
}

export const storageProfileSchema = z
  .object({
    backupRetentionDays: z.number().int().min(0).max(35).optional(),
    geoRedundantBackup: z.enum(["Enabled", "Disabled"]).optional(),
    storageMB: z.number().int().min(0).max(16_777_472).optional(),
    storageAutogrow: z.enum(["Enabled", "Disabled"]).optional(),
  })
  .strict();

export const skuSchema = z
  .object({
    name: safeText(IDENTIFIER).min(1).optional(),
    tier: z.enum(["Basic", "GeneralPurpose", "MemoryOptimized"]).optional(),
    capacity: z.number().int().min(0).max(1_000).optional(),
    size: safeText(IDENTIFIER).min(1).optional(),
    family: safeText(IDENTIFIER).min(1).optional(),
  })
  .strict();

export const tagsSchema = z
  .record(safeText(128), safeText(1024))
  .refine((tags) => Object.keys(tags).length <= MAX_COLLECTION, "Too many tags")
  .refine((tags) => !hasUnsafeKey(tags), "Unsafe tag key");

export const nameAvailabilityRequestSchema = z
  .object({
    name: safeText(IDENTIFIER).min(1).describe("Resource name to verify"),
    type: safeText(IDENTIFIER).min(1).optional().describe("Resource type used for verification"),
  })
  .strict();

export const serverForCreateSchema = z
  .object({
    location: safeText(IDENTIFIER).min(1),
    properties: z
      .object({
        createMode: z.enum(["Default", "PointInTimeRestore", "GeoRestore", "Replica"]),
        version: z.enum(["5.6", "5.7"]).optional(),
        sslEnforcement: z.enum(["Enabled", "Disabled"]).optional(),
        storageProfile: storageProfileSchema.optional(),
        administratorLogin: safeText(IDENTIFIER).min(1).optional(),
        administratorLoginPassword: safeText(LONG_TEXT).min(1).optional(),
        sourceServerId: resourceId.optional(),
        restorePointInTime: safeText(64).min(1).optional(),
      })
      .strict(),
    sku: skuSchema.optional(),
    tags: tagsSchema.optional(),
  })
  .strict();

export const serverUpdateParametersSchema = z
  .object({
    properties: z
      .object({
        administratorLoginPassword: safeText(LONG_TEXT).min(1).optional(),
        replicationRole: safeText(IDENTIFIER).min(1).optional(),
        sslEnforcement: z.enum(["Enabled", "Disabled"]).optional(),
        storageProfile: storageProfileSchema.optional(),
        version: z.enum(["5.6", "5.7"]).optional(),
      })
      .strict()
      .optional(),
    sku: skuSchema.optional(),
    tags: tagsSchema.optional(),
  })
  .strict();

export const serverAdministratorResourceSchema = z
  .object({
    properties: z
      .object({
        administratorType: z.literal("ActiveDirectory"),
        login: safeText(IDENTIFIER).min(1),
        sid: safeText(IDENTIFIER).min(1),
        tenantId: safeText(IDENTIFIER).min(1),
      })
      .strict(),
  })
  .strict();

export const configurationSchema = z
  .object({
    properties: z
      .object({
        source: safeText(IDENTIFIER).min(1).optional(),
        value: safeText(LONG_TEXT).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const databaseSchema = z
  .object({
    properties: z
      .object({
        charset: safeText(64).min(1).optional(),
        collation: safeText(64).min(1).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const firewallRuleSchema = z
  .object({
    properties: z
      .object({
        startIpAddress: z.string().max(15).regex(ipv4, "Must be an IPv4 address"),
        endIpAddress: z.string().max(15).regex(ipv4, "Must be an IPv4 address"),
      })
      .strict(),
  })
  .strict();

export const securityAlertPolicySchema = z
  .object({
    properties: z
      .object({
        state: z.enum(["Enabled", "Disabled"]),
        disabledAlerts: z.array(safeText(IDENTIFIER).min(1)).max(MAX_COLLECTION).optional(),
        emailAccountAdmins: z.boolean().optional(),
        emailAddresses: z.array(safeText(IDENTIFIER).min(1)).max(MAX_COLLECTION).optional(),
        retentionDays: z.number().int().min(0).max(3650).optional(),
        storageAccountAccessKey: safeText(LONG_TEXT).optional(),
        storageEndpoint: safeText(LONG_TEXT).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const timestampSchema = z
  .string()
  .max(64)
  .regex(/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:\d{2})?$/, "Must be an ISO-8601 timestamp");

export const topQueryStatisticsInputSchema = z
  .object({
    properties: z
      .object({
        aggregationFunction: safeText(128).min(1),
        aggregationWindow: safeText(64).min(1),
        numberOfTopQueries: z.number().int().min(0).max(100).finite(),
        observationEndTime: timestampSchema,
        observationStartTime: timestampSchema,
        observedMetric: safeText(128).min(1),
      })
      .strict(),
  })
  .strict();

export const waitStatisticsInputSchema = z
  .object({
    properties: z
      .object({
        aggregationWindow: safeText(64).min(1),
        observationEndTime: timestampSchema,
        observationStartTime: timestampSchema,
      })
      .strict(),
  })
  .strict();

export const virtualNetworkRuleSchema = z
  .object({
    properties: z
      .object({
        virtualNetworkSubnetId: resourceId,
        ignoreMissingVnetServiceEndpoint: z.boolean().optional(),
      })
      .strict(),
  })
  .strict();

export const sessionIdSchema = z
  .string()
  .max(IDENTIFIER)
  .min(1)
  .optional()
  .describe("The recommendation action session identifier");

/** Request body schema of every row that accepts one, keyed by SDK method. */
export const BODY_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  checkNameAvailability: nameAvailabilityRequestSchema,
  updateServer: serverUpdateParametersSchema,
  createServer: serverForCreateSchema,
  createOrUpdateServerAdministrator: serverAdministratorResourceSchema,
  createOrUpdateConfiguration: configurationSchema,
  createOrUpdateDatabase: databaseSchema,
  createOrUpdateFirewallRule: firewallRuleSchema,
  createOrUpdateSecurityAlertPolicy: securityAlertPolicySchema,
  listTopQueryStatistics: topQueryStatisticsInputSchema,
  listWaitStatistics: waitStatisticsInputSchema,
  createOrUpdateVirtualNetworkRule: virtualNetworkRuleSchema,
};

/** Extra documented path parameters of the rows that have one. */
export const PATH_PARAMS: Readonly<Record<string, z.ZodTypeAny>> = {
  operationId: resourceId.describe("The operation identifier"),
  advisorName: resourceId.describe("The advisor name for recommendation action"),
  recommendedActionName: resourceId.describe("The recommended action name"),
  configurationName: resourceId.describe("The name of the server configuration"),
  databaseName: resourceId.describe("The name of the database"),
  firewallRuleName: resourceId.describe("The name of the server firewall rule"),
  securityAlertPolicyName: z.enum(["Default"]).describe("The name of the security alert policy"),
  queryId: resourceId.describe("The Query-Store query identifier"),
  queryStatisticId: resourceId.describe("The Query Statistic identifier"),
  virtualNetworkRuleName: resourceId.describe("The name of the virtual network rule"),
  waitStatisticsId: resourceId.describe("The Wait Statistic identifier"),
};

/** Rows whose path parameter is a repeated query collection instead of an id. */
export const QUERY_IDS_ROW = "listQueryTexts";

/** Rows whose tail is a `sessionId` query filter. */
export const SESSION_ROW = "listRecommendedActions";
