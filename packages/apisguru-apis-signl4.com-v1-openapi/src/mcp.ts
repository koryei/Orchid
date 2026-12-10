import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";
import { ROUTES, operationIdOf, pathParamNames, type OperationId, type Route } from "./routes";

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

/** Semantic MCP server exposing every operation of the SIGNL4 API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-signl4.com-v1-openapi";
const SERVER_VERSION = "0.0.1";

const querySchema = z.record(z.union([z.string(), z.number(), z.boolean()]));

const bodySchema = z.union([z.record(z.unknown()), z.array(z.unknown())]);

function inputSchemaFor(path: string): z.ZodTypeAny {
  const names = pathParamNames(path);
  const shape: Record<string, z.ZodTypeAny> = {
    query: querySchema.optional().describe("Query-string parameters of the operation"),
    body: bodySchema.optional().describe("JSON request body of the operation"),
  };
  if (names.length > 0) {
    const pathShape: Record<string, z.ZodTypeAny> = {};
    for (const name of names) {
      pathShape[name] = z.union([z.string(), z.number()]).describe(`Path parameter ${name}`);
    }
    shape.path = z.object(pathShape).strict().describe("Values for the path placeholders");
  }
  return z.object(shape).strict();
}

const SCHEMAS = new Map<string, z.ZodTypeAny>(
  ROUTES.map((route: Route) => [operationIdOf(route), inputSchemaFor(route[1])])
);

function toolNameOf(operationId: string): string {
  return operationId.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}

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

interface ParsedInput {
  readonly path?: Readonly<Record<string, string | number>>;
  readonly query?: Readonly<Record<string, string | number | boolean>>;
  readonly body?: Record<string, unknown> | readonly unknown[];
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ROUTES.map((route: Route): McpTool => {
    const method = route[0];
    const path = route[1];
    const operationId: OperationId = operationIdOf(route);
    const schema = SCHEMAS.get(operationId) ?? inputSchemaFor(path);
    return {
      name: toolNameOf(operationId),
      description: `${route[2]} (${method} ${path})`,
      method,
      path,
      operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const value = parsed.data as ParsedInput;
        try {
          const result = await client.call(operationId, {
            path: value.path,
            query: value.query,
            body: value.body,
          });
          return textResult(result);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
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
