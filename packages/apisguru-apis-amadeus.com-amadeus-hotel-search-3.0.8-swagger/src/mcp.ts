import { z } from "zod";
import {
  HotelSearchClient,
  type ClientOptions,
  type MultiResponse,
  type PricingResponse,
} from "./client.js";

const HOTEL_ID = z.string().regex(/^[A-Z0-9]{8}$/);
const DATE = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const LANG = z.string().regex(/^[a-zA-Z0-9-]{2,5}$/);

export const GetMultiHotelOffersInput = z
  .object({
    hotelIds: z
      .array(HOTEL_ID)
      .min(1)
      .max(20)
      .describe("Amadeus property codes on 8 chars. Mandatory for a search by predefined list of hotels."),
    adults: z
      .number()
      .int()
      .min(1)
      .max(9)
      .optional()
      .describe("Number of adult guests (1-9) per room."),
    checkInDate: DATE.optional().describe(
      "Check-in date of the stay (hotel local date), format YYYY-MM-DD. Defaults to today in GMT."
    ),
    checkOutDate: DATE.optional().describe(
      "Check-out date of the stay (hotel local date), format YYYY-MM-DD. Defaults to checkInDate + 1."
    ),
    countryOfResidence: z
      .string()
      .regex(/^[A-Z]{2}$/)
      .optional()
      .describe("Code of the country of residence of the traveler (ISO 3166-1 alpha-2)."),
    roomQuantity: z
      .number()
      .int()
      .min(1)
      .max(9)
      .optional()
      .describe("Number of rooms requested (1-9)."),
    priceRange: z
      .string()
      .regex(/^[0-9]+(-[0-9]+)?$|^-[0-9]+$/)
      .optional()
      .describe("Filter hotel offers by price per night interval (ex: 200-300 or -300 or 100). A currency is required when set."),
    currency: z
      .string()
      .regex(/^[A-Z]{3}$/)
      .optional()
      .describe("Requested currency as an ISO 4217 code (ex: USD, EUR, GBP)."),
    paymentPolicy: z
      .enum(["GUARANTEE", "DEPOSIT", "NONE"])
      .optional()
      .describe("Filter the response based on a specific payment type. NONE means all types (default)."),
    boardType: z
      .enum(["ROOM_ONLY", "BREAKFAST", "HALF_BOARD", "FULL_BOARD", "ALL_INCLUSIVE"])
      .optional()
      .describe("Filter response based on available meals."),
    includeClosed: z
      .boolean()
      .optional()
      .describe("Show all properties (include sold out) or available only."),
    bestRateOnly: z
      .boolean()
      .optional()
      .describe("Return only the cheapest offer per hotel (default true) or all available offers."),
    lang: LANG.optional().describe("Requested language of descriptive texts (ISO language code)."),
  })
  .strict();

export type GetMultiHotelOffersInput = z.infer<typeof GetMultiHotelOffersInput>;

export const GetOfferPricingInput = z
  .object({
    offerId: z
      .string()
      .regex(/^[A-Z0-9]*$/)
      .describe("Unique identifier of an offer: GDS booking code or aggregator offerId with a limited lifetime."),
    lang: LANG.optional().describe("Requested language of descriptive texts (ISO language code)."),
  })
  .strict();

export type GetOfferPricingInput = z.infer<typeof GetOfferPricingInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createGetMultiHotelOffersTool(
  options: ClientOptions = {}
): McpTool<GetMultiHotelOffersInput, MultiResponse> {
  return {
    name: "get_multi_hotel_offers",
    description:
      "Search hotel offers for a list of Amadeus property codes (hotelIds) with optional stay dates, occupancy, currency, payment policy, board type and language filters.",
    method: "GET",
    path: "/shopping/hotel-offers",
    operationId: "getMultiHotelOffers",
    inputSchema: GetMultiHotelOffersInput,
    handler: async (input: GetMultiHotelOffersInput): Promise<MultiResponse> => {
      const parsed = GetMultiHotelOffersInput.parse(input);
      const client = new HotelSearchClient(options);
      return client.getMultiHotelOffers(parsed);
    },
  };
}

export function createGetOfferPricingTool(
  options: ClientOptions = {}
): McpTool<GetOfferPricingInput, PricingResponse> {
  return {
    name: "get_offer_pricing",
    description:
      "Refresh the price, policies and room details of a single hotel offer using its offerId (GDS booking code or aggregator offerId).",
    method: "GET",
    path: "/shopping/hotel-offers/{offerId}",
    operationId: "getOfferPricing",
    inputSchema: GetOfferPricingInput,
    handler: async (input: GetOfferPricingInput): Promise<PricingResponse> => {
      const parsed = GetOfferPricingInput.parse(input);
      const client = new HotelSearchClient(options);
      return client.getOfferPricing(parsed);
    },
  };
}

export const MCP_TOOLS: readonly [
  McpTool<GetMultiHotelOffersInput, MultiResponse>,
  McpTool<GetOfferPricingInput, PricingResponse>,
] = [createGetMultiHotelOffersTool(), createGetOfferPricingTool()];

export function findTool(
  name: string
): McpTool<GetMultiHotelOffersInput, MultiResponse> | McpTool<GetOfferPricingInput, PricingResponse> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
