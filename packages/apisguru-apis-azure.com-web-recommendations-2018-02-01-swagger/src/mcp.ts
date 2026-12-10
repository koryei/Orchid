import { z } from "zod";
import { RecommendationsClient, type ClientOptions } from "./client.js";

const subscriptionId = z.string().min(1).describe("Your Azure subscription ID (GUID-formatted).");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .describe("Name of the resource group to which the resource belongs.");
const hostingEnvironmentName = z.string().min(1).describe("Name of the hosting environment.");
const siteName = z.string().min(1).describe("Name of the web app.");
const ruleName = z.string().min(1).describe("Name of the recommendation rule.");
const environmentName = z.string().min(1).describe("Name of the hosting environment or site.");
const filter = z
  .string()
  .min(1)
  .optional()
  .describe("OData filter, e.g. $filter=channel eq 'Api' and startTime eq 2014-01-01T00:00:00Z.");
const featured = z.boolean().optional().describe("True to return only the most critical recommendations.");
const expiredOnly = z
  .boolean()
  .optional()
  .describe("False to return all recommendations; the default true returns only expired ones.");
const updateSeen = z.boolean().optional().describe("True to update the last-seen timestamp of the recommendation.");
const recommendationGuid = z
  .string()
  .min(1)
  .optional()
  .describe("The GUID of the recommendation object when querying an expired one.");

export const RecommendationsListInput = z.object({ subscriptionId, featured, filter }).strict();
export const ResetAllFiltersInput = z.object({ subscriptionId }).strict();
export const DisableRecommendationForSubscriptionInput = z.object({ subscriptionId, name: ruleName }).strict();
export const ListHistoryForHostingEnvironmentInput = z
  .object({ subscriptionId, resourceGroupName, hostingEnvironmentName, expiredOnly, filter })
  .strict();
export const ListRecommendedRulesForHostingEnvironmentInput = z
  .object({ subscriptionId, resourceGroupName, hostingEnvironmentName, featured, filter })
  .strict();
export const DisableAllForHostingEnvironmentInput = z
  .object({ subscriptionId, resourceGroupName, hostingEnvironmentName, environmentName })
  .strict();
export const ResetAllFiltersForHostingEnvironmentInput = z
  .object({ subscriptionId, resourceGroupName, hostingEnvironmentName, environmentName })
  .strict();
export const GetRuleDetailsByHostingEnvironmentInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    hostingEnvironmentName,
    name: ruleName,
    updateSeen,
    recommendationId: recommendationGuid,
  })
  .strict();
export const DisableRecommendationForHostingEnvironmentInput = z
  .object({ subscriptionId, resourceGroupName, hostingEnvironmentName, name: ruleName, environmentName })
  .strict();
export const ListHistoryForWebAppInput = z
  .object({ subscriptionId, resourceGroupName, siteName, expiredOnly, filter })
  .strict();
export const ListRecommendedRulesForWebAppInput = z
  .object({ subscriptionId, resourceGroupName, siteName, featured, filter })
  .strict();
export const DisableAllForWebAppInput = z.object({ subscriptionId, resourceGroupName, siteName }).strict();
export const ResetAllFiltersForWebAppInput = z.object({ subscriptionId, resourceGroupName, siteName }).strict();
export const GetRuleDetailsByWebAppInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    siteName,
    name: ruleName,
    updateSeen,
    recommendationId: recommendationGuid,
  })
  .strict();
export const DisableRecommendationForSiteInput = z
  .object({ subscriptionId, resourceGroupName, siteName, name: ruleName })
  .strict();

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown) => Promise<unknown>;
}

