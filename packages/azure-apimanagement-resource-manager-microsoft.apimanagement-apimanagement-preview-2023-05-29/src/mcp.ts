/**
 * Semantic MCP server for the Azure API Management notification APIs.
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to {@link OrchidClient}.
 */
import { z } from "zod";
import {
  ApiError,
  NOTIFICATION_PATH,
  NOTIFICATIONS_PATH,
  RECIPIENT_EMAIL_PATH,
  RECIPIENT_EMAILS_PATH,
  RECIPIENT_USER_PATH,
  RECIPIENT_USERS_PATH,
  OrchidClient,
  createClient,
  type NotificationContract,
  type RequestOptions,
} from "./client";

/** Text content block returned by an MCP tool. */
export interface McpContent {
  type: "text";
  text: string;
}

/** Result returned by every MCP tool handler. */
export interface McpToolResult {
  content: McpContent[];
  isError?: boolean;
  structuredContent?: unknown;
}

/** One MCP tool: name, routing metadata, schema and handler. */
export interface McpTool<S extends z.ZodTypeAny = z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>) => Promise<McpToolResult>;
}

const serviceScope = {
  subscriptionId: z.string().min(1).describe("Azure subscription id"),
  resourceGroupName: z.string().min(1).describe("Resource group name"),
  serviceName: z.string().min(1).describe("API Management service name"),
};

const notificationScope = {
  ...serviceScope,
  notificationName: z.string().min(1).describe("Notification name, e.g. RequestPublisherNotificationMessage"),
};

const listSchema = z
  .object({
    ...serviceScope,
    top: z.number().int().positive().optional().describe("Number of records to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
  })
  .strict();

const notificationSchema = z.object({ ...notificationScope }).strict();

const notificationWriteSchema = z
  .object({
    ...notificationScope,
    ifMatch: z.string().optional().describe("ETag for optimistic concurrency (If-Match)"),
    body: z
      .object({ properties: z.record(z.unknown()).optional() })
      .strict()
      .optional()
      .describe("Notification contract payload"),
  })
  .strict();

const recipientUserSchema = z
  .object({ ...notificationScope, userId: z.string().min(1).describe("User identifier") })
  .strict();

const recipientEmailSchema = z
  .object({ ...notificationScope, email: z.string().min(1).describe("Recipient email address") })
  .strict();

function text(value: unknown): McpContent[] {
  return [{ type: "text", text: typeof value === "string" ? value : JSON.stringify(value) }];
}

function toOptions(input: { ifMatch?: string | undefined }): RequestOptions {
  return input.ifMatch === undefined ? {} : { ifMatch: input.ifMatch };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof ApiError) {
    return { content: text(`${error.status}: ${error.message}`), isError: true };
  }
  if (error instanceof Error) {
    return { content: text(error.message), isError: true };
  }
  return { content: text(String(error)), isError: true };
}

