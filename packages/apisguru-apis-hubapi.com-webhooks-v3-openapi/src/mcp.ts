/**
 * Semantic MCP server for the HubSpot Webhooks API (v3).
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import type { WebhooksClient } from "./client";
import { WebhooksClient as WebhooksClientImpl } from "./client";
import type {
  BatchInputSubscriptionBatchUpdateRequest,
  SettingsChangeRequest,
  SubscriptionCreateRequest,
  SubscriptionPatchRequest,
} from "./types";

/** Positive int32 app identifier path parameter. */
export const appIdSchema = z
  .number()
  .int()
  .min(1)
  .max(2_147_483_647)
  .describe("The HubSpot app id that owns the webhook configuration.");

/** Positive int32 subscription identifier path parameter. */
export const subscriptionIdSchema = z
  .number()
  .int()
  .min(1)
  .max(2_147_483_647)
  .describe("The id of the event subscription.");

/** Throttling configuration for webhook delivery. */
export const throttlingSettingsSchema = z
  .object({
    maxConcurrentRequests: z
      .number()
      .int()
      .min(1)
      .max(2_147_483_647)
      .describe("Maximum number of concurrent HTTP requests HubSpot may make to the target URL."),
    period: z
      .enum(["SECONDLY", "ROLLING_MINUTE"])
      .describe("Time scale for the throttling setting."),
  })
  .strict();

/** Body for PUT /webhooks/v3/{appId}/settings. */
export const settingsChangeRequestSchema = z
  .object({
    targetUrl: z
      .string()
      .url()
      .describe("Publicly available URL for HubSpot to call where event payloads are delivered."),
    throttling: throttlingSettingsSchema,
  })
  .strict();

/** Event types accepted by subscription endpoints. */
export const subscriptionEventTypeSchema = z.enum([
  "contact.propertyChange",
  "company.propertyChange",
  "deal.propertyChange",
  "ticket.propertyChange",
  "product.propertyChange",
  "line_item.propertyChange",
  "contact.creation",
  "contact.deletion",
  "contact.privacyDeletion",
  "company.creation",
  "company.deletion",
  "deal.creation",
  "deal.deletion",
  "ticket.creation",
  "ticket.deletion",
  "product.creation",
  "product.deletion",
  "line_item.creation",
  "line_item.deletion",
  "conversation.creation",
  "conversation.deletion",
  "conversation.newMessage",
  "conversation.privacyDeletion",
  "conversation.propertyChange",
  "contact.merge",
  "company.merge",
  "deal.merge",
  "ticket.merge",
  "product.merge",
  "line_item.merge",
  "contact.restore",
  "company.restore",
  "deal.restore",
  "ticket.restore",
  "product.restore",
  "line_item.restore",
  "contact.associationChange",
  "company.associationChange",
  "deal.associationChange",
  "ticket.associationChange",
  "line_item.associationChange",
]);

/** Body for POST /webhooks/v3/{appId}/subscriptions. */
export const subscriptionCreateRequestSchema = z
  .object({
    active: z
      .boolean()
      .optional()
      .describe("Determines if the subscription is active or paused. Defaults to false."),
    eventType: subscriptionEventTypeSchema.describe("Type of event to listen for."),
    propertyName: z
      .string()
      .min(1)
      .optional()
      .describe("Internal property name to monitor; only applies to propertyChange events."),
  })
  .strict();

/** Body for PATCH /webhooks/v3/{appId}/subscriptions/{subscriptionId}. */
export const subscriptionPatchRequestSchema = z
  .object({
    active: z.boolean().optional().describe("Determines if the subscription is active or paused."),
  })
  .strict();

/** A single entry of a batch subscription update. */
export const subscriptionBatchUpdateRequestSchema = z
  .object({
    active: z.boolean().describe("Target active state for the subscription."),
    id: z.number().int().min(1).describe("Id of the subscription to update."),
  })
  .strict();

/** Body for POST /webhooks/v3/{appId}/subscriptions/batch/update. */
export const batchInputSubscriptionBatchUpdateRequestSchema = z
  .object({
    inputs: z
      .array(subscriptionBatchUpdateRequestSchema)
      .min(1)
      .describe("Subscriptions to update in a single batch call."),
  })
  .strict();

/** Schema for tools that take no body arguments. */
export const emptyInputSchema = z.object({}).strict();

/** A single MCP tool definition. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  /** HTTP method of the underlying OpenAPI operation. */
  readonly method: string;
  /** Path template of the underlying OpenAPI operation. */
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown, z.ZodTypeDef, unknown>;
  /** Executes the tool against a configured SDK client. */
  readonly handler: (client: WebhooksClient, args: unknown) => Promise<unknown>;
}

const appIdOnlySchema = z.object({ appId: appIdSchema }).strict();

const subscriptionIdOnlySchema = z
  .object({ appId: appIdSchema, subscriptionId: subscriptionIdSchema })
  .strict();

