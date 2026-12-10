import { z } from "zod";
import {
  ApiError,
  RedisManagementClient,
  type ClientOptions,
  type ExportRDBParameters,
  type ImportRDBParameters,
  type RedisCreateParameters,
  type RedisFirewallRule,
  type RedisLinkedServerCreateParameters,
  type RedisPatchSchedule,
  type RedisRebootParameters,
  type RedisRegenerateKeyParameters,
  type RedisUpdateParameters,
  type RequestOptions,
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

const SERVER_NAME = "apisguru-apis-azure.com-redis-2017-02-01-swagger";
const SERVER_VERSION = "2017-02-01";

const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const cacheName = z.string().min(1).describe("The name of the Redis cache.");
const ruleName = z.string().min(1).describe("The name of the firewall rule.");
const linkedServerName = z.string().min(1).describe("The name of the linked server.");

const tags = z.record(z.string()).describe("Resource tags.");

const sku = z
  .object({
    name: z.enum(["Basic", "Standard", "Premium"]).describe("The type of Redis cache to deploy."),
    family: z.enum(["C", "P"]).describe("C = Basic/Standard, P = Premium."),
    capacity: z.number().int().min(0).describe("The size of the Redis cache to deploy."),
  })
  .strict();

const redisProperties = z
  .object({
    enableNonSslPort: z.boolean().optional().describe("Whether the non-ssl port (6379) is enabled."),
    redisConfiguration: z.record(z.string()).optional().describe("All Redis settings, e.g. maxmemory-policy."),
    shardCount: z.number().int().min(0).optional().describe("Shards for a Premium Cluster Cache."),
    staticIP: z.string().optional().describe("Static IP address inside an existing virtual network."),
    subnetId: z.string().optional().describe("Full resource ID of the subnet to deploy into."),
    tenantSettings: z.record(z.string()).optional().describe("Tenant settings."),
  })
  .strict();

const firewallRuleBody = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        startIP: z.string().min(1).describe("Lowest IP address included in the range."),
        endIP: z.string().min(1).describe("Highest IP address included in the range."),
      })
      .strict(),
  })
  .strict();

const exportBody = z
  .object({
    container: z.string().min(1).describe("Container name to export to."),
    prefix: z.string().min(1).describe("Prefix to use for exported files."),
    format: z.string().optional().describe("File format."),
  })
  .strict();

const importBody = z
  .object({
    files: z.array(z.string().min(1)).min(1).describe("Files to import."),
    format: z.string().optional().describe("File format."),
  })
  .strict();

const rebootBody = z
  .object({
    rebootType: z
      .enum(["PrimaryNode", "SecondaryNode", "AllNodes"])
      .describe("Which Redis node(s) to reboot. Data loss is possible."),
    shardId: z.number().int().min(0).optional().describe("Shard ID to reboot when clustering is enabled."),
  })
  .strict();

const linkedServerBody = z
  .object({
    properties: z
      .object({
        linkedRedisCacheId: z.string().min(1).describe("Fully qualified resourceId of the linked cache."),
        linkedRedisCacheLocation: z.string().min(1).describe("Location of the linked cache."),
        serverRole: z.enum(["Primary", "Secondary"]).describe("Role of the linked server."),
      })
      .strict(),
  })
  .strict();

const patchScheduleBody = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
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
                  .describe("Day of the week when a cache can be patched."),
                startHourUtc: z.number().int().min(0).max(23).describe("Start hour after which patching can start."),
                maintenanceWindow: z.string().optional().describe("ISO8601 timespan for the patch window."),
              })
              .strict()
          )
          .min(1)
          .describe("List of patch schedules for the cache."),
      })
      .strict(),
  })
  .strict();

const regenerateKeyBody = z
  .object({
    keyType: z.enum(["Primary", "Secondary"]).describe("The Redis access key to regenerate."),
  })
  .strict();

const createBody = z
  .object({
    location: z.string().min(1).describe("The geo-location where the resource lives."),
    tags: tags.optional(),
    properties: redisProperties
      .extend({ sku })
      .describe("Properties supplied to the create Redis operation."),
  })
  .strict();

