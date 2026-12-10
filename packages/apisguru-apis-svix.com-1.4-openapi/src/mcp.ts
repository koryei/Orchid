import { z } from "zod";
import {
  ApiError,
  OPERATIONS,
  SvixClient,
  type CallArgs,
  type ClientOptions,
  type OperationSpec,
  type ParamSpec,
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

/** Semantic MCP server exposing every operation of the Svix API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-svix.com-1.4-openapi";
const SERVER_VERSION = "1.4";

/** Identifiers accepted by Svix path parameters. */
const idLike = (label: string, example: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(256)
    .describe(`${label} (example: ${example})`);

const shortText = (label: string): z.ZodString => z.string().max(256).describe(label);

const timestamp = (label: string): z.ZodString =>
  z.string().describe(`${label} as an RFC 3339 date-time`);

const stringList = (label: string): z.ZodType<string | readonly string[]> =>
  z.union([z.string(), z.array(z.string())]).describe(`${label}; repeat or pass an array`);

const integerLike = (label: string): z.ZodType<number> =>
  z.number().int().describe(label);

const booleanLike = (label: string): z.ZodType<boolean> => z.boolean().describe(label);

const jsonBody = (): z.ZodType<Record<string, unknown>> =>
  z.record(z.string(), z.unknown()).describe("JSON request body");

const MESSAGE_STATUS = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]);
const STATUS_CODE_CLASS = z.union([
  z.literal(0),
  z.literal(100),
  z.literal(200),
  z.literal(300),
  z.literal(400),
  z.literal(500),
]);
const ORDERING = z.enum(["ascending", "descending"]);

/** Zod schema for one OpenAPI parameter. */
function paramSchema(param: ParamSpec): z.ZodTypeAny {
  const name = param.name;
  switch (name) {
    case "app_id":
      return idLike("Application ID or UID", "app_1srOrx2ZWZBpBUvZwXKQmoEYga2");
    case "endpoint_id":
      return idLike("Endpoint ID or UID", "ep_1srOrx2ZWZBpBUvZwXKQmoEYga2");
    case "msg_id":
      return idLike("Message ID or eventID", "msg_1srOrx2ZWZBpBUvZwXKQmoEYga2");
    case "attempt_id":
      return idLike("Attempt ID", "atmpt_1srOrx2ZWZBpBUvZwXKQmoEYga2");
    case "integ_id":
      return idLike("Integration ID", "integ_1srOrx2ZWZBpBUvZwXKQmoEYga2");
    case "task_id":
      return idLike("Background task ID", "qtask_1srOrx2ZWZBpBUvZwXKQmoEYga2");
    case "event_type_name":
      return idLike("Event type name", "user.signup");
    case "idempotency-key":
      return z.string().describe("Idempotency key for safely retrying POST requests");
    case "iterator":
      return z.string().nullable().describe("Pagination iterator from a previous response");
    case "limit":
      return z.number().int().describe("Page size limit");
    case "order":
      return ORDERING.describe("Result ordering");
    case "status":
      return MESSAGE_STATUS.describe("Message status: 0=Success, 1=Pending, 2=Fail, 3=Sending");
    case "status_code_class":
      return STATUS_CODE_CLASS.describe("HTTP status class filter: 0, 100, 200, 300, 400 or 500");
    case "event_types":
      return stringList("Event type filters");
    case "channel":
      return shortText("Channel filter");
    case "before":
      return timestamp("Only entries before this time");
    case "after":
      return timestamp("Only entries after this time");
    case "since":
      return timestamp("Start of the window");
    case "until":
      return timestamp("End of the window");
    case "get_if_exists":
      return booleanLike("Return the existing application instead of failing with a 409");
    case "with_content":
      return booleanLike("Include the message payload in the response");
    case "include_archived":
      return booleanLike("Include archived event types");
    case "expunge":
      return booleanLike("Delete the event type instead of archiving it");
    case "endpoint_id_query":
      return idLike("Endpoint ID filter", "ep_1srOrx2ZWZBpBUvZwXKQmoEYga2");
    default:
      return z.union([z.string(), z.number(), z.boolean()]).describe(name);
  }
}

/** Rewrite colliding query parameter names so each schema key stays unique. */
function schemaKey(param: ParamSpec): string {
  if (param.location === "query" && param.name === "endpoint_id") return "endpoint_id_query";
  return param.name;
}

/** Build the strict input schema for one operation. */
export function operationSchema(op: OperationSpec): z.ZodObject<z.ZodRawShape> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const param of op.params) {
    const key = schemaKey(param);
    shape[key] = param.required ? paramSchema(param) : paramSchema(param).optional();
  }
  if (op.hasBody) {
    shape.body = jsonBody();
  }
  return z.object(shape).strict();
}

/** Convert validated tool input back into SDK call arguments. */
export function toCallArgs(op: OperationSpec, input: Record<string, unknown>): CallArgs {
  const args: CallArgs = { path: {}, query: {}, headers: {} };
  for (const param of op.params) {
    const value = input[schemaKey(param)];
    if (value === undefined || value === null) continue;
    if (param.location === "path") {
      args.path = { ...args.path, [param.name]: value as string | number };
    } else if (param.location === "query") {
      args.query = { ...args.query, [param.name]: value as QueryValue };
    } else {
      args.headers = { ...args.headers, [param.name]: value as string | number | boolean };
    }
  }
  if (op.hasBody) {
    args.body = input.body;
  }
  return args;
}

/** Deterministic, OpenAPI-shaped tool name: `svix_<operationId>`. */
export function toolNameFor(op: OperationSpec): string {
  return `svix_${op.operationId}`.toLowerCase().slice(0, 60);
}

function describeOp(op: OperationSpec): string {
  const parts = [`${op.method} ${op.path}`];
  if (op.params.length > 0) {
    parts.push(`parameters: ${op.params.map((p) => `${p.name} (${p.location})`).join(", ")}`);
  }
  if (op.hasBody) {
    parts.push("body: JSON request body");
  }
  return `Svix API operation ${op.operationId}. ${parts.join(". ")}.`;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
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

async function run<Out>(
  schema: z.ZodObject<z.ZodRawShape>,
  input: unknown,
  execute: (parsed: Record<string, unknown>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: SvixClient): readonly McpTool[] {
  return OPERATIONS.map((op) => {
    const schema = operationSchema(op);
    return {
      name: toolNameFor(op),
      description: describeOp(op),
      method: op.method,
      path: op.path,
      operationId: op.operationId,
      inputSchema: schema,
      handler: (input: unknown) =>
        run(schema, input, async (parsed) => client.call(op.method, op.path, toCallArgs(op, parsed))),
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SvixClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SvixClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SvixClient());

export type { ClientOptions };
