/**
 * Semantic MCP server for the Adyen Notification Configuration API (v1).
 * Each tool carries a strict Zod input schema and an executable handler
 * wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  NotificationConfigurationClient,
  type CreateNotificationConfigurationRequest,
  type DeleteNotificationConfigurationRequest,
  type EmptyRequest,
  type GenericResponse,
  type GetNotificationConfigurationListResponse,
  type GetNotificationConfigurationRequest,
  type GetNotificationConfigurationResponse,
  type NotificationConfigurationDetails,
  type SDKConfig,
  type TestNotificationConfigurationRequest,
  type TestNotificationConfigurationResponse,
  type UpdateNotificationConfigurationRequest,
} from "./client";

const eventTypeValues = [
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
] as const;

export const eventTypeSchema = z.enum(eventTypeValues);

export const notificationEventConfigurationInput = z
  .object({
    eventType: eventTypeSchema.describe("The type of event."),
    includeMode: z.enum(["EXCLUDE", "INCLUDE"]).describe("Whether the event type is sent to the endpoint."),
  })
  .strict();

export const notificationEventConfigurationWrapperInput = z
  .object({
    NotificationEventConfiguration: notificationEventConfigurationInput.optional(),
  })
  .strict();

export const notificationConfigurationDetailsInput = z
  .object({
    active: z.boolean().optional().describe("Indicates whether the notification subscription is active."),
    apiVersion: z.number().int().optional().describe("The version of the notification to subscribe to."),
    description: z.string().optional().describe("A description of the notification subscription configuration."),
    eventConfigs: z.array(notificationEventConfigurationWrapperInput).optional(),
    messageFormat: z.enum(["JSON", "SOAP"]).optional().describe("The data format of the notification to be sent."),
    notificationId: z.number().int().optional().describe("Adyen-generated ID for the entry."),
    notifyPassword: z.string().optional().describe("The password used when accessing the notifyURL."),
    notifyURL: z.string().optional().describe("The URL to which the notifications are to be sent."),
    notifyUsername: z.string().optional().describe("The username used when accessing the notifyURL."),
    sendActionHeader: z.boolean().optional().describe("Indicates whether an action header should be included."),
    sslProtocol: z.enum(["TLSv12", "TLSv13"]).optional().describe("The SSL protocol employed by the endpoint."),
  })
  .strict();

export const createNotificationConfigurationInput = z
  .object({
    configurationDetails: notificationConfigurationDetailsInput.describe(
      "Details of the prospective notification subscription configuration."
    ),
  })
  .strict();

export const updateNotificationConfigurationInput = createNotificationConfigurationInput;

export const getNotificationConfigurationInput = z
  .object({
    notificationId: z.number().int().describe("The ID of the notification subscription configuration to retrieve."),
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

export const testNotificationConfigurationInput = z
  .object({
    eventTypes: z.array(eventTypeSchema).optional().describe("The event types to test."),
    notificationId: z.number().int().describe("The ID of the notification subscription configuration to be tested."),
  })
  .strict();

export const emptyRequestInput = z.object({}).strict();

export interface MCPTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown) => Promise<unknown>;
}

function toDetails(value: z.infer<typeof notificationConfigurationDetailsInput>): NotificationConfigurationDetails {
  return {
    ...(value.active !== undefined ? { active: value.active } : {}),
    ...(value.apiVersion !== undefined ? { apiVersion: value.apiVersion } : {}),
    ...(value.description !== undefined ? { description: value.description } : {}),
    ...(value.eventConfigs !== undefined ? { eventConfigs: value.eventConfigs } : {}),
    ...(value.messageFormat !== undefined ? { messageFormat: value.messageFormat } : {}),
    ...(value.notificationId !== undefined ? { notificationId: value.notificationId } : {}),
    ...(value.notifyPassword !== undefined ? { notifyPassword: value.notifyPassword } : {}),
    ...(value.notifyURL !== undefined ? { notifyURL: value.notifyURL } : {}),
    ...(value.notifyUsername !== undefined ? { notifyUsername: value.notifyUsername } : {}),
    ...(value.sendActionHeader !== undefined ? { sendActionHeader: value.sendActionHeader } : {}),
    ...(value.sslProtocol !== undefined ? { sslProtocol: value.sslProtocol } : {}),
  };
}

export function createMcpTools(config: SDKConfig = {}): MCPTool[] {
  const client = new NotificationConfigurationClient(config);
  return [
    {
      name: "createNotificationConfiguration",
      description: "Subscribe a marketplace endpoint to Adyen event notifications.",
      method: "POST",
      path: "/createNotificationConfiguration",
      inputSchema: createNotificationConfigurationInput,
      handler: async (input: unknown): Promise<GetNotificationConfigurationResponse> => {
        const parsed = createNotificationConfigurationInput.parse(input);
        const body: CreateNotificationConfigurationRequest = {
          configurationDetails: toDetails(parsed.configurationDetails),
        };
        return client.createNotificationConfiguration(body);
      },
    },
    {
      name: "deleteNotificationConfigurations",
      description: "Delete existing notification subscription configurations by ID.",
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
      description: "Fetch the details of a single notification subscription configuration.",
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
      description: "List every notification subscription configuration of the executing user.",
      method: "POST",
      path: "/getNotificationConfigurationList",
      inputSchema: emptyRequestInput,
      handler: async (input: unknown): Promise<GetNotificationConfigurationListResponse> => {
        emptyRequestInput.parse(input);
        const body: EmptyRequest = {};
        return client.getNotificationConfigurationList(body);
      },
    },
    {
      name: "testNotificationConfiguration",
      description: "Send test notifications for an existing notification subscription configuration.",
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
      description: "Update an existing notification subscription configuration.",
      method: "POST",
      path: "/updateNotificationConfiguration",
      inputSchema: updateNotificationConfigurationInput,
      handler: async (input: unknown): Promise<GetNotificationConfigurationResponse> => {
        const parsed = updateNotificationConfigurationInput.parse(input);
        const body: UpdateNotificationConfigurationRequest = {
          configurationDetails: toDetails(parsed.configurationDetails),
        };
        return client.updateNotificationConfiguration(body);
      },
    },
  ];
}

export const MCP_TOOLS: readonly MCPTool[] = createMcpTools();

export function findTool(name: string): MCPTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
