import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  pathParamNames,
  type ClientOptions,
  type EndpointSpec,
  type QueryValue,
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

/** Semantic MCP server exposing every operation of the Asana API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-asana.com-1.0-openapi";
const SERVER_VERSION = "1.0";

/** Query values accepted by generated tools (arrays are comma-joined). */
const queryValueSchema = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.array(z.union([z.string(), z.number()])),
]);

const querySchema = z.record(queryValueSchema).optional();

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

/** Input schema of one operation: required path params, free-form query and JSON body. */
function buildInputSchema(spec: EndpointSpec): z.ZodObject<z.ZodRawShape> {
  const names = pathParamNames(spec.path);
  const pathShape: z.ZodRawShape = {};
  for (const name of names) {
    pathShape[name] = z.string().min(1).describe(`Path parameter \`${name}\` of ${spec.path}`);
  }
  const shape: z.ZodRawShape = {
    query: querySchema.describe("Query string parameters, e.g. opt_fields, limit, offset"),
    body: z.unknown().optional().describe("JSON request body sent as the `data` envelope"),
  };
  if (names.length > 0) {
    shape.path = z.object(pathShape).strict().describe("Path parameters");
  }
  return z.object(shape).strict();
}

function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

interface ParsedInput {
  readonly path: Record<string, string | number>;
  readonly query: Record<string, QueryValue>;
  readonly body: unknown;
}

function parseInput(schema: z.ZodObject<z.ZodRawShape>, input: unknown): ParsedInput {
  const parsed = schema.parse(input);
  const record = parsed as Record<string, unknown>;
  const rawPath = record["path"];
  const path: Record<string, string | number> = {};
  if (rawPath && typeof rawPath === "object") {
    for (const [key, value] of Object.entries(rawPath)) {
      path[key] = typeof value === "number" ? value : String(value);
    }
  }
  const query: Record<string, QueryValue> = {};
  const rawQuery = record["query"];
  if (rawQuery && typeof rawQuery === "object") {
    for (const [key, value] of Object.entries(rawQuery)) {
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        query[key] = value;
      } else if (Array.isArray(value)) {
        query[key] = value.map((item) => (typeof item === "number" ? item : String(item)));
      }
    }
  }
  return { path, query, body: record["body"] };
}

function buildTool(client: OrchidClient, spec: EndpointSpec): McpTool {
  const schema = buildInputSchema(spec);
  return {
    name: toolName(spec.operationId),
    description: `Asana ${spec.method} ${spec.path} (operationId: ${spec.operationId}).`,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      let parsed: ParsedInput;
      try {
        parsed = parseInput(schema, input);
      } catch (error) {
        return errorResult(error);
      }
      try {
        const data = await client.request<unknown>(spec.method, spec.path, {
          path: parsed.path,
          query: parsed.query,
          body: parsed.body,
        });
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((spec) => buildTool(client, spec));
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
