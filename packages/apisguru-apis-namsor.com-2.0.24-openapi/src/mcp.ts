import { z } from "zod";
import {
  ApiError,
  NamsorClient,
  SDK_ENDPOINTS,
  type CallOptions,
  type ClientOptions,
} from "./client";
import { pathParamNames } from "./endpoints";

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

/** Semantic MCP server exposing every operation of the NamSor API v2. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-namsor.com-2.0.24-openapi";
const SERVER_VERSION = "2.0.24";

/** Schema of one path placeholder, derived from its name in the template. */
function pathParamSchema(name: string): z.ZodTypeAny {
  const label = name.toLowerCase();
  if (label.includes("iso") || label.includes("country")) {
    return z
      .string()
      .min(2)
      .max(16)
      .regex(/^[A-Za-z0-9-]+$/, `${name} must be an ISO code`)
      .describe(`${name} (ISO code, example: US or US-CA)`);
  }
  if (label === "anonymized" || label === "learnable") {
    return z.boolean().describe(`${name} (boolean flag)`);
  }
  if (label.includes("gender")) {
    return z
      .string()
      .min(1)
      .regex(/^[A-Za-z]+$/, `${name} must be a gender word`)
      .describe(`${name} (known gender, example: male)`);
  }
  return z
    .string()
    .min(1)
    .max(512)
    .describe(`${name} (example: John Smith)`);
}

/** Body schema for POST operations: a JSON object describing the batch payload. */
const bodySchema = z
  .record(z.string(), z.unknown())
  .describe("JSON request body, see the OpenAPI schema of this operation");

/** Input schema generated from an endpoint row. */
function buildInputSchema(method: string, path: string): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParamNames(path)) {
    shape[name] = pathParamSchema(name);
  }
  if (method === "POST" || method === "PUT" || method === "PATCH") {
    shape.body = bodySchema;
  }
  return z.object(shape).strict();
}

function toolName(path: string, operationId: string): string {
  const slug = path
    .replace(/^\/api2\/json\//, "")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
  const unique = `${slug}_${operationId}`.replace(/[^A-Za-z0-9]+/g, "_").toLowerCase();
  return unique.replace(/_+/g, "_").replace(/^_+|_+$/g, "");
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

function describe(method: string, path: string, operationId: string): string {
  const params = pathParamNames(path);
  const shape = params.length > 0 ? ` Path parameters: ${params.join(", ")}.` : "";
  const body = method === "POST" ? " Send a JSON body with the batch payload." : "";
  return `${method} ${path} (${operationId}).${shape}${body}`;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: NamsorClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const schema = buildInputSchema(endpoint.method, endpoint.path);
    return {
      name: toolName(endpoint.path, endpoint.operationId),
      description: describe(endpoint.method, endpoint.path, endpoint.operationId),
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const values = parsed.data as Record<string, unknown>;
        const pathValues: Record<string, string | number | boolean> = {};
        for (const name of pathParamNames(endpoint.path)) {
          const value = values[name];
          if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
            pathValues[name] = value;
          }
        }
        const options: CallOptions = { path: pathValues };
        if (values.body !== undefined) {
          options.body = values.body;
        }
        try {
          return textResult(await client.call(endpoint.method, endpoint.path, options));
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: NamsorClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new NamsorClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new NamsorClient());

export type { ClientOptions };
