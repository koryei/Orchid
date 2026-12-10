import { z } from "zod";
import {
  ApiError,
  NetworkUsageClient,
  type UsagesListResult,
  type Usage,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-usage-2016-12-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The Azure subscription credentials which uniquely identify the subscription.");
const locationSchema = z
  .string()
  .min(1)
  .regex(/^[-\w._]+$/, "Location must match ^[-\\w\\._]+$")
  .describe("The location where resource usage is queried.");

const listUsagesSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
  })
  .strict();

const listAllUsagesSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    maxPages: z
      .number()
      .int()
      .positive()
      .optional()
      .describe("Safety cap on the number of pages followed while paginating."),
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: NetworkUsageClient): readonly McpTool[] {
  return [
    {
      name: "usages_list",
      description:
        "Lists compute usages for a subscription in a location. Returns a page of network resource usages plus an optional nextLink.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages",
      operationId: "Usages_List",
      inputSchema: listUsagesSchema,
      handler: (input) =>
        run(
          listUsagesSchema,
          input,
          async (parsed): Promise<UsagesListResult> =>
            client.listUsages(parsed.subscriptionId, parsed.location)
        ),
    },
    {
      name: "usages_list_all",
      description:
        "Follows nextLink until every network usage entry for a subscription and location has been collected.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages",
      operationId: "Usages_List",
      inputSchema: listAllUsagesSchema,
      handler: (input) =>
        run(
          listAllUsagesSchema,
          input,
          async (parsed): Promise<readonly Usage[]> =>
            client.listAllUsages(parsed.subscriptionId, parsed.location, { maxPages: parsed.maxPages })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: NetworkUsageClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new NetworkUsageClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new NetworkUsageClient());
