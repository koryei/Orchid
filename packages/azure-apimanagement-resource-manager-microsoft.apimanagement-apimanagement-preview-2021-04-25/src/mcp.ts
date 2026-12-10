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

/** Semantic MCP server exposing every notification operation of the Azure API Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-25";
const SERVER_VERSION = "0.0.1";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const NOTIFICATION_PATH = `${SERVICE_PATH}/notifications/{notificationName}`;

const scopeSchema = {
  subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
  resourceGroupName: z.string().min(1).describe("Azure resource group name"),
  serviceName: z.string().min(1).describe("API Management service instance name"),
};

const notificationNameSchema = z
  .string()
  .min(1)
  .describe("Notification identifier, e.g. RequestPublisherNotificationMessage");

const propertiesSchema = z
  .object({
    title: z.string().optional().describe("Notification title"),
    description: z.string().optional().describe("Notification description"),
  })
  .strict();

const listServiceInput = z
  .object({
    ...scopeSchema,
    top: z.number().int().positive().optional().describe("Number of records to return ($top)"),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip ($skip)"),
  })
  .strict();

const notificationInput = z
  .object({
    ...scopeSchema,
    notificationName: notificationNameSchema,
  })
  .strict();

const updateNotificationInput = z
  .object({
    ...scopeSchema,
    notificationName: notificationNameSchema,
    properties: propertiesSchema.optional().describe("Notification properties to set"),
    ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency (If-Match)"),
  })
  .strict();

const recipientUserInput = z
  .object({
    ...scopeSchema,
    notificationName: notificationNameSchema,
    userId: z.string().min(1).describe("API Management user identifier"),
  })
  .strict();

const recipientEmailInput = z
  .object({
    ...scopeSchema,
    notificationName: notificationNameSchema,
    email: z.string().min(1).describe("Recipient email address"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text =
    data === undefined ? "ok" : typeof data === "string" ? data : JSON.stringify(data);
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
        "List the notification properties defined within an API Management service instance (GET .../notifications).",
      method: "GET",
      path: `${SERVICE_PATH}/notifications`,
      operationId: "Notification_ListByService",
      inputSchema: listServiceInput,
      handler: (input) =>
        run(listServiceInput, input, async (parsed) =>
          client.notificationListByService({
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
      description: "Get the details of one notification by its identifier (GET .../notifications/{notificationName}).",
      method: "GET",
      path: NOTIFICATION_PATH,
      operationId: "Notification_Get",
      inputSchema: notificationInput,
      handler: (input) =>
        run(notificationInput, input, async (parsed) =>
          client.notificationGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            notificationName: parsed.notificationName,
          })
        ),
    },
    {
      name: "notification_create_or_update",
      description:
        "Create or update the publisher notification of an API Management service (PUT .../notifications/{notificationName}).",
      method: "PUT",
      path: NOTIFICATION_PATH,
      operationId: "Notification_CreateOrUpdate",
      inputSchema: updateNotificationInput,
      handler: (input) =>
        run(updateNotificationInput, input, async (parsed) =>
          client.notificationCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            notificationName: parsed.notificationName,
            properties: parsed.properties,
            ifMatch: parsed.ifMatch,
          })
        ),
    },
    {
      name: "notification_recipient_user_list",
      description:
        "List the users subscribed to a notification (GET .../notifications/{notificationName}/recipientUsers).",
      method: "GET",
      path: `${NOTIFICATION_PATH}/recipientUsers`,
      operationId: "NotificationRecipientUser_ListByNotification",
      inputSchema: notificationInput,
      handler: (input) =>
        run(notificationInput, input, async (parsed) =>
          client.notificationRecipientUserList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            notificationName: parsed.notificationName,
          })
        ),
    },
    {
      name: "notification_recipient_user_check",
      description:
        "Determine whether a user is subscribed to a notification (HEAD .../recipientUsers/{userId}).",
      method: "HEAD",
      path: `${NOTIFICATION_PATH}/recipientUsers/{userId}`,
      operationId: "NotificationRecipientUser_CheckEntityExists",
      inputSchema: recipientUserInput,
      handler: (input) =>
        run(recipientUserInput, input, async (parsed) =>
          client.notificationRecipientUserCheck({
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
      description:
        "Add a user to the recipient list of a notification (PUT .../recipientUsers/{userId}).",
      method: "PUT",
      path: `${NOTIFICATION_PATH}/recipientUsers/{userId}`,
      operationId: "NotificationRecipientUser_CreateOrUpdate",
      inputSchema: recipientUserInput,
      handler: (input) =>
        run(recipientUserInput, input, async (parsed) =>
          client.notificationRecipientUserCreateOrUpdate({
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
      description:
        "Remove a user from the recipient list of a notification (DELETE .../recipientUsers/{userId}).",
      method: "DELETE",
      path: `${NOTIFICATION_PATH}/recipientUsers/{userId}`,
      operationId: "NotificationRecipientUser_Delete",
      inputSchema: recipientUserInput,
      handler: (input) =>
        run(recipientUserInput, input, async (parsed) =>
          client.notificationRecipientUserDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            notificationName: parsed.notificationName,
            userId: parsed.userId,
          })
        ),
    },
    {
      name: "notification_recipient_email_list",
      description:
        "List the emails subscribed to a notification (GET .../notifications/{notificationName}/recipientEmails).",
      method: "GET",
      path: `${NOTIFICATION_PATH}/recipientEmails`,
      operationId: "NotificationRecipientEmail_ListByNotification",
      inputSchema: notificationInput,
      handler: (input) =>
        run(notificationInput, input, async (parsed) =>
          client.notificationRecipientEmailList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            notificationName: parsed.notificationName,
          })
        ),
    },
    {
      name: "notification_recipient_email_check",
      description:
        "Determine whether an email is subscribed to a notification (HEAD .../recipientEmails/{email}).",
      method: "HEAD",
      path: `${NOTIFICATION_PATH}/recipientEmails/{email}`,
      operationId: "NotificationRecipientEmail_CheckEntityExists",
      inputSchema: recipientEmailInput,
      handler: (input) =>
        run(recipientEmailInput, input, async (parsed) =>
          client.notificationRecipientEmailCheck({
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
      description:
        "Add an email address to the recipient list of a notification (PUT .../recipientEmails/{email}).",
      method: "PUT",
      path: `${NOTIFICATION_PATH}/recipientEmails/{email}`,
      operationId: "NotificationRecipientEmail_CreateOrUpdate",
      inputSchema: recipientEmailInput,
      handler: (input) =>
        run(recipientEmailInput, input, async (parsed) =>
          client.notificationRecipientEmailCreateOrUpdate({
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
      description:
        "Remove an email address from the recipient list of a notification (DELETE .../recipientEmails/{email}).",
      method: "DELETE",
      path: `${NOTIFICATION_PATH}/recipientEmails/{email}`,
      operationId: "NotificationRecipientEmail_Delete",
      inputSchema: recipientEmailInput,
      handler: (input) =>
        run(recipientEmailInput, input, async (parsed) =>
          client.notificationRecipientEmailDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            notificationName: parsed.notificationName,
            email: parsed.email,
          })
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
