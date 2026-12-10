/**
 * Semantic MCP server for Amazon SageMaker (2017-07-24).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to the zero-dependency SDK
 * client.
 */
import { z } from "zod";
import { SageMakerClient, type JsonObject, type QueryParams } from "./client";
import { OPERATION_IDS, OPERATION_METHODS, operationPath, type OperationId } from "./operations";

/** Pagination parameters accepted by list-style operations. */
const paginationSchema = {
  MaxResults: z
    .number()
    .int()
    .min(1)
    .max(100)
    .describe("Maximum number of items to return in the response.")
    .optional(),
  NextToken: z
    .string()
    .min(1)
    .max(8192)
    .describe("Opaque continuation token returned by a previous call.")
    .optional(),
};

/** Free-form AWS JSON request body validated against the operation contract. */
const inputSchema = z
  .object({})
  .passthrough()
  .describe("AWS JSON request body for the operation, see the SageMaker API reference.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: SageMakerClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: SageMakerClient) => Promise<unknown>;
}

let sharedClient: SageMakerClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): SageMakerClient {
  if (sharedClient === null) {
    sharedClient = new SageMakerClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: SageMakerClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Human readable summary of an operation, derived from its identifier. */
function describeOperation(operationId: OperationId): string {
  const words = operationId.replace(/([a-z0-9])([A-Z])/g, "$1 $2");
  return `Amazon SageMaker ${operationId}: ${words}. Sends an AWS JSON POST to ${operationPath(
    operationId
  )} with the X-Amz-Target header.`;
}

/** True when the operation accepts MaxResults/NextToken query parameters. */
function acceptsPagination(operationId: OperationId): boolean {
  return operationId.startsWith("List");
}

function buildTool(operationId: OperationId): McpTool {
  const schema = acceptsPagination(operationId)
    ? z.object({ ...paginationSchema, ...inputSchema.shape }).passthrough()
    : inputSchema;
  return defineTool({
    name: operationId,
    description: describeOperation(operationId),
    method: OPERATION_METHODS[operationId] ?? "POST",
    path: operationPath(operationId),
    inputSchema: schema,
    handler: async (input, client) => {
      const record = input as JsonObject;
      const query: Record<string, string | number> = {};
      if (acceptsPagination(operationId)) {
        if (typeof record.MaxResults === "number") {
          query.MaxResults = record.MaxResults;
        }
        if (typeof record.NextToken === "string") {
          query.NextToken = record.NextToken;
        }
      }
      return client.call(operationId, record, { query: query as QueryParams });
    },
  });
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = OPERATION_IDS.map(buildTool);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: SageMakerClient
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
