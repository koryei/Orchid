import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, pathParamNames, type ClientOptions, type EndpointSpec } from "./client";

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

/** Semantic MCP server exposing every operation of the Azure Cost Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-cost-management-costmanagement-2019-03-01-preview-swagger";
const SERVER_VERSION = "2019-03-01-preview";

const pathValueSchema = z.union([z.string(), z.number(), z.boolean()]);

/** Strict schema shared by every tool: path parameters, query parameters and JSON body. */
export const toolInputSchema = z
  .object({
    path: z
      .record(z.string(), pathValueSchema)
      .optional()
      .describe("Values for the {placeholders} of the endpoint path template"),
    query: z
      .record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.array(z.union([z.string(), z.number()]))]))
      .optional()
      .describe("Query-string parameters; arrays are serialized comma separated"),
    body: z.unknown().optional().describe("JSON request body for write operations"),
  })
  .strict();

/** Parsed input of {@link toolInputSchema}. */
export type ToolInput = z.infer<typeof toolInputSchema>;

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "null" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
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

/** Validate the input, call the SDK and wrap the outcome in an MCP result. */
export async function runTool(client: OrchidClient, endpoint: EndpointSpec, input: unknown): Promise<McpToolResult> {
  let parsed: ToolInput;
  try {
    parsed = toolInputSchema.parse(input ?? {});
    const missing = pathParamNames(endpoint.path).filter((name) => parsed.path?.[name] === undefined);
    if (missing.length > 0) {
      throw new Error(`Missing required path parameter(s): ${missing.join(", ")}`);
    }
  } catch (error) {
    return errorResult(error);
  }
  try {
    const data = await client.request(endpoint.method, endpoint.path, {
      path: parsed.path,
      query: parsed.query,
      body: parsed.body,
    });
    return textResult(data);
  } catch (error) {
    return errorResult(error);
  }
}

function describeEndpoint(endpoint: EndpointSpec): string {
  const params = pathParamNames(endpoint.path);
  const pathNote =
    params.length > 0 ? ` Required path parameters: ${params.map((name) => `\`${name}\``).join(", ")}.` : "";
  const method = endpoint.method;
  const verb =
    method === "GET"
      ? "Reads"
      : method === "POST"
        ? "Submits"
        : method === "PUT"
          ? "Replaces"
          : method === "PATCH"
            ? "Updates"
            : method === "DELETE"
              ? "Deletes"
              : "Calls";
  return `${verb} \`${method} ${endpoint.path}\` on the Azure Cost Management API (\`${endpoint.operationId}\`).${pathNote} Optional query parameters can be passed in \`query\`, write operations accept a JSON \`body\`.`;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => ({
    name: endpoint.operationId,
    description: describeEndpoint(endpoint),
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: toolInputSchema,
    handler: (input: unknown) => runTool(client, endpoint, input),
  }));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
