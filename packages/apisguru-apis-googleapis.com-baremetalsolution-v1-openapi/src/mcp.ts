import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Bare Metal Solution API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-baremetalsolution-v1-openapi";
const SERVER_VERSION = "0.0.1";

const nameSchema = z
  .string()
  .min(1)
  .max(512)
  .describe("Operation resource name, e.g. operations/operation-123 or projects/p/locations/l/operations/o");

const apiKeySchema = z.string().min(1).optional().describe("Per-call API key overriding the client key");

const deleteOperationSchema = z
  .object({
    name: nameSchema,
  })
  .strict();

const listOperationsSchema = z
  .object({
    name: nameSchema,
    filter: z.string().optional().describe("The standard list filter"),
    pageSize: z.number().int().min(1).max(1000).optional().describe("The standard list page size"),
    pageToken: z.string().optional().describe("The standard list page token"),
    key: apiKeySchema,
  })
  .strict();

const cancelOperationSchema = z
  .object({
    name: nameSchema,
    body: z.record(z.unknown()).optional().describe("Optional CancelOperationRequest payload"),
    key: apiKeySchema,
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
      name: "delete_operation",
      description:
        "Deletes a long-running operation. The client is no longer interested in the result; the operation itself is not cancelled. Maps to DELETE /v1/{name}.",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "baremetalsolution.operations.delete",
      inputSchema: deleteOperationSchema,
      handler: (input) => run(deleteOperationSchema, input, async (parsed) => client.deleteOperation(parsed.name)),
    },
    {
      name: "list_operations",
      description:
        "Lists long-running operations that match the specified filter, with optional pagination. Maps to GET /v1/{name}.",
      method: "GET",
      path: "/v1/{name}",
      operationId: "baremetalsolution.operations.list",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (parsed) =>
          client.listOperations({
            name: parsed.name,
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            key: parsed.key,
          })
        ),
    },
    {
      name: "cancel_operation",
      description:
        "Starts asynchronous cancellation on a long-running operation. On success the operation becomes an operation with an error value of code CANCELLED. Maps to POST /v1/{name}:cancel.",
      method: "POST",
      path: "/v1/{name}:cancel",
      operationId: "baremetalsolution.operations.cancel",
      inputSchema: cancelOperationSchema,
      handler: (input) =>
        run(cancelOperationSchema, input, async (parsed) =>
          client.cancelOperation({ name: parsed.name, body: parsed.body, key: parsed.key })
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
