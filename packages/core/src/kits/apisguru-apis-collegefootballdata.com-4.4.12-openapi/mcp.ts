/**
 * Generic MCP tool surface for table-driven SDKs.
 *
 * A package only supplies its endpoint table and the parameter vocabulary of
 * each operation; the tool naming, strict Zod input schemas, the result
 * envelopes and the server object are assembled here so every generated
 * package keeps only its domain vocabulary.
 */
import { z } from "zod";
import { pathParamNames, toolName, type EndpointSpec } from "./endpoints";

/** Text content block returned by an MCP tool handler. */
export interface ToolTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface ToolResult {
  readonly content: readonly ToolTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface ToolSpec {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<ToolResult>;
}

/** Semantic MCP server exposing every operation of an API. */
export interface ToolServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly ToolSpec[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<ToolResult>;
}

/** Primitive shape of one parameter accepted by an operation. */
export type ParamKind = "int" | "number" | "string" | "boolean" | "json";

/** One parameter of an operation: its kind, bounds and documentation. */
export interface ParamSpec {
  readonly kind: ParamKind;
  readonly min?: number;
  readonly max?: number;
  readonly describe?: string;
}

/** Parameter vocabulary of one operation, keyed by parameter name. */
export type ParamSpecs = Readonly<Record<string, ParamSpec>>;

/** Default schema of a path parameter that has no declared vocabulary. */
const ID_VALUE = z.union([z.string().min(1), z.number().int()]);

/** Builds the Zod schema of one declared parameter. */
export function paramSchema(spec: ParamSpec): z.ZodTypeAny {
  let base: z.ZodTypeAny;
  if (spec.kind === "int") {
    let int = z.number().int();
    if (spec.min !== undefined) {
      int = int.min(spec.min);
    }
    if (spec.max !== undefined) {
      int = int.max(spec.max);
    }
    base = int;
  } else if (spec.kind === "number") {
    base = z.number();
  } else if (spec.kind === "boolean") {
    base = z.boolean();
  } else if (spec.kind === "json") {
    base = z.unknown();
  } else {
    base = z.string();
  }
  return spec.describe === undefined ? base : base.describe(spec.describe);
}

/**
 * Strict input schema of one operation: required path parameters plus every
 * declared query parameter, optional unless it is listed as required.
 */
export function toolInputSchema(
  path: string,
  params: ParamSpecs,
  required: readonly string[]
): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(path)) {
    const spec = params[name];
    shape[name] = spec === undefined ? ID_VALUE.describe(`Path parameter ${name}`) : paramSchema(spec);
  }
  for (const [name, spec] of Object.entries(params)) {
    if (shape[name] !== undefined) {
      continue;
    }
    const schema = paramSchema(spec);
    shape[name] = required.includes(name) ? schema : schema.optional();
  }
  return z.object(shape).strict();
}

/** Successful tool result carrying the JSON payload as text. */
export function toolTextResult(data: unknown): ToolResult {
  const text = typeof data === "string" ? data : data === undefined ? "" : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

/** Failed tool result; the HTTP status prefixes the message when known. */
export function toolErrorResult(error: unknown): ToolResult {
  if (typeof error === "object" && error !== null && "issues" in error) {
    const issues = (error as { issues: readonly { message: string }[] }).issues;
    const message = issues.map((issue) => issue.message).join("; ");
    return { content: [{ type: "text", text: message.length > 0 ? message : "Invalid input" }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status =
    typeof error === "object" && error !== null && "status" in error
      ? Number((error as { status?: unknown }).status ?? 0)
      : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Executes one operation with already-validated input. */
export type ToolInvoke = (path: string, params: Record<string, unknown>) => Promise<unknown>;

/** Everything a package supplies to build its tool catalogue. */
export interface ToolDeps {
  /** Parameter vocabulary of one operation path. */
  specs(path: string): ParamSpecs;
  /** Names of the parameters that must be present. */
  required(path: string): readonly string[];
  /** Executes the operation behind the tool. */
  invoke: ToolInvoke;
}

async function run(
  schema: z.ZodTypeAny,
  input: unknown,
  invoke: ToolInvoke,
  path: string
): Promise<ToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return toolErrorResult(parsed.error);
  }
  try {
    return toolTextResult(await invoke(path, parsed.data as Record<string, unknown>));
  } catch (error) {
    return toolErrorResult(error);
  }
}

/** Builds one MCP tool per endpoint of the table. */
export function assembleTools(endpoints: readonly EndpointSpec[], deps: ToolDeps): readonly ToolSpec[] {
  return endpoints.map((endpoint) => {
    const inputSchema = toolInputSchema(endpoint.path, deps.specs(endpoint.path), deps.required(endpoint.path));
    return {
      name: toolName(endpoint.operationId),
      description: `${endpoint.operationId}: ${endpoint.method} ${endpoint.path}`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: (input: unknown): Promise<ToolResult> => run(inputSchema, input, deps.invoke, endpoint.path),
    };
  });
}

/** Builds the MCP server object over a ready tool catalogue. */
export function assembleServer(name: string, version: string, tools: readonly ToolSpec[]): ToolServer {
  return {
    name,
    version,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (toolNameValue, input) => {
      const tool = tools.find((entry) => entry.name === toolNameValue);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${toolNameValue}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}