/** Build every tool bound to a concrete client instance. */
export function createMcpTools(client: OrchidClient): McpTool[] {
  return [
    {
      name: "notification_list_by_service",
      description: "Lists a collection of notification properties defined within a service instance.",
      method: "GET",
      path: NOTIFICATIONS_PATH,
      inputSchema: listSchema,
      handler: async (input: z.infer<typeof listSchema>) => {
        try {
          const result = await client.listNotifications(
            {
              subscriptionId: input.subscriptionId,
              resourceGroupName: input.resourceGroupName,
              serviceName: input.serviceName,
            },
            { top: input.top, skip: input.skip }
          );
          return { content: text(result), structuredContent: result };
        } catch (error) {
          return errorResult(error);
        }
      },
    },
    {
      name: "notification_get",
      description: "Gets the details of the Notification specified by its identifier.",
      method: "GET",
      path: NOTIFICATION_PATH,
      inputSchema: notificationSchema,
      handler: async (input: z.infer<typeof notificationSchema>) => {
        try {
          const result = await client.getNotification(input);
          return { content: text(result), structuredContent: result };
        } catch (error) {
          return errorResult(error);
        }
      },
    },
    {
      name: "notification_create_or_update",
      description: "Create or Update API Management publisher notification.",
      method: "PUT",
      path: NOTIFICATION_PATH,
      inputSchema: notificationWriteSchema,
      handler: async (input: z.infer<typeof notificationWriteSchema>) => {
        try {
          const body: NotificationContract = input.body ?? {};
          const result = await client.createOrUpdateNotification(input, body, toOptions(input));
          return { content: text(result), structuredContent: result };
        } catch (error) {
          return errorResult(error);
        }
      },
    },
    {
      name: "notification_recipient_user_list",
      description: "Gets the list of the Notification Recipient User subscribed to the notification.",
      method: "GET",
      path: RECIPIENT_USERS_PATH,
      inputSchema: notificationSchema,
      handler: async (input: z.infer<typeof notificationSchema>) => {
        try {
          const result = await client.listNotificationRecipientUsers(input);
          return { content: text(result), structuredContent: result };
        } catch (error) {
          return errorResult(error);
        }
      },
    },
    {
      name: "notification_recipient_user_check",
      description: "Determine if the Notification Recipient User is subscribed to the notification.",
      method: "HEAD",
      path: RECIPIENT_USER_PATH,
      inputSchema: recipientUserSchema,
      handler: async (input: z.infer<typeof recipientUserSchema>) => {
        try {
          const exists = await client.checkNotificationRecipientUserExists(input);
          return { content: text(JSON.stringify({ exists })), structuredContent: { exists } };
        } catch (error) {
          return errorResult(error);
        }
      },
    },
    {
      name: "notification_recipient_user_add",
      description: "Adds the API Management User to the list of Recipients for the Notification.",
      method: "PUT",
      path: RECIPIENT_USER_PATH,
      inputSchema: recipientUserSchema,
      handler: async (input: z.infer<typeof recipientUserSchema>) => {
        try {
          const result = await client.addNotificationRecipientUser(input);
          return { content: text(result), structuredContent: result };
        } catch (error) {
          return errorResult(error);
        }
      },
    },
    {
      name: "notification_recipient_user_remove",
      description: "Removes the API Management user from the list of Notification.",
      method: "DELETE",
      path: RECIPIENT_USER_PATH,
      inputSchema: recipientUserSchema,
      handler: async (input: z.infer<typeof recipientUserSchema>) => {
        try {
          const status = await client.removeNotificationRecipientUser(input);
          return { content: text(JSON.stringify({ status })), structuredContent: { status } };
        } catch (error) {
          return errorResult(error);
        }
      },
    },
    {
      name: "notification_recipient_email_list",
      description: "Gets the list of the Notification Recipient Emails subscribed to a notification.",
      method: "GET",
      path: RECIPIENT_EMAILS_PATH,
      inputSchema: notificationSchema,
      handler: async (input: z.infer<typeof notificationSchema>) => {
        try {
          const result = await client.listNotificationRecipientEmails(input);
          return { content: text(result), structuredContent: result };
        } catch (error) {
          return errorResult(error);
        }
      },
    },
    {
      name: "notification_recipient_email_check",
      description: "Determine if Notification Recipient Email subscribed to the notification.",
      method: "HEAD",
      path: RECIPIENT_EMAIL_PATH,
      inputSchema: recipientEmailSchema,
      handler: async (input: z.infer<typeof recipientEmailSchema>) => {
        try {
          const exists = await client.checkNotificationRecipientEmailExists(input);
          return { content: text(JSON.stringify({ exists })), structuredContent: { exists } };
        } catch (error) {
          return errorResult(error);
        }
      },
    },
    {
      name: "notification_recipient_email_add",
      description: "Adds the Email address to the list of Recipients for the Notification.",
      method: "PUT",
      path: RECIPIENT_EMAIL_PATH,
      inputSchema: recipientEmailSchema,
      handler: async (input: z.infer<typeof recipientEmailSchema>) => {
        try {
          const result = await client.addNotificationRecipientEmail(input);
          return { content: text(result), structuredContent: result };
        } catch (error) {
          return errorResult(error);
        }
      },
    },
    {
      name: "notification_recipient_email_remove",
      description: "Removes the email from the list of Notification.",
      method: "DELETE",
      path: RECIPIENT_EMAIL_PATH,
      inputSchema: recipientEmailSchema,
      handler: async (input: z.infer<typeof recipientEmailSchema>) => {
        try {
          const status = await client.removeNotificationRecipientEmail(input);
          return { content: text(JSON.stringify({ status })), structuredContent: { status } };
        } catch (error) {
          return errorResult(error);
        }
      },
    },
  ];
}

/** Default tool registry bound to a default client. */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(createClient());

/** Minimal MCP server surface over the tool registry. */
export interface McpServer {
  listTools: () => { name: string; description: string; inputSchema: unknown }[];
  callTool: (name: string, input: unknown) => Promise<McpToolResult>;
}

/** Build a server over a client (defaults to a fresh default client). */
export function createMcpServer(client: OrchidClient = createClient()): McpServer {
  const tools = createMcpTools(client);
  return {
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name: string, input: unknown): Promise<McpToolResult> => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: text(`Unknown tool: ${name}`), isError: true };
      }
      const parsed = tool.inputSchema.safeParse(input);
      if (!parsed.success) {
        return { content: text(`Invalid input: ${parsed.error.message}`), isError: true };
      }
      return tool.handler(parsed.data);
    },
  };
}
