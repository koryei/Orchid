import { z } from "zod";
import {
  ApiError,
  SqlOperationsClient,
  type Operation,
  type OperationListResult,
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

/** Semantic MCP server exposing every operation of the Azure SQL management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-operations-2015-05-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const listOperationsSchema = z
  .object({
    apiVersion: z
      .string()
      .min(1)
      .optional()
      .describe("The API version to use for the request (default 2015-05-01-preview)."),
    skipToken: z.string().min(1).optional().describe("Page-continuation token for the next page."),
  })
  .strict();

const listAllOperationsSchema = z.object({}).strict();

const fetchOperationsPageSchema = z
  .object({
    nextLink: z
      .string()
      .min(1)
      .describe("Absolute nextLink URL returned by a previous Operations_List call."),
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
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: SqlOperationsClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description:
        "Lists all of the available SQL REST API operations for the Microsoft.Sql resource provider.",
      method: "GET",
      path: "/providers/Microsoft.Sql/operations",
      operationId: "Operations_List",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(
          listOperationsSchema,
          input,
          async (parsed): Promise<OperationListResult> =>
            client.listOperations({ apiVersion: parsed.apiVersion, skipToken: parsed.skipToken })
        ),
    },
    {
      name: "operations_list_all",
      description:
        "Lists every SQL REST API operation, following nextLink pagination until the last page.",
      method: "GET",
      path: "/providers/Microsoft.Sql/operations",
      operationId: "Operations_List",
      inputSchema: listAllOperationsSchema,
      handler: (input) =>
        run(
          listAllOperationsSchema,
          input,
          async (): Promise<readonly Operation[]> => client.listAllOperations()
        ),
    },
    {
      name: "operations_fetch_page",
      description: "Retrieves one page of SQL REST API operations from an absolute nextLink URL.",
      method: "GET",
      path: "/providers/Microsoft.Sql/operations",
      operationId: "Operations_List",
      inputSchema: fetchOperationsPageSchema,
      handler: (input) =>
        run(
          fetchOperationsPageSchema,
          input,
          async (parsed): Promise<OperationListResult> => client.fetchOperationsPage(parsed.nextLink)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SqlOperationsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SqlOperationsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SqlOperationsClient());
