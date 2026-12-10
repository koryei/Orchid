/**
 * Semantic MCP server for the Vonage Business Cloud Reports API.
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to {@link VonageReportsClient}.
 */
import { z } from "zod";
import {
  VonageReportsClient,
  type CallDirection,
  type CallLogsHalResponse,
  type CallLogsQuery,
  type ClientConfig,
} from "./client.js";

const accountId = z
  .string()
  .min(1)
  .describe("The Vonage Business Cloud account ID, e.g. '913874'.");

const timestamp = z
  .string()
  .min(1)
  .describe("Date-time filter value in 'YYYY-MM-DD HH:MM:SS' format, e.g. '2019-01-01 00:00:00'.");

const callLogsInputSchema = z
  .object({
    accountId,
    "start:gte": timestamp.describe("Filter records by start date (greater than or equal)."),
    "start:lte": timestamp.describe("Filter records by start date (less than or equal)."),
    "end:gte": timestamp.optional().describe("Filter records by end date (greater than or equal)."),
    "end:lte": timestamp.optional().describe("Filter records by end date (less than or equal)."),
    page_size: z
      .number()
      .int()
      .positive()
      .describe("Number of records per page. Required by the API."),
    page: z
      .number()
      .int()
      .min(0)
      .describe("Current page number, zero-based. Required by the API."),
    to: z.string().min(1).optional().describe("Filter by called number."),
    from: z.string().min(1).optional().describe("Filter by source number."),
    source_user: z.string().min(1).optional().describe("Filter by source user."),
    destination_user: z.string().min(1).optional().describe("Filter by destination user."),
    direction: z
      .enum(["Inbound", "Outbound"])
      .optional()
      .describe("Filter by call direction."),
  })
  .strict();

type CallLogsInput = z.infer<typeof callLogsInputSchema>;

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: VonageReportsClient;
}

/** Erased, registry-friendly shape of a single MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context: McpToolContext) => Promise<unknown>;
}

interface ToolDefinition<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput, z.ZodTypeDef, unknown>;
  readonly handler: (input: TInput, context: McpToolContext) => Promise<TOutput>;
}

function defineTool<TInput, TOutput>(definition: ToolDefinition<TInput, TOutput>): McpTool {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: async (input, context) => {
      const parsed = definition.inputSchema.parse(input);
      return definition.handler(parsed, context);
    },
  };
}

function toQuery(input: CallLogsInput): CallLogsQuery {
  const direction: CallDirection | undefined = input.direction;
  return {
    "start:gte": input["start:gte"],
    "start:lte": input["start:lte"],
    "end:gte": input["end:gte"],
    "end:lte": input["end:lte"],
    page_size: input.page_size,
    page: input.page,
    to: input.to,
    from: input.from,
    source_user: input.source_user,
    destination_user: input.destination_user,
    direction,
  };
}

export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "vonage_reports_getCallLogs",
    description: "Retrieve call logs for a Vonage Business Cloud account, filtered by date range and paging.",
    method: "GET",
    path: "/accounts/{account_id}/call-logs",
    operationId: "getCallLogs",
    inputSchema: callLogsInputSchema,
    handler: async (input: CallLogsInput, { client }): Promise<CallLogsHalResponse> =>
      client.getCallLogs(input.accountId, toQuery(input)),
  }),
];

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new VonageReportsClient(config) };
}

export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(input, context);
}

export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
