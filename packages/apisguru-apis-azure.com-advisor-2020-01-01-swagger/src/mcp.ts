import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ConfigData,
  type ConfigurationListResult,
  type MetadataEntity,
  type MetadataEntityListResult,
  type OperationEntityListResult,
  type ResourceRecommendationBase,
  type ResourceRecommendationBaseListResult,
  type SuppressionContract,
  type SuppressionContractListResult,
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

const SERVER_NAME = "apisguru-apis-azure.com-advisor-2020-01-01-swagger";
const SERVER_VERSION = "2020-01-01";

const subscriptionId = z.string().min(1).optional().describe("Azure subscription id (defaults to the client one)");
const resourceUri = z
  .string()
  .min(1)
  .describe("Fully qualified ARM resource identifier, e.g. /subscriptions/{id}/resourceGroups/{rg}");
const recommendationId = z.string().min(1).describe("The recommendation id");
const suppressionName = z.string().min(1).describe("The suppression name");
const configurationName = z.string().min(1).describe("Advisor configuration name, must be 'default'");
const resourceGroup = z.string().min(1).describe("The Azure resource group name");
const configData = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        digests: z
          .array(
            z
              .object({
                actionGroupResourceId: z.string().optional(),
                categories: z.array(z.string()).optional(),
                frequency: z.number().int().optional(),
                language: z.string().optional(),
                name: z.string().optional(),
                state: z.string().optional(),
              })
              .strict()
          )
          .optional(),
        exclude: z.boolean().optional(),
        lowCpuThreshold: z.enum(["5", "10", "15", "20"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();
const suppressionContract = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        suppressionId: z.string().optional(),
        ttl: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const metadataListSchema = z.object({}).strict();
const metadataGetSchema = z.object({ name: z.string().min(1).describe("Name of metadata entity") }).strict();
const operationsListSchema = z.object({}).strict();
const configurationsBySubscriptionSchema = z.object({ subscriptionId }).strict();
const configurationInSubscriptionSchema = z.object({ subscriptionId, configurationName, body: configData }).strict();
const generateRecommendationsSchema = z.object({ subscriptionId }).strict();
const generateStatusSchema = z.object({ subscriptionId, operationId: z.string().min(1) }).strict();
const recommendationsListSchema = z
  .object({
    subscriptionId,
    filter: z.string().optional().describe("OData filter applied to the recommendations"),
    top: z.number().int().positive().optional().describe("Number of recommendations per page"),
    skipToken: z.string().optional().describe("Page continuation token"),
  })
  .strict();
const suppressionsListSchema = z
  .object({
    subscriptionId,
    top: z.number().int().positive().optional().describe("Number of suppressions per page"),
    skipToken: z.string().optional().describe("Page continuation token"),
  })
  .strict();
const configurationsByResourceGroupSchema = z.object({ subscriptionId, resourceGroup }).strict();
const configurationInResourceGroupSchema = z
  .object({ subscriptionId, resourceGroup, configurationName, body: configData })
  .strict();
const recommendationGetSchema = z.object({ resourceUri, recommendationId }).strict();
const suppressionKeySchema = z.object({ resourceUri, recommendationId, name: suppressionName }).strict();
const suppressionCreateSchema = z
  .object({ resourceUri, recommendationId, name: suppressionName, body: suppressionContract })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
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
      name: "recommendation_metadata_list",
      description: "List the Advisor metadata entities from GET /providers/Microsoft.Advisor/metadata.",
      method: "GET",
      path: "/providers/Microsoft.Advisor/metadata",
      operationId: "RecommendationMetadata_List",
      inputSchema: metadataListSchema,
      handler: (input) =>
        run(metadataListSchema, input, async (): Promise<MetadataEntityListResult> => client.listMetadata()),
    },
    {
      name: "recommendation_metadata_get",
      description: "Get a single Advisor metadata entity by name from GET /providers/Microsoft.Advisor/metadata/{name}.",
      method: "GET",
      path: "/providers/Microsoft.Advisor/metadata/{name}",
      operationId: "RecommendationMetadata_Get",
      inputSchema: metadataGetSchema,
      handler: (input) =>
        run(metadataGetSchema, input, async (parsed): Promise<MetadataEntity> => client.getMetadata(parsed.name)),
    },
    {
      name: "operations_list",
      description: "List all available Advisor REST API operations from GET /providers/Microsoft.Advisor/operations.",
      method: "GET",
      path: "/providers/Microsoft.Advisor/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (): Promise<OperationEntityListResult> => client.listOperations()),
    },
    {
      name: "configurations_list_by_subscription",
      description: "Retrieve Advisor configurations and contained resource group configurations for a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Advisor/configurations",
      operationId: "Configurations_ListBySubscription",
      inputSchema: configurationsBySubscriptionSchema,
      handler: (input) =>
        run(
          configurationsBySubscriptionSchema,
          input,
          async (parsed): Promise<ConfigurationListResult> =>
            client.listConfigurationsBySubscription(parsed.subscriptionId)
        ),
    },
    {
      name: "configurations_create_in_subscription",
      description: "Create or overwrite the Advisor configuration of a subscription and drop resource group configurations.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Advisor/configurations/{configurationName}",
      operationId: "Configurations_CreateInSubscription",
      inputSchema: configurationInSubscriptionSchema,
      handler: (input) =>
        run(
          configurationInSubscriptionSchema,
          input,
          async (parsed): Promise<ConfigData> =>
            client.createConfigurationInSubscription(
              parsed.configurationName,
              parsed.body as ConfigData,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "recommendations_generate",
      description: "Initiate asynchronous recommendation generation for a subscription.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Advisor/generateRecommendations",
      operationId: "Recommendations_Generate",
      inputSchema: generateRecommendationsSchema,
      handler: (input) =>
        run(generateRecommendationsSchema, input, async (parsed): Promise<void> => {
          await client.generateRecommendations(parsed.subscriptionId);
        }),
    },
    {
      name: "recommendations_get_generate_status",
      description: "Retrieve the status of an asynchronous recommendation generation operation.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Advisor/generateRecommendations/{operationId}",
      operationId: "Recommendations_GetGenerateStatus",
      inputSchema: generateStatusSchema,
      handler: (input) =>
        run(generateStatusSchema, input, async (parsed): Promise<void> => {
          await client.getGenerateStatus(parsed.operationId, parsed.subscriptionId);
        }),
    },
    {
      name: "recommendations_list",
      description: "Obtain cached Advisor recommendations for a subscription with optional filter and paging.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Advisor/recommendations",
      operationId: "Recommendations_List",
      inputSchema: recommendationsListSchema,
      handler: (input) =>
        run(
          recommendationsListSchema,
          input,
          async (parsed): Promise<ResourceRecommendationBaseListResult> =>
            client.listRecommendations({
              subscriptionId: parsed.subscriptionId,
              filter: parsed.filter,
              top: parsed.top,
              skipToken: parsed.skipToken,
            })
        ),
    },
    {
      name: "suppressions_list",
      description: "Retrieve snoozed or dismissed suppressions for a subscription with optional paging.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Advisor/suppressions",
      operationId: "Suppressions_List",
      inputSchema: suppressionsListSchema,
      handler: (input) =>
        run(
          suppressionsListSchema,
          input,
          async (parsed): Promise<SuppressionContractListResult> =>
            client.listSuppressions({
              subscriptionId: parsed.subscriptionId,
              top: parsed.top,
              skipToken: parsed.skipToken,
            })
        ),
    },
    {
      name: "configurations_list_by_resource_group",
      description: "Retrieve Advisor configurations of a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.Advisor/configurations",
      operationId: "Configurations_ListByResourceGroup",
      inputSchema: configurationsByResourceGroupSchema,
      handler: (input) =>
        run(
          configurationsByResourceGroupSchema,
          input,
          async (parsed): Promise<ConfigurationListResult> =>
            client.listConfigurationsByResourceGroup(parsed.resourceGroup, parsed.subscriptionId)
        ),
    },
    {
      name: "configurations_create_in_resource_group",
      description: "Create or overwrite the Advisor configuration of a resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.Advisor/configurations/{configurationName}",
      operationId: "Configurations_CreateInResourceGroup",
      inputSchema: configurationInResourceGroupSchema,
      handler: (input) =>
        run(
          configurationInResourceGroupSchema,
          input,
          async (parsed): Promise<ConfigData> =>
            client.createConfigurationInResourceGroup(
              parsed.resourceGroup,
              parsed.configurationName,
              parsed.body as ConfigData,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "recommendations_get",
      description: "Obtain the details of a cached recommendation for a resource.",
      method: "GET",
      path: "/{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}",
      operationId: "Recommendations_Get",
      inputSchema: recommendationGetSchema,
      handler: (input) =>
        run(
          recommendationGetSchema,
          input,
          async (parsed): Promise<ResourceRecommendationBase> =>
            client.getRecommendation(parsed.resourceUri, parsed.recommendationId)
        ),
    },
    {
      name: "suppressions_delete",
      description: "Activate a snoozed or dismissed recommendation by deleting its suppression.",
      method: "DELETE",
      path: "/{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}/suppressions/{name}",
      operationId: "Suppressions_Delete",
      inputSchema: suppressionKeySchema,
      handler: (input) =>
        run(suppressionKeySchema, input, async (parsed): Promise<void> => {
          await client.deleteSuppression(parsed.resourceUri, parsed.recommendationId, parsed.name);
        }),
    },
    {
      name: "suppressions_get",
      description: "Obtain the details of a suppression.",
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
      description: "Snooze or dismiss a recommendation by creating or updating its suppression.",
      method: "PUT",
      path: "/{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}/suppressions/{name}",
      operationId: "Suppressions_Create",
      inputSchema: suppressionCreateSchema,
      handler: (input) =>
        run(
          suppressionCreateSchema,
          input,
          async (parsed): Promise<SuppressionContract> =>
            client.createSuppression(
              parsed.resourceUri,
              parsed.recommendationId,
              parsed.name,
              parsed.body as SuppressionContract
            )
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
