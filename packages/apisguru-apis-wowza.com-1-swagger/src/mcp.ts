import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type EndpointSpec,
  type PathParams,
  type QueryParams,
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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Wowza Streaming Cloud API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-wowza.com-1-swagger";
const SERVER_VERSION = "0.0.1";

const PATH_PARAM_RE = /\{([^}]+)\}/g;

/** Names of the `{param}` placeholders in an OpenAPI path template. */
export function pathParamNames(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(PATH_PARAM_RE)) {
    const name = match[1];
    if (typeof name === "string") {
      names.push(name);
    }
  }
  return names;
}

/** Turn `showLiveStreamState` into `show live stream state`. */
function humanize(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/_/g, " ")
    .toLowerCase()
    .trim();
}

const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);

/** Strict Zod schema accepting path parameters plus optional query and body. */
function buildSchema(paramNames: readonly string[]): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of paramNames) {
    shape[name] = z.string().min(1).describe(`Path parameter "${name}"`);
  }
  shape.query = z
    .record(queryValueSchema)
    .optional()
    .describe("Query string parameters for this operation");
  shape.body = z
    .unknown()
    .optional()
    .describe("JSON request body, matching the operation's request schema");
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data) ?? "null";
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const details = error instanceof z.ZodError ? `: ${error.issues.map((i) => i.message).join("; ")}` : "";
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : `${message}${details}` }],
    isError: true,
  };
}

/** Build a single MCP tool for one OpenAPI operation. */
function buildTool(client: OrchidClient, endpoint: EndpointSpec): McpTool {
  const paramNames = pathParamNames(endpoint.path);
  const schema = buildSchema(paramNames);
  return {
    name: endpoint.operationId,
    description: `${endpoint.method} ${endpoint.path} — ${humanize(endpoint.operationId)}.`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const data = parsed.data as Record<string, unknown>;
      const pathParams: PathParams = {};
      for (const name of paramNames) {
        const value = data[name];
        if (typeof value === "string" || typeof value === "number") {
          pathParams[name] = value;
        }
      }
      const query = data.query as QueryParams | undefined;
      const body: unknown = data.body;
      try {
        const result = await client.call(endpoint.method, endpoint.path, {
          pathParams,
          query,
          body,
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
  return SDK_ENDPOINTS.map((endpoint) => buildTool(client, endpoint));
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
