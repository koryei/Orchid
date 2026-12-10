/**
 * Semantic MCP server for AWS Storage Gateway (2013-06-30).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to the zero-dependency SDK.
 */
import { z } from "zod";
import {
  OPERATION_IDS,
  PAGINATED_OPERATIONS,
  StorageGatewayClient,
  operationPath,
  type JsonObject,
  type JsonValue,
  type OperationId,
  type RequestOptions,
} from "./client.js";

const jsonValueSchema: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonValueSchema),
    z.record(jsonValueSchema),
  ])
);

const bodySchema = z
  .record(jsonValueSchema)
  .describe(
    "JSON request body of the operation. Field names and value shapes are described by the matching <Operation>Input schema of the AWS Storage Gateway API reference; unknown top-level keys are forwarded to the service unchanged."
  );

const pageQuerySchema = z
  .object({
    Limit: z
      .number()
      .int()
      .positive()
      .max(1000)
      .optional()
      .describe("Maximum number of records to return in one page."),
    Marker: z
      .string()
      .min(1)
      .optional()
      .describe("Opaque pagination token returned by a previous call."),
  })
  .strict()
  .describe("Pagination parameters sent on the query string.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: StorageGatewayClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context?: McpToolContext) => Promise<JsonObject>;
}

/** Parsed input accepted by every tool of this server. */
export interface McpToolInput {
  readonly body: JsonObject;
  readonly query?: { readonly Limit?: number; readonly Marker?: string };
}

/** Splits an operation ID such as `CreateTapes` into human words. */
function humanize(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .toLowerCase();
}

function describeTool(operationId: OperationId): string {
  return `AWS Storage Gateway operation ${operationId}: ${humanize(
    operationId
  )}. Sent as POST ${operationPath(operationId)} with an X-Amz-Target header.`;
}

function inputSchemaFor(operationId: OperationId): z.ZodTypeAny {
  if (PAGINATED_OPERATIONS.has(operationId)) {
    return z.object({ body: bodySchema, query: pageQuerySchema.optional() }).strict();
  }
  return z.object({ body: bodySchema }).strict();
}

let sharedContext: McpToolContext | null = null;

/** Lazily created default context used when a handler gets none explicitly. */
export function getSharedContext(): McpToolContext {
  if (sharedContext === null) {
    sharedContext = { client: new StorageGatewayClient() };
  }
  return sharedContext;
}

function defineTool(operationId: OperationId): McpTool {
  const inputSchema = inputSchemaFor(operationId);
  return {
    name: `storagegateway_${operationId}`,
    description: describeTool(operationId),
    method: "POST",
    path: operationPath(operationId),
    operationId,
    inputSchema,
    handler: async (input: unknown, context?: McpToolContext): Promise<JsonObject> => {
      const parsed = inputSchema.parse(input) as McpToolInput;
      const active = context ?? getSharedContext();
      const options: RequestOptions = parsed.query === undefined ? {} : { query: parsed.query };
      return active.client.invoke<JsonObject>(operationId, parsed.body, options);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: readonly McpTool[] = OPERATION_IDS.map((operationId) => defineTool(operationId));

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: unknown,
  context?: McpToolContext
): Promise<JsonObject> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, context);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

/** Creates a tool context around an SDK client. */
export function createToolContext(client: StorageGatewayClient = new StorageGatewayClient()): McpToolContext {
  return { client };
}
