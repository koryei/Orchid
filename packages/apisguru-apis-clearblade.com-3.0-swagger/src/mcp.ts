/**
 * Semantic MCP server for the ClearBlade platform API.
 *
 * Every OpenAPI operation becomes one MCP tool. Tools are generated from the
 * endpoint table: the Zod input schema is derived from the `{placeholders}` of
 * the operation path, and the handler executes the operation through the SDK.
 */
import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";
import { ENDPOINT_ROWS } from "./endpoints";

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

/** Semantic MCP server over a ClearBlade SDK client. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-clearblade.com-3.0-swagger";
const SERVER_VERSION = "3.0.0";

/** A query-string value accepted by the generated schemas. */
export const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);

/** Extra input fields shared by every generated tool. */
const commonShape = {
  query: z.record(queryValueSchema).optional().describe("Query-string parameters for the operation"),
  headers: z.record(z.string()).optional().describe("Extra request headers for this call"),
  body: z.unknown().optional().describe("JSON request body, if the operation accepts one"),
};

/** Extract the `{name}` placeholders of an OpenAPI path. */
export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** Build the strict Zod input schema for one operation path. */
export function buildInputSchema(path: string): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = { ...commonShape };
  for (const name of pathParamNames(path)) {
    shape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  return z.object(shape).strict();
}

function toSnake(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (typeof data === "string") {
    text = data;
  } else if (data === undefined) {
    text = "success";
  } else {
    text = JSON.stringify(data);
  }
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

function splitInput(input: unknown, path: string): {
  pathParams: Record<string, string>;
  query: Record<string, string | number | boolean>;
  headers: Record<string, string>;
  body: unknown;
} {
  const record = typeof input === "object" && input !== null ? (input as Record<string, unknown>) : {};
  const pathParams: Record<string, string> = {};
  for (const name of pathParamNames(path)) {
    pathParams[name] = String(record[name]);
  }
  const query: Record<string, string | number | boolean> = {};
  const rawQuery = record["query"];
  if (typeof rawQuery === "object" && rawQuery !== null) {
    for (const [key, value] of Object.entries(rawQuery as Record<string, unknown>)) {
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        query[key] = value;
      }
    }
  }
  const headers: Record<string, string> = {};
  const rawHeaders = record["headers"];
  if (typeof rawHeaders === "object" && rawHeaders !== null) {
    for (const [key, value] of Object.entries(rawHeaders as Record<string, unknown>)) {
      if (typeof value === "string") {
        headers[key] = value;
      }
    }
  }
  return { pathParams, query, headers, body: record["body"] };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const used = new Set<string>();
  return ENDPOINT_ROWS.map(([method, path, operationId]) => {
    const schema = buildInputSchema(path);
    let name = toSnake(operationId);
    if (used.has(name)) {
      name = `${toSnake(method)}_${toSnake(path)}`;
    }
    used.add(name);
    const paramList = pathParamNames(path);
    const paramsText = paramList.length > 0 ? ` Path parameters: ${paramList.join(", ")}.` : "";
    return {
      name,
      description: `${operationId}: ${method} ${path}.${paramsText}`,
      method,
      path,
      operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input ?? {});
        if (!parsed.success) {
          return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
        }
        const { pathParams, query, headers, body } = splitInput(parsed.data, path);
        try {
          const data = await client.request(method, path, { pathParams, query, headers, body });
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

export type { ClientOptions };
