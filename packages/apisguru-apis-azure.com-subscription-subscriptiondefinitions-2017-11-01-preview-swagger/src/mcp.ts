import { z } from "zod";
import { SubscriptionDefinitionsClient, type ClientOptions } from "./client.js";

const subscriptionDefinitionPropertiesSchema = z
  .object({
    etag: z.string().optional().describe("The etag of the subscription definition."),
    offerType: z
      .string()
      .optional()
      .describe("The offer type of the subscription, for example MS-AZR-0017P (EnterpriseAgreement)."),
    subscriptionDisplayName: z.string().optional().describe("The display name of the subscription."),
    subscriptionId: z.string().optional().describe("The ID of the subscription."),
  })
  .strict();

const subscriptionDefinitionSchema = z
  .object({
    id: z.string().optional().describe("The resource ID."),
    name: z.string().optional().describe("The name of the resource."),
    properties: subscriptionDefinitionPropertiesSchema
      .optional()
      .describe("The subscription definition properties."),
    type: z.string().optional().describe("The type of the resource."),
  })
  .strict();

const subscriptionDefinitionName = z
  .string()
  .min(1)
  .describe("The name of the Azure subscription definition.");

const operationId = z.string().min(1).describe("The operation ID, found in the Location response header.");

export const OperationsListInput = z
  .object({
    nextLink: z.string().min(1).optional().describe("Absolute URL of the next page of operations."),
  })
  .strict();

export const SubscriptionDefinitionsListInput = z.object({}).strict();

export const SubscriptionDefinitionsGetInput = z.object({ subscriptionDefinitionName }).strict();

export const SubscriptionDefinitionsCreateInput = z
  .object({
    subscriptionDefinitionName,
    body: subscriptionDefinitionSchema.describe("The subscription definition creation payload."),
  })
  .strict();

export const SubscriptionOperationsGetStatusInput = z.object({ operationId }).strict();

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
  const client = new SubscriptionDefinitionsClient(options);
  return [
    {
      name: "subscription_definitions_operations_list",
      description: "Lists all of the available Microsoft.Subscription API operations.",
      method: "GET",
      path: "/providers/Microsoft.Subscription/operations",
      operationId: "SubscriptionDefinitionsOperationMetadata_list",
      inputSchema: OperationsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = OperationsListInput.parse(input);
        return client.listOperations(parsed);
      },
    },
    {
      name: "subscription_definitions_list",
      description: "Lists Azure subscription definitions.",
      method: "GET",
      path: "/providers/Microsoft.Subscription/subscriptionDefinitions",
      operationId: "SubscriptionDefinitions_List",
      inputSchema: SubscriptionDefinitionsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        SubscriptionDefinitionsListInput.parse(input);
        return client.listSubscriptionDefinitions();
      },
    },
    {
      name: "subscription_definitions_get",
      description: "Gets an Azure subscription definition by name.",
      method: "GET",
      path: "/providers/Microsoft.Subscription/subscriptionDefinitions/{subscriptionDefinitionName}",
      operationId: "SubscriptionDefinitions_Get",
      inputSchema: SubscriptionDefinitionsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SubscriptionDefinitionsGetInput.parse(input);
        return client.getSubscriptionDefinition(parsed);
      },
    },
    {
      name: "subscription_definitions_create",
      description: "Creates an Azure subscription definition (long-running operation).",
      method: "PUT",
      path: "/providers/Microsoft.Subscription/subscriptionDefinitions/{subscriptionDefinitionName}",
      operationId: "SubscriptionDefinitions_Create",
      inputSchema: SubscriptionDefinitionsCreateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SubscriptionDefinitionsCreateInput.parse(input);
        return client.createSubscriptionDefinition(parsed);
      },
    },
    {
      name: "subscription_operations_get_status",
      description: "Retrieves the status of the subscription definition PUT operation.",
      method: "GET",
      path: "/providers/Microsoft.Subscription/subscriptionOperations/{operationId}",
      operationId: "SubscriptionDefinitions_GetOperationStatus",
      inputSchema: SubscriptionOperationsGetStatusInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SubscriptionOperationsGetStatusInput.parse(input);
        return client.getOperationStatus(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
