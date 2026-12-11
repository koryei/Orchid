import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type EndpointSpec,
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

const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);

/** Parsed input accepted by every generated MCP tool. */
export interface ToolInput {
  readonly path?: Readonly<Record<string, string>>;
  readonly query?: Readonly<Record<string, string | number | boolean>>;
  readonly body?: unknown;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<ToolInput>;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the App Center API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodType<ToolInput> }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-appcenter.ms-v0.1-openapi";
const SERVER_VERSION = "0.0.1";

/** Extract the `{name}` placeholders of an OpenAPI path template. */
export function pathParamNames(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (typeof name === "string") {
      names.push(name);
    }
  }
  return names;
}

/** Strict Zod schema for one operation: path params, query and body. */
export function buildInputSchema(template: string): z.ZodType<ToolInput> {
  const shape: Record<string, z.ZodString> = {};
  for (const name of pathParamNames(template)) {
    shape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  return z
    .object({
      path: z.object(shape).strict().optional(),
      query: z.record(z.string(), queryValueSchema).optional(),
      body: z.unknown().optional(),
    })
    .strict()
    .describe(`Parameters for ${template}`);
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: text ?? "null" }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function makeHandler(
  client: OrchidClient,
  endpoint: EndpointSpec,
  schema: z.ZodType<ToolInput>
): (input: unknown) => Promise<McpToolResult> {
  return async (input: unknown): Promise<McpToolResult> => {
    const parsed = schema.safeParse(input ?? {});
    if (!parsed.success) {
      return errorResult(new Error(parsed.error.message));
    }
    try {
      const data = await client.request<unknown>(endpoint.method, endpoint.path, parsed.data.path ?? {}, {
        query: parsed.data.query,
        body: parsed.data.body,
      });
      return textResult(data);
    } catch (error) {
      return errorResult(error);
    }
  };
}

function toolName(endpoint: EndpointSpec, used: Set<string>): string {
  const base = endpoint.operationId.replace(/[^A-Za-z0-9]+/g, "_").toLowerCase();
  let candidate = base;
  let suffix = 2;
  while (used.has(candidate)) {
    candidate = `${base}_${suffix}`;
    suffix += 1;
  }
  used.add(candidate);
  return candidate;
}

/** Build the MCP tool catalogue bound to a specific SDK client (100% of endpoints). */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const used = new Set<string>();
  return SDK_ENDPOINTS.map((endpoint) => {
    const inputSchema = buildInputSchema(endpoint.path);
    return {
      name: toolName(endpoint, used),
      description: `${endpoint.method} ${endpoint.path} — App Center operation ${endpoint.operationId}.`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: makeHandler(client, endpoint, inputSchema),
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
