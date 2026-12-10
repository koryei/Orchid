import { z } from "zod";
import {
  ApiError,
  OrchidClient,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-usage-2018-12-01-swagger";
const SERVER_VERSION = "0.0.1";

const USAGES_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages";

const usagesListSchema = z
  .object({
    subscriptionId: z
      .string()
      .min(1)
      .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription."),
    location: z
      .string()
      .min(1)
      .regex(/^[-\w._ ]+$/)
      .describe("The location where resource usage is queried, e.g. westus or West US."),
    apiVersion: z
      .string()
      .min(1)
      .optional()
      .describe("Client API version, defaults to 2018-12-01."),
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

/** Summarize a usages page into a compact semantic description. */
export function summarizeUsages(result: UsagesListResult): string {
  const usages: readonly Usage[] = result.value ?? [];
  const lines = usages.map((usage) => {
    const label = usage.name.localizedValue ?? usage.name.value ?? "unknown";
    return `${label}: ${usage.currentValue}/${usage.limit} ${usage.unit}`;
  });
  const header = `${usages.length} network usage quota(s)`;
  const next = result.nextLink ? `\nnextLink: ${result.nextLink}` : "";
  return `${header}${next}${lines.length > 0 ? `\n${lines.join("\n")}` : ""}`;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "usages_list",
      description:
        "List network usages (quota usage and limits) for a subscription in a location from GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages.",
      method: "GET",
      path: USAGES_PATH,
      operationId: "Usages_List",
      inputSchema: usagesListSchema,
      handler: (input) =>
        run(usagesListSchema, input, async (parsed): Promise<UsagesListResult> =>
          client.listUsages({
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
