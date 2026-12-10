import { z } from "zod";
import {
  ApiError,
  RubrikClient,
  SDK_ENDPOINTS,
  type EndpointSpec,
  type PathValue,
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

/** Semantic MCP server exposing every operation of the Rubrik REST API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-rubrikinc.github.io-v1-openapi";
const SERVER_VERSION = "1.0";

const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);
const pathValueSchema = z.union([z.string(), z.number()]);

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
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

function pathParamNames(path: string): readonly string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}

function buildInputSchema(path: string): z.ZodTypeAny {
  const names = pathParamNames(path);
  const shape: Record<string, z.ZodTypeAny> = {
    query: z
      .record(z.string(), queryValueSchema)
      .optional()
      .describe("Query-string parameters of the operation"),
    body: z.unknown().optional().describe("JSON request body of the operation, when it accepts one"),
  };
  if (names.length > 0) {
    const pathShape: Record<string, z.ZodTypeAny> = {};
    for (const name of names) {
      pathShape[name] = pathValueSchema.describe(`Path parameter \`${name}\``);
    }
    shape.pathParams = z.object(pathShape).strict().describe("Required path parameters");
  }
  return z.object(shape).strict();
}

function buildTool(client: RubrikClient, endpoint: EndpointSpec, name: string): McpTool {
  const inputSchema = buildInputSchema(endpoint.path);
  return {
    name,
    description: `${endpoint.method} ${endpoint.path} (${endpoint.operationId}) on the Rubrik REST API.`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      const value = parsed.data as {
        pathParams?: Record<string, PathValue>;
        query?: Record<string, QueryValue>;
        body?: unknown;
      };
      try {
        return textResult(
          await client.call(
            endpoint.operationId,
            {
              pathParams: value.pathParams,
              query: value.query,
              body: value.body,
            },
            {}
          )
        );
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: RubrikClient): readonly McpTool[] {
  const used = new Set<string>();
  const tools: McpTool[] = [];
  for (const endpoint of SDK_ENDPOINTS) {
    let name = endpoint.operationId;
    let suffix = 2;
    while (used.has(name)) {
      name = `${endpoint.operationId}_${suffix}`;
      suffix += 1;
    }
    used.add(name);
    tools.push(buildTool(client, endpoint, name));
  }
  return tools;
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: RubrikClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new RubrikClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new RubrikClient());
