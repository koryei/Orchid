import { z } from "zod";
import {
  OPERATIONS,
  SiteRecoveryClient,
  createClient,
  findOperation,
  type ClientOptions,
  type JsonValue,
  type OperationDefinition,
  type OperationId,
  type QueryValue,
} from "./client.js";

/**
 * Semantic MCP server for the Azure Site Recovery management API.
 * Every OpenAPI operation is exposed as one tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<JsonValue>;
}

export interface McpServerOptions extends ClientOptions {}

function toSnakeCase(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
}

function buildInputSchema(operation: OperationDefinition): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const param of operation.pathParams) {
    shape[param] = z.string().min(1).describe(`Path parameter "${param}".`);
  }
  for (const param of operation.queryParams) {
    shape[param] = z.string().min(1).optional().describe(`Query parameter "${param}".`);
  }
  shape["body"] = z.unknown().optional().describe("JSON request body, when the operation accepts one.");
  return z.object(shape).strict();
}

function readQueryValue(value: unknown): QueryValue {
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  return undefined;
}

export function createTool(operationId: OperationId, options: McpServerOptions = {}): McpTool {
  const operation = findOperation(operationId);
  if (!operation) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  const inputSchema = buildInputSchema(operation);
  return {
    name: toSnakeCase(operation.operationId),
    description: `${operation.operationId}: ${operation.method} ${operation.path}`,
    method: operation.method,
    path: operation.path,
    operationId: operation.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<JsonValue> => {
      const parsed = inputSchema.parse(input) as Record<string, unknown>;
      const pathParams: Record<string, string> = {};
      for (const param of operation.pathParams) {
        pathParams[param] = String(parsed[param]);
      }
      const query: Record<string, QueryValue> = {};
      for (const param of operation.queryParams) {
        const value = readQueryValue(parsed[param]);
        if (value !== undefined) {
          query[param] = value;
        }
      }
      const client: SiteRecoveryClient = createClient(options);
      return client.request(operation.operationId, {
        pathParams,
        query,
        body: parsed["body"],
      });
    },
  };
}

export const MCP_TOOLS: readonly McpTool[] = OPERATIONS.map((operation) => createTool(operation.operationId));

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export function findToolByOperation(operationId: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.operationId === operationId);
}

export async function callTool(name: string, input: unknown): Promise<JsonValue> {
  const tool = findTool(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input);
}
