/**
 * Semantic MCP server for the Adyen Notification Configuration API (v2).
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
  type IncludeMode,
  type NotificationConfigurationDetails,
  type NotificationEventConfigurationWrapper,
  type NotificationEventType,
  type SDKConfig,
  type TestNotificationConfigurationRequest,
  type TestNotificationConfigurationResponse,
  type UpdateNotificationConfigurationRequest,
} from "./client";

export const EVENT_TYPES = [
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
] as const satisfies readonly NotificationEventType[];

export const INCLUDE_MODES = ["EXCLUDE", "INCLUDE"] as const satisfies readonly IncludeMode[];

const eventTypeSchema = z.enum(EVENT_TYPES);
const includeModeSchema = z.enum(INCLUDE_MODES);

const eventConfigurationSchema = z
  .object({
    eventType: eventTypeSchema.describe("The type of event to subscribe to."),
    includeMode: includeModeSchema.describe("INCLUDE sends the event type, EXCLUDE sends all other event types."),
  })
  .strict();

const eventConfigurationWrapperSchema = z
  .object({
    NotificationEventConfiguration: eventConfigurationSchema.optional(),
  })
  .strict();

export const notificationConfigurationDetailsSchema = z
  .object({
    active: z.boolean().optional().describe("Whether the notification subscription is active."),
    apiVersion: z.number().int().optional().describe("The version of the notifications you are subscribing to."),
    description: z.string().optional().describe("A description of the notification subscription configuration."),
    eventConfigs: z.array(eventConfigurationWrapperSchema).optional(),
    messageFormat: z.enum(["JSON", "SOAP"]).optional().describe("Deprecated data format of the notification."),
    notificationId: z
      .number()
      .int()
      .optional()
      .describe("Adyen-generated ID, required when updating an existing configuration."),
    notifyPassword: z.string().optional().describe("Password used when accessing the notifyURL."),
    notifyURL: z.string().optional().describe("The URL to which the notifications are sent."),
    notifyUsername: z.string().optional().describe("Username used when accessing the notifyURL."),
    sendActionHeader: z.boolean().optional().describe("Deprecated SOAP action header flag."),
    sslProtocol: z.enum(["TLSv12", "TLSv13"]).optional().describe("SSL protocol employed by the endpoint."),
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
    eventTypes: z.array(eventTypeSchema).optional().describe("The event types to test, all configured when omitted."),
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

function toDetails(value: z.infer<typeof notificationConfigurationDetailsSchema>): NotificationConfigurationDetails {
  const eventConfigs: NotificationEventConfigurationWrapper[] | undefined = value.eventConfigs?.map((wrapper) => {
    const inner = wrapper.NotificationEventConfiguration;
    if (!inner) return {};
    return { NotificationEventConfiguration: { eventType: inner.eventType, includeMode: inner.includeMode } };
  });
  const details: NotificationConfigurationDetails = {};
  if (value.active !== undefined) details.active = value.active;
  if (value.apiVersion !== undefined) details.apiVersion = value.apiVersion;
  if (value.description !== undefined) details.description = value.description;
  if (eventConfigs !== undefined) details.eventConfigs = eventConfigs;
  if (value.messageFormat !== undefined) details.messageFormat = value.messageFormat;
  if (value.notificationId !== undefined) details.notificationId = value.notificationId;
  if (value.notifyPassword !== undefined) details.notifyPassword = value.notifyPassword;
  if (value.notifyURL !== undefined) details.notifyURL = value.notifyURL;
  if (value.notifyUsername !== undefined) details.notifyUsername = value.notifyUsername;
  if (value.sendActionHeader !== undefined) details.sendActionHeader = value.sendActionHeader;
  if (value.sslProtocol !== undefined) details.sslProtocol = value.sslProtocol;
  return details;
}

export function createMcpTools(config: SDKConfig = {}): MCPTool[] {
  const client = new NotificationConfigurationClient(config);
  return [
    {
      name: "createNotificationConfiguration",
      description: "Create a subscription to notifications informing you of events on your platform.",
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
      description: "Delete an existing notification subscription configuration.",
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
      description: "Return the details of the configuration of a notification subscription.",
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
      description: "Return the configurations of all notification subscriptions in the platform of the executing user.",
      method: "POST",
      path: "/getNotificationConfigurationList",
      inputSchema: getNotificationConfigurationListInput,
      handler: async (input: unknown): Promise<GetNotificationConfigurationListResponse> => {
        getNotificationConfigurationListInput.parse(input);
        const body: EmptyRequest = {};
        return client.getNotificationConfigurationList(body);
      },
    },
    {
      name: "testNotificationConfiguration",
      description: "Test an existing notification subscription configuration by generating test notifications.",
      method: "POST",
      path: "/testNotificationConfiguration",
      inputSchema: testNotificationConfigurationInput,
      handler: async (input: unknown): Promise<TestNotificationConfigurationResponse> => {
        const parsed = testNotificationConfigurationInput.parse(input);
        const body: TestNotificationConfigurationRequest = { notificationId: parsed.notificationId };
        if (parsed.eventTypes !== undefined) {
          body.eventTypes = [...parsed.eventTypes];
        }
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
