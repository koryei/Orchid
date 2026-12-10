import { z } from "zod";
import {
  ApiError,
  StorageCacheClient,
  type ApiOperationListResult,
  type Cache,
  type CachesListResult,
  type LongRunningOperationResult,
  type ResourceSkusResult,
  type StorageTarget,
  type StorageTargetsResult,
  type UsageModelsResult,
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

/** Semantic MCP server exposing every operation of the Storage Cache API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-storagecache-2019-08-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("Target resource group.");
const cacheNameSchema = z
  .string()
  .min(1)
  .regex(/^[-0-9a-zA-Z_]{1,31}$/)
  .describe("Name of the cache.");
const storageTargetNameSchema = z
  .string()
  .min(1)
  .regex(/^[-0-9a-zA-Z_]{1,31}$/)
  .describe("Name of the storage target.");

const cachePropertiesSchema = z
  .object({
    cacheSizeGB: z.number().int().optional().describe("The size of this cache's cache, in GB."),
    health: z
      .object({
        state: z.string().optional().describe("Cache health state."),
        statusDescription: z.string().optional().describe("Describes explanation of state."),
      })
      .optional()
      .describe("An indication of cache health."),
    mountAddresses: z
      .array(z.string())
      .optional()
      .describe("IP addresses that can be used by clients mounting this cache."),
    provisioningState: z
      .enum(["Succeeded", "Failed", "Cancelled", "Creating", "Deleting", "Updating"])
      .optional()
      .describe("ARM provisioning state."),
    subnet: z.string().optional().describe("Subnet used for the cache."),
    upgradeStatus: z
      .object({
        currentFirmwareVersion: z.string().optional(),
        firmwareUpdateDeadline: z.string().optional(),
        firmwareUpdateStatus: z.string().optional(),
        lastFirmwareUpdate: z.string().optional(),
        pendingFirmwareVersion: z.string().optional(),
      })
      .optional()
      .describe("Properties describing the software upgrade state of the cache."),
  })
  .strict();

const cacheSchema: z.ZodType<Cache> = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Region name string."),
    name: z.string().optional().describe("Resource name."),
    tags: z.record(z.string()).optional().describe("ARM tags as name/value pairs."),
    type: z.string().optional().describe("Type for the cache."),
    properties: cachePropertiesSchema.optional().describe("Properties for the cache."),
    sku: z
      .object({ name: z.string().optional().describe("Sku name for this cache.") })
      .strict()
      .optional()
      .describe("Sku for the cache."),
  })
  .strict();

const namespaceJunctionSchema = z
  .object({
    namespacePath: z.string().optional().describe("Namespace path on a cache for a storage target."),
    nfsExport: z.string().optional().describe("NFS export where targetPath exists."),
    targetPath: z.string().optional().describe("Path in storage target to which namespacePath points."),
  })
  .strict();

const storageTargetSchema: z.ZodType<StorageTarget> = z
  .object({
    id: z.string().optional().describe("Resource Id."),
    location: z.string().optional().describe("Region name string."),
    name: z.string().optional().describe("Resource name."),
    tags: z.record(z.string()).optional().describe("ARM tags as name/value pairs."),
    type: z.string().optional().describe("Type for the storage target."),
    properties: z
      .object({
        clfs: z
          .object({ target: z.string().optional().describe("Storage container URL.") })
          .strict()
          .optional()
          .describe("Storage container for use as a CLFS StorageTarget."),
        junctions: z.array(namespaceJunctionSchema).optional().describe("Cache namespace associations."),
        nfs3: z
          .object({
            target: z.string().optional().describe("IP or name of an NFS Storage Target host."),
            usageModel: z.string().optional().describe("Primary usage model for this storage target."),
          })
          .strict()
          .optional()
          .describe("An NFS mount point for use as a StorageTarget."),
        provisioningState: z
          .enum(["Succeeded", "Failed", "Cancelled", "Creating", "Deleting", "Updating"])
          .optional()
          .describe("ARM provisioning state."),
        targetType: z
          .enum(["nfs3", "clfs", "unknown"])
          .optional()
          .describe("Type for storage target."),
        unknown: z
          .object({ unknownMap: z.record(z.string()).optional() })
          .strict()
          .optional()
          .describe("Storage container for use as an Unknown StorageTarget."),
      })
      .strict()
      .optional()
      .describe("Properties of the storage target."),
  })
  .strict();

const subscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const cacheScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    cacheName: cacheNameSchema,
  })
  .strict();

const cacheBodyScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    cacheName: cacheNameSchema,
    body: cacheSchema.describe("Object containing the user selectable properties of the cache."),
  })
  .strict();

const storageTargetScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    cacheName: cacheNameSchema,
    storageTargetName: storageTargetNameSchema,
  })
  .strict();

const storageTargetBodyScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    cacheName: cacheNameSchema,
    storageTargetName: storageTargetNameSchema,
    body: storageTargetSchema.describe("Object containing the definition of a storage target."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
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
export function createMcpTools(client: StorageCacheClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all of the available Storage Cache resource provider operations.",
      method: "GET",
      path: "/providers/Microsoft.StorageCache/operations",
      operationId: "Operations_List",
      inputSchema: z.object({}).strict(),
      handler: (input) =>
        run(z.object({}).strict(), input, async (): Promise<ApiOperationListResult> => client.listOperations()),
    },
    {
      name: "caches_list",
      description: "Returns all caches the user has access to under a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.StorageCache/caches",
      operationId: "Caches_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<CachesListResult> => client.listCaches(parsed.subscriptionId)
        ),
    },
    {
      name: "skus_list",
      description: "Gets the list of StorageCache.Cache SKUs available to this subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.StorageCache/skus",
      operationId: "Skus_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<ResourceSkusResult> => client.listSkus(parsed.subscriptionId)
        ),
    },
    {
      name: "usage_models_list",
      description: "Gets the list of cache usage models available to this subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.StorageCache/usageModels",
      operationId: "UsageModels_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<UsageModelsResult> => client.listUsageModels(parsed.subscriptionId)
        ),
    },
    {
      name: "caches_list_by_resource_group",
      description: "Returns all caches the user has access to under a resource group and subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches",
      operationId: "Caches_ListByResourceGroup",
      inputSchema: z
        .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
        .strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema }).strict(),
          input,
          async (parsed): Promise<CachesListResult> =>
            client.listCachesByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "caches_delete",
      description: "Schedules a cache for deletion.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}",
      operationId: "Caches_Delete",
      inputSchema: cacheScopeSchema,
      handler: (input) =>
        run(
          cacheScopeSchema,
          input,
          async (parsed): Promise<LongRunningOperationResult> =>
            client.deleteCache({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              cacheName: parsed.cacheName,
            })
        ),
    },
    {
      name: "caches_get",
      description: "Returns a cache.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}",
      operationId: "Caches_Get",
      inputSchema: cacheScopeSchema,
      handler: (input) =>
        run(
          cacheScopeSchema,
          input,
          async (parsed): Promise<Cache> =>
            client.getCache({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              cacheName: parsed.cacheName,
            })
        ),
    },
    {
      name: "caches_update",
      description: "Updates a cache instance.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}",
      operationId: "Caches_Update",
      inputSchema: cacheBodyScopeSchema,
      handler: (input) =>
        run(
          cacheBodyScopeSchema,
          input,
          async (parsed): Promise<Cache> =>
            client.updateCache(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                cacheName: parsed.cacheName,
              },
              parsed.body
            )
        ),
    },
    {
      name: "caches_create",
      description: "Creates or updates a cache instance.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}",
      operationId: "Caches_Create",
      inputSchema: cacheBodyScopeSchema,
      handler: (input) =>
        run(
          cacheBodyScopeSchema,
          input,
          async (parsed): Promise<Cache> =>
            client.createCache(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                cacheName: parsed.cacheName,
              },
              parsed.body
            )
        ),
    },
    {
      name: "caches_flush",
      description: "Tells a cache to write all dirty data to its storage targets.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/flush",
      operationId: "Caches_Flush",
      inputSchema: cacheScopeSchema,
      handler: (input) =>
        run(
          cacheScopeSchema,
          input,
          async (parsed): Promise<LongRunningOperationResult> =>
            client.flushCache({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              cacheName: parsed.cacheName,
            })
        ),
    },
    {
      name: "caches_start",
      description: "Tells a stopped cache to transition to the active state.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/start",
      operationId: "Caches_Start",
      inputSchema: cacheScopeSchema,
      handler: (input) =>
        run(
          cacheScopeSchema,
          input,
          async (parsed): Promise<LongRunningOperationResult> =>
            client.startCache({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              cacheName: parsed.cacheName,
            })
        ),
    },
    {
      name: "caches_stop",
      description: "Tells an active cache to transition to the stopped state.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/stop",
      operationId: "Caches_Stop",
      inputSchema: cacheScopeSchema,
      handler: (input) =>
        run(
          cacheScopeSchema,
          input,
          async (parsed): Promise<LongRunningOperationResult> =>
            client.stopCache({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              cacheName: parsed.cacheName,
            })
        ),
    },
    {
      name: "storage_targets_list_by_cache",
      description: "Returns the storage targets for this cache in the subscription and resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/storageTargets",
      operationId: "StorageTargets_ListByCache",
      inputSchema: cacheScopeSchema,
      handler: (input) =>
        run(
          cacheScopeSchema,
          input,
          async (parsed): Promise<StorageTargetsResult> =>
            client.listStorageTargets({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              cacheName: parsed.cacheName,
            })
        ),
    },
    {
      name: "storage_targets_delete",
      description: "Removes a storage target from a cache.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/storageTargets/{storageTargetName}",
      operationId: "StorageTargets_Delete",
      inputSchema: storageTargetScopeSchema,
      handler: (input) =>
        run(
          storageTargetScopeSchema,
          input,
          async (parsed): Promise<LongRunningOperationResult> =>
            client.deleteStorageTarget({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              cacheName: parsed.cacheName,
              storageTargetName: parsed.storageTargetName,
            })
        ),
    },
    {
      name: "storage_targets_get",
      description: "Returns a storage target from a cache.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/storageTargets/{storageTargetName}",
      operationId: "StorageTargets_Get",
      inputSchema: storageTargetScopeSchema,
      handler: (input) =>
        run(
          storageTargetScopeSchema,
          input,
          async (parsed): Promise<StorageTarget> =>
            client.getStorageTarget({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              cacheName: parsed.cacheName,
              storageTargetName: parsed.storageTargetName,
            })
        ),
    },
    {
      name: "storage_targets_update",
      description: "Updates a storage target.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/storageTargets/{storageTargetName}",
      operationId: "StorageTargets_Update",
      inputSchema: storageTargetBodyScopeSchema,
      handler: (input) =>
        run(
          storageTargetBodyScopeSchema,
          input,
          async (parsed): Promise<StorageTarget> =>
            client.updateStorageTarget(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                cacheName: parsed.cacheName,
                storageTargetName: parsed.storageTargetName,
              },
              parsed.body
            )
        ),
    },
    {
      name: "storage_targets_create",
      description: "Creates or updates a storage target.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/storageTargets/{storageTargetName}",
      operationId: "StorageTargets_Create",
      inputSchema: storageTargetBodyScopeSchema,
      handler: (input) =>
        run(
          storageTargetBodyScopeSchema,
          input,
          async (parsed): Promise<StorageTarget> =>
            client.createStorageTarget(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                cacheName: parsed.cacheName,
                storageTargetName: parsed.storageTargetName,
              },
              parsed.body
            )
        ),
    },
    {
      name: "caches_upgrade_firmware",
      description: "Tells a cache to upgrade its firmware.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/upgrade",
      operationId: "Caches_UpgradeFirmware",
      inputSchema: cacheScopeSchema,
      handler: (input) =>
        run(
          cacheScopeSchema,
          input,
          async (parsed): Promise<LongRunningOperationResult> =>
            client.upgradeFirmware({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              cacheName: parsed.cacheName,
            })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: StorageCacheClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new StorageCacheClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new StorageCacheClient());
