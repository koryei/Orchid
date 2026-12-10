import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ElasticPool,
  type ElasticPoolListResult,
  type ElasticPoolUpdate,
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

/** Semantic MCP server exposing every elastic pool operation. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-elasticpools-2017-10-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const SERVER_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}";
const POOL_PATH = `${SERVER_PATH}/elasticPools/{elasticPoolName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription ID that identifies an Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group that contains the resource");

const serverNameSchema = z
  .string()
  .min(1)
  .max(63)
  .regex(/^[a-z0-9-]+$/)
  .describe("The name of the server");

const elasticPoolNameSchema = z
  .string()
  .min(1)
  .max(128)
  .describe("The name of the elastic pool");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2017-10-01-preview)");

const skipSchema = z
  .number()
  .int()
  .min(0)
  .optional()
  .describe("The number of elements in the collection to skip");

const skuSchema = z
  .object({
    name: z.string().min(1).describe("The name of the SKU, typically a letter plus a number code"),
    capacity: z.number().int().optional().describe("Capacity of the particular SKU"),
    family: z.string().optional().describe("Hardware generation of the SKU"),
    size: z.string().optional().describe("Size of the particular SKU"),
    tier: z.string().optional().describe("The tier or edition of the particular SKU"),
  })
  .strict();

const perDatabaseSettingsSchema = z
  .object({
    maxCapacity: z.number().min(0).optional().describe("The maximum capacity any one database can consume"),
    minCapacity: z.number().min(0).optional().describe("The minimum capacity all databases are guaranteed"),
  })
  .strict();

const licenseTypeSchema = z
  .enum(["LicenseIncluded", "BasePrice"])
  .describe("The license type to apply for this elastic pool");

const poolPropertiesSchema = z
  .object({
    licenseType: licenseTypeSchema.optional(),
    maxSizeBytes: z.number().int().min(0).optional().describe("The storage limit for the pool in bytes"),
    perDatabaseSettings: perDatabaseSettingsSchema.optional(),
    zoneRedundant: z.boolean().optional().describe("Whether the elastic pool is zone redundant"),
  })
  .strict();

const poolSchema = z
  .object({
    location: z.string().min(1).describe("Resource location"),
    sku: skuSchema.optional(),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    properties: poolPropertiesSchema.optional(),
  })
  .strict();

const updatePropertiesSchema = z
  .object({
    licenseType: licenseTypeSchema.optional(),
    maxSizeBytes: z.number().int().min(0).optional(),
    perDatabaseSettings: perDatabaseSettingsSchema.optional(),
    zoneRedundant: z.boolean().optional(),
  })
  .strict();

const poolUpdateSchema = z
  .object({
    sku: skuSchema.optional(),
    tags: z.record(z.string()).optional(),
    properties: updatePropertiesSchema.optional(),
  })
  .strict();

const serverInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const listInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    skip: skipSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const poolInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    elasticPoolName: elasticPoolNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    elasticPoolName: elasticPoolNameSchema,
    elasticPool: poolSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    elasticPoolName: elasticPoolNameSchema,
    parameters: poolUpdateSchema,
    apiVersion: apiVersionSchema,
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
      name: "elastic_pools_list_by_server",
      description: "Gets all elastic pools in a server.",
      method: "GET",
      path: `${SERVER_PATH}/elasticPools`,
      operationId: "ElasticPools_ListByServer",
      inputSchema: listInputSchema,
      handler: (input) =>
        run(listInputSchema, input, async (parsed): Promise<ElasticPoolListResult> =>
          client.listByServer(
            { resourceGroupName: parsed.resourceGroupName, serverName: parsed.serverName },
            { apiVersion: parsed.apiVersion, skip: parsed.skip }
          )
        ),
    },
    {
      name: "elastic_pools_get",
      description: "Gets an elastic pool.",
      method: "GET",
      path: POOL_PATH,
      operationId: "ElasticPools_Get",
      inputSchema: poolInputSchema,
      handler: (input) =>
        run(poolInputSchema, input, async (parsed): Promise<ElasticPool> =>
          client.get(
            {
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              elasticPoolName: parsed.elasticPoolName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "elastic_pools_create_or_update",
      description: "Creates or updates an elastic pool (long running operation).",
      method: "PUT",
      path: POOL_PATH,
      operationId: "ElasticPools_CreateOrUpdate",
      inputSchema: createInputSchema,
      handler: (input) =>
        run(createInputSchema, input, async (parsed): Promise<ElasticPool> => {
          const body: ElasticPool = parsed.elasticPool;
          return client.createOrUpdate(
            {
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              elasticPoolName: parsed.elasticPoolName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "elastic_pools_update",
      description: "Updates an elastic pool (long running operation).",
      method: "PATCH",
      path: POOL_PATH,
      operationId: "ElasticPools_Update",
      inputSchema: updateInputSchema,
      handler: (input) =>
        run(updateInputSchema, input, async (parsed): Promise<ElasticPool> => {
          const body: ElasticPoolUpdate = parsed.parameters;
          return client.update(
            {
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              elasticPoolName: parsed.elasticPoolName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "elastic_pools_delete",
      description: "Deletes an elastic pool (long running operation).",
      method: "DELETE",
      path: POOL_PATH,
      operationId: "ElasticPools_Delete",
      inputSchema: poolInputSchema,
      handler: (input) =>
        run(poolInputSchema, input, async (parsed): Promise<null> => {
          await client.deletePool(
            {
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              elasticPoolName: parsed.elasticPoolName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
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

export type { ServerParams } from "./client";
