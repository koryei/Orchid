import { z } from "zod";
import { WebRecommendationsClient, type ClientOptions } from "./client.js";

const subscriptionId = z.string().min(1).describe("Your Azure subscription ID (GUID-formatted).");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .describe("Name of the resource group to which the resource belongs.");
const hostingEnvironmentName = z.string().min(1).describe("Name of the hosting environment.");
const siteName = z.string().min(1).describe("Name of the web app.");
const ruleName = z.string().min(1).describe("Rule name.");
const environmentName = z.string().min(1).describe("Name of the hosting environment or app.");
const filter = z
  .string()
  .min(1)
  .optional()
  .describe("OData filter, e.g. $filter=channel eq 'Api' and startTime eq 2014-01-01T00:00:00Z");
const featured = z
  .boolean()
  .optional()
  .describe("True to return only the most critical recommendations; default false returns all.");
const expiredOnly = z
  .boolean()
  .optional()
  .describe("False returns all recommendations; default true returns only expired recommendations.");
const updateSeen = z
  .boolean()
  .optional()
  .describe("True to update the last-seen timestamp of the recommendation object.");
const recommendationId = z
  .string()
  .min(1)
  .optional()
  .describe("GUID of the recommendation object when querying an expired entry.");

export const RecommendationsListInput = z.object({ subscriptionId, featured, filter }).strict();

export const RecommendationsResetAllFiltersInput = z.object({ subscriptionId }).strict();

export const RecommendationsDisableForSubscriptionInput = z.object({ subscriptionId, name: ruleName }).strict();

export const HostingEnvironmentHistoryInput = z
  .object({ subscriptionId, resourceGroupName, hostingEnvironmentName, expiredOnly, filter })
  .strict();

export const HostingEnvironmentListInput = z
  .object({ subscriptionId, resourceGroupName, hostingEnvironmentName, featured, filter })
  .strict();

export const HostingEnvironmentDisableAllInput = z
  .object({ subscriptionId, resourceGroupName, hostingEnvironmentName, environmentName })
  .strict();

export const HostingEnvironmentResetAllInput = z
  .object({ subscriptionId, resourceGroupName, hostingEnvironmentName, environmentName })
  .strict();

export const HostingEnvironmentRuleDetailsInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    hostingEnvironmentName,
    name: ruleName,
    updateSeen,
    recommendationId,
  })
  .strict();

export const HostingEnvironmentDisableRuleInput = z
  .object({ subscriptionId, resourceGroupName, hostingEnvironmentName, name: ruleName, environmentName })
  .strict();

export const WebAppHistoryInput = z
  .object({ subscriptionId, resourceGroupName, siteName, expiredOnly, filter })
  .strict();

export const WebAppListInput = z
  .object({ subscriptionId, resourceGroupName, siteName, featured, filter })
  .strict();

export const WebAppDisableAllInput = z.object({ subscriptionId, resourceGroupName, siteName }).strict();

export const WebAppResetAllInput = z.object({ subscriptionId, resourceGroupName, siteName }).strict();

export const WebAppRuleDetailsInput = z
  .object({ subscriptionId, resourceGroupName, siteName, name: ruleName, updateSeen, recommendationId })
  .strict();

export const SiteDisableRuleInput = z
  .object({ subscriptionId, resourceGroupName, siteName, name: ruleName })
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

