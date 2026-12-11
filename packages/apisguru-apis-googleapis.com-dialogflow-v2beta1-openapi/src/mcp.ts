import { z } from "zod";
import { ApiError, OrchidClient, pathParamNames, type ClientOptions } from "./client";
import { ENDPOINT_TABLE } from "./endpoints/index";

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

/** Semantic MCP server exposing every operation of the Dialogflow API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-dialogflow-v2beta1-openapi";
const SERVER_VERSION = "0.0.1";

const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);

/** Build the strict Zod input schema of an operation from its path template. */
function buildInputSchema(path: string): z.ZodTypeAny {
  const pathShape: Record<string, z.ZodString> = {};
  for (const name of pathParamNames(path)) {
    pathShape[name] = z.string().min(1).describe(`Path parameter {${name}}`);
  }
  return z
    .object({
      path: z.object(pathShape).strict().optional(),
      query: z.record(queryValueSchema).optional().describe("Query string parameters"),
      body: z.unknown().optional().describe("JSON request body"),
    })
    .strict();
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

/** Kebab-case tool name derived from the operation id. */
function toolName(operationId: string): string {
  return operationId.replace(/\./g, "_");
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINT_TABLE.map(([method, path, operationId]): McpTool => {
    const inputSchema = buildInputSchema(path);
    return {
      name: toolName(operationId),
      description: `${method} ${path} - Dialogflow v2beta1 operation ${operationId}.`,
      method,
      path,
      operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
        }
        const value = parsed.data as {
          path?: Record<string, string>;
          query?: Record<string, string | number | boolean>;
          body?: unknown;
        };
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
