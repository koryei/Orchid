import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CacheCollection,
  type CacheContract,
  type ClientOptions,
  type EntityTagResult,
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

/** Semantic MCP server exposing every operation of the Azure API Management Cache Resource Provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-29";
const SERVER_VERSION = "0.0.1";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const CACHES_PATH = `${SERVICE_BASE}/caches`;
const CACHE_PATH = `${CACHES_PATH}/{cacheId}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the resource group");

const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service");

const cacheIdSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Identifier of the Cache entity within the API Management service");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2023-03-01-preview)");

const ifMatchSchema = z
  .string()
  .min(1)
  .describe("ETag of the entity, used for optimistic concurrency (If-Match header)");

const cachePropertiesSchema = z
  .object({
    connectionString: z
      .string()
      .min(1)
      .optional()
      .describe("Runtime connection string to the cache, for example name.redis.cache.windows.net:6380,password=..."),
    description: z.string().optional().describe("Cache description"),
    useFromLocation: z.string().optional().describe("Location identifier to use the cache from the default gateway"),
    resourceId: z.string().optional().describe("The resource ID of the Redis cache in Azure"),
  })
  .strict()
  .describe("Cache contract properties");

const cacheContractSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type"),
    properties: cachePropertiesSchema,
  })
  .strict()
  .describe("Cache details");

const cacheUpdateSchema = z
  .object({
    properties: cachePropertiesSchema,
  })
  .strict()
  .describe("Cache update parameters");

const serviceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const cacheListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    top: z.number().int().min(1).optional().describe("Number of records to return"),
    skip: z.number().int().min(0).optional().describe("Number of records to skip"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const cacheSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    cacheId: cacheIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const cacheUpsertSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    cacheId: cacheIdSchema,
    body: cacheContractSchema,
    ifMatch: ifMatchSchema.optional(),
    apiVersion: apiVersionSchema,
  })
  .strict();

const cacheUpdateInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    cacheId: cacheIdSchema,
    body: cacheUpdateSchema,
    ifMatch: ifMatchSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const cacheDeleteSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    cacheId: cacheIdSchema,
    ifMatch: ifMatchSchema,
    apiVersion: apiVersionSchema,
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
      name: "cache_list_by_service",
      description:
        "Lists a collection of all external Caches in the specified Azure API Management service instance.",
      method: "GET",
      path: CACHES_PATH,
      operationId: "Cache_ListByService",
      inputSchema: cacheListSchema,
      handler: (input) =>
        run(cacheListSchema, input, async (parsed): Promise<CacheCollection> =>
          client.cacheListByService(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              top: parsed.top,
              skip: parsed.skip,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "cache_get_entity_tag",
      description: "Gets the entity state (Etag) version of the Cache specified by its identifier.",
      method: "HEAD",
      path: CACHE_PATH,
      operationId: "Cache_GetEntityTag",
      inputSchema: cacheSchema,
      handler: (input) =>
        run(cacheSchema, input, async (parsed): Promise<EntityTagResult> =>
          client.cacheGetEntityTag(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              cacheId: parsed.cacheId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "cache_get",
      description: "Gets the details of the Cache specified by its identifier.",
      method: "GET",
      path: CACHE_PATH,
      operationId: "Cache_Get",
      inputSchema: cacheSchema,
      handler: (input) =>
        run(cacheSchema, input, async (parsed): Promise<CacheContract> =>
          client.cacheGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              cacheId: parsed.cacheId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "cache_create_or_update",
      description: "Creates or updates an External Cache to be used in the API Management instance.",
      method: "PUT",
      path: CACHE_PATH,
      operationId: "Cache_CreateOrUpdate",
      inputSchema: cacheUpsertSchema,
      handler: (input) =>
        run(cacheUpsertSchema, input, async (parsed): Promise<CacheContract> =>
          client.cacheCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              cacheId: parsed.cacheId,
              body: parsed.body,
              ifMatch: parsed.ifMatch,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "cache_update",
      description: "Updates the details of the cache specified by its identifier.",
      method: "PATCH",
      path: CACHE_PATH,
      operationId: "Cache_Update",
      inputSchema: cacheUpdateInputSchema,
      handler: (input) =>
        run(cacheUpdateInputSchema, input, async (parsed): Promise<CacheContract> =>
          client.cacheUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              cacheId: parsed.cacheId,
              body: parsed.body,
              ifMatch: parsed.ifMatch,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "cache_delete",
      description: "Deletes a specific Cache from the API Management service.",
      method: "DELETE",
      path: CACHE_PATH,
      operationId: "Cache_Delete",
      inputSchema: cacheDeleteSchema,
      handler: (input) =>
        run(cacheDeleteSchema, input, async (parsed): Promise<{ deleted: true }> => {
          await client.cacheDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              cacheId: parsed.cacheId,
              ifMatch: parsed.ifMatch,
            },
            { apiVersion: parsed.apiVersion }
          );
          return { deleted: true };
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
