import { z } from "zod";
import {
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

/** Semantic MCP server exposing every operation of the Azure Network Service Community API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-servicecommunity-2018-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const BGP_SERVICE_COMMUNITIES_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/bgpServiceCommunities";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-07-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const bgpServiceCommunitiesListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const bgpServiceCommunitiesListAllSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
    maxPages: z
      .number()
      .int()
      .min(1)
      .max(100)
      .optional()
      .describe("Maximum number of result pages to follow via nextLink (default 10)"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
        `Gets all the available bgp service communities from GET ${BGP_SERVICE_COMMUNITIES_PATH}.`,
      method: "GET",
      path: BGP_SERVICE_COMMUNITIES_PATH,
      operationId: "BgpServiceCommunities_List",
      inputSchema: bgpServiceCommunitiesListSchema,
      handler: (input) =>
        run(
          bgpServiceCommunitiesListSchema,
          input,
          async (parsed): Promise<BgpServiceCommunityListResult> =>
            client.bgpServiceCommunitiesList({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "bgp_service_communities_list_all",
      description:
        `Follows nextLink pagination of GET ${BGP_SERVICE_COMMUNITIES_PATH} and returns every bgp service community.`,
      method: "GET",
      path: BGP_SERVICE_COMMUNITIES_PATH,
      operationId: "BgpServiceCommunities_List",
      inputSchema: bgpServiceCommunitiesListAllSchema,
      handler: (input) =>
        run(
          bgpServiceCommunitiesListAllSchema,
          input,
          async (parsed): Promise<readonly BgpServiceCommunity[]> =>
            client.listAllBgpServiceCommunities(
              { subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion },
              parsed.maxPages === undefined ? {} : { maxPages: parsed.maxPages }
            )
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
