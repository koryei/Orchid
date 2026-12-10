import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type JsonObject } from "./client";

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

/** Semantic MCP server exposing every operation of the Azure Redis Cache Service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-redis-2019-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const RG = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis";
const CACHE = `${RG}/{name}`;
const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Cache";
const OPERATIONS_PATH = "/providers/Microsoft.Cache/operations";
const CHECK_NAME_PATH = `${SUBSCRIPTION_PATH}/CheckNameAvailability`;
const SUBSCRIPTION_REDIS_PATH = `${SUBSCRIPTION_PATH}/Redis`;
const FIREWALL_RULES_PATH = `${RG}/{cacheName}/firewallRules`;
const FIREWALL_RULE_PATH = `${FIREWALL_RULES_PATH}/{ruleName}`;
const PATCH_SCHEDULES_PATH = `${RG}/{cacheName}/patchSchedules`;
const PATCH_SCHEDULE_PATH = `${CACHE}/patchSchedules/{default}`;
const LINKED_SERVERS_PATH = `${CACHE}/linkedServers`;
const LINKED_SERVER_PATH = `${LINKED_SERVERS_PATH}/{linkedServerName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-07-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const nameSchema = z.string().min(1).describe("The name of the Redis cache");

const cacheNameSchema = z.string().min(1).describe("The name of the Redis cache");

const ruleNameSchema = z.string().min(1).describe("The name of the firewall rule");

const linkedServerNameSchema = z
  .string()
  .min(1)
  .describe("The name of the linked server added to the Redis cache");

const historySchema = z
  .number()
  .describe("How many minutes in the past to look for upgrade notifications");

const bodySchema = z
  .custom<JsonObject>((value) => typeof value === "object" && value !== null && !Array.isArray(value), {
    message: "Expected a JSON object request body",
  })
  .describe("JSON request body as defined by the OpenAPI document");

const operationsListSchema = z.object({ apiVersion: apiVersionSchema }).strict();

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

const cacheSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: nameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const cacheBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: nameSchema,
    apiVersion: apiVersionSchema,
    body: bodySchema,
  })
  .strict();

const subscriptionBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
    body: bodySchema,
  })
  .strict();

const firewallRuleListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    cacheName: cacheNameSchema,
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

const firewallRuleBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    cacheName: cacheNameSchema,
    ruleName: ruleNameSchema,
    apiVersion: apiVersionSchema,
    body: bodySchema,
  })
  .strict();

const patchScheduleSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: nameSchema,
    defaultName: z
      .literal("default")
      .optional()
      .describe("Default string modeled as parameter for auto generation to work correctly"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const patchScheduleBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: nameSchema,
    defaultName: z.literal("default").optional(),
    apiVersion: apiVersionSchema,
    body: bodySchema,
  })
  .strict();

const linkedServerSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: nameSchema,
    linkedServerName: linkedServerNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const linkedServerBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: nameSchema,
    linkedServerName: linkedServerNameSchema,
    apiVersion: apiVersionSchema,
    body: bodySchema,
  })
  .strict();

const upgradeNotificationsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: nameSchema,
    history: historySchema,
    apiVersion: apiVersionSchema,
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
      description: "Lists all of the available REST API operations of the Microsoft.Cache provider.",
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed) =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "redis_check_name_availability",
      description: "Checks that the redis cache name is valid and is not already in use.",
      method: "POST",
      path: CHECK_NAME_PATH,
      operationId: "Redis_CheckNameAvailability",
      inputSchema: subscriptionBodySchema,
      handler: (input) =>
        run(subscriptionBodySchema, input, async (parsed) =>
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
      path: SUBSCRIPTION_REDIS_PATH,
      operationId: "Redis_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed) =>
          client.redisList({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "redis_list_by_resource_group",
      description: "Lists all Redis caches in a resource group.",
      method: "GET",
      path: RG,
      operationId: "Redis_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed) =>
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
      path: FIREWALL_RULES_PATH,
      operationId: "FirewallRules_ListByRedisResource",
      inputSchema: firewallRuleListSchema,
      handler: (input) =>
        run(firewallRuleListSchema, input, async (parsed) =>
          client.firewallRulesListByRedisResource({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            cacheName: parsed.cacheName,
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
        run(firewallRuleSchema, input, async (parsed) =>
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
      inputSchema: firewallRuleBodySchema,
      handler: (input) =>
        run(firewallRuleBodySchema, input, async (parsed) =>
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
      name: "firewall_rules_delete",
      description: "Deletes a single firewall rule in a specified redis cache.",
      method: "DELETE",
      path: FIREWALL_RULE_PATH,
      operationId: "FirewallRules_Delete",
      inputSchema: firewallRuleSchema,
      handler: (input) =>
        run(firewallRuleSchema, input, async (parsed) =>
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
      name: "patch_schedules_list_by_redis_resource",
      description: "Gets all patch schedules in the specified redis cache (there is only one).",
      method: "GET",
      path: PATCH_SCHEDULES_PATH,
      operationId: "PatchSchedules_ListByRedisResource",
      inputSchema: firewallRuleListSchema,
      handler: (input) =>
        run(firewallRuleListSchema, input, async (parsed) =>
          client.patchSchedulesListByRedisResource({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            cacheName: parsed.cacheName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "redis_get",
      description: "Gets a Redis cache (resource description).",
      method: "GET",
      path: CACHE,
      operationId: "Redis_Get",
      inputSchema: cacheSchema,
      handler: (input) =>
        run(cacheSchema, input, async (parsed) =>
          client.redisGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "redis_create",
      description: "Create or replace (overwrite/recreate, with potential downtime) an existing Redis cache.",
      method: "PUT",
      path: CACHE,
      operationId: "Redis_Create",
      inputSchema: cacheBodySchema,
      handler: (input) =>
        run(cacheBodySchema, input, async (parsed) =>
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
      name: "redis_update",
      description: "Update an existing Redis cache.",
      method: "PATCH",
      path: CACHE,
      operationId: "Redis_Update",
      inputSchema: cacheBodySchema,
      handler: (input) =>
        run(cacheBodySchema, input, async (parsed) =>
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
      name: "redis_delete",
      description: "Deletes a Redis cache.",
      method: "DELETE",
      path: CACHE,
      operationId: "Redis_Delete",
      inputSchema: cacheSchema,
      handler: (input) =>
        run(cacheSchema, input, async (parsed) =>
          client.redisDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "redis_export_data",
      description: "Export data from the redis cache to blobs in a container.",
      method: "POST",
      path: `${CACHE}/export`,
      operationId: "Redis_ExportData",
      inputSchema: cacheBodySchema,
      handler: (input) =>
        run(cacheBodySchema, input, async (parsed) =>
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
      name: "redis_import_data",
      description: "Import data into Redis cache.",
      method: "POST",
      path: `${CACHE}/import`,
      operationId: "Redis_ImportData",
      inputSchema: cacheBodySchema,
      handler: (input) =>
        run(cacheBodySchema, input, async (parsed) =>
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
      name: "redis_force_reboot",
      description: "Reboot specified Redis node(s). This operation requires write permission to the cache resource.",
      method: "POST",
      path: `${CACHE}/forceReboot`,
      operationId: "Redis_ForceReboot",
      inputSchema: cacheBodySchema,
      handler: (input) =>
        run(cacheBodySchema, input, async (parsed) =>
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
      name: "redis_list_keys",
      description: "Retrieve a Redis cache's access keys. This operation requires write permission to the cache.",
      method: "POST",
      path: `${CACHE}/listKeys`,
      operationId: "Redis_ListKeys",
      inputSchema: cacheSchema,
      handler: (input) =>
        run(cacheSchema, input, async (parsed) =>
          client.redisListKeys({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "redis_regenerate_key",
      description: "Regenerate Redis cache's access keys. This operation requires write permission to the cache.",
      method: "POST",
      path: `${CACHE}/regenerateKey`,
      operationId: "Redis_RegenerateKey",
      inputSchema: cacheBodySchema,
      handler: (input) =>
        run(cacheBodySchema, input, async (parsed) =>
          client.redisRegenerateKey({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "redis_list_upgrade_notifications",
      description: "Gets upgrade notifications for a Redis cache within a given time range.",
      method: "GET",
      path: `${CACHE}/listUpgradeNotifications`,
      operationId: "Redis_ListUpgradeNotifications",
      inputSchema: upgradeNotificationsSchema,
      handler: (input) =>
        run(upgradeNotificationsSchema, input, async (parsed) =>
          client.redisListUpgradeNotifications({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            history: parsed.history,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "linked_server_list",
      description: "Gets the list of linked servers associated with this redis cache (requires Premium SKU).",
      method: "GET",
      path: LINKED_SERVERS_PATH,
      operationId: "LinkedServer_List",
      inputSchema: cacheSchema,
      handler: (input) =>
        run(cacheSchema, input, async (parsed) =>
          client.linkedServerList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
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
        run(linkedServerSchema, input, async (parsed) =>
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
      inputSchema: linkedServerBodySchema,
      handler: (input) =>
        run(linkedServerBodySchema, input, async (parsed) =>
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
      name: "linked_server_delete",
      description: "Deletes the linked server from a redis cache (requires Premium SKU).",
      method: "DELETE",
      path: LINKED_SERVER_PATH,
      operationId: "LinkedServer_Delete",
      inputSchema: linkedServerSchema,
      handler: (input) =>
        run(linkedServerSchema, input, async (parsed) =>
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
      name: "patch_schedules_get",
      description: "Gets the patching schedule of a redis cache (requires Premium SKU).",
      method: "GET",
      path: PATCH_SCHEDULE_PATH,
      operationId: "PatchSchedules_Get",
      inputSchema: patchScheduleSchema,
      handler: (input) =>
        run(patchScheduleSchema, input, async (parsed) =>
          client.patchSchedulesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            defaultName: parsed.defaultName,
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
      inputSchema: patchScheduleBodySchema,
      handler: (input) =>
        run(patchScheduleBodySchema, input, async (parsed) =>
          client.patchSchedulesCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            defaultName: parsed.defaultName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "patch_schedules_delete",
      description: "Deletes the patching schedule of a redis cache (requires Premium SKU).",
      method: "DELETE",
      path: PATCH_SCHEDULE_PATH,
      operationId: "PatchSchedules_Delete",
      inputSchema: patchScheduleSchema,
      handler: (input) =>
        run(patchScheduleSchema, input, async (parsed) =>
          client.patchSchedulesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            defaultName: parsed.defaultName,
            apiVersion: parsed.apiVersion,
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
