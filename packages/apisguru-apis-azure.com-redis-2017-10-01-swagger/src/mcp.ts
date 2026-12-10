import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type NotificationListResponse,
  type OperationListResult,
  type RedisAccessKeys,
  type RedisFirewallRule,
  type RedisFirewallRuleListResult,
  type RedisForceRebootResponse,
  type RedisLinkedServerWithProperties,
  type RedisLinkedServerWithPropertiesList,
  type RedisListResult,
  type RedisPatchSchedule,
  type RedisPatchScheduleListResult,
  type RedisResource,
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

const SERVER_NAME = "apisguru-apis-azure.com-redis-2017-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const RG = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis";
const CACHE = `${RG}/{name}`;

const OPERATIONS_PATH = "/providers/Microsoft.Cache/operations";
const CHECK_NAME_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Cache/CheckNameAvailability";
const SUBSCRIPTION_LIST_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Cache/Redis";
const GROUP_LIST_PATH = RG;
const FIREWALL_LIST_PATH = `${RG}/{cacheName}/firewallRules`;
const FIREWALL_RULE_PATH = `${RG}/{cacheName}/firewallRules/{ruleName}`;
const PATCH_SCHEDULES_PATH = `${RG}/{cacheName}/patchSchedules`;
const CACHE_PATH = CACHE;
const EXPORT_PATH = `${CACHE}/export`;
const FORCE_REBOOT_PATH = `${CACHE}/forceReboot`;
const IMPORT_PATH = `${CACHE}/import`;
const LINKED_LIST_PATH = `${CACHE}/linkedServers`;
const LINKED_SERVER_PATH = `${CACHE}/linkedServers/{linkedServerName}`;
const LIST_KEYS_PATH = `${CACHE}/listKeys`;
const UPGRADE_NOTIFICATIONS_PATH = `${CACHE}/listUpgradeNotifications`;
const PATCH_SCHEDULE_PATH = `${CACHE}/patchSchedules/{default}`;
const REGENERATE_KEY_PATH = `${CACHE}/regenerateKey`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2017-10-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const cacheNameSchema = z.string().min(1).describe("The name of the Redis cache");

const operationsSchema = z.object({ apiVersion: apiVersionSchema }).strict();

