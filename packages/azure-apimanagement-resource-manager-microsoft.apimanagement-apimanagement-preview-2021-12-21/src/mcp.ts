import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the API Management Notification API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-21";
const SERVER_VERSION = "0.0.1";

const SERVICE_SCOPE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const NOTIFICATION_SCOPE = `${SERVICE_SCOPE}/notifications/{notificationName}`;

const serviceScopeShape = {
  subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
  resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service"),
  serviceName: z.string().min(1).describe("API Management service name"),
};

const notificationScopeShape = {
  ...serviceScopeShape,
  notificationName: z
    .string()
    .min(1)
    .describe("Notification identifier, e.g. RequestPublisherNotificationMessage"),
};

const listNotificationsSchema = z
  .object({
    ...serviceScopeShape,
    top: z.number().int().positive().optional().describe("Number of records to return ($top)"),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip ($skip)"),
  })
  .strict();

const getNotificationSchema = z.object({ ...notificationScopeShape }).strict();

const createOrUpdateNotificationSchema = z
  .object({
    ...notificationScopeShape,
    ifMatch: z
      .string()
      .min(1)
      .optional()
      .describe("ETag for optimistic concurrency, e.g. * or a quoted ETag value"),
  })
  .strict();

const recipientUsersListSchema = z.object({ ...notificationScopeShape }).strict();

const recipientUserSchema = z
  .object({
    ...notificationScopeShape,
    userId: z.string().min(1).describe("API Management user identifier"),
  })
  .strict();

const recipientEmailsListSchema = z.object({ ...notificationScopeShape }).strict();

const recipientEmailSchema = z
  .object({
    ...notificationScopeShape,
    email: z.string().min(1).describe("Recipient email address"),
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
      name: "notification_list_by_service",
      description:
        "Lists a collection of notification properties defined within an API Management service instance.",
      method: "GET",
      path: `${SERVICE_SCOPE}/notifications`,
      operationId: "Notification_ListByService",
      inputSchema: listNotificationsSchema,
      handler: (input) =>
        run(listNotificationsSchema, input, async (parsed) =>
          client.listNotifications({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            top: parsed.top,
            skip: parsed.skip,
          })
        ),
    },
    {
      name: "notification_get",
      description: "Gets the details of the Notification specified by its identifier.",
      method: "GET",
      path: NOTIFICATION_SCOPE,
      operationId: "Notification_Get",
      inputSchema: getNotificationSchema,
      handler: (input) =>
        run(getNotificationSchema, input, async (parsed) =>
          client.getNotification({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            notificationName: parsed.notificationName,
          })
        ),
    },
    {
      name: "notification_create_or_update",
      description: "Create or update API Management publisher notification.",
      method: "PUT",
      path: NOTIFICATION_SCOPE,
      operationId: "Notification_CreateOrUpdate",
      inputSchema: createOrUpdateNotificationSchema,
      handler: (input) =>
        run(createOrUpdateNotificationSchema, input, async (parsed) =>
          client.createOrUpdateNotification({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            notificationName: parsed.notificationName,
            ifMatch: parsed.ifMatch,
          })
        ),
    },
    {
      name: "notification_recipient_user_list",
      description: "Gets the list of the Notification Recipient Users subscribed to the notification.",
      method: "GET",
      path: `${NOTIFICATION_SCOPE}/recipientUsers`,
      operationId: "NotificationRecipientUser_ListByNotification",
      inputSchema: recipientUsersListSchema,
      handler: (input) =>
        run(recipientUsersListSchema, input, async (parsed) =>
          client.listNotificationRecipientUsers({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            notificationName: parsed.notificationName,
          })
        ),
    },
    {
      name: "notification_recipient_user_check_exists",
      description: "Determine if the Notification Recipient User is subscribed to the notification.",
      method: "HEAD",
      path: `${NOTIFICATION_SCOPE}/recipientUsers/{userId}`,
      operationId: "NotificationRecipientUser_CheckEntityExists",
      inputSchema: recipientUserSchema,
      handler: (input) =>
        run(recipientUserSchema, input, async (parsed) =>
          client.checkNotificationRecipientUserExists({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            notificationName: parsed.notificationName,
            userId: parsed.userId,
          })
        ),
    },
    {
      name: "notification_recipient_user_create_or_update",
      description: "Adds the API Management User to the list of Recipients for the Notification.",
      method: "PUT",
      path: `${NOTIFICATION_SCOPE}/recipientUsers/{userId}`,
      operationId: "NotificationRecipientUser_CreateOrUpdate",
      inputSchema: recipientUserSchema,
      handler: (input) =>
        run(recipientUserSchema, input, async (parsed) =>
          client.createOrUpdateNotificationRecipientUser({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            notificationName: parsed.notificationName,
            userId: parsed.userId,
          })
        ),
    },
    {
      name: "notification_recipient_user_delete",
      description: "Removes the API Management user from the list of Notification recipients.",
      method: "DELETE",
      path: `${NOTIFICATION_SCOPE}/recipientUsers/{userId}`,
      operationId: "NotificationRecipientUser_Delete",
      inputSchema: recipientUserSchema,
      handler: (input) =>
        run(recipientUserSchema, input, async (parsed) => {
          await client.deleteNotificationRecipientUser({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            notificationName: parsed.notificationName,
            userId: parsed.userId,
          });
          return { deleted: true, userId: parsed.userId };
        }),
    },
    {
      name: "notification_recipient_email_list",
      description: "Gets the list of the Notification Recipient Emails subscribed to a notification.",
      method: "GET",
      path: `${NOTIFICATION_SCOPE}/recipientEmails`,
      operationId: "NotificationRecipientEmail_ListByNotification",
      inputSchema: recipientEmailsListSchema,
      handler: (input) =>
        run(recipientEmailsListSchema, input, async (parsed) =>
          client.listNotificationRecipientEmails({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            notificationName: parsed.notificationName,
          })
        ),
    },
    {
      name: "notification_recipient_email_check_exists",
      description: "Determine if Notification Recipient Email subscribed to the notification.",
      method: "HEAD",
      path: `${NOTIFICATION_SCOPE}/recipientEmails/{email}`,
      operationId: "NotificationRecipientEmail_CheckEntityExists",
      inputSchema: recipientEmailSchema,
      handler: (input) =>
        run(recipientEmailSchema, input, async (parsed) =>
          client.checkNotificationRecipientEmailExists({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            notificationName: parsed.notificationName,
            email: parsed.email,
          })
        ),
    },
    {
      name: "notification_recipient_email_create_or_update",
      description: "Adds the Email address to the list of Recipients for the Notification.",
      method: "PUT",
      path: `${NOTIFICATION_SCOPE}/recipientEmails/{email}`,
      operationId: "NotificationRecipientEmail_CreateOrUpdate",
      inputSchema: recipientEmailSchema,
      handler: (input) =>
        run(recipientEmailSchema, input, async (parsed) =>
          client.createOrUpdateNotificationRecipientEmail({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            notificationName: parsed.notificationName,
            email: parsed.email,
          })
        ),
    },
    {
      name: "notification_recipient_email_delete",
      description: "Removes the email from the list of Notification recipients.",
      method: "DELETE",
      path: `${NOTIFICATION_SCOPE}/recipientEmails/{email}`,
      operationId: "NotificationRecipientEmail_Delete",
      inputSchema: recipientEmailSchema,
      handler: (input) =>
        run(recipientEmailSchema, input, async (parsed) => {
          await client.deleteNotificationRecipientEmail({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            notificationName: parsed.notificationName,
            email: parsed.email,
          });
          return { deleted: true, email: parsed.email };
        }),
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
