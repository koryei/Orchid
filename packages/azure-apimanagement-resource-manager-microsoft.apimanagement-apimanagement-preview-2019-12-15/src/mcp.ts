import { z } from "zod";
import {
  ApiError,
  NOTIFICATION_NAMES,
  OrchidClient,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2019-12-15";
const SERVER_VERSION = "0.0.1";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const NOTIFICATIONS_PATH = `${SERVICE_PATH}/notifications`;
const NOTIFICATION_PATH = `${NOTIFICATIONS_PATH}/{notificationName}`;
const RECIPIENT_EMAILS_PATH = `${NOTIFICATION_PATH}/recipientEmails`;
const RECIPIENT_EMAIL_PATH = `${RECIPIENT_EMAILS_PATH}/{email}`;
const RECIPIENT_USERS_PATH = `${NOTIFICATION_PATH}/recipientUsers`;
const RECIPIENT_USER_PATH = `${RECIPIENT_USERS_PATH}/{userId}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the resource group");

const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service");

const notificationNameSchema = z
  .string()
  .min(1)
  .describe(`Notification Name Identifier (${NOTIFICATION_NAMES.join(", ")})`);

const emailSchema = z.string().min(1).max(256).describe("Email identifier");

const userIdSchema = z
  .string()
  .min(1)
  .max(80)
  .describe("User identifier. Must be unique in the current API Management service instance");

const topSchema = z.number().int().min(1).optional().describe("Number of records to return");

const skipSchema = z.number().int().min(0).optional().describe("Number of records to skip");

const ifMatchSchema = z
  .string()
  .min(1)
  .optional()
  .describe("ETag of the entity. Required when updating an existing notification");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2019-12-01-preview)");

const serviceScopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
};

const listByServiceSchema = z
  .object({ ...serviceScopeShape, top: topSchema, skip: skipSchema, apiVersion: apiVersionSchema })
  .strict();

const notificationScopeSchema = z
  .object({ ...serviceScopeShape, notificationName: notificationNameSchema, apiVersion: apiVersionSchema })
  .strict();

const notificationUpsertSchema = z
  .object({
    ...serviceScopeShape,
    notificationName: notificationNameSchema,
    ifMatch: ifMatchSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const recipientEmailSchema = z
  .object({
    ...serviceScopeShape,
    notificationName: notificationNameSchema,
    email: emailSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const recipientUserSchema = z
  .object({
    ...serviceScopeShape,
    notificationName: notificationNameSchema,
    userId: userIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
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

type ListByServiceInput = z.infer<typeof listByServiceSchema>;
type NotificationScopeInput = z.infer<typeof notificationScopeSchema>;
type NotificationUpsertInput = z.infer<typeof notificationUpsertSchema>;
type RecipientEmailInput = z.infer<typeof recipientEmailSchema>;
type RecipientUserInput = z.infer<typeof recipientUserSchema>;

function serviceScope(parsed: ListByServiceInput | NotificationScopeInput) {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
  };
}

function notificationScope(
  parsed: NotificationScopeInput | NotificationUpsertInput | RecipientEmailInput | RecipientUserInput
) {
  return { ...serviceScope(parsed), notificationName: parsed.notificationName };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "notification_list_by_service",
      description:
        "Lists a collection of notification properties defined within an API Management service instance (GET .../notifications).",
      method: "GET",
      path: NOTIFICATIONS_PATH,
      operationId: "Notification_ListByService",
      inputSchema: listByServiceSchema,
      handler: (input) =>
        run(listByServiceSchema, input, async (parsed): Promise<NotificationCollection> =>
          client.notificationListByService(
            { ...serviceScope(parsed), top: parsed.top, skip: parsed.skip },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "notification_get",
      description:
        "Gets the details of the notification specified by its identifier (GET .../notifications/{notificationName}).",
      method: "GET",
      path: NOTIFICATION_PATH,
      operationId: "Notification_Get",
      inputSchema: notificationScopeSchema,
      handler: (input) =>
        run(notificationScopeSchema, input, async (parsed): Promise<NotificationContract> =>
          client.notificationGet(notificationScope(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "notification_create_or_update",
      description:
        "Creates or updates an API Management publisher notification (PUT .../notifications/{notificationName}).",
      method: "PUT",
      path: NOTIFICATION_PATH,
      operationId: "Notification_CreateOrUpdate",
      inputSchema: notificationUpsertSchema,
      handler: (input) =>
        run(notificationUpsertSchema, input, async (parsed): Promise<NotificationContract> =>
          client.notificationCreateOrUpdate(notificationScope(parsed), parsed.ifMatch, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "notification_recipient_user_list_by_notification",
      description:
        "Gets the list of notification recipient users subscribed to a notification (GET .../recipientUsers).",
      method: "GET",
      path: RECIPIENT_USERS_PATH,
      operationId: "NotificationRecipientUser_ListByNotification",
      inputSchema: notificationScopeSchema,
      handler: (input) =>
        run(notificationScopeSchema, input, async (parsed): Promise<RecipientUserCollection> =>
          client.notificationRecipientUserListByNotification(notificationScope(parsed), {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "notification_recipient_user_check_entity_exists",
      description:
        "Determines whether the notification recipient user is subscribed (HEAD .../recipientUsers/{userId}).",
      method: "HEAD",
      path: RECIPIENT_USER_PATH,
      operationId: "NotificationRecipientUser_CheckEntityExists",
      inputSchema: recipientUserSchema,
      handler: (input) =>
        run(recipientUserSchema, input, async (parsed): Promise<boolean> =>
          client.notificationRecipientUserCheckEntityExists(
            { ...notificationScope(parsed), userId: parsed.userId },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "notification_recipient_user_create_or_update",
      description:
        "Adds the API Management user to the notification recipient list (PUT .../recipientUsers/{userId}).",
      method: "PUT",
      path: RECIPIENT_USER_PATH,
      operationId: "NotificationRecipientUser_CreateOrUpdate",
      inputSchema: recipientUserSchema,
      handler: (input) =>
        run(recipientUserSchema, input, async (parsed): Promise<RecipientUserContract> =>
          client.notificationRecipientUserCreateOrUpdate(
            { ...notificationScope(parsed), userId: parsed.userId },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "notification_recipient_user_delete",
      description:
        "Removes the API Management user from the notification recipient list (DELETE .../recipientUsers/{userId}).",
      method: "DELETE",
      path: RECIPIENT_USER_PATH,
      operationId: "NotificationRecipientUser_Delete",
      inputSchema: recipientUserSchema,
      handler: (input) =>
        run(recipientUserSchema, input, async (parsed): Promise<void> =>
          client.notificationRecipientUserDelete(
            { ...notificationScope(parsed), userId: parsed.userId },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "notification_recipient_email_list_by_notification",
      description:
        "Gets the list of notification recipient emails subscribed to a notification (GET .../recipientEmails).",
      method: "GET",
      path: RECIPIENT_EMAILS_PATH,
      operationId: "NotificationRecipientEmail_ListByNotification",
      inputSchema: notificationScopeSchema,
      handler: (input) =>
        run(notificationScopeSchema, input, async (parsed): Promise<RecipientEmailCollection> =>
          client.notificationRecipientEmailListByNotification(notificationScope(parsed), {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "notification_recipient_email_check_entity_exists",
      description:
        "Determines whether the notification recipient email is subscribed (HEAD .../recipientEmails/{email}).",
      method: "HEAD",
      path: RECIPIENT_EMAIL_PATH,
      operationId: "NotificationRecipientEmail_CheckEntityExists",
      inputSchema: recipientEmailSchema,
      handler: (input) =>
        run(recipientEmailSchema, input, async (parsed): Promise<boolean> =>
          client.notificationRecipientEmailCheckEntityExists(
            { ...notificationScope(parsed), email: parsed.email },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "notification_recipient_email_create_or_update",
      description:
        "Adds the email address to the notification recipient list (PUT .../recipientEmails/{email}).",
      method: "PUT",
      path: RECIPIENT_EMAIL_PATH,
      operationId: "NotificationRecipientEmail_CreateOrUpdate",
      inputSchema: recipientEmailSchema,
      handler: (input) =>
        run(recipientEmailSchema, input, async (parsed): Promise<RecipientEmailContract> =>
          client.notificationRecipientEmailCreateOrUpdate(
            { ...notificationScope(parsed), email: parsed.email },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "notification_recipient_email_delete",
      description:
        "Removes the email from the notification recipient list (DELETE .../recipientEmails/{email}).",
      method: "DELETE",
      path: RECIPIENT_EMAIL_PATH,
      operationId: "NotificationRecipientEmail_Delete",
      inputSchema: recipientEmailSchema,
      handler: (input) =>
        run(recipientEmailSchema, input, async (parsed): Promise<void> =>
          client.notificationRecipientEmailDelete(
            { ...notificationScope(parsed), email: parsed.email },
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
