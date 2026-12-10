/**
 * Semantic MCP server for the VTEX Subscriptions API (v3).
 *
 * Every `(METHOD, path)` pair of the OpenAPI document is exposed as a semantic
 * tool with a strict Zod input schema and an executable handler wired to the
 * zero-dependency SDK client.
 */
import { z } from "zod";
import {
  API_PATHS,
  SubscriptionsClient,
  type HttpMethod,
  type SubscriptionsClientOptions,
} from "./client";

/** Schema of a single semantic MCP tool descriptor. */
export interface McpTool {
  name: string;
  description: string;
  method: HttpMethod;
  path: string;
  inputSchema: z.ZodTypeAny;
  handler: (rawInput: unknown, client: SubscriptionsClient) => Promise<unknown>;
}

export interface McpServerOptions extends SubscriptionsClientOptions {}

export interface McpToolResult {
  tool: string;
  method: HttpMethod;
  path: string;
  data: unknown;
}

const productIdParams = {
  page: z.number().int().min(1).optional().describe("Page used for pagination."),
  size: z.number().int().min(1).optional().describe("Page size used for pagination."),
};

const paymentMethodRequest = z
  .object({
    installments: z.number().int().nullable().optional().describe("Number of payment installments."),
    paymentAccountId: z.string().nullable().optional().describe("Shopper payment account identifier."),
    paymentSystem: z.string().nullable().describe("Payment system identifier."),
  })
  .strict();

const purchaseSettingsRequest = z
  .object({
    paymentMethod: paymentMethodRequest,
    salesChannel: z.string().optional().describe("Sales channel (trade policy) applied to the subscription."),
  })
  .strict();

const frequencyRequest = z
  .object({
    interval: z.number().int().describe("Time interval between subscription orders."),
    periodicity: z
      .string()
      .nullable()
      .describe("Recurrence period: DAILY, WEEKLY, MONTHLY or YEARLY."),
  })
  .strict();

const validityRequest = z
  .object({
    begin: z.string().nullable().optional().describe("Beginning date (yyyy-mm-ddThh:mm:ss)."),
    end: z.string().nullable().optional().describe("Ending date (yyyy-mm-ddThh:mm:ss)."),
  })
  .strict();

const planRequest = z
  .object({
    frequency: frequencyRequest,
    id: z.string().nullable().optional().describe("Plan identifier."),
    purchaseDay: z.string().nullable().optional().describe("Day the recurrent orders are created."),
    validity: validityRequest.optional(),
  })
  .strict();

const shippingAddressRequest = z
  .object({
    addressId: z.string().nullable().describe("Shipping address identifier."),
    addressType: z.string().nullable().describe("Address type: residential or pickup."),
  })
  .strict();

const subscriptionItemRequest = z
  .object({
    manualPrice: z.number().int().nullable().optional().describe("Manual price for the item."),
    quantity: z.number().int().optional().describe("Amount of units."),
    skuId: z.string().nullable().optional().describe("SKU identifier."),
  })
  .strict();

const subscriptionGroupRequest = z
  .object({
    catalogAttachment: z.string().nullable().optional(),
    customerEmail: z.string().nullable().optional().describe("Email of the subscription owner."),
    items: z.array(subscriptionItemRequest).nullable().optional(),
    nextPurchaseDate: z.string().nullable().optional().describe("Date of the next purchase."),
    plan: planRequest.optional(),
    purchaseSettings: purchaseSettingsRequest.optional(),
    shippingAddress: shippingAddressRequest.optional(),
    status: z.string().nullable().optional(),
    title: z.string().nullable().optional().describe("Name of the subscription."),
  })
  .strict();

const subscriptionUpdateRequest = z
  .object({
    isSkipped: z.boolean().nullable().optional().describe("Skip the next subscription order."),
    plan: planRequest.optional(),
    purchaseSettings: purchaseSettingsRequest.optional(),
    shippingAddress: shippingAddressRequest.optional(),
    status: z
      .string()
      .nullable()
      .optional()
      .describe("New status: ACTIVE, PAUSED, CANCELLED, EXPIRED or MISSING."),
    title: z.string().nullable().optional().describe("Name of the subscription."),
  })
  .strict();

