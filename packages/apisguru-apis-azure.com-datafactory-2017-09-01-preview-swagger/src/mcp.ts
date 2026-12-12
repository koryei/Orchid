import {
  createTools,
  type McpTool,
  type McpToolClient,
  type McpToolResult,
  type McpTextContent,
  type ToolDocs,
} from "@factory/core/kits/apisguru-apis-azure.com-datafactory-2017-09-01-preview-swagger/mcp-tools";
import { OrchidClient } from "./client";

export type { McpTextContent, McpTool, McpToolResult };

/** Semantic MCP server exposing every operation of the Azure Data Factory API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: McpTool["inputSchema"] }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-datafactory-2017-09-01-preview-swagger";
const SERVER_VERSION = "2017-09-01-preview";

const DOCS: ToolDocs = {
  params: {
    subscriptionId: "The subscription identifier.",
    resourceGroupName: "The resource group name.",
    factoryName: "The factory name.",
    locationId: "The location identifier.",
    datasetName: "The dataset name.",
    integrationRuntimeName: "The integration runtime name.",
    nodeName: "The integration runtime node name.",
    linkedServiceName: "The linked service name.",
    pipelineName: "The pipeline name.",
    triggerName: "The trigger name.",
    runId: "The pipeline run identifier.",
  },
  queries: {
    startTime: "The start time of the runs in ISO8601 format.",
    endTime: "The end time of the runs in ISO8601 format.",
    status: "The status of the pipeline run.",
    activityName: "The name of the activity.",
    linkedServiceName: "The linked service name.",
  },
};

/** One `[operationId, description]` row per OpenAPI operation. */
const TOOL_ROWS: readonly (readonly [string, string])[] = [
  ["Operations_List", "Lists the available Azure Data Factory API operations."],
  ["Factories_List", "Lists factories under the specified subscription."],
  ["Factories_ConfigureFactoryRepo", "Updates a factory's repo information."],
  ["Factories_ListByResourceGroup", "Lists factories in the given resource group."],
  ["Factories_Delete", "Deletes a factory."],
  ["Factories_Get", "Gets a factory."],
  ["Factories_Update", "Updates a factory."],
  ["Factories_CreateOrUpdate", "Creates or updates a factory."],
  ["Factories_CancelPipelineRun", "Cancels a pipeline run by its run ID."],
  ["Datasets_ListByFactory", "Lists datasets."],
  ["Datasets_Delete", "Deletes a dataset."],
  ["Datasets_Get", "Gets a dataset."],
  ["Datasets_CreateOrUpdate", "Creates or updates a dataset."],
  ["IntegrationRuntimes_ListByFactory", "Lists integration runtimes."],
  ["IntegrationRuntimes_Delete", "Deletes an integration runtime."],
  ["IntegrationRuntimes_Get", "Gets an integration runtime."],
  ["IntegrationRuntimes_Update", "Updates an integration runtime."],
  ["IntegrationRuntimes_CreateOrUpdate", "Creates or updates an integration runtime."],
  ["IntegrationRuntimes_GetConnectionInfo", "Gets the on-premises connection information for encrypting credentials."],
  ["IntegrationRuntimes_GetStatus", "Gets detailed status information for an integration runtime."],
  ["IntegrationRuntimes_ListAuthKeys", "Retrieves the authentication keys for an integration runtime."],
  ["IntegrationRuntimes_GetMonitoringData", "Gets monitoring data for all nodes of an integration runtime."],
  ["IntegrationRuntimeNodes_Delete", "Deletes a self-hosted integration runtime node."],
  ["IntegrationRuntimeNodes_Update", "Updates a self-hosted integration runtime node."],
  ["IntegrationRuntimeNodes_GetIpAddress", "Gets the IP address of a self-hosted integration runtime node."],
  ["IntegrationRuntimes_RegenerateAuthKey", "Regenerates the authentication key for an integration runtime."],
  ["IntegrationRuntimes_RemoveNode", "Removes a node from an integration runtime."],
  ["IntegrationRuntimes_Start", "Starts a ManagedReserved type integration runtime."],
  ["IntegrationRuntimes_Stop", "Stops a ManagedReserved type integration runtime."],
  ["IntegrationRuntimes_SyncCredentials", "Forces credential synchronization across integration runtime nodes."],
  ["IntegrationRuntimes_Upgrade", "Upgrades a self-hosted integration runtime to the latest version."],
  ["LinkedServices_ListByFactory", "Lists linked services."],
  ["LinkedServices_Delete", "Deletes a linked service."],
  ["LinkedServices_Get", "Gets a linked service."],
  ["LinkedServices_CreateOrUpdate", "Creates or updates a linked service."],
  ["PipelineRuns_QueryByFactory", "Queries pipeline runs in the factory based on input filter conditions."],
  ["PipelineRuns_Get", "Gets a pipeline run by its run ID."],
  ["ActivityRuns_ListByPipelineRun", "Lists activity runs based on input filter conditions."],
  ["Pipelines_ListByFactory", "Lists pipelines."],
  ["Pipelines_Delete", "Deletes a pipeline."],
  ["Pipelines_Get", "Gets a pipeline."],
  ["Pipelines_CreateOrUpdate", "Creates or updates a pipeline."],
  ["Pipelines_CreateRun", "Creates a run of a pipeline."],
  ["Triggers_ListByFactory", "Lists triggers."],
  ["Triggers_Delete", "Deletes a trigger."],
  ["Triggers_Get", "Gets a trigger."],
  ["Triggers_CreateOrUpdate", "Creates or updates a trigger."],
  ["Triggers_Start", "Starts a trigger."],
  ["Triggers_Stop", "Stops a trigger."],
  ["Triggers_ListRuns", "Lists trigger runs."],
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: McpToolClient): readonly McpTool[] {
  return createTools(TOOL_ROWS, client, DOCS);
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
