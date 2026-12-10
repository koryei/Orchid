import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type ParamValue } from "./client";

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

/** Semantic MCP server exposing every operation of the Azure Logic Apps API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-logic-2016-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const pathParamSchema = z.record(z.string().min(1)).optional();
const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);
const querySchema = z.record(queryValueSchema).optional();
const bodySchema = z.union([z.record(z.unknown()), z.array(z.unknown())]).optional();
const headersSchema = z.record(z.string()).optional();

/** Strict, shared input schema for every generated operation tool. */
export const TOOL_INPUT_SCHEMA = z
  .object({
    pathParams: pathParamSchema.describe("Values for {placeholder} segments of the operation path"),
    query: querySchema.describe("Query-string parameters such as $filter, $top or api-version"),
    body: bodySchema.describe("JSON request body for PUT, POST and PATCH operations"),
    headers: headersSchema.describe("Extra HTTP headers for this call"),
  })
  .strict();

/** Parsed input shared by every tool handler. */
export type ToolInput = z.infer<typeof TOOL_INPUT_SCHEMA>;

interface OperationDefinition {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly description: string;
}

const IA = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}";
const WF = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/workflows/{workflowName}";
const RUN = `${WF}/runs/{runName}`;
const ACT = `${RUN}/actions/{actionName}`;

