import { z } from "zod";
import {
  ApiError,
  NOTIFICATION_NAMES,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Notifications API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimnotifications-2019-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription.");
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
const userId = z
  .string()
  .min(1)
  .max(80)
  .describe("User identifier. Must be unique in the current API Management service instance.");
const ifMatch = z
  .string()
  .min(1)
  .describe("ETag of the Entity. Not required when creating an entity, but required when updating an entity.");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request.");

const serviceFields = { subscriptionId, resourceGroupName, serviceName };

const listNotificationsSchema = z
  .object({
    ...serviceFields,
    top: z.number().int().min(1).optional().describe("Number of records to return."),
    skip: z.number().int().min(0).optional().describe("Number of records to skip."),
    apiVersion,
  })
  .strict();

const getNotificationSchema = z
  .object({ ...serviceFields, notificationName, apiVersion })
  .strict();

const createNotificationSchema = z
  .object({ ...serviceFields, notificationName, ifMatch: ifMatch.optional(), apiVersion })
  .strict();

const listRecipientEmailsSchema = z
  .object({ ...serviceFields, notificationName, apiVersion })
  .strict();

const recipientEmailSchema = z
  .object({ ...serviceFields, notificationName, email, apiVersion })
  .strict();

const listRecipientUsersSchema = z
  .object({ ...serviceFields, notificationName, apiVersion })
  .strict();

const recipientUserSchema = z
  .object({ ...serviceFields, notificationName, userId, apiVersion })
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

function endpoint(operationId: string): { method: string; path: string } {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return { method: found.method, path: found.path };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "api_management_list_notifications",
      description: "Lists a collection of properties defined within a service instance.",
      ...endpoint("Notification_ListByService"),
      operationId: "Notification_ListByService",
      inputSchema: listNotificationsSchema,
      handler: (input) =>
        run(listNotificationsSchema, input, async (parsed) =>
          client.listNotifications(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              top: parsed.top,
              skip: parsed.skip,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_get_notification",
      description: "Gets the details of the Notification specified by its identifier.",
      ...endpoint("Notification_Get"),
      operationId: "Notification_Get",
      inputSchema: getNotificationSchema,
      handler: (input) =>
        run(getNotificationSchema, input, async (parsed) =>
          client.getNotification(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              notificationName: parsed.notificationName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_create_or_update_notification",
      description: "Create or Update API Management publisher notification.",
      ...endpoint("Notification_CreateOrUpdate"),
      operationId: "Notification_CreateOrUpdate",
      inputSchema: createNotificationSchema,
      handler: (input) =>
        run(createNotificationSchema, input, async (parsed) =>
          client.createOrUpdateNotification(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              notificationName: parsed.notificationName,
              ifMatch: parsed.ifMatch,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_list_notification_recipient_emails",
      description: "Gets the list of the Notification Recipient Emails subscribed to a notification.",
      ...endpoint("NotificationRecipientEmail_ListByNotification"),
      operationId: "NotificationRecipientEmail_ListByNotification",
      inputSchema: listRecipientEmailsSchema,
      handler: (input) =>
        run(listRecipientEmailsSchema, input, async (parsed) =>
          client.listNotificationRecipientEmails(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              notificationName: parsed.notificationName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_delete_notification_recipient_email",
      description: "Removes the email from the list of Notification.",
      ...endpoint("NotificationRecipientEmail_Delete"),
      operationId: "NotificationRecipientEmail_Delete",
      inputSchema: recipientEmailSchema,
      handler: (input) =>
        run(recipientEmailSchema, input, async (parsed) =>
          client.deleteNotificationRecipientEmail(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              notificationName: parsed.notificationName,
              email: parsed.email,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_check_notification_recipient_email_exists",
      description: "Determine if Notification Recipient Email subscribed to the notification.",
      ...endpoint("NotificationRecipientEmail_CheckEntityExists"),
      operationId: "NotificationRecipientEmail_CheckEntityExists",
      inputSchema: recipientEmailSchema,
      handler: (input) =>
        run(recipientEmailSchema, input, async (parsed) =>
          client.checkNotificationRecipientEmailExists(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              notificationName: parsed.notificationName,
              email: parsed.email,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_create_or_update_notification_recipient_email",
      description: "Adds the Email address to the list of Recipients for the Notification.",
      ...endpoint("NotificationRecipientEmail_CreateOrUpdate"),
      operationId: "NotificationRecipientEmail_CreateOrUpdate",
      inputSchema: recipientEmailSchema,
      handler: (input) =>
        run(recipientEmailSchema, input, async (parsed) =>
          client.createOrUpdateNotificationRecipientEmail(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              notificationName: parsed.notificationName,
              email: parsed.email,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_list_notification_recipient_users",
      description: "Gets the list of the Notification Recipient User subscribed to the notification.",
      ...endpoint("NotificationRecipientUser_ListByNotification"),
      operationId: "NotificationRecipientUser_ListByNotification",
      inputSchema: listRecipientUsersSchema,
      handler: (input) =>
        run(listRecipientUsersSchema, input, async (parsed) =>
          client.listNotificationRecipientUsers(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              notificationName: parsed.notificationName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_delete_notification_recipient_user",
      description: "Removes the API Management user from the list of Notification.",
      ...endpoint("NotificationRecipientUser_Delete"),
      operationId: "NotificationRecipientUser_Delete",
      inputSchema: recipientUserSchema,
      handler: (input) =>
        run(recipientUserSchema, input, async (parsed) =>
          client.deleteNotificationRecipientUser(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              notificationName: parsed.notificationName,
              userId: parsed.userId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_check_notification_recipient_user_exists",
      description: "Determine if the Notification Recipient User is subscribed to the notification.",
      ...endpoint("NotificationRecipientUser_CheckEntityExists"),
      operationId: "NotificationRecipientUser_CheckEntityExists",
      inputSchema: recipientUserSchema,
      handler: (input) =>
        run(recipientUserSchema, input, async (parsed) =>
          client.checkNotificationRecipientUserExists(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              notificationName: parsed.notificationName,
              userId: parsed.userId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_create_or_update_notification_recipient_user",
      description: "Adds the API Management User to the list of Recipients for the Notification.",
      ...endpoint("NotificationRecipientUser_CreateOrUpdate"),
      operationId: "NotificationRecipientUser_CreateOrUpdate",
      inputSchema: recipientUserSchema,
      handler: (input) =>
        run(recipientUserSchema, input, async (parsed) =>
          client.createOrUpdateNotificationRecipientUser(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              notificationName: parsed.notificationName,
              userId: parsed.userId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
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
