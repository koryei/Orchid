import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AgentRegistration,
  type AgentRegistrationKeyName,
  type ClientOptions,
  type DscNode,
  type DscNodeListResult,
  type DscNodeReport,
  type DscNodeReportListResult,
  type NodeReportContent,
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

/** Semantic MCP server exposing every operation of the Automation DSC Node RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-automation-dscnode-2018-01-15-swagger";
const SERVER_VERSION = "0.0.1";

const ACCOUNT_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.Automation/automationAccounts/{automationAccountName}";

const AGENT_REGISTRATION_PATH = `${ACCOUNT_ROOT}/agentRegistrationInformation`;
const REGENERATE_KEY_PATH = `${AGENT_REGISTRATION_PATH}/regenerateKey`;
const NODES_PATH = `${ACCOUNT_ROOT}/nodes`;
const NODE_PATH = `${NODES_PATH}/{nodeId}`;
const NODE_REPORTS_PATH = `${NODE_PATH}/reports`;
const NODE_REPORT_PATH = `${NODE_REPORTS_PATH}/{reportId}`;
const NODE_REPORT_CONTENT_PATH = `${NODE_REPORT_PATH}/content`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-01-15");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._]+$/)
  .describe("Name of an Azure Resource group");

const automationAccountNameSchema = z
  .string()
  .min(1)
  .describe("The name of the automation account");

const nodeIdSchema = z.string().min(1).describe("The DSC node id");

const reportIdSchema = z.string().min(1).describe("The DSC node report id");

const accountPathShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  automationAccountName: automationAccountNameSchema,
};

const agentRegistrationGetSchema = z.object({ ...accountPathShape, apiVersion: apiVersionSchema }).strict();

const regenerateKeySchema = z
  .object({
    ...accountPathShape,
    keyName: z
      .enum(["primary", "secondary"])
      .describe("The agent registration key name to regenerate - primary or secondary"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const dscNodeListSchema = z
  .object({
    ...accountPathShape,
    filter: z.string().optional().describe("The filter to apply on the operation"),
    skip: z.number().int().min(0).optional().describe("The number of rows to skip"),
    top: z.number().int().min(0).optional().describe("The number of rows to take"),
    inlinecount: z
      .enum(["allpages"])
      .optional()
      .describe("Return total rows as a totalCount property when set to allpages"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const dscNodeSchema = z
  .object({
    ...accountPathShape,
    nodeId: nodeIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const dscNodeUpdateSchema = z
  .object({
    ...accountPathShape,
    nodeId: nodeIdSchema,
    nodeConfigurationName: z.string().describe("The DSC node configuration name to assign to the node"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const nodeReportsListSchema = z
  .object({
    ...accountPathShape,
    nodeId: nodeIdSchema,
    filter: z.string().optional().describe("The filter to apply on the operation"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const nodeReportGetSchema = z
  .object({
    ...accountPathShape,
    nodeId: nodeIdSchema,
    reportId: reportIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      description:
        "Retrieves the automation agent registration information (endpoint, keys and DSC meta configuration) from GET " +
        `${AGENT_REGISTRATION_PATH}.`,
      method: "GET",
      path: AGENT_REGISTRATION_PATH,
      operationId: "AgentRegistrationInformation_Get",
      inputSchema: agentRegistrationGetSchema,
      handler: (input) =>
        run(agentRegistrationGetSchema, input, async (parsed): Promise<AgentRegistration> =>
          client.agentRegistrationInformationGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "agent_registration_information_regenerate_key",
      description:
        "Regenerates the primary or secondary agent registration key of an automation account from POST " +
        `${REGENERATE_KEY_PATH}.`,
      method: "POST",
      path: REGENERATE_KEY_PATH,
      operationId: "AgentRegistrationInformation_RegenerateKey",
      inputSchema: regenerateKeySchema,
      handler: (input) =>
        run(regenerateKeySchema, input, async (parsed): Promise<AgentRegistration> =>
          client.agentRegistrationInformationRegenerateKey({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            body: { keyName: parsed.keyName as AgentRegistrationKeyName },
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "dsc_node_list_by_automation_account",
      description:
        "Retrieves a paged list of DSC nodes, optionally filtered with OData $filter/$skip/$top/$inlinecount, from GET " +
        `${NODES_PATH}.`,
      method: "GET",
      path: NODES_PATH,
      operationId: "DscNode_ListByAutomationAccount",
      inputSchema: dscNodeListSchema,
      handler: (input) =>
        run(dscNodeListSchema, input, async (parsed): Promise<DscNodeListResult> =>
          client.dscNodeListByAutomationAccount({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            filter: parsed.filter,
            skip: parsed.skip,
            top: parsed.top,
            inlinecount: parsed.inlinecount,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "dsc_node_delete",
      description: `Deletes the DSC node identified by node id from DELETE ${NODE_PATH}.`,
      method: "DELETE",
      path: NODE_PATH,
      operationId: "DscNode_Delete",
      inputSchema: dscNodeSchema,
      handler: (input) =>
        run(dscNodeSchema, input, async (parsed): Promise<DscNode | undefined> =>
          client.dscNodeDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            nodeId: parsed.nodeId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "dsc_node_get",
      description: `Retrieves the DSC node identified by node id from GET ${NODE_PATH}.`,
      method: "GET",
      path: NODE_PATH,
      operationId: "DscNode_Get",
      inputSchema: dscNodeSchema,
      handler: (input) =>
        run(dscNodeSchema, input, async (parsed): Promise<DscNode> =>
          client.dscNodeGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            nodeId: parsed.nodeId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "dsc_node_update",
      description: `Updates the node configuration assignment of a DSC node from PATCH ${NODE_PATH}.`,
      method: "PATCH",
      path: NODE_PATH,
      operationId: "DscNode_Update",
      inputSchema: dscNodeUpdateSchema,
      handler: (input) =>
        run(dscNodeUpdateSchema, input, async (parsed): Promise<DscNode> =>
          client.dscNodeUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            nodeId: parsed.nodeId,
            body: {
              nodeId: parsed.nodeId,
              properties: { nodeConfiguration: { name: parsed.nodeConfigurationName } },
            },
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "node_reports_list_by_node",
      description: `Retrieves the DSC node report list of a node from GET ${NODE_REPORTS_PATH}.`,
      method: "GET",
      path: NODE_REPORTS_PATH,
      operationId: "NodeReports_ListByNode",
      inputSchema: nodeReportsListSchema,
      handler: (input) =>
        run(nodeReportsListSchema, input, async (parsed): Promise<DscNodeReportListResult> =>
          client.nodeReportsListByNode({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            nodeId: parsed.nodeId,
            filter: parsed.filter,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "node_reports_get",
      description: `Retrieves one DSC node report by node id and report id from GET ${NODE_REPORT_PATH}.`,
      method: "GET",
      path: NODE_REPORT_PATH,
      operationId: "NodeReports_Get",
      inputSchema: nodeReportGetSchema,
      handler: (input) =>
        run(nodeReportGetSchema, input, async (parsed): Promise<DscNodeReport> =>
          client.nodeReportsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            nodeId: parsed.nodeId,
            reportId: parsed.reportId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "node_reports_get_content",
      description: `Retrieves the raw content document of a DSC node report from GET ${NODE_REPORT_CONTENT_PATH}.`,
      method: "GET",
      path: NODE_REPORT_CONTENT_PATH,
      operationId: "NodeReports_GetContent",
      inputSchema: nodeReportGetSchema,
      handler: (input) =>
        run(nodeReportGetSchema, input, async (parsed): Promise<NodeReportContent> =>
          client.nodeReportsGetContent({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            nodeId: parsed.nodeId,
            reportId: parsed.reportId,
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
