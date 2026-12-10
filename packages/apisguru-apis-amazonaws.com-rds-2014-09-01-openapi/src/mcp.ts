/**
 * Semantic MCP server for Amazon RDS (API version 2014-09-01).
 *
 * The OpenAPI document exposes each action over both `GET` and `POST`, so the
 * server registers two tools per action (`GET_<Action>` and `POST_<Action>`),
 * each with a strict Zod input schema and an executable handler wired to the
 * zero-dependency SDK client.
 */
import { z } from "zod";
import {
  OPERATIONS,
  RdsClient,
  actionPath,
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

let sharedClient: RdsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): RdsClient {
  if (sharedClient === null) {
    sharedClient = new RdsClient();
  }
  return sharedClient;
}

function paramSchema(param: OperationParam): z.ZodTypeAny {
  let base: z.ZodTypeAny;
  switch (param.kind) {
    case "num":
      base = z.number().finite();
      break;
    case "bool":
      base = z.boolean();
      break;
    case "date":
      base = z.string().datetime({ offset: true });
      break;
    case "list":
      base = z.array(z.union([z.string(), z.number(), z.boolean()]));
      break;
    default:
      base = z.string();
  }
  const described = base.describe(
    `${param.name}${param.required ? " (required)" : " (optional)"} of type ${param.kind}.`
  );
  return param.required ? described : described.optional();
}

function operationSchema(operation: Operation): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const param of operation.params) {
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
    return value.map((item) => String(item));
  }
  throw new Error(`Unsupported parameter value: ${typeof value}`);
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
      const parsed = inputSchema.parse(input) as JsonObject;
      const params: Record<string, ParamValue> = {};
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
