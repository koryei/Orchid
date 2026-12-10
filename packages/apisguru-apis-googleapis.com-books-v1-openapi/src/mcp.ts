import { z } from "zod";
import {
  ApiError,
  OPERATIONS,
  OrchidClient,
  decodeParam,
  operationParts,
  type CallArgs,
  type ClientOptions,
  type OperationDescriptor,
  type OperationId,
  type ParamCode,
  type ParamValue,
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

/** Semantic MCP server exposing every operation of the Google Books API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-books-v1-openapi";
const SERVER_VERSION = "0.0.1";

/** Base Zod schema for a declared parameter kind. */
function baseSchema(code: ParamCode): z.ZodTypeAny {
  const { kind } = decodeParam(code);
  if (kind === "number") {
    return z.number().finite();
  }
  if (kind === "boolean") {
    return z.boolean();
  }
  if (kind === "array") {
    return z.array(z.string().min(1)).min(1);
  }
  return z.string().min(1);
}

/** Zod schema for a declared parameter, optional unless the spec marks it required. */
function paramSchema(code: ParamCode): z.ZodTypeAny {
  const { required } = decodeParam(code);
  const base = baseSchema(code);
  return required ? base : base.optional();
}

/** Human readable parameter list used in tool descriptions. */
function describeParams(descriptor: OperationDescriptor): string {
  const parts = { ...operationParts(descriptor) };
  const names = [...Object.keys(parts.pathParams), ...Object.keys(parts.queryParams)];
  const suffix = names.length > 0 ? ` Parameters: ${names.join(", ")}.` : "";
  const body = parts.body ? " JSON request body accepted as `body`." : "";
  return `${descriptor.summary} (${descriptor.method} ${descriptor.path}).${suffix}${body}`.replace(
    /\.\./g,
    "."
  );
}

/** Convert a dotted operationId into a stable snake_case tool name. */
function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[.\-\s]+/g, "_")
    .toLowerCase();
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

interface ToolShape {
  readonly schema: z.ZodObject<Record<string, z.ZodTypeAny>, "strict">;
  readonly pathKeys: readonly string[];
  readonly queryKeys: readonly string[];
  readonly hasBody: boolean;
}

function buildShape(descriptor: OperationDescriptor): ToolShape {
  const parts = operationParts(descriptor);
  const shape: Record<string, z.ZodTypeAny> = {};
  const pathKeys = Object.keys(parts.pathParams);
  const queryKeys = Object.keys(parts.queryParams);
  for (const [name, code] of Object.entries(parts.pathParams)) {
    shape[name] = paramSchema(code);
  }
  for (const [name, code] of Object.entries(parts.queryParams)) {
    shape[name] = paramSchema(code);
  }
  if (parts.body) {
    shape.body = z.record(z.string(), z.unknown());
  }
  return {
    schema: z.object(shape).strict(),
    pathKeys,
    queryKeys,
    hasBody: parts.body,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return Object.entries(OPERATIONS).map(([operationId, descriptor]) => {
    const shape = buildShape(descriptor);
    const handler = async (input: unknown): Promise<McpToolResult> => {
      const parsed = shape.schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(`Invalid input for ${operationId}: ${parsed.error.message}`));
      }
      const values = parsed.data as Readonly<Record<string, ParamValue>>;
      const pathParams: Record<string, ParamValue> = {};
      const query: Record<string, ParamValue> = {};
      for (const key of shape.pathKeys) {
        pathParams[key] = values[key];
      }
      for (const key of shape.queryKeys) {
        query[key] = values[key];
      }
      const args: CallArgs = { pathParams, query };
      if (shape.hasBody) {
        return runCall(client, operationId, { ...args, body: values.body });
      }
      return runCall(client, operationId, args);
    };
    return {
      name: toolName(operationId),
      description: describeParams(descriptor),
      method: descriptor.method,
      path: descriptor.path,
      operationId,
      inputSchema: shape.schema,
      handler,
    };
  });
}

async function runCall(
  client: OrchidClient,
  operationId: string,
  args: CallArgs
): Promise<McpToolResult> {
  try {
    return textResult(await client.call(operationId as OperationId, args));
  } catch (error) {
    return errorResult(error);
  }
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

export type { ClientOptions };
