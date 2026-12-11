/**
 * Semantic MCP server for Amazon Elastic Compute Cloud (2016-11-15).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { SDK_ENDPOINTS } from "./actions";
import { Ec2Client, type Ec2Params, type JsonObject } from "./client";
import { OPERATIONS, type ParamDef } from "./operations";

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: Ec2Client;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: Ec2Client) => Promise<unknown>;
}

const scalarSchema = z.union([z.string(), z.number(), z.boolean()]);

/** Recursive schema for a Query-protocol parameter value of any depth. */
const valueSchema: z.ZodTypeAny = z.lazy(() =>
  z.union([scalarSchema, z.array(valueSchema), z.record(z.string(), valueSchema)])
);

const paramsRecordSchema = z.record(z.string(), valueSchema);

function paramSchema(param: ParamDef): z.ZodTypeAny {
  let base: z.ZodTypeAny;
  switch (param.kind) {
    case "boolean":
      base = z.union([z.boolean(), z.enum(["true", "false"])]);
      break;
    case "integer":
      base = z.union([z.number().int(), z.string().regex(/^-?\d+$/)]);
      break;
    case "strings":
      base = z.union([z.array(scalarSchema).min(1), scalarSchema]);
      break;
    case "string":
      base = scalarSchema;
      break;
    default:
      base = z.union([paramsRecordSchema, z.array(paramsRecordSchema).min(1)]);
      break;
  }
  const described = base.describe(`${param.name} (${param.kind})`);
  return param.required ? described : described.optional();
}

/** Builds the strict Zod input schema of one action from its parameters. */
export function schemaForAction(action: string): z.ZodTypeAny {
  const operation = OPERATIONS.find((entry) => entry.action === action);
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const param of operation?.params ?? []) {
    shape[param.name] = paramSchema(param);
  }
  return z.object(shape).strict().describe(`Input parameters of the ${action} action.`);
}

let sharedClient: Ec2Client | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): Ec2Client {
  if (sharedClient === null) {
    sharedClient = new Ec2Client();
  }
  return sharedClient;
}

/**
 * Every MCP tool exposed by this server: one per OpenAPI operation, with a
 * strict input schema and a handler that performs the real SDK request.
 */
export const MCP_TOOLS: McpTool[] = SDK_ENDPOINTS.map((endpoint) => {
  const action = endpoint.operationId.slice(endpoint.method.length + 1);
  const inputSchema = schemaForAction(action);
  return {
    name: endpoint.operationId,
    description: `Invokes the Amazon EC2 ${action} action over ${endpoint.method} ${endpoint.path}.`,
    method: endpoint.method,
    path: endpoint.path,
    inputSchema,
    handler: async (input: unknown, client?: Ec2Client): Promise<unknown> => {
      const parsed = inputSchema.parse(input) as Ec2Params;
      const active = client ?? getSharedClient();
      return active.callJson(action, parsed, { method: endpoint.method });
    },
  };
});

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: Ec2Client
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
