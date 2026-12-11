import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  methodName,
  type ClientOptions,
  type EndpointSpec,
  type PathValue,
  type QueryValue,
  type RequestOptions,
} from "./client";
import { TOOL_ROWS, apiVersionSchema, type ToolRow } from "./tool-rows";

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

/** Semantic MCP server exposing every operation of the Azure Consumption API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-consumption-2019-05-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

/** Longest string accepted in any MCP tool input. */
const MAX_MCP_STRING = 4096;

/** Deepest accepted MCP tool input. */
const MAX_MCP_DEPTH = 8;

/** Keys able to mutate a prototype when merged into a plain object. */
const MCP_UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

const ROW_BY_ID: ReadonlyMap<string, ToolRow> = new Map(TOOL_ROWS.map((row) => [row.operationId, row]));

/** Inspect one value; throws on an unsafe key, depth or size. */
function inspectNode(node: unknown, depth: number): void {
  if (depth > MAX_MCP_DEPTH) {
    throw new Error("MCP input nesting too deep");
  }
  if (typeof node === "string") {
    if (node.length > MAX_MCP_STRING) {
      throw new Error("MCP input string too long");
    }
    return;
  }
  if (typeof node === "number" && !Number.isFinite(node)) {
    throw new Error("MCP input number is not finite");
  }
  if (node === null || typeof node !== "object") {
    return;
  }
  if (Array.isArray(node)) {
    for (const item of node) {
      inspectNode(item, depth + 1);
    }
    return;
  }
  for (const [key, child] of Object.entries(node)) {
    if (MCP_UNSAFE_KEYS.has(key)) {
      throw new Error(`MCP input contains unsafe key: ${key}`);
    }
    inspectNode(child, depth + 1);
  }
}

/** Reject hostile MCP tool input; returns nothing when the input is safe. */
export function assertSafeMcpInput(input: unknown): void {
  inspectNode(input, 0);
}

/** Bound a schema by the hostile-input guard, keeping its output type. */
function bounded<Schema extends z.ZodTypeAny>(schema: Schema): z.ZodType<z.infer<Schema>, z.ZodTypeDef, unknown> {
  const guard = z.unknown().superRefine((value, ctx) => {
    try {
      assertSafeMcpInput(value);
    } catch (error) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: error instanceof Error ? error.message : "Unsafe MCP input",
      });
    }
  });
  return guard.pipe(schema);
}

/** `Balances_GetForBillingPeriodByBillingAccount` -> `balances_get_for_billing_period_by_billing_account`. */
export function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/_+/g, "_")
    .toLowerCase();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
}

type OperationFn = (this: OrchidClient, ...args: readonly unknown[]) => Promise<unknown>;

function operationOf(client: OrchidClient, operationId: string): OperationFn | undefined {
  const holder = client as unknown as Record<string, OperationFn | undefined>;
  return holder[methodName(operationId)];
}

/** Build the strict Zod input schema for one table row. */
function schemaFor(row: ToolRow): z.ZodType<Record<string, unknown>, z.ZodTypeDef, unknown> {
  const shape: z.ZodRawShape = { ...row.path };
  for (const [key, value] of Object.entries(row.query ?? {})) {
    shape[key] = value;
  }
  if (row.bodyField !== undefined && row.body !== undefined) {
    shape[row.bodyField] = row.body;
  }
  shape["apiVersion"] = apiVersionSchema;
  return bounded(z.object(shape).strict());
}

/** Build one hardened MCP tool from an endpoint row. */
function buildTool(client: OrchidClient, endpoint: EndpointSpec): McpTool {
  const row = ROW_BY_ID.get(endpoint.operationId);
  const pathKeys = Object.keys(row?.path ?? {});
  const queryKeys = Object.keys(row?.query ?? {});
  const schema = schemaFor(row ?? { operationId: endpoint.operationId, description: endpoint.operationId, path: {} });
  const isWrite = endpoint.method === "PUT";

  return {
    name: toolName(endpoint.operationId),
    description: row?.description ?? endpoint.operationId,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        const first = parsed.error.issues[0];
        return {
          content: [{ type: "text", text: `Invalid input: ${first?.message ?? "schema validation failed"}` }],
          isError: true,
        };
      }
      const data = parsed.data;
      const params: Record<string, PathValue | QueryValue> = {};
      for (const key of pathKeys) {
        params[key] = data[key] as PathValue;
      }
      for (const key of queryKeys) {
        const value = data[key];
        if (value !== undefined) {
          params[key] = value as QueryValue;
        }
      }
      const options: RequestOptions = { apiVersion: data["apiVersion"] as string | undefined };
      const body = isWrite && row?.toBody !== undefined ? row.toBody(data) : undefined;
      const operation = operationOf(client, endpoint.operationId);
      if (operation === undefined) {
        return { content: [{ type: "text", text: `Unsupported operation: ${endpoint.operationId}` }], isError: true };
      }
      try {
        return textResult(await operation.call(client, params, body, options));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => buildTool(client, endpoint));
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