export function createTools(options: ClientOptions = {}): McpTool[] {
  const client = new RecommendationsClient(options);
  const noContent = (): Promise<unknown> => Promise.resolve({ ok: true });

  return [
    {
      name: "web_recommendations_list",
      description: "List all recommendations for a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/recommendations",
      operationId: "Recommendations_List",
      inputSchema: RecommendationsListInput,
      handler: async (input: unknown): Promise<unknown> =>
        client.list(RecommendationsListInput.parse(input)),
    },
    {
      name: "web_recommendations_reset_all_filters",
      description: "Reset all recommendation opt-out settings for a subscription.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/recommendations/reset",
      operationId: "Recommendations_ResetAllFilters",
      inputSchema: ResetAllFiltersInput,
      handler: async (input: unknown): Promise<unknown> => {
        await client.resetAllFilters(ResetAllFiltersInput.parse(input));
        return noContent();
      },
    },
    {
      name: "web_recommendations_disable_for_subscription",
      description: "Disables the specified rule so it will not apply to a subscription in the future.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/recommendations/{name}/disable",
      operationId: "Recommendations_DisableRecommendationForSubscription",
      inputSchema: DisableRecommendationForSubscriptionInput,
      handler: async (input: unknown): Promise<unknown> => {
        await client.disableRecommendationForSubscription(DisableRecommendationForSubscriptionInput.parse(input));
        return noContent();
      },
    },
    {
      name: "web_recommendations_history_for_hosting_environment",
      description: "Get past recommendations for a hosting environment, optionally specified by the time range.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{hostingEnvironmentName}/recommendationHistory",
      operationId: "Recommendations_ListHistoryForHostingEnvironment",
      inputSchema: ListHistoryForHostingEnvironmentInput,
      handler: async (input: unknown): Promise<unknown> =>
        client.listHistoryForHostingEnvironment(ListHistoryForHostingEnvironmentInput.parse(input)),
    },
    {
      name: "web_recommendations_rules_for_hosting_environment",
      description: "Get all recommendations for a hosting environment.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{hostingEnvironmentName}/recommendations",
      operationId: "Recommendations_ListRecommendedRulesForHostingEnvironment",
      inputSchema: ListRecommendedRulesForHostingEnvironmentInput,
      handler: async (input: unknown): Promise<unknown> =>
        client.listRecommendedRulesForHostingEnvironment(ListRecommendedRulesForHostingEnvironmentInput.parse(input)),
    },
    {
      name: "web_recommendations_disable_all_for_hosting_environment",
      description: "Disable all recommendations for a hosting environment.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{hostingEnvironmentName}/recommendations/disable",
      operationId: "Recommendations_DisableAllForHostingEnvironment",
      inputSchema: DisableAllForHostingEnvironmentInput,
      handler: async (input: unknown): Promise<unknown> => {
        await client.disableAllForHostingEnvironment(DisableAllForHostingEnvironmentInput.parse(input));
        return noContent();
      },
    },
    {
      name: "web_recommendations_reset_all_filters_for_hosting_environment",
      description: "Reset all recommendation opt-out settings for a hosting environment.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{hostingEnvironmentName}/recommendations/reset",
      operationId: "Recommendations_ResetAllFiltersForHostingEnvironment",
      inputSchema: ResetAllFiltersForHostingEnvironmentInput,
      handler: async (input: unknown): Promise<unknown> => {
        await client.resetAllFiltersForHostingEnvironment(ResetAllFiltersForHostingEnvironmentInput.parse(input));
        return noContent();
      },
    },
    {
      name: "web_recommendations_rule_details_for_hosting_environment",
      description: "Get a recommendation rule for a hosting environment.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{hostingEnvironmentName}/recommendations/{name}",
      operationId: "Recommendations_GetRuleDetailsByHostingEnvironment",
      inputSchema: GetRuleDetailsByHostingEnvironmentInput,
      handler: async (input: unknown): Promise<unknown> =>
        client.getRuleDetailsByHostingEnvironment(GetRuleDetailsByHostingEnvironmentInput.parse(input)),
    },
    {
      name: "web_recommendations_disable_for_hosting_environment",
      description: "Disables the specific rule for a hosting environment permanently.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{hostingEnvironmentName}/recommendations/{name}/disable",
      operationId: "Recommendations_DisableRecommendationForHostingEnvironment",
      inputSchema: DisableRecommendationForHostingEnvironmentInput,
      handler: async (input: unknown): Promise<unknown> => {
        await client.disableRecommendationForHostingEnvironment(
          DisableRecommendationForHostingEnvironmentInput.parse(input)
        );
        return noContent();
      },
    },
    {
      name: "web_recommendations_history_for_web_app",
      description: "Get past recommendations for a web app, optionally specified by the time range.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/recommendationHistory",
      operationId: "Recommendations_ListHistoryForWebApp",
      inputSchema: ListHistoryForWebAppInput,
      handler: async (input: unknown): Promise<unknown> =>
        client.listHistoryForWebApp(ListHistoryForWebAppInput.parse(input)),
    },
    {
      name: "web_recommendations_rules_for_web_app",
      description: "Get all recommendations for a web app.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/recommendations",
      operationId: "Recommendations_ListRecommendedRulesForWebApp",
      inputSchema: ListRecommendedRulesForWebAppInput,
      handler: async (input: unknown): Promise<unknown> =>
        client.listRecommendedRulesForWebApp(ListRecommendedRulesForWebAppInput.parse(input)),
    },
    {
      name: "web_recommendations_disable_all_for_web_app",
      description: "Disable all recommendations for a web app.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/recommendations/disable",
      operationId: "Recommendations_DisableAllForWebApp",
      inputSchema: DisableAllForWebAppInput,
      handler: async (input: unknown): Promise<unknown> => {
        await client.disableAllForWebApp(DisableAllForWebAppInput.parse(input));
        return noContent();
      },
    },
    {
      name: "web_recommendations_reset_all_filters_for_web_app",
      description: "Reset all recommendation opt-out settings for a web app.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/recommendations/reset",
      operationId: "Recommendations_ResetAllFiltersForWebApp",
      inputSchema: ResetAllFiltersForWebAppInput,
      handler: async (input: unknown): Promise<unknown> => {
        await client.resetAllFiltersForWebApp(ResetAllFiltersForWebAppInput.parse(input));
        return noContent();
      },
    },
    {
      name: "web_recommendations_rule_details_for_web_app",
      description: "Get a recommendation rule for a web app.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/recommendations/{name}",
      operationId: "Recommendations_GetRuleDetailsByWebApp",
      inputSchema: GetRuleDetailsByWebAppInput,
      handler: async (input: unknown): Promise<unknown> =>
        client.getRuleDetailsByWebApp(GetRuleDetailsByWebAppInput.parse(input)),
    },
    {
      name: "web_recommendations_disable_for_site",
      description: "Disables the specific rule for a web site permanently.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/recommendations/{name}/disable",
      operationId: "Recommendations_DisableRecommendationForSite",
      inputSchema: DisableRecommendationForSiteInput,
      handler: async (input: unknown): Promise<unknown> => {
        await client.disableRecommendationForSite(DisableRecommendationForSiteInput.parse(input));
        return noContent();
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool[] = createTools();

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
