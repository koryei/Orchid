/**
 * Zod schema vocabulary of the Authorized Buyers Marketplace MCP server:
 * shared fragments, the per-operation extras and the strict input schema of
 * one tool, derived from its endpoint row.
 */
import { z } from "zod";
import type { EndpointRow } from "./client";
import { pathKeys } from "./url";

/* ------------------------------------------------------------------ */
/* Shared schema fragments                                            */
/* ------------------------------------------------------------------ */

const MAX_NAME = 255;
const MAX_FILTER = 1_000;

export const commonShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  accessToken: z.string().min(1).max(4_096).optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
  callback: z.string().max(128).optional().describe("JSONP callback name."),
  fields: z.string().max(1_024).optional().describe("Selector specifying which fields to include."),
  key: z.string().max(256).optional().describe("API key."),
  oauthToken: z.string().max(4_096).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation."),
  quotaUser: z.string().max(40).optional().describe("Quota identifier for the caller."),
  uploadProtocol: z.string().max(64).optional().describe("Upload protocol for media requests."),
  uploadType: z.string().max(64).optional().describe("Legacy upload protocol for media requests."),
};

export const pageShape = {
  pageSize: z.number().int().positive().max(1_000).optional().describe("Maximum number of results per page."),
  pageToken: z.string().min(1).max(4_096).optional().describe("Token identifying the page of results."),
};

const TRAVERSAL_NAME = /(^|[/\\])\.\.?([/\\]|$)/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

export const resourceName = z
  .string()
  .min(1)
  .max(MAX_NAME)
  .refine((value) => !TRAVERSAL_NAME.test(value), "Path traversal is not allowed")
  .refine((value) => !CONTROL_CHARS.test(value), "Control characters are not allowed");

const filterShape = z.string().max(MAX_FILTER).optional();

const moneySchema = z
  .object({
    currencyCode: z.string().max(8).optional().describe("ISO 4217 currency code."),
    units: z.string().max(32).optional().describe("Whole units of the amount."),
    nanos: z.number().int().optional().describe("Nano units of the amount."),
  })
  .strict();

const priceSchema = z
  .object({
    amount: moneySchema.optional().describe("The actual price with currency."),
    type: z.enum(["TYPE_UNSPECIFIED", "CPM", "CPD"]).optional().describe("Pricing type."),
  })
  .strict();

const criteriaTargetingSchema = z
  .object({
    excludedCriteriaIds: z.array(z.string().max(64)).max(500).optional().describe("Numeric IDs to exclude."),
    targetedCriteriaIds: z.array(z.string().max(64)).max(500).optional().describe("Numeric IDs to include."),
  })
  .strict();

const adSizeSchema = z
  .object({
    type: z.enum(["TYPE_UNSPECIFIED", "PIXEL", "INTERSTITIAL", "NATIVE", "FLUID"]).optional(),
    width: z.string().max(32).optional(),
    height: z.string().max(32).optional(),
  })
  .strict();

const inventorySizeTargetingSchema = z
  .object({
    excludedInventorySizes: z.array(adSizeSchema).max(200).optional(),
    targetedInventorySizes: z.array(adSizeSchema).max(200).optional(),
  })
  .strict();

const contactSchema = z
  .object({
    displayName: z.string().max(MAX_NAME).optional(),
    email: z.string().max(320).optional(),
  })
  .strict();

const preferredDealTermsSchema = z.object({ fixedPrice: priceSchema.optional() }).strict();

const programmaticGuaranteedTermsSchema = z
  .object({
    fixedPrice: priceSchema.optional(),
    guaranteedLooks: z.string().max(64).optional(),
    impressionCap: z.string().max(64).optional(),
    minimumDailyLooks: z.string().max(64).optional(),
    percentShareOfVoice: z.string().max(64).optional(),
    reservationType: z.enum(["RESERVATION_TYPE_UNSPECIFIED", "STANDARD", "SPONSORSHIP"]).optional(),
  })
  .strict();

const noteSchema = z
  .object({
    note: z.string().max(1024).optional().describe("Text of the note."),
    createTime: z.string().max(64).optional(),
    creatorRole: z.enum(["BUYER_SELLER_ROLE_UNSPECIFIED", "BUYER", "SELLER"]).optional(),
  })
  .strict();

