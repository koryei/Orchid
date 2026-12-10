import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CacheCollection,
  type CacheContract,
  type CacheUpdateParameters,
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

/** Semantic MCP server exposing every operation of the Azure API Management Cache API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-26";
const SERVER_VERSION = "0.0.1";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const CACHES = `${SERVICE_BASE}/caches`;
const CACHE_BY_ID = `${CACHES}/{cacheId}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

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
  .describe("Identifier of the cache entity within the API Management service");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2021-04-01-preview)");

const ifMatchSchema = z
  .string()
  .min(1)
  .optional()
  .describe("ETag of the entity; required by the service for update and delete");

const serviceFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const cacheFields = { ...serviceFields, cacheId: cacheIdSchema };

const cachePropertiesSchema = z
  .object({
    connectionString: z.string().min(1).describe("Redis connection string"),
    description: z.string().optional().describe("Cache description"),
    resourceId: z.string().optional().describe("ARM resource id of the external cache"),
    useFromLocation: z.string().min(1).describe("Location of the cache used by the gateway"),
  })
  .strict();

const cacheContractSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: cachePropertiesSchema,
  })
  .strict();

const cacheUpdateSchema = z
  .object({
    properties: cachePropertiesSchema.partial().optional(),
  })
  .strict();

const listSchema = z
  .object({
    ...serviceFields,
    top: z.number().int().min(1).max(500).optional().describe("Number of records to return"),
    skip: z.number().int().min(0).optional().describe("Number of records to skip"),
  })
  .strict();

const getSchema = z.object({ ...cacheFields, ifMatch: ifMatchSchema }).strict();
const createSchema = z
  .object({ ...cacheFields, ifMatch: ifMatchSchema, cache: cacheContractSchema })
  .strict();
const updateSchema = z
  .object({ ...cacheFields, ifMatch: ifMatchSchema, cache: cacheUpdateSchema })
  .strict();
const deleteSchema = z
  .object({ ...cacheFields, ifMatch: ifMatchSchema })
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

function cacheParams(parsed: {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  cacheId: string;
}): { subscriptionId: string; resourceGroupName: string; serviceName: string; cacheId: string } {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
    cacheId: parsed.cacheId,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "cache_list_by_service",
      description:
        "Lists a collection of all external caches in the specified API Management service instance (GET .../service/{serviceName}/caches), with optional $top/$skip paging.",
      method: "GET",
      path: CACHES,
      operationId: "Cache_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<CacheCollection> =>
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
      description:
        "Gets the entity state (ETag) version of the cache specified by its identifier (HEAD .../caches/{cacheId}).",
      method: "HEAD",
      path: CACHE_BY_ID,
      operationId: "Cache_GetEntityTag",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed) =>
          client.cacheGetEntityTag(cacheParams(parsed), {
            apiVersion: parsed.apiVersion,
            ifMatch: parsed.ifMatch,
          })
        ),
    },
    {
      name: "cache_get",
      description:
        "Gets the details of the cache specified by its identifier (GET .../caches/{cacheId}).",
      method: "GET",
      path: CACHE_BY_ID,
      operationId: "Cache_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<CacheContract> =>
          client.cacheGet(cacheParams(parsed), {
            apiVersion: parsed.apiVersion,
            ifMatch: parsed.ifMatch,
          })
        ),
    },
    {
      name: "cache_create_or_update",
      description:
        "Creates or updates an external cache to be used in the API Management instance (PUT .../caches/{cacheId}).",
      method: "PUT",
      path: CACHE_BY_ID,
      operationId: "Cache_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<CacheContract> =>
          client.cacheCreateOrUpdate(
            cacheParams(parsed),
            parsed.cache as CacheContract,
            { apiVersion: parsed.apiVersion, ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "cache_update",
      description:
        "Updates the details of the cache specified by its identifier (PATCH .../caches/{cacheId}).",
      method: "PATCH",
      path: CACHE_BY_ID,
      operationId: "Cache_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<CacheContract> =>
          client.cacheUpdate(
            cacheParams(parsed),
            parsed.cache as CacheUpdateParameters,
            { apiVersion: parsed.apiVersion, ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "cache_delete",
      description: "Deletes the cache specified by its identifier (DELETE .../caches/{cacheId}).",
      method: "DELETE",
      path: CACHE_BY_ID,
      operationId: "Cache_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) => {
          await client.cacheDelete(cacheParams(parsed), {
            apiVersion: parsed.apiVersion,
            ifMatch: parsed.ifMatch,
          });
          return { deleted: true, cacheId: parsed.cacheId };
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
