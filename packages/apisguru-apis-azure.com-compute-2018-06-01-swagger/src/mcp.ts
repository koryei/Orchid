import { z } from "zod";
import {
  ApiError,
  OPERATIONS,
  OrchidClient,
  pathParamNames,
  type InvokeInput,
  type OperationSpec,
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

/** Semantic MCP server exposing every operation of the Compute RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-compute-2018-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const pathParamSchema = z.union([z.string().min(1), z.number()]).describe("Path parameter value");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, defaults to 2018-06-01");

function operationShape(operation: OperationSpec): Record<string, z.ZodTypeAny> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(operation.path)) {
    shape[name] = pathParamSchema;
  }
  for (const param of operation.query ?? []) {
    const base = param.type === "integer" ? z.number().int() : z.string();
    shape[param.name] = (param.required ? base : base.optional()).describe(
      `Query parameter ${param.name}`
    );
  }
  shape["apiVersion"] = apiVersionSchema;
  if (operation.body) {
    shape["body"] = z.unknown().optional().describe("JSON request body");
  }
  return shape;
}

function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();
}

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function toInvokeInput(operation: OperationSpec, parsed: Record<string, unknown>): InvokeInput {
  const pathParams: Record<string, string | number> = {};
  for (const name of pathParamNames(operation.path)) {
    const value = parsed[name];
    if (typeof value === "string" || typeof value === "number") {
      pathParams[name] = value;
    }
  }
  const query: Record<string, QueryValue> = {};
  for (const param of operation.query ?? []) {
    const value = parsed[param.name];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      query[param.name] = value;
    }
  }
  if (typeof parsed["apiVersion"] === "string") {
    query["api-version"] = parsed["apiVersion"];
  }
  const input: InvokeInput = { pathParams, query };
  if (parsed["body"] !== undefined) {
    input.body = parsed["body"];
  }
  return input;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return OPERATIONS.map((operation): McpTool => {
    const inputSchema = z.object(operationShape(operation)).strict();
    return {
      name: toolName(operation.operationId),
      description: `${operation.method} ${operation.path} (${operation.operationId})`,
      method: operation.method,
      path: operation.path,
      operationId: operation.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        let parsed: Record<string, unknown>;
        try {
          parsed = inputSchema.parse(input) as Record<string, unknown>;
        } catch (error) {
          return errorResult(error);
        }
        try {
          return textResult(await client.invoke(operation.operationId, toInvokeInput(operation, parsed)));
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
