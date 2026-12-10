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

/** Semantic MCP server exposing every operation of the Cache provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-27";
const SERVER_VERSION = "0.0.1";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const CACHES_PATH = `${SERVICE_PATH}/caches`;
const CACHE_PATH = `${CACHES_PATH}/{cacheId}`;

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
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Identifier of the Cache entity (either 'default' or a valid Azure region identifier)");

const ifMatchSchema = z
  .string()
  .min(1)
  .describe("ETag of the entity; must match the current state from a GET or be '*' for unconditional update");

const optionalIfMatchSchema = z
  .string()
  .min(1)
  .optional()
  .describe("ETag of the entity; not required when creating, required when updating");

const topSchema = z.number().int().min(1).optional().describe("Number of records to return");

const skipSchema = z.number().int().min(0).optional().describe("Number of records to skip");

const cachePropertiesSchema = z
  .object({
    connectionString: z.string().max(300).optional().describe("Runtime connection string to cache"),
    description: z.string().max(2000).optional().describe("Cache description"),
    resourceId: z
      .string()
      .max(2000)
      .optional()
      .describe("Original uri of entity in external system cache points to"),
  })
  .strict();

const cacheParametersSchema = z
  .object({
    properties: cachePropertiesSchema
      .optional()
      .describe("Properties of the Cache contract supplied to the operation"),
  })
  .strict();

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2021-12-01-preview)");

const scopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const listByServiceSchema = z
  .object({
    ...scopeShape,
    top: topSchema,
    skip: skipSchema,
  })
  .strict();

const cacheSchema = z
  .object({
    ...scopeShape,
    cacheId: cacheIdSchema,
  })
  .strict();

const deleteSchema = z
  .object({
    ...scopeShape,
    cacheId: cacheIdSchema,
    ifMatch: ifMatchSchema,
  })
  .strict();

const updateSchema = z
  .object({
    ...scopeShape,
    cacheId: cacheIdSchema,
    ifMatch: ifMatchSchema,
    parameters: cacheParametersSchema.describe("Update parameters"),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...scopeShape,
    cacheId: cacheIdSchema,
    ifMatch: optionalIfMatchSchema,
    parameters: cacheParametersSchema.describe("Create or Update parameters"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "null" }] };
  }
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

/** Path parameters of a single cache entity. */
interface CacheScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  cacheId: string;
}

function scopeOf(parsed: CacheScope): CacheScope {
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
        "Lists a collection of all external Caches in the specified API Management service instance (GET .../caches).",
      method: "GET",
      path: CACHES_PATH,
      operationId: "Cache_ListByService",
      inputSchema: listByServiceSchema,
      handler: (input) =>
        run(listByServiceSchema, input, async (parsed): Promise<CacheCollection> =>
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
        "Gets the entity state (ETag) version of the Cache specified by its identifier (HEAD .../caches/{cacheId}).",
      method: "HEAD",
      path: CACHE_PATH,
      operationId: "Cache_GetEntityTag",
      inputSchema: cacheSchema,
      handler: (input) =>
        run(cacheSchema, input, async (parsed): Promise<EntityTagResult> =>
          client.cacheGetEntityTag(scopeOf(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "cache_get",
      description: "Gets the details of the Cache specified by its identifier (GET .../caches/{cacheId}).",
      method: "GET",
      path: CACHE_PATH,
      operationId: "Cache_Get",
      inputSchema: cacheSchema,
      handler: (input) =>
        run(cacheSchema, input, async (parsed): Promise<CacheContract> =>
          client.cacheGet(scopeOf(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "cache_create_or_update",
      description:
        "Creates or updates an External Cache to be used in an API Management instance (PUT .../caches/{cacheId}).",
      method: "PUT",
      path: CACHE_PATH,
      operationId: "Cache_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<CacheContract> =>
          client.cacheCreateOrUpdate(
            {
              ...scopeOf(parsed),
              ifMatch: parsed.ifMatch,
              parameters: parsed.parameters,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "cache_update",
      description: "Updates the details of the cache specified by its identifier (PATCH .../caches/{cacheId}).",
      method: "PATCH",
      path: CACHE_PATH,
      operationId: "Cache_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<void> =>
          client.cacheUpdate(
            {
              ...scopeOf(parsed),
              ifMatch: parsed.ifMatch,
              parameters: parsed.parameters,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "cache_delete",
      description: "Deletes specific Cache (DELETE .../caches/{cacheId}).",
      method: "DELETE",
      path: CACHE_PATH,
      operationId: "Cache_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<void> =>
          client.cacheDelete(
            {
              ...scopeOf(parsed),
              ifMatch: parsed.ifMatch,
            },
            { apiVersion: parsed.apiVersion }
          )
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
