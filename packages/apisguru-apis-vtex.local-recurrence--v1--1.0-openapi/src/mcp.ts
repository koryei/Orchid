import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AddrecurrenceitemRequest,
  type ClientOptions,
  type ReindexrecurrenceRequest,
  type UpdaterecurrenceRequest,
  type UpdaterecurrencesettingsRequest,
  type UpdatepartialrecurrenceRequest,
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

/** Semantic MCP server exposing every operation of the VTEX Recurrence v1 API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-vtex.local-recurrence--v1--1.0-openapi";
const SERVER_VERSION = "0.0.1";

const frequencySchema = z
  .object({
    interval: z.number().int().describe("Number of periods between each subscription cycle"),
    periodicity: z
      .string()
      .min(1)
      .describe("Cycle period, e.g. daily, weekly, monthly, biweekly or yearly"),
  })
  .strict();

const itemSchema = z
  .object({
    frequency: frequencySchema,
    quantity: z.number().int().describe("Quantity of the SKU in the subscription"),
    seller: z.string().min(1).describe("Seller id that fulfils the SKU"),
    shippingAddressId: z.string().min(1).describe("Address id used to ship the item"),
    sku: z.string().min(1).describe("SKU id of the subscribed product"),
  })
  .strict();

const recurrenceIdSchema = z
  .string()
  .min(1)
  .describe("Unique identifier of the subscription (formerly recurrence)");

const listSchema = z
  .object({
    email: z.string().min(1).optional().describe("Filter subscriptions by customer email"),
    cycleStatus: z
      .string()
      .min(1)
      .optional()
      .describe("Filter subscriptions that failed on the last execution cycle"),
  })
  .strict();

const updateSchema = z
  .object({
    deliveryDay: z.number().int().describe("Day of the month used for delivery"),
    deliveryWeekday: z.string().min(1).describe("Weekday used for delivery, e.g. Friday"),
    email: z.string().min(1).describe("Customer email that owns the subscription"),
    items: z.array(itemSchema).min(1).describe("Items that compose the subscription"),
    paymentAccountId: z.string().min(1).describe("Payment account used to charge the cycle"),
  })
  .strict();

const emptySchema = z.object({}).strict();

const settingsSchema = z
  .object({
    salesChannel: z.string().min(1).describe("Sales channel the subscriptions are bound to"),
    defaultSLA: z.string().min(1).describe("Default shipping SLA, e.g. Normal"),
  })
  .strict();

const byIdSchema = z.object({ recurrenceId: recurrenceIdSchema }).strict();

const partialUpdateSchema = z
  .object({
    recurrenceId: recurrenceIdSchema,
    deliveryDay: z.number().int().describe("Day of the month used for delivery"),
    deliveryWeekday: z.string().min(1).describe("Weekday used for delivery, e.g. Monday"),
    status: z.string().min(1).describe("Subscription status, e.g. active or inactive"),
  })
  .strict();

const addItemSchema = z
  .object({
    recurrenceId: recurrenceIdSchema,
    items: z.array(itemSchema).min(1).describe("Items appended to the subscription"),
  })
  .strict();

const reindexSchema = z
  .object({
    recurrenceId: recurrenceIdSchema,
    frequency: frequencySchema,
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
      name: "get_subscriptions",
      description:
        "List Subscriptions (formerly recurrences) from GET /subscriptions, optionally filtered by customer email or by the status of the last execution cycle.",
      method: "GET",
      path: "/subscriptions",
      operationId: "GetRecurrencebyemail",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          client.getSubscriptions({ email: parsed.email, cycleStatus: parsed.cycleStatus })
        ),
    },
    {
      name: "update_subscription",
      description:
        "Update the details of a Subscription (formerly recurrence) with PUT /subscriptions.",
      method: "PUT",
      path: "/subscriptions",
      operationId: "Updaterecurrence",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed) =>
          client.updateSubscription(parsed as UpdaterecurrenceRequest)
        ),
    },
    {
      name: "get_self_subscription",
      description: "List the details of the caller's own Subscription from GET /subscriptions/me.",
      method: "GET",
      path: "/subscriptions/me",
      operationId: "Getselfrecurrence",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getSelfSubscription()),
    },
    {
      name: "get_subscription_settings",
      description: "Retrieve the store's Subscription settings from GET /subscriptions/settings.",
      method: "GET",
      path: "/subscriptions/settings",
      operationId: "Getrecurrencesettings",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getSettings()),
    },
    {
      name: "update_subscription_settings",
      description:
        "Update the store's Subscription settings by salesChannel and defaultSLA with PUT /subscriptions/settings.",
      method: "PUT",
      path: "/subscriptions/settings",
      operationId: "Updaterecurrencesettings",
      inputSchema: settingsSchema,
      handler: (input) =>
        run(settingsSchema, input, async (parsed) =>
          client.updateSettings(parsed as UpdaterecurrencesettingsRequest)
        ),
    },
    {
      name: "get_subscription_by_id",
      description: "Retrieve a Subscription by recurrenceId from GET /subscriptions/{recurrenceId}.",
      method: "GET",
      path: "/subscriptions/{recurrenceId}",
      operationId: "GetRecurrencebyrecurrenceId",
      inputSchema: byIdSchema,
      handler: (input) =>
        run(byIdSchema, input, async (parsed) => client.getSubscription(parsed.recurrenceId)),
    },
    {
      name: "update_subscription_partial",
      description:
        "Update partial information of a Subscription with PATCH /subscriptions/{recurrenceId}.",
      method: "PATCH",
      path: "/subscriptions/{recurrenceId}",
      operationId: "Updatepartialrecurrence",
      inputSchema: partialUpdateSchema,
      handler: (input) =>
        run(partialUpdateSchema, input, async (parsed) => {
          const body: UpdatepartialrecurrenceRequest = {
            deliveryDay: parsed.deliveryDay,
            deliveryWeekday: parsed.deliveryWeekday,
            status: parsed.status,
          };
          return client.updateSubscriptionPartial(parsed.recurrenceId, body);
        }),
    },
    {
      name: "get_subscription_addresses",
      description:
        "Retrieve the addresses attached to a Subscription from GET /subscriptions/{recurrenceId}/addresses.",
      method: "GET",
      path: "/subscriptions/{recurrenceId}/addresses",
      operationId: "Getrecurrenceaddresses",
      inputSchema: byIdSchema,
      handler: (input) =>
        run(byIdSchema, input, async (parsed) => client.getAddresses(parsed.recurrenceId)),
    },
    {
      name: "add_subscription_item",
      description: "Add items to a Subscription with POST /subscriptions/{recurrenceId}/items.",
      method: "POST",
      path: "/subscriptions/{recurrenceId}/items",
      operationId: "Addrecurrenceitem",
      inputSchema: addItemSchema,
      handler: (input) =>
        run(addItemSchema, input, async (parsed) =>
          client.addItem(parsed.recurrenceId, parsed.items as AddrecurrenceitemRequest[])
        ),
    },
    {
      name: "reindex_subscription",
      description:
        "Alter the frequency of a Subscription by changing period and interval with PATCH /subscriptions/{recurrenceId}/reindex.",
      method: "PATCH",
      path: "/subscriptions/{recurrenceId}/reindex",
      operationId: "Reindexrecurrence",
      inputSchema: reindexSchema,
      handler: (input) =>
        run(reindexSchema, input, async (parsed) => {
          const items: ReindexrecurrenceRequest[] = [{ frequency: parsed.frequency }];
          return client.reindex(parsed.recurrenceId, items);
        }),
    },
    {
      name: "get_payment_accounts",
      description:
        "List the payment accounts of a Subscription from GET /subscriptions/{recurrenceid}/accounts.",
      method: "GET",
      path: "/subscriptions/{recurrenceid}/accounts",
      operationId: "Getpaymentaccounts",
      inputSchema: byIdSchema,
      handler: (input) =>
        run(byIdSchema, input, async (parsed) => client.getPaymentAccounts(parsed.recurrenceId)),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
