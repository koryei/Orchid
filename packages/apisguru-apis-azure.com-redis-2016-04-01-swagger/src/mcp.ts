import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CacheNameParams,
  type CacheParams,
  type ClientOptions,
  type ExportRDBParameters,
  type FirewallRuleParams,
  type ImportRDBParameters,
  type RedisCreateParameters,
  type RedisFirewallRule,
  type RedisPatchSchedule,
  type RedisRebootParameters,
  type RedisRegenerateKeyParameters,
  type RedisUpdateParameters,
  type ResourceGroupParams,
} from "./client";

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

/** Semantic MCP server exposing every operation of the Azure Redis API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-redis-2016-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdField = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; falls back to the client default");
const apiVersionField = z
  .string()
  .min(1)
  .optional()
  .describe("api-version query parameter, defaults to 2016-04-01");
const resourceGroupNameField = z.string().min(1).describe("Name of the resource group");
const cacheNameField = z.string().min(1).describe("Name of the Redis cache");
const ruleNameField = z.string().min(1).describe("Name of the firewall rule");

const azureSchema = z
  .object({ subscriptionId: subscriptionIdField, apiVersion: apiVersionField })
  .strict();

const resourceGroupSchema = z
  .object({
    resourceGroupName: resourceGroupNameField,
    subscriptionId: subscriptionIdField,
    apiVersion: apiVersionField,
  })
  .strict();

const cacheSchema = z
  .object({
    name: cacheNameField,
    resourceGroupName: resourceGroupNameField,
    subscriptionId: subscriptionIdField,
    apiVersion: apiVersionField,
  })
  .strict();

const cacheNameSchema = z
  .object({
    cacheName: cacheNameField,
    resourceGroupName: resourceGroupNameField,
    subscriptionId: subscriptionIdField,
    apiVersion: apiVersionField,
  })
  .strict();

const firewallRuleSchema = z
  .object({
    cacheName: cacheNameField,
    ruleName: ruleNameField,
    resourceGroupName: resourceGroupNameField,
    subscriptionId: subscriptionIdField,
    apiVersion: apiVersionField,
  })
  .strict();

const firewallRuleCreateSchema = firewallRuleSchema
  .merge(
    z
      .object({
        properties: z
          .object({
            startIP: z.string().min(1).describe("Lowest IP address included in the range"),
            endIP: z.string().min(1).describe("Highest IP address included in the range"),
          })
          .strict(),
      })
      .strict()
  )
  .strict();

const skuSchema = z
  .object({
    name: z.enum(["Basic", "Standard", "Premium"]),
    family: z.enum(["C", "P"]),
    capacity: z.number().int().nonnegative(),
  })
  .strict();

const redisPropertiesSchema = z
  .object({
    enableNonSslPort: z.boolean().optional(),
    redisConfiguration: z.record(z.string()).optional(),
    shardCount: z.number().int().optional(),
    staticIP: z.string().optional(),
    subnetId: z.string().optional(),
    tenantSettings: z.record(z.string()).optional(),
    sku: skuSchema.optional(),
  })
  .strict();

const tagsSchema = z.record(z.string()).optional().describe("Resource tags");

const createParametersSchema = z
  .object({
    location: z.string().min(1).describe("Resource location"),
    tags: tagsSchema,
    properties: redisPropertiesSchema
      .extend({ sku: skuSchema })
      .strict()
      .describe("Properties supplied to the Create Redis operation"),
  })
  .strict();

const updateParametersSchema = z
  .object({ tags: tagsSchema, properties: redisPropertiesSchema.optional() })
  .strict();

const rebootParametersSchema = z
  .object({
    rebootType: z.enum(["PrimaryNode", "SecondaryNode", "AllNodes"]),
    shardId: z.number().int().optional(),
  })
  .strict();

const regenerateKeySchema = z.object({ keyType: z.enum(["Primary", "Secondary"]) }).strict();

const exportSchema = z
  .object({
    container: z.string().min(1).describe("Container name to export to"),
    prefix: z.string().min(1).describe("Prefix to use for exported files"),
    format: z.string().optional().describe("File format"),
  })
  .strict();

const importSchema = z
  .object({
    files: z.array(z.string().min(1)).min(1).describe("Files to import"),
    format: z.string().optional().describe("File format"),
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
    startHourUtc: z.number().int(),
    maintenanceWindow: z.string().optional(),
  })
  .strict();

const patchScheduleSchema = z
  .object({ scheduleEntries: z.array(scheduleEntrySchema).min(1) })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

interface CacheInput {
  readonly name: string;
  readonly resourceGroupName: string;
  readonly subscriptionId?: string;
  readonly apiVersion?: string;
}

function cacheParams(input: CacheInput): CacheParams {
  return {
    name: input.name,
    resourceGroupName: input.resourceGroupName,
    subscriptionId: input.subscriptionId,
    apiVersion: input.apiVersion,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all of the available REST API operations of the Microsoft.Cache provider.",
      method: "GET",
      path: "/providers/Microsoft.Cache/operations",
      operationId: "Operations_List",
      inputSchema: azureSchema,
      handler: (input) =>
        run(azureSchema, input, async (parsed) =>
          client.operationsList({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "redis_list",
      description: "Gets all Redis caches in the specified subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Cache/Redis/",
      operationId: "Redis_List",
      inputSchema: azureSchema,
      handler: (input) =>
        run(azureSchema, input, async (parsed) =>
          client.redisList({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "redis_list_by_resource_group",
      description: "Lists all Redis caches in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/",
      operationId: "Redis_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed) =>
          client.redisListByResourceGroup(parsed as ResourceGroupParams)
        ),
    },
    {
      name: "firewall_rules_list",
      description: "Gets all firewall rules in the specified redis cache.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{cacheName}/firewallRules",
      operationId: "FirewallRules_List",
      inputSchema: cacheNameSchema,
      handler: (input) =>
        run(cacheNameSchema, input, async (parsed) => client.firewallRulesList(parsed as CacheNameParams)),
    },
    {
      name: "redis_firewall_rule_delete",
      description: "Deletes a single firewall rule in a specified redis cache.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{cacheName}/firewallRules/{ruleName}",
      operationId: "RedisFirewallRule_Delete",
      inputSchema: firewallRuleSchema,
      handler: (input) =>
        run(firewallRuleSchema, input, async (parsed) =>
          client.redisFirewallRuleDelete(parsed as FirewallRuleParams)
        ),
    },
    {
      name: "redis_firewall_rule_get",
      description: "Gets a single firewall rule in a specified redis cache.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{cacheName}/firewallRules/{ruleName}",
      operationId: "RedisFirewallRule_Get",
      inputSchema: firewallRuleSchema,
      handler: (input) =>
        run(firewallRuleSchema, input, async (parsed) =>
          client.redisFirewallRuleGet(parsed as FirewallRuleParams)
        ),
    },
    {
      name: "redis_firewall_rule_create_or_update",
      description: "Create or update a redis cache firewall rule.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{cacheName}/firewallRules/{ruleName}",
      operationId: "RedisFirewallRule_CreateOrUpdate",
      inputSchema: firewallRuleCreateSchema,
      handler: (input) =>
        run(firewallRuleCreateSchema, input, async (parsed) => {
          const body: RedisFirewallRule = { properties: parsed.properties };
          return client.redisFirewallRuleCreateOrUpdate(parsed as FirewallRuleParams, body);
        }),
    },
    {
      name: "redis_delete",
      description: "Deletes a Redis cache.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}",
      operationId: "Redis_Delete",
      inputSchema: cacheSchema,
      handler: (input) => run(cacheSchema, input, async (parsed) => client.redisDelete(cacheParams(parsed))),
    },
    {
      name: "redis_get",
      description: "Gets a Redis cache (resource description).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}",
      operationId: "Redis_Get",
      inputSchema: cacheSchema,
      handler: (input) => run(cacheSchema, input, async (parsed) => client.redisGet(cacheParams(parsed))),
    },
    {
      name: "redis_update",
      description: "Update an existing Redis cache.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}",
      operationId: "Redis_Update",
      inputSchema: cacheSchema.merge(updateParametersSchema),
      handler: (input) =>
        run(cacheSchema.merge(updateParametersSchema), input, async (parsed) => {
          const body: RedisUpdateParameters = { tags: parsed.tags, properties: parsed.properties };
          return client.redisUpdate(cacheParams(parsed), body);
        }),
    },
    {
      name: "redis_create",
      description: "Create or replace an existing Redis cache.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}",
      operationId: "Redis_Create",
      inputSchema: cacheSchema.merge(createParametersSchema),
      handler: (input) =>
        run(cacheSchema.merge(createParametersSchema), input, async (parsed) => {
          const body: RedisCreateParameters = {
            location: parsed.location,
            tags: parsed.tags,
            properties: parsed.properties,
          };
          return client.redisCreate(cacheParams(parsed), body);
        }),
    },
    {
      name: "redis_export_data",
      description: "Export data from the redis cache to blobs in a container.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/export",
      operationId: "Redis_ExportData",
      inputSchema: cacheSchema.merge(exportSchema),
      handler: (input) =>
        run(cacheSchema.merge(exportSchema), input, async (parsed) => {
          const body: ExportRDBParameters = {
            container: parsed.container,
            prefix: parsed.prefix,
            format: parsed.format,
          };
          return client.redisExportData(cacheParams(parsed), body);
        }),
    },
    {
      name: "redis_force_reboot",
      description: "Reboot specified Redis node(s). This operation requires write permission to the cache resource.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/forceReboot",
      operationId: "Redis_ForceReboot",
      inputSchema: cacheSchema.merge(rebootParametersSchema),
      handler: (input) =>
        run(cacheSchema.merge(rebootParametersSchema), input, async (parsed) => {
          const body: RedisRebootParameters = { rebootType: parsed.rebootType, shardId: parsed.shardId };
          return client.redisForceReboot(cacheParams(parsed), body);
        }),
    },
    {
      name: "redis_import_data",
      description: "Import data into Redis cache.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/import",
      operationId: "Redis_ImportData",
      inputSchema: cacheSchema.merge(importSchema),
      handler: (input) =>
        run(cacheSchema.merge(importSchema), input, async (parsed) => {
          const body: ImportRDBParameters = { files: parsed.files, format: parsed.format };
          return client.redisImportData(cacheParams(parsed), body);
        }),
    },
    {
      name: "redis_list_keys",
      description: "Retrieve a Redis cache's access keys. This operation requires write permission.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/listKeys",
      operationId: "Redis_ListKeys",
      inputSchema: cacheSchema,
      handler: (input) => run(cacheSchema, input, async (parsed) => client.redisListKeys(cacheParams(parsed))),
    },
    {
      name: "patch_schedules_delete",
      description: "Deletes the patching schedule of a redis cache (requires Premium SKU).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/patchSchedules/default",
      operationId: "PatchSchedules_Delete",
      inputSchema: cacheSchema,
      handler: (input) =>
        run(cacheSchema, input, async (parsed) => client.patchSchedulesDelete(cacheParams(parsed))),
    },
    {
      name: "patch_schedules_get",
      description: "Gets the patching schedule of a redis cache (requires Premium SKU).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/patchSchedules/default",
      operationId: "PatchSchedules_Get",
      inputSchema: cacheSchema,
      handler: (input) => run(cacheSchema, input, async (parsed) => client.patchSchedulesGet(cacheParams(parsed))),
    },
    {
      name: "patch_schedules_create_or_update",
      description: "Create or replace the patching schedule for Redis cache (requires Premium SKU).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/patchSchedules/default",
      operationId: "PatchSchedules_CreateOrUpdate",
      inputSchema: cacheSchema.merge(patchScheduleSchema),
      handler: (input) =>
        run(cacheSchema.merge(patchScheduleSchema), input, async (parsed) => {
          const body: RedisPatchSchedule = { properties: { scheduleEntries: parsed.scheduleEntries } };
          return client.patchSchedulesCreateOrUpdate(cacheParams(parsed), body);
        }),
    },
    {
      name: "redis_regenerate_key",
      description: "Regenerate Redis cache's access keys. This operation requires write permission.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/regenerateKey",
      operationId: "Redis_RegenerateKey",
      inputSchema: cacheSchema.merge(regenerateKeySchema),
      handler: (input) =>
        run(cacheSchema.merge(regenerateKeySchema), input, async (parsed) => {
          const body: RedisRegenerateKeyParameters = { keyType: parsed.keyType };
          return client.redisRegenerateKey(cacheParams(parsed), body);
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
