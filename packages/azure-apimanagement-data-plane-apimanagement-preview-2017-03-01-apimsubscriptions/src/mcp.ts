import { z } from "zod";
import { ApiManagementSubscriptionsClient, type ClientOptions } from "./client.js";

const sid = z
  .string()
  .min(1)
  .max(256)
  .describe(
    "Subscription entity identifier. The entity represents the association between a user and a product in API Management."
  );

const subscriptionState = z
  .enum(["suspended", "active", "expired", "submitted", "rejected", "cancelled"])
  .describe("Subscription state.");

const notify = z
  .enum(["False", "True"])
  .optional()
  .describe("Notify the subscriber of the subscription state change to Submitted or Active state.");

const createParameters = z
  .object({
    name: z.string().min(0).max(100).optional().describe("Subscription name."),
    primaryKey: z
      .string()
      .min(1)
      .max(256)
      .optional()
      .describe("Primary subscription key. Generated automatically when omitted."),
    productId: z
      .string()
      .min(1)
      .describe("Product (product id path) for which subscription is being created in form /products/{productId}"),
    secondaryKey: z
      .string()
      .min(1)
      .max(256)
      .optional()
      .describe("Secondary subscription key. Generated automatically when omitted."),
    state: subscriptionState.optional(),
    userId: z.string().min(1).describe("User (user id path) for whom subscription is being created in form /users/{uid}"),
  })
  .strict();

const updateParameters = z
  .object({
    expirationDate: z.string().optional().describe("Subscription expiration date (ISO 8601)."),
    name: z.string().optional().describe("Subscription name."),
    primaryKey: z.string().min(1).max(256).optional().describe("Primary subscription key."),
    productId: z.string().optional().describe("Product identifier path: /products/{productId}"),
    secondaryKey: z.string().min(1).max(256).optional().describe("Secondary subscription key."),
    state: subscriptionState.optional(),
    stateComment: z.string().optional().describe("Comments describing subscription state change by the administrator."),
    userId: z.string().optional().describe("User identifier path: /users/{uid}"),
  })
  .strict();

export const SubscriptionListInput = z
  .object({
    filter: z
      .string()
      .optional()
      .describe(
        "OData filter. Supported fields: id, name, stateComment, userId, productId (ge, le, eq, ne, gt, lt) and state (eq)."
      ),
    top: z.number().int().min(1).optional().describe("Number of records to return."),
    skip: z.number().int().min(0).optional().describe("Number of records to skip."),
  })
  .strict();

export const SubscriptionGetInput = z.object({ sid }).strict();

export const SubscriptionCreateOrUpdateInput = z.object({ sid, body: createParameters, notify }).strict();

export const SubscriptionUpdateInput = z.object({ sid, body: updateParameters, notify }).strict();

export const SubscriptionDeleteInput = z
  .object({
    sid,
    ifMatch: z
      .string()
      .min(1)
      .describe("ETag of the Subscription Entity. Use * for unconditional delete and reject CRLF sequences."),
  })
  .strict();

export const SubscriptionRegeneratePrimaryKeyInput = z.object({ sid }).strict();

export const SubscriptionRegenerateSecondaryKeyInput = z.object({ sid }).strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

const SUBSCRIPTIONS_BASE = "/subscriptions";
const SUBSCRIPTION_BASE = `${SUBSCRIPTIONS_BASE}/{sid}`;
const REGENERATE_PRIMARY_BASE = `${SUBSCRIPTION_BASE}/regeneratePrimaryKey`;
const REGENERATE_SECONDARY_BASE = `${SUBSCRIPTION_BASE}/regenerateSecondaryKey`;

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new ApiManagementSubscriptionsClient(options);
  return [
    {
      name: "apim_subscription_list",
      description: "Lists all subscriptions of the API Management service instance.",
      method: "GET",
      path: SUBSCRIPTIONS_BASE,
      operationId: "Subscription_List",
      inputSchema: SubscriptionListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SubscriptionListInput.parse(input);
        return client.listSubscriptions(parsed);
      },
    },
    {
      name: "apim_subscription_delete",
      description: "Deletes the specified subscription.",
      method: "DELETE",
      path: SUBSCRIPTION_BASE,
      operationId: "Subscription_Delete",
      inputSchema: SubscriptionDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SubscriptionDeleteInput.parse(input);
        await client.deleteSubscription(parsed);
        return { deleted: true, sid: parsed.sid };
      },
    },
    {
      name: "apim_subscription_get",
      description: "Gets the specified Subscription entity.",
      method: "GET",
      path: SUBSCRIPTION_BASE,
      operationId: "Subscription_Get",
      inputSchema: SubscriptionGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SubscriptionGetInput.parse(input);
        return client.getSubscription(parsed);
      },
    },
    {
      name: "apim_subscription_update",
      description: "Updates the details of a subscription specified by its identifier.",
      method: "PATCH",
      path: SUBSCRIPTION_BASE,
      operationId: "Subscription_Update",
      inputSchema: SubscriptionUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SubscriptionUpdateInput.parse(input);
        await client.updateSubscription(parsed);
        return { updated: true, sid: parsed.sid };
      },
    },
    {
      name: "apim_subscription_create_or_update",
      description: "Creates or updates the subscription of specified user to the specified product.",
      method: "PUT",
      path: SUBSCRIPTION_BASE,
      operationId: "Subscription_CreateOrUpdate",
      inputSchema: SubscriptionCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SubscriptionCreateOrUpdateInput.parse(input);
        return client.createOrUpdateSubscription(parsed);
      },
    },
    {
      name: "apim_subscription_regenerate_primary_key",
      description: "Regenerates primary key of existing subscription of the API Management service instance.",
      method: "POST",
      path: REGENERATE_PRIMARY_BASE,
      operationId: "Subscription_RegeneratePrimaryKey",
      inputSchema: SubscriptionRegeneratePrimaryKeyInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SubscriptionRegeneratePrimaryKeyInput.parse(input);
        await client.regeneratePrimaryKey(parsed);
        return { regenerated: "primary", sid: parsed.sid };
      },
    },
    {
      name: "apim_subscription_regenerate_secondary_key",
      description: "Regenerates secondary key of existing subscription of the API Management service instance.",
      method: "POST",
      path: REGENERATE_SECONDARY_BASE,
      operationId: "Subscription_RegenerateSecondaryKey",
      inputSchema: SubscriptionRegenerateSecondaryKeyInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SubscriptionRegenerateSecondaryKeyInput.parse(input);
        await client.regenerateSecondaryKey(parsed);
        return { regenerated: "secondary", sid: parsed.sid };
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
