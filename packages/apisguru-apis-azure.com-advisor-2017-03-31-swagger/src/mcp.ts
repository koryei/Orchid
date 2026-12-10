import { z } from "zod";
import { AdvisorClient, type ClientOptions } from "./client.js";

const suppressionPropertiesSchema = z
  .object({
    suppressionId: z.string().optional().describe("The GUID of the suppression."),
    ttl: z.string().optional().describe("The duration for which the suppression is valid."),
  })
  .strict();

const suppressionContractSchema = z
  .object({
    properties: suppressionPropertiesSchema.optional().describe("The properties of the suppression."),
  })
  .strict();

const subscriptionId = z.string().min(1).describe("The Azure subscription ID.");
const resourceUri = z
  .string()
  .min(1)
  .describe(
    "The fully qualified Azure Resource Manager identifier of the resource to which the recommendation applies."
  );
const recommendationId = z.string().min(1).describe("The recommendation ID.");
const suppressionName = z.string().min(1).describe("The name of the suppression.");

export const OperationsListInput = z.object({}).strict();
export const RecommendationsGenerateInput = z.object({ subscriptionId }).strict();
export const RecommendationsGetGenerateStatusInput = z
  .object({ subscriptionId, operationId: z.string().min(1).describe("The operation ID from the Location header.") })
  .strict();
export const RecommendationsListInput = z
  .object({
    subscriptionId,
    filter: z.string().min(1).optional().describe("The filter to apply to the recommendations."),
    top: z.number().int().positive().optional().describe("The number of recommendations per page."),
    skipToken: z.string().min(1).optional().describe("The page-continuation token for a paged version of this API."),
  })
  .strict();
export const SuppressionsListInput = z.object({ subscriptionId }).strict();
export const RecommendationsGetInput = z.object({ resourceUri, recommendationId }).strict();
export const SuppressionsGetInput = z.object({ resourceUri, recommendationId, name: suppressionName }).strict();
export const SuppressionsDeleteInput = z.object({ resourceUri, recommendationId, name: suppressionName }).strict();
export const SuppressionsCreateInput = z
  .object({
    resourceUri,
    recommendationId,
    name: suppressionName,
    body: suppressionContractSchema.describe("The snoozed or dismissed attribute; for example, the snooze duration."),
  })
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
  const client = new AdvisorClient(options);
  return [
    {
      name: "advisor_operations_list",
      description: "Lists all the available Advisor REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.Advisor/operations",
      operationId: "Operations_List",
      inputSchema: OperationsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        OperationsListInput.parse(input);
        return client.listOperations();
      },
    },
    {
      name: "advisor_recommendations_generate",
      description: "Initiates the recommendation generation or computation process for a subscription.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Advisor/generateRecommendations",
      operationId: "Recommendations_Generate",
      inputSchema: RecommendationsGenerateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RecommendationsGenerateInput.parse(input);
        await client.generateRecommendations(parsed);
        return { accepted: true };
      },
    },
    {
      name: "advisor_recommendations_generate_status",
      description: "Retrieves the status of the recommendation computation or generation process.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Advisor/generateRecommendations/{operationId}",
      operationId: "Recommendations_GetGenerateStatus",
      inputSchema: RecommendationsGetGenerateStatusInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RecommendationsGetGenerateStatusInput.parse(input);
        await client.getGenerateStatus(parsed);
        return { completed: true };
      },
    },
    {
      name: "advisor_recommendations_list",
      description: "Obtains cached recommendations for a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Advisor/recommendations",
      operationId: "Recommendations_List",
      inputSchema: RecommendationsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RecommendationsListInput.parse(input);
        return client.listRecommendations(parsed);
      },
    },
    {
      name: "advisor_suppressions_list",
      description: "Retrieves the list of snoozed or dismissed suppressions for a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Advisor/suppressions",
      operationId: "Suppressions_List",
      inputSchema: SuppressionsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SuppressionsListInput.parse(input);
        return client.listSuppressions(parsed);
      },
    },
    {
      name: "advisor_recommendations_get",
      description: "Obtains details of a cached recommendation.",
      method: "GET",
      path: "/{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}",
      operationId: "Recommendations_Get",
      inputSchema: RecommendationsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RecommendationsGetInput.parse(input);
        return client.getRecommendation(parsed);
      },
    },
    {
      name: "advisor_suppressions_get",
      description: "Obtains the details of a suppression.",
      method: "GET",
      path: "/{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}/suppressions/{name}",
      operationId: "Suppressions_Get",
      inputSchema: SuppressionsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SuppressionsGetInput.parse(input);
        return client.getSuppression(parsed);
      },
    },
    {
      name: "advisor_suppressions_delete",
      description: "Enables the activation of a snoozed or dismissed recommendation.",
      method: "DELETE",
      path: "/{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}/suppressions/{name}",
      operationId: "Suppressions_Delete",
      inputSchema: SuppressionsDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SuppressionsDeleteInput.parse(input);
        await client.deleteSuppression(parsed);
        return { deleted: true };
      },
    },
    {
      name: "advisor_suppressions_create",
      description: "Enables the snoozed or dismissed attribute of a recommendation.",
      method: "PUT",
      path: "/{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}/suppressions/{name}",
      operationId: "Suppressions_Create",
      inputSchema: SuppressionsCreateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SuppressionsCreateInput.parse(input);
        return client.createSuppression(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
