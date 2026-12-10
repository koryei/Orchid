import { z } from "zod";
import { IoTSecurityAnalyticsClient, SDK_ENDPOINTS, type ClientOptions } from "./client.js";

const subscriptionId = z
  .string()
  .regex(
    /^[0-9A-Fa-f]{8}-([0-9A-Fa-f]{4}-){3}[0-9A-Fa-f]{12}$/,
    "Must be a GUID-shaped Azure subscription ID."
  )
  .describe("Azure subscription ID.");

const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/, "Only letters, digits, '-', '_', '.', '(' and ')' are allowed.")
  .describe("The name of the resource group within the user's subscription. The name is case insensitive.");

const solutionName = z.string().min(1).describe("The name of the IoT Security solution.");

const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("API version for the operation. Defaults to 2019-08-01 when omitted.");

const top = z.number().int().nonnegative().optional().describe("Number of results to retrieve.");

const aggregatedAlertName = z.string().min(1).describe("Identifier of the aggregated alert.");

const aggregatedRecommendationName = z
  .string()
  .min(1)
  .describe("Name of the recommendation aggregated for this query.");

const scopeShape = { subscriptionId, resourceGroupName, solutionName };

export const AnalyticsListInput = z.object({ ...scopeShape, apiVersion }).strict();
export const AnalyticsGetInput = z.object({ ...scopeShape, apiVersion }).strict();
export const AggregatedAlertsListInput = z.object({ ...scopeShape, top, apiVersion }).strict();
export const AggregatedAlertsGetInput = z.object({ ...scopeShape, aggregatedAlertName, apiVersion }).strict();
export const AggregatedAlertsDismissInput = z.object({ ...scopeShape, aggregatedAlertName, apiVersion }).strict();
export const AggregatedRecommendationsListInput = z.object({ ...scopeShape, top, apiVersion }).strict();
export const AggregatedRecommendationsGetInput = z
  .object({ ...scopeShape, aggregatedRecommendationName, apiVersion })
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

interface EndpointRef {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

function endpointOf(operationId: string): EndpointRef {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operationId: ${operationId}`);
  }
  return { method: found.method, path: found.path, operationId: found.operationId };
}

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new IoTSecurityAnalyticsClient(options);
  return [
    {
      name: "iot_security_analytics_list",
      description: "Gets IoT security analytics metrics for the solution in an array.",
      ...endpointOf("IotSecuritySolutionAnalytics_List"),
      inputSchema: AnalyticsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = AnalyticsListInput.parse(input);
        return client.listAnalyticsModels(parsed);
      },
    },
    {
      name: "iot_security_analytics_get",
      description: "Gets IoT Security Analytics metrics for the default analytics model.",
      ...endpointOf("IotSecuritySolutionAnalytics_Get"),
      inputSchema: AnalyticsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = AnalyticsGetInput.parse(input);
        return client.getAnalyticsModel(parsed);
      },
    },
    {
      name: "iot_security_aggregated_alerts_list",
      description: "Gets the aggregated alert list of the IoT Security solution.",
      ...endpointOf("IotSecuritySolutionsAnalyticsAggregatedAlert_List"),
      inputSchema: AggregatedAlertsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = AggregatedAlertsListInput.parse(input);
        return client.listAggregatedAlerts(parsed);
      },
    },
    {
      name: "iot_security_aggregated_alerts_get",
      description: "Gets a single aggregated alert, aggregated by alert name.",
      ...endpointOf("IotSecuritySolutionsAnalyticsAggregatedAlert_Get"),
      inputSchema: AggregatedAlertsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = AggregatedAlertsGetInput.parse(input);
        return client.getAggregatedAlert(parsed);
      },
    },
    {
      name: "iot_security_aggregated_alerts_dismiss",
      description: "Dismisses an aggregated IoT Security Solution alert.",
      ...endpointOf("IotSecuritySolutionsAnalyticsAggregatedAlert_Dismiss"),
      inputSchema: AggregatedAlertsDismissInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = AggregatedAlertsDismissInput.parse(input);
        await client.dismissAggregatedAlert(parsed);
        return { dismissed: true };
      },
    },
    {
      name: "iot_security_aggregated_recommendations_list",
      description: "Gets the list of aggregated security analytics recommendations of the IoT Security solution.",
      ...endpointOf("IotSecuritySolutionsAnalyticsRecommendation_List"),
      inputSchema: AggregatedRecommendationsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = AggregatedRecommendationsListInput.parse(input);
        return client.listAggregatedRecommendations(parsed);
      },
    },
    {
      name: "iot_security_aggregated_recommendations_get",
      description: "Gets the aggregated security analytics recommendation, aggregated by recommendation name.",
      ...endpointOf("IotSecuritySolutionsAnalyticsRecommendation_Get"),
      inputSchema: AggregatedRecommendationsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = AggregatedRecommendationsGetInput.parse(input);
        return client.getAggregatedRecommendation(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
