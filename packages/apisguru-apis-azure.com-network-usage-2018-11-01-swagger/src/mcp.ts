import { z } from "zod";
import {
  ApiError,
  NetworkUsageClient,
  type Usage,
  type UsageName,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-usage-2018-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const USAGES_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages";

const usageNameSchema: z.ZodType<UsageName> = z
  .object({
    localizedValue: z.string().optional().describe("A localized string describing the resource name."),
    value: z.string().optional().describe("A string describing the resource name."),
  })
  .strict();

const usageSchema: z.ZodType<Usage> = z
  .object({
    unit: z.string().min(1).describe("An enum describing the unit of measurement, always Count."),
    currentValue: z.number().int().describe("The current value of the usage."),
    limit: z.number().int().describe("The limit of usage."),
    name: usageNameSchema.describe("The usage names."),
    id: z.string().optional().describe("Resource identifier."),
  })
  .strict();

const usagesListResultSchema: z.ZodType<UsagesListResult> = z
  .object({
    nextLink: z.string().optional().describe("URL to get the next set of results."),
    value: z.array(usageSchema).optional().describe("The list network resource usages."),
  })
  .strict();

const listUsagesSchema = z
  .object({
    subscriptionId: z
      .string()
      .min(1)
      .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription."),
    location: z
      .string()
      .min(1)
      .regex(/^[-\w. ]+$/, "location must match ^[-\\w\\._ ]+$")
      .describe("The location where resource usage is queried, for example westus or 'West US'."),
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
        "Lists network usages for a subscription at a location, returning each resource's current value, limit and unit.",
      method: "GET",
      path: USAGES_PATH,
      operationId: "Usages_List",
      inputSchema: listUsagesSchema,
      handler: (input) =>
        run(
          listUsagesSchema,
          input,
          async (parsed): Promise<UsagesListResult> =>
            client.listUsages({
              subscriptionId: parsed.subscriptionId,
              location: parsed.location,
            })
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
