import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AggregatedAlert,
  type AggregatedAlertList,
  type AggregatedRecommendation,
  type AggregatedRecommendationList,
  type ClientOptions,
  type SolutionAnalyticsModel,
  type SolutionAnalyticsModelList,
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

/** Semantic MCP server exposing every operation of the Analytics API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-security-iotsecuritysolutionanalytics-2017-08-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const ANALTICS_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}/analyticsModels";

const subscriptionId = z
  .string()
  .min(1)
  .describe("Azure subscription ID (GUID), e.g. 20ff7fc3-e762-44dd-bd96-b71116dcdc23");
const resourceGroupName = z
  .string()
  .min(1)
  .describe("Resource group name within the subscription (case insensitive)");
const solutionName = z
  .string()
  .min(1)
  .describe("The IoT security solution manager name, e.g. default");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("API version override, defaults to 2017-08-01-preview");
const top = z
  .number()
  .int()
  .min(0)
  .optional()
  .describe("Maximum number of results to retrieve ($top)");

const scopeShape = {
  subscriptionId,
  resourceGroupName,
  solutionName,
  apiVersion,
};

const scopeSchema = z.object(scopeShape).strict();
const listSchema = z.object({ ...scopeShape, top }).strict();
const alertSchema = z
  .object({ ...scopeShape, aggregatedAlertName: z.string().min(1).describe("Identifier of the aggregated alert") })
  .strict();
const recommendationSchema = z
  .object({
    ...scopeShape,
    aggregatedRecommendationName: z
      .string()
      .min(1)
      .describe("Identifier of the aggregated recommendation"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
  }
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
      name: "iot_security_solutions_analytics_get_all",
      description:
        "Get the security analytics of every analytics model of an IoT security solution (GET analyticsModels).",
      method: "GET",
      path: ANALTICS_ROOT,
      operationId: "IoTSecuritySolutionsAnalytics_GetAll",
      inputSchema: scopeSchema,
      handler: (input) =>
        run(scopeSchema, input, async (parsed): Promise<SolutionAnalyticsModelList> =>
          client.getAllAnalyticsModels(parsed)
        ),
    },
    {
      name: "iot_security_solutions_analytics_get_default",
      description:
        "Get the default security analytics model of an IoT security solution (GET analyticsModels/default).",
      method: "GET",
      path: `${ANALTICS_ROOT}/default`,
      operationId: "IoTSecuritySolutionsAnalytics_GetDefault",
      inputSchema: scopeSchema,
      handler: (input) =>
        run(scopeSchema, input, async (parsed): Promise<SolutionAnalyticsModel> =>
          client.getDefaultAnalyticsModel(parsed)
        ),
    },
    {
      name: "iot_security_solutions_analytics_aggregated_alerts_list",
      description:
        "List the aggregated alerts of the default analytics model (GET aggregatedAlerts).",
      method: "GET",
      path: `${ANALTICS_ROOT}/default/aggregatedAlerts`,
      operationId: "IoTSecuritySolutionsAnalyticsAggregatedAlerts_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<AggregatedAlertList> =>
          client.listAggregatedAlerts(parsed)
        ),
    },
    {
      name: "iot_security_solutions_analytics_aggregated_alert_get",
      description:
        "Get one aggregated alert of the default analytics model (GET aggregatedAlerts/{aggregatedAlertName}).",
      method: "GET",
      path: `${ANALTICS_ROOT}/default/aggregatedAlerts/{aggregatedAlertName}`,
      operationId: "IoTSecuritySolutionsAnalyticsAggregatedAlert_Get",
      inputSchema: alertSchema,
      handler: (input) =>
        run(alertSchema, input, async (parsed): Promise<AggregatedAlert> =>
          client.getAggregatedAlert(parsed)
        ),
    },
    {
      name: "iot_security_solutions_analytics_aggregated_alert_dismiss",
      description:
        "Dismiss one aggregated alert of the default analytics model (POST aggregatedAlerts/{aggregatedAlertName}/dismiss).",
      method: "POST",
      path: `${ANALTICS_ROOT}/default/aggregatedAlerts/{aggregatedAlertName}/dismiss`,
      operationId: "IoTSecuritySolutionsAnalyticsAggregatedAlert_Dismiss",
      inputSchema: alertSchema,
      handler: (input) =>
        run(alertSchema, input, async (parsed): Promise<{ dismissed: boolean }> => {
          await client.dismissAggregatedAlert(parsed);
          return { dismissed: true };
        }),
    },
    {
      name: "iot_security_solutions_analytics_recommendations_list",
      description:
        "List the aggregated recommendations of the default analytics model (GET aggregatedRecommendations).",
      method: "GET",
      path: `${ANALTICS_ROOT}/default/aggregatedRecommendations`,
      operationId: "IoTSecuritySolutionsAnalyticsRecommendations_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<AggregatedRecommendationList> =>
          client.listAggregatedRecommendations(parsed)
        ),
    },
    {
      name: "iot_security_solutions_analytics_recommendation_get",
      description:
        "Get one aggregated recommendation of the default analytics model (GET aggregatedRecommendations/{aggregatedRecommendationName}).",
      method: "GET",
      path: `${ANALTICS_ROOT}/default/aggregatedRecommendations/{aggregatedRecommendationName}`,
      operationId: "IoTSecuritySolutionsAnalyticsRecommendation_Get",
      inputSchema: recommendationSchema,
      handler: (input) =>
        run(recommendationSchema, input, async (parsed): Promise<AggregatedRecommendation> =>
          client.getAggregatedRecommendation(parsed)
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