const SUB_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Web/recommendations";
const ENV_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{hostingEnvironmentName}";
const SITE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}";

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new WebRecommendationsClient(options);
  return [
    {
      name: "web_recommendations_list",
      description: "List all recommendations for a subscription.",
      method: "GET",
      path: SUB_PATH,
      operationId: "Recommendations_List",
      inputSchema: RecommendationsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RecommendationsListInput.parse(input);
        return client.listSubscriptionRecommendations(parsed);
      },
    },
    {
      name: "web_recommendations_reset_all_filters",
      description: "Reset all recommendation opt-out settings for a subscription.",
      method: "POST",
      path: `${SUB_PATH}/reset`,
      operationId: "Recommendations_ResetAllFilters",
      inputSchema: RecommendationsResetAllFiltersInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RecommendationsResetAllFiltersInput.parse(input);
        await client.resetAllFiltersForSubscription(parsed);
        return { reset: true };
      },
    },
    {
      name: "web_recommendations_disable_for_subscription",
      description: "Disable the specified rule so it will not apply to a subscription in the future.",
      method: "POST",
      path: `${SUB_PATH}/{name}/disable`,
      operationId: "Recommendations_DisableRecommendationForSubscription",
      inputSchema: RecommendationsDisableForSubscriptionInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RecommendationsDisableForSubscriptionInput.parse(input);
        await client.disableRecommendationForSubscription(parsed);
        return { disabled: true };
      },
    },
    {
      name: "web_recommendations_hosting_environment_history",
      description: "Get past recommendations for a hosting environment, optionally specified by the time range.",
      method: "GET",
      path: `${ENV_BASE}/recommendationHistory`,
      operationId: "Recommendations_ListHistoryForHostingEnvironment",
      inputSchema: HostingEnvironmentHistoryInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = HostingEnvironmentHistoryInput.parse(input);
        return client.listHistoryForHostingEnvironment(parsed);
      },
    },
    {
      name: "web_recommendations_hosting_environment_list",
      description: "Get all recommendations for a hosting environment.",
      method: "GET",
      path: `${ENV_BASE}/recommendations`,
      operationId: "Recommendations_ListRecommendedRulesForHostingEnvironment",
      inputSchema: HostingEnvironmentListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = HostingEnvironmentListInput.parse(input);
        return client.listRecommendedRulesForHostingEnvironment(parsed);
      },
    },
    {
      name: "web_recommendations_hosting_environment_disable_all",
      description: "Disable all recommendations for a hosting environment.",
      method: "POST",
      path: `${ENV_BASE}/recommendations/disable`,
      operationId: "Recommendations_DisableAllForHostingEnvironment",
      inputSchema: HostingEnvironmentDisableAllInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = HostingEnvironmentDisableAllInput.parse(input);
        await client.disableAllForHostingEnvironment(parsed);
        return { disabled: true };
      },
    },
    {
      name: "web_recommendations_hosting_environment_reset_all",
      description: "Reset all recommendation opt-out settings for a hosting environment.",
      method: "POST",
      path: `${ENV_BASE}/recommendations/reset`,
      operationId: "Recommendations_ResetAllFiltersForHostingEnvironment",
      inputSchema: HostingEnvironmentResetAllInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = HostingEnvironmentResetAllInput.parse(input);
        await client.resetAllFiltersForHostingEnvironment(parsed);
        return { reset: true };
      },
    },
    {
      name: "web_recommendations_hosting_environment_rule_details",
      description: "Get a recommendation rule for a hosting environment.",
      method: "GET",
      path: `${ENV_BASE}/recommendations/{name}`,
      operationId: "Recommendations_GetRuleDetailsByHostingEnvironment",
      inputSchema: HostingEnvironmentRuleDetailsInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = HostingEnvironmentRuleDetailsInput.parse(input);
        return client.getRuleDetailsByHostingEnvironment(parsed);
      },
    },
    {
      name: "web_recommendations_hosting_environment_disable_rule",
      description: "Disable the specific rule for a hosting environment permanently.",
      method: "POST",
      path: `${ENV_BASE}/recommendations/{name}/disable`,
      operationId: "Recommendations_DisableRecommendationForHostingEnvironment",
      inputSchema: HostingEnvironmentDisableRuleInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = HostingEnvironmentDisableRuleInput.parse(input);
        await client.disableRecommendationForHostingEnvironment(parsed);
        return { disabled: true };
      },
    },
    {
      name: "web_recommendations_web_app_history",
      description: "Get past recommendations for a web app, optionally specified by the time range.",
      method: "GET",
      path: `${SITE_BASE}/recommendationHistory`,
      operationId: "Recommendations_ListHistoryForWebApp",
      inputSchema: WebAppHistoryInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = WebAppHistoryInput.parse(input);
        return client.listHistoryForWebApp(parsed);
      },
    },
    {
      name: "web_recommendations_web_app_list",
      description: "Get all recommendations for a web app.",
      method: "GET",
      path: `${SITE_BASE}/recommendations`,
      operationId: "Recommendations_ListRecommendedRulesForWebApp",
      inputSchema: WebAppListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = WebAppListInput.parse(input);
        return client.listRecommendedRulesForWebApp(parsed);
      },
    },
    {
      name: "web_recommendations_web_app_disable_all",
      description: "Disable all recommendations for a web app.",
      method: "POST",
      path: `${SITE_BASE}/recommendations/disable`,
      operationId: "Recommendations_DisableAllForWebApp",
      inputSchema: WebAppDisableAllInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = WebAppDisableAllInput.parse(input);
        await client.disableAllForWebApp(parsed);
        return { disabled: true };
      },
    },
    {
      name: "web_recommendations_web_app_reset_all",
      description: "Reset all recommendation opt-out settings for a web app.",
      method: "POST",
      path: `${SITE_BASE}/recommendations/reset`,
      operationId: "Recommendations_ResetAllFiltersForWebApp",
      inputSchema: WebAppResetAllInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = WebAppResetAllInput.parse(input);
        await client.resetAllFiltersForWebApp(parsed);
        return { reset: true };
      },
    },
    {
      name: "web_recommendations_web_app_rule_details",
      description: "Get a recommendation rule for a web app.",
      method: "GET",
      path: `${SITE_BASE}/recommendations/{name}`,
      operationId: "Recommendations_GetRuleDetailsByWebApp",
      inputSchema: WebAppRuleDetailsInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = WebAppRuleDetailsInput.parse(input);
        return client.getRuleDetailsByWebApp(parsed);
      },
    },
    {
      name: "web_recommendations_site_disable_rule",
      description: "Disable the specific rule for a web site permanently.",
      method: "POST",
      path: `${SITE_BASE}/recommendations/{name}/disable`,
      operationId: "Recommendations_DisableRecommendationForSite",
      inputSchema: SiteDisableRuleInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SiteDisableRuleInput.parse(input);
        await client.disableRecommendationForSite(parsed);
        return { disabled: true };
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
