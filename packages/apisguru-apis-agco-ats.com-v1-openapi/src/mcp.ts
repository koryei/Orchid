import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type ClientOptions } from "./client";
import {
  MAX_PATH_VALUE_LENGTH,
  MAX_QUERY_PARAMS,
  assertNoPrototypePollution,
  isDangerousKey,
  sanitizeMessage,
} from "./security";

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

/** Semantic MCP server exposing every operation of the AGCO API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-agco-ats.com-v1-openapi";
const SERVER_VERSION = "0.0.1";

const MAX_QUERY_VALUE_LENGTH = 4_096;
const MAX_QUERY_KEY_LENGTH = 128;

const queryValueSchema = z.union([
  z.string().max(MAX_QUERY_VALUE_LENGTH),
  z.number().finite(),
  z.boolean(),
]);

const querySchema = z
  .record(z.string().min(1).max(MAX_QUERY_KEY_LENGTH), queryValueSchema)
  .refine((query) => Object.keys(query).length <= MAX_QUERY_PARAMS, {
    message: `At most ${MAX_QUERY_PARAMS} query parameters are allowed`,
  })
  .refine((query) => Object.keys(query).every((key) => !isDangerousKey(key)), {
    message: "Unsafe query parameter name",
  });

const pathValueSchema = z.union([
  z.string().min(1).max(MAX_PATH_VALUE_LENGTH),
  z.number().finite(),
  z.boolean(),
]);

/** Input schema shared by every tool: path params, query params and JSON body. */
function buildInputSchema(paramNames: readonly string[]): z.ZodTypeAny {
  const pathShape: Record<string, z.ZodTypeAny> = {};
  for (const name of paramNames) {
    pathShape[name] = pathValueSchema.describe(`Path parameter {${name}}`);
  }
  return z
    .object({
      pathParams: z.object(pathShape).strict().describe("Values for the path template placeholders"),
      query: querySchema.optional().describe("Query-string parameters"),
      body: z.unknown().optional().describe("JSON request body, when the operation accepts one"),
    })
    .strict()
    .superRefine((value, context) => {
      if (value.body === undefined) {
        return;
      }
      try {
        assertNoPrototypePollution(value.body);
      } catch (error) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["body"],
          message: error instanceof Error ? error.message : "Unsafe body",
        });
      }
    });
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown, secret?: string): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  let message = sanitizeMessage(raw);
  if (secret && secret.length >= 4) {
    message = message.split(secret).join("[REDACTED]");
  }
  if (error instanceof z.ZodError) {
    const first = error.issues[0];
    message = first ? `${first.path.join(".")}: ${first.message}` : "Invalid input";
  }
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}

interface ParsedInput {
  pathParams: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean>;
  body?: unknown;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint): McpTool => {
    const route = client.route(endpoint.operationId);
    const inputSchema = buildInputSchema(route.params);
    return {
      name: toolName(endpoint.operationId),
      description: `${endpoint.method} ${endpoint.path} (${endpoint.operationId})`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        let parsed: ParsedInput;
        try {
          parsed = inputSchema.parse(input ?? { pathParams: {} }) as ParsedInput;
        } catch (error) {
          return errorResult(error);
        }
        try {
          const data = await client.call(endpoint.operationId, {
            pathParams: parsed.pathParams,
            query: parsed.query,
            body: parsed.body,
          });
          return textResult(data);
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
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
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
      const tool = byName.get(name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${sanitizeMessage(name, 80)}` }], isError: true };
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
