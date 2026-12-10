/**
 * Semantic MCP server for the Adyen Notification Configuration API (v3).
 * Each tool carries a strict Zod input schema and an executable handler
 * wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  NOTIFICATION_EVENT_TYPES,
  NotificationConfigurationClient,
  type CreateNotificationConfigurationRequest,
  type DeleteNotificationConfigurationRequest,
  type EmptyRequest,
  type GetNotificationConfigurationListResponse,
  type GetNotificationConfigurationRequest,
  type GetNotificationConfigurationResponse,
  type GenericResponse,
  type NotificationConfigurationDetails,
  type SDKConfig,
  type TestNotificationConfigurationRequest,
  type TestNotificationConfigurationResponse,
  type UpdateNotificationConfigurationRequest,
} from "./client";

const eventTypeSchema = z.enum(NOTIFICATION_EVENT_TYPES);

const includeModeSchema = z.enum(["EXCLUDE", "INCLUDE"]);

const eventConfigurationSchema = z
  .object({
    eventType: eventTypeSchema.describe("The type of event to include or exclude."),
    includeMode: includeModeSchema.describe("INCLUDE sends the event, EXCLUDE sends every other event."),
  })
  .strict();

const eventConfigurationWrapperSchema = z
  .object({
    NotificationEventConfiguration: eventConfigurationSchema.optional(),
  })
  .strict();

export const notificationConfigurationDetailsInput = z
  .object({
    active: z.boolean().optional().describe("Whether the notification subscription is active."),
    apiVersion: z.number().int().optional().describe("Notification payload version to subscribe to."),
    description: z.string().optional().describe("Human readable description of the configuration."),
    eventConfigs: z
      .array(eventConfigurationWrapperSchema)
      .optional()
      .describe("Event types and their subscription settings."),
    messageFormat: z.enum(["JSON", "SOAP"]).optional().describe("Deprecated data format of the notification."),
    notificationId: z
      .number()
      .int()
      .optional()
      .describe("Adyen-generated identifier, required when updating an existing configuration."),
    notifyPassword: z.string().optional().describe("Password used to access the notify URL."),
    notifyURL: z.string().min(1).optional().describe("URL that receives the notifications."),
    notifyUsername: z.string().optional().describe("Username used to access the notify URL."),
    sendActionHeader: z.boolean().optional().describe("Deprecated SOAP action header flag."),
    sslProtocol: z.enum(["TLSv12", "TLSv13"]).optional().describe("SSL protocol of the endpoint."),
  })
  .strict();

export const createNotificationConfigurationInput = z
  .object({
    configurationDetails: notificationConfigurationDetailsInput.describe(
      "Details of the prospective notification subscription configuration."
    ),
  })
  .strict();

export const updateNotificationConfigurationInput = z
  .object({
    configurationDetails: notificationConfigurationDetailsInput.describe(
      "Details of the notification subscription configuration to update."
    ),
  })
  .strict();

export const deleteNotificationConfigurationsInput = z
  .object({
    notificationIds: z
      .array(z.number().int())
      .min(1)
      .describe("Identifiers of the notification subscription configurations to delete."),
  })
  .strict();

export const getNotificationConfigurationInput = z
  .object({
    notificationId: z.number().int().describe("Identifier of the notification subscription configuration."),
  })
  .strict();

export const getNotificationConfigurationListInput = z.object({}).strict();

export const testNotificationConfigurationInput = z
  .object({
    eventTypes: z
      .array(eventTypeSchema)
      .optional()
      .describe("Event types to test; all configured event types are tested when omitted."),
    notificationId: z.number().int().describe("Identifier of the notification subscription configuration to test."),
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
  const client = new NotificationConfigurationClient(config);
  return [
    {
      name: "createNotificationConfiguration",
      description: "Subscribe to notifications by creating a notification configuration for a platform.",
      method: "POST",
      path: "/createNotificationConfiguration",
      inputSchema: createNotificationConfigurationInput,
      handler: async (input: unknown): Promise<GetNotificationConfigurationResponse> => {
        const parsed = createNotificationConfigurationInput.parse(input);
        const body: CreateNotificationConfigurationRequest = {
          configurationDetails: parsed.configurationDetails as NotificationConfigurationDetails,
        };
        return client.createNotificationConfiguration(body);
      },
    },
    {
      name: "deleteNotificationConfigurations",
      description: "Delete one or more notification subscription configurations by their identifiers.",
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
      description: "Read the details of a single notification subscription configuration.",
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
      description: "List every notification subscription configuration of the executing platform user.",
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
      description: "Send test notifications for an existing configuration to its configured URL.",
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
      description: "Update an existing notification subscription configuration in place.",
      method: "POST",
      path: "/updateNotificationConfiguration",
      inputSchema: updateNotificationConfigurationInput,
      handler: async (input: unknown): Promise<GetNotificationConfigurationResponse> => {
        const parsed = updateNotificationConfigurationInput.parse(input);
        const body: UpdateNotificationConfigurationRequest = {
          configurationDetails: parsed.configurationDetails as NotificationConfigurationDetails,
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
