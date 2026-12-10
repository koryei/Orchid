import { z } from "zod";
import {
  ApiError,
  OPERATIONS,
  OrchidClient,
  type CallOptions,
  type ClientOptions,
  type OperationParam,
  type OperationSpec,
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

/** Semantic MCP server exposing every operation of the Azure Resources API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-resources-2017-05-10-swagger";
const SERVER_VERSION = "0.0.1";

/** Path placeholders in order of appearance for a templated path. */
export function pathParamNames(path: string): readonly string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

function queryField(param: OperationParam): z.ZodTypeAny {
  if (param.type === "int") {
    return z
      .union([z.number().int(), z.string().regex(/^-?\d+$/)])
      .optional()
      .describe(`${param.name} (integer query parameter)`);
  }
  return z.string().optional().describe(`${param.name} (string query parameter)`);
}

/** Strict Zod schema describing the inputs of one operation. */
export function buildInputSchema(spec: OperationSpec): z.ZodObject<z.ZodRawShape> {
  const pathShape: z.ZodRawShape = {};
  for (const name of pathParamNames(spec.path)) {
    pathShape[name] = z.string().min(1).describe(`${name} path parameter`);
  }
  const queryShape: z.ZodRawShape = {};
  for (const param of spec.query) {
    queryShape[param.name] = queryField(param);
  }
  const shape: z.ZodRawShape = {
    pathParams: z.object(pathShape).strict().describe("Values for the templated path segments"),
    query: z.object(queryShape).strict().optional().describe("Query-string parameters"),
  };
  if (spec.body) {
    shape.body = z
      .record(z.string(), z.unknown())
      .describe("JSON request body defined by the OpenAPI requestBody");
  }
  shape.signal = z.never().optional().describe("Abort signals are not accepted over MCP");
  return z.object(shape).strict();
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

function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();
}

interface ParsedCall {
  pathParams: Record<string, string>;
  query: Record<string, string | number>;
  body?: unknown;
}

function parseInput(schema: z.ZodObject<z.ZodRawShape>, input: unknown): ParsedCall {
  const parsed = schema.parse(input);
  const pathParams: Record<string, string> = {};
  const rawPath = parsed["pathParams"];
  if (rawPath !== null && typeof rawPath === "object") {
    for (const [key, value] of Object.entries(rawPath)) {
      if (typeof value === "string") {
        pathParams[key] = value;
      }
    }
  }
  const query: Record<string, string | number> = {};
  const rawQuery = parsed["query"];
  if (rawQuery !== null && typeof rawQuery === "object") {
    for (const [key, value] of Object.entries(rawQuery)) {
      if (typeof value === "string" || typeof value === "number") {
        query[key] = value;
      }
    }
  }
  const body = parsed["body"];
  return body === undefined ? { pathParams, query } : { pathParams, query, body };
}

/** Build one MCP tool per OpenAPI operation bound to a client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return OPERATIONS.map((spec) => {
    const inputSchema = buildInputSchema(spec);
    const callOptions = (input: unknown): CallOptions => {
      const parsed = parseInput(inputSchema, input);
      return { pathParams: parsed.pathParams, query: parsed.query, body: parsed.body };
    };
    return {
      name: toolName(spec.operationId),
      description: `${spec.summary} (${spec.method} ${spec.path}${spec.body ? ", JSON body" : ""})`,
      method: spec.method,
      path: spec.path,
      operationId: spec.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        try {
          return textResult(await client.call(spec.operationId, callOptions(input)));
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