const updateItemRequest = z
  .object({
    isSkipped: z.boolean().nullable().optional(),
    manualPrice: z.number().int().nullable().optional(),
    quantity: z.number().int().optional(),
    status: z.string().nullable().optional(),
  })
  .strict();

const settingsRequest = z
  .object({
    defaultSla: z.string().nullable(),
    deliveryChannels: z.array(z.string()),
    executionHourInUtc: z.number().int(),
    isMultipleInstallmentsEnabledOnCreation: z.boolean(),
    isMultipleInstallmentsEnabledOnUpdate: z.boolean(),
    isUsingV3: z.boolean(),
    manualPriceAllowed: z.boolean(),
    onMigrationProcess: z.boolean(),
    orderCustomDataAppId: z.string().nullable(),
    postponeExpiration: z.boolean(),
    randomIdGeneration: z.boolean(),
    slaOption: z.string(),
    useItemPriceFromOriginalOrder: z.boolean(),
    workflowVersion: z.string(),
  })
  .strict();

function defineTool<S extends z.ZodTypeAny>(definition: {
  name: string;
  description: string;
  method: HttpMethod;
  path: string;
  inputSchema: S;
  execute: (input: z.infer<S>, client: SubscriptionsClient) => Promise<unknown>;
}): McpTool {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    inputSchema: definition.inputSchema,
    handler: async (rawInput: unknown, client: SubscriptionsClient): Promise<unknown> => {
      const parsed: z.infer<S> = definition.inputSchema.parse(rawInput ?? {});
      return definition.execute(parsed, client);
    },
  };
}

