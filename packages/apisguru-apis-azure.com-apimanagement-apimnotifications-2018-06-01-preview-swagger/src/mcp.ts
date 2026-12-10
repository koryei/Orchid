import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type NotificationContract,
  type NotificationName,
  type NotificationProperties,
  type PagedNotificationList,
  type PagedRecipientEmailList,
  type PagedRecipientUserList,
  type RecipientEmailContract,
  type RecipientUserContract,
  type ServiceScope,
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

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimnotifications-2018-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const NOTIFICATION_NAMES = [
  "RequestPublisherNotificationMessage",
  "PurchasePublisherNotificationMessage",
  "NewApplicationNotificationMessage",
  "BCC",
  "NewIssuePublisherNotificationMessage",
  "AccountClosedPublisher",
  "QuotaLimitApproachingPublisherNotificationMessage",
] as const;

const scopeSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
    resourceGroupName: z.string().min(1).describe("Resource group name"),
    serviceName: z
      .string()
      .min(1)
      .max(50)
      .describe("API Management service name"),
  })
  .strict();

const notificationNameSchema = z.enum(NOTIFICATION_NAMES);

const listSchema = scopeSchema.extend({
  top: z.number().int().min(1).optional().describe("Number of records to return"),
  skip: z.number().int().min(0).optional().describe("Number of records to skip"),
});

const notificationSchema = scopeSchema.extend({
  notificationName: notificationNameSchema.describe("Notification name identifier"),
});

const notificationBodySchema = scopeSchema.extend({
  notificationName: notificationNameSchema.describe("Notification name identifier"),
  ifMatch: z.string().min(1).optional().describe("ETag of the entity when updating"),
  body: z
    .object({
      title: z.string().min(1).max(1000).describe("Title of the notification"),
      description: z.string().optional().describe("Description of the notification"),
      recipients: z
        .object({
          emails: z.array(z.string()).optional(),
          users: z.array(z.string()).optional(),
        })
        .strict()
        .optional(),
    })
    .strict()
    .describe("Notification properties to write"),
});

const recipientEmailSchema = scopeSchema.extend({
  notificationName: notificationNameSchema,
  email: z.string().min(1).describe("Email identifier"),
});

const recipientUserSchema = scopeSchema.extend({
  notificationName: notificationNameSchema,
  userId: z.string().min(1).max(80).describe("API Management user identifier"),
});

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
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

function scopeOf(parsed: {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}): ServiceScope {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
  };
}

