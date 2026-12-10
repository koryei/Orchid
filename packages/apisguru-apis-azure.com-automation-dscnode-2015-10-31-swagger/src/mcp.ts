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

/** Semantic MCP server exposing every operation of the Azure Automation DSC Node API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-automation-dscnode-2015-10-31-swagger";
const SERVER_VERSION = "2015-10-31";

const ACCOUNT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}";

const subscriptionId = z.string().min(1).describe("Azure subscription id that forms part of the URI");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._]+$/, "Must match ^[-\\w\\._]+$")
  .describe("Name of an Azure resource group");
const automationAccountName = z.string().min(1).describe("The name of the automation account");
const nodeId = z.string().min(1).describe("The DSC node id");
const reportId = z.string().min(1).describe("The DSC node report id");
const apiVersion = z.string().min(1).optional().describe("Client API version, defaults to 2015-10-31");
const filter = z.string().optional().describe("The OData filter to apply on the operation");

const accountShape = {
  subscriptionId,
  resourceGroupName,
  automationAccountName,
  apiVersion,
};

const nodeShape = { ...accountShape, nodeId };
const reportShape = { ...nodeShape, reportId };

const agentRegistrationGetSchema = z.object(accountShape).strict();

const regenerateKeyBody = z
  .object({
    keyName: z.enum(["primary", "secondary"]).describe("The agent registration key name to regenerate"),
    location: z.string().optional().describe("The location of the resource"),
    name: z.string().optional().describe("The name of the resource"),
    tags: z.record(z.string()).optional().describe("Tags attached to the resource"),
  })
  .strict();

const regenerateKeySchema = z
  .object({ ...accountShape, body: regenerateKeyBody.describe("The agent registration key to regenerate") })
  .strict();

const nodeListSchema = z.object({ ...accountShape, filter }).strict();

const nodeGetSchema = z.object(nodeShape).strict();

const nodeUpdateBody = z
  .object({
    nodeConfiguration: z
      .object({ name: z.string().optional().describe("The name of the DSC node configuration") })
      .strict()
      .optional()
      .describe("The node configuration to assign"),
    nodeId: z.string().optional().describe("The id of the DSC node"),
  })
  .strict();

const nodeUpdateSchema = z
  .object({ ...nodeShape, body: nodeUpdateBody.describe("Parameters supplied to update the DSC node") })
  .strict();

const reportListSchema = z.object({ ...nodeShape, filter }).strict();

const reportGetSchema = z.object(reportShape).strict();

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
      name: "agent_registration_information_get",
      description: `Retrieve the automation agent registration information from GET ${ACCOUNT_PATH}/agentRegistrationInformation.`,
      method: "GET",
      path: `${ACCOUNT_PATH}/agentRegistrationInformation`,
      operationId: "AgentRegistrationInformation_Get",
      inputSchema: agentRegistrationGetSchema,
      handler: (input) => run(agentRegistrationGetSchema, input, (parsed) => client.agentRegistrationInformationGet(parsed)),
    },
    {
      name: "agent_registration_information_regenerate_key",
      description: `Regenerate a primary or secondary agent registration key via POST ${ACCOUNT_PATH}/agentRegistrationInformation/regenerateKey.`,
      method: "POST",
      path: `${ACCOUNT_PATH}/agentRegistrationInformation/regenerateKey`,
      operationId: "AgentRegistrationInformation_RegenerateKey",
      inputSchema: regenerateKeySchema,
      handler: (input) => run(regenerateKeySchema, input, (parsed) => client.agentRegistrationInformationRegenerateKey(parsed)),
    },
    {
      name: "dsc_node_list_by_automation_account",
      description: `Retrieve a paginated list of DSC nodes from GET ${ACCOUNT_PATH}/nodes, optionally filtered with an OData $filter.`,
      method: "GET",
      path: `${ACCOUNT_PATH}/nodes`,
      operationId: "DscNode_ListByAutomationAccount",
      inputSchema: nodeListSchema,
      handler: (input) => run(nodeListSchema, input, (parsed) => client.dscNodeListByAutomationAccount(parsed)),
    },
    {
      name: "dsc_node_delete",
      description: `Delete the DSC node identified by node id via DELETE ${ACCOUNT_PATH}/nodes/{nodeId}.`,
      method: "DELETE",
      path: `${ACCOUNT_PATH}/nodes/{nodeId}`,
      operationId: "DscNode_Delete",
      inputSchema: nodeGetSchema,
      handler: (input) => run(nodeGetSchema, input, (parsed) => client.dscNodeDelete(parsed)),
    },
    {
      name: "dsc_node_get",
      description: `Retrieve the DSC node identified by node id via GET ${ACCOUNT_PATH}/nodes/{nodeId}.`,
      method: "GET",
      path: `${ACCOUNT_PATH}/nodes/{nodeId}`,
      operationId: "DscNode_Get",
      inputSchema: nodeGetSchema,
      handler: (input) => run(nodeGetSchema, input, (parsed) => client.dscNodeGet(parsed)),
    },
    {
      name: "dsc_node_update",
      description: `Update the node configuration of a DSC node via PATCH ${ACCOUNT_PATH}/nodes/{nodeId}.`,
      method: "PATCH",
      path: `${ACCOUNT_PATH}/nodes/{nodeId}`,
      operationId: "DscNode_Update",
      inputSchema: nodeUpdateSchema,
      handler: (input) => run(nodeUpdateSchema, input, (parsed) => client.dscNodeUpdate(parsed)),
    },
    {
      name: "node_reports_list_by_node",
      description: `Retrieve the DSC node report list for a node via GET ${ACCOUNT_PATH}/nodes/{nodeId}/reports.`,
      method: "GET",
      path: `${ACCOUNT_PATH}/nodes/{nodeId}/reports`,
      operationId: "NodeReports_ListByNode",
      inputSchema: reportListSchema,
      handler: (input) => run(reportListSchema, input, (parsed) => client.nodeReportsListByNode(parsed)),
    },
    {
      name: "node_reports_get",
      description: `Retrieve DSC node report data by node id and report id via GET ${ACCOUNT_PATH}/nodes/{nodeId}/reports/{reportId}.`,
      method: "GET",
      path: `${ACCOUNT_PATH}/nodes/{nodeId}/reports/{reportId}`,
      operationId: "NodeReports_Get",
      inputSchema: reportGetSchema,
      handler: (input) => run(reportGetSchema, input, (parsed) => client.nodeReportsGet(parsed)),
    },
    {
      name: "node_reports_get_content",
      description: `Retrieve the raw DSC node report content by node id and report id via GET ${ACCOUNT_PATH}/nodes/{nodeId}/reports/{reportId}/content.`,
      method: "GET",
      path: `${ACCOUNT_PATH}/nodes/{nodeId}/reports/{reportId}/content`,
      operationId: "NodeReports_GetContent",
      inputSchema: reportGetSchema,
      handler: (input) => run(reportGetSchema, input, (parsed) => client.nodeReportsGetContent(parsed)),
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
