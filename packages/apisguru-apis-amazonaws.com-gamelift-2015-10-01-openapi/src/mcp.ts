/**
 * Semantic MCP server for the Amazon GameLift API (2015-10-01).
 *
 * Exposes one tool per OpenAPI operation with a strict Zod input schema and an
 * executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  GameLiftClient,
  operationPath,
  type GameLiftClientConfig,
  type JsonObject,
} from "./client";
import { OPERATION_FIELDS, type JsonValue, type OperationName } from "./operations";

/** A single MCP tool: metadata, strict input schema and executable handler. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: OperationName;
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown) => Promise<JsonObject>;
}

/** Recursive Zod schema for arbitrary AWS JSON 1.1 payloads. */
const jsonSchema: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonSchema),
    z.record(jsonSchema),
  ])
);

/** Builds a strict enum-like schema from a list of allowed literal values. */
function literalUnion(values: readonly string[]): z.ZodType<string> {
  const head: z.ZodType<string> = values[0] === undefined ? z.string() : z.literal(values[0]);
  return values.slice(1).reduce<z.ZodType<string>>((acc, value) => z.union([acc, z.literal(value)]), head);
}

/** Builds the Zod schema for one field descriptor such as `s`, `sa`, `o` or `e(A|B)`. */
function fieldSchema(kind: string): z.ZodTypeAny {
  if (kind.startsWith("e(")) {
    return literalUnion(kind.slice(2, -1).split("|"));
  }
  if (kind === "n") return z.number();
  if (kind === "b") return z.boolean();
  if (kind === "sa") return z.array(z.string());
  if (kind === "oa") return z.array(jsonSchema);
  if (kind === "o") return z.record(jsonSchema);
  if (kind === "j") return jsonSchema;
  return z.string();
}

function describeFields(required: string, optional: string): string {
  const req = required.length === 0 ? [] : required.split(",").map((spec) => spec.split(":")[0]);
  const opt = optional.length === 0 ? [] : optional.split(",").map((spec) => spec.split(":")[0]);
  const parts: string[] = [];
  if (req.length > 0) parts.push(`required: ${req.join(", ")}`);
  if (opt.length > 0) parts.push(`optional: ${opt.join(", ")}`);
  return parts.length === 0 ? "no request fields" : parts.join("; ");
}

function snakeCase(value: string): string {
  return value.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

function buildTool(
  operation: OperationName,
  requiredSpec: string,
  optionalSpec: string,
  getClient: () => GameLiftClient
): McpTool {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const spec of requiredSpec.length === 0 ? [] : requiredSpec.split(",")) {
    const [field, kind] = spec.split(":");
    if (field && kind) shape[field] = fieldSchema(kind);
  }
  for (const spec of optionalSpec.length === 0 ? [] : optionalSpec.split(",")) {
    const [field, kind] = spec.split(":");
    if (field && kind) shape[field] = fieldSchema(kind).optional();
  }
  const inputSchema = z.object(shape).strict();

  return {
    name: `gamelift_${snakeCase(operation)}`,
    description: `Amazon GameLift ${operation} (${describeFields(requiredSpec, optionalSpec)}).`,
    method: "POST",
    path: operationPath(operation),
    operationId: operation,
    inputSchema,
    handler: async (input: unknown): Promise<JsonObject> => {
      const parsed = inputSchema.parse(input);
      return getClient().send(operation, parsed);
    },
  };
}

function bindTools(getClient: () => GameLiftClient): McpTool[] {
  return OPERATION_FIELDS.map(([operation, required, optional]) =>
    buildTool(operation, required, optional, getClient)
  );
}

let defaultClient: GameLiftClient | undefined;

function getDefaultClient(): GameLiftClient {
  if (!defaultClient) {
    const baseUrl = process.env.GAMELIFT_BASE_URL;
    defaultClient = new GameLiftClient(baseUrl ? { baseUrl } : {});
  }
  return defaultClient;
}

/** Every MCP tool, covering 100% of the OpenAPI operations. */
export const MCP_TOOLS: readonly McpTool[] = bindTools(getDefaultClient);

/** Builds a fresh set of MCP tools bound to a client with the given configuration. */
export function createMcpServer(config: GameLiftClientConfig = {}): McpTool[] {
  const client = new GameLiftClient(config);
  return bindTools(() => client);
}

/** Looks up a tool by name. */
export function getTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with the given raw input. */
export async function callTool(name: string, input: unknown): Promise<JsonObject> {
  const tool = getTool(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input);
}
