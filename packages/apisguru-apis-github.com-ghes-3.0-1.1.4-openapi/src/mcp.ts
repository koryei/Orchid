import { z } from "zod";
import {
  ApiError,
  GithubClient,
  SDK_ENDPOINTS,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the GitHub v3 REST API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-github.com-ghes-3.0-1.1.4-openapi";
const SERVER_VERSION = "1.1.4";

const queryScalar = z.union([z.string(), z.number(), z.boolean()]);

const querySchema = z
  .record(z.string(), z.union([queryScalar, z.array(queryScalar)]))
  .describe("Query string parameters; arrays are appended as repeated values.");

const bodySchema = z
  .unknown()
  .describe("JSON request body matching the OpenAPI requestBody schema, if any.");

const headersSchema = z
  .record(z.string(), z.string())
  .describe("Extra HTTP headers for this call, e.g. a preview media type.");

/** Extract the `{placeholder}` names of a path template. */
export function pathParamNames(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

/** Strict Zod input schema for one endpoint path template. */
export function buildInputSchema(path: string): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {
    query: querySchema.optional(),
    body: bodySchema.optional(),
    headers: headersSchema.optional(),
  };
  for (const name of pathParamNames(path)) {
    shape[name] = z
      .union([z.string(), z.number()])
      .describe(`Path parameter \`${name}\` of ${path}.`);
  }
  return z.object(shape).strict();
}

/** Turn an endpoint into a unique, snake_case MCP tool name. */
export function toolName(endpoint: EndpointSpec): string {
  const slug = endpoint.path
    .split("/")
    .filter((segment) => segment.length > 0)
    .map((segment) => segment.replace(/[{}]/g, "").replace(/[^A-Za-z0-9]+/g, "_"))
    .join("_");
  const verb = endpoint.method.toLowerCase();
  return slug.length === 0 ? `root_${verb}` : `${slug}_${verb}`;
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

function splitInput(
  path: string,
  input: Record<string, unknown>
): { pathParams: Record<string, PathValue>; query: Record<string, QueryValue>; body: unknown; headers: Record<string, string> } {
  const pathParams: Record<string, PathValue> = {};
  for (const name of pathParamNames(path)) {
    const value = input[name];
    if (typeof value === "string" || typeof value === "number") {
      pathParams[name] = value;
    }
  }
  const query = (input.query ?? {}) as Record<string, QueryValue>;
  const body = input.body;
  const headers = (input.headers ?? {}) as Record<string, string>;
  return { pathParams, query, body, headers };
}

/** Build a semantic MCP tool for a single endpoint. */
export function createTool(client: GithubClient, endpoint: EndpointSpec): McpTool {
  const schema = buildInputSchema(endpoint.path);
  const summary = `${endpoint.method} ${endpoint.path}`;
  return {
    name: toolName(endpoint),
    description: `GitHub REST API operation ${endpoint.operationId} (${summary}). Wraps the zero-dependency SDK client for this endpoint.`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: schema,
    handler: async (input) => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(
          new Error(
            `Invalid input for ${summary}: ${parsed.error.issues
              .map((issue) => `${issue.path.join(".") || "input"} ${issue.message}`)
              .join("; ")}`
          )
        );
      }
      const fields = parsed.data as Record<string, unknown>;
      const { pathParams, query, body, headers } = splitInput(endpoint.path, fields);
      try {
        const data = await client.request(endpoint.method, endpoint.path, {
          pathParams,
          query,
          body,
          headers,
        });
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: GithubClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => createTool(client, endpoint));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: GithubClient): McpServer {
  const tools = createMcpTools(client);
  const index = new Map(tools.map((tool) => [tool.name, tool]));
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
      const tool = index.get(name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new GithubClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new GithubClient());

export type { ClientOptions };
