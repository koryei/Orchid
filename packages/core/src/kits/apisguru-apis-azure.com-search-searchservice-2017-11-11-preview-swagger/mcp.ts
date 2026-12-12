/**
 * Semantic MCP server of the Azure Search Service API.
 *
 * The tool catalogue is generated from the shared endpoint table: one strict
 * Zod tool per OpenAPI operation, its input schema derived from the row's path
 * parameters (plus an optional body and the per-call header options), and its
 * handler wired to the SDK dispatcher.
 */
import { z } from "zod";
import { SDK_ENDPOINTS, pathParamNames, type EndpointSpec } from "./endpoints";
import { ApiError, SearchServiceClient, type QueryValue } from "./engine";
import { bodySchemaFor, extraSchemaFor } from "./body-schemas";
import { assertNoPollution, boundedString } from "./schema-kit";

export {
  MAX_ARRAY_LENGTH,
  MAX_SCHEMA_DEPTH,
  MAX_STRING_LENGTH,
  assertNoPollution,
  boundedString,
  safeRecord,
} from "./schema-kit";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Azure Search Service API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-search-searchservice-2017-11-11-preview-swagger";
const SERVER_VERSION = "0.0.1";

const etagSchema = boundedString.optional().describe("ETag precondition value.");
const preferSchema = boundedString
  .optional()
  .describe("Prefer header; use 'return=representation' to get the resource back.");
const clientRequestIdSchema = boundedString
  .optional()
  .describe("Tracking ID sent with the request to help with debugging.");

/** Header options shared by every tool. */
export const conditionsShape = {
  clientRequestId: clientRequestIdSchema,
  ifMatch: etagSchema,
  ifNoneMatch: etagSchema,
  prefer: preferSchema,
} as const;

/** `DataSources_CreateOrUpdate` -> `datasources_create_or_update`. */
export function mcpToolName(operationId: string): string {
  const [group = "", ...rest] = operationId.split("_");
  const action = rest.map((part) => part.replace(/([a-z0-9])([A-Z])/g, "$1_$2")).join("_");
  const head = group.toLowerCase();
  return (action.length > 0 ? `${head}_${action}` : head).toLowerCase();
}

/** Strict input schema of one operation, derived from its endpoint row. */
export function buildInputSchema(operation: EndpointSpec): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(operation.path)) {
    shape[name] = boundedString.min(1).describe(`The ${name} path parameter.`);
  }
  const body = bodySchemaFor(operation.operationId);
  if (body !== undefined) {
    shape.body = body;
  }
  Object.assign(shape, extraSchemaFor(operation.operationId), conditionsShape);
  return z.object(shape).strict();
}

/** Text result carrying the JSON payload. */
export function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

/** Redact credentials and bound the size of anything echoed back to a caller. */
function safeMessage(client: SearchServiceClient, error: unknown): string {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const redacted = client.redact(raw);
  return redacted.length > 512 ? `${redacted.slice(0, 512)}[truncated]` : redacted;
}

/** Error envelope, prefixed with the HTTP status when the error carries one. */
export function errorResult(client: SearchServiceClient, error: unknown): McpToolResult {
  const status = error instanceof ApiError ? error.status : 0;
  const message = safeMessage(client, error);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function optionalString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

/** Run one operation: validate the input, dispatch it, wrap the outcome. */
async function execute(
  client: SearchServiceClient,
  operation: EndpointSpec,
  schema: z.ZodTypeAny,
  input: unknown
): Promise<McpToolResult> {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return errorResult(client, new Error("Tool input must be an object"));
  }
  try {
    assertNoPollution(input);
  } catch (error) {
    return errorResult(client, error);
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .slice(0, 8)
      .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
      .join("; ");
    return errorResult(client, new Error(issues));
  }
  const values = parsed.data as Record<string, unknown>;
  const params: Record<string, string> = {};
  for (const name of pathParamNames(operation.path)) {
    params[name] = String(values[name]);
  }
  const query: Record<string, QueryValue> = {};
  if (typeof values.select === "string") {
    query["$select"] = values.select;
  }
  if (typeof values.allowIndexDowntime === "boolean") {
    query.allowIndexDowntime = values.allowIndexDowntime;
  }
  const prefer =
    optionalString(values.prefer) ?? (operation.method === "PUT" ? "return=representation" : undefined);
  try {
    const data = await client.callOperation(operation.operationId, params, {
      body: values.body,
      query,
      clientRequestId: optionalString(values.clientRequestId),
      ifMatch: optionalString(values.ifMatch),
      ifNoneMatch: optionalString(values.ifNoneMatch),
      prefer,
    });
    return textResult(data);
  } catch (error) {
    return errorResult(client, error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: SearchServiceClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((operation) => {
    const inputSchema = buildInputSchema(operation);
    return {
      name: mcpToolName(operation.operationId),
      description: `${operation.method} ${operation.path} (${operation.operationId})`,
      method: operation.method,
      path: operation.path,
      operationId: operation.operationId,
      inputSchema,
      handler: (input: unknown): Promise<McpToolResult> => execute(client, operation, inputSchema, input),
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SearchServiceClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SearchServiceClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SearchServiceClient());
