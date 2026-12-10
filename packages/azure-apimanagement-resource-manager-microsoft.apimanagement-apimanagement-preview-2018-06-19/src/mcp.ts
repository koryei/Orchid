import { z } from "zod";
import {
  ApiError,
  CACHE_PATH,
  CACHES_PATH,
  OrchidClient,
  type CacheContract,
  type CacheList,
  type ClientOptions,
  type EntityTag,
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

/** Semantic MCP server exposing every operation of the Caches API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2018-06-19";
const SERVER_VERSION = "0.0.1";

const baseFields = {
  resourceGroupName: z.string().min(1).describe("The name of the resource group, e.g. rg1"),
  serviceName: z
    .string()
    .min(1)
    .max(50)
    .describe("The name of the API Management service, e.g. apimService1"),
  apiVersion: z
    .string()
    .min(1)
    .optional()
    .describe("Version of the API to be used with the client request"),
};

const cacheIdFields = {
  ...baseFields,
  cacheId: z
    .string()
    .min(1)
    .max(80)
    .describe("Cache identifier: 'default' or a valid Azure region identifier, e.g. westindia"),
};

const cachePropertiesSchema = z
  .object({
    connectionString: z
      .string()
      .min(1)
      .max(300)
      .describe("Runtime connection string to cache"),
    description: z.string().max(2000).optional().describe("Cache description"),
    resourceId: z
      .string()
      .max(2000)
      .optional()
      .describe("Original uri of entity in external system cache points to"),
  })
  .strict();

const cacheContractSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type for API Management resource"),
    properties: cachePropertiesSchema.optional().describe("Properties of the Cache contract"),
  })
  .strict();

const listByServiceSchema = z
  .object({
    ...baseFields,
    top: z.number().int().min(1).optional().describe("Number of records to return"),
    skip: z.number().int().min(0).optional().describe("Number of records to skip"),
  })
  .strict();

const getEntityTagSchema = z.object({ ...cacheIdFields }).strict();

const getSchema = z.object({ ...cacheIdFields }).strict();

const createOrUpdateSchema = z
  .object({
    ...cacheIdFields,
    ifMatch: z
      .string()
      .min(1)
      .optional()
      .describe("ETag of the entity, not required when creating an entity"),
    body: cacheContractSchema.describe("Create or Update parameters"),
  })
  .strict();

const updateSchema = z
  .object({
    ...cacheIdFields,
    ifMatch: z
      .string()
      .min(1)
      .describe("ETag of the entity, or '*' for an unconditional update"),
    body: cacheContractSchema.describe("Update parameters"),
  })
  .strict();

const deleteSchema = z
  .object({
    ...cacheIdFields,
    ifMatch: z
      .string()
      .min(1)
      .describe("ETag of the entity, or '*' for an unconditional delete"),
  })
  .strict();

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
        "Lists a collection of all external Caches in the specified Azure API Management service instance (GET .../caches).",
      method: "GET",
      path: CACHES_PATH,
      operationId: "Cache_ListByService",
      inputSchema: listByServiceSchema,
      handler: (input) =>
        run(listByServiceSchema, input, async (parsed): Promise<CacheList> =>
          client.cachesListByService({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            top: parsed.top,
            skip: parsed.skip,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "cache_get_entity_tag",
      description:
        "Gets the entity state (ETag) version of the Cache specified by its identifier (HEAD .../caches/{cacheId}).",
      method: "HEAD",
      path: CACHE_PATH,
      operationId: "Cache_GetEntityTag",
      inputSchema: getEntityTagSchema,
      handler: (input) =>
        run(getEntityTagSchema, input, async (parsed): Promise<EntityTag> =>
          client.cachesGetEntityTag({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            cacheId: parsed.cacheId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "cache_get",
      description:
        "Gets the details of the Cache specified by its identifier (GET .../caches/{cacheId}).",
      method: "GET",
      path: CACHE_PATH,
      operationId: "Cache_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<CacheContract> =>
          client.cachesGet({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            cacheId: parsed.cacheId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "cache_create_or_update",
      description:
        "Creates or updates an External Cache to be used in the Azure API Management instance (PUT .../caches/{cacheId}).",
      method: "PUT",
      path: CACHE_PATH,
      operationId: "Cache_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<CacheContract> =>
          client.cachesCreateOrUpdate({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            cacheId: parsed.cacheId,
            ifMatch: parsed.ifMatch,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "cache_update",
      description:
        "Updates the details of the cache specified by its identifier (PATCH .../caches/{cacheId}).",
      method: "PATCH",
      path: CACHE_PATH,
      operationId: "Cache_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<{ cacheId: string; updated: true }> => {
          await client.cachesUpdate({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            cacheId: parsed.cacheId,
            ifMatch: parsed.ifMatch,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          });
          return { cacheId: parsed.cacheId, updated: true };
        }),
    },
    {
      name: "cache_delete",
      description:
        "Deletes a specific Cache of the Azure API Management service (DELETE .../caches/{cacheId}).",
      method: "DELETE",
      path: CACHE_PATH,
      operationId: "Cache_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<{ cacheId: string; deleted: true }> => {
          await client.cachesDelete({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            cacheId: parsed.cacheId,
            ifMatch: parsed.ifMatch,
            apiVersion: parsed.apiVersion,
          });
          return { cacheId: parsed.cacheId, deleted: true };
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
