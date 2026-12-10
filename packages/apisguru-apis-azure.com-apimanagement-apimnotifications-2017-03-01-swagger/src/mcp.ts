import { z } from "zod";
import { ApiManagementNotificationsClient, NOTIFICATION_NAMES, type ClientOptions } from "./client.js";

const subscriptionId = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription.");

const resourceGroupName = z.string().min(1).describe("The name of the resource group.");

const serviceName = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service.");

const notificationName = z
  .enum(NOTIFICATION_NAMES)
  .describe("Notification Name Identifier.");

const email = z.string().min(1).describe("Email identifier.");

const uid = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("User identifier. Must be unique in the current API Management service instance.");

const recipientsContractPropertiesSchema = z
  .object({
    emails: z.array(z.string()).optional().describe("List of Emails subscribed for the notification."),
    users: z.array(z.string()).optional().describe("List of Users subscribed for the notification."),
  })
  .strict();

const notificationContractPropertiesSchema = z
  .object({
    description: z.string().optional().describe("Description of the Notification."),
    recipients: recipientsContractPropertiesSchema
      .optional()
      .describe("Notification Parameter contract."),
    title: z
      .string()
      .min(1)
      .max(1000)
      .describe("Title of the Notification."),
  })
  .strict();

const scope = { subscriptionId, resourceGroupName, serviceName };
const notificationScope = { ...scope, notificationName };
const emailScope = { ...notificationScope, email };
const userScope = { ...notificationScope, uid };

export const NotificationListByServiceInput = z
  .object({
    ...scope,
    top: z.number().int().min(1).optional().describe("Number of records to return."),
    skip: z.number().int().min(0).optional().describe("Number of records to skip."),
  })
  .strict();

export const NotificationGetInput = z.object(notificationScope).strict();

export const NotificationCreateOrUpdateInput = z
  .object({
    ...notificationScope,
    body: notificationContractPropertiesSchema
      .optional()
      .describe("Notification update parameters."),
  })
  .strict();

export const NotificationRecipientEmailListInput = z.object(notificationScope).strict();

export const NotificationRecipientEmailDeleteInput = z.object(emailScope).strict();

export const NotificationRecipientEmailGetInput = z.object(emailScope).strict();

export const NotificationRecipientEmailCreateOrUpdateInput = z.object(emailScope).strict();

export const NotificationRecipientUserListInput = z.object(notificationScope).strict();

export const NotificationRecipientUserDeleteInput = z.object(userScope).strict();

export const NotificationRecipientUserGetInput = z.object(userScope).strict();

