import { z } from "zod";
import { MySQLPerformanceRecommendationsClient, type ClientOptions } from "./client.js";

const subscriptionId = z.string().min(1).describe("The ID of the target subscription.");
const locationName = z.string().min(1).describe("The name of the location.");
const operationId = z.string().min(1).describe("The operation identifier.");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/)
  .describe("The name of the resource group. The name is case insensitive.");
const serverName = z.string().min(1).describe("The name of the server.");
const advisorName = z.string().min(1).describe("The advisor name for recommendation action.");
const recommendedActionName = z.string().min(1).describe("The recommended action name.");

export const RecommendedActionSessionsOperationStatusGetInput = z
  .object({ subscriptionId, locationName, operationId })
  .strict();

export const RecommendedActionSessionsResultListInput = z
  .object({ subscriptionId, locationName, operationId })
  .strict();

export const AdvisorsListByServerInput = z.object({ subscriptionId, resourceGroupName, serverName }).strict();

export const AdvisorsGetInput = z
  .object({ subscriptionId, resourceGroupName, serverName, advisorName })
  .strict();

export const CreateRecommendedActionSessionInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    serverName,
    advisorName,
    databaseName: z.string().min(1).describe("The name of the database."),
  })
  .strict();

export const RecommendedActionsListByServerInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    serverName,
    advisorName,
    sessionId: z
      .string()
      .min(1)
      .optional()
      .describe("The recommendation action session identifier."),
  })
  .strict();

export const RecommendedActionsGetInput = z
  .object({ subscriptionId, resourceGroupName, serverName, advisorName, recommendedActionName })
  .strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new MySQLPerformanceRecommendationsClient(options);
  return [
    {
      name: "mysql_perf_recommendations_session_operation_status_get",
      description: "Recommendation action session operation status.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/locations/{locationName}/recommendedActionSessionsAzureAsyncOperation/{operationId}",
      operationId: "LocationBasedRecommendedActionSessionsOperationStatus_Get",
      inputSchema: RecommendedActionSessionsOperationStatusGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RecommendedActionSessionsOperationStatusGetInput.parse(input);
        return client.getRecommendedActionSessionsOperationStatus(parsed);
      },
    },
    {
      name: "mysql_perf_recommendations_session_result_list",
      description: "Recommendation action session operation result.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/locations/{locationName}/recommendedActionSessionsOperationResults/{operationId}",
      operationId: "LocationBasedRecommendedActionSessionsResult_List",
      inputSchema: RecommendedActionSessionsResultListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RecommendedActionSessionsResultListInput.parse(input);
        return client.listRecommendedActionSessionsResults(parsed);
      },
    },
    {
      name: "mysql_perf_recommendations_advisors_list_by_server",
      description: "List recommendation action advisors for a server.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/advisors",
      operationId: "Advisors_ListByServer",
      inputSchema: AdvisorsListByServerInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = AdvisorsListByServerInput.parse(input);
        return client.listAdvisorsByServer(parsed);
      },
    },
    {
      name: "mysql_perf_recommendations_advisors_get",
      description: "Get a recommendation action advisor.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/advisors/{advisorName}",
      operationId: "Advisors_Get",
      inputSchema: AdvisorsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = AdvisorsGetInput.parse(input);
        return client.getAdvisor(parsed);
      },
    },
    {
      name: "mysql_perf_recommendations_create_action_session",
      description: "Create a recommendation action session for the advisor.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/advisors/{advisorName}/createRecommendedActionSession",
      operationId: "CreateRecommendedActionSession",
      inputSchema: CreateRecommendedActionSessionInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = CreateRecommendedActionSessionInput.parse(input);
        await client.createRecommendedActionSession(parsed);
        return { accepted: true };
      },
    },
    {
      name: "mysql_perf_recommendations_actions_list_by_server",
      description: "Retrieve recommended actions from the advisor.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/advisors/{advisorName}/recommendedActions",
      operationId: "RecommendedActions_ListByServer",
      inputSchema: RecommendedActionsListByServerInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RecommendedActionsListByServerInput.parse(input);
        return client.listRecommendedActionsByServer(parsed);
      },
    },
    {
      name: "mysql_perf_recommendations_actions_get",
      description: "Retrieve a recommended action from the advisor.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/advisors/{advisorName}/recommendedActions/{recommendedActionName}",
      operationId: "RecommendedActions_Get",
      inputSchema: RecommendedActionsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RecommendedActionsGetInput.parse(input);
        return client.getRecommendedAction(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
