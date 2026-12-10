import { z } from "zod";
import {
  EbayNegotiationClient,
  type ClientOptions,
  type PagedEligibleItemCollection,
  type SendOfferToInterestedBuyersCollectionResponse,
} from "./client.js";

const marketplaceId = z
  .string()
  .min(1)
  .describe(
    "Value for the X-EBAY-C-MARKETPLACE-ID request header, for example EBAY_US or EBAY_GB. Required by every Negotiation API operation."
  );

const limit = z
  .string()
  .min(1)
  .optional()
  .describe("Maximum number of items to return on a page of the paginated response. Minimum 1, maximum 200, default 10.");

const offset = z
  .string()
  .min(1)
  .optional()
  .describe("Number of results to skip before returning the first result of the page. Default 0.");

const amount = z
  .object({
    currency: z.string().min(1).optional().describe("Three-letter ISO 4217 currency code, for example USD."),
    value: z.string().min(1).optional().describe("Monetary amount expressed in the given currency."),
  })
  .strict();

const timeDuration = z
  .object({
    unit: z.string().min(1).optional().describe("Time-measurement unit, for example DAY."),
    value: z.number().int().optional().describe("Amount of time measured in the given unit."),
  })
  .strict();

const offeredItem = z
  .object({
    discountPercentage: z
      .string()
      .min(1)
      .optional()
      .describe("Percentage discount off the listing price. Minimum 5. Required when price is omitted."),
    listingId: z.string().min(1).optional().describe("Unique eBay-assigned identifier of the listing."),
    price: amount.optional().describe("Final discounted price. Required when discountPercentage is omitted."),
    quantity: z.number().int().optional().describe("Number of items in the listing covered by the offer. Default 1."),
  })
  .strict();

const createOffersRequest = z
  .object({
    allowCounterOffer: z
      .boolean()
      .optional()
      .describe("If true the buyer may counter-offer. Currently must be false. Default false."),
    message: z
      .string()
      .max(2000)
      .optional()
      .describe("Seller-defined message sent to interested buyers. Maximum length 2000 characters."),
    offerDuration: timeDuration.optional().describe("Length of time the offer stays valid. Defaults to 2 DAYS."),
    offeredItems: z
      .array(offeredItem)
      .optional()
      .describe("Offer details for the listing. Currently a single element is supported per call."),
  })
  .strict();

export const FindEligibleItemsInput = z.object({ limit, offset, marketplaceId }).strict();
export const SendOfferToInterestedBuyersInput = z
  .object({ marketplaceId, body: createOffersRequest.optional() })
  .strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

function clientFor(options: ClientOptions): EbayNegotiationClient {
  return new EbayNegotiationClient(options);
}

export function createFindEligibleItemsTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof FindEligibleItemsInput>, PagedEligibleItemCollection> {
  return {
    name: "find_eligible_items",
    description:
      "Evaluate a seller's current listings and return the listing IDs eligible for a seller-initiated discount offer because one or more buyers showed interest. Supports limit/offset pagination and the required marketplace header.",
    method: "GET",
    path: "/find_eligible_items",
    operationId: "findEligibleItems",
    inputSchema: FindEligibleItemsInput,
    handler: async (input) => {
      const parsed = FindEligibleItemsInput.parse(input);
      return clientFor(options).findEligibleItems(parsed);
    },
  };
}

export function createSendOfferToInterestedBuyersTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof SendOfferToInterestedBuyersInput>, SendOfferToInterestedBuyersCollectionResponse> {
  return {
    name: "send_offer_to_interested_buyers",
    description:
      "Send discount offers to all buyers who showed interest in a listing. Provide either a discounted price or a discount percentage per offered item, plus an optional seller message and offer duration.",
    method: "POST",
    path: "/send_offer_to_interested_buyers",
    operationId: "sendOfferToInterestedBuyers",
    inputSchema: SendOfferToInterestedBuyersInput,
    handler: async (input) => {
      const parsed = SendOfferToInterestedBuyersInput.parse(input);
      return clientFor(options).sendOfferToInterestedBuyers(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = [
  createFindEligibleItemsTool() as McpTool<unknown, unknown>,
  createSendOfferToInterestedBuyersTool() as McpTool<unknown, unknown>,
];

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
