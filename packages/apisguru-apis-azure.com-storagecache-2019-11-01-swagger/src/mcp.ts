import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApiOperationListResult,
  type Cache,
  type CachesListResult,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Azure Storage Cache RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-storagecache-2019-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.StorageCache/operations";
const CACHES_SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.StorageCache/caches";
const SKUS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.StorageCache/skus";
const USAGE_MODELS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.StorageCache/usageModels";
const CACHES_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches";
const CACHE_PATH = `${CACHES_GROUP_PATH}/{cacheName}`;
const STORAGE_TARGETS_PATH = `${CACHE_PATH}/storageTargets`;
const STORAGE_TARGET_PATH = `${STORAGE_TARGETS_PATH}/{storageTargetName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-11-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("Target resource group");

const cacheNameSchema = z
  .string()
  .min(1)
  .max(31)
  .regex(/^[-0-9a-zA-Z_]{1,31}$/)
  .describe("Name of the Cache");

const storageTargetNameSchema = z
  .string()
  .min(1)
  .max(31)
  .regex(/^[-0-9a-zA-Z_]{1,31}$/)
  .describe("Name of the Storage Target");

const cacheBodySchema = z
  .object({
    location: z.string().optional().describe("Region name string"),
    properties: z
      .object({
        cacheSizeGB: z.number().int().optional().describe("The size of this Cache, in GB"),
        subnet: z.string().optional().describe("Subnet used for the Cache"),
      })
      .strict()
      .optional()
      .describe("Properties of the Cache"),
    sku: z.object({ name: z.string().optional() }).strict().optional().describe("SKU for the Cache"),
    tags: z.record(z.string(), z.unknown()).optional().describe("ARM tags as name/value pairs"),
  })
  .strict()
  .describe("Object containing the user-selectable properties of the Cache");

const storageTargetBodySchema = z
  .object({
    properties: z
      .object({
        clfs: z.object({ target: z.string().optional() }).strict().optional(),
        junctions: z
          .array(
            z
              .object({
                namespacePath: z.string().optional(),
                nfsExport: z.string().optional(),
                targetPath: z.string().optional(),
              })
              .strict()
          )
          .optional(),
        nfs3: z
          .object({
            target: z.string().regex(/^[-.0-9a-zA-Z]+$/).optional(),
            usageModel: z.string().optional(),
          })
          .strict()
          .optional(),
        targetType: z.enum(["nfs3", "clfs", "unknown"]).optional(),
        unknown: z.object({ unknownMap: z.record(z.string(), z.string()).optional() }).strict().optional(),
      })
      .strict()
      .optional()
      .describe("Properties of the Storage Target"),
  })
  .strict()
  .describe("Object containing the definition of a Storage Target");

const operationsListSchema = z.object({ apiVersion: apiVersionSchema }).strict();

const subscriptionListSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const cacheParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    cacheName: cacheNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const cacheBodyParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    cacheName: cacheNameSchema,
    apiVersion: apiVersionSchema,
    body: cacheBodySchema,
  })
  .strict();

const storageTargetParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    cacheName: cacheNameSchema,
    storageTargetName: storageTargetNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const storageTargetBodyParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    cacheName: cacheNameSchema,
    storageTargetName: storageTargetNameSchema,
    apiVersion: apiVersionSchema,
    body: storageTargetBodySchema,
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
      description:
        "Lists all of the available Storage Cache resource provider operations from GET " +
        `${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<ApiOperationListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "caches_list",
      description: `Returns all Caches the user has access to under a subscription from GET ${CACHES_SUBSCRIPTION_PATH}.`,
      method: "GET",
      path: CACHES_SUBSCRIPTION_PATH,
      operationId: "Caches_List",
      inputSchema: subscriptionListSchema,
      handler: (input) =>
        run(subscriptionListSchema, input, async (parsed): Promise<CachesListResult> =>
          client.cachesList({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "skus_list",
      description: `Get the list of StorageCache.Cache SKUs available to this subscription from GET ${SKUS_PATH}.`,
      method: "GET",
      path: SKUS_PATH,
      operationId: "Skus_List",
      inputSchema: subscriptionListSchema,
      handler: (input) =>
        run(subscriptionListSchema, input, async (parsed): Promise<ResourceSkusResult> =>
          client.skusList({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "usage_models_list",
      description: `Get the list of Cache Usage Models available to this subscription from GET ${USAGE_MODELS_PATH}.`,
      method: "GET",
      path: USAGE_MODELS_PATH,
      operationId: "UsageModels_List",
      inputSchema: subscriptionListSchema,
      handler: (input) =>
        run(subscriptionListSchema, input, async (parsed): Promise<UsageModelsResult> =>
          client.usageModelsList({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "caches_list_by_resource_group",
      description: `Returns all Caches the user has access to under a resource group from GET ${CACHES_GROUP_PATH}.`,
      method: "GET",
      path: CACHES_GROUP_PATH,
      operationId: "Caches_ListByResourceGroup",
      inputSchema: resourceGroupListSchema,
      handler: (input) =>
        run(resourceGroupListSchema, input, async (parsed): Promise<CachesListResult> =>
          client.cachesListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "caches_get",
      description: `Returns a Cache from GET ${CACHE_PATH}.`,
      method: "GET",
      path: CACHE_PATH,
      operationId: "Caches_Get",
      inputSchema: cacheParamsSchema,
      handler: (input) =>
        run(cacheParamsSchema, input, async (parsed): Promise<Cache> =>
          client.cachesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            cacheName: parsed.cacheName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "caches_create_or_update",
      description: `Create or update a Cache from PUT ${CACHE_PATH}.`,
      method: "PUT",
      path: CACHE_PATH,
      operationId: "Caches_CreateOrUpdate",
      inputSchema: cacheBodyParamsSchema,
      handler: (input) =>
        run(cacheBodyParamsSchema, input, async (parsed): Promise<Cache> =>
          client.cachesCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              cacheName: parsed.cacheName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as Cache
          )
        ),
    },
    {
      name: "caches_update",
      description: `Update a Cache instance from PATCH ${CACHE_PATH}.`,
      method: "PATCH",
      path: CACHE_PATH,
      operationId: "Caches_Update",
      inputSchema: cacheBodyParamsSchema,
      handler: (input) =>
        run(cacheBodyParamsSchema, input, async (parsed): Promise<Cache> =>
          client.cachesUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              cacheName: parsed.cacheName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as Cache
          )
        ),
    },
    {
      name: "caches_delete",
      description: `Schedules a Cache for deletion from DELETE ${CACHE_PATH}.`,
      method: "DELETE",
      path: CACHE_PATH,
      operationId: "Caches_Delete",
      inputSchema: cacheParamsSchema,
      handler: (input) =>
        run(cacheParamsSchema, input, async (parsed): Promise<unknown> =>
          client.cachesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            cacheName: parsed.cacheName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "caches_flush",
      description: `Tells a Cache to write all dirty data to its Storage Targets from POST ${CACHE_PATH}/flush.`,
      method: "POST",
      path: `${CACHE_PATH}/flush`,
      operationId: "Caches_Flush",
      inputSchema: cacheParamsSchema,
      handler: (input) =>
        run(cacheParamsSchema, input, async (parsed): Promise<unknown> =>
          client.cachesFlush({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            cacheName: parsed.cacheName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "caches_start",
      description: `Tells a Stopped state Cache to transition to Active state from POST ${CACHE_PATH}/start.`,
      method: "POST",
      path: `${CACHE_PATH}/start`,
      operationId: "Caches_Start",
      inputSchema: cacheParamsSchema,
      handler: (input) =>
        run(cacheParamsSchema, input, async (parsed): Promise<unknown> =>
          client.cachesStart({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            cacheName: parsed.cacheName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "caches_stop",
      description: `Tells an Active Cache to transition to Stopped state from POST ${CACHE_PATH}/stop.`,
      method: "POST",
      path: `${CACHE_PATH}/stop`,
      operationId: "Caches_Stop",
      inputSchema: cacheParamsSchema,
      handler: (input) =>
        run(cacheParamsSchema, input, async (parsed): Promise<unknown> =>
          client.cachesStop({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            cacheName: parsed.cacheName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "caches_upgrade_firmware",
      description: `Upgrade a Cache's firmware if a new version is available from POST ${CACHE_PATH}/upgrade.`,
      method: "POST",
      path: `${CACHE_PATH}/upgrade`,
      operationId: "Caches_UpgradeFirmware",
      inputSchema: cacheParamsSchema,
      handler: (input) =>
        run(cacheParamsSchema, input, async (parsed): Promise<unknown> =>
          client.cachesUpgradeFirmware({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            cacheName: parsed.cacheName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "storage_targets_list_by_cache",
      description: `Returns a list of Storage Targets for the specified Cache from GET ${STORAGE_TARGETS_PATH}.`,
      method: "GET",
      path: STORAGE_TARGETS_PATH,
      operationId: "StorageTargets_ListByCache",
      inputSchema: cacheParamsSchema,
      handler: (input) =>
        run(cacheParamsSchema, input, async (parsed): Promise<StorageTargetsResult> =>
          client.storageTargetsListByCache({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            cacheName: parsed.cacheName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "storage_targets_get",
      description: `Returns a Storage Target from a Cache from GET ${STORAGE_TARGET_PATH}.`,
      method: "GET",
      path: STORAGE_TARGET_PATH,
      operationId: "StorageTargets_Get",
      inputSchema: storageTargetParamsSchema,
      handler: (input) =>
        run(storageTargetParamsSchema, input, async (parsed): Promise<StorageTarget> =>
          client.storageTargetsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            cacheName: parsed.cacheName,
            storageTargetName: parsed.storageTargetName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "storage_targets_create_or_update",
      description: `Create or update a Storage Target from PUT ${STORAGE_TARGET_PATH}.`,
      method: "PUT",
      path: STORAGE_TARGET_PATH,
      operationId: "StorageTargets_CreateOrUpdate",
      inputSchema: storageTargetBodyParamsSchema,
      handler: (input) =>
        run(storageTargetBodyParamsSchema, input, async (parsed): Promise<StorageTarget> =>
          client.storageTargetsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              cacheName: parsed.cacheName,
              storageTargetName: parsed.storageTargetName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as StorageTarget
          )
        ),
    },
    {
      name: "storage_targets_delete",
      description: `Removes a Storage Target from a Cache from DELETE ${STORAGE_TARGET_PATH}.`,
      method: "DELETE",
      path: STORAGE_TARGET_PATH,
      operationId: "StorageTargets_Delete",
      inputSchema: storageTargetParamsSchema,
      handler: (input) =>
        run(storageTargetParamsSchema, input, async (parsed): Promise<unknown> =>
          client.storageTargetsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            cacheName: parsed.cacheName,
            storageTargetName: parsed.storageTargetName,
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
