import { z } from "zod";
import {
  ApiManagementClient,
  type ClientOptions,
  type NotificationContract,
  type RecipientEmailContract,
  type RecipientUserContract,
} from "./client.js";

const SERVICE_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.ApiManagement/service/{serviceName}";
const NOTIFICATIONS = `${SERVICE_PREFIX}/notifications`;
const NOTIFICATION = `${NOTIFICATIONS}/{notificationName}`;
const RECIPIENT_USERS = `${NOTIFICATION}/recipientUsers`;
const RECIPIENT_USER = `${RECIPIENT_USERS}/{userId}`;
const RECIPIENT_EMAILS = `${NOTIFICATION}/recipientEmails`;
const RECIPIENT_EMAIL = `${RECIPIENT_EMAILS}/{email}`;

const subscriptionId = z
  .string()
  .min(1)
  .describe("Azure subscription identifier that owns the API Management service.");
const resourceGroupName = z
  .string()
  .min(1)
  .describe("Resource group that contains the API Management service.");
const serviceName = z.string().min(1).describe("Name of the API Management service instance.");
const notificationName = z
  .string()
  .min(1)
  .describe("Notification identifier, for example RequestPublisherNotificationMessage.");
const userId = z.string().min(1).describe("API Management user identifier.");
const email = z.string().min(1).describe("Recipient email address.");

const ServiceScopeInput = z.object({ subscriptionId, resourceGroupName, serviceName }).strict();

const NotificationScopeInput = z
  .object({ subscriptionId, resourceGroupName, serviceName, notificationName })
  .strict();

const RecipientUserScopeInput = z
  .object({ subscriptionId, resourceGroupName, serviceName, notificationName, userId })
  .strict();

const RecipientEmailScopeInput = z
  .object({ subscriptionId, resourceGroupName, serviceName, notificationName, email })
  .strict();

const ListNotificationsInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceName,
    top: z.number().int().positive().optional().describe("Maximum number of records to return."),
    skip: z
      .number()
      .int()
      .nonnegative()
      .optional()
      .describe("Number of records to skip before returning results."),
  })
  .strict();

const CreateOrUpdateNotificationInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceName,
    notificationName,
    ifMatch: z
      .string()
      .min(1)
      .optional()
      .describe("ETag for optimistic concurrency control; * accepts any current state."),
  })
  .strict();

export type ServiceScopeInput = z.infer<typeof ServiceScopeInput>;
export type NotificationScopeInput = z.infer<typeof NotificationScopeInput>;
export type RecipientUserScopeInput = z.infer<typeof RecipientUserScopeInput>;
export type RecipientEmailScopeInput = z.infer<typeof RecipientEmailScopeInput>;
export type ListNotificationsInput = z.infer<typeof ListNotificationsInput>;
export type CreateOrUpdateNotificationInput = z.infer<typeof CreateOrUpdateNotificationInput>;

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown) => Promise<unknown>;
}

interface ToolSpec<TInput, TOutput> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodType<TInput>;
  run: (input: TInput, client: ApiManagementClient) => Promise<TOutput>;
}

function tool<TInput, TOutput>(spec: ToolSpec<TInput, TOutput>, options: ClientOptions): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.inputSchema,
    handler: async (input: unknown): Promise<TOutput> => {
      const parsed = spec.inputSchema.parse(input);
      return spec.run(parsed, new ApiManagementClient(options));
    },
  };
}

