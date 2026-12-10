import { z } from "zod";
import { ApiError, OrchidClient, type BgpServiceCommunity, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Azure service community API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-servicecommunity-2019-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/)
  .describe("The Azure subscription id that forms part of the URI for every service call");

const listSchema = z
  .object({
    subscriptionId: subscriptionIdSchema.optional().describe("Overrides the client subscription id"),
    apiVersion: z.string().min(1).optional().describe("Client API version, defaults to 2019-06-01"),
  })
  .strict();

const listAllSchema = z
  .object({
    subscriptionId: subscriptionIdSchema.optional().describe("Overrides the client subscription id"),
    apiVersion: z.string().min(1).optional().describe("Client API version, defaults to 2019-06-01"),
    maxPages: z.number().int().min(1).max(1000).optional().describe("Hard cap on pages fetched"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const detail = error instanceof ApiError ? error.body : undefined;
  const text = status > 0 ? `${status}: ${message} ${JSON.stringify(detail ?? null)}` : message;
  return { content: [{ type: "text", text }], isError: true };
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "bgp_service_communities_list",
      description:
        "Gets all the available bgp service communities for a subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/bgpServiceCommunities.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/bgpServiceCommunities",
      operationId: "BgpServiceCommunities_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          client.listBgpServiceCommunities({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "bgp_service_communities_list_all",
      description:
        "Follows nextLink paging of GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/bgpServiceCommunities and returns every service community.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/bgpServiceCommunities",
      operationId: "BgpServiceCommunities_List",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, async (parsed): Promise<BgpServiceCommunity[]> =>
          client.listAllBgpServiceCommunities({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
            maxPages: parsed.maxPages,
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
