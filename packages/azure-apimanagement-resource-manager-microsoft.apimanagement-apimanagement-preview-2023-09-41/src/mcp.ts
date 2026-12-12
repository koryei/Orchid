import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CacheContract,
  type CacheCollection,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Cache API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-09-41";
const SERVER_VERSION = "0.0.1";

const CACHE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/caches";
const CACHE_ID_PATH = `${CACHE_PATH}/{cacheId}`;

const scopeSchema = {
  subscriptionId: z.string().min(1).optional().describe("Azure subscription id"),
  resourceGroupName: z.string().min(1).optional().describe("Resource group name"),
  serviceName: z.string().min(1).optional().describe("API Management service name"),
  apiVersion: z.string().min(1).optional().describe("API version, defaults to 2023-09-01-preview"),
};

const cachePropertiesSchema = z
  .object({
    description: z.string().optional(),
    connectionString: z.string().optional(),
    useFromLocation: z.string().optional(),
    resourceId: z.string().optional(),
  })
  .strict();

const cacheContractSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: cachePropertiesSchema.optional(),
  })
  .strict();

const listSchema = z
  .object({
    ...scopeSchema,
    top: z.number().int().min(1).optional().describe("Number of records to return"),
    skip: z.number().int().min(0).optional().describe("Number of records to skip"),
  })
  .strict();

const getSchema = z.object({ ...scopeSchema, cacheId: z.string().min(1) }).strict();

const entityTagSchema = getSchema;

const createSchema = z
  .object({
    ...scopeSchema,
    cacheId: z.string().min(1),
    body: cacheContractSchema,
    ifMatch: z.string().min(1).optional(),
  })
  .strict();

const updateSchema = z
  .object({
    ...scopeSchema,
    cacheId: z.string().min(1),
    body: cacheContractSchema,
    ifMatch: z.string().min(1),
  })
  .strict();

const deleteSchema = z
  .object({ ...scopeSchema, cacheId: z.string().min(1), ifMatch: z.string().min(1) })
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
      description: "List every external cache of an API Management service (GET .../caches).",
      method: "GET",
      path: CACHE_PATH,
      operationId: "Cache_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (p): Promise<CacheCollection> =>
          client.caches.listByService(
            { top: p.top, skip: p.skip },
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              apiVersion: p.apiVersion,
            }
          )
        ),
    },
    {
      name: "cache_get_entity_tag",
      description: "Get the entity tag (ETag) of one cache (HEAD .../caches/{cacheId}).",
      method: "HEAD",
      path: CACHE_ID_PATH,
      operationId: "Cache_GetEntityTag",
      inputSchema: entityTagSchema,
      handler: (input) =>
        run(entityTagSchema, input, async (p): Promise<string> =>
          client.caches.getEntityTag(p.cacheId, {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            serviceName: p.serviceName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "cache_get",
      description: "Get the details of one cache (GET .../caches/{cacheId}).",
      method: "GET",
      path: CACHE_ID_PATH,
      operationId: "Cache_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (p): Promise<CacheContract> =>
          client.caches.get(p.cacheId, {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            serviceName: p.serviceName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "cache_create_or_update",
      description: "Create or update an external cache (PUT .../caches/{cacheId}).",
      method: "PUT",
      path: CACHE_ID_PATH,
      operationId: "Cache_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (p): Promise<CacheContract> =>
          client.caches.createOrUpdate(
            p.cacheId,
            { body: p.body, ifMatch: p.ifMatch },
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              apiVersion: p.apiVersion,
            }
          )
        ),
    },
    {
      name: "cache_update",
      description: "Update an external cache (PATCH .../caches/{cacheId}).",
      method: "PATCH",
      path: CACHE_ID_PATH,
      operationId: "Cache_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (p): Promise<CacheContract> =>
          client.caches.update(
            p.cacheId,
            { body: p.body, ifMatch: p.ifMatch },
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              apiVersion: p.apiVersion,
            }
          )
        ),
    },
    {
      name: "cache_delete",
      description: "Delete an external cache (DELETE .../caches/{cacheId}).",
      method: "DELETE",
      path: CACHE_ID_PATH,
      operationId: "Cache_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (p): Promise<string> => {
          await client.caches.delete(p.cacheId, p.ifMatch, {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            serviceName: p.serviceName,
            apiVersion: p.apiVersion,
          });
          return `deleted ${p.cacheId}`;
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