export function createTools(options: ClientOptions = {}): McpTool[] {
  return [
    tool<ListNotificationsInput, unknown>(
      {
        name: "notification_list_by_service",
        description:
          "List the publisher notification definitions configured on an API Management service.",
        method: "GET",
        path: NOTIFICATIONS,
        operationId: "Notification_ListByService",
        inputSchema: ListNotificationsInput,
        run: (input, client) =>
          client.listNotifications(
            {
              subscriptionId: input.subscriptionId,
              resourceGroupName: input.resourceGroupName,
              serviceName: input.serviceName,
            },
            { top: input.top, skip: input.skip }
          ),
      },
      options
    ),
    tool<NotificationScopeInput, NotificationContract>(
      {
        name: "notification_get",
        description: "Read a single publisher notification definition by name.",
        method: "GET",
        path: NOTIFICATION,
        operationId: "Notification_Get",
        inputSchema: NotificationScopeInput,
        run: (input, client) => client.getNotification(input),
      },
      options
    ),
    tool<CreateOrUpdateNotificationInput, NotificationContract>(
      {
        name: "notification_create_or_update",
        description: "Create or update an API Management publisher notification.",
        method: "PUT",
        path: NOTIFICATION,
        operationId: "Notification_CreateOrUpdate",
        inputSchema: CreateOrUpdateNotificationInput,
        run: (input, client) =>
          client.createOrUpdateNotification(
            {
              subscriptionId: input.subscriptionId,
              resourceGroupName: input.resourceGroupName,
              serviceName: input.serviceName,
              notificationName: input.notificationName,
            },
            input.ifMatch === undefined ? {} : { ifMatch: input.ifMatch }
          ),
      },
      options
    ),
    tool<NotificationScopeInput, unknown>(
      {
        name: "notification_recipient_user_list",
        description: "List the users subscribed to a publisher notification.",
        method: "GET",
        path: RECIPIENT_USERS,
        operationId: "NotificationRecipientUser_ListByNotification",
        inputSchema: NotificationScopeInput,
        run: (input, client) => client.listNotificationRecipientUsers(input),
      },
      options
    ),
    tool<RecipientUserScopeInput, boolean>(
      {
        name: "notification_recipient_user_check",
        description: "Determine whether a user is subscribed to a publisher notification.",
        method: "HEAD",
        path: RECIPIENT_USER,
        operationId: "NotificationRecipientUser_CheckEntityExists",
        inputSchema: RecipientUserScopeInput,
        run: (input, client) => client.checkNotificationRecipientUserExists(input),
      },
      options
    ),
    tool<RecipientUserScopeInput, RecipientUserContract>(
      {
        name: "notification_recipient_user_create_or_update",
        description: "Subscribe a user to a publisher notification.",
        method: "PUT",
        path: RECIPIENT_USER,
        operationId: "NotificationRecipientUser_CreateOrUpdate",
        inputSchema: RecipientUserScopeInput,
        run: (input, client) => client.createOrUpdateNotificationRecipientUser(input),
      },
      options
    ),
    tool<RecipientUserScopeInput, void>(
      {
        name: "notification_recipient_user_delete",
        description: "Unsubscribe a user from a publisher notification.",
        method: "DELETE",
        path: RECIPIENT_USER,
        operationId: "NotificationRecipientUser_Delete",
        inputSchema: RecipientUserScopeInput,
        run: (input, client) => client.deleteNotificationRecipientUser(input),
      },
      options
    ),
    tool<NotificationScopeInput, unknown>(
      {
        name: "notification_recipient_email_list",
        description: "List the email addresses subscribed to a publisher notification.",
        method: "GET",
        path: RECIPIENT_EMAILS,
        operationId: "NotificationRecipientEmail_ListByNotification",
        inputSchema: NotificationScopeInput,
        run: (input, client) => client.listNotificationRecipientEmails(input),
      },
      options
    ),
    tool<RecipientEmailScopeInput, boolean>(
      {
        name: "notification_recipient_email_check",
        description: "Determine whether an email address is subscribed to a publisher notification.",
        method: "HEAD",
        path: RECIPIENT_EMAIL,
        operationId: "NotificationRecipientEmail_CheckEntityExists",
        inputSchema: RecipientEmailScopeInput,
        run: (input, client) => client.checkNotificationRecipientEmailExists(input),
      },
      options
    ),
    tool<RecipientEmailScopeInput, RecipientEmailContract>(
      {
        name: "notification_recipient_email_create_or_update",
        description: "Subscribe an email address to a publisher notification.",
        method: "PUT",
        path: RECIPIENT_EMAIL,
        operationId: "NotificationRecipientEmail_CreateOrUpdate",
        inputSchema: RecipientEmailScopeInput,
        run: (input, client) => client.createOrUpdateNotificationRecipientEmail(input),
      },
      options
    ),
    tool<RecipientEmailScopeInput, void>(
      {
        name: "notification_recipient_email_delete",
        description: "Unsubscribe an email address from a publisher notification.",
        method: "DELETE",
        path: RECIPIENT_EMAIL,
        operationId: "NotificationRecipientEmail_Delete",
        inputSchema: RecipientEmailScopeInput,
        run: (input, client) => client.deleteNotificationRecipientEmail(input),
      },
      options
    ),
  ];
}

export const MCP_TOOLS: McpTool[] = createTools();

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
