import { z } from "zod";
import {
  HotelNameAutocompleteClient,
  type ClientOptions,
  type HotelNameAutocompleteResponse,
} from "./client.js";

const KEYWORD_PATTERN = /^[A-Za-z0-9 *'-]{4,40}$/;
const COUNTRY_CODE_PATTERN = /^[A-Za-z]{2}$/;

export const GetHotelsInput = z
  .object({
    keyword: z
      .string()
      .min(4)
      .max(40)
      .regex(KEYWORD_PATTERN)
      .describe("Location query keyword, for example PARI to search hotels whose name contains PARI."),
    subType: z
      .array(z.enum(["HOTEL_LEISURE", "HOTEL_GDS"]))
      .min(1)
      .describe(
        "Category of search. Repeat the query parameter for several values. Use HOTEL_LEISURE to target aggregators or HOTEL_GDS to target the chains directly."
      ),
    countryCode: z
      .string()
      .length(2)
      .regex(COUNTRY_CODE_PATTERN)
      .optional()
      .describe(
        "The country in which you search the subType, as an ISO 3166-1 alpha-2 code (for example FR)."
      ),
    lang: z
      .string()
      .length(2)
      .regex(COUNTRY_CODE_PATTERN)
      .optional()
      .describe(
        "The language in which you want the results, as an ISO 639-1 code. Unavailable languages fall back to English."
      ),
    max: z
      .number()
      .int()
      .min(1)
      .max(20)
      .optional()
      .describe("The number of results requested from 1 to 20 (server default 20)."),
  })
  .strict();

export type GetHotelsInput = z.infer<typeof GetHotelsInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createGetHotelsTool(
  options: ClientOptions = {}
): McpTool<GetHotelsInput, HotelNameAutocompleteResponse> {
  return {
    name: "get_hotels",
    description:
      "Returns a list of hotels matching a given keyword, with address, geocode, associated hotel ids, IATA code and a relevance score. Filter by subType (HOTEL_LEISURE or HOTEL_GDS) and optionally by country and language.",
    method: "GET",
    path: "/reference-data/locations/hotel",
    operationId: "gethotels",
    inputSchema: GetHotelsInput,
    handler: async (input: GetHotelsInput): Promise<HotelNameAutocompleteResponse> => {
      const parsed = GetHotelsInput.parse(input);
      const client = new HotelNameAutocompleteClient(options);
      return client.getHotels(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<GetHotelsInput, HotelNameAutocompleteResponse>[] = [
  createGetHotelsTool(),
];

export function findTool(
  name: string
): McpTool<GetHotelsInput, HotelNameAutocompleteResponse> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
