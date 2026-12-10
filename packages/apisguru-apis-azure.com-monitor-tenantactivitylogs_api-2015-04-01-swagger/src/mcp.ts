import { z } from "zod";
import {
  ApiError,
  TenantActivityLogsClient,
  type EventDataCollection,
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

/** Semantic MCP server exposing every operation of the Tenant Activity Logs API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-monitor-tenantactivitylogs_api-2015-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const listTenantActivityLogsSchema = z
  .object({
    filter: z
      .string()
      .min(1)
      .optional()
      .describe(
        "Reduces the set of data collected. Only the restricted patterns documented by Azure are accepted, e.g. " +
          "\"eventTimestamp ge '2015-01-21T20:00:00Z' and eventTimestamp le '2015-01-23T20:00:00Z' and " +
          "resourceGroupName eq 'MSSupportGroup'\"."
      ),
    select: z
      .string()
      .min(1)
      .optional()
      .describe(
        "Comma separated list of event property names to return, e.g. " +
          "\"eventName,id,resourceGroupName,status,eventTimestamp\"."
      ),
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
export function createMcpTools(client: TenantActivityLogsClient): readonly McpTool[] {
  return [
    {
      name: "tenant_activity_logs_list",
      description:
        "Gets the activity logs for the tenant. Surfaces only the events generated at the tenant level, " +
        "not at an individual subscription. Supports the restricted Azure $filter syntax and $select projection.",
      method: "GET",
      path: "/providers/microsoft.insights/eventtypes/management/values",
      operationId: "TenantActivityLogs_List",
      inputSchema: listTenantActivityLogsSchema,
      handler: (input) =>
        run(
          listTenantActivityLogsSchema,
          input,
          async (parsed): Promise<EventDataCollection> =>
            client.listTenantActivityLogs({ filter: parsed.filter, select: parsed.select })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: TenantActivityLogsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new TenantActivityLogsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new TenantActivityLogsClient());
