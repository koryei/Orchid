import { z } from "zod";
import { ApiError, DtlClient, pathParamNames, type CallOptions, type ClientOptions } from "./client";
import { ENDPOINT_TABLE } from "./endpoints";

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

/** Semantic MCP server exposing every operation of the DevTest Labs API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-devtestlabs-dtl-2016-05-15-swagger";
const SERVER_VERSION = "2016-05-15";

const querySchema = z
  .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
  .describe("Query-string parameters such as $expand, $filter, $top or $orderby");

const bodySchema = z.unknown().describe("JSON request body accepted by the operation");

/** Build the strict input schema for one operation row from its path template. */
export function schemaForOperation(method: string, path: string): z.ZodObject<z.ZodRawShape> {
  const pathParams: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(path)) {
    pathParams[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  const shape: Record<string, z.ZodTypeAny> = {
    pathParams: z.object(pathParams).strict().describe("Values substituted into the path template"),
    query: querySchema.optional(),
    headers: z.record(z.string(), z.string()).optional().describe("Extra HTTP headers"),
  };
  if (method === "POST" || method === "PUT" || method === "PATCH") {
    shape["body"] = bodySchema.optional();
  }
  return z.object(shape).strict();
}

/** snake_case tool name derived from an OpenAPI operationId. */
export function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: DtlClient): readonly McpTool[] {
  return ENDPOINT_TABLE.map(([method, path, operationId]): McpTool => {
    const inputSchema = schemaForOperation(method, path);
    return {
      name: toolName(operationId),
      description: `${operationId} — ${method} ${path} on Microsoft.DevTestLab.`,
      method,
      path,
      operationId,
      inputSchema,
      handler: (input: unknown) =>
        run(inputSchema, input, async (parsed): Promise<unknown> => {
          const call: CallOptions = {
            pathParams: parsed.pathParams as Record<string, string>,
            query: parsed.query as Record<string, string | number | boolean> | undefined,
            headers: parsed.headers as Record<string, string> | undefined,
          };
          if ("body" in parsed && parsed.body !== undefined) {
            call.body = parsed.body;
          }
          return client.request(method, path, call);
        }),
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: DtlClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new DtlClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new DtlClient());

export type { ClientOptions };
