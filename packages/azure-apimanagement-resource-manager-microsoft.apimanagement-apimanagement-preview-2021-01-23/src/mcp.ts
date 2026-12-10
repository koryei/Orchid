import { z } from "zod";
import { ApiError, CacheClient, type CacheCollection, type CacheContract, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Azure API Management Cache API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01-23";
const SERVER_VERSION = "0.0.1";
const CACHES = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/caches";
const CACHE = `${CACHES}/{cacheId}`;

const subscriptionId = z.string().min(1).describe("Azure subscription identifier");
const resourceGroupName = z.string().min(1).describe("Resource group containing the service");
const serviceName = z.string().min(1).describe("API Management service name");
const cacheId = z.string().min(1).describe("Cache entity identifier");
const ifMatch = z.string().min(1).describe("ETag of the current entity version for If-Match");

const propertiesSchema = z
  .object({
    description: z.string().optional().describe("Cache description"),
    connectionString: z.string().optional().describe("Redis connection string"),
    useFromLocation: z.string().optional().describe("Location the cache is used from"),
    resourceId: z.string().optional().describe("Resource id of an Azure Cache for Redis"),
  })
  .strict();

const serviceScopeSchema = z.object({ subscriptionId, resourceGroupName, serviceName }).strict();
const cacheScopeSchema = z
  .object({ subscriptionId, resourceGroupName, serviceName, cacheId })
  .strict();

const listSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceName,
    top: z.number().int().positive().optional().describe("Number of records to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
  })
  .strict();

const entityTagSchema = cacheScopeSchema;
const getSchema = cacheScopeSchema;

const createOrUpdateSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceName,
    cacheId,
    properties: propertiesSchema.optional().describe("Cache configuration"),
    ifMatch: z.string().min(1).optional().describe("Optional ETag for conditional update"),
  })
  .strict();

const updateSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceName,
    cacheId,
    properties: propertiesSchema.optional().describe("Cache configuration to update"),
    ifMatch,
  })
  .strict();

const deleteSchema = z
  .object({ subscriptionId, resourceGroupName, serviceName, cacheId, ifMatch })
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

function contractOf(parsed: z.infer<typeof createOrUpdateSchema>): CacheContract {
  return parsed.properties === undefined ? {} : { properties: parsed.properties };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: CacheClient): readonly McpTool[] {
  return [
    {
      name: "cache_list_by_service",
      description: "List every external cache configured on an API Management service instance.",
      method: "GET",
      path: CACHES,
      operationId: "Cache_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<CacheCollection> =>
          client.listByService(parsed, { top: parsed.top, skip: parsed.skip })
        ),
    },
    {
      name: "cache_get_entity_tag",
      description: "Read the ETag of one cache entity to build conditional requests.",
      method: "HEAD",
      path: CACHE,
      operationId: "Cache_GetEntityTag",
      inputSchema: entityTagSchema,
      handler: (input) =>
        run(entityTagSchema, input, async (parsed): Promise<{ etag: string | null }> =>
          client.getEntityTag(parsed)
        ),
    },
    {
      name: "cache_get",
      description: "Fetch the details of one external cache by identifier.",
      method: "GET",
      path: CACHE,
      operationId: "Cache_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<CacheContract> => client.get(parsed)),
    },
    {
      name: "cache_create_or_update",
      description: "Create or replace an external cache used by the API Management instance.",
      method: "PUT",
      path: CACHE,
      operationId: "Cache_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<CacheContract> =>
          client.createOrUpdate(parsed, contractOf(parsed), { ifMatch: parsed.ifMatch })
        ),
    },
    {
      name: "cache_update",
      description: "Update the configuration of an existing cache. Requires the current ETag.",
      method: "PATCH",
      path: CACHE,
      operationId: "Cache_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<CacheContract> =>
          client.update(
            parsed,
            parsed.properties === undefined ? {} : { properties: parsed.properties },
            { ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "cache_delete",
      description: "Delete a specific cache from the API Management instance. Requires the current ETag.",
      method: "DELETE",
      path: CACHE,
      operationId: "Cache_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<string> => {
          await client.remove(parsed, { ifMatch: parsed.ifMatch });
          return "deleted";
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CacheClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CacheClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CacheClient());

export type { ClientOptions };
