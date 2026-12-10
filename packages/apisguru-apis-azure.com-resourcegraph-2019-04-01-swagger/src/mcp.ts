import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type OperationListResult,
  type QueryResponse,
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

/** Semantic MCP server exposing every operation of the Azure Resource Graph API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-resourcegraph-2019-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersionField = z
  .string()
  .min(1)
  .optional()
  .describe("API version query parameter (defaults to 2019-04-01)");

const operationsListSchema = z
  .object({
    apiVersion: apiVersionField,
  })
  .strict();

const queryRequestOptionsSchema = z
  .object({
    $skip: z.number().int().min(0).optional().describe("Rows to skip from the beginning"),
    $skipToken: z.string().min(1).optional().describe("Continuation token for pagination"),
    $top: z.number().int().min(1).max(1000).optional().describe("Maximum number of rows to return"),
    resultFormat: z
      .enum(["table", "objectArray"])
      .optional()
      .describe("Format in which the query result is returned"),
  })
  .strict();

const facetRequestSchema = z
  .object({
    expression: z.string().min(1).describe("The column or list of columns to summarize by"),
    options: z
      .object({
        $top: z.number().int().min(1).max(1000).optional().describe("Maximum number of facet rows"),
        filter: z.string().optional().describe("Filter condition for the facet 'where' clause"),
        sortBy: z.string().optional().describe("Column name or expression to sort on"),
        sortOrder: z.enum(["asc", "desc"]).optional().describe("Sorting order of the selected column"),
      })
      .strict()
      .optional(),
  })
  .strict();

const queryRequestSchema = z
  .object({
    subscriptions: z
      .array(z.string().min(1))
      .min(1)
      .describe("Azure subscriptions against which to execute the query"),
    query: z.string().min(1).describe("The KQL resources query"),
    options: queryRequestOptionsSchema.optional(),
    facets: z.array(facetRequestSchema).optional().describe("Facet requests computed against the result"),
  })
  .strict();

const resourcesSchema = z
  .object({
    body: queryRequestSchema.describe("Request specifying the query and its options"),
    apiVersion: apiVersionField,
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
      name: "operations_list",
      description:
        "Lists all of the available Azure Resource Graph REST API operations from GET /providers/Microsoft.ResourceGraph/operations.",
      method: "GET",
      path: "/providers/Microsoft.ResourceGraph/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "resources_query",
      description:
        "Queries the resources managed by Azure Resource Manager for all subscriptions specified in the request from POST /providers/Microsoft.ResourceGraph/resources.",
      method: "POST",
      path: "/providers/Microsoft.ResourceGraph/resources",
      operationId: "Resources",
      inputSchema: resourcesSchema,
      handler: (input) =>
        run(resourcesSchema, input, async (parsed): Promise<QueryResponse> =>
          client.resources({ body: parsed.body, apiVersion: parsed.apiVersion })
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
