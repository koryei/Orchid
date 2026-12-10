import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  pathParameterNames,
  type ClientOptions,
  type EndpointSpec,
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

/** Semantic MCP server exposing every operation of the GitHub REST API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-github.com-api.github.com-1.1.4-openapi";
const SERVER_VERSION = "1.1.4";

const pathValueSchema = z.union([z.string().min(1), z.number()]);
const queryValueSchema = z.union([z.string(), z.number(), z.boolean(), z.null()]);

function buildInputSchema(template: string): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParameterNames(template)) {
    shape[name] = pathValueSchema;
  }
  if (!Object.prototype.hasOwnProperty.call(shape, "query")) {
    shape.query = z
      .record(queryValueSchema)
      .optional()
      .describe("Query-string parameters forwarded to the endpoint");
  }
  if (!Object.prototype.hasOwnProperty.call(shape, "body")) {
    shape.body = z.unknown().optional().describe("JSON request body for write operations");
  }
  return z.object(shape).strict();
}

function humanize(operationId: string): string {
  const [group, rest] = operationId.split("/");
  const words = (rest ?? group ?? operationId).replace(/[-_]+/g, " ").trim();
  const label = words.length > 0 ? words : operationId;
  return group && rest ? `${group}: ${label}` : label;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data) ?? "null";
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

function toPathParams(
  template: string,
  values: Readonly<Record<string, unknown>>
): Record<string, string | number> {
  const params: Record<string, string | number> = {};
  for (const name of pathParameterNames(template)) {
    const value = values[name];
    if (typeof value === "string" || typeof value === "number") {
      params[name] = value;
    }
  }
  return params;
}

function toQuery(values: unknown): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  if (!values || typeof values !== "object") {
    return query;
  }
  for (const [key, value] of Object.entries(values)) {
    if (value === null || typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      query[key] = value;
    }
  }
  return query;
}

function createTool(client: OrchidClient, spec: EndpointSpec, index: number): McpTool {
  const inputSchema = buildInputSchema(spec.path);
  const baseName = spec.operationId.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "").toLowerCase();
  return {
    name: `${baseName}_${index}`,
    description: `${humanize(spec.operationId)} (${spec.method} ${spec.path})`,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const values = parsed.data as Readonly<Record<string, unknown>>;
      try {
        const data = await client.request(spec.method, spec.path, {
          path: toPathParams(spec.path, values),
          query: toQuery(values.query),
          body: values.body,
        });
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client (100% of endpoints). */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((spec, index) => createTool(client, spec, index));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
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
      const tool = byName.get(name);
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
