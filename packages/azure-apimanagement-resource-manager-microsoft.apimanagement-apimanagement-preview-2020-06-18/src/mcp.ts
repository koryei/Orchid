import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type NotificationContract,
  type PagedCollection,
  type RecipientEmailContract,
  type RecipientUserContract,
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

/** Semantic MCP server exposing every operation of the API Management document. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2020-06-18";
const SERVER_VERSION = "0.0.1";

const notificationName = z
  .string()
  .min(1)
  .describe("Notification identifier, e.g. RequestPublisherNotificationMessage");
const userId = z.string().min(1).describe("API Management user identifier");
const email = z.string().min(1).describe("Recipient email address");
const ifMatch = z.string().min(1).optional().describe("ETag for optimistic concurrency (If-Match header)");
const top = z.number().int().nonnegative().optional().describe("Number of records to return ($top)");
const skip = z.number().int().nonnegative().optional().describe("Number of records to skip ($skip)");
const notificationBody = z
  .object({
    properties: z
      .object({
        title: z.string().optional(),
        description: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .optional()
  .describe("Notification contract payload");

const listSchema = z.object({ top, skip }).strict();
const getSchema = z.object({ notificationName }).strict();
const createOrUpdateSchema = z.object({ notificationName, ifMatch, body: notificationBody }).strict();
const listRecipientsSchema = z.object({ notificationName }).strict();
const checkUserSchema = z.object({ notificationName, userId }).strict();
const checkEmailSchema = z.object({ notificationName, email }).strict();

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
      description: "Lists a collection of notification properties defined within a service instance.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications",
      operationId: "Notification_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<PagedCollection<NotificationContract>> =>
          client.listNotifications({ top: parsed.top, skip: parsed.skip })
        ),
    },
    {
      name: "notification_get",
      description: "Gets the details of the notification specified by its identifier.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}",
      operationId: "Notification_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<NotificationContract> =>
          client.getNotification(parsed.notificationName)
        ),
    },
    {
      name: "notification_create_or_update",
      description: "Creates or updates the API Management publisher notification.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}",
      operationId: "Notification_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<NotificationContract> =>
          client.createOrUpdateNotification(
            parsed.notificationName,
            (parsed.body ?? {}) as NotificationContract,
            parsed.ifMatch === undefined ? {} : { ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "notification_recipient_user_list_by_notification",
      description: "Gets the list of the notification recipient users subscribed to the notification.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}/recipientUsers",
      operationId: "NotificationRecipientUser_ListByNotification",
      inputSchema: listRecipientsSchema,
      handler: (input) =>
        run(listRecipientsSchema, input, async (parsed): Promise<PagedCollection<RecipientUserContract>> =>
          client.listNotificationRecipientUsers(parsed.notificationName)
        ),
    },
    {
      name: "notification_recipient_user_check_entity_exists",
      description: "Determines whether the notification recipient user is subscribed to the notification.",
      method: "HEAD",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}/recipientUsers/{userId}",
      operationId: "NotificationRecipientUser_CheckEntityExists",
      inputSchema: checkUserSchema,
      handler: (input) =>
        run(checkUserSchema, input, async (parsed): Promise<{ exists: boolean }> => ({
          exists: await client.checkNotificationRecipientUserExists(parsed.notificationName, parsed.userId),
        })),
    },
    {
      name: "notification_recipient_user_create_or_update",
      description: "Adds an API Management user to the recipient list of the notification.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}/recipientUsers/{userId}",
      operationId: "NotificationRecipientUser_CreateOrUpdate",
      inputSchema: checkUserSchema,
      handler: (input) =>
        run(checkUserSchema, input, async (parsed): Promise<RecipientUserContract> =>
          client.addNotificationRecipientUser(parsed.notificationName, parsed.userId)
        ),
    },
    {
      name: "notification_recipient_user_delete",
      description: "Removes the API Management user from the notification recipient list.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}/recipientUsers/{userId}",
      operationId: "NotificationRecipientUser_Delete",
      inputSchema: checkUserSchema,
      handler: (input) =>
        run(checkUserSchema, input, async (parsed): Promise<{ deleted: boolean }> => {
          await client.deleteNotificationRecipientUser(parsed.notificationName, parsed.userId);
          return { deleted: true };
        }),
    },
    {
      name: "notification_recipient_email_list_by_notification",
      description: "Gets the list of notification recipient emails subscribed to a notification.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}/recipientEmails",
      operationId: "NotificationRecipientEmail_ListByNotification",
      inputSchema: listRecipientsSchema,
      handler: (input) =>
        run(listRecipientsSchema, input, async (parsed): Promise<PagedCollection<RecipientEmailContract>> =>
          client.listNotificationRecipientEmails(parsed.notificationName)
        ),
    },
    {
      name: "notification_recipient_email_check_entity_exists",
      description: "Determines whether the notification recipient email is subscribed to the notification.",
      method: "HEAD",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}/recipientEmails/{email}",
      operationId: "NotificationRecipientEmail_CheckEntityExists",
      inputSchema: checkEmailSchema,
      handler: (input) =>
        run(checkEmailSchema, input, async (parsed): Promise<{ exists: boolean }> => ({
          exists: await client.checkNotificationRecipientEmailExists(parsed.notificationName, parsed.email),
        })),
    },
    {
      name: "notification_recipient_email_create_or_update",
      description: "Adds an email address to the recipient list of the notification.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}/recipientEmails/{email}",
      operationId: "NotificationRecipientEmail_CreateOrUpdate",
      inputSchema: checkEmailSchema,
      handler: (input) =>
        run(checkEmailSchema, input, async (parsed): Promise<RecipientEmailContract> =>
          client.addNotificationRecipientEmail(parsed.notificationName, parsed.email)
        ),
    },
    {
      name: "notification_recipient_email_delete",
      description: "Removes the email address from the notification recipient list.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}/recipientEmails/{email}",
      operationId: "NotificationRecipientEmail_Delete",
      inputSchema: checkEmailSchema,
      handler: (input) =>
        run(checkEmailSchema, input, async (parsed): Promise<{ deleted: boolean }> => {
          await client.deleteNotificationRecipientEmail(parsed.notificationName, parsed.email);
          return { deleted: true };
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
