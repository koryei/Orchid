import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type EndpointSpec,
  type JsonValue,
  type PathParams,
  type QueryValue,
} from "./client";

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

/** Semantic MCP server exposing every operation of the Service Fabric API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-servicefabric-6.0.0.1-swagger";
const SERVER_VERSION = "0.0.1";

const pathValueSchema = z.union([z.string().min(1), z.number()]);

/** Strict input schema shared by every operation tool. */
export const OPERATION_INPUT_SCHEMA = z
  .object({
    pathParams: z
      .record(z.string(), pathValueSchema)
      .optional()
      .describe("Values for {placeholder} segments in the operation path"),
    query: z
      .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
      .optional()
      .describe("Query-string parameters; api-version defaults to 6.0"),
    body: z.unknown().optional().describe("JSON request body for write operations"),
    signal: z.never().optional().describe("Abort signals are not transported over MCP"),
  })
  .strict();

/** Parsed shape of {@link OPERATION_INPUT_SCHEMA}. */
export type OperationInput = z.infer<typeof OPERATION_INPUT_SCHEMA>;

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Convert an operation id such as `GetClusterHealth` into `get_cluster_health`. */
export function toolNameFor(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}

function describe(entry: EndpointSpec): string {
  const placeholders = [...entry.path.matchAll(/\{([^}]+)\}/g)].map((m) => m[1]);
  const required = placeholders.length
    ? ` Required pathParams: ${placeholders.join(", ")}.`
    : " No path parameters.";
  return `${entry.operationId}: ${entry.method} ${entry.path}.${required}`;
}

function buildTool(client: OrchidClient, entry: EndpointSpec): McpTool<typeof OPERATION_INPUT_SCHEMA> {
  return {
    name: toolNameFor(entry.operationId),
    description: describe(entry),
    method: entry.method,
    path: entry.path,
    operationId: entry.operationId,
    inputSchema: OPERATION_INPUT_SCHEMA,
    handler: async (input: unknown): Promise<McpToolResult> => {
      let parsed: OperationInput;
      try {
        parsed = OPERATION_INPUT_SCHEMA.parse(input);
      } catch (error) {
        return errorResult(error);
      }
      try {
        const data = await client.invoke(
          entry.method,
          entry.path,
          {
            pathParams: parsed.pathParams as PathParams | undefined,
            query: parsed.query as Record<string, QueryValue> | undefined,
            body: parsed.body as JsonValue | undefined,
          },
          {}
        );
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((entry) => buildTool(client, entry));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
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
      const tool = byName.get(name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
