/**
 * Semantic MCP server for the Adyen Notification Configuration API (v4).
 * Each tool carries a strict Zod input schema and an executable handler
 * wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  NotificationServiceClient,
  type CreateNotificationConfigurationRequest,
  type DeleteNotificationConfigurationRequest,
  type EmptyRequest,
  type GenericResponse,
  type GetNotificationConfigurationListResponse,
  type GetNotificationConfigurationRequest,
  type GetNotificationConfigurationResponse,
  type SDKConfig,
  type TestNotificationConfigurationRequest,
  type TestNotificationConfigurationResponse,
  type UpdateNotificationConfigurationRequest,
} from "./client";

export const eventTypeSchema = z.enum([
  "ACCOUNT_CLOSED",
  "ACCOUNT_CREATED",
  "ACCOUNT_FUNDS_BELOW_THRESHOLD",
  "ACCOUNT_HOLDER_CREATED",
  "ACCOUNT_HOLDER_LIMIT_REACHED",
  "ACCOUNT_HOLDER_MIGRATED",
  "ACCOUNT_HOLDER_PAYOUT",
  "ACCOUNT_HOLDER_STATUS_CHANGE",
  "ACCOUNT_HOLDER_STORE_STATUS_CHANGE",
  "ACCOUNT_HOLDER_UPCOMING_DEADLINE",
  "ACCOUNT_HOLDER_UPDATED",
  "ACCOUNT_HOLDER_VERIFICATION",
  "ACCOUNT_UPDATED",
  "BENEFICIARY_SETUP",
  "COMPENSATE_NEGATIVE_BALANCE",
  "DIRECT_DEBIT_INITIATED",
  "FUNDS_MIGRATED",
  "PAYMENT_FAILURE",
  "PENDING_CREDIT",
  "REFUND_FUNDS_TRANSFER",
  "REPORT_AVAILABLE",
  "SCHEDULED_REFUNDS",
  "SCORE_SIGNAL_TRIGGERED",
  "TRANSFER_FUNDS",
  "TRANSFER_NOT_PAIDOUT_TRANSFERS",
]);

export const notificationEventConfigurationSchema = z
  .object({
    eventType: eventTypeSchema.describe("The type of event."),
    includeMode: z.enum(["EXCLUDE", "INCLUDE"]).describe("Whether the event type is sent or excluded."),
  })
  .strict();

export const notificationEventConfigurationWrapperSchema = z
  .object({
    NotificationEventConfiguration: notificationEventConfigurationSchema.optional(),
  })
  .strict();

export const notificationConfigurationDetailsSchema = z
  .object({
    active: z.boolean().optional().describe("Indicates whether the notification subscription is active."),
    apiVersion: z.number().int().optional().describe("The version of the notification to which you are subscribing."),
    description: z.string().optional().describe("A description of the notification subscription configuration."),
    eventConfigs: z
      .array(notificationEventConfigurationWrapperSchema)
      .optional()
      .describe("Contains objects that define event types and their subscription settings."),
    messageFormat: z.enum(["JSON", "SOAP"]).optional().describe("The data format of the notification to be sent."),
    notificationId: z
      .number()
      .int()
      .optional()
      .describe("Adyen-generated ID for the entry, required when updating an existing configuration."),
    notifyPassword: z.string().optional().describe("The password to use when accessing the notifyURL."),
    notifyURL: z.string().optional().describe("The URL to which the notifications are to be sent."),
    notifyUsername: z.string().optional().describe("The username to use when accessing the notifyURL."),
    sendActionHeader: z.boolean().optional().describe("Indicates whether an action header should be included."),
    sslProtocol: z.enum(["TLSv12", "TLSv13"]).optional().describe("The SSL protocol employed by the endpoint."),
  })
  .strict();

export const createNotificationConfigurationInput = z
  .object({
    configurationDetails: notificationConfigurationDetailsSchema.describe(
      "Details of the prospective notification subscription configuration."
    ),
  })
  .strict();

export const updateNotificationConfigurationInput = z
  .object({
    configurationDetails: notificationConfigurationDetailsSchema.describe(
      "Details of the notification subscription configuration to be updated."
    ),
  })
  .strict();

export const deleteNotificationConfigurationsInput = z
  .object({
    notificationIds: z
      .array(z.number().int())
      .min(1)
      .describe("A list of IDs of the notification subscription configurations to be deleted."),
  })
  .strict();

export const getNotificationConfigurationInput = z
  .object({
    notificationId: z
      .number()
      .int()
      .describe("The ID of the notification subscription configuration whose details are to be retrieved."),
  })
  .strict();

export const getNotificationConfigurationListInput = z.object({}).strict();

export const testNotificationConfigurationInput = z
  .object({
    eventTypes: z.array(eventTypeSchema).optional().describe("The event types to test."),
    notificationId: z.number().int().describe("The ID of the notification subscription configuration to be tested."),
  })
  .strict();

export interface MCPTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown) => Promise<unknown>;
}

export function createMcpTools(config: SDKConfig = {}): MCPTool[] {
  const client = new NotificationServiceClient(config);
  return [
    {
      name: "createNotificationConfiguration",
      description:
        "Creates a subscription to notifications informing you of events on your platform, delivered to the configured URL.",
      method: "POST",
      path: "/createNotificationConfiguration",
      inputSchema: createNotificationConfigurationInput,
      handler: async (input: unknown): Promise<GetNotificationConfigurationResponse> => {
        const parsed = createNotificationConfigurationInput.parse(input);
        const body: CreateNotificationConfigurationRequest = { configurationDetails: parsed.configurationDetails };
        return client.createNotificationConfiguration(body);
      },
    },
    {
      name: "deleteNotificationConfigurations",
      description:
        "Deletes existing notification subscription configurations so no further event notifications are sent.",
      method: "POST",
      path: "/deleteNotificationConfigurations",
      inputSchema: deleteNotificationConfigurationsInput,
      handler: async (input: unknown): Promise<GenericResponse> => {
        const parsed = deleteNotificationConfigurationsInput.parse(input);
        const body: DeleteNotificationConfigurationRequest = { notificationIds: parsed.notificationIds };
        return client.deleteNotificationConfigurations(body);
      },
    },
    {
      name: "getNotificationConfiguration",
      description: "Returns the details of the configuration of a single notification subscription.",
      method: "POST",
      path: "/getNotificationConfiguration",
      inputSchema: getNotificationConfigurationInput,
      handler: async (input: unknown): Promise<GetNotificationConfigurationResponse> => {
        const parsed = getNotificationConfigurationInput.parse(input);
        const body: GetNotificationConfigurationRequest = { notificationId: parsed.notificationId };
        return client.getNotificationConfiguration(body);
      },
    },
    {
      name: "getNotificationConfigurationList",
      description:
        "Returns the details of the configurations of all of the notification subscriptions in the platform of the executing user.",
      method: "POST",
      path: "/getNotificationConfigurationList",
      inputSchema: getNotificationConfigurationListInput,
      handler: async (input: unknown): Promise<GetNotificationConfigurationListResponse> => {
        getNotificationConfigurationListInput.parse(input ?? {});
        const body: EmptyRequest = {};
        return client.getNotificationConfigurationList(body);
      },
    },
    {
      name: "testNotificationConfiguration",
      description:
        "Tests an existing notification subscription configuration by generating and sending a test notification per event type.",
      method: "POST",
      path: "/testNotificationConfiguration",
      inputSchema: testNotificationConfigurationInput,
      handler: async (input: unknown): Promise<TestNotificationConfigurationResponse> => {
        const parsed = testNotificationConfigurationInput.parse(input);
        const body: TestNotificationConfigurationRequest = {
          notificationId: parsed.notificationId,
          ...(parsed.eventTypes ? { eventTypes: parsed.eventTypes } : {}),
        };
        return client.testNotificationConfiguration(body);
      },
    },
    {
      name: "updateNotificationConfiguration",
      description:
        "Updates an existing notification subscription configuration, overwriting the previous event type configuration.",
      method: "POST",
      path: "/updateNotificationConfiguration",
      inputSchema: updateNotificationConfigurationInput,
      handler: async (input: unknown): Promise<GetNotificationConfigurationResponse> => {
        const parsed = updateNotificationConfigurationInput.parse(input);
        const body: UpdateNotificationConfigurationRequest = { configurationDetails: parsed.configurationDetails };
        return client.updateNotificationConfiguration(body);
      },
    },
  ];
}

export const MCP_TOOLS: readonly MCPTool[] = createMcpTools();

export function findTool(name: string): MCPTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
