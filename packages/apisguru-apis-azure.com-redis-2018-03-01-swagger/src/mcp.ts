import { z } from "zod";
import { boundedInput } from "./security";
import { errorResult, safeMessage, textResult } from "./mcp.head";
import { OrchidClient, type ClientOptions } from "./client";
import {
  CACHE_BASE,
  RESOURCE_GROUP_BASE,
  SERVER_NAME,
  SERVER_VERSION,
  SUBSCRIPTION_BASE,
  apiVersionSchema,
  cacheOnlySchema,
  cacheNameSchema,
  checkNameSchema,
  createParametersSchema,
  exportSchema,
  firewallRulePropertiesSchema,
  firewallRuleSchema,
  importSchema,
  linkedServerCreateSchema,
  linkedServerSchema,
  patchScheduleSchema,
  rebootSchema,
  regenerateKeySchema,
  resourceGroupNameSchema,
  resourceGroupOnlySchema,
  subscriptionIdSchema,
  subscriptionOnlySchema,
  updateParametersSchema,
  upgradeNotificationsSchema,
  type McpServer,
  type McpTool,
  type McpToolResult,
} from "./mcp.types";
import type {
  CheckNameAvailabilityParameters,
  ExportRDBParameters,
  ImportRDBParameters,
  RedisAccessKeys,
  RedisCreateParameters,
  RedisFirewallRule,
  RedisFirewallRuleCreateParameters,
  RedisForceRebootResponse,
  RedisLinkedServerCreateParameters,
  RedisLinkedServerWithProperties,
  RedisPatchSchedule,
  RedisRebootParameters,
  RedisRegenerateKeyParameters,
  RedisResource,
  RedisUpdateParameters,
} from "./client";

interface ToolSpec<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (input: z.infer<Schema>) => Promise<unknown>;
}

/**
 * Wrap a Zod schema so it first rejects oversized, over-nested or
 * prototype-poisoning input before the (linear-time) field validators run.
 */
function bounded<Schema extends z.ZodTypeAny>(schema: Schema): Schema {
  const guard = z.preprocess((value, ctx) => {
    if (!boundedInput(value)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Input rejected: oversized, over-nested or unsafe keys",
      });
      return z.NEVER;
    }
    return value;
  }, schema);
  return guard as unknown as Schema;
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

function coreTools(client: OrchidClient): readonly McpTool[] {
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
      inputSchema: bounded(checkNameSchema),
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
      execute: (input) => client.listRedisByResourceGroup(input.resourceGroupName, { apiVersion: input.apiVersion }),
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
      inputSchema: firewallRuleSchema.extend({ properties: firewallRulePropertiesSchema }).strict(),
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
  ];
}

function cacheTools(client: OrchidClient): readonly McpTool[] {
  return [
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
  ];
}

function linkedTools(client: OrchidClient): readonly McpTool[] {
  return [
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
  ];
}

function scheduleTools(client: OrchidClient): readonly McpTool[] {
  return [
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [...coreTools(client), ...cacheTools(client), ...linkedTools(client), ...scheduleTools(client)];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((entry) => ({ name: entry.name, description: entry.description, inputSchema: entry.inputSchema })),
    callTool: async (name, input) => {
      const entry = tools.find((candidate) => candidate.name === name);
      if (!entry) {
        return { content: [{ type: "text", text: `Unknown tool: ${safeMessage(name)}` }], isError: true };
      }
      return entry.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
