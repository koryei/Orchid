import { z } from "zod";
import {
  ApiError,
  HDInsightClient,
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

/** Semantic MCP server exposing every operation of the Azure HDInsight operations API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-hdinsight-operations-2015-03-01-preview-swagger";
const SERVER_VERSION = "0.0.1";
const OPERATIONS_PATH = "/providers/Microsoft.HDInsight/operations";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Overrides the HDInsight client API version (default 2015-03-01-preview).");

const listOperationsSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const listAllOperationsSchema = z
  .object({
    apiVersion: apiVersionSchema,
    maxPages: z
      .number()
      .int()
      .positive()
      .max(50)
      .optional()
      .describe("Safety cap on the number of nextLink pages to follow (default 10)."),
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
export function createMcpTools(client: HDInsightClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all of the available HDInsight REST API operations.",
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(
          listOperationsSchema,
          input,
          async (parsed): Promise<OperationListResult> =>
            client.listOperations(parsed.apiVersion === undefined ? {} : { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "operations_list_all",
      description:
        "Lists every HDInsight REST API operation, following nextLink pagination until exhausted.",
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: listAllOperationsSchema,
      handler: (input) =>
        run(
          listAllOperationsSchema,
          input,
          async (parsed): Promise<readonly Operation[]> =>
            client.listAllOperations({
              ...(parsed.apiVersion === undefined ? {} : { apiVersion: parsed.apiVersion }),
              ...(parsed.maxPages === undefined ? {} : { maxPages: parsed.maxPages }),
            })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: HDInsightClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new HDInsightClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new HDInsightClient());
