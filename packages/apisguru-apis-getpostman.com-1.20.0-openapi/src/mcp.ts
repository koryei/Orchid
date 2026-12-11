import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  endpointArgs,
  type CallArgs,
  type JsonObject,
} from "./client";
import { isSafePathValue, payloadProblem, redactSecrets } from "./security";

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

/** Semantic MCP server exposing every operation of the Postman API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-getpostman.com-1.20.0-openapi";
const SERVER_VERSION = "1.20.0";
const PARAM = /\{([^}]+)\}/g;
const CONTROL = /[\u0000-\u001f\u007f]/;

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** camelCase operationId -> stable snake_case tool name. */
export function toolName(operationId: string): string {
  return operationId
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase();
}

/** Body wrapper key of an operation, e.g. `workspace` for `/workspaces`. */
function wrapperKey(path: string): string {
  const segment = path.split("/")[1] ?? "body";
  return segment.endsWith("s") ? segment.slice(0, -1) : segment;
}

/** Path parameter names of a template. */
function paramNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(PARAM)) {
    names.push(match[1] ?? "");
  }
  return names;
}

/**
 * Schema of one path parameter.
 *
 * Traversal payloads are refused here, before any request is built, even when
 * they are hidden behind several layers of percent-encoding.
 */
export function pathParamSchema(name: string): z.ZodTypeAny {
  return z
    .string()
    .min(1)
    .max(200)
    .refine(isSafePathValue, `Unsafe path parameter ${name}`)
    .describe(`Path parameter ${name}`);
}

/** Schema of the optional `workspace` query parameter. */
export function queryParamSchema(): z.ZodTypeAny {
  return z
    .string()
    .min(1)
    .max(200)
    .refine((value) => !CONTROL.test(value), "Unsafe query parameter workspace")
    .optional()
    .describe("Workspace context of the request");
}

/**
 * Schema of a JSON body.
 *
 * The value is inspected without being rebuilt, so prototype pollution keys
 * are still visible when they are checked, and both deep nesting and huge
 * payloads are refused before the SDK serialises anything.
 */
export function bodySchema(): z.ZodTypeAny {
  return z
    .unknown()
    .refine((value) => value !== undefined, "JSON body is required")
    .superRefine((value, ctx) => {
      const problem = payloadProblem(value, true);
      if (problem !== null) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: problem });
      }
    })
    .describe("JSON body of the request");
}

/** Strict Zod input schema generated from an operation's path and arguments. */
export function schemaFor(path: string, code: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of paramNames(path)) {
    shape[name] = pathParamSchema(name);
  }
  if (code.includes("q")) {
    shape.workspace = queryParamSchema();
  }
  if (code.includes("b")) {
    shape[wrapperKey(path)] = bodySchema();
  }
  if (code.includes("t")) {
    shape.payload = z.string().min(1).max(100_000).describe("Payload of the request");
  }
  return z.object(shape).strict();
}

/** Map validated tool input onto {@link CallArgs}. */
function argsFor(path: string, code: string, input: Record<string, unknown>): CallArgs {
  const args: CallArgs = {};
  const names = paramNames(path);
  if (names.length > 0) {
    const params: Record<string, unknown> = {};
    for (const name of names) {
      params[name] = input[name];
    }
    args.path = params;
  }
  if (code.includes("q") && input.workspace !== undefined) {
    args.query = { workspace: input.workspace };
  }
  if (code.includes("b")) {
    const key = wrapperKey(path);
    args.body = { [key]: input[key] };
  }
  if (code.includes("t")) {
    args.body = { payload: input.payload };
  }
  return args;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const code = endpointArgs(endpoint.operationId);
    const schema = schemaFor(endpoint.path, code);
    const tool: McpTool = {
      name: toolName(endpoint.operationId),
      description: `${endpoint.method} ${endpoint.path} (${endpoint.operationId})`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        try {
          const result = await client.call(
            endpoint.method,
            endpoint.path,
            argsFor(endpoint.path, code, parsed.data as Record<string, unknown>)
          );
          return textResult(result);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
    return tool;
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

export type { JsonObject };
