import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";
import { ENDPOINT_TABLE } from "./endpoints/table";
import { pathParams, type EndpointRow } from "./endpoints/row";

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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Twilio Conversations API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-twilio.com-twilio_conversations_v1-1.55.0-openapi";
const SERVER_VERSION = "1.55.0";

const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);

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

function schemaFor(row: EndpointRow): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParams(row[1])) {
    shape[name] = z
      .string()
      .min(1)
      .describe(`Path parameter {${name}} of ${row[0]} ${row[1]}`);
  }
  shape.query = z
    .record(queryValueSchema)
    .optional()
    .describe("Query-string parameters (Page, PageSize, PageToken, filters)");
  shape.form = z
    .record(z.unknown())
    .optional()
    .describe("Form-encoded request body fields sent as application/x-www-form-urlencoded");
  return z.object(shape);
}

function makeTool(client: OrchidClient, row: EndpointRow): McpTool {
  const [method, path, operationId] = row;
  const paramNames = pathParams(path);
  const schema = schemaFor(row);
  return {
    name: operationId,
    description: `${method} ${path} - Twilio Conversations operation "${operationId}".`,
    method,
    path,
    operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input ?? {});
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      const data = parsed.data as Record<string, unknown>;
      const pathValues: Record<string, string> = {};
      for (const name of paramNames) {
        pathValues[name] = String(data[name] ?? "");
      }
      const query = data.query as Record<string, string | number | boolean> | undefined;
      const form = data.form as Record<string, unknown> | undefined;
      try {
        const result = await client.call(operationId, {
          path: pathValues,
          query,
          form,
        });
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINT_TABLE.map((row) => makeTool(client, row));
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
