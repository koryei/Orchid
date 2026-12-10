/**
 * Semantic MCP server for Amazon Connect Customer Profiles (2020-08-15).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to the zero-dependency SDK.
 */
import { z } from "zod";
import {
  CustomerProfilesClient,
  type JsonObject,
  type QueryParams,
} from "./client";
import { OPERATIONS, type OperationSpec } from "./operations";

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: CustomerProfilesClient) => Promise<unknown>;
}

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: CustomerProfilesClient;
}

const pathParamSchema = (name: string): z.ZodString =>
  z
    .string()
    .min(1)
    .describe(`Path parameter ${name}: value substituted into the request URL.`);

const queryParamSchema = (name: string, required: boolean): z.ZodTypeAny => {
  const base = z
    .union([z.string(), z.number(), z.boolean()])
    .describe(`Query parameter ${name}.`);
  return required ? base : base.optional();
};

const bodySchema = z
  .record(z.unknown())
  .describe("JSON request body sent to the operation.");

/** Strict Zod schema for one operation's MCP tool input. */
export function inputSchemaFor(operation: OperationSpec): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of operation.pathParams) {
    shape[name] = pathParamSchema(name);
  }
  for (const name of operation.queryParams) {
    shape[name] = queryParamSchema(name, operation.requiredQueryParams.includes(name));
  }
  if (operation.hasBody) {
    shape.body = bodySchema;
  }
  return z.object(shape).describe(`Input for the ${operation.operationId} operation.`);
}

function humanize(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
}

/** Human-readable summary of one operation. */
export function describeOperation(operation: OperationSpec): string {
  return `Amazon Connect Customer Profiles: ${humanize(operation.operationId)} (${operation.method} ${operation.path}).`;
}

let sharedClient: CustomerProfilesClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): CustomerProfilesClient {
  if (sharedClient === null) {
    sharedClient = new CustomerProfilesClient();
  }
  return sharedClient;
}

function buildHandler(
  operation: OperationSpec,
  inputSchema: z.ZodTypeAny
): (input: unknown, client?: CustomerProfilesClient) => Promise<unknown> {
  return (input, client) => {
    const parsed = inputSchema.parse(input) as Record<string, unknown>;
    const pathParams: Record<string, string | number> = {};
    for (const name of operation.pathParams) {
      const value = parsed[name];
      if (typeof value === "string" || typeof value === "number") {
        pathParams[name] = value;
      }
    }
    const query: QueryParams = {};
    for (const name of operation.queryParams) {
      const value = parsed[name];
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        query[name] = value;
      }
    }
    const rawBody = parsed.body;
    const body: JsonObject | undefined =
      rawBody !== null && typeof rawBody === "object"
        ? (rawBody as JsonObject)
        : undefined;
    return (client ?? getSharedClient()).request({
      operationId: operation.operationId,
      pathParams,
      query,
      body,
    });
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = OPERATIONS.map((operation) => {
  const inputSchema = inputSchemaFor(operation);
  return {
    name: operation.operationId,
    description: describeOperation(operation),
    method: operation.method,
    path: operation.path,
    inputSchema,
    handler: buildHandler(operation, inputSchema),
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
  client?: CustomerProfilesClient,
  context?: McpToolContext
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client ?? context?.client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
