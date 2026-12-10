import { z } from "zod";
import {
  ApiError,
  GraphQueryClient,
  type GraphQueryListResult,
  type GraphQueryResource,
  type GraphQueryUpdateParameters,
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

/** Semantic MCP server exposing every operation of the Azure Resource Graph Query API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-resourcegraph-graphquery-2018-09-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription Id.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const resourceNameSchema = z.string().min(1).describe("The name of the Graph Query resource.");

const graphQueryPropertiesSchema = z
  .object({
    description: z.string().optional().describe("The description of a graph query."),
    query: z.string().describe("KQL query that will be graph."),
    resultKind: z.string().optional().describe("Enum indicating a type of graph query."),
    timeModified: z.string().optional().describe("Date and time in UTC of the last modification."),
  })
  .strict();

const graphQueryPropertiesUpdateSchema = z
  .object({
    description: z.string().optional().describe("The description of a graph query."),
    query: z.string().optional().describe("KQL query that will be graph."),
  })
  .strict();

const graphQueryResourceSchema: z.ZodType<GraphQueryResource> = z
  .object({
    eTag: z.string().optional().describe("Optimistic concurrency tag."),
    id: z.string().optional().describe("Azure resource Id."),
    name: z.string().optional().describe("Azure resource name."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Azure resource type."),
    properties: graphQueryPropertiesSchema.optional().describe("Graph query properties."),
  })
  .strict();

const graphQueryUpdateParametersSchema: z.ZodType<GraphQueryUpdateParameters> = z
  .object({
    eTag: z.string().optional().describe("Optimistic concurrency tag."),
    properties: graphQueryPropertiesUpdateSchema.optional().describe("Updated graph query properties."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
  })
  .strict();

const collectionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const itemSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    body: graphQueryResourceSchema.describe("Properties that need to be specified to create a new graph query."),
  })
  .strict();

const updateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    body: graphQueryUpdateParametersSchema.describe("Properties that need to be specified to update a graph query."),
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

const QUERIES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ResourceGraph/queries";
const QUERY_PATH = `${QUERIES_PATH}/{resourceName}`;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: GraphQueryClient): readonly McpTool[] {
  return [
    {
      name: "graph_query_list",
      description: "Get all graph queries defined within a specified subscription and resource group.",
      method: "GET",
      path: QUERIES_PATH,
      operationId: "GraphQuery_List",
      inputSchema: collectionSchema,
      handler: (input) =>
        run(
          collectionSchema,
          input,
          async (parsed): Promise<GraphQueryListResult> =>
            client.listGraphQueries(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "graph_query_delete",
      description: "Delete a graph query.",
      method: "DELETE",
      path: QUERY_PATH,
      operationId: "GraphQuery_Delete",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<null> => {
          await client.deleteGraphQuery(parsed.subscriptionId, parsed.resourceGroupName, parsed.resourceName);
          return null;
        }),
    },
    {
      name: "graph_query_get",
      description: "Get a single graph query by its resourceName.",
      method: "GET",
      path: QUERY_PATH,
      operationId: "GraphQuery_Get",
      inputSchema: itemSchema,
      handler: (input) =>
        run(
          itemSchema,
          input,
          async (parsed): Promise<GraphQueryResource> =>
            client.getGraphQuery(parsed.subscriptionId, parsed.resourceGroupName, parsed.resourceName)
        ),
    },
    {
      name: "graph_query_update",
      description: "Updates a graph query that has already been added.",
      method: "PATCH",
      path: QUERY_PATH,
      operationId: "GraphQuery_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(
          updateSchema,
          input,
          async (parsed): Promise<GraphQueryResource> =>
            client.updateGraphQuery(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.resourceName,
              parsed.body
            )
        ),
    },
    {
      name: "graph_query_create_or_update",
      description: "Create a new graph query.",
      method: "PUT",
      path: QUERY_PATH,
      operationId: "GraphQuery_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<GraphQueryResource> =>
            client.createOrUpdateGraphQuery(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.resourceName,
              parsed.body
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: GraphQueryClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new GraphQueryClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new GraphQueryClient());
