/**
 * Semantic MCP server for the Azure Resource Management API.
 *
 * Every tool is generated from the shared endpoint table: the Zod input schema
 * is derived from the `{name}` path parameters of the operation, so 100% of the
 * OpenAPI operations are covered without hand-written schemas.
 */
import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type QueryValue } from "./client";
import { ENDPOINT_TABLE, pathParams } from "./endpoints/index";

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

/** Input accepted by every generated tool. */
export interface ToolInput {
  readonly [key: string]: unknown;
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

/** Semantic MCP server exposing every operation of the API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-resources-2019-08-01-swagger";
const SERVER_VERSION = "2019-08-01";

const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);

/** Build a strict Zod schema from the path parameters of an operation. */
export function schemaForPath(path: string): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParams(path)) {
    shape[name] = z.string().min(1).describe(`Path parameter \`${name}\` of ${path}`);
  }
  shape.query = z
    .record(queryValueSchema)
    .optional()
    .describe("Optional query-string parameters such as $top, $filter or $expand");
  shape.body = z.unknown().optional().describe("Optional JSON request body");
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "204 No Content" }] };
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

function validationMessage(error: z.ZodError): string {
  return error.issues
    .map((issue) => `${issue.path.length > 0 ? issue.path.join(".") : "input"}: ${issue.message}`)
    .join("; ");
}

function toolName(method: string, operationId: string): string {
  return `${operationId}_${method.toLowerCase()}`;
}

function buildTool(
  client: OrchidClient,
  method: string,
  path: string,
  operationId: string
): McpTool {
  const inputSchema = schemaForPath(path);
  return {
    name: toolName(method, operationId),
    description: `${method} ${path} — ${operationId} from the Azure Resource Management API.`,
    method,
    path,
    operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input ?? {});
      if (!parsed.success) {
        return errorResult(new Error(validationMessage(parsed.error)));
      }
      const values: Record<string, unknown> = parsed.data;
      const pathValues: Record<string, string> = {};
      for (const name of pathParams(path)) {
        const value = values[name];
        if (typeof value === "string") {
          pathValues[name] = value;
        }
      }
      const rawQuery = values["query"];
      const query: Record<string, QueryValue> = {};
      if (rawQuery !== null && typeof rawQuery === "object") {
        for (const [key, value] of Object.entries(rawQuery as Record<string, unknown>)) {
          if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
            query[key] = value;
          }
        }
      }
      try {
        return textResult(
          await client.request(method, path, { pathParams: pathValues, query, body: values["body"] })
        );
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINT_TABLE.map(([method, path, operationId]) => buildTool(client, method, path, operationId));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient, options: ClientOptions = {}): McpServer {
  void options;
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
