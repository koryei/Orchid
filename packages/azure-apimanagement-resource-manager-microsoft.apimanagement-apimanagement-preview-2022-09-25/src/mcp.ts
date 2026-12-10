/**
 * Semantic MCP server for the Azure API Management notification and recipient
 * APIs (api-version 2022-09-01-preview).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { NotificationClient, type JsonObject } from "./client";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The Azure subscription identifier that contains the API Management service.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the API Management service.");

const serviceNameSchema = z
  .string()
  .min(1)
  .describe("The name of the API Management service instance.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override; defaults to 2022-09-01-preview.");

const notificationNameSchema = z
  .string()
  .min(1)
  .describe("Notification identifier, for example RequestPublisherNotificationMessage.");

const userIdSchema = z.string().min(1).describe("API Management user identifier.");

const emailSchema = z.string().min(1).describe("Email address of the notification recipient.");

const serviceScopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const notificationScopeShape = {
  ...serviceScopeShape,
  notificationName: notificationNameSchema,
};

const baseSchema = z.object(serviceScopeShape);

const notificationSchema = z.object(notificationScopeShape);

const recipientUserSchema = z.object({ ...notificationScopeShape, userId: userIdSchema });

const recipientEmailSchema = z.object({ ...notificationScopeShape, email: emailSchema });

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: NotificationClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: NotificationClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: NotificationClient) => Promise<unknown>;
}

let sharedClient: NotificationClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): NotificationClient {
  if (sharedClient === null) {
    sharedClient = new NotificationClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: NotificationClient): Promise<unknown> => {
      const parsed: z.infer<S> = spec.inputSchema.parse(input);
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "notification_listByService",
    description: "Lists a collection of notification properties defined within a service instance.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications",
    inputSchema: baseSchema.extend({
      top: z.number().int().min(1).optional().describe("Number of records to return."),
      skip: z.number().int().min(0).optional().describe("Number of records to skip."),
    }),
    handler: (input, client) =>
      client.listNotifications(input, { top: input.top, skip: input.skip }),
  }),
  defineTool({
    name: "notification_get",
    description: "Gets the details of the notification specified by its identifier.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}",
    inputSchema: notificationSchema,
    handler: (input, client) => client.getNotification(input),
  }),
  defineTool({
    name: "notification_createOrUpdate",
    description: "Creates or updates the API Management publisher notification.",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}",
    inputSchema: notificationSchema.extend({
      ifMatch: z.string().optional().describe("ETag of the entity for optimistic concurrency."),
    }),
    handler: (input, client) => client.createOrUpdateNotification(input),
  }),
  defineTool({
    name: "notificationRecipientUser_listByNotification",
    description: "Gets the list of notification recipient users subscribed to the notification.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}/recipientUsers",
    inputSchema: notificationSchema,
    handler: (input, client) => client.listNotificationRecipientUsers(input),
  }),
  defineTool({
    name: "notificationRecipientUser_checkEntityExists",
    description: "Determines whether the notification recipient user is subscribed to the notification.",
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}/recipientUsers/{userId}",
    inputSchema: recipientUserSchema,
    handler: (input, client) => client.checkNotificationRecipientUserExists(input),
  }),
  defineTool({
    name: "notificationRecipientUser_createOrUpdate",
    description: "Adds the API Management user to the list of recipients for the notification.",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}/recipientUsers/{userId}",
    inputSchema: recipientUserSchema,
    handler: (input, client) => client.addNotificationRecipientUser(input),
  }),
  defineTool({
    name: "notificationRecipientUser_delete",
    description: "Removes the API Management user from the list of notification recipients.",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}/recipientUsers/{userId}",
    inputSchema: recipientUserSchema,
    handler: (input, client) => client.removeNotificationRecipientUser(input),
  }),
  defineTool({
    name: "notificationRecipientEmail_listByNotification",
    description: "Gets the list of notification recipient emails subscribed to a notification.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}/recipientEmails",
    inputSchema: notificationSchema,
    handler: (input, client) => client.listNotificationRecipientEmails(input),
  }),
  defineTool({
    name: "notificationRecipientEmail_checkEntityExists",
    description: "Determines whether the notification recipient email is subscribed to the notification.",
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}/recipientEmails/{email}",
    inputSchema: recipientEmailSchema,
    handler: (input, client) => client.checkNotificationRecipientEmailExists(input),
  }),
  defineTool({
    name: "notificationRecipientEmail_createOrUpdate",
    description: "Adds the email address to the list of recipients for the notification.",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}/recipientEmails/{email}",
    inputSchema: recipientEmailSchema,
    handler: (input, client) => client.addNotificationRecipientEmail(input),
  }),
  defineTool({
    name: "notificationRecipientEmail_delete",
    description: "Removes the email address from the list of notification recipients.",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}/recipientEmails/{email}",
    inputSchema: recipientEmailSchema,
    handler: (input, client) => client.removeNotificationRecipientEmail(input),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: NotificationClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