export const NotificationRecipientUserCreateOrUpdateInput = z.object(userScope).strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const NOTIFICATIONS_BASE = `${SERVICE_BASE}/notifications`;
const NOTIFICATION_BASE = `${NOTIFICATIONS_BASE}/{notificationName}`;
const RECIPIENT_EMAILS_BASE = `${NOTIFICATION_BASE}/recipientEmails`;
const RECIPIENT_EMAIL_BASE = `${RECIPIENT_EMAILS_BASE}/{email}`;
const RECIPIENT_USERS_BASE = `${NOTIFICATION_BASE}/recipientUsers`;
const RECIPIENT_USER_BASE = `${RECIPIENT_USERS_BASE}/{uid}`;

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new ApiManagementNotificationsClient(options);
  return [
    {
      name: "apim_notifications_list_by_service",
      description: "Lists a collection of notification properties defined within a service instance.",
      method: "GET",
      path: NOTIFICATIONS_BASE,
      operationId: "Notification_ListByService",
      inputSchema: NotificationListByServiceInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = NotificationListByServiceInput.parse(input);
        return client.listByService(parsed);
      },
    },
    {
      name: "apim_notifications_get",
      description: "Gets the details of the Notification specified by its identifier.",
      method: "GET",
      path: NOTIFICATION_BASE,
      operationId: "Notification_Get",
      inputSchema: NotificationGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = NotificationGetInput.parse(input);
        return client.get(parsed);
      },
    },
    {
      name: "apim_notifications_create_or_update",
      description: "Updates a Notification.",
      method: "PUT",
      path: NOTIFICATION_BASE,
      operationId: "Notification_CreateOrUpdate",
      inputSchema: NotificationCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = NotificationCreateOrUpdateInput.parse(input);
        return client.createOrUpdate(parsed);
      },
    },
    {
      name: "apim_notification_recipient_emails_list",
      description: "Gets the list of the Notification Recipient Emails subscribed to a notification.",
      method: "GET",
      path: RECIPIENT_EMAILS_BASE,
      operationId: "NotificationRecipientEmail_ListByNotification",
      inputSchema: NotificationRecipientEmailListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = NotificationRecipientEmailListInput.parse(input);
        return client.listRecipientEmails(parsed);
      },
    },
    {
      name: "apim_notification_recipient_emails_delete",
      description: "Removes the email from the list of Notification.",
      method: "DELETE",
      path: RECIPIENT_EMAIL_BASE,
      operationId: "NotificationRecipientEmail_Delete",
      inputSchema: NotificationRecipientEmailDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = NotificationRecipientEmailDeleteInput.parse(input);
        await client.deleteRecipientEmail(parsed);
        return { deleted: true };
      },
    },
    {
      name: "apim_notification_recipient_emails_get",
      description: "Determines if the Notification Recipient Email is subscribed to the notification.",
      method: "HEAD",
      path: RECIPIENT_EMAIL_BASE,
      operationId: "NotificationRecipientEmail_Get",
      inputSchema: NotificationRecipientEmailGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = NotificationRecipientEmailGetInput.parse(input);
        return client.getRecipientEmail(parsed);
      },
    },
    {
      name: "apim_notification_recipient_emails_create_or_update",
      description: "Adds the Email address to the list of Recipients for the Notification.",
      method: "PUT",
      path: RECIPIENT_EMAIL_BASE,
      operationId: "NotificationRecipientEmail_CreateOrUpdate",
      inputSchema: NotificationRecipientEmailCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = NotificationRecipientEmailCreateOrUpdateInput.parse(input);
        return client.createRecipientEmail(parsed);
      },
    },
    {
      name: "apim_notification_recipient_users_list",
      description: "Gets the list of the Notification Recipient Users subscribed to the notification.",
      method: "GET",
      path: RECIPIENT_USERS_BASE,
      operationId: "NotificationRecipientUser_ListByNotification",
      inputSchema: NotificationRecipientUserListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = NotificationRecipientUserListInput.parse(input);
        return client.listRecipientUsers(parsed);
      },
    },
    {
      name: "apim_notification_recipient_users_delete",
      description: "Removes the API Management user from the list of Notification.",
      method: "DELETE",
      path: RECIPIENT_USER_BASE,
      operationId: "NotificationRecipientUser_Delete",
      inputSchema: NotificationRecipientUserDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = NotificationRecipientUserDeleteInput.parse(input);
        await client.deleteRecipientUser(parsed);
        return { deleted: true };
      },
    },
    {
      name: "apim_notification_recipient_users_get",
      description: "Determines if the Notification Recipient User is subscribed to the notification.",
      method: "HEAD",
      path: RECIPIENT_USER_BASE,
      operationId: "NotificationRecipientUser_Get",
      inputSchema: NotificationRecipientUserGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = NotificationRecipientUserGetInput.parse(input);
        return client.getRecipientUser(parsed);
      },
    },
    {
      name: "apim_notification_recipient_users_create_or_update",
      description: "Adds the API Management User to the list of Recipients for the Notification.",
      method: "PUT",
      path: RECIPIENT_USER_BASE,
      operationId: "NotificationRecipientUser_CreateOrUpdate",
      inputSchema: NotificationRecipientUserCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = NotificationRecipientUserCreateOrUpdateInput.parse(input);
        return client.createRecipientUser(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
