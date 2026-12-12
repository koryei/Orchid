/**
 * Generic MCP tool surface for the LetMC table-driven SDK.
 *
 * Every tool is derived from one operation row: its name, description, path,
 * method and strict Zod input schema (path parameters required, query
 * parameters optional) are computed, never typed out by hand.
 */
import { z } from "zod";
import { pathNames } from "../../sdk-table";
import { assertSafePayload, redactSecrets } from "./guards";
import { ROWS, rowQueryNames, type OperationRow } from "./rows";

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

/** Semantic MCP server exposing every operation of an API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Executes one table operation by its operation id. */
export type ToolInvoker = (operationId: string, input: Record<string, unknown>) => Promise<unknown>;

/** Anything able to execute one operation of the endpoint table. */
export interface OperationCaller {
  callOperation<T>(
    operationId: string,
    input?: Record<string, unknown>,
    options?: { signal?: AbortSignal }
  ): Promise<T>;
}

/** Path parameter supplied by the client configuration, never by the caller. */
const CLIENT_PATH_PARAM = "shortName";

const MAX_STRING_LENGTH = 256;
const MAX_DATE_LENGTH = 64;

const idSchema = z.string().min(1).max(MAX_STRING_LENGTH);

const NUMERIC_PARAMS = new Set([
  "rentMinimum",
  "rentMaximum",
  "maximumTenants",
  "minimumPrice",
  "maximumPrice",
  "minimumBeds",
  "minimumBathrooms",
  "minimumEnsuites",
  "minimumToilets",
  "minimumReception",
]);

const BOOLEAN_PARAMS = new Set([
  "wantSharedProperties",
  "wantStudentProperties",
  "onlyDevelopement",
  "onlyInvestements",
]);

/** Domain schema of one parameter, chosen by its OpenAPI name. */
function fieldSchema(name: string): z.ZodTypeAny {
  if (name === "offset") {
    return z.number().int().min(0);
  }
  if (name === "count") {
    return z.number().int().min(1).max(1000);
  }
  if (name === "width" || name === "height") {
    return z.number().int().positive();
  }
  if (NUMERIC_PARAMS.has(name)) {
    return z.number();
  }
  if (BOOLEAN_PARAMS.has(name)) {
    return z.boolean();
  }
  if (name === "rangeStartDate" || name === "rangeEndDate") {
    return z.string().min(1).max(MAX_DATE_LENGTH);
  }
  return idSchema;
}

/** Caller-supplied path parameter names of one row. */
function callerPathNames(template: string): string[] {
  return pathNames(template).filter((name) => name !== CLIENT_PATH_PARAM);
}

/** Strict input schema of one operation, generated from its path template. */
export function buildSchema(row: OperationRow): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of callerPathNames(row.p)) {
    shape[name] = fieldSchema(name);
  }
  for (const name of rowQueryNames(row)) {
    shape[name] = fieldSchema(name).optional();
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: redactSecrets(text) }] };
}

function statusOf(error: unknown): number {
  if (typeof error === "object" && error !== null && "status" in error) {
    const status = (error as { status?: unknown }).status;
    if (typeof status === "number") {
      return status;
    }
  }
  return 0;
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = statusOf(error);
  const safeMessage = redactSecrets(message);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safeMessage}` : safeMessage }],
    isError: true,
  };
}

async function runTool(
  row: OperationRow,
  schema: z.ZodTypeAny,
  input: unknown,
  invoke: ToolInvoker
): Promise<McpToolResult> {
  let parsed: Record<string, unknown>;
  try {
    const candidate = input === undefined ? {} : input;
    assertSafePayload(candidate);
    parsed = schema.parse(candidate) as Record<string, unknown>;
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await invoke(row.n, parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Builds one MCP tool from one operation row. */
function defineTool(row: OperationRow, invoke: ToolInvoker): McpTool {
  const inputSchema = buildSchema(row);
  return {
    name: row.t,
    description: `${row.n} from ${row.m} ${row.p}.`,
    method: row.m,
    path: row.p,
    operationId: row.n,
    inputSchema,
    handler: (input) => runTool(row, inputSchema, input, invoke),
  };
}

/** Builds the full MCP tool catalogue bound to one operation caller. */
export function createTools(caller: OperationCaller): readonly McpTool[] {
  return ROWS.map((row) => defineTool(row, (operationId, input) => caller.callOperation(operationId, input)));
}

/** Builds an MCP server over a ready operation caller. */
export function createServer(caller: OperationCaller, name: string, version: string): McpServer {
  const tools = createTools(caller);
  return {
    name,
    version,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (toolName, input) => {
      const tool = tools.find((entry) => entry.name === toolName);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${redactSecrets(toolName)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}