const dealSchema = z
  .object({
    name: resourceName.optional(),
    displayName: z.string().max(MAX_NAME).optional(),
    description: z.string().max(2_000).optional(),
    flightStartTime: z.string().max(64).optional(),
    flightEndTime: z.string().max(64).optional(),
    proposalRevision: z.string().max(64).optional(),
    publisherProfile: resourceName.optional(),
    estimatedGrossSpend: moneySchema.optional(),
    preferredDealTerms: preferredDealTermsSchema.optional(),
    programmaticGuaranteedTerms: programmaticGuaranteedTermsSchema.optional(),
    targeting: z
      .object({
        geoTargeting: criteriaTargetingSchema.optional(),
        userListTargeting: criteriaTargetingSchema.optional(),
        inventorySizeTargeting: inventorySizeTargetingSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const clientSchema = z
  .object({
    displayName: z.string().max(255).optional().describe("Display name shown to publishers."),
    partnerClientId: z.string().max(255).optional().describe("Buyer-namespaced unique identifier."),
    role: z
      .enum(["CLIENT_ROLE_UNSPECIFIED", "CLIENT_DEAL_VIEWER", "CLIENT_DEAL_NEGOTIATOR", "CLIENT_DEAL_APPROVER"])
      .optional()
      .describe("Role assigned to the client."),
    sellerVisible: z.boolean().optional().describe("Whether sellers can see the client."),
  })
  .strict();

const clientUserSchema = z
  .object({
    email: z.string().email().max(320).optional().describe("Email address unique within the client."),
  })
  .strict();

const subscribeClientsSchema = z
  .object({ clients: z.array(resourceName).max(500).optional().describe("Client buyers to subscribe.") })
  .strict();

const unsubscribeClientsSchema = z
  .object({ clients: z.array(resourceName).max(500).optional().describe("Client buyers to unsubscribe.") })
  .strict();

const sendRfpSchema = z
  .object({
    displayName: z.string().max(MAX_NAME).optional(),
    publisherProfile: resourceName.optional(),
    flightStartTime: z.string().max(64).optional(),
    flightEndTime: z.string().max(64).optional(),
    note: z.string().max(1024).optional(),
    client: resourceName.optional(),
    buyerContacts: z.array(contactSchema).max(100).optional(),
    estimatedGrossSpend: moneySchema.optional(),
    geoTargeting: criteriaTargetingSchema.optional(),
    inventorySizeTargeting: inventorySizeTargetingSchema.optional(),
    preferredDealTerms: preferredDealTermsSchema.optional(),
    programmaticGuaranteedTerms: programmaticGuaranteedTermsSchema.optional(),
  })
  .strict();

const addCreativeSchema = z
  .object({ creative: z.string().min(1).max(MAX_NAME).optional().describe("Creative resource name.") })
  .strict();

const acceptProposalSchema = z
  .object({ proposalRevision: z.string().max(64).optional().describe("Last known proposal revision.") })
  .strict();

const pauseSchema = z
  .object({ reason: z.string().max(1000).optional().describe("Reason shown to the seller.") })
  .strict();

const addNoteSchema = z.object({ note: noteSchema.optional() }).strict();

const batchUpdateDealsSchema = z
  .object({
    requests: z
      .array(z.object({ deal: dealSchema.optional(), updateMask: z.string().max(1_024).optional() }).strict())
      .max(100)
      .optional()
      .describe("Deal update requests."),
  })
  .strict();

const emptyBodySchema = z.object({}).strict();

/**
 * Per-operation schema extras, keyed by SDK method name: the request body
 * schema and the operation-specific query parameters. Everything else
 * (path parameters, common parameters, pagination) is derived from the row.
 */
interface ToolExtras {
  readonly body?: z.ZodTypeAny;
  readonly query?: z.ZodRawShape;
}

const TOOL_EXTRAS: Readonly<Record<string, ToolExtras>> = {
  subscribeClients: { body: subscribeClientsSchema },
  unsubscribeClients: { body: unsubscribeClientsSchema },
  sendRfp: { body: sendRfpSchema },
  addCreative: { body: addCreativeSchema },
  acceptProposal: { body: acceptProposalSchema },
  pauseFinalizedDeal: { body: pauseSchema },
  patchDeal: { body: dealSchema, query: { updateMask: z.string().max(1_024).optional() } },
  createClient: { body: clientSchema },
  createClientUser: { body: clientUserSchema },
  batchUpdateDeals: { body: batchUpdateDealsSchema },
  addNote: { body: addNoteSchema },
  listClients: { query: { filter: filterShape } },
  listProposals: { query: { filter: filterShape } },
  listPublisherProfiles: { query: { filter: filterShape } },
  listFinalizedDeals: { query: { filter: filterShape, orderBy: z.string().max(256).optional() } },
};

/** Build the strict input schema of one tool from its table row. */
export function toolSchema(row: EndpointRow): z.ZodTypeAny {
  const [method, path, , name] = row;
  const extras = TOOL_EXTRAS[name] ?? {};
  const pathShape: z.ZodRawShape = {};
  for (const key of pathKeys(path)) {
    pathShape[key] = resourceName;
  }
  const bodyShape: z.ZodRawShape =
    method === "GET" || method === "DELETE" ? {} : { body: (extras.body ?? emptyBodySchema).optional() };
  return z
    .object({
      ...commonShape,
      ...(method === "GET" ? pageShape : {}),
      ...extras.query,
      ...pathShape,
      ...bodyShape,
    })
    .strict();
}
