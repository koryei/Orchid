import { z } from "zod";
import { ApiError, ClassroomClient, type ClientOptions } from "./client";
import { OPERATIONS, pathParamNames, type OperationDef } from "./operations";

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

/** Semantic MCP server exposing every operation of the Classroom API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-classroom-v1-openapi";
const SERVER_VERSION = "1.0.0";

/** Convert `classroom.courses.announcements.list` into `classroom_courses_announcements_list`. */
export function toolNameFor(operationId: string): string {
  return operationId.replace(/\./g, "_");
}

const queryValueSchema = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.array(z.union([z.string(), z.number()])),
]);

/** Strict Zod input schema for one operation. */
export function schemaFor(op: OperationDef): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  const pathShape: z.ZodRawShape = {};
  for (const name of pathParamNames(op.path)) {
    pathShape[name] = z.string().min(1).describe(`Path parameter \`${name}\` of ${op.path}`);
  }
  if (Object.keys(pathShape).length > 0) {
    shape.path = z.object(pathShape).strict().describe("Path parameter values");
  }
  const queryShape: z.ZodRawShape = {};
  for (const [name, kind] of op.query) {
    if (kind === "int") {
      queryShape[name] = z.number().int().optional();
    } else if (kind === "bool") {
      queryShape[name] = z.boolean().optional();
    } else if (kind === "list") {
      queryShape[name] = z.array(z.string()).optional();
    } else {
      queryShape[name] = z.string().optional();
    }
  }
  if (Object.keys(queryShape).length > 0) {
    shape.query = z.object(queryShape).strict().optional().describe("Query-string parameters");
  }
  if (op.body !== undefined) {
    shape.body = z
      .record(z.string(), z.unknown())
      .optional()
      .describe(`JSON request body (OpenAPI schema \`${op.body}\`)`);
  }
  return z.object(shape).strict();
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

interface ParsedCall {
  path?: Record<string, string | number>;
  query?: Record<string, string | number | boolean | readonly (string | number)[]>;
  body?: unknown;
}

function toCallParams(parsed: ParsedCall): {
  path?: Record<string, string | number>;
  query?: Record<string, string | number | boolean | readonly (string | number)[]>;
  body?: unknown;
} {
  const out: {
    path?: Record<string, string | number>;
    query?: Record<string, string | number | boolean | readonly (string | number)[]>;
    body?: unknown;
  } = {};
  if (parsed.path !== undefined) {
    out.path = parsed.path;
  }
  if (parsed.query !== undefined) {
    out.query = parsed.query;
  }
  if (parsed.body !== undefined) {
    out.body = parsed.body;
  }
  return out;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ClassroomClient): readonly McpTool[] {
  return OPERATIONS.map((op) => {
    const schema = schemaFor(op);
    return {
      name: toolNameFor(op.operationId),
      description: `${op.summary} (${op.method} ${op.path})`,
      method: op.method,
      path: op.path,
      operationId: op.operationId,
      inputSchema: schema,
      handler: (input) =>
        run(schema, input, async (parsed): Promise<unknown> =>
          client.request(op.method, op.path, toCallParams(parsed as ParsedCall))
        ),
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ClassroomClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ClassroomClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ClassroomClient());

export type { ClientOptions };
