/**
 * Semantic MCP server for the Azure API Management Subscription API.
 * Every MCP tool carries a strict Zod input schema and an executable handler
 * wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  SubscriptionsClient,
  type SubscriptionContract,
  type SubscriptionListResponse,
} from "./client";

const subscriptionStateSchema = z.enum(["suspended", "active", "expired", "submitted", "rejected", "cancelled"]);

const commonPathSchema = z.object({
  subscriptionId: z.string().min(1).describe("Microsoft Azure subscription identifier."),
  resourceGroupName: z.string().min(1).describe("Azure resource group name."),
  serviceName: z
    .string()
    .min(1)
    .max(50)
    .describe("API Management service name."),
});

const itemPathSchema = commonPathSchema.extend({
  sid: z.string().min(1).max(256).describe("Subscription entity identifier."),
});

export const listSubscriptionsInputSchema = commonPathSchema.extend({
  filter: z.string().optional().describe("OData filter expression."),
  top: z.number().int().min(1).optional().describe("Number of records to return."),
  skip: z.number().int().min(0).optional().describe("Number of records to skip."),
});

export const getSubscriptionInputSchema = itemPathSchema;

export const getSubscriptionEntityTagInputSchema = itemPathSchema;

export const deleteSubscriptionInputSchema = itemPathSchema;

export const updateSubscriptionInputSchema = itemPathSchema.extend({
  ifMatch: z.string().min(1).describe("ETag of the entity or '*' for unconditional update."),
  notify: z.boolean().optional().describe("Notify subscribers about the state change."),
  appType: z.enum(["portal", "developerPortal"]).optional().describe("Application type of the request."),
  parameters: z
    .object({
      properties: z
        .object({
          allowTracing: z.boolean().optional(),
          displayName: z.string().optional(),
          expirationDate: z.string().optional(),
          ownerId: z.string().optional(),
          primaryKey: z.string().min(1).max(256).optional(),
          scope: z.string().optional(),
          secondaryKey: z.string().min(1).max(256).optional(),
          state: subscriptionStateSchema.optional(),
          stateComment: z.string().optional(),
        })
        .optional(),
    })
    .describe("Subscription update parameters."),
});

export const createOrUpdateSubscriptionInputSchema = itemPathSchema.extend({
  ifMatch: z.string().optional().describe("ETag when updating an existing entity."),
  notify: z.boolean().optional().describe("Notify subscribers about the state change."),
  appType: z.enum(["portal", "developerPortal"]).optional().describe("Application type of the request."),
  parameters: z
    .object({
      properties: z
        .object({
          allowTracing: z.boolean().optional(),
          displayName: z.string().min(1).max(100).optional(),
          ownerId: z.string().optional(),
          primaryKey: z.string().min(1).max(256).optional(),
          scope: z.string().optional(),
          secondaryKey: z.string().min(1).max(256).optional(),
          state: subscriptionStateSchema.optional(),
        })
        .optional(),
    })
    .describe("Subscription create parameters."),
});

export const regeneratePrimaryKeyInputSchema = itemPathSchema;

export const regenerateSecondaryKeyInputSchema = itemPathSchema;

export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny, Result = unknown> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  handler(input: z.infer<Schema>): Promise<Result>;
}

function tool<Schema extends z.ZodTypeAny, Result>(def: McpTool<Schema, Result>): McpTool<Schema, Result> {
  return def;
}

export function createMcpTools(client: SubscriptionsClient): McpTool[] {
  return [
    tool({
      name: "subscription_list",
      description: "List every API Management subscription in a service instance, with optional OData filtering and paging.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions",
      operationId: "Subscription_List",
      inputSchema: listSubscriptionsInputSchema,
      handler: (input: z.infer<typeof listSubscriptionsInputSchema>): Promise<SubscriptionListResponse> =>
        client.listSubscriptions({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          serviceName: input.serviceName,
          filter: input.filter,
          top: input.top,
          skip: input.skip,
        }),
    }),
    tool({
      name: "subscription_get",
      description: "Fetch a single API Management subscription entity by its identifier.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions/{sid}",
      operationId: "Subscription_Get",
      inputSchema: getSubscriptionInputSchema,
      handler: (input: z.infer<typeof getSubscriptionInputSchema>): Promise<SubscriptionContract> =>
        client.getSubscription(input),
    }),
    tool({
      name: "subscription_get_entity_tag",
      description: "Read the current ETag version of a subscription entity for conditional requests.",
      method: "HEAD",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions/{sid}",
      operationId: "Subscription_GetEntityTag",
      inputSchema: getSubscriptionEntityTagInputSchema,
      handler: (input: z.infer<typeof getSubscriptionEntityTagInputSchema>): Promise<{ etag: string | undefined }> =>
        client.getSubscriptionEntityTag(input),
    }),
    tool({
      name: "subscription_delete",
      description: "Delete an API Management subscription entity.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions/{sid}",
      operationId: "Subscription_Delete",
      inputSchema: deleteSubscriptionInputSchema,
      handler: async (input: z.infer<typeof deleteSubscriptionInputSchema>): Promise<{ deleted: boolean }> => {
        await client.deleteSubscription(input);
        return { deleted: true };
      },
    }),
    tool({
      name: "subscription_update",
      description: "Update the details of an existing subscription, optionally notifying the subscriber.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions/{sid}",
      operationId: "Subscription_Update",
      inputSchema: updateSubscriptionInputSchema,
      handler: async (input: z.infer<typeof updateSubscriptionInputSchema>): Promise<{ updated: boolean }> => {
        await client.updateSubscription(input);
        return { updated: true };
      },
    }),
    tool({
      name: "subscription_create_or_update",
      description: "Create a new subscription or replace an existing one for a user and product scope.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions/{sid}",
      operationId: "Subscription_CreateOrUpdate",
      inputSchema: createOrUpdateSubscriptionInputSchema,
      handler: (input: z.infer<typeof createOrUpdateSubscriptionInputSchema>): Promise<SubscriptionContract> =>
        client.createOrUpdateSubscription(input),
    }),
    tool({
      name: "subscription_regenerate_primary_key",
      description: "Regenerate the primary key of an existing subscription.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions/{sid}/regeneratePrimaryKey",
      operationId: "Subscription_RegeneratePrimaryKey",
      inputSchema: regeneratePrimaryKeyInputSchema,
      handler: async (input: z.infer<typeof regeneratePrimaryKeyInputSchema>): Promise<{ regenerated: string }> => {
        await client.regeneratePrimaryKey(input);
        return { regenerated: "primaryKey" };
      },
    }),
    tool({
      name: "subscription_regenerate_secondary_key",
      description: "Regenerate the secondary key of an existing subscription.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions/{sid}/regenerateSecondaryKey",
      operationId: "Subscription_RegenerateSecondaryKey",
      inputSchema: regenerateSecondaryKeyInputSchema,
      handler: async (input: z.infer<typeof regenerateSecondaryKeyInputSchema>): Promise<{ regenerated: string }> => {
        await client.regenerateSecondaryKey(input);
        return { regenerated: "secondaryKey" };
      },
    }),
  ];
}

export const MCP_TOOLS: McpTool[] = createMcpTools(new SubscriptionsClient());
