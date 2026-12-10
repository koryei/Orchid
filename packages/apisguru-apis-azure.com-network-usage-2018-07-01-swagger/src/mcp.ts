import { z } from "zod";
import {
  ApiError,
  DEFAULT_API_VERSION,
  OrchidClient,
  USAGES_PATH,
  type ClientOptions,
  type Usage,
  type UsagesListResult,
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

/** Semantic MCP server exposing every operation of the Azure Network Usage API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-usage-2018-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const usagesListSchema = z
  .object({
    subscriptionId: z
      .string()
      .min(1)
      .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription"),
    location: z
      .string()
      .min(1)
      .regex(/^[-\w. ]+$/, "location must match ^[-\\w\\._ ]+$")
      .describe("The location where resource usage is queried, e.g. westus or West US"),
    apiVersion: z
      .string()
      .min(1)
      .default(DEFAULT_API_VERSION)
      .describe("Client API version, defaults to 2018-07-01"),
    all: z
      .boolean()
      .default(false)
      .describe("Follow nextLink pagination and return every usage instead of the first page"),
  })
  .strict();

const usagesListAllSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("The Microsoft Azure subscription identifier"),
    location: z
      .string()
      .min(1)
      .regex(/^[-\w. ]+$/, "location must match ^[-\\w\\._ ]+$")
      .describe("The location where resource usage is queried"),
    apiVersion: z.string().min(1).default(DEFAULT_API_VERSION).describe("Client API version"),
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
      name: "usages_list",
      description:
        "List network usages for a subscription at a location (GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages), optionally following nextLink pagination.",
      method: "GET",
      path: USAGES_PATH,
      operationId: "Usages_List",
      inputSchema: usagesListSchema,
      handler: (input) =>
        run(usagesListSchema, input, async (parsed): Promise<UsagesListResult | Usage[]> => {
          const params = {
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            apiVersion: parsed.apiVersion,
          };
          if (parsed.all) {
            return client.listAllUsages(params);
          }
          return client.listUsages(params);
        }),
    },
    {
      name: "usages_list_all",
      description:
        "List every network usage across all pages for a subscription at a location, following nextLink to exhaustion.",
      method: "GET",
      path: USAGES_PATH,
      operationId: "Usages_List",
      inputSchema: usagesListAllSchema,
      handler: (input) =>
        run(usagesListAllSchema, input, async (parsed): Promise<Usage[]> =>
          client.listAllUsages({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            apiVersion: parsed.apiVersion,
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