const updateBody = z
  .object({
    properties: redisProperties.extend({ sku: sku.optional() }).optional(),
    tags: tags.optional(),
  })
  .strict();

const emptyInput = z.object({}).strict();
const cachePathInput = z.object({ resourceGroupName, name: cacheName }).strict();
const firewallPathInput = z.object({ resourceGroupName, cacheName, ruleName }).strict();
const linkedServerPathInput = z.object({ resourceGroupName, name: cacheName, linkedServerName }).strict();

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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

interface ToolSpec {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: z.ZodTypeAny;
  readonly exec: (client: RedisManagementClient, input: unknown) => Promise<unknown>;
}

const TOOL_SPECS: readonly ToolSpec[] = [
  {
    name: "operations_list",
    description: "Lists all available REST API operations of the Microsoft.Cache provider.",
    method: "GET",
    path: "/providers/Microsoft.Cache/operations",
    operationId: "Operations_List",
    schema: emptyInput,
    exec: (client) => client.operationsList(),
  },
  {
    name: "redis_list",
    description: "Gets all Redis caches in the specified subscription.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Cache/Redis/",
    operationId: "Redis_List",
    schema: emptyInput,
    exec: (client) => client.redisList(),
  },
  {
    name: "redis_list_by_resource_group",
    description: "Lists all Redis caches in a resource group.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/",
    operationId: "Redis_ListByResourceGroup",
    schema: z.object({ resourceGroupName }).strict(),
    exec: (client, input) =>
      client.redisListByResourceGroup(z.object({ resourceGroupName }).strict().parse(input).resourceGroupName),
  },
  {
    name: "firewall_rules_list_by_redis_resource",
    description: "Gets all firewall rules in the specified Redis cache.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{cacheName}/firewallRules",
    operationId: "FirewallRules_ListByRedisResource",
    schema: z.object({ resourceGroupName, cacheName }).strict(),
    exec: (client, input) => {
      const parsed = z.object({ resourceGroupName, cacheName }).strict().parse(input);
      return client.firewallRulesListByRedisResource(parsed.resourceGroupName, parsed.cacheName);
    },
  },
  {
    name: "firewall_rules_delete",
    description: "Deletes a single firewall rule in a specified Redis cache.",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{cacheName}/firewallRules/{ruleName}",
    operationId: "FirewallRules_Delete",
    schema: firewallPathInput,
    exec: (client, input) => {
      const parsed = firewallPathInput.parse(input);
      return client.firewallRulesDelete(parsed.resourceGroupName, parsed.cacheName, parsed.ruleName);
    },
  },
  {
    name: "firewall_rules_get",
    description: "Gets a single firewall rule in a specified Redis cache.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{cacheName}/firewallRules/{ruleName}",
    operationId: "FirewallRules_Get",
    schema: firewallPathInput,
    exec: (client, input) => {
      const parsed = firewallPathInput.parse(input);
      return client.firewallRulesGet(parsed.resourceGroupName, parsed.cacheName, parsed.ruleName);
    },
  },
  {
    name: "firewall_rules_create_or_update",
    description: "Create or update a Redis cache firewall rule.",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{cacheName}/firewallRules/{ruleName}",
    operationId: "FirewallRules_CreateOrUpdate",
    schema: z.object({ resourceGroupName, cacheName, ruleName, body: firewallRuleBody }).strict(),
    exec: (client, input) => {
      const parsed = z.object({ resourceGroupName, cacheName, ruleName, body: firewallRuleBody }).strict().parse(input);
      return client.firewallRulesCreateOrUpdate(
        parsed.resourceGroupName,
        parsed.cacheName,
        parsed.ruleName,
        parsed.body as RedisFirewallRule
      );
    },
  },
  {
    name: "redis_delete",
    description: "Deletes a Redis cache.",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}",
    operationId: "Redis_Delete",
    schema: cachePathInput,
    exec: (client, input) => {
      const parsed = cachePathInput.parse(input);
      return client.redisDelete(parsed.resourceGroupName, parsed.name);
    },
  },
  {
    name: "redis_get",
    description: "Gets a Redis cache (resource description).",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}",
    operationId: "Redis_Get",
    schema: cachePathInput,
    exec: (client, input) => {
      const parsed = cachePathInput.parse(input);
      return client.redisGet(parsed.resourceGroupName, parsed.name);
    },
  },
  {
    name: "redis_update",
    description: "Update an existing Redis cache.",
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}",
    operationId: "Redis_Update",
    schema: z.object({ resourceGroupName, name: cacheName, body: updateBody }).strict(),
    exec: (client, input) => {
      const parsed = z.object({ resourceGroupName, name: cacheName, body: updateBody }).strict().parse(input);
      return client.redisUpdate(parsed.resourceGroupName, parsed.name, parsed.body as RedisUpdateParameters);
    },
  },
  {
    name: "redis_create",
    description: "Create or replace (overwrite/recreate, with potential downtime) an existing Redis cache.",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}",
    operationId: "Redis_Create",
    schema: z.object({ resourceGroupName, name: cacheName, body: createBody }).strict(),
    exec: (client, input) => {
      const parsed = z.object({ resourceGroupName, name: cacheName, body: createBody }).strict().parse(input);
      return client.redisCreate(parsed.resourceGroupName, parsed.name, parsed.body as RedisCreateParameters);
    },
  },
  {
    name: "redis_export_data",
    description: "Export data from the Redis cache to blobs in a container.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/export",
    operationId: "Redis_ExportData",
    schema: z.object({ resourceGroupName, name: cacheName, body: exportBody }).strict(),
    exec: (client, input) => {
      const parsed = z.object({ resourceGroupName, name: cacheName, body: exportBody }).strict().parse(input);
      return client.redisExportData(parsed.resourceGroupName, parsed.name, parsed.body as ExportRDBParameters);
    },
  },
  {
    name: "redis_force_reboot",
    description: "Reboot specified Redis node(s). Requires write permission; potential data loss.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/forceReboot",
    operationId: "Redis_ForceReboot",
    schema: z.object({ resourceGroupName, name: cacheName, body: rebootBody }).strict(),
    exec: (client, input) => {
      const parsed = z.object({ resourceGroupName, name: cacheName, body: rebootBody }).strict().parse(input);
      return client.redisForceReboot(parsed.resourceGroupName, parsed.name, parsed.body as RedisRebootParameters);
    },
  },
  {
    name: "redis_import_data",
    description: "Import data into the Redis cache.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/import",
    operationId: "Redis_ImportData",
    schema: z.object({ resourceGroupName, name: cacheName, body: importBody }).strict(),
    exec: (client, input) => {
      const parsed = z.object({ resourceGroupName, name: cacheName, body: importBody }).strict().parse(input);
      return client.redisImportData(parsed.resourceGroupName, parsed.name, parsed.body as ImportRDBParameters);
    },
  },
  {
    name: "redis_linked_server_list",
    description: "Gets the list of linked servers associated with this Redis cache (Premium SKU).",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/linkedServers",
    operationId: "RedisLinkedServer_List",
    schema: cachePathInput,
    exec: (client, input) => {
      const parsed = cachePathInput.parse(input);
      return client.redisLinkedServerList(parsed.resourceGroupName, parsed.name);
    },
  },
  {
    name: "redis_linked_server_delete",
    description: "Deletes the linked server from a Redis cache (Premium SKU).",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/linkedServers/{linkedServerName}",
    operationId: "RedisLinkedServer_Delete",
    schema: linkedServerPathInput,
    exec: (client, input) => {
      const parsed = linkedServerPathInput.parse(input);
      return client.redisLinkedServerDelete(parsed.resourceGroupName, parsed.name, parsed.linkedServerName);
    },
  },
  {
    name: "redis_linked_server_get",
    description: "Gets detailed information about a linked server of a Redis cache (Premium SKU).",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/linkedServers/{linkedServerName}",
    operationId: "RedisLinkedServer_Get",
    schema: linkedServerPathInput,
    exec: (client, input) => {
      const parsed = linkedServerPathInput.parse(input);
      return client.redisLinkedServerGet(parsed.resourceGroupName, parsed.name, parsed.linkedServerName);
    },
  },
  {
    name: "redis_linked_server_create",
    description: "Adds a linked server to the Redis cache (Premium SKU).",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/linkedServers/{linkedServerName}",
    operationId: "RedisLinkedServer_Create",
    schema: z.object({ resourceGroupName, name: cacheName, linkedServerName, body: linkedServerBody }).strict(),
    exec: (client, input) => {
      const parsed = z
        .object({ resourceGroupName, name: cacheName, linkedServerName, body: linkedServerBody })
        .strict()
        .parse(input);
      return client.redisLinkedServerCreate(
        parsed.resourceGroupName,
        parsed.name,
        parsed.linkedServerName,
        parsed.body as RedisLinkedServerCreateParameters
      );
    },
  },
  {
    name: "redis_list_keys",
    description: "Retrieve a Redis cache's access keys. Requires write permission.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/listKeys",
    operationId: "Redis_ListKeys",
    schema: cachePathInput,
    exec: (client, input) => {
      const parsed = cachePathInput.parse(input);
      return client.redisListKeys(parsed.resourceGroupName, parsed.name);
    },
  },
  {
    name: "patch_schedules_delete",
    description: "Deletes the patching schedule of a Redis cache (Premium SKU).",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/patchSchedules/default",
    operationId: "PatchSchedules_Delete",
    schema: cachePathInput,
    exec: (client, input) => {
      const parsed = cachePathInput.parse(input);
      return client.patchSchedulesDelete(parsed.resourceGroupName, parsed.name);
    },
  },
  {
    name: "patch_schedules_get",
    description: "Gets the patching schedule of a Redis cache (Premium SKU).",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/patchSchedules/default",
    operationId: "PatchSchedules_Get",
    schema: cachePathInput,
    exec: (client, input) => {
      const parsed = cachePathInput.parse(input);
      return client.patchSchedulesGet(parsed.resourceGroupName, parsed.name);
    },
  },
  {
    name: "patch_schedules_create_or_update",
    description: "Create or replace the patching schedule for the Redis cache (Premium SKU).",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/patchSchedules/default",
    operationId: "PatchSchedules_CreateOrUpdate",
    schema: z.object({ resourceGroupName, name: cacheName, body: patchScheduleBody }).strict(),
    exec: (client, input) => {
      const parsed = z.object({ resourceGroupName, name: cacheName, body: patchScheduleBody }).strict().parse(input);
      return client.patchSchedulesCreateOrUpdate(
        parsed.resourceGroupName,
        parsed.name,
        parsed.body as RedisPatchSchedule
      );
    },
  },
  {
    name: "redis_regenerate_key",
    description: "Regenerate the Redis cache's access keys. Requires write permission.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/regenerateKey",
    operationId: "Redis_RegenerateKey",
    schema: z.object({ resourceGroupName, name: cacheName, body: regenerateKeyBody }).strict(),
    exec: (client, input) => {
      const parsed = z.object({ resourceGroupName, name: cacheName, body: regenerateKeyBody }).strict().parse(input);
      return client.redisRegenerateKey(
        parsed.resourceGroupName,
        parsed.name,
        parsed.body as RedisRegenerateKeyParameters
      );
    },
  },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: RedisManagementClient): readonly McpTool[] {
  return TOOL_SPECS.map((spec): McpTool => ({
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.schema,
    handler: (input: unknown): Promise<McpToolResult> =>
      run(spec.schema, input, async (parsed): Promise<unknown> => spec.exec(client, parsed)),
  }));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: RedisManagementClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new RedisManagementClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new RedisManagementClient());

export type { ClientOptions, RequestOptions };
