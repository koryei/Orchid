import { z } from "zod";
import {
  ApiError,
  WebRecommendationsClient,
  type RecommendationCollection,
  type RecommendationRule,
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

/** Semantic MCP server exposing every operation of the Azure Web Recommendations API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-web-recommendations-2016-03-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("Your Azure subscription ID.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .describe("Name of the resource group to which the resource belongs.");
const siteNameSchema = z.string().min(1).describe("Name of the app.");
const ruleNameSchema = z.string().min(1).describe("Rule name.");
const filterSchema = z
  .string()
  .optional()
  .describe("OData filter, e.g. $filter=channels eq 'Api' or channel eq 'Notification'.");

const subscriptionOnlySchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const subscriptionAndNameSchema = z
  .object({ subscriptionId: subscriptionIdSchema, name: ruleNameSchema })
  .strict();

const webAppSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    siteName: siteNameSchema,
  })
  .strict();

const listForWebAppSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    siteName: siteNameSchema,
    featured: z
      .boolean()
      .optional()
      .describe("Set to true to return only the most critical recommendations."),
    filter: filterSchema,
  })
  .strict();

const historyForWebAppSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    siteName: siteNameSchema,
    filter: filterSchema,
  })
  .strict();

const ruleDetailsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    siteName: siteNameSchema,
    name: ruleNameSchema,
    updateSeen: z
      .boolean()
      .optional()
      .describe("Set to true to update the last-seen timestamp of the recommendation object."),
    recommendationId: z
      .string()
      .optional()
      .describe("The GUID of the recommendation object when querying an expired one."),
  })
  .strict();

const siteRuleSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    siteName: siteNameSchema,
    name: ruleNameSchema,
  })
  .strict();

const listForSubscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    featured: z
      .boolean()
      .optional()
      .describe("Set to true to return only the most critical recommendations."),
    filter: filterSchema,
  })
  .strict();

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
export function createMcpTools(client: WebRecommendationsClient): readonly McpTool[] {
  return [
    {
      name: "recommendations_list",
      description: "List all recommendations for a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/recommendations",
      operationId: "Recommendations_List",
      inputSchema: listForSubscriptionSchema,
      handler: (input) =>
        run(
          listForSubscriptionSchema,
          input,
          async (parsed): Promise<RecommendationCollection> =>
            client.listRecommendations(parsed.subscriptionId, {
              featured: parsed.featured,
              filter: parsed.filter,
            })
        ),
    },
    {
      name: "recommendations_reset_all_filters",
      description: "Reset all recommendation opt-out settings for a subscription.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/recommendations/reset",
      operationId: "Recommendations_ResetAllFilters",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<null> => {
          await client.resetAllFilters(parsed.subscriptionId);
          return null;
        }),
    },
    {
      name: "recommendations_disable_for_subscription",
      description:
        "Disables the specified rule so it will not apply to a subscription in the future.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/recommendations/{name}/disable",
      operationId: "Recommendations_DisableRecommendationForSubscription",
      inputSchema: subscriptionAndNameSchema,
      handler: (input) =>
        run(subscriptionAndNameSchema, input, async (parsed): Promise<null> => {
          await client.disableRecommendationForSubscription(parsed.subscriptionId, parsed.name);
          return null;
        }),
    },
    {
      name: "recommendations_list_history_for_web_app",
      description: "Get past recommendations for an app, optionally specified by the time range.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/recommendationHistory",
      operationId: "Recommendations_ListHistoryForWebApp",
      inputSchema: historyForWebAppSchema,
      handler: (input) =>
        run(
          historyForWebAppSchema,
          input,
          async (parsed): Promise<RecommendationCollection> =>
            client.listHistoryForWebApp(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.siteName,
              { filter: parsed.filter }
            )
        ),
    },
    {
      name: "recommendations_list_recommended_rules_for_web_app",
      description: "Get all recommendations for an app.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/recommendations",
      operationId: "Recommendations_ListRecommendedRulesForWebApp",
      inputSchema: listForWebAppSchema,
      handler: (input) =>
        run(
          listForWebAppSchema,
          input,
          async (parsed): Promise<RecommendationCollection> =>
            client.listRecommendedRulesForWebApp(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.siteName,
              { featured: parsed.featured, filter: parsed.filter }
            )
        ),
    },
    {
      name: "recommendations_disable_all_for_web_app",
      description: "Disable all recommendations for an app.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/recommendations/disable",
      operationId: "Recommendations_DisableAllForWebApp",
      inputSchema: webAppSchema,
      handler: (input) =>
        run(webAppSchema, input, async (parsed): Promise<null> => {
          await client.disableAllForWebApp(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.siteName
          );
          return null;
        }),
    },
    {
      name: "recommendations_reset_all_filters_for_web_app",
      description: "Reset all recommendation opt-out settings for an app.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/recommendations/reset",
      operationId: "Recommendations_ResetAllFiltersForWebApp",
      inputSchema: webAppSchema,
      handler: (input) =>
        run(webAppSchema, input, async (parsed): Promise<null> => {
          await client.resetAllFiltersForWebApp(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.siteName
          );
          return null;
        }),
    },
    {
      name: "recommendations_get_rule_details_by_web_app",
      description: "Get a recommendation rule for an app.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/recommendations/{name}",
      operationId: "Recommendations_GetRuleDetailsByWebApp",
      inputSchema: ruleDetailsSchema,
      handler: (input) =>
        run(
          ruleDetailsSchema,
          input,
          async (parsed): Promise<RecommendationRule> =>
            client.getRuleDetailsByWebApp(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.siteName,
              parsed.name,
              { updateSeen: parsed.updateSeen, recommendationId: parsed.recommendationId }
            )
        ),
    },
    {
      name: "recommendations_disable_for_site",
      description: "Disables the specific rule for a web site permanently.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/recommendations/{name}/disable",
      operationId: "Recommendations_DisableRecommendationForSite",
      inputSchema: siteRuleSchema,
      handler: (input) =>
        run(siteRuleSchema, input, async (parsed): Promise<null> => {
          await client.disableRecommendationForSite(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.siteName,
            parsed.name
          );
          return null;
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: WebRecommendationsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new WebRecommendationsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new WebRecommendationsClient());
