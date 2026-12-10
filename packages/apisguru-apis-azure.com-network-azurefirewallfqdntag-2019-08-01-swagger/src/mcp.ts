import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Azure Network API document. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-azurefirewallfqdntag-2019-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const listFqdnTagsSchema = z
  .object({
    subscriptionId: z
      .string()
      .regex(/^[A-Za-z0-9._-]+$/)
      .optional()
      .describe("Azure subscription id; falls back to the server-level subscription id"),
    apiVersion: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}(?:-preview)?$/)
      .optional()
      .describe("Client API version, e.g. 2019-08-01"),
    followNextLink: z
      .boolean()
      .optional()
      .describe("When true, follow nextLink pagination and return every FQDN tag"),
    maxPages: z
      .number()
      .int()
      .min(1)
      .max(1000)
      .optional()
      .describe("Safety cap on followed nextLink pages when followNextLink is true"),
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
      name: "azure_firewall_fqdn_tags_list_all",
      description:
        "Gets all the Azure Firewall FQDN Tags in a subscription from " +
        "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewallFqdnTags.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewallFqdnTags",
      operationId: "AzureFirewallFqdnTags_ListAll",
      inputSchema: listFqdnTagsSchema,
      handler: (input) =>
        run(listFqdnTagsSchema, input, async (parsed): Promise<unknown> => {
          if (parsed.followNextLink === true) {
            return client.listAllAzureFirewallFqdnTagsPaged({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
              maxPages: parsed.maxPages,
            });
          }
          return client.listAzureFirewallFqdnTags({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          });
        }),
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
