/**
 * Semantic MCP server of the Azure MySQL SDK.
 *
 * Every tool is generated from the same route table as the SDK: the input
 * schema is assembled from the path placeholders of the route (plus the
 * operation body or query tail), so no tool is typed out by hand.
 */
import { z } from "zod";
import { ApiError, MySqlClient } from "./client-impl";
import { ROWS, toolNameOf, type Row } from "./endpoints";
import { boundedInputError, pathParamNames } from "./guards";
import {
  BODY_SCHEMAS,
  PATH_PARAMS,
  QUERY_IDS_ROW,
  SESSION_ROW,
  resourceId,
  safeText,
  sessionIdSchema,
  IDENTIFIER,
  MAX_COLLECTION,
} from "./mcp-schemas";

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

/** Semantic MCP server exposing every operation of the Azure MySQL API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-mysql-2017-12-01-swagger";
const SERVER_VERSION = "0.0.1";

/** One generated SDK operation method, invoked positionally. */
type Invoker = (...args: readonly unknown[]) => Promise<unknown>;

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : (JSON.stringify(data) ?? "null");
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown, client?: MySqlClient): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const safe = client === undefined ? message : client.redact(message);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }],
    isError: true,
  };
}

/** Humanise an operation id into a tool description. */
function describe([method, path, operationId]: Row): string {
  const spaced = operationId.replace(/_/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2");
  return `${spaced}: ${method} ${path}.`;
}

/** Input schema of one operation, generated from its row. */
function schemaFor([, path, , name, tail]: Row): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const key of pathParamNames(path)) {
    shape[key] = PATH_PARAMS[key] ?? resourceId.describe(`The ${key} parameter`);
  }
  if (name === QUERY_IDS_ROW) {
    shape.queryIds = z
      .array(safeText(IDENTIFIER).min(1))
      .min(1)
      .max(MAX_COLLECTION)
      .describe("The query identifiers");
  }
  if (name === SESSION_ROW) {
    shape.sessionId = sessionIdSchema;
  }
  if (tail === "d") {
    shape.databaseName = resourceId.describe("The name of the database");
  }
  const body = BODY_SCHEMAS[name];
  if (body !== undefined) {
    shape.body = body;
  }
  return z.object(shape).strict();
}

/** Positional arguments of a row, read from a validated MCP input object. */
function argsOf([, path, , name, tail]: Row, input: Readonly<Record<string, unknown>>): readonly unknown[] {
  const args: unknown[] = pathParamNames(path).map((key) => input[key]);
  if (name === QUERY_IDS_ROW) {
    args.push(input.queryIds);
  } else if (name === SESSION_ROW) {
    args.push({ sessionId: input.sessionId });
  } else if (tail === "b") {
    args.push(input.body);
  } else if (tail === "d") {
    args.push(input.databaseName);
  }
  return args;
}

/** Map a raw SDK result onto the tool payload, including status summaries. */
function summarise([method, path, , name]: Row, input: Readonly<Record<string, unknown>>, result: unknown): unknown {
  const keys = pathParamNames(path);
  const last = keys[keys.length - 1] ?? "name";
  if (method === "DELETE") {
    return { status: "deleted", [last]: input[last] };
  }
  if (name === "restartServer") {
    return { status: "restarted", serverName: input.serverName };
  }
  if (name === "createRecommendedActionSession") {
    return { status: "accepted", advisorName: input.advisorName, databaseName: input.databaseName };
  }
  return result;
}

function toolFor(client: MySqlClient, row: Row): McpTool {
  const [method, path, operationId, name] = row;
  const schema = schemaFor(row);
  const invoke = (client as unknown as Record<string, Invoker>)[name];
  return {
    name: toolNameOf(name),
    description: describe(row),
    method,
    path,
    operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const rejection = boundedInputError(input);
      if (rejection !== null) {
        return errorResult(new Error(`Invalid input: ${rejection}`), client);
      }
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        const detail = parsed.error.issues.map((issue) => issue.message).join("; ");
        return errorResult(new Error(`Invalid input: ${detail}`), client);
      }
      const values = parsed.data as Readonly<Record<string, unknown>>;
      if (invoke === undefined) {
        return errorResult(new Error(`Missing SDK method for ${operationId}`), client);
      }
      try {
        const result = await invoke(...argsOf(row, values));
        return textResult(summarise(row, values, result));
      } catch (error) {
        return errorResult(error, client);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: MySqlClient): readonly McpTool[] {
  return ROWS.map((row) => toolFor(client, row));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: MySqlClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new MySqlClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new MySqlClient());
