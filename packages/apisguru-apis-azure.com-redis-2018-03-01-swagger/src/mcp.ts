import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CheckNameAvailabilityParameters,
  type ClientOptions,
  type ExportRDBParameters,
  type ImportRDBParameters,
  type RedisAccessKeys,
  type RedisCreateParameters,
  type RedisFirewallRule,
  type RedisFirewallRuleCreateParameters,
  type RedisForceRebootResponse,
  type RedisLinkedServerCreateParameters,
  type RedisLinkedServerWithProperties,
  type RedisPatchSchedule,
  type RedisRebootParameters,
  type RedisRegenerateKeyParameters,
  type RedisResource,
  type RedisUpdateParameters,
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

/** Semantic MCP server exposing every operation of the Azure Redis Cache API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-redis-2018-03-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Cache";
const RESOURCE_GROUP_BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache";
const CACHE_BASE = `${RESOURCE_GROUP_BASE}/Redis/{name}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Gets subscription credentials which uniquely identify the Microsoft Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client Api Version override (defaults to 2018-03-01)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group");

const cacheNameSchema = z
  .string()
  .min(1)
  .max(63)
  .regex(/^[A-Za-z0-9][A-Za-z0-9-]*$/)
  .describe("The name of the Redis cache");

const ruleNameSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("The name of the firewall rule");

const linkedServerNameSchema = z
  .string()
  .min(1)
  .max(63)
  .describe("The name of the linked server that is being added to the Redis cache");

const subscriptionOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const cacheOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: cacheNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const firewallRuleSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    cacheName: cacheNameSchema,
    ruleName: ruleNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const linkedServerSchema = z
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

const commonPropertiesSchema = z
  .object({
    enableNonSslPort: z.boolean().optional().describe("Specifies whether the non-ssl Redis server port is enabled"),
    minimumTlsVersion: z.enum(["1.0", "1.1", "1.2"]).optional().describe("Requires clients to use a TLS version"),
    redisConfiguration: z.record(z.string()).optional().describe("All Redis Settings"),
    shardCount: z.number().int().min(0).optional().describe("The number of shards on a Premium Cluster Cache"),
    tenantSettings: z.record(z.string()).optional().describe("A dictionary of tenant settings"),
  })
  .strict();

const createPropertiesSchema = commonPropertiesSchema
  .extend({
    sku: skuSchema,
    staticIP: z
      .string()
      .regex(/^\d+\.\d+\.\d+\.\d+$/)
      .optional()
      .describe("Static IP address when deploying inside an existing Virtual Network"),
    subnetId: z.string().min(1).optional().describe("The full resource ID of a subnet in a virtual network"),
  })
  .strict();

const createParametersSchema = z
  .object({
    location: z.string().min(1).describe("The geo-location where the resource lives"),
    properties: createPropertiesSchema,
    tags: z.record(z.string()).optional().describe("Resource tags"),
    zones: z.array(z.string()).optional().describe("Availability zones for the resource"),
  })
  .strict();

const updateParametersSchema = z
  .object({
    properties: commonPropertiesSchema
      .extend({ sku: skuSchema.optional() })
      .strict()
      .optional(),
    tags: z.record(z.string()).optional().describe("Resource tags"),
  })
  .strict();

const firewallRulePropertiesSchema = z
  .object({
    startIP: z.string().min(1).describe("Lowest IP address included in the range"),
    endIP: z.string().min(1).describe("Highest IP address included in the range"),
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
    maintenanceWindow: z.string().optional().describe("ISO8601 timespan for cache patching"),
    startHourUtc: z.number().int().min(0).max(23).describe("Start hour after which patching can start"),
  })
  .strict();

const patchScheduleSchema = z
  .object({
    properties: z
      .object({ scheduleEntries: z.array(scheduleEntrySchema).min(1) })
      .strict(),
  })
  .strict();

const rebootSchema = z
  .object({
    rebootType: z.enum(["PrimaryNode", "SecondaryNode", "AllNodes"]),
    shardId: z.number().int().min(0).optional(),
  })
  .strict();

const regenerateKeySchema = z.object({ keyType: z.enum(["Primary", "Secondary"]) }).strict();

const linkedServerCreateSchema = z
  .object({
    properties: z
      .object({
        linkedRedisCacheId: z.string().min(1).describe("Fully qualified resourceId of the linked redis cache"),
        linkedRedisCacheLocation: z.string().min(1).describe("Location of the linked redis cache"),
        serverRole: z.enum(["Primary", "Secondary"]).describe("Role of the linked server"),
      })
      .strict(),
  })
  .strict();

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

const checkNameSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    name: z.string().min(1).describe("Resource name"),
    type: z.string().min(1).describe("Resource type, e.g. Microsoft.Cache/redis"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const upgradeNotificationsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: cacheNameSchema,
    history: z.number().min(0).describe("How many minutes in the past to look for upgrade notifications"),
    apiVersion: apiVersionSchema,
  })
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

interface ToolSpec<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (input: z.infer<Schema>) => Promise<unknown>;
}

function defineTool<Schema extends z.ZodTypeAny>(spec: ToolSpec<Schema>): McpTool<Schema> {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      let parsed: z.infer<Schema>;
      try {
        parsed = spec.inputSchema.parse(input);
      } catch (error) {
        return errorResult(error);
      }
      try {
        return textResult(await spec.execute(parsed));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool({
      name: "operations_list",
      description: "Lists all of the available REST API operations of the Microsoft.Cache provider.",
      method: "GET",
      path: "/providers/Microsoft.Cache/operations",
      operationId: "Operations_List",
      inputSchema: z.object({ apiVersion: apiVersionSchema }).strict(),
      execute: (input) => client.listOperations({ apiVersion: input.apiVersion }),
    }),
    defineTool({
      name: "redis_check_name_availability",
      description: "Checks that the redis cache name is valid and is not already in use.",
      method: "POST",
      path: `${SUBSCRIPTION_BASE}/CheckNameAvailability`,
      operationId: "Redis_CheckNameAvailability",
      inputSchema: checkNameSchema,
      execute: (input) => {
        const body: CheckNameAvailabilityParameters = { name: input.name, type: input.type };
        return client.checkNameAvailability(body, { apiVersion: input.apiVersion });
      },
    }),
    defineTool({
      name: "redis_list",
      description: "Gets all Redis caches in the specified subscription.",
      method: "GET",
      path: `${SUBSCRIPTION_BASE}/Redis`,
      operationId: "Redis_List",
      inputSchema: subscriptionOnlySchema,
      execute: (input) => client.listRedis({ apiVersion: input.apiVersion }),
    }),
    defineTool({
      name: "redis_list_by_resource_group",
      description: "Lists all Redis caches in a resource group.",
      method: "GET",
      path: `${RESOURCE_GROUP_BASE}/Redis`,
      operationId: "Redis_ListByResourceGroup",
      inputSchema: resourceGroupOnlySchema,
      execute: (input) =>
        client.listRedisByResourceGroup(input.resourceGroupName, { apiVersion: input.apiVersion }),
    }),
    defineTool({
      name: "firewall_rules_list_by_redis_resource",
      description: "Gets all firewall rules in the specified redis cache.",
      method: "GET",
      path: `${RESOURCE_GROUP_BASE}/Redis/{cacheName}/firewallRules`,
      operationId: "FirewallRules_ListByRedisResource",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          cacheName: cacheNameSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      execute: (input) =>
        client.listFirewallRules(input.cacheName, input.resourceGroupName, { apiVersion: input.apiVersion }),
    }),
    defineTool({
      name: "firewall_rules_get",
      description: "Gets a single firewall rule in a specified redis cache.",
      method: "GET",
      path: `${RESOURCE_GROUP_BASE}/Redis/{cacheName}/firewallRules/{ruleName}`,
      operationId: "FirewallRules_Get",
      inputSchema: firewallRuleSchema,
      execute: (input): Promise<RedisFirewallRule> =>
        client.getFirewallRule(
          { resourceGroupName: input.resourceGroupName, cacheName: input.cacheName, ruleName: input.ruleName },
          { apiVersion: input.apiVersion }
        ),
    }),
    defineTool({
      name: "firewall_rules_create_or_update",
      description: "Create or update a redis cache firewall rule.",
      method: "PUT",
      path: `${RESOURCE_GROUP_BASE}/Redis/{cacheName}/firewallRules/{ruleName}`,
      operationId: "FirewallRules_CreateOrUpdate",
      inputSchema: firewallRuleSchema
        .extend({ properties: firewallRulePropertiesSchema })
        .strict(),
      execute: (input): Promise<RedisFirewallRule> => {
        const body: RedisFirewallRuleCreateParameters = { properties: input.properties };
        return client.createOrUpdateFirewallRule(
          { resourceGroupName: input.resourceGroupName, cacheName: input.cacheName, ruleName: input.ruleName },
          body,
          { apiVersion: input.apiVersion }
        );
      },
    }),
    defineTool({
      name: "firewall_rules_delete",
      description: "Deletes a single firewall rule in a specified redis cache.",
      method: "DELETE",
      path: `${RESOURCE_GROUP_BASE}/Redis/{cacheName}/firewallRules/{ruleName}`,
      operationId: "FirewallRules_Delete",
      inputSchema: firewallRuleSchema,
      execute: async (input): Promise<null> => {
        await client.deleteFirewallRule(
          { resourceGroupName: input.resourceGroupName, cacheName: input.cacheName, ruleName: input.ruleName },
          { apiVersion: input.apiVersion }
        );
        return null;
      },
    }),
    defineTool({
      name: "patch_schedules_list_by_redis_resource",
      description: "Gets all patch schedules in the specified redis cache (there is only one).",
      method: "GET",
      path: `${RESOURCE_GROUP_BASE}/Redis/{cacheName}/patchSchedules`,
      operationId: "PatchSchedules_ListByRedisResource",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          cacheName: cacheNameSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      execute: (input) =>
        client.listPatchSchedulesByRedisResource(input.cacheName, input.resourceGroupName, {
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool({
      name: "redis_get",
      description: "Gets a Redis cache (resource description).",
      method: "GET",
      path: CACHE_BASE,
      operationId: "Redis_Get",
      inputSchema: cacheOnlySchema,
      execute: (input): Promise<RedisResource> =>
        client.getRedis(
          { resourceGroupName: input.resourceGroupName, name: input.name },
          { apiVersion: input.apiVersion }
        ),
    }),
    defineTool({
      name: "redis_create",
      description: "Create or replace an existing Redis cache (long running operation).",
      method: "PUT",
      path: CACHE_BASE,
      operationId: "Redis_Create",
      inputSchema: cacheOnlySchema.extend({ parameters: createParametersSchema }).strict(),
      execute: (input): Promise<RedisResource> => {
        const body: RedisCreateParameters = input.parameters;
        return client.createRedis(
          { resourceGroupName: input.resourceGroupName, name: input.name },
          body,
          { apiVersion: input.apiVersion }
        );
      },
    }),
    defineTool({
      name: "redis_update",
      description: "Update an existing Redis cache.",
      method: "PATCH",
      path: CACHE_BASE,
      operationId: "Redis_Update",
      inputSchema: cacheOnlySchema.extend({ parameters: updateParametersSchema }).strict(),
      execute: (input): Promise<RedisResource> => {
        const body: RedisUpdateParameters = input.parameters;
        return client.updateRedis(
          { resourceGroupName: input.resourceGroupName, name: input.name },
          body,
          { apiVersion: input.apiVersion }
        );
      },
    }),
    defineTool({
      name: "redis_delete",
      description: "Deletes a Redis cache (long running operation).",
      method: "DELETE",
      path: CACHE_BASE,
      operationId: "Redis_Delete",
      inputSchema: cacheOnlySchema,
      execute: async (input): Promise<null> => {
        await client.deleteRedis(
          { resourceGroupName: input.resourceGroupName, name: input.name },
          { apiVersion: input.apiVersion }
        );
        return null;
      },
    }),
    defineTool({
      name: "redis_export_data",
      description: "Export data from the redis cache to blobs in a container (long running operation).",
      method: "POST",
      path: `${CACHE_BASE}/export`,
      operationId: "Redis_ExportData",
      inputSchema: cacheOnlySchema.extend({ parameters: exportSchema }).strict(),
      execute: async (input): Promise<null> => {
        const body: ExportRDBParameters = input.parameters;
        await client.exportData(
          { resourceGroupName: input.resourceGroupName, name: input.name },
          body,
          { apiVersion: input.apiVersion }
        );
        return null;
      },
    }),
    defineTool({
      name: "redis_import_data",
      description: "Import data into Redis cache (long running operation).",
      method: "POST",
      path: `${CACHE_BASE}/import`,
      operationId: "Redis_ImportData",
      inputSchema: cacheOnlySchema.extend({ parameters: importSchema }).strict(),
      execute: async (input): Promise<null> => {
        const body: ImportRDBParameters = input.parameters;
        await client.importData(
          { resourceGroupName: input.resourceGroupName, name: input.name },
          body,
          { apiVersion: input.apiVersion }
        );
        return null;
      },
    }),
    defineTool({
      name: "redis_force_reboot",
      description: "Reboot specified Redis node(s). This operation requires write permission to the cache resource.",
      method: "POST",
      path: `${CACHE_BASE}/forceReboot`,
      operationId: "Redis_ForceReboot",
      inputSchema: cacheOnlySchema.extend({ parameters: rebootSchema }).strict(),
      execute: (input): Promise<RedisForceRebootResponse> => {
        const body: RedisRebootParameters = input.parameters;
        return client.forceReboot(
          { resourceGroupName: input.resourceGroupName, name: input.name },
          body,
          { apiVersion: input.apiVersion }
        );
      },
    }),
    defineTool({
      name: "redis_list_keys",
      description: "Retrieve a Redis cache's access keys. This operation requires write permission.",
      method: "POST",
      path: `${CACHE_BASE}/listKeys`,
      operationId: "Redis_ListKeys",
      inputSchema: cacheOnlySchema,
      execute: (input): Promise<RedisAccessKeys> =>
        client.listKeys(
          { resourceGroupName: input.resourceGroupName, name: input.name },
          { apiVersion: input.apiVersion }
        ),
    }),
    defineTool({
      name: "redis_list_upgrade_notifications",
      description: "Gets any upgrade notifications for a Redis cache.",
      method: "GET",
      path: `${CACHE_BASE}/listUpgradeNotifications`,
      operationId: "Redis_ListUpgradeNotifications",
      inputSchema: upgradeNotificationsSchema,
      execute: (input) =>
        client.listUpgradeNotifications(
          { resourceGroupName: input.resourceGroupName, name: input.name },
          input.history,
          { apiVersion: input.apiVersion }
        ),
    }),
    defineTool({
      name: "redis_regenerate_key",
      description: "Regenerate Redis cache's access keys. This operation requires write permission.",
      method: "POST",
      path: `${CACHE_BASE}/regenerateKey`,
      operationId: "Redis_RegenerateKey",
      inputSchema: cacheOnlySchema.extend({ parameters: regenerateKeySchema }).strict(),
      execute: (input): Promise<RedisAccessKeys> => {
        const body: RedisRegenerateKeyParameters = input.parameters;
        return client.regenerateKey(
          { resourceGroupName: input.resourceGroupName, name: input.name },
          body,
          { apiVersion: input.apiVersion }
        );
      },
    }),
    defineTool({
      name: "linked_server_list",
      description: "Gets the list of linked servers associated with this redis cache (requires Premium SKU).",
      method: "GET",
      path: `${CACHE_BASE}/linkedServers`,
      operationId: "LinkedServer_List",
      inputSchema: cacheOnlySchema,
      execute: (input) =>
        client.listLinkedServers(
          { resourceGroupName: input.resourceGroupName, name: input.name },
          { apiVersion: input.apiVersion }
        ),
    }),
    defineTool({
      name: "linked_server_get",
      description: "Gets the detailed information about a linked server of a redis cache (requires Premium SKU).",
      method: "GET",
      path: `${CACHE_BASE}/linkedServers/{linkedServerName}`,
      operationId: "LinkedServer_Get",
      inputSchema: linkedServerSchema,
      execute: (input): Promise<RedisLinkedServerWithProperties> =>
        client.getLinkedServer(
          {
            resourceGroupName: input.resourceGroupName,
            name: input.name,
            linkedServerName: input.linkedServerName,
          },
          { apiVersion: input.apiVersion }
        ),
    }),
    defineTool({
      name: "linked_server_create",
      description: "Adds a linked server to the Redis cache (requires Premium SKU, long running operation).",
      method: "PUT",
      path: `${CACHE_BASE}/linkedServers/{linkedServerName}`,
      operationId: "LinkedServer_Create",
      inputSchema: linkedServerSchema.extend({ parameters: linkedServerCreateSchema }).strict(),
      execute: (input): Promise<RedisLinkedServerWithProperties> => {
        const body: RedisLinkedServerCreateParameters = input.parameters;
        return client.createLinkedServer(
          {
            resourceGroupName: input.resourceGroupName,
            name: input.name,
            linkedServerName: input.linkedServerName,
          },
          body,
          { apiVersion: input.apiVersion }
        );
      },
    }),
    defineTool({
      name: "linked_server_delete",
      description: "Deletes the linked server from a redis cache (requires Premium SKU).",
      method: "DELETE",
      path: `${CACHE_BASE}/linkedServers/{linkedServerName}`,
      operationId: "LinkedServer_Delete",
      inputSchema: linkedServerSchema,
      execute: async (input): Promise<null> => {
        await client.deleteLinkedServer(
          {
            resourceGroupName: input.resourceGroupName,
            name: input.name,
            linkedServerName: input.linkedServerName,
          },
          { apiVersion: input.apiVersion }
        );
        return null;
      },
    }),
    defineTool({
      name: "patch_schedules_get",
      description: "Gets the patching schedule of a redis cache (requires Premium SKU).",
      method: "GET",
      path: `${CACHE_BASE}/patchSchedules/{default}`,
      operationId: "PatchSchedules_Get",
      inputSchema: cacheOnlySchema,
      execute: (input): Promise<RedisPatchSchedule> =>
        client.getPatchSchedule(
          { resourceGroupName: input.resourceGroupName, name: input.name },
          { apiVersion: input.apiVersion }
        ),
    }),
    defineTool({
      name: "patch_schedules_create_or_update",
      description: "Create or replace the patching schedule for Redis cache (requires Premium SKU).",
      method: "PUT",
      path: `${CACHE_BASE}/patchSchedules/{default}`,
      operationId: "PatchSchedules_CreateOrUpdate",
      inputSchema: cacheOnlySchema.extend({ parameters: patchScheduleSchema }).strict(),
      execute: (input): Promise<RedisPatchSchedule> => {
        const body: RedisPatchSchedule = input.parameters;
        return client.createOrUpdatePatchSchedule(
          { resourceGroupName: input.resourceGroupName, name: input.name },
          body,
          { apiVersion: input.apiVersion }
        );
      },
    }),
    defineTool({
      name: "patch_schedules_delete",
      description: "Deletes the patching schedule of a redis cache (requires Premium SKU).",
      method: "DELETE",
      path: `${CACHE_BASE}/patchSchedules/{default}`,
      operationId: "PatchSchedules_Delete",
      inputSchema: cacheOnlySchema,
      execute: async (input): Promise<null> => {
        await client.deletePatchSchedule(
          { resourceGroupName: input.resourceGroupName, name: input.name },
          { apiVersion: input.apiVersion }
        );
        return null;
      },
    }),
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
