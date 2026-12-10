import { z } from "zod";
import {
  ApiError,
  AZURE_FIREWALL_FQDN_TAGS_PATH,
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
  readonly structuredContent?: unknown;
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

/** Semantic MCP server exposing every operation of the Azure Firewall FQDN Tags API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-azurefirewallfqdntag-2019-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[A-Za-z0-9._-]+$/, "subscriptionId may only contain letters, digits, dots, underscores and dashes")
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");

const listAllSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}(?:-preview)?$/, "apiVersion must look like 2019-06-01")
      .optional()
      .describe("Client API version, defaults to 2019-06-01."),
    followNextLink: z
      .boolean()
      .optional()
      .describe("When true, follows x-ms-pageable nextLink and returns every tag."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }], structuredContent: data };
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

/** Summarise a tag list result into a compact, model-friendly shape. */
export function summarizeTags(result: AzureFirewallFqdnTagListResult): {
  count: number;
  nextLink: string | null;
  tags: readonly { name: string; fqdnTagName: string; provisioningState: string; location: string }[];
} {
  const tags = (result.value ?? []).map((tag: AzureFirewallFqdnTag) => ({
    name: tag.name ?? "",
    fqdnTagName: tag.properties?.fqdnTagName ?? "",
    provisioningState: tag.properties?.provisioningState ?? "",
    location: tag.location ?? "",
  }));
  return { count: tags.length, nextLink: result.nextLink ?? null, tags };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "azure_firewall_fqdn_tags_list_all",
      description:
        "Gets all the Azure Firewall FQDN Tags in a subscription via GET " +
        `${AZURE_FIREWALL_FQDN_TAGS_PATH}. Optionally follows x-ms-pageable nextLink.`,
      method: "GET",
      path: AZURE_FIREWALL_FQDN_TAGS_PATH,
      operationId: "AzureFirewallFqdnTags_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, async (parsed) => {
          if (parsed.followNextLink === true) {
            return client.listAllPaged({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion });
          }
          const result = await client.listAll({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          });
          return summarizeTags(result);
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
