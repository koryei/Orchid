import { z } from "zod";
import {
  ApiError,
  RedisClient,
  type ClientOptions,
  type RedisCreateOrUpdateParameters,
  type RedisListKeysResult,
  type RedisListResult,
  type RedisRebootParameters,
  type RedisRegenerateKeyParameters,
  type RedisResource,
  type RedisResourceWithAccessKey,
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

const SERVER_NAME = "apisguru-apis-azure.com-redis-2015-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z.string().min(1).describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");
const resourceGroupName = z.string().min(1).describe("The name of the resource group");
const cacheName = z.string().min(1).describe("The name of the Redis cache");
const tags = z.record(z.string()).describe("Resource tags");

const skuSchema = z
  .object({
    name: z.enum(["Basic", "Standard", "Premium"]).describe("What type of Redis cache to deploy"),
    family: z.enum(["C", "P"]).describe("Which family to use"),
    capacity: z.number().int().describe("What size of Redis cache to deploy"),
  })
  .strict();

const redisPropertiesSchema = z
  .object({
    enableNonSslPort: z.boolean().optional().describe("Enable the non-SSL Redis server port (6379)"),
    redisConfiguration: z.record(z.string()).optional().describe("All Redis settings, e.g. maxmemory-policy"),
    redisVersion: z.string().optional().describe("Deprecated Redis version parameter"),
    shardCount: z.number().int().optional().describe("Number of shards for a Premium cluster cache"),
    sku: skuSchema,
    staticIP: z.string().optional().describe("Static IP when deployed inside an existing virtual network"),
    subnet: z.string().optional().describe("Subnet when deployed inside an existing virtual network"),
    tenantSettings: z.record(z.string()).optional().describe("Tenant settings"),
    virtualNetwork: z.string().optional().describe("Exact ARM resource id of the virtual network"),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    name: cacheName,
    location: z.string().min(1).describe("Resource location"),
    tags: tags.optional(),
    properties: redisPropertiesSchema,
  })
  .strict();

const rebootSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    name: cacheName,
    rebootType: z.enum(["PrimaryNode", "SecondaryNode", "AllNodes"]).describe("Which Redis node(s) to reboot"),
    shardId: z.number().int().optional().describe("Id of the shard to reboot when clustering is enabled"),
  })
  .strict();

const regenerateKeySchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    name: cacheName,
    keyType: z.enum(["Primary", "Secondary"]).describe("Which Redis access key to reset"),
  })
  .strict();

const cacheTargetSchema = z.object({ subscriptionId, resourceGroupName, name: cacheName }).strict();
const resourceGroupTargetSchema = z.object({ subscriptionId, resourceGroupName }).strict();
const subscriptionTargetSchema = z.object({ subscriptionId }).strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: RedisClient): readonly McpTool[] {
  return [
    {
      name: "redis_list",
      description: "Gets all Redis caches in the specified subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Cache/Redis/",
      operationId: "Redis_List",
      inputSchema: subscriptionTargetSchema,
      handler: (input) =>
        run(subscriptionTargetSchema, input, async (parsed): Promise<RedisListResult> => client.list(parsed.subscriptionId)),
    },
    {
      name: "redis_list_by_resource_group",
      description: "Gets all Redis caches in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/",
      operationId: "Redis_ListByResourceGroup",
      inputSchema: resourceGroupTargetSchema,
      handler: (input) =>
        run(
          resourceGroupTargetSchema,
          input,
          async (parsed): Promise<RedisListResult> =>
            client.listByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "redis_delete",
      description: "Deletes a Redis cache.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}",
      operationId: "Redis_Delete",
      inputSchema: cacheTargetSchema,
      handler: (input) =>
        run(cacheTargetSchema, input, async (parsed): Promise<null> => {
          await client.remove(parsed.subscriptionId, parsed.resourceGroupName, parsed.name);
          return null;
        }),
    },
    {
      name: "redis_get",
      description: "Gets a Redis cache (resource description).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}",
      operationId: "Redis_Get",
      inputSchema: cacheTargetSchema,
      handler: (input) =>
        run(
          cacheTargetSchema,
          input,
          async (parsed): Promise<RedisResource> =>
            client.get(parsed.subscriptionId, parsed.resourceGroupName, parsed.name)
        ),
    },
    {
      name: "redis_create_or_update",
      description: "Create a Redis cache, or replace an existing cache.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}",
      operationId: "Redis_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<RedisResourceWithAccessKey> => {
            const parameters: RedisCreateOrUpdateParameters = {
              location: parsed.location,
              properties: parsed.properties,
            };
            if (parsed.tags !== undefined) {
              parameters.tags = parsed.tags;
            }
            return client.createOrUpdate(parsed.subscriptionId, parsed.resourceGroupName, parsed.name, parameters);
          }
        ),
    },
    {
      name: "redis_force_reboot",
      description: "Reboot specified Redis node(s). Requires write permission; data loss is possible.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/forceReboot",
      operationId: "Redis_ForceReboot",
      inputSchema: rebootSchema,
      handler: (input) =>
        run(rebootSchema, input, async (parsed): Promise<null> => {
          const parameters: RedisRebootParameters = { rebootType: parsed.rebootType };
          if (parsed.shardId !== undefined) {
            parameters.shardId = parsed.shardId;
          }
          await client.forceReboot(parsed.subscriptionId, parsed.resourceGroupName, parsed.name, parameters);
          return null;
        }),
    },
    {
      name: "redis_list_keys",
      description: "Retrieve a Redis cache's access keys. Requires write permission.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/listKeys",
      operationId: "Redis_ListKeys",
      inputSchema: cacheTargetSchema,
      handler: (input) =>
        run(
          cacheTargetSchema,
          input,
          async (parsed): Promise<RedisListKeysResult> =>
            client.listKeys(parsed.subscriptionId, parsed.resourceGroupName, parsed.name)
        ),
    },
    {
      name: "redis_regenerate_key",
      description: "Regenerate the access keys for a Redis cache. Requires write permission.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/regenerateKey",
      operationId: "Redis_RegenerateKey",
      inputSchema: regenerateKeySchema,
      handler: (input) =>
        run(regenerateKeySchema, input, async (parsed): Promise<RedisListKeysResult> => {
          const parameters: RedisRegenerateKeyParameters = { keyType: parsed.keyType };
          return client.regenerateKey(parsed.subscriptionId, parsed.resourceGroupName, parsed.name, parameters);
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: RedisClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new RedisClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new RedisClient());

export type { ClientOptions };
