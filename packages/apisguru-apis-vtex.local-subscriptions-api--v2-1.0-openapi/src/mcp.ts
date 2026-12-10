import { z } from "zod";
import { ApiError, SubscriptionsClient, type ClientOptions, type JsonValue, type Settings } from "./client";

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

/** Semantic MCP server exposing every operation of the VTEX Subscriptions API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-vtex.local-subscriptions-api--v2-1.0-openapi";
const SERVER_VERSION = "1.0.0";

const groupIdSchema = z
  .object({ groupId: z.string().min(1).describe("Subscription group ID.") })
  .strict();

const subscriptionIdSchema = z
  .object({ subscriptionId: z.string().min(1).describe("Subscription ID.") })
  .strict();

const reportDateSchema = z
  .object({
    requesterEmail: z.string().min(3).describe("Email that the report will be sent to."),
    beginDate: z.number().int().describe("Begin date of the report interval, as yyyyMMdd."),
    endDate: z.number().int().describe("End date of the report interval, as yyyyMMdd."),
  })
  .strict();

const reportStatusSchema = z
  .object({
    requesterEmail: z.string().min(3).describe("Email that the report will be sent to."),
    status: z
      .number()
      .int()
      .describe("Binary OR of: 1 ACTIVE, 2 PAUSED, 4 CANCELED, 8 EXPIRED."),
  })
  .strict();

const emptySchema = z.object({}).strict();

const settingsSchema = z
  .object({
    slaOption: z.string().describe("Delivery method."),
    defaultSla: z.string().nullable().describe("Default delivery method."),
    isUsingV3: z.boolean().describe("Whether Subscriptions V3 is enabled."),
    onMigrationProcess: z.boolean().describe("Whether the account is migrating to V3."),
    executionHourInUtc: z.number().int().describe("Hour future subscription orders are generated."),
    workflowVersion: z.string().describe("Workflow version."),
    deliveryChannels: z.array(z.string()).describe("Delivery channels, e.g. delivery, pickup-in-point."),
    randomIdGeneration: z.boolean().describe("Whether subscription order IDs are random."),
    isMultipleInstallmentsEnabledOnCreation: z.boolean(),
    isMultipleInstallmentsEnabledOnUpdate: z.boolean(),
    orderCustomDataAppId: z.string().nullable().describe("App id forwarded as customData."),
    postponeExpiration: z.boolean().describe("Whether subscription expiration can be postponed."),
    manualPriceAllowed: z.boolean().describe("Whether manual prices are allowed on items."),
    useItemPriceFromOriginalOrder: z.boolean().describe("Whether the original order item price is reused."),
  })
  .strict();

const additionalComponentSchema = z
  .object({
    longName: z.string(),
    shortName: z.string(),
    types: z.array(z.string()),
  })
  .strict();

const addressSchema = z
  .object({
    addressId: z.string(),
    street: z.string(),
    number: z.string(),
    complement: z.string(),
    neighborhood: z.string(),
    city: z.string(),
    state: z.string(),
    country: z.string(),
    postalCode: z.string(),
    reference: z.string(),
    formattedAddress: z.string(),
    additionalComponents: z.array(additionalComponentSchema),
    geoCoordinate: z.array(z.number().int()),
    receiverName: z.string(),
    addressType: z.string(),
    addressName: z.string(),
  })
  .strict();

const subscriptionAddressSchema = z
  .object({
    addressId: z.string(),
    street: z.string(),
    number: z.string(),
    complement: z.string().nullable(),
    neighborhood: z.string(),
    city: z.string(),
    state: z.string(),
    country: z.string(),
    postalCode: z.string(),
    reference: z.string().nullable(),
    formattedAddress: z.string().nullable(),
    additionalComponents: z.string().nullable(),
    geoCoordinate: z.string().nullable(),
    receiverName: z.string(),
    addressType: z.string(),
    addressName: z.string(),
  })
  .strict();

const skuSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    productName: z.string(),
    imageUrl: z.string(),
    detailUrl: z.string(),
    nameComplete: z.string(),
  })
  .strict();

const itemSchema = z
  .object({
    sku: skuSchema,
    quantity: z.number().int(),
    priceAtSubscriptionDate: z.number().int(),
    sellingPrice: z.number().int(),
    endpoint: z.string(),
  })
  .strict();

const metadataSchema = z
  .object({
    name: z.string(),
    properties: z.record(z.string()).describe("Free-form metadata properties."),
  })
  .strict();

const planSchema = z
  .object({
    frequency: z.object({ periodicity: z.string(), interval: z.number().int() }).strict(),
    validity: z.object({ begin: z.string(), end: z.string() }).strict(),
    type: z.string(),
  })
  .strict();

const purchaseSettingsSchema = z
  .object({
    purchaseDay: z.string(),
    paymentMethod: z
      .object({ paymentSystem: z.string(), paymentAccountId: z.string() })
      .strict(),
    seller: z.string(),
    salesChannel: z.string(),
    selectedSla: z.string(),
    currencyCode: z.string(),
  })
  .strict();

const subscriptionFields = {
  plan: planSchema,
  purchaseSettings: purchaseSettingsSchema,
  shippingAddress: addressSchema,
  status: z.string(),
  isSkipped: z.boolean(),
  metadata: z.array(metadataSchema),
};

const subscriptionItemSchema = itemSchema
  .extend({
    SubscriptionId: z.string(),
    cycleCount: z.number().int(),
    status: z.string(),
    createdAt: z.string(),
    lastUpdate: z.string(),
    originalOrderId: z.string(),
    originalItemIndex: z.number().int(),
    metadata: z.array(metadataSchema),
    isSkipped: z.boolean(),
  })
  .strict();

const updateGroupBodySchema = z.object({
  ...subscriptionFields,
  item: z.array(subscriptionItemSchema),
});

const updateSubscriptionBodySchema = z.object({
  ...subscriptionFields,
  item: itemSchema,
});

const nextPurchaseSchema = z
  .object({ dateStr: z.string().min(1).describe("Reference date in yyyyMMdd format.") })
  .strict();

const customerSchema = z
  .object({ customerId: z.string().min(1).describe("Customer ID.") })
  .strict();

const retrySchema = z
  .object({
    groupId: z.string().min(1).describe("Subscription group ID."),
    instanceId: z.string().min(1).describe("Subscription instance ID."),
  })
  .strict();

const reportIdSchema = z
  .object({ reportId: z.string().min(1).describe("Report ID.") })
  .strict();

function textResult(data: JsonValue): McpToolResult {
  const text = data === undefined ? "OK" : typeof data === "string" ? data : JSON.stringify(data);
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

interface ToolMeta {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

function defineTool<Schema extends z.ZodTypeAny>(
  meta: ToolMeta,
  inputSchema: Schema,
  execute: (input: z.infer<Schema>) => Promise<JsonValue>
): McpTool {
  return {
    ...meta,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      try {
        return textResult(await execute(parsed.data));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: SubscriptionsClient): readonly McpTool[] {
  return [
    defineTool(
      {
        name: "get_report_status_by_id",
        description: "Get the status of a Subscriptions report by its report ID.",
        method: "GET",
        path: "/report/reportStatus/{reportId}",
        operationId: "GetreportstatusbyID",
      },
      reportIdSchema,
      (input) => client.getReportStatusById(input)
    ),
    defineTool(
      {
        name: "request_report_by_date",
        description: "Request a report of subscriptions created in a date interval; it is emailed to requesterEmail.",
        method: "GET",
        path: "/report/subscriptionsByDate",
        operationId: "Requestreportbydate",
      },
      reportDateSchema,
      (input) => client.requestReportByDate(input)
    ),
    defineTool(
      {
        name: "request_report_by_status",
        description: "Request a report of subscriptions filtered by a status bitmask; it is emailed to requesterEmail.",
        method: "GET",
        path: "/report/subscriptionsByStatus",
        operationId: "RequestreportbyStatus",
      },
      reportStatusSchema,
      (input) => client.requestReportByStatus(input)
    ),
    defineTool(
      {
        name: "request_report_by_order_date",
        description: "Request a report of subscriptions grouped by order date interval.",
        method: "GET",
        path: "/report/subscriptionsOrderByDate",
        operationId: "Requestreportbyorderdate",
      },
      reportDateSchema,
      (input) => client.requestReportByOrderDate(input)
    ),
    defineTool(
      {
        name: "request_report_by_schedule",
        description: "Request a report of subscriptions scheduled to execute in a date interval.",
        method: "GET",
        path: "/report/subscriptionsScheduled",
        operationId: "Requestreportbyschedule",
      },
      reportDateSchema,
      (input) => client.requestReportBySchedule(input)
    ),
    defineTool(
      {
        name: "request_report_by_update",
        description: "Request a report of subscriptions updated in a date interval.",
        method: "GET",
        path: "/report/subscriptionsUpdated",
        operationId: "Requestreportbyupdate",
      },
      reportDateSchema,
      (input) => client.requestReportByUpdate(input)
    ),
    defineTool(
      {
        name: "get_settings",
        description: "List the current Subscriptions settings of the store.",
        method: "GET",
        path: "/settings",
        operationId: "GetSettings",
      },
      emptySchema,
      () => client.getSettings()
    ),
    defineTool(
      {
        name: "edit_settings",
        description: "Edit the Subscriptions settings of the store and return the stored configuration.",
        method: "POST",
        path: "/settings",
        operationId: "EditSettings",
      },
      settingsSchema,
      (input) => client.editSettings(input as Settings)
    ),
    defineTool(
      {
        name: "get_subscriptions_to_customer",
        description: "Retrieve the subscriptions of a customer by customerId.",
        method: "GET",
        path: "/subscriptions",
        operationId: "Getsubscriptionstocustomer",
      },
      customerSchema,
      (input) => client.getSubscriptionsToCustomer(input)
    ),
    defineTool(
      {
        name: "get_all_subscription_groups",
        description: "Retrieve all subscription groups of the store.",
        method: "GET",
        path: "/subscriptions-group",
        operationId: "GetAllsubscriptiongroup",
      },
      emptySchema,
      () => client.getAllSubscriptionGroups()
    ),
    defineTool(
      {
        name: "get_subscription_group_list",
        description: "Retrieve the list of subscription groups of the store.",
        method: "GET",
        path: "/subscriptions-group/list",
        operationId: "Getsubscriptiongrouplist",
      },
      emptySchema,
      () => client.getSubscriptionGroupList()
    ),
    defineTool(
      {
        name: "get_next_purchase",
        description: "List the next purchases of the store starting from a reference date (yyyyMMdd).",
        method: "GET",
        path: "/subscriptions-group/nextPurchase/{dateStr}",
        operationId: "GetNextpurchase",
      },
      nextPurchaseSchema,
      (input) => client.getNextPurchase(input)
    ),
    defineTool(
      {
        name: "get_simulate_by_group_id",
        description: "Retrieve the simulation of a subscription group by groupId.",
        method: "GET",
        path: "/subscriptions-group/simulate/{groupId}",
        operationId: "GetSimulatebysubscription-group",
      },
      groupIdSchema,
      (input) => client.getSimulateByGroupId(input)
    ),
    defineTool(
      {
        name: "get_subscription_by_group_id",
        description: "List the details of a subscription group by groupId.",
        method: "GET",
        path: "/subscriptions-group/{groupId}",
        operationId: "GetSubscriptionbygroupId",
      },
      groupIdSchema,
      (input) => client.getSubscriptionByGroupId(input)
    ),
    defineTool(
      {
        name: "update_subscription_by_group_id",
        description: "Update the item, plan, purchase settings, address or status of a subscription group.",
        method: "PATCH",
        path: "/subscriptions-group/{groupId}",
        operationId: "UpdateSubscriptionbygroupId",
      },
      groupIdSchema.extend(updateGroupBodySchema.shape).strict(),
      (input) => {
        const { groupId, ...body } = input;
        return client.updateSubscriptionByGroupId({ groupId }, body);
      }
    ),
    defineTool(
      {
        name: "add_item_to_subscription_group",
        description: "Add an SKU to a subscription group by groupId.",
        method: "POST",
        path: "/subscriptions-group/{groupId}/additem",
        operationId: "Additemsubscription-groupId",
      },
      groupIdSchema.extend(itemSchema.shape).strict(),
      (input) => {
        const { groupId, ...body } = input;
        return client.addItemToSubscriptionGroup({ groupId }, body);
      }
    ),
    defineTool(
      {
        name: "get_addresses_by_group_id",
        description: "List the addresses linked to a subscription group by groupId.",
        method: "GET",
        path: "/subscriptions-group/{groupId}/addresses",
        operationId: "GetaddressesbygroupId",
      },
      groupIdSchema,
      (input) => client.getAddressesByGroupId(input)
    ),
    defineTool(
      {
        name: "insert_addresses_by_group_id",
        description: "Insert an address into a subscription group by groupId.",
        method: "POST",
        path: "/subscriptions-group/{groupId}/addresses",
        operationId: "InsertAddressesbygroupId",
      },
      groupIdSchema.extend(addressSchema.shape).strict(),
      (input) => {
        const { groupId, ...address } = input;
        return client.insertAddressesByGroupId({ groupId }, address);
      }
    ),
    defineTool(
      {
        name: "cancel_subscription_by_group_id",
        description: "Cancel a subscription group by groupId. This operation cannot be rolled back.",
        method: "PATCH",
        path: "/subscriptions-group/{groupId}/cancel",
        operationId: "CancelSubscriptionbygroupId",
      },
      groupIdSchema,
      (input) => client.cancelSubscriptionByGroupId(input)
    ),
    defineTool(
      {
        name: "get_config_by_group_id",
        description: "Retrieve the configuration of a subscription group by groupId.",
        method: "GET",
        path: "/subscriptions-group/{groupId}/config",
        operationId: "GetConfigsubscriptionsgroup",
      },
      groupIdSchema,
      (input) => client.getConfigByGroupId(input)
    ),
    defineTool(
      {
        name: "get_conversation_message_by_group_id",
        description: "Retrieve the conversation message of a subscription group by groupId.",
        method: "GET",
        path: "/subscriptions-group/{groupId}/conversation-message",
        operationId: "GetConversationMessagebygroupId",
      },
      groupIdSchema,
      (input) => client.getConversationMessageByGroupId(input)
    ),
    defineTool(
      {
        name: "get_frequency_options_by_group_id",
        description: "List the frequency options of a subscription group by groupId.",
        method: "GET",
        path: "/subscriptions-group/{groupId}/frequency-options",
        operationId: "GetfrequencyoptionsbygroupId",
      },
      groupIdSchema,
      (input) => client.getFrequencyOptionsByGroupId(input)
    ),
    defineTool(
      {
        name: "get_payment_systems_by_group_id",
        description: "Retrieve the payment system information of a subscription group by groupId.",
        method: "GET",
        path: "/subscriptions-group/{groupId}/payment-systems",
        operationId: "GetpaymentSystembygroupId",
      },
      groupIdSchema,
      (input) => client.getPaymentSystemsByGroupId(input)
    ),
    defineTool(
      {
        name: "get_will_create_by_group_id",
        description: "List the subscription groups flagged as 'will create' by groupId.",
        method: "GET",
        path: "/subscriptions-group/{groupId}/will-create",
        operationId: "GetwillcreatebygroupId",
      },
      groupIdSchema,
      (input) => client.getWillCreateByGroupId(input)
    ),
    defineTool(
      {
        name: "retry_subscription_by_group_id",
        description: "Retry a subscription instance of a subscription group, filtered by groupId and instanceId.",
        method: "POST",
        path: "/subscriptions-group/{groupid}/instances/{instanceId}/retry",
        operationId: "RetrysubscriptionbygroupId",
      },
      retrySchema,
      (input) => client.retrySubscriptionByGroupId(input)
    ),
    defineTool(
      {
        name: "get_subscription_list",
        description: "Retrieve the list of subscriptions linked to the store.",
        method: "GET",
        path: "/subscriptions/list",
        operationId: "GetSubscriptionList",
      },
      emptySchema,
      () => client.getSubscriptionList()
    ),
    defineTool(
      {
        name: "get_subscription_by_id",
        description: "List the details of a subscription by subscriptionId.",
        method: "GET",
        path: "/subscriptions/{subscriptionId}",
        operationId: "GetsubscriptionbyId",
      },
      subscriptionIdSchema,
      (input) => client.getSubscriptionById(input)
    ),
    defineTool(
      {
        name: "update_subscription_by_subscription_id",
        description: "Update, add or alter the data of a subscription by subscriptionId.",
        method: "PATCH",
        path: "/subscriptions/{subscriptionId}",
        operationId: "UpdateSubscriptionsbySubscriptionId",
      },
      subscriptionIdSchema.extend(updateSubscriptionBodySchema.shape).strict(),
      (input) => {
        const { subscriptionId, ...body } = input;
        return client.updateSubscriptionBySubscriptionId({ subscriptionId }, body);
      }
    ),
    defineTool(
      {
        name: "insert_addresses_for_subscription",
        description: "Insert addresses that complement the details of a subscription.",
        method: "POST",
        path: "/subscriptions/{subscriptionId}/addresses",
        operationId: "InsertAddressesforSubscription",
      },
      subscriptionIdSchema
        .extend({ addresses: z.array(subscriptionAddressSchema).min(1) })
        .strict(),
      (input) => client.insertAddressesForSubscription({ subscriptionId: input.subscriptionId }, input.addresses)
    ),
    defineTool(
      {
        name: "cancel_subscriptions_by_subscription_id",
        description: "Cancel every subscription of a subscription group by subscriptionId. There is no rollback.",
        method: "PATCH",
        path: "/subscriptions/{subscriptionId}/cancel",
        operationId: "CancelSubscriptionsbySubscriptionId",
      },
      subscriptionIdSchema,
      (input) => client.cancelSubscriptionsBySubscriptionId(input)
    ),
    defineTool(
      {
        name: "get_frequency_options_by_subscription_id",
        description: "List the frequency options of a subscription by subscriptionId.",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/frequency-options",
        operationId: "GetfrequencyoptionsbysubscriptionId",
      },
      subscriptionIdSchema,
      (input) => client.getFrequencyOptionsBySubscriptionId(input)
    ),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SubscriptionsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SubscriptionsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SubscriptionsClient());

export type { ClientOptions };
