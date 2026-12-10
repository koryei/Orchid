import { z } from "zod";
import { ApiError, DscNodeCountsClient, type NodeCounts } from "./client";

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

/** Semantic MCP server exposing every operation of the Dsc Node Counts API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-automation-dscnodecounts-2018-01-15-swagger";
const SERVER_VERSION = "0.0.1";

const NODE_COUNTS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/nodecounts/{countType}";

const nodeCountsSchema: z.ZodType<NodeCounts> = z
  .object({
    totalCount: z.number().int().optional().describe("The total number of records matching countType criteria."),
    value: z
      .array(
        z.object({
          name: z.string().optional().describe("The name of a count type."),
          properties: z
            .object({ count: z.number().int().optional().describe("The count for the name.") })
            .optional()
            .describe("The properties of the count."),
        })
      )
      .optional()
      .describe("The array of counts."),
  })
  .describe("Gets the count of nodes by count type.");

const getNodeCountsSchema = z
  .object({
    subscriptionId: z
      .string()
      .min(1)
      .describe(
        "Gets subscription credentials which uniquely identify Microsoft Azure subscription. The subscription ID forms part of the URI for every service call."
      ),
    resourceGroupName: z
      .string()
      .min(1)
      .max(90)
      .regex(/^[-\w._]+$/)
      .describe("Name of an Azure Resource group."),
    automationAccountName: z.string().min(1).describe("The name of the automation account."),
    countType: z
      .enum(["status", "nodeconfiguration"])
      .describe("The type of counts to retrieve."),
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
export function createMcpTools(client: DscNodeCountsClient): readonly McpTool[] {
  return [
    {
      name: "node_count_information_get",
      description:
        "Retrieve counts for Dsc Nodes of an Azure Automation account, grouped either by node status or by node configuration.",
      method: "GET",
      path: NODE_COUNTS_PATH,
      operationId: "NodeCountInformation_Get",
      inputSchema: getNodeCountsSchema,
      handler: (input) =>
        run(
          getNodeCountsSchema,
          input,
          async (parsed): Promise<NodeCounts> =>
            client.getNodeCounts({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              automationAccountName: parsed.automationAccountName,
              countType: parsed.countType,
            })
        ),
    },
    {
      name: "node_count_information_get_status",
      description: "Retrieve DSC node counts grouped by node status (Compliant, Failed, InProgress, ...).",
      method: "GET",
      path: NODE_COUNTS_PATH,
      operationId: "NodeCountInformation_Get",
      inputSchema: getNodeCountsSchema,
      handler: (input) =>
        run(
          getNodeCountsSchema,
          input,
          async (parsed): Promise<NodeCounts> =>
            client.getStatusCounts(parsed.subscriptionId, parsed.resourceGroupName, parsed.automationAccountName)
        ),
    },
    {
      name: "node_count_information_get_node_configuration",
      description: "Retrieve DSC node counts grouped by node configuration name.",
      method: "GET",
      path: NODE_COUNTS_PATH,
      operationId: "NodeCountInformation_Get",
      inputSchema: getNodeCountsSchema,
      handler: (input) =>
        run(
          getNodeCountsSchema,
          input,
          async (parsed): Promise<NodeCounts> =>
            client.getNodeConfigurationCounts(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.automationAccountName
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: DscNodeCountsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new DscNodeCountsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new DscNodeCountsClient());

/** Response schema exported for consumers that validate MCP payloads. */
export const NODE_COUNTS_RESPONSE_SCHEMA = nodeCountsSchema;
