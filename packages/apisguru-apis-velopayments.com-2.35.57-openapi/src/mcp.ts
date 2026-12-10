import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type ClientOptions, type EndpointSpec } from "./client";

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

/** Semantic MCP server exposing every operation of the Velo Payments APIs. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-velopayments.com-2.35.57-openapi";
const SERVER_VERSION = "2.35.57";

const scalarSchema = z.union([z.string(), z.number(), z.boolean()]);

const pathValuesSchema = z.record(z.string(), z.union([z.string(), z.number()]));
const queryValuesSchema = z.record(z.string(), scalarSchema);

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

function pathParameterNames(pathTemplate: string): string[] {
  const names: string[] = [];
  for (const match of pathTemplate.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

function buildSchema(endpoint: EndpointSpec): z.ZodObject<z.ZodRawShape> {
  const names = pathParameterNames(endpoint.path);
  const pathShape: z.ZodRawShape = {};
  for (const name of names) {
    pathShape[name] = z
      .union([z.string().min(1), z.number()])
      .describe(`Path parameter "${name}" substituted into ${endpoint.path}`);
  }
  const pathSchema =
    names.length > 0
      ? pathValuesSchema
          .and(z.object(pathShape).strict())
          .describe(`Required path parameters for ${endpoint.method} ${endpoint.path}`)
      : pathValuesSchema.optional().describe("No path parameters are defined for this operation");

  return z
    .object({
      path: pathSchema,
      query: queryValuesSchema.optional().describe("Query-string parameters"),
      body: z.unknown().optional().describe("JSON request body"),
      headers: z.record(z.string(), z.string()).optional().describe("Additional request headers"),
    })
    .strict();
}

/**
 * Build a semantic MCP tool for a single OpenAPI operation.
 *
 * The handler validates its input with the strict Zod schema, executes the
 * call against the SDK client and returns the JSON payload as text content.
 */
export function createMcpTool(client: OrchidClient, endpoint: EndpointSpec): McpTool {
  const schema = buildSchema(endpoint);
  return {
    name: endpoint.operationId,
    description: `${endpoint.method} ${endpoint.path} (${endpoint.operationId}) on the Velo Payments APIs.`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input ?? {});
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      const data = parsed.data as {
        path?: Record<string, string | number>;
        query?: Record<string, string | number | boolean>;
        body?: unknown;
        headers?: Record<string, string>;
      };
      try {
        const result = await client.request(endpoint.method, endpoint.path, {
          path: data.path,
          query: data.query,
          body: data.body,
          headers: data.headers,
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
  return SDK_ENDPOINTS.map((endpoint) => createMcpTool(client, endpoint));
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
