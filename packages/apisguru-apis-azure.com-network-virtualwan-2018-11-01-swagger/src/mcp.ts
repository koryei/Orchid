import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  hasRequestBody,
  pathParamNames,
  type CallArgs,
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

/** Semantic MCP server exposing every operation of the VirtualWAN API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualwan-2018-11-01-swagger";
const SERVER_VERSION = "2018.11.1";

/** `virtualHubs_List` -> `virtual_hubs_list`. */
function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
}

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "ok" : typeof data === "string" ? data : JSON.stringify(data);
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

/** Build a strict Zod schema from the path parameters of one endpoint row. */
function schemaFor(endpoint: EndpointSpec): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(endpoint.path)) {
    shape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  shape["apiVersion"] = z.string().min(1).optional().describe("Override the api-version query parameter");
  shape["query"] = z
    .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
    .optional()
    .describe("Extra query-string parameters");
  if (hasRequestBody(endpoint.method)) {
    shape["body"] = z.record(z.string(), z.unknown()).optional().describe("JSON request body");
  }
  return z.object(shape).strict();
}

interface ParsedInput {
  readonly pathParams: Record<string, string>;
  readonly query: Record<string, string | number | boolean>;
  readonly body: unknown;
}

function readInput(path: string, input: unknown): ParsedInput {
  const record = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>;
  const pathParams: Record<string, string> = {};
  for (const name of pathParamNames(path)) {
    const value = record[name];
    pathParams[name] = typeof value === "string" ? value : String(value ?? "");
  }
  const rawQuery = record["query"];
  const query: Record<string, string | number | boolean> = {};
  if (typeof rawQuery === "object" && rawQuery !== null) {
    for (const [key, value] of Object.entries(rawQuery)) {
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        query[key] = value;
      }
    }
  }
  const apiVersion = record["apiVersion"];
  if (typeof apiVersion === "string") {
    query["api-version"] = apiVersion;
  }
  return { pathParams, query, body: record["body"] };
}

/** Build one MCP tool per endpoint row, all wired to the SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint: EndpointSpec): McpTool => {
    const schema = schemaFor(endpoint);
    return {
      name: toolName(endpoint.operationId),
      description: `${endpoint.method} ${endpoint.path} (${endpoint.operationId}) on the Azure VirtualWAN management API.`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const check = schema.safeParse(input ?? {});
        if (!check.success) {
          return errorResult(new Error(check.error.issues.map((issue) => issue.message).join("; ")));
        }
        const parsed = readInput(endpoint.path, input ?? {});
        const args: CallArgs = { pathParams: parsed.pathParams, query: parsed.query };
        if (hasRequestBody(endpoint.method) && parsed.body !== undefined) {
          args.body = parsed.body;
        }
        try {
          return textResult(await client.call(endpoint.method, endpoint.path, args));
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

export type { ClientOptions, EndpointSpec };