const OPERATIONS: readonly OperationDefinition[] = [
  { method: "GET", path: "/providers/Microsoft.Logic/operations", operationId: "ListOperations", description: "Lists all of the available Logic REST API operations." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Logic/integrationAccounts", operationId: "IntegrationAccounts_ListBySubscription", description: "Gets a list of integration accounts by subscription." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Logic/workflows", operationId: "Workflows_ListBySubscription", description: "Gets a list of workflows by subscription." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts", operationId: "IntegrationAccounts_ListByResourceGroup", description: "Gets a list of integration accounts by resource group." },
  { method: "DELETE", path: IA, operationId: "IntegrationAccounts_Delete", description: "Deletes an integration account." },
  { method: "GET", path: IA, operationId: "IntegrationAccounts_Get", description: "Gets an integration account." },
  { method: "PATCH", path: IA, operationId: "IntegrationAccounts_Update", description: "Updates an integration account." },
  { method: "PUT", path: IA, operationId: "IntegrationAccounts_CreateOrUpdate", description: "Creates or updates an integration account." },
  { method: "GET", path: `${IA}/agreements`, operationId: "Agreements_ListByIntegrationAccounts", description: "Gets a list of integration account agreements." },
  { method: "DELETE", path: `${IA}/agreements/{agreementName}`, operationId: "Agreements_Delete", description: "Deletes an integration account agreement." },
  { method: "GET", path: `${IA}/agreements/{agreementName}`, operationId: "Agreements_Get", description: "Gets an integration account agreement." },
  { method: "PUT", path: `${IA}/agreements/{agreementName}`, operationId: "Agreements_CreateOrUpdate", description: "Creates or updates an integration account agreement." },
  { method: "POST", path: `${IA}/agreements/{agreementName}/listContentCallbackUrl`, operationId: "Agreements_ListContentCallbackUrl", description: "Get the content callback url of an integration account agreement." },
  { method: "GET", path: `${IA}/assemblies`, operationId: "IntegrationAccountAssemblies_List", description: "List the assemblies for an integration account." },
  { method: "DELETE", path: `${IA}/assemblies/{assemblyArtifactName}`, operationId: "IntegrationAccountAssemblies_Delete", description: "Delete an assembly for an integration account." },
  { method: "GET", path: `${IA}/assemblies/{assemblyArtifactName}`, operationId: "IntegrationAccountAssemblies_Get", description: "Get an assembly for an integration account." },
  { method: "PUT", path: `${IA}/assemblies/{assemblyArtifactName}`, operationId: "IntegrationAccountAssemblies_CreateOrUpdate", description: "Create or update an assembly for an integration account." },
  { method: "POST", path: `${IA}/assemblies/{assemblyArtifactName}/listContentCallbackUrl`, operationId: "IntegrationAccountAssemblies_ListContentCallbackUrl", description: "Get the content callback url for an integration account assembly." },
  { method: "GET", path: `${IA}/batchConfigurations`, operationId: "IntegrationAccountBatchConfigurations_List", description: "List the batch configurations for an integration account." },
  { method: "DELETE", path: `${IA}/batchConfigurations/{batchConfigurationName}`, operationId: "IntegrationAccountBatchConfigurations_Delete", description: "Delete a batch configuration for an integration account." },
  { method: "GET", path: `${IA}/batchConfigurations/{batchConfigurationName}`, operationId: "IntegrationAccountBatchConfigurations_Get", description: "Get a batch configuration for an integration account." },
  { method: "PUT", path: `${IA}/batchConfigurations/{batchConfigurationName}`, operationId: "IntegrationAccountBatchConfigurations_CreateOrUpdate", description: "Create or update a batch configuration for an integration account." },
  { method: "GET", path: `${IA}/certificates`, operationId: "Certificates_ListByIntegrationAccounts", description: "Gets a list of integration account certificates." },
  { method: "DELETE", path: `${IA}/certificates/{certificateName}`, operationId: "Certificates_Delete", description: "Deletes an integration account certificate." },
  { method: "GET", path: `${IA}/certificates/{certificateName}`, operationId: "Certificates_Get", description: "Gets an integration account certificate." },
  { method: "PUT", path: `${IA}/certificates/{certificateName}`, operationId: "Certificates_CreateOrUpdate", description: "Creates or updates an integration account certificate." },
  { method: "POST", path: `${IA}/listCallbackUrl`, operationId: "IntegrationAccounts_GetCallbackUrl", description: "Gets the integration account callback URL." },
  { method: "POST", path: `${IA}/listKeyVaultKeys`, operationId: "IntegrationAccounts_ListKeyVaultKeys", description: "Gets the integration account's Key Vault keys." },
  { method: "POST", path: `${IA}/logTrackingEvents`, operationId: "IntegrationAccounts_LogTrackingEvents", description: "Logs the integration account's tracking events." },
  { method: "GET", path: `${IA}/maps`, operationId: "Maps_ListByIntegrationAccounts", description: "Gets a list of integration account maps." },
  { method: "DELETE", path: `${IA}/maps/{mapName}`, operationId: "Maps_Delete", description: "Deletes an integration account map." },
  { method: "GET", path: `${IA}/maps/{mapName}`, operationId: "Maps_Get", description: "Gets an integration account map." },
  { method: "PUT", path: `${IA}/maps/{mapName}`, operationId: "Maps_CreateOrUpdate", description: "Creates or updates an integration account map." },
  { method: "POST", path: `${IA}/maps/{mapName}/listContentCallbackUrl`, operationId: "Maps_ListContentCallbackUrl", description: "Get the content callback url of an integration account map." },
  { method: "GET", path: `${IA}/partners`, operationId: "Partners_ListByIntegrationAccounts", description: "Gets a list of integration account partners." },
  { method: "DELETE", path: `${IA}/partners/{partnerName}`, operationId: "Partners_Delete", description: "Deletes an integration account partner." },
  { method: "GET", path: `${IA}/partners/{partnerName}`, operationId: "Partners_Get", description: "Gets an integration account partner." },
  { method: "PUT", path: `${IA}/partners/{partnerName}`, operationId: "Partners_CreateOrUpdate", description: "Creates or updates an integration account partner." },
  { method: "POST", path: `${IA}/partners/{partnerName}/listContentCallbackUrl`, operationId: "Partners_ListContentCallbackUrl", description: "Get the content callback url of an integration account partner." },
  { method: "POST", path: `${IA}/regenerateAccessKey`, operationId: "IntegrationAccounts_RegenerateAccessKey", description: "Regenerates the integration account access key." },
  { method: "GET", path: `${IA}/rosettanetprocessconfigurations`, operationId: "RosettaNetProcessConfigurations_ListByIntegrationAccounts", description: "Gets a list of integration account RosettaNet process configurations." },
  { method: "DELETE", path: `${IA}/rosettanetprocessconfigurations/{rosettaNetProcessConfigurationName}`, operationId: "RosettaNetProcessConfigurations_Delete", description: "Deletes an integration account RosettaNet ProcessConfiguration." },
  { method: "GET", path: `${IA}/rosettanetprocessconfigurations/{rosettaNetProcessConfigurationName}`, operationId: "RosettaNetProcessConfigurations_Get", description: "Gets an integration account RosettaNetProcessConfiguration." },
  { method: "PUT", path: `${IA}/rosettanetprocessconfigurations/{rosettaNetProcessConfigurationName}`, operationId: "RosettaNetProcessConfigurations_CreateOrUpdate", description: "Creates or updates an integration account RosettaNetProcessConfiguration." },
  { method: "GET", path: `${IA}/schemas`, operationId: "Schemas_ListByIntegrationAccounts", description: "Gets a list of integration account schemas." },
  { method: "DELETE", path: `${IA}/schemas/{schemaName}`, operationId: "Schemas_Delete", description: "Deletes an integration account schema." },
  { method: "GET", path: `${IA}/schemas/{schemaName}`, operationId: "Schemas_Get", description: "Gets an integration account schema." },
  { method: "PUT", path: `${IA}/schemas/{schemaName}`, operationId: "Schemas_CreateOrUpdate", description: "Creates or updates an integration account schema." },
  { method: "POST", path: `${IA}/schemas/{schemaName}/listContentCallbackUrl`, operationId: "Schemas_ListContentCallbackUrl", description: "Get the content callback url of an integration account schema." },
  { method: "GET", path: `${IA}/sessions`, operationId: "Sessions_ListByIntegrationAccounts", description: "Gets a list of integration account sessions." },
  { method: "DELETE", path: `${IA}/sessions/{sessionName}`, operationId: "Sessions_Delete", description: "Deletes an integration account session." },
  { method: "GET", path: `${IA}/sessions/{sessionName}`, operationId: "Sessions_Get", description: "Gets an integration account session." },
  { method: "PUT", path: `${IA}/sessions/{sessionName}`, operationId: "Sessions_CreateOrUpdate", description: "Creates or updates an integration account session." },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/locations/{location}/workflows/{workflowName}/validate", operationId: "Workflows_Validate", description: "Validates the workflow definition." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/workflows", operationId: "Workflows_ListByResourceGroup", description: "Gets a list of workflows by resource group." },
  { method: "DELETE", path: WF, operationId: "Workflows_Delete", description: "Deletes a workflow." },
  { method: "GET", path: WF, operationId: "Workflows_Get", description: "Gets a workflow." },
  { method: "PATCH", path: WF, operationId: "Workflows_Update", description: "Updates a workflow." },
  { method: "PUT", path: WF, operationId: "Workflows_CreateOrUpdate", description: "Creates or updates a workflow." },
  { method: "POST", path: `${WF}/disable`, operationId: "Workflows_Disable", description: "Disables a workflow." },
  { method: "POST", path: `${WF}/enable`, operationId: "Workflows_Enable", description: "Enables a workflow." },
  { method: "POST", path: `${WF}/generateUpgradedDefinition`, operationId: "Workflows_GenerateUpgradedDefinition", description: "Generates the upgraded definition for a workflow." },
  { method: "POST", path: `${WF}/listCallbackUrl`, operationId: "Workflows_ListCallbackUrl", description: "Get the workflow callback Url." },
  { method: "POST", path: `${WF}/listSwagger`, operationId: "Workflows_ListSwagger", description: "Gets an OpenAPI definition for the workflow." },
  { method: "POST", path: `${WF}/move`, operationId: "Workflows_Move", description: "Moves an existing workflow." },
  { method: "POST", path: `${WF}/regenerateAccessKey`, operationId: "Workflows_RegenerateAccessKey", description: "Regenerates the callback URL access key for request triggers." },
  { method: "GET", path: `${WF}/runs`, operationId: "WorkflowRuns_List", description: "Gets a list of workflow runs." },
  { method: "DELETE", path: RUN, operationId: "WorkflowRuns_Delete", description: "Deletes a workflow run." },
  { method: "GET", path: RUN, operationId: "WorkflowRuns_Get", description: "Gets a workflow run." },
  { method: "GET", path: `${RUN}/actions`, operationId: "WorkflowRunActions_List", description: "Gets a list of workflow run actions." },
  { method: "GET", path: ACT, operationId: "WorkflowRunActions_Get", description: "Gets a workflow run action." },
  { method: "POST", path: `${ACT}/listExpressionTraces`, operationId: "WorkflowRunActions_ListExpressionTraces", description: "Lists a workflow run expression trace." },
  { method: "GET", path: `${ACT}/repetitions`, operationId: "WorkflowRunActionRepetitions_List", description: "Get all of a workflow run action repetitions." },
  { method: "GET", path: `${ACT}/repetitions/{repetitionName}`, operationId: "WorkflowRunActionRepetitions_Get", description: "Get a workflow run action repetition." },
  { method: "POST", path: `${ACT}/repetitions/{repetitionName}/listExpressionTraces`, operationId: "WorkflowRunActionRepetitions_ListExpressionTraces", description: "Lists a workflow run expression trace for a repetition." },
  { method: "GET", path: `${ACT}/repetitions/{repetitionName}/requestHistories`, operationId: "WorkflowRunActionRepetitionsRequestHistories_List", description: "List a workflow run repetition request history." },
  { method: "GET", path: `${ACT}/repetitions/{repetitionName}/requestHistories/{requestHistoryName}`, operationId: "WorkflowRunActionRepetitionsRequestHistories_Get", description: "Gets a workflow run repetition request history." },
  { method: "GET", path: `${ACT}/requestHistories`, operationId: "WorkflowRunActionRequestHistories_List", description: "List a workflow run request history." },
  { method: "GET", path: `${ACT}/requestHistories/{requestHistoryName}`, operationId: "WorkflowRunActionRequestHistories_Get", description: "Gets a workflow run request history." },
  { method: "GET", path: `${ACT}/scopeRepetitions`, operationId: "WorkflowRunActionScopedRepetitions_List", description: "List the workflow run action scoped repetitions." },
  { method: "GET", path: `${ACT}/scopeRepetitions/{repetitionName}`, operationId: "WorkflowRunActionScopedRepetitions_Get", description: "Get a workflow run action scoped repetition." },
  { method: "POST", path: `${RUN}/cancel`, operationId: "WorkflowRuns_Cancel", description: "Cancels a workflow run." },
  { method: "GET", path: `${RUN}/operations/{operationId}`, operationId: "WorkflowRunOperations_Get", description: "Gets an operation for a run." },
  { method: "GET", path: `${WF}/triggers`, operationId: "WorkflowTriggers_List", description: "Gets a list of workflow triggers." },
  { method: "GET", path: `${WF}/triggers/{triggerName}`, operationId: "WorkflowTriggers_Get", description: "Gets a workflow trigger." },
  { method: "GET", path: `${WF}/triggers/{triggerName}/histories`, operationId: "WorkflowTriggerHistories_List", description: "Gets a list of workflow trigger histories." },
  { method: "GET", path: `${WF}/triggers/{triggerName}/histories/{historyName}`, operationId: "WorkflowTriggerHistories_Get", description: "Gets a workflow trigger history." },
  { method: "POST", path: `${WF}/triggers/{triggerName}/histories/{historyName}/resubmit`, operationId: "WorkflowTriggerHistories_Resubmit", description: "Resubmits a workflow run based on the trigger history." },
  { method: "POST", path: `${WF}/triggers/{triggerName}/listCallbackUrl`, operationId: "WorkflowTriggers_ListCallbackUrl", description: "Get the callback URL for a workflow trigger." },
  { method: "POST", path: `${WF}/triggers/{triggerName}/reset`, operationId: "WorkflowTriggers_Reset", description: "Resets a workflow trigger." },
  { method: "POST", path: `${WF}/triggers/{triggerName}/run`, operationId: "WorkflowTriggers_Run", description: "Runs a workflow trigger." },
  { method: "GET", path: `${WF}/triggers/{triggerName}/schemas/json`, operationId: "WorkflowTriggers_GetSchemaJson", description: "Get the trigger schema as JSON." },
  { method: "POST", path: `${WF}/triggers/{triggerName}/setState`, operationId: "WorkflowTriggers_SetState", description: "Sets the state of a workflow trigger." },
  { method: "POST", path: `${WF}/validate`, operationId: "Workflows_ValidateWorkflow", description: "Validates the workflow." },
  { method: "GET", path: `${WF}/versions`, operationId: "WorkflowVersions_List", description: "Gets a list of workflow versions." },
  { method: "GET", path: `${WF}/versions/{versionId}`, operationId: "WorkflowVersions_Get", description: "Gets a workflow version." },
  { method: "POST", path: `${WF}/versions/{versionId}/triggers/{triggerName}/listCallbackUrl`, operationId: "WorkflowVersions_ListCallbackUrl", description: "Get the callback url for a trigger of a workflow version." },
];

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

function sanitizeName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
}

function toPathParams(input: ToolInput): Record<string, ParamValue> {
  const out: Record<string, ParamValue> = {};
  for (const [key, value] of Object.entries(input.pathParams ?? {})) {
    out[key] = value;
  }
  return out;
}

function toQuery(input: ToolInput): Record<string, ParamValue> {
  const out: Record<string, ParamValue> = {};
  for (const [key, value] of Object.entries(input.query ?? {})) {
    out[key] = value;
  }
  return out;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return OPERATIONS.map((operation) => ({
    name: sanitizeName(operation.operationId),
    description: `${operation.description} (${operation.method} ${operation.path})`,
    method: operation.method,
    path: operation.path,
    operationId: operation.operationId,
    inputSchema: TOOL_INPUT_SCHEMA,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = TOOL_INPUT_SCHEMA.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      try {
        const data = await client.call(operation.method, operation.path, toPathParams(parsed.data), {
          query: toQuery(parsed.data),
          body: parsed.data.body,
          headers: parsed.data.headers,
        });
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  }));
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