const NOTIFICATIONS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications";
const NOTIFICATION_PATH = `${NOTIFICATIONS_PATH}/{notificationName}`;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "notification_list_by_service",
      description: "Lists the notification properties defined within an API Management service instance.",
      method: "GET",
      path: NOTIFICATIONS_PATH,
      operationId: "Notification_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<PagedNotificationList> =>
          client.notificationListByService(scopeOf(parsed), { top: parsed.top, skip: parsed.skip })
        ),
    },
    {
      name: "notification_get",
      description: "Gets the details of a notification specified by its identifier.",
      method: "GET",
      path: NOTIFICATION_PATH,
      operationId: "Notification_Get",
      inputSchema: notificationSchema,
      handler: (input) =>
        run(notificationSchema, input, async (parsed): Promise<NotificationContract> =>
          client.notificationGet(scopeOf(parsed), parsed.notificationName as NotificationName)
        ),
    },
    {
      name: "notification_create_or_update",
      description: "Creates or updates an API Management publisher notification.",
      method: "PUT",
      path: NOTIFICATION_PATH,
      operationId: "Notification_CreateOrUpdate",
      inputSchema: notificationBodySchema,
      handler: (input) =>
        run(notificationBodySchema, input, async (parsed): Promise<NotificationContract> =>
          client.notificationCreateOrUpdate(
            scopeOf(parsed),
            parsed.notificationName as NotificationName,
            parsed.body as NotificationProperties,
            { ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "notification_recipient_email_list_by_notification",
      description: "Gets the list of notification recipient emails subscribed to a notification.",
      method: "GET",
      path: `${NOTIFICATION_PATH}/recipientEmails`,
      operationId: "NotificationRecipientEmail_ListByNotification",
      inputSchema: notificationSchema,
      handler: (input) =>
        run(notificationSchema, input, async (parsed): Promise<PagedRecipientEmailList> =>
          client.notificationRecipientEmailListByNotification(
            scopeOf(parsed),
            parsed.notificationName as NotificationName
          )
        ),
    },
    {
      name: "notification_recipient_email_delete",
      description: "Removes an email from the list of notification recipients.",
      method: "DELETE",
      path: `${NOTIFICATION_PATH}/recipientEmails/{email}`,
      operationId: "NotificationRecipientEmail_Delete",
      inputSchema: recipientEmailSchema,
      handler: (input) =>
        run(recipientEmailSchema, input, async (parsed): Promise<{ deleted: boolean }> => {
          await client.notificationRecipientEmailDelete(
            scopeOf(parsed),
            parsed.notificationName as NotificationName,
            parsed.email
          );
          return { deleted: true };
        }),
    },
    {
      name: "notification_recipient_email_check_entity_exists",
      description: "Determines whether the recipient email is subscribed to the notification.",
      method: "HEAD",
      path: `${NOTIFICATION_PATH}/recipientEmails/{email}`,
      operationId: "NotificationRecipientEmail_CheckEntityExists",
      inputSchema: recipientEmailSchema,
      handler: (input) =>
        run(recipientEmailSchema, input, async (parsed): Promise<{ exists: boolean }> => {
          const exists = await client.notificationRecipientEmailCheckEntityExists(
            scopeOf(parsed),
            parsed.notificationName as NotificationName,
            parsed.email
          );
          return { exists };
        }),
    },
    {
      name: "notification_recipient_email_create_or_update",
      description: "Adds an email address to the list of recipients for the notification.",
      method: "PUT",
      path: `${NOTIFICATION_PATH}/recipientEmails/{email}`,
      operationId: "NotificationRecipientEmail_CreateOrUpdate",
      inputSchema: recipientEmailSchema,
      handler: (input) =>
        run(recipientEmailSchema, input, async (parsed): Promise<RecipientEmailContract> =>
          client.notificationRecipientEmailCreateOrUpdate(
            scopeOf(parsed),
            parsed.notificationName as NotificationName,
            parsed.email
          )
        ),
    },
    {
      name: "notification_recipient_user_list_by_notification",
      description: "Gets the list of notification recipient users subscribed to the notification.",
      method: "GET",
      path: `${NOTIFICATION_PATH}/recipientUsers`,
      operationId: "NotificationRecipientUser_ListByNotification",
      inputSchema: notificationSchema,
      handler: (input) =>
        run(notificationSchema, input, async (parsed): Promise<PagedRecipientUserList> =>
          client.notificationRecipientUserListByNotification(
            scopeOf(parsed),
            parsed.notificationName as NotificationName
          )
        ),
    },
    {
      name: "notification_recipient_user_delete",
      description: "Removes an API Management user from the list of notification recipients.",
      method: "DELETE",
      path: `${NOTIFICATION_PATH}/recipientUsers/{userId}`,
      operationId: "NotificationRecipientUser_Delete",
      inputSchema: recipientUserSchema,
      handler: (input) =>
        run(recipientUserSchema, input, async (parsed): Promise<{ deleted: boolean }> => {
          await client.notificationRecipientUserDelete(
            scopeOf(parsed),
            parsed.notificationName as NotificationName,
            parsed.userId
          );
          return { deleted: true };
        }),
    },
    {
      name: "notification_recipient_user_check_entity_exists",
      description: "Determines whether the notification recipient user is subscribed to the notification.",
      method: "HEAD",
      path: `${NOTIFICATION_PATH}/recipientUsers/{userId}`,
      operationId: "NotificationRecipientUser_CheckEntityExists",
      inputSchema: recipientUserSchema,
      handler: (input) =>
        run(recipientUserSchema, input, async (parsed): Promise<{ exists: boolean }> => {
          const exists = await client.notificationRecipientUserCheckEntityExists(
            scopeOf(parsed),
            parsed.notificationName as NotificationName,
            parsed.userId
          );
          return { exists };
        }),
    },
    {
      name: "notification_recipient_user_create_or_update",
      description: "Adds an API Management user to the list of recipients for the notification.",
      method: "PUT",
      path: `${NOTIFICATION_PATH}/recipientUsers/{userId}`,
      operationId: "NotificationRecipientUser_CreateOrUpdate",
      inputSchema: recipientUserSchema,
      handler: (input) =>
        run(recipientUserSchema, input, async (parsed): Promise<RecipientUserContract> =>
          client.notificationRecipientUserCreateOrUpdate(
            scopeOf(parsed),
            parsed.notificationName as NotificationName,
            parsed.userId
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
