import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  OPERATIONS,
  type ClientOptions,
  type OperationId,
  type ParamValue,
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

/** Semantic MCP server exposing every operation of the Bungie.Net API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-bungie.net-2.18.0-openapi";
const SERVER_VERSION = "2.18.0";
const PATH_PARAM = /\{([^}]+)\}/g;
const WRITE_METHODS: ReadonlySet<string> = new Set<string>(["POST", "PUT", "PATCH"]);

function pathParamsOf(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(PATH_PARAM)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}

function camelToSnake(value: string): string {
  const snake = value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();
  return snake.replace(/^_+/, "").replace(/_+$/, "");
}

function toParamValue(value: unknown): ParamValue {
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (Array.isArray(value)) {
    const items: (string | number)[] = [];
    for (const entry of value) {
      if (typeof entry === "string" || typeof entry === "number") {
        items.push(entry);
      }
    }
    return items.length > 0 ? items : undefined;
  }
  return undefined;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
}

/** Build the strict Zod input schema for one operation. */
function schemaFor(path: string, querySpec: string, method: string): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamsOf(path)) {
    shape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  if (querySpec.length > 0) {
    for (const name of querySpec.split(",")) {
      shape[name] = z
        .union([z.string(), z.number(), z.boolean(), z.array(z.union([z.string(), z.number()]))])
        .optional()
        .describe(`Query parameter ${name}`);
    }
  }
  if (WRITE_METHODS.has(method)) {
    shape["body"] = z.unknown().optional().describe("JSON request body");
  }
  return z.object(shape).strict();
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return OPERATIONS.map(([method, path, operationId, querySpec]) => {
    const inputSchema = schemaFor(path, querySpec, method);
    return {
      name: camelToSnake(operationId),
      description: `${method} ${path} — Bungie.Net operation ${operationId}.`,
      method,
      path,
      operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const values = parsed.data;
        const params: Record<string, ParamValue> = {};
        for (const [key, value] of Object.entries(values)) {
          if (key === "body") {
            continue;
          }
          const paramValue = toParamValue(value);
          if (paramValue !== undefined) {
            params[key] = paramValue;
          }
        }
        const body = values["body"];
        try {
          const result = await client.invoke(operationId as OperationId, {
            params,
            body: body === undefined ? undefined : JSON.parse(JSON.stringify(body)),
          });
          return textResult(result);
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
