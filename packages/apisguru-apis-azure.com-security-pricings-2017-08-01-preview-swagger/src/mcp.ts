import { z } from "zod";
import { SecurityPricingsClient, type ClientOptions, type Pricing } from "./client.js";

const subscriptionId = z
  .string()
  .regex(
    /^[0-9A-Fa-f]{8}-([0-9A-Fa-f]{4}-){3}[0-9A-Fa-f]{12}$/,
    "subscriptionId must be a GUID such as 20ff7fc3-e762-44dd-bd96-b71116dcdc23"
  )
  .describe("Azure subscription ID.");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/, "resourceGroupName may contain letters, digits, '-', '_', '.', '(' and ')'")
  .describe("The name of the resource group within the user's subscription. The name is case insensitive.");
const pricingName = z.string().min(1).describe("name of the pricing configuration");

const pricingTier = z
  .enum(["Free", "Standard"])
  .describe(
    "Pricing tier type: Free gives the basic Security Center experience, Standard unlocks advanced security features."
  );

const pricingPropertiesSchema = z
  .object({
    pricingTier,
  })
  .strict()
  .describe("Pricing data.");

const pricingSchema = z
  .object({
    id: z.string().optional().describe("Resource Id."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    properties: pricingPropertiesSchema.optional(),
  })
  .strict()
  .describe("Pricing tier applied for the scope based on the resource ID.");

export const PricingsListInput = z.object({ subscriptionId }).strict();
export const PricingsGetSubscriptionPricingInput = z.object({ subscriptionId, pricingName }).strict();
export const PricingsUpdateSubscriptionPricingInput = z
  .object({ subscriptionId, pricingName, body: pricingSchema })
  .strict();
export const PricingsListByResourceGroupInput = z.object({ subscriptionId, resourceGroupName }).strict();
export const PricingsGetResourceGroupPricingInput = z
  .object({ subscriptionId, resourceGroupName, pricingName })
  .strict();
export const PricingsCreateOrUpdateResourceGroupPricingInput = z
  .object({ subscriptionId, resourceGroupName, pricingName, body: pricingSchema })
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

function requirePricingBody(body: Pricing): Pricing {
  if (body.properties === undefined) {
    throw new Error("body.properties.pricingTier is required");
  }
  return body;
}

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new SecurityPricingsClient(options);
  return [
    {
      name: "security_pricings_list",
      description: "Lists the security pricing configurations in the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/pricings",
      operationId: "Pricings_List",
      inputSchema: PricingsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = PricingsListInput.parse(input);
        return client.list(parsed);
      },
    },
    {
      name: "security_pricings_get_subscription",
      description: "Gets the security pricing configuration with the given name in the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/pricings/{pricingName}",
      operationId: "Pricings_GetSubscriptionPricing",
      inputSchema: PricingsGetSubscriptionPricingInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = PricingsGetSubscriptionPricingInput.parse(input);
        return client.getSubscriptionPricing(parsed);
      },
    },
    {
      name: "security_pricings_update_subscription",
      description: "Creates or updates the security pricing configuration in the subscription.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/pricings/{pricingName}",
      operationId: "Pricings_UpdateSubscriptionPricing",
      inputSchema: PricingsUpdateSubscriptionPricingInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = PricingsUpdateSubscriptionPricingInput.parse(input);
        return client.updateSubscriptionPricing({ ...parsed, body: requirePricingBody(parsed.body) });
      },
    },
    {
      name: "security_pricings_list_by_resource_group",
      description: "Lists the security pricing configurations in the resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/pricings",
      operationId: "Pricings_ListByResourceGroup",
      inputSchema: PricingsListByResourceGroupInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = PricingsListByResourceGroupInput.parse(input);
        return client.listByResourceGroup(parsed);
      },
    },
    {
      name: "security_pricings_get_resource_group",
      description: "Gets the security pricing configuration with the given name in the resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/pricings/{pricingName}",
      operationId: "Pricings_GetResourceGroupPricing",
      inputSchema: PricingsGetResourceGroupPricingInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = PricingsGetResourceGroupPricingInput.parse(input);
        return client.getResourceGroupPricing(parsed);
      },
    },
    {
      name: "security_pricings_create_or_update_resource_group",
      description: "Creates or updates the security pricing configuration in the resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/pricings/{pricingName}",
      operationId: "Pricings_CreateOrUpdateResourceGroupPricing",
      inputSchema: PricingsCreateOrUpdateResourceGroupPricingInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = PricingsCreateOrUpdateResourceGroupPricingInput.parse(input);
        return client.createOrUpdateResourceGroupPricing({ ...parsed, body: requirePricingBody(parsed.body) });
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
