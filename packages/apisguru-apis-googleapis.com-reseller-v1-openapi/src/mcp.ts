/**
 * Semantic MCP server for the Google Workspace Reseller API.
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import type { ResellerClient } from "./client";
import { ResellerClient as ResellerClientImpl } from "./client";

/** Query parameters shared by every Reseller API operation. */
export const googleStandardQuerySchema = z
  .object({
    "$.xgafv": z.enum(["1", "2"]).optional(),
    access_token: z.string().optional(),
    alt: z.enum(["json", "media", "proto"]).optional(),
    callback: z.string().optional(),
    fields: z.string().optional(),
    key: z.string().optional(),
    oauth_token: z.string().optional(),
    prettyPrint: z.boolean().optional(),
    quotaUser: z.string().max(40).optional(),
    upload_protocol: z.string().optional(),
    uploadType: z.string().optional(),
  })
  .strict();

const common = googleStandardQuerySchema.shape;

/** A customer identifier: primary domain or Google-generated unique id. */
export const customerIdSchema = z.string().min(1);

/** A subscription identifier, unique per customer. */
export const subscriptionIdSchema = z.string().min(1);

/** Path parameters shared by the subscription operations. */
const subscriptionPath = {
  customerId: customerIdSchema,
  subscriptionId: subscriptionIdSchema,
};

/** Postal address of a customer. */
export const addressSchema = z
  .object({
    addressLine1: z.string().max(255).optional(),
    addressLine2: z.string().max(255).optional(),
    addressLine3: z.string().max(255).optional(),
    contactName: z.string().max(255).optional(),
    countryCode: z.string().optional(),
    kind: z.string().optional(),
    locality: z.string().max(255).optional(),
    organizationName: z.string().max(255).optional(),
    postalCode: z.string().optional(),
    region: z.string().max(255).optional(),
  })
  .strict();

/** Primary administrator of a TEAM customer. */
export const primaryAdminSchema = z
  .object({
    primaryEmail: z.string().optional(),
  })
  .strict();

/** The Reseller `Customer` resource. */
export const customerSchema = z
  .object({
    alternateEmail: z.string().optional(),
    customerDomain: z.string().optional(),
    customerDomainVerified: z.boolean().optional(),
    customerId: z.string().optional(),
    customerType: z.enum(["customerTypeUnspecified", "domain", "team"]).optional(),
    kind: z.string().optional(),
    phoneNumber: z.string().optional(),
    postalAddress: addressSchema.optional(),
    primaryAdmin: primaryAdminSchema.optional(),
    resourceUiUrl: z.string().optional(),
  })
  .strict();

/** Seat license counts of a subscription. */
export const seatsSchema = z
  .object({
    kind: z.string().optional(),
    licensedNumberOfSeats: z.number().int().optional(),
    maximumNumberOfSeats: z.number().int().optional(),
    numberOfSeats: z.number().int().optional(),
  })
  .strict();

/** Renewal settings of an annual commitment plan. */
export const renewalSettingsSchema = z
  .object({
    kind: z.string().optional(),
    renewalType: z.string().optional(),
  })
  .strict();

/** Payload of the `changePlan` operation. */
export const changePlanRequestSchema = z
  .object({
    dealCode: z.string().max(100).optional(),
    kind: z.string().optional(),
    planName: z.string().optional(),
    purchaseOrderId: z.string().max(80).optional(),
    seats: seatsSchema.optional(),
  })
  .strict();

