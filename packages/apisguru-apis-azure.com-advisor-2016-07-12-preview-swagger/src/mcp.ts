import { z } from "zod";
import {
  AdvisorClient,
  ApiError,
  type GenerateRecommendationsResult,
  type GenerateRecommendationsStatus,
  type OperationEntityListResult,
  type ResourceRecommendationBase,
  type ResourceRecommendationBaseListResult,
  type SuppressionContract,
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

/** Semantic MCP server exposing every operation of the Azure Advisor API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-advisor-2016-07-12-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceUriSchema = z
  .string()
  .min(1)
  .describe("Fully qualified Azure Resource Manager identifier of the resource.");
const recommendationIdSchema = z.string().min(1).describe("The recommendation ID.");
const suppressionNameSchema = z.string().min(1).describe("The name of the suppression.");

const suppressionContractSchema: z.ZodType<SuppressionContract> = z
  .object({
    id: z.string().optional().describe("The resource ID."),
    location: z.string().optional().describe("The location of the resource."),
    name: z.string().optional().describe("The name of the resource."),
    tags: z
      .record(z.string())
      .optional()
      .describe("The tags of the resource."),
    type: z.string().optional().describe("The type of the resource."),
    suppressionId: z.string().optional().describe("The GUID of the suppression."),
    ttl: z.string().optional().describe("The duration for which the suppression is valid."),
  })
  .strict();

const listOperationsSchema = z.object({}).strict();

const generateRecommendationsSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const generateStatusSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    operationId: z.string().min(1).describe("The operation ID from the Location header."),
  })
  .strict();

const listRecommendationsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    filter: z.string().optional().describe("The filter to apply to the recommendations."),
    top: z
      .number()
      .int()
      .positive()
      .optional()
      .describe("The number of recommendations per page."),
    skipToken: z.string().optional().describe("The page-continuation token."),
  })
  .strict();

const listSuppressionsSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const getRecommendationSchema = z
  .object({
    resourceUri: resourceUriSchema,
    recommendationId: recommendationIdSchema,
  })
  .strict();

const suppressionKeySchema = z
  .object({
    resourceUri: resourceUriSchema,
    recommendationId: recommendationIdSchema,
    name: suppressionNameSchema,
  })
  .strict();

const createSuppressionSchema = z
  .object({
    resourceUri: resourceUriSchema,
    recommendationId: recommendationIdSchema,
    name: suppressionNameSchema,
    body: suppressionContractSchema.describe("The snoozed or dismissed attribute."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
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
export function createMcpTools(client: AdvisorClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all the available Advisor REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.Advisor/operations",
      operationId: "Operations_List",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(
          listOperationsSchema,
          input,
          async (): Promise<OperationEntityListResult> => client.listOperations()
        ),
    },
    {
      name: "recommendations_generate",
      description:
        "Initiates the asynchronous recommendation generation process for a subscription.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Advisor/generateRecommendations",
      operationId: "Recommendations_Generate",
      inputSchema: generateRecommendationsSchema,
      handler: (input) =>
        run(
          generateRecommendationsSchema,
          input,
          async (parsed): Promise<GenerateRecommendationsResult> =>
            client.generateRecommendations(parsed.subscriptionId)
        ),
    },
    {
      name: "recommendations_get_generate_status",
      description: "Retrieves the status of the recommendation computation or generation process.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Advisor/generateRecommendations/{operationId}",
      operationId: "Recommendations_GetGenerateRecommendationsStatus",
      inputSchema: generateStatusSchema,
      handler: (input) =>
        run(
          generateStatusSchema,
          input,
          async (parsed): Promise<GenerateRecommendationsStatus> =>
            client.getGenerateRecommendationsStatus(parsed.subscriptionId, parsed.operationId)
        ),
    },
    {
      name: "recommendations_list",
      description: "Obtains cached recommendations for a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Advisor/recommendations",
      operationId: "Recommendations_List",
      inputSchema: listRecommendationsSchema,
      handler: (input) =>
        run(
          listRecommendationsSchema,
          input,
          async (parsed): Promise<ResourceRecommendationBaseListResult> =>
            client.listRecommendations(parsed.subscriptionId, {
              filter: parsed.filter,
              top: parsed.top,
              skipToken: parsed.skipToken,
            })
        ),
    },
    {
      name: "suppressions_list",
      description: "Retrieves the list of snoozed or dismissed suppressions for a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Advisor/suppressions",
      operationId: "Suppressions_List",
      inputSchema: listSuppressionsSchema,
      handler: (input) =>
        run(
          listSuppressionsSchema,
          input,
          async (parsed): Promise<readonly SuppressionContract[]> =>
            client.listSuppressions(parsed.subscriptionId)
        ),
    },
    {
      name: "recommendations_get",
      description: "Obtains details of a cached recommendation.",
      method: "GET",
      path: "/{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}",
      operationId: "Recommendations_Get",
      inputSchema: getRecommendationSchema,
      handler: (input) =>
        run(
          getRecommendationSchema,
          input,
          async (parsed): Promise<ResourceRecommendationBase> =>
            client.getRecommendation(parsed.resourceUri, parsed.recommendationId)
        ),
    },
    {
      name: "suppressions_delete",
      description: "Activates a snoozed or dismissed recommendation by deleting its suppression.",
      method: "DELETE",
      path: "/{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}/suppressions/{name}",
      operationId: "Suppressions_Delete",
      inputSchema: suppressionKeySchema,
      handler: (input) =>
        run(suppressionKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteSuppression(parsed.resourceUri, parsed.recommendationId, parsed.name);
          return null;
        }),
    },
    {
      name: "suppressions_get",
      description: "Obtains the details of a suppression.",
      method: "GET",
      path: "/{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}/suppressions/{name}",
      operationId: "Suppressions_Get",
      inputSchema: suppressionKeySchema,
      handler: (input) =>
        run(
          suppressionKeySchema,
          input,
          async (parsed): Promise<SuppressionContract> =>
            client.getSuppression(parsed.resourceUri, parsed.recommendationId, parsed.name)
        ),
    },
    {
      name: "suppressions_create",
      description: "Enables the snoozed or dismissed attribute of a recommendation.",
      method: "PUT",
      path: "/{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}/suppressions/{name}",
      operationId: "Suppressions_Create",
      inputSchema: createSuppressionSchema,
      handler: (input) =>
        run(
          createSuppressionSchema,
          input,
          async (parsed): Promise<SuppressionContract> =>
            client.createSuppression(
              parsed.resourceUri,
              parsed.recommendationId,
              parsed.name,
              parsed.body
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AdvisorClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AdvisorClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AdvisorClient());
