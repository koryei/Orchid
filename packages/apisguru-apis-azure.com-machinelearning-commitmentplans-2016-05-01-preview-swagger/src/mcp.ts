import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CommitmentAssociation,
  type CommitmentAssociationListResult,
  type CommitmentPlan,
  type CommitmentPlanListResult,
  type CommitmentPlanPatchPayload,
  type ClientOptions,
  type MoveCommitmentAssociationRequest,
  type OperationEntityListResult,
  type PlanUsageHistoryListResult,
  type SkuListResult,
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

/** Semantic MCP server exposing every operation of the Azure ML Commitment Plans API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-machinelearning-commitmentplans-2016-05-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const PROVIDER = "/providers/Microsoft.MachineLearning";
const SUBSCRIPTION = "/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearning";
const PLAN =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/commitmentPlans/{commitmentPlanName}";
const ASSOCIATION = `${PLAN}/commitmentAssociations/{commitmentAssociationName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Azure Subscription ID.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The version of the Microsoft.MachineLearning resource provider API (defaults to 2016-05-01-preview).");

const skipTokenSchema = z.string().min(1).optional().describe("Continuation token for pagination.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The resource group name.");

const commitmentPlanNameSchema = z
  .string()
  .min(1)
  .max(260)
  .regex(/^[-\w.()]+$/)
  .describe("The Azure ML commitment plan name.");

const commitmentAssociationNameSchema = z
  .string()
  .min(1)
  .max(260)
  .regex(/^[-\w.()]+$/)
  .describe("The commitment association name.");

const tagsSchema = z.record(z.string()).describe("Resource tags");

const skuSchema = z
  .object({
    capacity: z.number().int().optional().describe("The scale-out capacity of the resource."),
    name: z.string().min(1).optional().describe("The SKU name."),
    tier: z.string().min(1).optional().describe("The SKU tier."),
  })
  .strict();

const planPropertiesSchema = z
  .object({
    chargeForOverage: z.boolean().optional(),
    chargeForPlan: z.boolean().optional(),
    creationDate: z.string().optional(),
    includedQuantities: z
      .record(
        z
          .object({
            allowance: z.number().optional(),
            amount: z.number().optional(),
            includedQuantityMeter: z.string().optional(),
            overageMeter: z.string().optional(),
          })
          .strict()
      )
      .optional(),
    maxAssociationLimit: z.number().int().optional(),
    maxCapacityLimit: z.number().int().optional(),
    minCapacityLimit: z.number().int().optional(),
    planMeter: z.string().optional(),
    refillFrequencyInDays: z.number().int().optional(),
    suspendPlanOnOverage: z.boolean().optional(),
  })
  .strict();

const commitmentPlanSchema = z
  .object({
    location: z.string().min(1).describe("Resource location."),
    tags: tagsSchema.optional(),
    etag: z.string().optional(),
    sku: skuSchema.optional(),
    properties: planPropertiesSchema.optional(),
  })
  .strict();

const patchPayloadSchema = z
  .object({
    sku: skuSchema.optional(),
    tags: tagsSchema.optional(),
  })
  .strict();

const moveRequestSchema = z
  .object({
    destinationPlanId: z
      .string()
      .min(1)
      .optional()
      .describe("The ARM ID of the commitment plan to re-parent the commitment association to."),
  })
  .strict();

const subscriptionOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    skipToken: skipTokenSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const operationsListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema.optional(),
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    skipToken: skipTokenSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const planKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    commitmentPlanName: commitmentPlanNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const planPagedSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    commitmentPlanName: commitmentPlanNameSchema,
    skipToken: skipTokenSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const planBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    commitmentPlanName: commitmentPlanNameSchema,
    commitmentPlan: commitmentPlanSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const planPatchSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    commitmentPlanName: commitmentPlanNameSchema,
    parameters: patchPayloadSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const associationKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    commitmentPlanName: commitmentPlanNameSchema,
    commitmentAssociationName: commitmentAssociationNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const associationMoveSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    commitmentPlanName: commitmentPlanNameSchema,
    commitmentAssociationName: commitmentAssociationNameSchema,
    moveRequest: moveRequestSchema,
    apiVersion: apiVersionSchema,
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
      name: "operations_list",
      description: "Lists all of the available Azure Machine Learning Studio Commitment Plan RP REST API operations.",
      method: "GET",
      path: `${PROVIDER}/operations`,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationEntityListResult> =>
          client.listOperations({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "commitment_plans_list",
      description: "Retrieve all Azure ML commitment plans in a subscription.",
      method: "GET",
      path: `${SUBSCRIPTION}/commitmentPlans`,
      operationId: "CommitmentPlans_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<CommitmentPlanListResult> =>
          client.listCommitmentPlans({ apiVersion: parsed.apiVersion, skipToken: parsed.skipToken })
        ),
    },
    {
      name: "skus_list",
      description: "Lists the available commitment plan SKUs.",
      method: "GET",
      path: `${SUBSCRIPTION}/skus`,
      operationId: "Skus_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<SkuListResult> =>
          client.listSkus({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "commitment_plans_list_in_resource_group",
      description: "Retrieve all Azure ML commitment plans in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/commitmentPlans",
      operationId: "CommitmentPlans_ListInResourceGroup",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<CommitmentPlanListResult> =>
          client.listCommitmentPlansInResourceGroup(parsed.resourceGroupName, {
            apiVersion: parsed.apiVersion,
            skipToken: parsed.skipToken,
          })
        ),
    },
    {
      name: "commitment_plans_remove",
      description: "Remove an existing Azure ML commitment plan.",
      method: "DELETE",
      path: PLAN,
      operationId: "CommitmentPlans_Remove",
      inputSchema: planKeySchema,
      handler: (input) =>
        run(planKeySchema, input, async (parsed): Promise<null> => {
          await client.removeCommitmentPlan(
            {
              resourceGroupName: parsed.resourceGroupName,
              commitmentPlanName: parsed.commitmentPlanName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "commitment_plans_get",
      description: "Retrieve an Azure ML commitment plan by its subscription, resource group and name.",
      method: "GET",
      path: PLAN,
      operationId: "CommitmentPlans_Get",
      inputSchema: planKeySchema,
      handler: (input) =>
        run(planKeySchema, input, async (parsed): Promise<CommitmentPlan> =>
          client.getCommitmentPlan(
            {
              resourceGroupName: parsed.resourceGroupName,
              commitmentPlanName: parsed.commitmentPlanName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "commitment_plans_patch",
      description: "Patch an existing Azure ML commitment plan resource. Only tags and SKU may be modified.",
      method: "PATCH",
      path: PLAN,
      operationId: "CommitmentPlans_Patch",
      inputSchema: planPatchSchema,
      handler: (input) =>
        run(planPatchSchema, input, async (parsed): Promise<CommitmentPlan> => {
          const body: CommitmentPlanPatchPayload = parsed.parameters;
          return client.patchCommitmentPlan(
            {
              resourceGroupName: parsed.resourceGroupName,
              commitmentPlanName: parsed.commitmentPlanName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "commitment_plans_create_or_update",
      description: "Create a new Azure ML commitment plan resource or update an existing one.",
      method: "PUT",
      path: PLAN,
      operationId: "CommitmentPlans_CreateOrUpdate",
      inputSchema: planBodySchema,
      handler: (input) =>
        run(planBodySchema, input, async (parsed): Promise<CommitmentPlan> => {
          const body: CommitmentPlan = parsed.commitmentPlan;
          return client.createOrUpdateCommitmentPlan(
            {
              resourceGroupName: parsed.resourceGroupName,
              commitmentPlanName: parsed.commitmentPlanName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "commitment_associations_list",
      description: "Get all commitment associations for a parent commitment plan.",
      method: "GET",
      path: `${PLAN}/commitmentAssociations`,
      operationId: "CommitmentAssociations_List",
      inputSchema: planPagedSchema,
      handler: (input) =>
        run(planPagedSchema, input, async (parsed): Promise<CommitmentAssociationListResult> =>
          client.listCommitmentAssociations(
            {
              resourceGroupName: parsed.resourceGroupName,
              commitmentPlanName: parsed.commitmentPlanName,
            },
            { apiVersion: parsed.apiVersion, skipToken: parsed.skipToken }
          )
        ),
    },
    {
      name: "commitment_associations_get",
      description: "Get a commitment association.",
      method: "GET",
      path: ASSOCIATION,
      operationId: "CommitmentAssociations_Get",
      inputSchema: associationKeySchema,
      handler: (input) =>
        run(associationKeySchema, input, async (parsed): Promise<CommitmentAssociation> =>
          client.getCommitmentAssociation(
            {
              resourceGroupName: parsed.resourceGroupName,
              commitmentPlanName: parsed.commitmentPlanName,
              commitmentAssociationName: parsed.commitmentAssociationName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "commitment_associations_move",
      description: "Re-parent a commitment association from one commitment plan to another.",
      method: "POST",
      path: `${ASSOCIATION}/move`,
      operationId: "CommitmentAssociations_Move",
      inputSchema: associationMoveSchema,
      handler: (input) =>
        run(associationMoveSchema, input, async (parsed): Promise<CommitmentAssociation> => {
          const body: MoveCommitmentAssociationRequest = parsed.moveRequest;
          return client.moveCommitmentAssociation(
            {
              resourceGroupName: parsed.resourceGroupName,
              commitmentPlanName: parsed.commitmentPlanName,
              commitmentAssociationName: parsed.commitmentAssociationName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "usage_history_list",
      description: "Retrieve the usage history for an Azure ML commitment plan.",
      method: "GET",
      path: `${PLAN}/usageHistory`,
      operationId: "UsageHistory_List",
      inputSchema: planPagedSchema,
      handler: (input) =>
        run(planPagedSchema, input, async (parsed): Promise<PlanUsageHistoryListResult> =>
          client.listUsageHistory(
            {
              resourceGroupName: parsed.resourceGroupName,
              commitmentPlanName: parsed.commitmentPlanName,
            },
            { apiVersion: parsed.apiVersion, skipToken: parsed.skipToken }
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