/** The Reseller `Subscription` resource. */
export const subscriptionSchema = z
  .object({
    billingMethod: z.string().optional(),
    creationTime: z.string().optional(),
    customerDomain: z.string().optional(),
    customerId: z.string().optional(),
    dealCode: z.string().optional(),
    kind: z.string().optional(),
    plan: z
      .object({
        commitmentInterval: z
          .object({
            endTime: z.string().optional(),
            startTime: z.string().optional(),
          })
          .strict()
          .optional(),
        isCommitmentPlan: z.boolean().optional(),
        planName: z.string().optional(),
      })
      .strict()
      .optional(),
    purchaseOrderId: z.string().max(80).optional(),
    renewalSettings: renewalSettingsSchema.optional(),
    resourceUiUrl: z.string().optional(),
    seats: seatsSchema.optional(),
    skuId: z.string().optional(),
    skuName: z.string().optional(),
    status: z.string().optional(),
    subscriptionId: z.string().optional(),
    suspensionReasons: z.array(z.string()).optional(),
    transferInfo: z
      .object({
        currentLegacySkuId: z.string().optional(),
        minimumTransferableSeats: z.number().int().optional(),
        transferabilityExpirationTime: z.string().optional(),
      })
      .strict()
      .optional(),
    trialSettings: z
      .object({
        isInTrial: z.boolean().optional(),
        trialEndTime: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

/** Reason passed to `subscriptions.delete`. */
export const deletionTypeSchema = z.enum(["deletion_type_undefined", "cancel", "transfer_to_direct"]);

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
  readonly handler: (client: ResellerClient, args: unknown) => Promise<unknown>;
}

/** Manifest of every MCP tool exposed by this server. */
export const MCP_TOOLS: readonly McpTool[] = [
  {
    name: "reseller_customers_insert",
    description: "Orders a new customer's account, optionally transferring an existing resold account.",
    method: "POST",
    path: "/apps/reseller/v1/customers",
    operationId: "reseller.customers.insert",
    inputSchema: z
      .object({
        ...common,
        customerAuthToken: z.string().optional(),
        body: customerSchema,
      })
      .strict(),
    handler: async (client, args) => {
      const input = z
        .object({ ...common, customerAuthToken: z.string().optional(), body: customerSchema })
        .strict()
        .parse(args);
      const { body, ...query } = input;
      return client.insertCustomer(body, query);
    },
  },
  {
    name: "reseller_customers_get",
    description: "Gets a customer account by primary domain name or unique Google-generated identifier.",
    method: "GET",
    path: "/apps/reseller/v1/customers/{customerId}",
    operationId: "reseller.customers.get",
    inputSchema: z.object({ ...common, customerId: customerIdSchema }).strict(),
    handler: async (client, args) => {
      const { customerId, ...query } = z.object({ ...common, customerId: customerIdSchema }).strict().parse(args);
      return client.getCustomer(customerId, query);
    },
  },
  {
    name: "reseller_customers_patch",
    description: "Updates a customer account's settings using patch semantics.",
    method: "PATCH",
    path: "/apps/reseller/v1/customers/{customerId}",
    operationId: "reseller.customers.patch",
    inputSchema: z.object({ ...common, customerId: customerIdSchema, body: customerSchema }).strict(),
    handler: async (client, args) => {
      const { customerId, body, ...query } = z
        .object({ ...common, customerId: customerIdSchema, body: customerSchema })
        .strict()
        .parse(args);
      return client.patchCustomer(customerId, body, query);
    },
  },
  {
    name: "reseller_customers_update",
    description: "Updates a customer account's settings.",
    method: "PUT",
    path: "/apps/reseller/v1/customers/{customerId}",
    operationId: "reseller.customers.update",
    inputSchema: z.object({ ...common, customerId: customerIdSchema, body: customerSchema }).strict(),
    handler: async (client, args) => {
      const { customerId, body, ...query } = z
        .object({ ...common, customerId: customerIdSchema, body: customerSchema })
        .strict()
        .parse(args);
      return client.updateCustomer(customerId, body, query);
    },
  },
  {
    name: "reseller_subscriptions_insert",
    description: "Creates or transfers a subscription for a customer's account.",
    method: "POST",
    path: "/apps/reseller/v1/customers/{customerId}/subscriptions",
    operationId: "reseller.subscriptions.insert",
    inputSchema: z
      .object({
        ...common,
        customerId: customerIdSchema,
        action: z.enum(["actionUnspecified", "buy", "switch"]).optional(),
        customerAuthToken: z.string().optional(),
        sourceSkuId: z.string().optional(),
        body: subscriptionSchema,
      })
      .strict(),
    handler: async (client, args) => {
      const input = z
        .object({
          ...common,
          customerId: customerIdSchema,
          action: z.enum(["actionUnspecified", "buy", "switch"]).optional(),
          customerAuthToken: z.string().optional(),
          sourceSkuId: z.string().optional(),
          body: subscriptionSchema,
        })
        .strict()
        .parse(args);
      const { customerId, body, ...query } = input;
      return client.insertSubscription(customerId, body, query);
    },
  },
  {
    name: "reseller_subscriptions_delete",
    description: "Cancels, suspends, or transfers a subscription to direct.",
    method: "DELETE",
    path: "/apps/reseller/v1/customers/{customerId}/subscriptions/{subscriptionId}",
    operationId: "reseller.subscriptions.delete",
    inputSchema: z
      .object({
        ...common,
        ...subscriptionPath,
        deletionType: deletionTypeSchema,
      })
      .strict(),
    handler: async (client, args) => {
      const { customerId, subscriptionId, deletionType, ...query } = z
        .object({ ...common, ...subscriptionPath, deletionType: deletionTypeSchema })
        .strict()
        .parse(args);
      return client.deleteSubscription(customerId, subscriptionId, deletionType, query);
    },
  },
  {
    name: "reseller_subscriptions_get",
    description: "Gets a specific subscription by customer and subscription identifier.",
    method: "GET",
    path: "/apps/reseller/v1/customers/{customerId}/subscriptions/{subscriptionId}",
    operationId: "reseller.subscriptions.get",
    inputSchema: z.object({ ...common, ...subscriptionPath }).strict(),
    handler: async (client, args) => {
      const { customerId, subscriptionId, ...query } = z
        .object({ ...common, ...subscriptionPath })
        .strict()
        .parse(args);
      return client.getSubscription(customerId, subscriptionId, query);
    },
  },
  {
    name: "reseller_subscriptions_activate",
    description: "Activates a subscription previously suspended by the reseller.",
    method: "POST",
    path: "/apps/reseller/v1/customers/{customerId}/subscriptions/{subscriptionId}/activate",
    operationId: "reseller.subscriptions.activate",
    inputSchema: z.object({ ...common, ...subscriptionPath }).strict(),
    handler: async (client, args) => {
      const { customerId, subscriptionId, ...query } = z
        .object({ ...common, ...subscriptionPath })
        .strict()
        .parse(args);
      return client.activateSubscription(customerId, subscriptionId, query);
    },
  },
  {
    name: "reseller_subscriptions_change_plan",
    description: "Updates a subscription plan, for example from a trial to an annual commitment plan.",
    method: "POST",
    path: "/apps/reseller/v1/customers/{customerId}/subscriptions/{subscriptionId}/changePlan",
    operationId: "reseller.subscriptions.changePlan",
    inputSchema: z.object({ ...common, ...subscriptionPath, body: changePlanRequestSchema }).strict(),
    handler: async (client, args) => {
      const { customerId, subscriptionId, body, ...query } = z
        .object({ ...common, ...subscriptionPath, body: changePlanRequestSchema })
        .strict()
        .parse(args);
      return client.changeSubscriptionPlan(customerId, subscriptionId, body, query);
    },
  },
  {
    name: "reseller_subscriptions_change_renewal_settings",
    description: "Updates a user license's renewal settings for annual commitment plans.",
    method: "POST",
    path: "/apps/reseller/v1/customers/{customerId}/subscriptions/{subscriptionId}/changeRenewalSettings",
    operationId: "reseller.subscriptions.changeRenewalSettings",
    inputSchema: z.object({ ...common, ...subscriptionPath, body: renewalSettingsSchema }).strict(),
    handler: async (client, args) => {
      const { customerId, subscriptionId, body, ...query } = z
        .object({ ...common, ...subscriptionPath, body: renewalSettingsSchema })
        .strict()
        .parse(args);
      return client.changeSubscriptionRenewalSettings(customerId, subscriptionId, body, query);
    },
  },
  {
    name: "reseller_subscriptions_change_seats",
    description: "Updates a subscription's user license settings.",
    method: "POST",
    path: "/apps/reseller/v1/customers/{customerId}/subscriptions/{subscriptionId}/changeSeats",
    operationId: "reseller.subscriptions.changeSeats",
    inputSchema: z.object({ ...common, ...subscriptionPath, body: seatsSchema }).strict(),
    handler: async (client, args) => {
      const { customerId, subscriptionId, body, ...query } = z
        .object({ ...common, ...subscriptionPath, body: seatsSchema })
        .strict()
        .parse(args);
      return client.changeSubscriptionSeats(customerId, subscriptionId, body, query);
    },
  },
  {
    name: "reseller_subscriptions_start_paid_service",
    description: "Immediately moves a 30-day free trial subscription to a paid service subscription.",
    method: "POST",
    path: "/apps/reseller/v1/customers/{customerId}/subscriptions/{subscriptionId}/startPaidService",
    operationId: "reseller.subscriptions.startPaidService",
    inputSchema: z.object({ ...common, ...subscriptionPath }).strict(),
    handler: async (client, args) => {
      const { customerId, subscriptionId, ...query } = z
        .object({ ...common, ...subscriptionPath })
        .strict()
        .parse(args);
      return client.startPaidService(customerId, subscriptionId, query);
    },
  },
  {
    name: "reseller_subscriptions_suspend",
    description: "Suspends an active subscription that is currently in the ACTIVE state.",
    method: "POST",
    path: "/apps/reseller/v1/customers/{customerId}/subscriptions/{subscriptionId}/suspend",
    operationId: "reseller.subscriptions.suspend",
    inputSchema: z.object({ ...common, ...subscriptionPath }).strict(),
    handler: async (client, args) => {
      const { customerId, subscriptionId, ...query } = z
        .object({ ...common, ...subscriptionPath })
        .strict()
        .parse(args);
      return client.suspendSubscription(customerId, subscriptionId, query);
    },
  },
  {
    name: "reseller_subscriptions_list",
    description:
      "Lists subscriptions managed by the reseller, optionally filtered by customer id or customer name prefix.",
    method: "GET",
    path: "/apps/reseller/v1/subscriptions",
    operationId: "reseller.subscriptions.list",
    inputSchema: z
      .object({
        ...common,
        customerAuthToken: z.string().optional(),
        customerId: z.string().optional(),
        customerNamePrefix: z.string().optional(),
        maxResults: z.number().int().min(1).max(100).optional(),
        pageToken: z.string().optional(),
      })
      .strict(),
    handler: async (client, args) => {
      const query = z
        .object({
          ...common,
          customerAuthToken: z.string().optional(),
          customerId: z.string().optional(),
          customerNamePrefix: z.string().optional(),
          maxResults: z.number().int().min(1).max(100).optional(),
          pageToken: z.string().optional(),
        })
        .strict()
        .parse(args);
      return client.listSubscriptions(query);
    },
  },
  {
    name: "reseller_resellernotify_getwatchdetails",
    description: "Returns all the details of the watch corresponding to the reseller.",
    method: "GET",
    path: "/apps/reseller/v1/resellernotify/getwatchdetails",
    operationId: "reseller.resellernotify.getwatchdetails",
    inputSchema: googleStandardQuerySchema,
    handler: async (client, args) => client.getWatchDetails(googleStandardQuerySchema.parse(args)),
  },
  {
    name: "reseller_resellernotify_register",
    description: "Registers a reseller for receiving notifications through a Cloud Pub/Sub topic.",
    method: "POST",
    path: "/apps/reseller/v1/resellernotify/register",
    operationId: "reseller.resellernotify.register",
    inputSchema: z.object({ ...common, serviceAccountEmailAddress: z.string().optional() }).strict(),
    handler: async (client, args) => {
      const query = z
        .object({ ...common, serviceAccountEmailAddress: z.string().optional() })
        .strict()
        .parse(args);
      return client.registerResellerNotify(query);
    },
  },
  {
    name: "reseller_resellernotify_unregister",
    description: "Unregisters a reseller from receiving notifications.",
    method: "POST",
    path: "/apps/reseller/v1/resellernotify/unregister",
    operationId: "reseller.resellernotify.unregister",
    inputSchema: z.object({ ...common, serviceAccountEmailAddress: z.string().optional() }).strict(),
    handler: async (client, args) => {
      const query = z
        .object({ ...common, serviceAccountEmailAddress: z.string().optional() })
        .strict()
        .parse(args);
      return client.unregisterResellerNotify(query);
    },
  },
];

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Validate tool arguments and run the matching handler. */
export async function callTool(client: ResellerClient, name: string, args: unknown): Promise<unknown> {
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
export function createMcpServer(client: ResellerClient = new ResellerClientImpl()): McpServer {
  return {
    tools: MCP_TOOLS,
    callTool: (name, args) => callTool(client, name, args),
  };
}
