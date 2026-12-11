import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  pathParamNames,
  type ClientOptions,
  type QueryParams,
} from "./client";
import { ENDPOINT_TABLE, type EndpointRow } from "./endpoints";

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

/** Parsed input accepted by every generated tool. */
export interface ToolInput {
  readonly pathParams?: Record<string, string>;
  readonly query?: QueryParams;
  readonly body?: unknown;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<ToolInput>;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** A listed tool, as returned by `tools/list`. */
export interface McpToolListing {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodType<ToolInput>;
}

/** Semantic MCP server exposing every operation of the OpenAPI document. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolListing[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-05-30";
const SERVER_VERSION = "0.0.1";
const BODY_METHODS = new Set<string>(["POST", "PUT", "PATCH"]);

/** snake_case tool name derived from an OpenAPI operationId. */
export function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}

/** Build a strict Zod schema from the row's path parameters. */
function schemaFor(row: EndpointRow): z.ZodType<ToolInput> {
  const [method, path] = row;
  const params: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(path)) {
    params[name] = z.string().min(1).max(1024).describe(`Path parameter ${name}`);
  }
  const shape: Record<string, z.ZodTypeAny> = {
    pathParams:
      Object.keys(params).length > 0
        ? z.object(params).strict().describe("Values for the {placeholders} of the path")
        : z.object({}).strict().optional().describe("This operation has no path parameters"),
    query: z
      .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
      .optional()
      .describe("Optional query-string parameters"),
  };
  if (BODY_METHODS.has(method)) {
    shape.body = z.unknown().optional().describe("JSON request body");
  }
  return z.object(shape).strict() as unknown as z.ZodType<ToolInput>;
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const seen = new Map<string, number>();
  return ENDPOINT_TABLE.map((row): McpTool => {
    const [method, path, operationId] = row;
    const inputSchema = schemaFor(row);
    const base = toolName(operationId);
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    const name = count === 0 ? base : `${base}_${count + 1}`;
    return {
      name,
      description: `Azure API Management ${method} ${path} (operationId: ${operationId}).`,
      method,
      path,
      operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const args = parsed.data;
        try {
          const data = await client.request(method, path, {
            pathParams: args.pathParams,
            query: args.query,
            body: args.body,
          });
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

export type { ClientOptions };
