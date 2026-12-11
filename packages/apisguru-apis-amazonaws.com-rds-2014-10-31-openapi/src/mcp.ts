/**
 * Semantic MCP server for Amazon RDS (2014-10-31).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to the zero-dependency SDK
 * client (`src/client.ts`).
 */
import { z } from "zod";
import { OPERATIONS, type OperationName } from "./operations";
import { PARAMS, SUMMARIES, type ParamKind } from "./params";
import { RdsClient, type QueryParams } from "./client";

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown, client?: RdsClient) => Promise<unknown>;
}

const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("Tag name; cannot be prefixed with aws: or rds:."),
    Value: z.string().max(256).optional().describe("Optional tag value."),
  })
  .strict();

const filterSchema = z
  .object({
    Name: z.string().min(1).describe("Case-sensitive filter name."),
    Values: z.array(z.string()).min(1).describe("One or more case-sensitive filter values."),
  })
  .strict();

const parameterSchema = z
  .object({
    ParameterName: z.string().min(1).describe("Name of the parameter."),
    ParameterValue: z.string().optional().describe("Value to assign to the parameter."),
    ApplyMethod: z
      .enum(["immediate", "pending-reboot"])
      .optional()
      .describe("When the change is applied."),
  })
  .strict();

const objectSchema: z.ZodType<Record<string, unknown>> = z.record(
  z.union([z.string(), z.number(), z.boolean(), z.array(z.string())])
);

const resourceNameSchema = z
  .string()
  .min(1)
  .describe("ARN or identifier of the resource, such as arn:aws:rds:us-east-1:123456789012:db:mydb.");

function shapeFor(kind: ParamKind): z.ZodTypeAny {
  switch (kind) {
    case "integer":
      return z.number().int();
    case "boolean":
      return z.boolean();
    case "dateTime":
      return z.string().min(1).describe("ISO 8601 date-time, for example 2014-10-31T00:00:00Z.");
    case "tagList":
      return z.array(tagSchema);
    case "filterList":
      return z.array(filterSchema);
    case "parameterList":
      return z.array(parameterSchema);
    case "objectList":
      return z.array(objectSchema);
    case "object":
      return objectSchema;
    case "stringList":
      return z.array(z.string());
    default:
      return z.string();
  }
}

function schemaFor(name: string, kind: ParamKind): z.ZodTypeAny {
  if (name === "ResourceName" || name.endsWith("ResourceIdentifier")) {
    return resourceNameSchema;
  }
  return shapeFor(kind);
}

const SCHEMA_CACHE = new Map<OperationName, z.ZodType<unknown>>();

/** Builds the strict Zod object schema for one operation's query parameters. */
function buildInputSchema(operation: OperationName): z.ZodType<unknown> {
  const cached = SCHEMA_CACHE.get(operation);
  if (cached !== undefined) {
    return cached;
  }
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const [name, kind, required] of PARAMS[operation]) {
    const field = schemaFor(name, kind);
    shape[name] = required ? field : field.optional();
  }
  const schema = z.object(shape).strict();
  SCHEMA_CACHE.set(operation, schema);
  return schema;
}

let sharedClient: RdsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): RdsClient {
  if (sharedClient === null) {
    sharedClient = new RdsClient();
  }
  return sharedClient;
}

function defineTool(operation: OperationName, method: "GET" | "POST"): McpTool {
  const path = `/#Action=${operation}`;
  const inputSchema = buildInputSchema(operation);
  return {
    name: `${method}_${operation}`,
    description: `${operation} via ${method} ${path}: ${SUMMARIES[operation]}`,
    method,
    path,
    inputSchema,
    handler: (input: unknown, client?: RdsClient): Promise<unknown> => {
      const parsed = inputSchema.parse(input) as QueryParams;
      return (client ?? getSharedClient()).call(operation, parsed, { method });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = OPERATIONS.flatMap((operation) => [
  defineTool(operation, "GET"),
  defineTool(operation, "POST"),
]);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: Record<string, unknown>,
  client?: RdsClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{
  name: string;
  description: string;
  inputSchema: z.ZodType<unknown>;
}> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
