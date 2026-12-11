import { z } from "zod";
import {
  ApiError,
  ComputeClient,
  OPERATIONS,
  pathParamNames,
  toolName,
  type ApiResponse,
  type OperationMeta,
} from "./client";
import { redactSecrets } from "./redact";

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

/** A semantic MCP tool bound to exactly one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every Compute operation. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-compute-2016-04-30-preview-swagger";
const SERVER_VERSION = "0.0.1";

/** Maximum accepted length of any single string input (ReDoS / payload guard). */
const MAX_STRING = 2048;
/** Maximum accepted JSON nesting depth of a tool body. */
const MAX_DEPTH = 16;
/** Maximum number of nodes accepted in a tool body. */
const MAX_NODES = 2000;

/** A bounded string that cannot carry control characters or traversal segments. */
const safeString = z
  .string()
  .min(1)
  .max(MAX_STRING)
  .refine((value) => !/[\u0000-\u001f\u007f]/.test(value), { message: "Control characters are not allowed" })
  .refine((value) => !/(^|[\\/])\.\.?([\\/]|$)/.test(value), { message: "Path traversal segment rejected" });

/** A bounded scalar query parameter. */
const boundedQuery = z
  .union([z.string().max(MAX_STRING), z.number().finite(), z.boolean()])
  .refine((value) => typeof value !== "string" || !/[\u0000-\u001f\u007f]/.test(value), {
    message: "Control characters are not allowed",
  });

/** Walk a parsed JSON value, enforcing depth and node budgets without recursion. */
function withinBudget(value: unknown): boolean {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (!entry) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_NODES || entry.depth > MAX_DEPTH) {
      return false;
    }
    const node = entry.node;
    if (typeof node === "string" && node.length > MAX_STRING) {
      return false;
    }
    if (Array.isArray(node)) {
      for (const child of node) {
        stack.push({ node: child, depth: entry.depth + 1 });
      }
    } else if (node !== null && typeof node === "object") {
      const record = node as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        if (key === "__proto__" || key === "constructor" || key === "prototype") {
          return false;
        }
        stack.push({ node: record[key], depth: entry.depth + 1 });
      }
    }
  }
  return true;
}

const bodySchema = z
  .unknown()
  .refine(withinBudget, { message: "Payload exceeds depth or size limits" })
  .refine(
    (value) => {
      try {
        return JSON.stringify(value) !== undefined;
      } catch {
        return false;
      }
    },
    { message: "Body must be JSON serialisable" }
  );

/** Build the strict Zod input schema of one operation from its path template. */
export function buildInputSchema(
  operation: OperationMeta
): z.ZodObject<Record<string, z.ZodTypeAny>, "strict"> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(operation.path)) {
    shape[name] = safeString.describe(`Path parameter \`${name}\`.`);
  }
  for (const name of operation.query ?? []) {
    shape[name] = boundedQuery.optional().describe(`Optional query parameter \`${name}\`.`);
  }
  if (operation.body !== undefined) {
    const schema = bodySchema.describe("JSON request body.");
    shape.body = operation.body === "required" ? schema : schema.optional();
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: text === undefined ? "null" : text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const text = redactSecrets(message, []);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${text}` : text }],
    isError: true,
  };
}

function buildTool(client: ComputeClient, operation: OperationMeta): McpTool {
  const inputSchema = buildInputSchema(operation);
  const pathNames = pathParamNames(operation.path);
  return {
    name: toolName(operation.operationId),
    description: `${operation.operationId} (${operation.method} ${operation.path})`,
    method: operation.method,
    path: operation.path,
    operationId: operation.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      const values = parsed.data as Record<string, unknown>;
      const path: Record<string, string> = {};
      for (const name of pathNames) {
        const value = values[name];
        path[name] = typeof value === "string" ? value : "";
      }
      const query: Record<string, string | number | boolean> = {};
      for (const name of operation.query ?? []) {
        const value = values[name];
        if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
          query[name] = value;
        }
      }
      try {
        const response: ApiResponse = await client.request(operation.operationId, {
          path,
          query,
          body: values.body,
        });
        return textResult(response.data === undefined ? { status: response.status } : response.data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ComputeClient): readonly McpTool[] {
  return OPERATIONS.map((operation) => buildTool(client, operation));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ComputeClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ComputeClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ComputeClient());
