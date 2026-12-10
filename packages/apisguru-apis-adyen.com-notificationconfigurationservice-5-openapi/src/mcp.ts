/**
 * Semantic MCP server for the Adyen Notification Configuration API (v5).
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

const eventConfigSchema = z
  .object({
    eventType: eventTypeSchema.describe("The type of event to send or exclude."),
    includeMode: z.enum(["EXCLUDE", "INCLUDE"]).describe("Whether the event type is sent (INCLUDE) or suppressed (EXCLUDE)."),
  })
  .strict();

const configurationDetailsSchema = z
  .object({
    active: z.boolean().optional().describe("Whether the notification subscription is active."),
    apiVersion: z.number().int().optional().describe("Notification API version to subscribe to."),
    description: z.string().optional().describe("Human readable description of the configuration."),
    eventConfigs: z.array(eventConfigSchema).optional().describe("Event types and their subscription settings."),
    hmacSignatureKey: z
      .string()
      .regex(/^[0-9a-fA-F]{64}$/)
      .optional()
      .describe("32-byte hex-encoded key used to HMAC-sign notification bodies."),
    notificationId: z.number().int().optional().describe("Adyen-generated ID, required when updating."),
    notifyPassword: z.string().optional().describe("Password used to reach the notifyURL."),
    notifyURL: z.string().min(1).optional().describe("URL that receives the notifications."),
    notifyUsername: z.string().optional().describe("Username used to reach the notifyURL."),
    sslProtocol: z.enum(["TLSv12", "TLSv13"]).optional().describe("SSL protocol employed by the endpoint."),
  })
  .strict();

export const createNotificationConfigurationInput = z
  .object({ configurationDetails: configurationDetailsSchema })
  .strict();

export const deleteNotificationConfigurationsInput = z
  .object({
    notificationIds: z.array(z.number().int()).min(1).describe("IDs of the notification subscription configurations to delete."),
  })
  .strict();

export const getNotificationConfigurationInput = z
  .object({ notificationId: z.number().int().describe("ID of the configuration whose details are retrieved.") })
  .strict();

export const getNotificationConfigurationListInput = z.object({}).strict();

export const testNotificationConfigurationInput = z
  .object({
    eventTypes: z.array(eventTypeSchema).optional().describe("Event types to test; all configured types when omitted."),
    notificationId: z.number().int().describe("ID of the configuration to test."),
  })
  .strict();

export const updateNotificationConfigurationInput = z
  .object({ configurationDetails: configurationDetailsSchema })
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
  const client = new NotificationConfigurationClient(config);
  return [
    {
      name: "createNotificationConfiguration",
      description: "Subscribe to platform notifications for a set of event types delivered to a webhook URL.",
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
      description: "Delete existing notification subscription configurations by their notification IDs.",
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
      description: "List every notification subscription configuration of the platform of the executing user.",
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
      description: "Send test notifications for an existing configuration and report the exchange messages.",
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
      description: "Update an existing notification subscription configuration, replacing the event type list.",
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
