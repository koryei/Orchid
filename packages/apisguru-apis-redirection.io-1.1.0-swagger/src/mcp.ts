import { z } from "zod";
import { ApiError, OrchidClient } from "./client";
import { ENDPOINTS } from "./endpoints/index";
import { describe as describeRow, pathParams, toolName, type EndpointRow } from "./endpoints/row";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
  readonly structuredContent?: unknown;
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

/** Semantic MCP server exposing every operation of the redirection.io API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-redirection.io-1.1.0-swagger";
const SERVER_VERSION = "0.0.1";

/** Build the strict Zod input schema of one operation from its path template. */
export function schemaFor(row: EndpointRow): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParams(row[1])) {
    shape[name] = z.string().min(1).describe(`Path parameter {${name}}`);
  }
  shape["query"] = z
    .record(z.union([z.string(), z.number(), z.boolean()]))
    .optional()
    .describe("Query-string parameters of the operation");
  shape["body"] = z.unknown().optional().describe("JSON request body");
  shape["headers"] = z.record(z.string()).optional().describe("Extra request headers");
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }], structuredContent: data };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function buildTool(client: OrchidClient, row: EndpointRow, name: string): McpTool {
  const schema = schemaFor(row);
  const [method, path, operationId] = row;
  const pathKeys = pathParams(path);
  return {
    name,
    description: describeRow(row),
    method,
    path,
    operationId,
    inputSchema: schema,
    handler: async (input): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      const data: Record<string, unknown> = parsed.data;
      const pathParamsValue: Record<string, string> = {};
      for (const key of pathKeys) {
        pathParamsValue[key] = String(data[key]);
      }
      try {
        const result = await client.call(method, path, {
          pathParams: pathParamsValue,
          query: data["query"] as Record<string, string | number | boolean> | undefined,
          body: data["body"],
          headers: data["headers"] as Record<string, string> | undefined,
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
  const used = new Set<string>();
  const tools: McpTool[] = [];
  for (const row of ENDPOINTS) {
    let name = toolName(row);
    let suffix = 2;
    while (used.has(name)) {
      name = `${toolName(row)}_${suffix}`;
      suffix += 1;
    }
    used.add(name);
    tools.push(buildTool(client, row, name));
  }
  return tools;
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