const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const cacheNameParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    cacheName: cacheNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const redisSchema = z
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
    ruleName: z.string().min(1).describe("The name of the firewall rule"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const linkedServerSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: cacheNameSchema,
    linkedServerName: z.string().min(1).describe("The name of the linked server"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const skuSchema = z
  .object({
    name: z.enum(["Basic", "Standard", "Premium"]).optional(),
    family: z.enum(["C", "P"]).optional(),
    capacity: z.number().int().optional(),
  })
  .strict();

const commonPropertiesFields = {
  enableNonSslPort: z.boolean().optional(),
  redisConfiguration: z.record(z.string()).optional(),
  shardCount: z.number().int().optional(),
  tenantSettings: z.record(z.string()).optional(),
};

const checkNameAvailabilityBodySchema = z
  .object({ name: z.string().optional(), type: z.string().optional() })
  .strict();

const createBodySchema = z
  .object({
    location: z.string().min(1),
    properties: z
      .object({
        sku: skuSchema,
        staticIP: z.string().optional(),
        subnetId: z.string().optional(),
        ...commonPropertiesFields,
      })
      .strict(),
    tags: z.record(z.string()).optional(),
    zones: z.array(z.string()).optional(),
  })
  .strict();

const updateBodySchema = z
  .object({
    properties: z.object({ sku: skuSchema.optional(), ...commonPropertiesFields }).strict().optional(),
    tags: z.record(z.string()).optional(),
  })
  .strict();

const exportBodySchema = z
  .object({
    container: z.string().optional(),
    format: z.string().optional(),
    prefix: z.string().optional(),
  })
  .strict();

const importBodySchema = z
  .object({ files: z.array(z.string()).optional(), format: z.string().optional() })
  .strict();

const rebootBodySchema = z
  .object({
    rebootType: z.enum(["PrimaryNode", "SecondaryNode", "AllNodes"]),
    shardId: z.number().int().optional(),
  })
  .strict();

const regenerateKeyBodySchema = z
  .object({ keyType: z.enum(["Primary", "Secondary"]) })
  .strict();

const firewallRuleBodySchema = z
  .object({
    properties: z
      .object({ startIP: z.string().optional(), endIP: z.string().optional() })
      .strict(),
  })
  .strict();

const linkedServerBodySchema = z
  .object({
    properties: z
      .object({
        linkedRedisCacheId: z.string().optional(),
        linkedRedisCacheLocation: z.string().optional(),
        serverRole: z.enum(["Primary", "Secondary"]).optional(),
      })
      .strict(),
  })
  .strict();

const patchScheduleBodySchema = z
  .object({
    properties: z
      .object({
        scheduleEntries: z
          .array(
            z
              .object({
                dayOfWeek: z
                  .enum([
                    "Monday",
                    "Tuesday",
                    "Wednesday",
                    "Thursday",
                    "Friday",
                    "Saturday",
                    "Sunday",
                    "Everyday",
                    "Weekend",
                  ])
                  .optional(),
                maintenanceWindow: z.string().optional(),
                startHourUtc: z.number().int().optional(),
              })
              .strict()
          )
          .optional(),
      })
      .strict(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all available REST API operations of the Microsoft.Cache provider.",
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsSchema,
      handler: (input) =>
        run(
          operationsSchema,
          input,
          async (parsed): Promise<OperationListResult> =>
            client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "redis_check_name_availability",
      description: "Checks that the redis cache name is valid and is not already in use.",
      method: "POST",
      path: CHECK_NAME_PATH,
      operationId: "Redis_CheckNameAvailability",
      inputSchema: subscriptionSchema.extend({ body: checkNameAvailabilityBodySchema }).strict(),
      handler: (input) =>
        run(
          subscriptionSchema.extend({ body: checkNameAvailabilityBodySchema }).strict(),
          input,
          async (parsed): Promise<void> =>
            client.redisCheckNameAvailability({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
    },
    {
      name: "redis_list",
      description: "Gets all Redis caches in the specified subscription.",
      method: "GET",
      path: SUBSCRIPTION_LIST_PATH,
      operationId: "Redis_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<RedisListResult> =>
            client.redisList({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "redis_list_by_resource_group",
      description: "Lists all Redis caches in a resource group.",
      method: "GET",
      path: GROUP_LIST_PATH,
      operationId: "Redis_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(
          resourceGroupSchema,
          input,
          async (parsed): Promise<RedisListResult> =>
            client.redisListByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "firewall_rules_list_by_redis_resource",
      description: "Gets all firewall rules in the specified redis cache.",
      method: "GET",
      path: FIREWALL_LIST_PATH,
      operationId: "FirewallRules_ListByRedisResource",
      inputSchema: cacheNameParamsSchema,
      handler: (input) =>
        run(
          cacheNameParamsSchema,
          input,
          async (parsed): Promise<RedisFirewallRuleListResult> =>
            client.firewallRulesListByRedisResource({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              cacheName: parsed.cacheName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "firewall_rules_delete",
      description: "Deletes a single firewall rule in a specified redis cache.",
      method: "DELETE",
      path: FIREWALL_RULE_PATH,
      operationId: "FirewallRules_Delete",
      inputSchema: firewallRuleSchema,
      handler: (input) =>
        run(
          firewallRuleSchema,
          input,
          async (parsed): Promise<void> =>
            client.firewallRulesDelete({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              cacheName: parsed.cacheName,
              ruleName: parsed.ruleName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "firewall_rules_get",
      description: "Gets a single firewall rule in a specified redis cache.",
      method: "GET",
      path: FIREWALL_RULE_PATH,
      operationId: "FirewallRules_Get",
      inputSchema: firewallRuleSchema,
      handler: (input) =>
        run(
          firewallRuleSchema,
          input,
          async (parsed): Promise<RedisFirewallRule> =>
            client.firewallRulesGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              cacheName: parsed.cacheName,
              ruleName: parsed.ruleName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "firewall_rules_create_or_update",
      description: "Create or update a redis cache firewall rule.",
      method: "PUT",
      path: FIREWALL_RULE_PATH,
      operationId: "FirewallRules_CreateOrUpdate",
      inputSchema: firewallRuleSchema.extend({ body: firewallRuleBodySchema }).strict(),
      handler: (input) =>
        run(
          firewallRuleSchema.extend({ body: firewallRuleBodySchema }).strict(),
          input,
          async (parsed): Promise<RedisFirewallRule> =>
            client.firewallRulesCreateOrUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              cacheName: parsed.cacheName,
              ruleName: parsed.ruleName,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
    },
    {
      name: "patch_schedules_list_by_redis_resource",
      description: "Gets all patch schedules in the specified redis cache (there is only one).",
      method: "GET",
      path: PATCH_SCHEDULES_PATH,
      operationId: "PatchSchedules_ListByRedisResource",
      inputSchema: cacheNameParamsSchema,
      handler: (input) =>
        run(
          cacheNameParamsSchema,
          input,
          async (parsed): Promise<RedisPatchScheduleListResult> =>
            client.patchSchedulesListByRedisResource({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              cacheName: parsed.cacheName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "redis_delete",
      description: "Deletes a Redis cache.",
      method: "DELETE",
      path: CACHE_PATH,
      operationId: "Redis_Delete",
      inputSchema: redisSchema,
      handler: (input) =>
        run(
          redisSchema,
          input,
          async (parsed): Promise<void> =>
            client.redisDelete({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "redis_get",
      description: "Gets a Redis cache (resource description).",
      method: "GET",
      path: CACHE_PATH,
      operationId: "Redis_Get",
      inputSchema: redisSchema,
      handler: (input) =>
        run(
          redisSchema,
          input,
          async (parsed): Promise<RedisResource> =>
            client.redisGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "redis_update",
      description: "Update an existing Redis cache.",
      method: "PATCH",
      path: CACHE_PATH,
      operationId: "Redis_Update",
      inputSchema: redisSchema.extend({ body: updateBodySchema }).strict(),
      handler: (input) =>
        run(
          redisSchema.extend({ body: updateBodySchema }).strict(),
          input,
          async (parsed): Promise<RedisResource> =>
            client.redisUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
    },
    {
      name: "redis_create",
      description: "Create or replace (overwrite/recreate, with potential downtime) an existing Redis cache.",
      method: "PUT",
      path: CACHE_PATH,
      operationId: "Redis_Create",
      inputSchema: redisSchema.extend({ body: createBodySchema }).strict(),
      handler: (input) =>
        run(
          redisSchema.extend({ body: createBodySchema }).strict(),
          input,
          async (parsed): Promise<RedisResource> =>
            client.redisCreate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
    },
    {
      name: "redis_export_data",
      description: "Export data from the redis cache to blobs in a container.",
      method: "POST",
      path: EXPORT_PATH,
      operationId: "Redis_ExportData",
      inputSchema: redisSchema.extend({ body: exportBodySchema }).strict(),
      handler: (input) =>
        run(
          redisSchema.extend({ body: exportBodySchema }).strict(),
          input,
          async (parsed): Promise<void> =>
            client.redisExportData({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
    },
    {
      name: "redis_force_reboot",
      description: "Reboot specified Redis node(s). This operation requires write permission to the cache resource.",
      method: "POST",
      path: FORCE_REBOOT_PATH,
      operationId: "Redis_ForceReboot",
      inputSchema: redisSchema.extend({ body: rebootBodySchema }).strict(),
      handler: (input) =>
        run(
          redisSchema.extend({ body: rebootBodySchema }).strict(),
          input,
          async (parsed): Promise<RedisForceRebootResponse> =>
            client.redisForceReboot({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
    },
    {
      name: "redis_import_data",
      description: "Import data into Redis cache.",
      method: "POST",
      path: IMPORT_PATH,
      operationId: "Redis_ImportData",
      inputSchema: redisSchema.extend({ body: importBodySchema }).strict(),
      handler: (input) =>
        run(
          redisSchema.extend({ body: importBodySchema }).strict(),
          input,
          async (parsed): Promise<void> =>
            client.redisImportData({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
    },
    {
      name: "linked_server_list",
      description: "Gets the list of linked servers associated with this redis cache (requires Premium SKU).",
      method: "GET",
      path: LINKED_LIST_PATH,
      operationId: "LinkedServer_List",
      inputSchema: redisSchema,
      handler: (input) =>
        run(
          redisSchema,
          input,
          async (parsed): Promise<RedisLinkedServerWithPropertiesList> =>
            client.linkedServerList({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "linked_server_delete",
      description: "Deletes the linked server from a redis cache (requires Premium SKU).",
      method: "DELETE",
      path: LINKED_SERVER_PATH,
      operationId: "LinkedServer_Delete",
      inputSchema: linkedServerSchema,
      handler: (input) =>
        run(
          linkedServerSchema,
          input,
          async (parsed): Promise<void> =>
            client.linkedServerDelete({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              linkedServerName: parsed.linkedServerName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "linked_server_get",
      description: "Gets detailed information about a linked server of a redis cache (requires Premium SKU).",
      method: "GET",
      path: LINKED_SERVER_PATH,
      operationId: "LinkedServer_Get",
      inputSchema: linkedServerSchema,
      handler: (input) =>
        run(
          linkedServerSchema,
          input,
          async (parsed): Promise<RedisLinkedServerWithProperties> =>
            client.linkedServerGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              linkedServerName: parsed.linkedServerName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "linked_server_create",
      description: "Adds a linked server to the Redis cache (requires Premium SKU).",
      method: "PUT",
      path: LINKED_SERVER_PATH,
      operationId: "LinkedServer_Create",
      inputSchema: linkedServerSchema.extend({ body: linkedServerBodySchema }).strict(),
      handler: (input) =>
        run(
          linkedServerSchema.extend({ body: linkedServerBodySchema }).strict(),
          input,
          async (parsed): Promise<RedisLinkedServerWithProperties> =>
            client.linkedServerCreate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              linkedServerName: parsed.linkedServerName,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
    },
    {
      name: "redis_list_keys",
      description: "Retrieve a Redis cache's access keys. This operation requires write permission.",
      method: "POST",
      path: LIST_KEYS_PATH,
      operationId: "Redis_ListKeys",
      inputSchema: redisSchema,
      handler: (input) =>
        run(
          redisSchema,
          input,
          async (parsed): Promise<RedisAccessKeys> =>
            client.redisListKeys({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "redis_list_upgrade_notifications",
      description: "Gets any upgrade notifications for a Redis cache within the last `history` minutes.",
      method: "GET",
      path: UPGRADE_NOTIFICATIONS_PATH,
      operationId: "Redis_ListUpgradeNotifications",
      inputSchema: redisSchema
        .extend({
          history: z.number().describe("How many minutes in the past to look for upgrade notifications"),
        })
        .strict(),
      handler: (input) =>
        run(
          redisSchema
            .extend({
              history: z.number().describe("How many minutes in the past to look for upgrade notifications"),
            })
            .strict(),
          input,
          async (parsed): Promise<NotificationListResponse> =>
            client.redisListUpgradeNotifications({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              apiVersion: parsed.apiVersion,
              history: parsed.history,
            })
        ),
    },
    {
      name: "patch_schedules_delete",
      description: "Deletes the patching schedule of a redis cache (requires Premium SKU).",
      method: "DELETE",
      path: PATCH_SCHEDULE_PATH,
      operationId: "PatchSchedules_Delete",
      inputSchema: redisSchema,
      handler: (input) =>
        run(
          redisSchema,
          input,
          async (parsed): Promise<void> =>
            client.patchSchedulesDelete({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              defaultName: "default",
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "patch_schedules_get",
      description: "Gets the patching schedule of a redis cache (requires Premium SKU).",
      method: "GET",
      path: PATCH_SCHEDULE_PATH,
      operationId: "PatchSchedules_Get",
      inputSchema: redisSchema,
      handler: (input) =>
        run(
          redisSchema,
          input,
          async (parsed): Promise<RedisPatchSchedule> =>
            client.patchSchedulesGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              defaultName: "default",
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "patch_schedules_create_or_update",
      description: "Create or replace the patching schedule for Redis cache (requires Premium SKU).",
      method: "PUT",
      path: PATCH_SCHEDULE_PATH,
      operationId: "PatchSchedules_CreateOrUpdate",
      inputSchema: redisSchema.extend({ body: patchScheduleBodySchema }).strict(),
      handler: (input) =>
        run(
          redisSchema.extend({ body: patchScheduleBodySchema }).strict(),
          input,
          async (parsed): Promise<RedisPatchSchedule> =>
            client.patchSchedulesCreateOrUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              defaultName: "default",
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
    },
    {
      name: "redis_regenerate_key",
      description: "Regenerate Redis cache's access keys. This operation requires write permission.",
      method: "POST",
      path: REGENERATE_KEY_PATH,
      operationId: "Redis_RegenerateKey",
      inputSchema: redisSchema.extend({ body: regenerateKeyBodySchema }).strict(),
      handler: (input) =>
        run(
          redisSchema.extend({ body: regenerateKeyBodySchema }).strict(),
          input,
          async (parsed): Promise<RedisAccessKeys> =>
            client.redisRegenerateKey({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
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
