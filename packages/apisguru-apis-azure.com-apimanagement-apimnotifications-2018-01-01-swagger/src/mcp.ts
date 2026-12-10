import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type NotificationCollection,
  type NotificationContract,
  type RecipientEmailCollection,
  type RecipientEmailContract,
  type RecipientUserCollection,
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

/** Semantic MCP server exposing every operation of the Notification API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimnotifications-2018-01-01-swagger";
const SERVER_VERSION = "2018-01-01";

const SERVICE_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const NOTIFICATIONS_PATH = `${SERVICE_PREFIX}/notifications`;
const NOTIFICATION_PATH = `${NOTIFICATIONS_PATH}/{notificationName}`;
const RECIPIENT_EMAILS_PATH = `${NOTIFICATION_PATH}/recipientEmails`;
const RECIPIENT_EMAIL_PATH = `${RECIPIENT_EMAILS_PATH}/{email}`;
const RECIPIENT_USERS_PATH = `${NOTIFICATION_PATH}/recipientUsers`;
const RECIPIENT_USER_PATH = `${RECIPIENT_USERS_PATH}/{uid}`;

const subscriptionId = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");
const resourceGroupName = z.string().min(1).describe("The name of the resource group");
const serviceName = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/, "Invalid Api Management service name")
  .describe("The name of the API Management service");
const notificationName = z
  .enum([
    "RequestPublisherNotificationMessage",
    "PurchasePublisherNotificationMessage",
    "NewApplicationNotificationMessage",
    "BCC",
    "NewIssuePublisherNotificationMessage",
    "AccountClosedPublisher",
    "QuotaLimitApproachingPublisherNotificationMessage",
  ])
  .describe("Notification Name Identifier");
const email = z.string().min(1).describe("Email identifier");
const uid = z
  .string()
  .min(1)
  .max(80)
  .regex(/(^[\w]+$)|(^[\w][\w-]+[\w]$)/, "Invalid user identifier")
  .describe("User identifier. Must be unique in the current API Management service instance");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request (defaults to 2018-01-01)");
const ifMatch = z
  .string()
  .min(1)
  .optional()
  .describe("ETag of the Entity. Not required when creating an entity, but required when updating");

const serviceFields = { subscriptionId, resourceGroupName, serviceName };

const resourceFields = {
  id: z.string().optional().describe("Resource ID"),
  name: z.string().optional().describe("Resource name"),
  type: z.string().optional().describe("Resource type for API Management resource"),
};

const recipientsSchema = z
  .object({
    emails: z.array(z.string()).optional().describe("List of Emails subscribed for the notification"),
    users: z.array(z.string()).optional().describe("List of Users subscribed for the notification"),
  })
  .strict()
  .describe("Notification Parameter contract");

const notificationContractSchema = z
  .object({
    ...resourceFields,
    properties: z
      .object({
        description: z.string().optional().describe("Description of the Notification"),
        recipients: recipientsSchema.optional(),
        title: z
          .string()
          .min(1)
          .max(1000)
          .describe("Title of the Notification"),
      })
      .strict()
      .optional()
      .describe("Notification Contract properties"),
  })
  .strict()
  .describe("Notification details");

const listSchema = z
  .object({
    ...serviceFields,
    top: z.number().int().min(1).optional().describe("Number of records to return"),
    skip: z.number().int().min(0).optional().describe("Number of records to skip"),
    apiVersion,
  })
  .strict();

const notificationSchema = z.object({ ...serviceFields, notificationName, apiVersion }).strict();

const notificationUpdateSchema = z
  .object({
    ...serviceFields,
    notificationName,
    ifMatch,
    body: notificationContractSchema.optional(),
    apiVersion,
  })
  .strict();

const recipientEmailSchema = z
  .object({ ...serviceFields, notificationName, email, apiVersion })
  .strict();

const recipientUserSchema = z
  .object({ ...serviceFields, notificationName, uid, apiVersion })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "notification_list_by_service",
      description:
        "Lists a collection of notification entities defined within an API Management service instance, with paging.",
      method: "GET",
      path: NOTIFICATIONS_PATH,
      operationId: "Notification_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<NotificationCollection> =>
          client.notificationsList(parsed)
        ),
    },
    {
      name: "notification_get",
      description: "Gets the details of the notification specified by its identifier.",
      method: "GET",
      path: NOTIFICATION_PATH,
      operationId: "Notification_Get",
      inputSchema: notificationSchema,
      handler: (input) =>
        run(
          notificationSchema,
          input,
          async (parsed): Promise<NotificationContract> => client.notificationGet(parsed)
        ),
    },
    {
      name: "notification_create_or_update",
      description:
        "Updates a notification. If-Match is optional when creating and required when updating the entity.",
      method: "PUT",
      path: NOTIFICATION_PATH,
      operationId: "Notification_CreateOrUpdate",
      inputSchema: notificationUpdateSchema,
      handler: (input) =>
        run(
          notificationUpdateSchema,
          input,
          async (parsed): Promise<NotificationContract> =>
            client.notificationCreateOrUpdate(parsed)
        ),
    },
    {
      name: "notification_recipient_email_list",
      description: "Gets the list of notification recipient emails subscribed to a notification.",
      method: "GET",
      path: RECIPIENT_EMAILS_PATH,
      operationId: "NotificationRecipientEmail_ListByNotification",
      inputSchema: notificationSchema,
      handler: (input) =>
        run(
          notificationSchema,
          input,
          async (parsed): Promise<RecipientEmailCollection> => client.recipientEmailList(parsed)
        ),
    },
    {
      name: "notification_recipient_email_delete",
      description: "Removes the email from the list of notification recipients.",
      method: "DELETE",
      path: RECIPIENT_EMAIL_PATH,
      operationId: "NotificationRecipientEmail_Delete",
      inputSchema: recipientEmailSchema,
      handler: (input) =>
        run(recipientEmailSchema, input, async (parsed): Promise<string> => {
          await client.recipientEmailDelete(parsed);
          return "deleted";
        }),
    },
    {
      name: "notification_recipient_email_check",
      description:
        "Determines whether the notification recipient email is subscribed to the notification.",
      method: "HEAD",
      path: RECIPIENT_EMAIL_PATH,
      operationId: "NotificationRecipientEmail_CheckEntityExists",
      inputSchema: recipientEmailSchema,
      handler: (input) =>
        run(
          recipientEmailSchema,
          input,
          async (parsed): Promise<{ subscribed: boolean }> => ({
            subscribed: await client.recipientEmailCheck(parsed),
          })
        ),
    },
    {
      name: "notification_recipient_email_create_or_update",
      description: "Adds the email address to the list of recipients for the notification.",
      method: "PUT",
      path: RECIPIENT_EMAIL_PATH,
      operationId: "NotificationRecipientEmail_CreateOrUpdate",
      inputSchema: recipientEmailSchema,
      handler: (input) =>
        run(
          recipientEmailSchema,
          input,
          async (parsed): Promise<RecipientEmailContract> =>
            client.recipientEmailCreateOrUpdate(parsed)
        ),
    },
    {
      name: "notification_recipient_user_list",
      description: "Gets the list of notification recipient users subscribed to the notification.",
      method: "GET",
      path: RECIPIENT_USERS_PATH,
      operationId: "NotificationRecipientUser_ListByNotification",
      inputSchema: notificationSchema,
      handler: (input) =>
        run(
          notificationSchema,
          input,
          async (parsed): Promise<RecipientUserCollection> => client.recipientUserList(parsed)
        ),
    },
    {
      name: "notification_recipient_user_delete",
      description: "Removes the API Management user from the list of notification recipients.",
      method: "DELETE",
      path: RECIPIENT_USER_PATH,
      operationId: "NotificationRecipientUser_Delete",
      inputSchema: recipientUserSchema,
      handler: (input) =>
        run(recipientUserSchema, input, async (parsed): Promise<string> => {
          await client.recipientUserDelete(parsed);
          return "deleted";
        }),
    },
    {
      name: "notification_recipient_user_check",
      description:
        "Determines whether the notification recipient user is subscribed to the notification.",
      method: "HEAD",
      path: RECIPIENT_USER_PATH,
      operationId: "NotificationRecipientUser_CheckEntityExists",
      inputSchema: recipientUserSchema,
      handler: (input) =>
        run(
          recipientUserSchema,
          input,
          async (parsed): Promise<{ subscribed: boolean }> => ({
            subscribed: await client.recipientUserCheck(parsed),
          })
        ),
    },
    {
      name: "notification_recipient_user_create_or_update",
      description: "Adds the API Management user to the list of recipients for the notification.",
      method: "PUT",
      path: RECIPIENT_USER_PATH,
      operationId: "NotificationRecipientUser_CreateOrUpdate",
      inputSchema: recipientUserSchema,
      handler: (input) =>
        run(
          recipientUserSchema,
          input,
          async (parsed): Promise<RecipientUserContract> =>
            client.recipientUserCreateOrUpdate(parsed)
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
