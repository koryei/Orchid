import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CancelSubscriptionRequest,
  type CommonParams,
  type EntitleSubscriptionRequest,
  type ExtendSubscriptionRequest,
  type FindEligiblePromotionsRequest,
  type Subscription,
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

/** Semantic MCP server exposing every operation of the Payments Reseller Subscription API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-paymentsresellersubscription-v1-openapi";
const SERVER_VERSION = "0.0.1";

const commonShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  accessToken: z.string().min(1).optional().describe("OAuth access token query parameter."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key identifying the project."),
  oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Arbitrary string for quota purposes (max 40 chars)."),
  uploadProtocol: z.string().optional().describe("Upload protocol, e.g. raw or multipart."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media uploads."),
};

const nameSchema = z
  .object({
    name: z
      .string()
      .min(1)
      .describe('Subscription resource name, e.g. "partners/{partner_id}/subscriptions/{subscription_id}".'),
    ...commonShape,
  })
  .strict();

const parentListSchema = z
  .object({
    parent: z.string().min(1).describe('Partner resource name, e.g. "partners/{partner_id}".'),
    filter: z.string().optional().describe("AIP-160 filter expression, e.g. regionCodes:US."),
    pageSize: z.number().int().positive().max(1000).optional().describe("Maximum page size (max 1000)."),
    pageToken: z.string().optional().describe("Token from a previous list call."),
    ...commonShape,
  })
  .strict();

const parentWriteSchema = z
  .object({
    parent: z.string().min(1).describe('Partner resource name, e.g. "partners/{partner_id}".'),
    subscriptionId: z
      .string()
      .max(63)
      .optional()
      .describe("Partner-side subscription identifier, at most 63 ASCII characters."),
    ...commonShape,
  })
  .strict();

const cancelSchema = z
  .object({
    name: z.string().min(1).describe("Subscription resource name to cancel."),
    cancelImmediately: z.boolean().optional().describe("Cancel now instead of at the end of the cycle."),
    cancellationReason: z
      .enum([
        "CANCELLATION_REASON_UNSPECIFIED",
        "CANCELLATION_REASON_FRAUD",
        "CANCELLATION_REASON_REMORSE",
        "CANCELLATION_REASON_ACCIDENTAL_PURCHASE",
        "CANCELLATION_REASON_PAST_DUE",
        "CANCELLATION_REASON_ACCOUNT_CLOSED",
        "CANCELLATION_REASON_UPGRADE_DOWNGRADE",
        "CANCELLATION_REASON_USER_DELINQUENCY",
        "CANCELLATION_REASON_SYSTEM_ERROR",
        "CANCELLATION_REASON_SYSTEM_CANCEL",
        "CANCELLATION_REASON_OTHER",
      ])
      .optional()
      .describe("Reason recorded for the cancellation."),
    ...commonShape,
  })
  .strict();

const entitlementDetailsSchema = z
  .object({
    lineItemIndex: z.number().int().nonnegative().describe("Index of the line item to entitle."),
    products: z
      .array(z.string().min(1))
      .optional()
      .describe("Bundle element product names to entitle; all when omitted."),
  })
  .strict();

const entitleSchema = z
  .object({
    name: z.string().min(1).describe("Provisioned subscription resource name to entitle."),
    lineItemEntitlementDetails: z
      .array(entitlementDetailsSchema)
      .optional()
      .describe("Line items to entitle; all line items when omitted."),
    ...commonShape,
  })
  .strict();

const extendSchema = z
  .object({
    name: z.string().min(1).describe("Subscription resource name to extend."),
    requestId: z
      .string()
      .min(1)
      .max(36)
      .describe("Idempotency key, at most 36 ASCII characters (a random UUID is recommended)."),
    durationCount: z.number().int().positive().optional().describe("Number of duration units of the extension."),
    durationUnit: z.enum(["UNIT_UNSPECIFIED", "MONTH", "DAY", "HOUR"]).optional().describe("Duration unit."),
    partnerUserToken: z.string().min(1).describe("Identifier of the end user in the partner system."),
    ...commonShape,
  })
  .strict();

const undoCancelSchema = z
  .object({
    name: z.string().min(1).describe("Subscription resource name whose pending cancellation is revoked."),
    ...commonShape,
  })
  .strict();

const findEligibleSchema = z
  .object({
    parent: z.string().min(1).describe('Partner resource name, e.g. "partners/{partner_id}".'),
    filter: z.string().optional().describe("AIP-160 filter for eligible promotions."),
    pageSize: z.number().int().positive().max(1000).optional().describe("Maximum page size (max 1000)."),
    pageToken: z.string().optional().describe("Token from a previous findEligible call."),
    ...commonShape,
  })
  .strict();

const subscriptionBodySchema = z
  .object({
    name: z.string().optional().describe("Subscription resource name (response only for create)."),
    partnerUserToken: z
      .string()
      .max(63)
      .optional()
      .describe("Identifier of the end user in the partner system (max 63 ASCII chars)."),
    products: z.array(z.string().min(1)).optional().describe("Deprecated: product resource names to purchase."),
    promotions: z.array(z.string().min(1)).optional().describe("Deprecated: promotion resource names to apply."),
    lineItems: z
      .array(
        z
          .object({
            product: z.string().min(1).optional().describe("Product resource name of the line item."),
            productPayload: z.record(z.string(), z.unknown()).optional().describe("Product specific payload."),
            lineItemPromotionSpecs: z
              .array(
                z
                  .object({
                    promotion: z.string().min(1).optional().describe("Promotion resource name."),
                  })
                  .strict()
              )
              .optional()
              .describe("Promotions applied to the line item."),
          })
          .strict()
      )
      .optional()
      .describe("Line items of the subscription."),
    promotionSpecs: z
      .array(
        z
          .object({
            promotion: z.string().min(1).optional().describe("Promotion resource name."),
          })
          .strict()
      )
      .optional()
      .describe("Subscription-level promotions (free trial only)."),
    serviceLocation: z
      .object({
        postalCode: z.string().optional().describe('Postal code, e.g. "94043".'),
        regionCode: z.string().optional().describe('2-letter ISO region code, e.g. "US".'),
      })
      .strict()
      .optional()
      .describe("Location where the service is provided."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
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

function commonOf(parsed: Record<string, unknown>): CommonParams {
  return {
    xgafv: parsed.xgafv as CommonParams["xgafv"],
    accessToken: parsed.accessToken as string | undefined,
    alt: parsed.alt as CommonParams["alt"],
    callback: parsed.callback as string | undefined,
    fields: parsed.fields as string | undefined,
    key: parsed.key as string | undefined,
    oauthToken: parsed.oauthToken as string | undefined,
    prettyPrint: parsed.prettyPrint as boolean | undefined,
    quotaUser: parsed.quotaUser as string | undefined,
    uploadProtocol: parsed.uploadProtocol as string | undefined,
    uploadType: parsed.uploadType as string | undefined,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "subscriptions_get",
      description:
        "Used by partners to get a subscription by id. It should be called directly by the partner using service accounts.",
      method: "GET",
      path: "/v1/{name}",
      operationId: "paymentsresellersubscription.partners.subscriptions.get",
      inputSchema: nameSchema,
      handler: (input) => run(nameSchema, input, async (parsed) => client.getSubscription(parsed.name, commonOf(parsed))),
    },
    {
      name: "subscriptions_cancel",
      description:
        "Used by partners to cancel a subscription service either immediately or by the end of the current billing cycle for their customers.",
      method: "POST",
      path: "/v1/{name}:cancel",
      operationId: "paymentsresellersubscription.partners.subscriptions.cancel",
      inputSchema: cancelSchema,
      handler: (input) =>
        run(cancelSchema, input, async (parsed) => {
          const body: CancelSubscriptionRequest = {
            cancelImmediately: parsed.cancelImmediately,
            cancellationReason: parsed.cancellationReason,
          };
          return client.cancelSubscription(parsed.name, body, commonOf(parsed));
        }),
    },
    {
      name: "subscriptions_entitle",
      description:
        "Used by partners to entitle a previously provisioned subscription to the current end user, inferred from the authorized credential.",
      method: "POST",
      path: "/v1/{name}:entitle",
      operationId: "paymentsresellersubscription.partners.subscriptions.entitle",
      inputSchema: entitleSchema,
      handler: (input) =>
        run(entitleSchema, input, async (parsed) => {
          const body: EntitleSubscriptionRequest = {
            lineItemEntitlementDetails: parsed.lineItemEntitlementDetails,
          };
          return client.entitleSubscription(parsed.name, body, commonOf(parsed));
        }),
    },
    {
      name: "subscriptions_extend",
      description:
        "[Opt-in only] Used by partners to extend a subscription service for their customers on an ongoing basis for the subscription to remain active and renewable.",
      method: "POST",
      path: "/v1/{name}:extend",
      operationId: "paymentsresellersubscription.partners.subscriptions.extend",
      inputSchema: extendSchema,
      handler: (input) =>
        run(extendSchema, input, async (parsed) => {
          const body: ExtendSubscriptionRequest = {
            requestId: parsed.requestId,
            extension: {
              partnerUserToken: parsed.partnerUserToken,
              duration:
                parsed.durationCount === undefined
                  ? undefined
                  : { count: parsed.durationCount, unit: parsed.durationUnit },
            },
          };
          return client.extendSubscription(parsed.name, body, commonOf(parsed));
        }),
    },
    {
      name: "subscriptions_undo_cancel",
      description:
        "Used by partners to revoke the pending cancellation of a subscription currently in STATE_CANCEL_AT_END_OF_CYCLE.",
      method: "POST",
      path: "/v1/{name}:undoCancel",
      operationId: "paymentsresellersubscription.partners.subscriptions.undoCancel",
      inputSchema: undoCancelSchema,
      handler: (input) =>
        run(undoCancelSchema, input, async (parsed) =>
          client.undoCancelSubscription(parsed.name, {}, commonOf(parsed))
        ),
    },
    {
      name: "products_list",
      description: "To retrieve the products that can be resold by the partner, authenticated with a service account.",
      method: "GET",
      path: "/v1/{parent}/products",
      operationId: "paymentsresellersubscription.partners.products.list",
      inputSchema: parentListSchema,
      handler: (input) =>
        run(parentListSchema, input, async (parsed) =>
          client.listProducts(
            parsed.parent,
            { ...commonOf(parsed), filter: parsed.filter, pageSize: parsed.pageSize, pageToken: parsed.pageToken }
          )
        ),
    },
    {
      name: "promotions_list",
      description: "To retrieve the promotions, such as free trial, that can be used by the partner.",
      method: "GET",
      path: "/v1/{parent}/promotions",
      operationId: "paymentsresellersubscription.partners.promotions.list",
      inputSchema: parentListSchema,
      handler: (input) =>
        run(parentListSchema, input, async (parsed) =>
          client.listPromotions(
            parsed.parent,
            { ...commonOf(parsed), filter: parsed.filter, pageSize: parsed.pageSize, pageToken: parsed.pageToken }
          )
        ),
    },
    {
      name: "promotions_find_eligible",
      description:
        "To find eligible promotions for the current user. The API requires user authorization via OAuth.",
      method: "POST",
      path: "/v1/{parent}/promotions:findEligible",
      operationId: "paymentsresellersubscription.partners.promotions.findEligible",
      inputSchema: findEligibleSchema,
      handler: (input) =>
        run(findEligibleSchema, input, async (parsed) => {
          const body: FindEligiblePromotionsRequest = {
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          };
          return client.findEligiblePromotions(parsed.parent, body, commonOf(parsed));
        }),
    },
    {
      name: "subscriptions_create",
      description:
        "Used by partners to create a subscription for their customers, associated with the end user inferred from the credentials.",
      method: "POST",
      path: "/v1/{parent}/subscriptions",
      operationId: "paymentsresellersubscription.partners.subscriptions.create",
      inputSchema: parentWriteSchema.extend({ subscription: subscriptionBodySchema.optional() }).strict(),
      handler: (input) =>
        run(
          parentWriteSchema.extend({ subscription: subscriptionBodySchema.optional() }).strict(),
          input,
          async (parsed) => {
            const body: Subscription = parsed.subscription ?? {};
            return client.createSubscription(
              parsed.parent,
              body,
              { ...commonOf(parsed), subscriptionId: parsed.subscriptionId }
            );
          }
        ),
    },
    {
      name: "subscriptions_provision",
      description:
        "Used by partners to provision a subscription for their customers without associating it with the end user account.",
      method: "POST",
      path: "/v1/{parent}/subscriptions:provision",
      operationId: "paymentsresellersubscription.partners.subscriptions.provision",
      inputSchema: parentWriteSchema.extend({ subscription: subscriptionBodySchema.optional() }).strict(),
      handler: (input) =>
        run(
          parentWriteSchema.extend({ subscription: subscriptionBodySchema.optional() }).strict(),
          input,
          async (parsed) => {
            const body: Subscription = parsed.subscription ?? {};
            return client.provisionSubscription(
              parsed.parent,
              body,
              { ...commonOf(parsed), subscriptionId: parsed.subscriptionId }
            );
          }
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
