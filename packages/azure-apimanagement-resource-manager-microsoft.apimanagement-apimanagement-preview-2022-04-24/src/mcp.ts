/**
 * Semantic MCP (Model Context Protocol) server surface for the Azure API
 * Management notifications API (`2022-04-01-preview`).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link NotificationsClient}.
 */
import { z } from "zod";
import { NotificationsClient } from "./client";

/** A single MCP tool exposing one management-plane operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: NotificationsClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: NotificationsClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: NotificationsClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const subscriptionId = z.string().min(1).max(128).describe("Azure subscription identifier (GUID)");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()+]+$/u, "Resource group names allow letters, digits, -, _, ., ( and )")
  .describe("Resource group containing the API Management service");
const serviceName = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/u, "Service names start with a letter and contain only letters, digits and dashes")
  .describe("API Management service instance name");
const notificationName = z
  .enum([
    "RequestPublisherNotificationMessage",
    "PurchasePublisherNotificationMessage",
    "NewApplicationNotificationMessage",
    "B2BApplicationNotificationMessage",
    "QuotaLimitApproachingPublisherNotificationMessage",
    "AdministrativeNotificationMessage",
    "PasswordExpirationNotificationMessage",
    "SubscriptionActivationNotificationMessage",
    "ApiManagementNotificationMessage",
  ])
  .describe("Well-known notification identifier");
const userId = z.string().min(1).max(80).describe("API Management user identifier");
const email = z.string().min(3).max(254).email().describe("Recipient email address");
const ifMatch = z
  .string()
  .min(1)
  .describe("ETag of the current entity; use * to target any version (If-Match header)");

const servicePathParams = {
  subscriptionId,
  resourceGroupName,
  serviceName,
};

const notificationPathParams = { ...servicePathParams, notificationName };

const pagingShape = {
  top: z.number().int().positive().max(500).optional().describe("Maximum number of records to return ($top)"),
  skip: z.number().int().nonnegative().optional().describe("Number of records to skip ($skip)"),
};

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "notification_list_by_service",
    description: "Lists the publisher notification properties defined in an API Management service instance.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications",
    inputSchema: z.object({ ...servicePathParams, ...pagingShape }).strict(),
    handler: (input, client) =>
      client.listNotifications(input.subscriptionId, input.resourceGroupName, input.serviceName, {
        top: input.top,
        skip: input.skip,
      }),
  }),
  defineTool({
    name: "notification_get",
    description: "Gets the details of a single publisher notification by its identifier.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}",
    inputSchema: z.object({ ...notificationPathParams }).strict(),
    handler: (input, client) =>
      client.getNotification(input.subscriptionId, input.resourceGroupName, input.serviceName, input.notificationName),
  }),
  defineTool({
    name: "notification_create_or_update",
    description: "Creates or updates a publisher notification, optionally guarded by an If-Match ETag.",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}",
    inputSchema: z.object({ ...notificationPathParams, ifMatch: ifMatch.optional() }).strict(),
    handler: (input, client) =>
      client.createOrUpdateNotification(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.notificationName,
        { ifMatch: input.ifMatch }
      ),
  }),
  defineTool({
    name: "notification_recipient_user_list_by_notification",
    description: "Lists the users subscribed to receive a given notification.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}/recipientUsers",
    inputSchema: z.object({ ...notificationPathParams }).strict(),
    handler: (input, client) =>
      client.listRecipientUsers(input.subscriptionId, input.resourceGroupName, input.serviceName, input.notificationName),
  }),
  defineTool({
    name: "notification_recipient_user_check_entity_exists",
    description: "Reports whether a user is subscribed to a notification (HTTP HEAD probe).",
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}/recipientUsers/{userId}",
    inputSchema: z.object({ ...notificationPathParams, userId }).strict(),
    handler: (input, client) =>
      client.checkRecipientUserExists(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.notificationName,
        input.userId
      ),
  }),
  defineTool({
    name: "notification_recipient_user_create_or_update",
    description: "Adds an API Management user to the recipient list of a notification.",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}/recipientUsers/{userId}",
    inputSchema: z.object({ ...notificationPathParams, userId }).strict(),
    handler: (input, client) =>
      client.addRecipientUser(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.notificationName,
        input.userId
      ),
  }),
  defineTool({
    name: "notification_recipient_user_delete",
    description: "Removes an API Management user from the recipient list of a notification.",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}/recipientUsers/{userId}",
    inputSchema: z.object({ ...notificationPathParams, userId }).strict(),
    handler: (input, client) =>
      client.deleteRecipientUser(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.notificationName,
        input.userId
      ),
  }),
  defineTool({
    name: "notification_recipient_email_list_by_notification",
    description: "Lists the email addresses subscribed to receive a given notification.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}/recipientEmails",
    inputSchema: z.object({ ...notificationPathParams }).strict(),
    handler: (input, client) =>
      client.listRecipientEmails(input.subscriptionId, input.resourceGroupName, input.serviceName, input.notificationName),
  }),
  defineTool({
    name: "notification_recipient_email_check_entity_exists",
    description: "Reports whether an email address is subscribed to a notification (HTTP HEAD probe).",
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}/recipientEmails/{email}",
    inputSchema: z.object({ ...notificationPathParams, email }).strict(),
    handler: (input, client) =>
      client.checkRecipientEmailExists(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.notificationName,
        input.email
      ),
  }),
  defineTool({
    name: "notification_recipient_email_create_or_update",
    description: "Adds an email address to the recipient list of a notification.",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}/recipientEmails/{email}",
    inputSchema: z.object({ ...notificationPathParams, email }).strict(),
    handler: (input, client) =>
      client.addRecipientEmail(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.notificationName,
        input.email
      ),
  }),
  defineTool({
    name: "notification_recipient_email_delete",
    description: "Removes an email address from the recipient list of a notification.",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/notifications/{notificationName}/recipientEmails/{email}",
    inputSchema: z.object({ ...notificationPathParams, email }).strict(),
    handler: (input, client) =>
      client.deleteRecipientEmail(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.notificationName,
        input.email
      ),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: NotificationsClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
