/**
 * Table-driven MCP server kit: one semantic tool per OpenAPI operation, with a
 * strict Zod input schema derived from the operation's path, query and body.
 */
import { z } from "zod";
import { SqlAdminApiError, type SqlAdminJsonObject } from "./engine";
import { hasControlChars, inspectJsonPayload, pathParamProblem, redactSecrets } from "./guards";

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

/** Semantic MCP server exposing every operation of an API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Query parameter declaration: name plus optional wire type. */
export type QuerySpec = readonly [name: string, type?: "string" | "integer" | "boolean"];

/** Declarative description of one OpenAPI operation. */
export interface ToolDef {
  readonly operationId: string;
  readonly method: string;
  readonly path: string;
  readonly summary: string;
  readonly query?: readonly QuerySpec[];
  readonly body?: boolean;
}

/** Longest query string value accepted by a tool schema. */
export const MAX_QUERY_LENGTH = 2048;

/** Longest tool name accepted by {@link McpServer.callTool}. */
export const MAX_TOOL_NAME_LENGTH = 200;

/** Extract `{name}` placeholders from an OpenAPI path template. */
export function pathParamsOf(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "").filter((name) => name.length > 0);
}

/** Stable snake_case tool name derived from an operationId. */
export function toolName(operationId: string): string {
  return operationId.replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

/** Zod schema for one query parameter, bounded and control-character free. */
export function querySchema(spec: QuerySpec): z.ZodTypeAny {
  const [name, type] = spec;
  if (type === "integer") {
    return z.number().int().optional().describe(`Query parameter ${name}`);
  }
  if (type === "boolean") {
    return z.boolean().optional().describe(`Query parameter ${name}`);
  }
  return z
    .string()
    .max(MAX_QUERY_LENGTH)
    .refine((value) => !hasControlChars(value), { message: `Invalid character in query parameter ${name}` })
    .optional()
    .describe(`Query parameter ${name}`);
}

/** Strict Zod schema for a JSON request body, guarded against pollution. */
export function bodySchema(): z.ZodTypeAny {
  const guard = z.unknown().superRefine((value, ctx) => {
    if (value === undefined) {
      return;
    }
    const problem = inspectJsonPayload(value);
    if (problem !== null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: problem });
    }
  });
  return guard.pipe(z.record(z.string(), z.unknown()).optional()).describe("JSON request body");
}

/** Build the strict Zod input schema for one operation. */
export function buildInputSchema(def: ToolDef): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const param of pathParamsOf(def.path)) {
    shape[param] = z
      .string()
      .min(1)
      .refine((value) => pathParamProblem(param, value) === null, { message: `Unsafe path parameter ${param}` })
      .describe(`Path parameter ${param}`);
  }
  for (const spec of def.query ?? []) {
    shape[spec[0]] = querySchema(spec);
  }
  if (def.body) {
    shape.body = bodySchema();
  }
  return z.object(shape).strict();
}

/** Wrap a successful value as an MCP text result. */
export function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

/** Wrap a failure as an MCP error result with secrets removed. */
export function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw);
  const status = error instanceof SqlAdminApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Validate `input` with `schema`, then run `execute`, mapping errors to text. */
export async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build one MCP tool, binding its validated input to `invoke`. */
export function createTool(
  def: ToolDef,
  invoke: (input: Record<string, unknown>) => Promise<SqlAdminJsonObject>
): McpTool {
  const schema = buildInputSchema(def);
  return {
    name: toolName(def.operationId),
    description: `${def.summary} (${def.method} ${def.path})`,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: schema,
    handler: (input: unknown) =>
      run(schema, input, async (parsed): Promise<SqlAdminJsonObject> =>
        invoke(parsed as Record<string, unknown>)
      ),
  };
}

/** Build a semantic MCP server over an already-created tool catalogue. */
export function createServer(name: string, version: string, tools: readonly McpTool[]): McpServer {
  return {
    name,
    version,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (tool: string, input) => {
      if (typeof tool !== "string" || tool.length === 0 || tool.length > MAX_TOOL_NAME_LENGTH) {
        return { content: [{ type: "text", text: "Unknown tool: invalid tool name" }], isError: true };
      }
      const found = tools.find((entry) => entry.name === tool);
      if (!found) {
        return { content: [{ type: "text", text: `Unknown tool: ${tool}` }], isError: true };
      }
      return found.handler(input);
    },
  };
}
