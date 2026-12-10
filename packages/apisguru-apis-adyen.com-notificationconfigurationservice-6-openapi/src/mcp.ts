/**
 * Semantic MCP server for the Adyen Notification Configuration API (v6).
 * Each tool carries a strict Zod input schema and an executable handler
 * wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  NotificationConfigurationClient,
  type CreateNotificationConfigurationRequest,
  type DeleteNotificationConfigurationRequest,
  type EmptyRequest,
  type EventType,
  type GenericResponse,
  type GetNotificationConfigurationListResponse,
  type GetNotificationConfigurationRequest,
  type GetNotificationConfigurationResponse,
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
] as const satisfies readonly EventType[];

const eventTypeSchema = z.enum(EVENT_TYPES);

const eventConfigurationSchema = z
  .object({
    eventType: eventTypeSchema.describe("The type of event."),
    includeMode: z
      .enum(["EXCLUDE", "INCLUDE"])
      .describe("INCLUDE sends the event type, EXCLUDE suppresses it."),
  })
  .strict();

const configurationDetailsSchema = z
  .object({
    active: z.boolean().optional().describe("Whether the notification subscription is active."),
    apiVersion: z.number().int().optional().describe("The notification version to subscribe to."),
    description: z.string().optional().describe("A description of the configuration."),
    eventConfigs: z.array(eventConfigurationSchema).optional(),
    hmacSignatureKey: z
      .string()
      .regex(/^[0-9a-fA-F]{64}$/, "Must be a 32-byte hex-encoded string")
      .optional()
      .describe("32-byte hex-encoded key used to sign notifications."),
    notificationId: z.number().int().optional().describe("Adyen-generated ID of an existing configuration."),
    notifyPassword: z.string().optional(),
    notifyURL: z.string().optional().describe("The URL notifications are sent to."),
    notifyUsername: z.string().optional(),
    sslProtocol: z.enum(["TLSv12", "TLSv13"]).optional(),
  })
  .strict();

export const createNotificationConfigurationInput = z
  .object({
    configurationDetails: configurationDetailsSchema.describe(
      "Details of the prospective notification subscription configuration."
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
    notificationId: z.number().int().describe("The ID of the notification subscription configuration to retrieve."),
  })
  .strict();

export const getNotificationConfigurationListInput = z.object({}).strict();

export const testNotificationConfigurationInput = z
  .object({
    eventTypes: z.array(eventTypeSchema).optional().describe("The event types to test; all when omitted."),
    notificationId: z.number().int().describe("The ID of the notification subscription configuration to test."),
  })
  .strict();

export const updateNotificationConfigurationInput = z
  .object({
    configurationDetails: configurationDetailsSchema.describe(
      "Details of the notification subscription configuration to be updated."
    ),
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

function toDetails(
  parsed: z.infer<typeof configurationDetailsSchema>
): CreateNotificationConfigurationRequest["configurationDetails"] {
  return {
    ...(parsed.active !== undefined ? { active: parsed.active } : {}),
    ...(parsed.apiVersion !== undefined ? { apiVersion: parsed.apiVersion } : {}),
    ...(parsed.description !== undefined ? { description: parsed.description } : {}),
    ...(parsed.eventConfigs !== undefined ? { eventConfigs: parsed.eventConfigs } : {}),
    ...(parsed.hmacSignatureKey !== undefined ? { hmacSignatureKey: parsed.hmacSignatureKey } : {}),
    ...(parsed.notificationId !== undefined ? { notificationId: parsed.notificationId } : {}),
    ...(parsed.notifyPassword !== undefined ? { notifyPassword: parsed.notifyPassword } : {}),
    ...(parsed.notifyURL !== undefined ? { notifyURL: parsed.notifyURL } : {}),
    ...(parsed.notifyUsername !== undefined ? { notifyUsername: parsed.notifyUsername } : {}),
    ...(parsed.sslProtocol !== undefined ? { sslProtocol: parsed.sslProtocol } : {}),
  };
}

export function createMcpTools(config: SDKConfig = {}): MCPTool[] {
  const client = new NotificationConfigurationClient(config);
  return [
    {
      name: "createNotificationConfiguration",
      description: "Subscribe to notifications by creating a notification subscription configuration.",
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
      description: "Delete existing notification subscription configurations by their IDs.",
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
      description: "Return the details of a single notification subscription configuration.",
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
      description: "Return every notification subscription configuration of the executing user's platform.",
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
      description: "Send test notifications for a configuration to verify the endpoint responds correctly.",
      method: "POST",
      path: "/testNotificationConfiguration",
      inputSchema: testNotificationConfigurationInput,
      handler: async (input: unknown): Promise<TestNotificationConfigurationResponse> => {
        const parsed = testNotificationConfigurationInput.parse(input);
        const body: TestNotificationConfigurationRequest = {
          notificationId: parsed.notificationId,
          ...(parsed.eventTypes !== undefined ? { eventTypes: parsed.eventTypes } : {}),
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
