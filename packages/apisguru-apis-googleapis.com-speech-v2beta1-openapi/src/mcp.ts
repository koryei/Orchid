import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type ListOperationsResponse, type Operation } from "./client";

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

/** Semantic MCP server exposing every operation of the Cloud Speech-to-Text API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-speech-v2beta1-openapi";
const SERVER_VERSION = "0.0.1";

const commonParamsSchema = z
  .object({
    xgafv: z.enum(["1", "2"]).optional().describe("V1 error format ($.xgafv)"),
    accessToken: z.string().min(1).optional().describe("OAuth access token (access_token)"),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
    callback: z.string().min(1).optional().describe("JSONP callback name"),
    fields: z.string().min(1).optional().describe("Partial response field selector"),
    key: z.string().min(1).optional().describe("API key"),
    oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
    prettyPrint: z.boolean().optional().describe("Return the response with indentation"),
    quotaUser: z.string().max(40).optional().describe("Quota bucket identifier (max 40 chars)"),
    uploadProtocol: z.string().min(1).optional().describe("Upload protocol (raw, multipart)"),
    uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media"),
  })
  .strict();

const getOperationSchema = z
  .object({
    name: z
      .string()
      .min(1)
      .describe("Operation resource name, e.g. projects/p/locations/l/operations/o"),
    params: commonParamsSchema.optional().describe("Shared Google API query parameters"),
  })
  .strict();

const listOperationsSchema = z
  .object({
    name: z.string().min(1).describe("Parent resource name of the operations collection"),
    filter: z.string().min(1).optional().describe("The standard list filter"),
    pageSize: z.number().int().min(1).max(1000).optional().describe("The standard list page size"),
    pageToken: z.string().min(1).optional().describe("The standard list page token"),
    params: commonParamsSchema.optional().describe("Shared Google API query parameters"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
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

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_operation",
      description:
        "Gets the latest state of a long-running operation so clients can poll the result (GET /v2beta1/{name}).",
      method: "GET",
      path: "/v2beta1/{name}",
      operationId: "speech.projects.locations.operations.get",
      inputSchema: getOperationSchema,
      handler: (input) =>
        run(
          getOperationSchema,
          input,
          async (parsed): Promise<Operation> => client.getOperation(parsed.name, parsed.params ?? {})
        ),
    },
    {
      name: "list_operations",
      description:
        "Lists long-running operations matching a filter under a parent resource (GET /v2beta1/{name}/operations).",
      method: "GET",
      path: "/v2beta1/{name}/operations",
      operationId: "speech.projects.locations.operations.list",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(
          listOperationsSchema,
          input,
          async (parsed): Promise<ListOperationsResponse> =>
            client.listOperations(parsed.name, {
              ...(parsed.params ?? {}),
              filter: parsed.filter,
              pageSize: parsed.pageSize,
              pageToken: parsed.pageToken,
            })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