/** Every semantic tool exposed by the server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "list_cycles",
    description: "List subscription cycles, optionally filtered by date range, subscription, customer or status.",
    method: "GET",
    path: API_PATHS.cycles,
    inputSchema: z
      .object({
        beginDate: z.string().nullable().optional().describe("Lower limit for the cycle creation date."),
        endDate: z.string().nullable().optional().describe("Upper limit for the cycle creation date."),
        subscriptionId: z.string().nullable().optional().describe("Subscription that generated the cycle."),
        customerEmail: z.string().nullable().optional().describe("Customer that owns the subscription."),
        status: z.string().nullable().optional().describe("Current cycle status."),
        ...productIdParams,
      })
      .strict(),
    execute: (input, client) => client.listCycles({ query: input }),
  }),
  defineTool({
    name: "get_cycle",
    description: "Retrieve a specific subscription cycle by its identifier.",
    method: "GET",
    path: API_PATHS.cycle,
    inputSchema: z.object({ cycleId: z.string().describe("Identifier of the desired cycle.") }).strict(),
    execute: (input, client) => client.getCycle(input.cycleId),
  }),
  defineTool({
    name: "retry_cycle",
    description: "Rerun a cycle that is currently in an error state.",
    method: "POST",
    path: API_PATHS.cycleRetry,
    inputSchema: z.object({ cycleId: z.string().describe("Identifier of the cycle to retry.") }).strict(),
    execute: (input, client) => client.retryCycle(input.cycleId),
  }),
  defineTool({
    name: "list_subscriptions",
    description: "List subscriptions filtered by customer, status, address, payment method, plan or order.",
    method: "GET",
    path: API_PATHS.subscriptions,
    inputSchema: z
      .object({
        customerEmail: z.string().nullable().optional(),
        status: z.string().nullable().optional(),
        addressId: z.string().nullable().optional(),
        paymentId: z.string().nullable().optional(),
        planId: z.string().nullable().optional(),
        nextPurchaseDate: z.string().nullable().optional(),
        originalOrderId: z.string().nullable().optional(),
        ...productIdParams,
      })
      .strict(),
    execute: (input, client) => client.listSubscriptions({ query: input }),
  }),
  defineTool({
    name: "create_subscription",
    description: "Create a new subscription for a customer with plan, purchase settings and shipping address.",
    method: "POST",
    path: API_PATHS.subscriptions,
    inputSchema: z.object({ subscription: subscriptionGroupRequest }).strict(),
    execute: (input, client) => client.createSubscription({ body: input.subscription }),
  }),
  defineTool({
    name: "simulate_subscription_template",
    description: "Simulate an order for a subscription template and retrieve current item and shipping prices.",
    method: "POST",
    path: API_PATHS.subscriptionsSimulate,
    inputSchema: z.object({ subscription: subscriptionGroupRequest }).strict(),
    execute: (input, client) => client.simulateSubscriptionTemplate({ body: input.subscription }),
  }),
  defineTool({
    name: "get_subscription",
    description: "Retrieve a specific subscription by its identifier.",
    method: "GET",
    path: API_PATHS.subscription,
    inputSchema: z.object({ id: z.string().describe("Identifier of the target subscription.") }).strict(),
    execute: (input, client) => client.getSubscription(input.id),
  }),
  defineTool({
    name: "update_subscription",
    description: "Update plan, purchase settings, shipping address, status, title or skip flag of a subscription.",
    method: "PATCH",
    path: API_PATHS.subscription,
    inputSchema: z
      .object({ id: z.string().describe("Identifier of the target subscription."), patch: subscriptionUpdateRequest })
      .strict(),
    execute: (input, client) => client.updateSubscription(input.id, { body: input.patch }),
  }),
  defineTool({
    name: "add_subscription_item",
    description: "Add a new item (SKU) to a given subscription.",
    method: "POST",
    path: API_PATHS.subscriptionItems,
    inputSchema: z
      .object({ id: z.string().describe("Identifier of the target subscription."), item: subscriptionItemRequest })
      .strict(),
    execute: (input, client) => client.addSubscriptionItem(input.id, { body: input.item }),
  }),
  defineTool({
    name: "remove_subscription_item",
    description: "Remove a specific item from a given subscription.",
    method: "DELETE",
    path: API_PATHS.subscriptionItem,
    inputSchema: z
      .object({
        id: z.string().describe("Identifier of the target subscription."),
        itemId: z.string().describe("Identifier of the subscription item to remove."),
      })
      .strict(),
    execute: (input, client) => client.removeSubscriptionItem(input.id, input.itemId),
  }),
  defineTool({
    name: "update_subscription_item",
    description: "Edit a given item of a specific subscription (quantity, manual price, skip flag or status).",
    method: "PATCH",
    path: API_PATHS.subscriptionItem,
    inputSchema: z
      .object({
        id: z.string().describe("Identifier of the target subscription."),
        itemId: z.string().describe("Identifier of the target item."),
        patch: updateItemRequest,
      })
      .strict(),
    execute: (input, client) => client.updateSubscriptionItem(input.id, input.itemId, { body: input.patch }),
  }),
  defineTool({
    name: "simulate_subscription",
    description: "Simulate the current prices of a specific subscription on checkout.",
    method: "POST",
    path: API_PATHS.subscriptionSimulate,
    inputSchema: z.object({ id: z.string().describe("Identifier of the target subscription.") }).strict(),
    execute: (input, client) => client.simulateSubscription(input.id),
  }),
  defineTool({
    name: "get_conversation_messages",
    description: "Retrieve all conversation messages sent to a customer regarding a given subscription.",
    method: "GET",
    path: API_PATHS.conversationMessages,
    inputSchema: z.object({ subscriptionId: z.string().describe("Identifier of the subscription.") }).strict(),
    execute: (input, client) => client.getConversationMessages(input.subscriptionId),
  }),
  defineTool({
    name: "list_plans",
    description: "List subscription plans, optionally filtered by periodicity and interval.",
    method: "GET",
    path: API_PATHS.plans,
    inputSchema: z
      .object({
        periodicity: z.string().nullable().optional().describe("Filter plans by available periodicity."),
        interval: z.string().nullable().optional().describe("Filter plans by available interval."),
        ...productIdParams,
      })
      .strict(),
    execute: (input, client) => client.listPlans({ query: input }),
  }),
  defineTool({
    name: "get_plan",
    description: "Retrieve a specific subscription plan by its identifier.",
    method: "GET",
    path: API_PATHS.plan,
    inputSchema: z.object({ id: z.string().describe("Identifier of the desired plan.") }).strict(),
    execute: (input, client) => client.getPlan(input.id),
  }),
  defineTool({
    name: "list_report_templates",
    description: "List every subscription report template available in the account.",
    method: "GET",
    path: API_PATHS.reports,
    inputSchema: z.object({}).strict(),
    execute: (_input, client) => client.listReportTemplates(),
  }),
  defineTool({
    name: "generate_report",
    description:
      "Generate a CSV report and send it by email. Accepted report names: subscriptionsWithStatus, " +
      "subscriptionsScheduledBetweenDate, subscriptionsUpdatedBetweenDate, subscriptionsCreatedBetweenDate, " +
      "executionsBetweenDate.",
    method: "POST",
    path: API_PATHS.reportDocuments,
    inputSchema: z
      .object({
        reportName: z.string().describe("Name of the report type to generate."),
        email: z.string().optional().describe("Email address that receives the report."),
        beginDate: z.string().optional().describe("Start date of the report (yyyy-mm-dd)."),
        endDate: z.string().optional().describe("End date of the report (yyyy-mm-dd)."),
      })
      .strict(),
    execute: (input, client) =>
      client.generateReport(input.reportName, {
        query: { email: input.email, beginDate: input.beginDate, endDate: input.endDate },
      }),
  }),
  defineTool({
    name: "get_report_document",
    description: "Retrieve a specific report document by its identifier.",
    method: "GET",
    path: API_PATHS.reportDocument,
    inputSchema: z
      .object({
        reportName: z.string().describe("Name of the report."),
        documentId: z.string().describe("Identifier of the desired report document."),
      })
      .strict(),
    execute: (input, client) => client.getReportDocument(input.reportName, input.documentId),
  }),
  defineTool({
    name: "get_settings",
    description: "Read the Subscriptions settings of the store.",
    method: "GET",
    path: API_PATHS.settings,
    inputSchema: z.object({}).strict(),
    execute: (_input, client) => client.getSettings(),
  }),
  defineTool({
    name: "edit_settings",
    description: "Edit the Subscriptions settings of the store.",
    method: "POST",
    path: API_PATHS.settings,
    inputSchema: z.object({ settings: settingsRequest }).strict(),
    execute: (input, client) => client.editSettings({ body: input.settings }),
  }),
];

/** Look up a tool by its semantic name. */
export function getMcpTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Semantic MCP server exposing every Subscriptions API operation as a tool. */
export class SubscriptionsMcpServer {
  readonly client: SubscriptionsClient;

  constructor(options: McpServerOptions = {}) {
    this.client = new SubscriptionsClient(options);
  }

  /** Tool catalog in MCP `tools/list` shape. */
  listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
    return MCP_TOOLS.map((tool) => ({
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema,
    }));
  }

  /** Execute a tool by name, validating its input with the strict Zod schema. */
  async callTool(name: string, input: unknown): Promise<McpToolResult> {
    const tool = getMcpTool(name);
    if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
    const data = await tool.handler(input, this.client);
    return { tool: tool.name, method: tool.method, path: tool.path, data };
  }
}

/** Create a semantic MCP server bound to the given client options. */
export function createSubscriptionsMcpServer(options: McpServerOptions = {}): SubscriptionsMcpServer {
  return new SubscriptionsMcpServer(options);
}
