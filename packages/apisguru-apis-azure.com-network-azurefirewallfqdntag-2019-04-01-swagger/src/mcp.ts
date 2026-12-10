import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AzureFirewallFqdnTag,
  type AzureFirewallFqdnTagListResult,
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

/** Semantic MCP server exposing every operation of the Azure FQDN Tag API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-azurefirewallfqdntag-2019-04-01-swagger";
const SERVER_VERSION = "2019-04-01";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .regex(/^[A-Za-z0-9._-]+$/, "subscriptionId must be a GUID-like identifier")
  .describe("The Azure subscription credentials which uniquely identify the Microsoft Azure subscription.");

const listAllSchema = z
  .object({
    subscriptionId: subscriptionIdSchema.optional(),
    apiVersion: z.string().min(1).optional().describe("Client API version, defaults to 2019-04-01"),
    followNextLink: z
      .boolean()
      .optional()
      .describe("When true, follows nextLink pagination and returns the flattened tag list"),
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

async function listAllTags(
  client: OrchidClient,
  parsed: z.infer<typeof listAllSchema>
): Promise<AzureFirewallFqdnTagListResult | AzureFirewallFqdnTag[]> {
  const params = { subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion };
  if (parsed.followNextLink === true) {
    return client.listAllAzureFirewallFqdnTags(params);
  }
  return client.listAzureFirewallFqdnTags(params);
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "azure_firewall_fqdn_tags_list_all",
      description:
        "Gets all the Azure Firewall FQDN Tags in a subscription via GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewallFqdnTags.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewallFqdnTags",
      operationId: "AzureFirewallFqdnTags_ListAll",
      inputSchema: listAllSchema,
      handler: (input) => run(listAllSchema, input, (parsed) => listAllTags(client, parsed)),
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
