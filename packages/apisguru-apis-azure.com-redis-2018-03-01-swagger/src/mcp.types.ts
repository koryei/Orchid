import { z } from "zod";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Azure Redis Cache API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

export const SERVER_NAME = "apisguru-apis-azure.com-redis-2018-03-01-swagger";
export const SERVER_VERSION = "0.0.1";

export const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Cache";
export const RESOURCE_GROUP_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache";
export const CACHE_BASE = `${RESOURCE_GROUP_BASE}/Redis/{name}`;

/** A single opaque path segment: no dots-dots, no slashes, no percent escapes. */
const SEGMENT = /^[A-Za-z0-9._-]+$/;

export const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Gets subscription credentials which uniquely identify the Microsoft Azure subscription");

export const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^\d{4}-\d{2}-\d{2}(-preview)?$/)
  .optional()
  .describe("Client Api Version override (defaults to 2018-03-01)");

export const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group");

export const cacheNameSchema = z
  .string()
  .min(1)
  .max(63)
  .regex(/^[A-Za-z0-9][A-Za-z0-9-]*$/)
  .describe("The name of the Redis cache");

export const ruleNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(SEGMENT)
  .describe("The name of the firewall rule");

export const linkedServerNameSchema = z
  .string()
  .min(1)
  .max(63)
  .regex(SEGMENT)
  .describe("The name of the linked server that is being added to the Redis cache");

export const subscriptionOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

export const resourceGroupOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

export const cacheOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: cacheNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

export const firewallRuleSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    cacheName: cacheNameSchema,
    ruleName: ruleNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

export const linkedServerSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: cacheNameSchema,
    linkedServerName: linkedServerNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const skuSchema = z
  .object({
    name: z.enum(["Basic", "Standard", "Premium"]).describe("The type of Redis cache to deploy"),
    family: z.enum(["C", "P"]).describe("The SKU family to use (C = Basic/Standard, P = Premium)"),
    capacity: z.number().int().min(0).max(6).describe("The size of the Redis cache to deploy"),
  })
  .strict();

/** Bounded string map: keys and values are length-limited to resist DoS payloads. */
const settingsRecord = z
  .record(z.string().max(256), z.string().max(4096))
  .refine((value) => Object.keys(value).length <= 256, { message: "Too many settings entries" });

export const commonPropertiesSchema = z
  .object({
    enableNonSslPort: z.boolean().optional().describe("Specifies whether the non-ssl Redis server port is enabled"),
    minimumTlsVersion: z.enum(["1.0", "1.1", "1.2"]).optional().describe("Requires clients to use a TLS version"),
    redisConfiguration: settingsRecord.optional().describe("All Redis Settings"),
    shardCount: z.number().int().min(0).max(10).optional().describe("The number of shards on a Premium Cluster Cache"),
    tenantSettings: settingsRecord.optional().describe("A dictionary of tenant settings"),
  })
  .strict();

export const createPropertiesSchema = commonPropertiesSchema
  .extend({
    sku: skuSchema,
    staticIP: z
      .string()
      .max(15)
      .regex(/^\d{1,3}(\.\d{1,3}){3}$/)
      .optional()
      .describe("Static IP address when deploying inside an existing Virtual Network"),
    subnetId: z
      .string()
      .min(1)
      .max(512)
      .regex(/^[A-Za-z0-9/._-]+$/)
      .optional()
      .describe("The full resource ID of a subnet in a virtual network"),
  })
  .strict();

export const createParametersSchema = z
  .object({
    location: z.string().min(1).max(256).describe("The geo-location where the resource lives"),
    properties: createPropertiesSchema,
    tags: settingsRecord.optional().describe("Resource tags"),
    zones: z.array(z.string().max(64)).max(8).optional().describe("Availability zones for the resource"),
  })
  .strict();

export const updateParametersSchema = z
  .object({
    properties: commonPropertiesSchema
      .extend({ sku: skuSchema.optional() })
      .strict()
      .optional(),
    tags: settingsRecord.optional().describe("Resource tags"),
  })
  .strict();

export const firewallRulePropertiesSchema = z
  .object({
    startIP: z.string().min(1).max(45).describe("Lowest IP address included in the range"),
    endIP: z.string().min(1).max(45).describe("Highest IP address included in the range"),
  })
  .strict();

const scheduleEntrySchema = z
  .object({
    dayOfWeek: z.enum([
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
      "Sunday",
      "Everyday",
      "Weekend",
    ]),
    maintenanceWindow: z.string().max(32).optional().describe("ISO8601 timespan for cache patching"),
    startHourUtc: z.number().int().min(0).max(23).describe("Start hour after which patching can start"),
  })
  .strict();

export const patchScheduleSchema = z
  .object({
    properties: z
      .object({ scheduleEntries: z.array(scheduleEntrySchema).min(1).max(8) })
      .strict(),
  })
  .strict();

export const rebootSchema = z
  .object({
    rebootType: z.enum(["PrimaryNode", "SecondaryNode", "AllNodes"]),
    shardId: z.number().int().min(0).optional(),
  })
  .strict();

export const regenerateKeySchema = z.object({ keyType: z.enum(["Primary", "Secondary"]) }).strict();

export const linkedServerCreateSchema = z
  .object({
    properties: z
      .object({
        linkedRedisCacheId: z
          .string()
          .min(1)
          .max(512)
          .regex(/^[A-Za-z0-9/._-]+$/)
          .describe("Fully qualified resourceId of the linked redis cache"),
        linkedRedisCacheLocation: z.string().min(1).max(256).describe("Location of the linked redis cache"),
        serverRole: z.enum(["Primary", "Secondary"]).describe("Role of the linked server"),
      })
      .strict(),
  })
  .strict();

export const exportSchema = z
  .object({
    container: z
      .string()
      .min(1)
      .max(256)
      .regex(/^[A-Za-z0-9._-]+$/)
      .describe("Container name to export to"),
    prefix: z.string().min(1).max(256).describe("Prefix to use for exported files"),
    format: z.string().max(32).optional().describe("File format"),
  })
  .strict();

export const importSchema = z
  .object({
    files: z.array(z.string().min(1).max(2048)).min(1).max(10).describe("Files to import"),
    format: z.string().max(32).optional().describe("File format"),
  })
  .strict();

export const checkNameSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    name: z.string().min(1).max(256).describe("Resource name"),
    type: z.string().min(1).max(256).describe("Resource type, e.g. Microsoft.Cache/redis"),
    apiVersion: apiVersionSchema,
  })
  .strict();

export const upgradeNotificationsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: cacheNameSchema,
    history: z.number().min(0).max(1_000_000).describe("How many minutes in the past to look for upgrade notifications"),
    apiVersion: apiVersionSchema,
  })
  .strict();

export type { z };
