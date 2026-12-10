import { z } from "zod";
import { ApiError, OPERATIONS, OrchidClient, SDK_ENDPOINTS, queryParamName, type OperationSpec } from "./client";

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

/** Semantic MCP server exposing every operation of the Resource Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-resources-2019-10-01-swagger";
const SERVER_VERSION = "2019-10-01";

/** Human-readable description of an operation. */
function describeOperation(op: OperationSpec): string {
  const [group, ...rest] = op.operationId.split("_");
  const action = rest.join(" ").replace(/([a-z0-9])([A-Z])/g, "$1 $2");
  const label = action.length > 0 ? action : op.operationId;
  return `${group ?? "Resources"}: ${label} (${op.method} ${op.path})`;
}

/** Snake-case tool name for an operation id, e.g. `ResourceGroups_Get` -> `resource_groups_get`. */
function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/_+/g, "_")
    .toLowerCase();
}

/** Public field name used in MCP input for an OpenAPI parameter. */
function fieldName(param: string): string {
  return param === "api-version" ? "apiVersion" : param.startsWith("$") ? param.slice(1) : param;
}

function pathSchema(op: OperationSpec): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const name of op.pathParams) {
    shape[name] = z.string().min(1).describe(`Path parameter {${name}} of ${op.operationId}`);
  }
  return z.object(shape).strict();
}

function querySchema(op: OperationSpec): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const param of op.queryParams) {
    shape[fieldName(param)] = z
      .union([z.string(), z.number(), z.boolean()])
      .optional()
      .describe(`Query parameter "${param}"`);
  }
  return z.object(shape).strict();
}

function inputSchema(op: OperationSpec): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {
    path: op.pathParams.length > 0 ? pathSchema(op) : z.object({}).strict().optional(),
    query: querySchema(op).optional(),
  };
  if (op.acceptsBody) {
    shape.body = z.unknown().optional();
  }
  return z.object(shape).strict();
}

/** Parsed MCP input for one operation. */
interface ParsedInput {
  path?: Record<string, string>;
  query?: Record<string, string | number | boolean>;
  body?: unknown;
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

function makeTool(client: OrchidClient, op: OperationSpec): McpTool {
  const schema = inputSchema(op);
  const wireNames: Record<string, string> = {};
  for (const param of op.queryParams) {
    wireNames[fieldName(param)] = queryParamName(param);
  }
  return {
    name: toolName(op.operationId),
    description: describeOperation(op),
    method: op.method,
    path: op.path,
    operationId: op.operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsedResult = schema.safeParse(input ?? {});
      if (!parsedResult.success) {
        return errorResult(new Error(parsedResult.error.issues.map((issue) => issue.message).join("; ")));
      }
      const parsed = parsedResult.data as ParsedInput;
      const query: Record<string, string | number | boolean> = {};
      for (const [key, value] of Object.entries(parsed.query ?? {})) {
        const wire = wireNames[key];
        if (wire !== undefined && value !== undefined) {
          query[wire] = value;
        }
      }
      try {
        const result = await client.call(op.operationId, {
          path: parsed.path,
          query,
          body: parsed.body,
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
  return Object.values(OPERATIONS).map((op) => makeTool(client, op));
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

/** Endpoints re-exported for parity assertions. */
export { SDK_ENDPOINTS };
