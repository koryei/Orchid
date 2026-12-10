import { z } from "zod";
import {
  API_VERSION,
  ApiError,
  OrchidClient,
  type BgpServiceCommunity,
  type BgpServiceCommunityListResult,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Service Community API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-servicecommunity-2019-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const listSchema = z
  .object({
    subscriptionId: z
      .string()
      .min(1)
      .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription."),
    apiVersion: z
      .string()
      .min(1)
      .optional()
      .describe(`Client API version, defaults to ${API_VERSION}.`),
    skipToken: z.string().min(1).optional().describe("Opaque $skiptoken cursor for the next page."),
    followNextLink: z
      .boolean()
      .optional()
      .describe("When true, follows nextLink pagination and returns every service community."),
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
      name: "bgp_service_communities_list",
      description:
        "Gets all the available bgp service communities from GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/bgpServiceCommunities.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/bgpServiceCommunities",
      operationId: "BgpServiceCommunities_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
          input,
          async (parsed): Promise<BgpServiceCommunityListResult | BgpServiceCommunity[]> =>
            parsed.followNextLink
              ? client.bgpServiceCommunitiesListAll({
                  subscriptionId: parsed.subscriptionId,
                  apiVersion: parsed.apiVersion,
                  skipToken: parsed.skipToken,
                })
              : client.bgpServiceCommunitiesList({
                  subscriptionId: parsed.subscriptionId,
                  apiVersion: parsed.apiVersion,
                  skipToken: parsed.skipToken,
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
