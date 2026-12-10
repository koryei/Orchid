/**
 * Semantic MCP server for Amazon RDS (API version 2014-09-01).
 *
 * The OpenAPI document exposes each action over both `GET` and `POST`, so the
 * server registers two tools per action (`GET_<Action>` and `POST_<Action>`),
 * each with a strict, resource-bounded Zod input schema and an executable
 * handler wired to the zero-dependency SDK client.
 *
 * The schemas are the trust boundary for model-generated input, so they
 * enforce hard bounds (string length, array length, numeric magnitude, input
 * depth) that keep a hostile payload from turning validation into a
 * denial-of-service, and they refuse prototype-mutating keys outright.
 */
import { z } from "zod";
import {
  OPERATIONS,
  RdsClient,
  actionPath,
  redact,
  type JsonObject,
  type Operation,
  type OperationParam,
  type ParamValue,
  type RequestOptions,
} from "./client";

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: RdsClient) => Promise<unknown>;
}

/** Maximum accepted length of a single string parameter. */
export const MAX_PARAM_STRING = 65_536;
/** Maximum accepted number of entries in a list parameter. */
export const MAX_PARAM_LIST = 256;
/** Maximum accepted nesting depth of a raw tool input object. */
export const MAX_INPUT_DEPTH = 8;
/** Largest magnitude accepted for a numeric parameter. */
export const MAX_PARAM_NUMBER = 1e15;

const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

let sharedClient: RdsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): RdsClient {
  if (sharedClient === null) {
    sharedClient = new RdsClient();
  }
  return sharedClient;
}

/**
 * Rejects inputs that are too deep, too large or that carry keys able to
 * mutate an object prototype before any schema work happens.
 */
export function assertBoundedInput(value: unknown, depth = 0): void {
  if (depth > MAX_INPUT_DEPTH) {
    throw new Error("Refusing tool input nested too deeply");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_PARAM_LIST) {
      throw new Error("Refusing tool input list that is too long");
    }
    for (const item of value) {
      assertBoundedInput(item, depth + 1);
    }
    return;
  }
  for (const key of Object.keys(value)) {
    if (UNSAFE_KEYS.has(key)) {
      throw new Error(`Refusing unsafe object key: ${key}`);
    }
    assertBoundedInput((value as Record<string, unknown>)[key], depth + 1);
  }
}

function paramSchema(param: OperationParam): z.ZodTypeAny {
  let base: z.ZodTypeAny;
  switch (param.kind) {
    case "num":
      base = z.number().finite().min(-MAX_PARAM_NUMBER).max(MAX_PARAM_NUMBER);
      break;
    case "bool":
      base = z.boolean();
      break;
    case "date":
      base = z.string().datetime({ offset: true });
      break;
    case "list":
      base = z.array(z.union([z.string().max(MAX_PARAM_STRING), z.number().finite(), z.boolean()]))
        .max(MAX_PARAM_LIST);
      break;
    default:
      base = z.string().max(MAX_PARAM_STRING);
  }
  const described = base.describe(
    `${param.name}${param.required ? " (required)" : " (optional)"} of type ${param.kind}.`
  );
  return param.required ? described : described.optional();
}

function operationSchema(operation: Operation): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = Object.create(null) as Record<string, z.ZodTypeAny>;
  for (const param of operation.params) {
    if (UNSAFE_KEYS.has(param.name)) {
      continue;
    }
    shape[param.name] = paramSchema(param);
  }
  return z.object(shape).strict();
}

function toParamValue(value: unknown): ParamValue {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_PARAM_LIST) {
      throw new Error("Refusing parameter list that is too long");
    }
    return value.map((item) => String(item));
  }
  throw new Error(`Unsupported parameter value: ${typeof value}`);
}

/**
 * Parses tool input, converting any validation failure into a redacted error
 * that names the offending paths but never echoes the supplied values.
 */
export function parseToolInput(schema: z.ZodTypeAny, input: unknown): JsonObject {
  assertBoundedInput(input);
  const result = schema.safeParse(input);
  if (!result.success) {
    const paths = result.error.issues
      .map((issue) => issue.path.join(".") || "(root)")
      .slice(0, 8)
      .join(", ");
    throw new Error(redact(`Invalid tool input at: ${paths}`));
  }
  return result.data as JsonObject;
}

function defineTool(method: "GET" | "POST", operation: Operation): McpTool {
  const inputSchema = operationSchema(operation);
  return {
    name: `${method}_${operation.id}`,
    description: `${operation.summary} (AWS Query action ${operation.id}, HTTP ${method}.)`,
    method,
    path: actionPath(operation.id),
    operationId: `${method}_${operation.id}`,
    inputSchema,
    handler: async (input: unknown, client?: RdsClient): Promise<unknown> => {
      const parsed = parseToolInput(inputSchema, input);
      const params: Record<string, ParamValue> = Object.create(null) as Record<string, ParamValue>;
      for (const [key, value] of Object.entries(parsed)) {
        params[key] = toParamValue(value);
      }
      const active = client ?? getSharedClient();
      const options: RequestOptions = { method };
      return active.invoke(method, operation.id, params, options);
    },
  };
}

/** Every MCP tool exposed by this server: GET and POST for each action. */
export const MCP_TOOLS: readonly McpTool[] = OPERATIONS.flatMap((operation) => [
  defineTool("GET", operation),
  defineTool("POST", operation),
]);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: RdsClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
