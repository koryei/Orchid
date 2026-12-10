import { z } from "zod";
import {
  ApiError,
  ElasticPoolClient,
  type ElasticPool,
  type ElasticPoolListResult,
  type ElasticPoolOperation,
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

/** Semantic MCP server exposing every operation of the Elastic Pools API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-elasticpools-2014-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The subscription ID that identifies an Azure subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource.");
const serverNameSchema = z.string().min(1).describe("The name of the SQL server.");
const elasticPoolNameSchema = z.string().min(1).describe("The name of the elastic pool.");

const elasticPoolPropertiesSchema = z
  .object({
    creationDate: z.string().optional().describe("The creation date of the elastic pool (ISO8601 format)."),
    databaseDtuMax: z.number().int().optional().describe("The maximum DTU any one database can consume."),
    databaseDtuMin: z.number().int().optional().describe("The minimum DTU all databases are guaranteed."),
    dtu: z.number().int().optional().describe("The total shared DTU for the database elastic pool."),
    edition: z
      .enum(["Basic", "Standard", "Premium", "GeneralPurpose", "BusinessCritical"])
      .optional()
      .describe("The edition of the elastic pool."),
    state: z.enum(["Creating", "Ready", "Disabled"]).optional().describe("The state of the elastic pool."),
    storageMB: z.number().int().optional().describe("Gets storage limit for the database elastic pool in MB."),
    zoneRedundant: z
      .boolean()
      .optional()
      .describe("Whether the elastic pool replicas are spread across multiple availability zones."),
  })
  .strict();

const tagsSchema = z.record(z.string()).optional().describe("Resource tags.");

const elasticPoolBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    location: z.string().min(1).describe("Resource location."),
    tags: tagsSchema,
    kind: z.string().optional().describe("Kind of elastic pool."),
    properties: elasticPoolPropertiesSchema.optional().describe("The elastic pool properties."),
  })
  .strict();

const elasticPoolUpdateBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    tags: tagsSchema,
    properties: elasticPoolPropertiesSchema.optional().describe("The elastic pool properties to patch."),
  })
  .strict();

const listByServerSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
  })
  .strict();

const poolKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    elasticPoolName: elasticPoolNameSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    elasticPoolName: elasticPoolNameSchema,
    body: elasticPoolBodySchema.describe("The required parameters for creating or updating an elastic pool."),
  })
  .strict();

const updateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    elasticPoolName: elasticPoolNameSchema,
    body: elasticPoolUpdateBodySchema.describe("The required parameters for updating an elastic pool."),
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
    return errorResult(new Error(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ElasticPoolClient): readonly McpTool[] {
  return [
    {
      name: "elastic_pools_list_by_server",
      description: "Returns a list of elastic pools in a SQL server.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/elasticPools",
      operationId: "ElasticPools_ListByServer",
      inputSchema: listByServerSchema,
      handler: (input) =>
        run(
          listByServerSchema,
          input,
          async (parsed): Promise<ElasticPoolListResult> =>
            client.listElasticPools(parsed.subscriptionId, parsed.resourceGroupName, parsed.serverName)
        ),
    },
    {
      name: "elastic_pools_delete",
      description: "Deletes an elastic pool.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/elasticPools/{elasticPoolName}",
      operationId: "ElasticPools_Delete",
      inputSchema: poolKeySchema,
      handler: (input) =>
        run(
          poolKeySchema,
          input,
          async (parsed): Promise<ElasticPoolOperation> =>
            client.deleteElasticPool(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.serverName,
              parsed.elasticPoolName
            )
        ),
    },
    {
      name: "elastic_pools_get",
      description: "Gets an elastic pool.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/elasticPools/{elasticPoolName}",
      operationId: "ElasticPools_Get",
      inputSchema: poolKeySchema,
      handler: (input) =>
        run(
          poolKeySchema,
          input,
          async (parsed): Promise<ElasticPool> =>
            client.getElasticPool(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.serverName,
              parsed.elasticPoolName
            )
        ),
    },
    {
      name: "elastic_pools_update",
      description: "Updates an existing elastic pool.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/elasticPools/{elasticPoolName}",
      operationId: "ElasticPools_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(
          updateSchema,
          input,
          async (parsed): Promise<ElasticPool> =>
            client.updateElasticPool(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.serverName,
              parsed.elasticPoolName,
              parsed.body
            )
        ),
    },
    {
      name: "elastic_pools_create_or_update",
      description: "Creates a new elastic pool or updates an existing elastic pool.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/elasticPools/{elasticPoolName}",
      operationId: "ElasticPools_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<ElasticPool> =>
            client.createOrUpdateElasticPool(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.serverName,
              parsed.elasticPoolName,
              parsed.body
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ElasticPoolClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ElasticPoolClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ElasticPoolClient());
