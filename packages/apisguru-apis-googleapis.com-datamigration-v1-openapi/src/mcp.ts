import { z } from "zod";
import {
  ApiError,
  DataMigrationClient,
  pathParameterNames,
  type ClientOptions,
  type JsonObject,
  type PathValue,
  type QueryValue,
} from "./client";
import { SDK_ENDPOINTS, type EndpointSpec } from "./endpoints";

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

/** Semantic MCP server exposing every operation of the Database Migration API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-datamigration-v1-openapi";
const SERVER_VERSION = "v1";

/** Path parameter: a plain identifier, never a traversal or control sequence. */
const pathParam = z
  .string()
  .min(1)
  .max(512)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._:@/-]*$/, "must be a plain identifier without traversal or control characters")
  .describe("Path parameter value");

/** Query parameter: scalar JSON value. */
const queryValue = z.union([z.string().max(4096), z.number(), z.boolean()]);

/**
 * Build the strict input schema of one operation from its path template:
 * every `{placeholder}` becomes a required, validated path field.
 */
export function inputSchemaFor(path: string): z.ZodTypeAny {
  const names = pathParameterNames(path);
  const pathShape: Record<string, z.ZodTypeAny> = {};
  for (const name of names) {
    pathShape[name] = pathParam;
  }
  return z
    .object({
      path: z.object(pathShape).strict().describe("Path parameters by name"),
      query: z.record(z.string(), queryValue).optional().describe("Query parameters by name"),
      body: z.unknown().optional().describe("JSON request body"),
    })
    .strict();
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

/** Convert an operation id such as `datamigration.projects.locations.list` into `projects_locations_list`. */
export function toolNameFor(operationId: string): string {
  const parts = operationId.split(".").filter((part) => part.length > 0);
  const withoutService = parts[0] === "datamigration" && parts.length > 1 ? parts.slice(1) : parts;
  return withoutService
    .join("_")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
}

function toolFor(endpoint: EndpointSpec, client: DataMigrationClient, name: string): McpTool {
  const inputSchema = inputSchemaFor(endpoint.path);
  return {
    name,
    description: `Call ${endpoint.operationId} (${endpoint.method} ${endpoint.path}) on the Database Migration API.`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const data = parsed.data as {
        path: Record<string, PathValue>;
        query?: Record<string, QueryValue>;
        body?: unknown;
      };
      try {
        const result = await client.call<JsonObject>(endpoint.operationId, {
          path: data.path,
          query: data.query,
          body: data.body,
        });
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: DataMigrationClient): readonly McpTool[] {
  const used = new Map<string, number>();
  return SDK_ENDPOINTS.map((endpoint) => {
    const base = toolNameFor(endpoint.operationId);
    const seen = used.get(base) ?? 0;
    used.set(base, seen + 1);
    return toolFor(endpoint, client, seen === 0 ? base : `${base}_${seen + 1}`);
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: DataMigrationClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new DataMigrationClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new DataMigrationClient());

export type { ClientOptions };