/** Manifest of every MCP tool exposed by this server. */
export const MCP_TOOLS: readonly McpTool[] = [
  {
    name: "get_webhook_settings",
    description: "Read the webhook settings (target URL and throttling) configured for an app.",
    method: "GET",
    path: "/webhooks/v3/{appId}/settings",
    operationId: "get-/webhooks/v3/{appId}/settings_getAll",
    inputSchema: appIdOnlySchema,
    handler: async (client, args) => {
      const { appId } = appIdOnlySchema.parse(args);
      return client.getSettings(appId);
    },
  },
  {
    name: "clear_webhook_settings",
    description: "Clear the webhook settings configured for an app.",
    method: "DELETE",
    path: "/webhooks/v3/{appId}/settings",
    operationId: "delete-/webhooks/v3/{appId}/settings_clear",
    inputSchema: appIdOnlySchema,
    handler: async (client, args) => {
      const { appId } = appIdOnlySchema.parse(args);
      await client.clearSettings(appId);
      return { cleared: true, appId };
    },
  },
  {
    name: "configure_webhook_settings",
    description: "Create or replace the webhook settings for an app, including throttling.",
    method: "PUT",
    path: "/webhooks/v3/{appId}/settings",
    operationId: "put-/webhooks/v3/{appId}/settings_configure",
    inputSchema: z
      .object({ appId: appIdSchema, settings: settingsChangeRequestSchema })
      .strict(),
    handler: async (client, args) => {
      const { appId, settings } = z
        .object({ appId: appIdSchema, settings: settingsChangeRequestSchema })
        .strict()
        .parse(args);
      return client.configureSettings(appId, settings as SettingsChangeRequest);
    },
  },
  {
    name: "list_subscriptions",
    description: "List every event subscription configured for an app.",
    method: "GET",
    path: "/webhooks/v3/{appId}/subscriptions",
    operationId: "get-/webhooks/v3/{appId}/subscriptions_getAll",
    inputSchema: appIdOnlySchema,
    handler: async (client, args) => {
      const { appId } = appIdOnlySchema.parse(args);
      return client.getSubscriptions(appId);
    },
  },
  {
    name: "create_subscription",
    description: "Create a new event subscription for an app.",
    method: "POST",
    path: "/webhooks/v3/{appId}/subscriptions",
    operationId: "post-/webhooks/v3/{appId}/subscriptions_create",
    inputSchema: z
      .object({ appId: appIdSchema, subscription: subscriptionCreateRequestSchema })
      .strict(),
    handler: async (client, args) => {
      const { appId, subscription } = z
        .object({ appId: appIdSchema, subscription: subscriptionCreateRequestSchema })
        .strict()
        .parse(args);
      return client.createSubscription(appId, subscription as SubscriptionCreateRequest);
    },
  },
  {
    name: "update_subscriptions_batch",
    description: "Activate or pause many subscriptions in one request.",
    method: "POST",
    path: "/webhooks/v3/{appId}/subscriptions/batch/update",
    operationId: "post-/webhooks/v3/{appId}/subscriptions/batch/update_updateBatch",
    inputSchema: z
      .object({ appId: appIdSchema, batch: batchInputSubscriptionBatchUpdateRequestSchema })
      .strict(),
    handler: async (client, args) => {
      const { appId, batch } = z
        .object({ appId: appIdSchema, batch: batchInputSubscriptionBatchUpdateRequestSchema })
        .strict()
        .parse(args);
      return client.updateSubscriptionsBatch(
        appId,
        batch as BatchInputSubscriptionBatchUpdateRequest,
      );
    },
  },
  {
    name: "archive_subscription",
    description: "Archive (delete) a single event subscription.",
    method: "DELETE",
    path: "/webhooks/v3/{appId}/subscriptions/{subscriptionId}",
    operationId: "delete-/webhooks/v3/{appId}/subscriptions/{subscriptionId}_archive",
    inputSchema: subscriptionIdOnlySchema,
    handler: async (client, args) => {
      const { appId, subscriptionId } = subscriptionIdOnlySchema.parse(args);
      await client.archiveSubscription(appId, subscriptionId);
      return { archived: true, appId, subscriptionId };
    },
  },
  {
    name: "get_subscription",
    description: "Read a single event subscription by id.",
    method: "GET",
    path: "/webhooks/v3/{appId}/subscriptions/{subscriptionId}",
    operationId: "get-/webhooks/v3/{appId}/subscriptions/{subscriptionId}_getById",
    inputSchema: subscriptionIdOnlySchema,
    handler: async (client, args) => {
      const { appId, subscriptionId } = subscriptionIdOnlySchema.parse(args);
      return client.getSubscription(appId, subscriptionId);
    },
  },
  {
    name: "update_subscription",
    description: "Update a single event subscription, e.g. to activate or pause it.",
    method: "PATCH",
    path: "/webhooks/v3/{appId}/subscriptions/{subscriptionId}",
    operationId: "patch-/webhooks/v3/{appId}/subscriptions/{subscriptionId}_update",
    inputSchema: z
      .object({
        appId: appIdSchema,
        subscriptionId: subscriptionIdSchema,
        patch: subscriptionPatchRequestSchema,
      })
      .strict(),
    handler: async (client, args) => {
      const { appId, subscriptionId, patch } = z
        .object({
          appId: appIdSchema,
          subscriptionId: subscriptionIdSchema,
          patch: subscriptionPatchRequestSchema,
        })
        .strict()
        .parse(args);
      return client.updateSubscription(appId, subscriptionId, patch as SubscriptionPatchRequest);
    },
  },
];

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Validate tool arguments and run the matching handler. */
export async function callTool(client: WebhooksClient, name: string, args: unknown): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(client, args);
}

/** A minimal MCP server facade bound to one SDK client. */
export interface McpServer {
  readonly tools: readonly McpTool[];
  callTool(name: string, args: unknown): Promise<unknown>;
}

/** Create an MCP server bound to the given client (or a default one). */
export function createMcpServer(client: WebhooksClient = new WebhooksClientImpl()): McpServer {
  return {
    tools: MCP_TOOLS,
    callTool: (name, args) => callTool(client, name, args),
  };
}
