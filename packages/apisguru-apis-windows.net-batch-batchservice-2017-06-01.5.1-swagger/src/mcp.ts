/**
 * Semantic MCP server for the Azure Batch Service REST API
 * (`2017-06-01.5.1`).
 *
 * Exposes one tool per OpenAPI operation with a strict Zod input schema and an
 * executable handler wired to {@link BatchClient}.
 */
import { z } from "zod";
import { BatchApiError, BatchClient, type OperationRequest } from "./client";
import { OPERATIONS, type Operation } from "./operations";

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

/** Semantic MCP server over every operation of the Batch Service API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-windows.net-batch-batchservice-2017-06-01.5.1-swagger";
const SERVER_VERSION = "0.0.1";

const scalarSchema = z.union([z.string(), z.number(), z.boolean()]);
const queryValueSchema = z.union([scalarSchema, z.array(scalarSchema)]);

/** `Job_ListFromJobSchedule` becomes `job_list_from_job_schedule`. */
function toToolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();
}

function buildInputSchema(op: Operation): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const param of op.pathParams) {
    shape[param] = z.string().min(1).describe(`Path parameter \`${param}\`.`);
  }
  shape.query = z
    .record(queryValueSchema)
    .optional()
    .describe("Query-string parameters (OData $filter/$select/$expand, maxresults, timeout, ...).");
  if (op.hasBody) {
    shape.body = z.unknown().optional().describe("JSON request body for this operation.");
  }
  shape.headers = z
    .record(z.string())
    .optional()
    .describe("Extra request headers (client-request-id, ocp-date, If-Match, ...).");
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text =
    data === undefined || data === null ? "" : typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof BatchApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function toRequest(op: Operation, input: Record<string, unknown>): OperationRequest {
  const pathParams: Record<string, string> = {};
  for (const param of op.pathParams) {
    pathParams[param] = String(input[param]);
  }
  const query = input.query as Record<string, string | number | boolean> | undefined;
  const headers = input.headers as Record<string, string> | undefined;
  const body = input.body;
  return { pathParams, query, headers, body };
}

function buildTool(client: BatchClient, op: (typeof OPERATIONS)[number]): McpTool {
  const inputSchema = buildInputSchema(op);
  const name = toToolName(op.operationId);
  return {
    name,
    description: `${op.summary} (${op.method} ${op.path}, operationId ${op.operationId})`,
    method: op.method,
    path: op.path,
    operationId: op.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input ?? {});
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      try {
        const data = await client.call(op.operationId, toRequest(op, parsed.data as Record<string, unknown>));
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Builds the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: BatchClient): readonly McpTool[] {
  return OPERATIONS.map((op) => buildTool(client, op));
}

/** Builds a semantic MCP server over an SDK client. */
export function createMcpServer(client: BatchClient): McpServer {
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
      if (tool === undefined) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new BatchClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new BatchClient());
