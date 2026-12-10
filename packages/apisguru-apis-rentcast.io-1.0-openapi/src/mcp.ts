import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the RentCast API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-rentcast.io-1.0-openapi";
const SERVER_VERSION = "0.0.1";

const propertyTypeEnum = z.enum([
  "Single Family",
  "Condo",
  "Townhouse",
  "Manufactured",
  "Multi-Family",
  "Apartment",
  "Land",
]);

const statusEnum = z.enum(["Active", "Inactive"]);

const estimateShape = {
  address: z.string().min(1).optional().describe("Full address: `Street, City, State, Zip`"),
  latitude: z.number().optional().describe("Latitude of the property (alternative to address)"),
  longitude: z.number().optional().describe("Longitude of the property (alternative to address)"),
  propertyType: propertyTypeEnum.optional().describe("Type of the property"),
  bedrooms: z.number().min(0).optional().describe("Number of bedrooms; 0 means studio"),
  bathrooms: z.number().min(0).optional().describe("Number of bathrooms, fractions allowed"),
  squareFootage: z.number().min(0).optional().describe("Total living area in square feet"),
  maxRadius: z.number().positive().optional().describe("Maximum comparable distance in miles"),
  daysOld: z.number().min(1).optional().describe("Maximum days since comparables were seen"),
  compCount: z.number().int().min(5).max(25).optional().describe("Comparables to use, 5 to 25"),
};

const rentEstimateSchema = z.object(estimateShape).strict();

const valueEstimateSchema = z.object(estimateShape).strict();

const rentalListingsSchema = z
  .object({
    address: z.string().min(1).optional().describe("Full address of the property"),
    city: z.string().min(1).optional().describe("Case-sensitive city name"),
    state: z.string().length(2).optional().describe("2-character state abbreviation"),
    zipCode: z.string().min(5).optional().describe("5-digit zip code"),
    latitude: z.number().optional().describe("Latitude of the search area"),
    longitude: z.number().optional().describe("Longitude of the search area"),
    radius: z.number().positive().max(100).optional().describe("Search radius in miles, max 100"),
    propertyType: propertyTypeEnum.optional().describe("Type of the property"),
    bedrooms: z.number().min(0).optional().describe("Number of bedrooms; 0 means studio"),
    bathrooms: z.number().min(0).optional().describe("Number of bathrooms, fractions allowed"),
    status: statusEnum.optional().describe("Current listing status"),
    daysOld: z.number().min(1).optional().describe("Maximum days since the property was listed"),
    limit: z.number().int().min(1).max(500).optional().describe("Maximum listings to return"),
    offset: z.number().int().min(0).optional().describe("Index of the first listing to return"),
  })
  .strict();

const saleListingsSchema = rentalListingsSchema;

const listingByIdSchema = z
  .object({
    id: z.string().min(1).describe("The id of the property listing to return"),
  })
  .strict();

const marketStatisticsSchema = z
  .object({
    zipCode: z.string().min(5).describe("A valid 5-digit US zip code"),
    historyRange: z
      .number()
      .int()
      .min(1)
      .optional()
      .describe("Months of historical record entries, defaults to 12"),
  })
  .strict();

const propertyRecordsSchema = z
  .object({
    address: z.string().min(1).optional().describe("Full address of the property"),
    city: z.string().min(1).optional().describe("Case-sensitive city name"),
    state: z.string().length(2).optional().describe("2-character state abbreviation"),
    zipCode: z.string().min(5).optional().describe("5-digit zip code"),
    latitude: z.number().optional().describe("Latitude of the search area"),
    longitude: z.number().optional().describe("Longitude of the search area"),
    radius: z.number().positive().max(100).optional().describe("Search radius in miles, max 100"),
    propertyType: propertyTypeEnum.optional().describe("Type of the property"),
    bedrooms: z.number().min(0).optional().describe("Number of bedrooms; 0 means studio"),
    bathrooms: z.number().min(0).optional().describe("Number of bathrooms, fractions allowed"),
    limit: z.number().int().min(1).max(500).optional().describe("Maximum records to return"),
    offset: z.number().int().min(0).optional().describe("Index of the first record to return"),
  })
  .strict();

const randomPropertiesSchema = z
  .object({
    limit: z.number().int().min(1).max(500).optional().describe("Number of records to return"),
  })
  .strict();

const propertyByIdSchema = z
  .object({
    id: z.string().min(1).describe("The id of the property record to return"),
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "rent_estimate_long_term",
      description:
        "Returns a long-term rent estimate and comparable rental properties for an address or coordinates (GET /avm/rent/long-term).",
      method: "GET",
      path: "/avm/rent/long-term",
      operationId: "rent-estimate-long-term",
      inputSchema: rentEstimateSchema,
      handler: (input) =>
        run(rentEstimateSchema, input, async (parsed) => client.getRentEstimate(parsed)),
    },
    {
      name: "value_estimate",
      description:
        "Returns a property value estimate and comparable properties for an address or coordinates (GET /avm/value).",
      method: "GET",
      path: "/avm/value",
      operationId: "value-estimate",
      inputSchema: valueEstimateSchema,
      handler: (input) =>
        run(valueEstimateSchema, input, async (parsed) => client.getValueEstimate(parsed)),
    },
    {
      name: "rental_listings_long_term",
      description:
        "Searches long-term rental listings by area, address or property attributes (GET /listings/rental/long-term).",
      method: "GET",
      path: "/listings/rental/long-term",
      operationId: "rental-listings-long-term",
      inputSchema: rentalListingsSchema,
      handler: (input) =>
        run(rentalListingsSchema, input, async (parsed) => client.getRentalListings(parsed)),
    },
    {
      name: "rental_listing_long_term_by_id",
      description: "Returns a single long-term rental listing matching the specified id (GET /listings/rental/long-term/{id}).",
      method: "GET",
      path: "/listings/rental/long-term/{id}",
      operationId: "rental-listing-long-term-by-id",
      inputSchema: listingByIdSchema,
      handler: (input) =>
        run(listingByIdSchema, input, async (parsed) => client.getRentalListing(parsed.id)),
    },
    {
      name: "sale_listings",
      description:
        "Searches sale listings by area, address or property attributes (GET /listings/sale).",
      method: "GET",
      path: "/listings/sale",
      operationId: "sale-listings",
      inputSchema: saleListingsSchema,
      handler: (input) =>
        run(saleListingsSchema, input, async (parsed) => client.getSaleListings(parsed)),
    },
    {
      name: "sale_listing_by_id",
      description: "Returns a single sale listing matching the specified id (GET /listings/sale/{id}).",
      method: "GET",
      path: "/listings/sale/{id}",
      operationId: "sale-listing-by-id",
      inputSchema: listingByIdSchema,
      handler: (input) => run(listingByIdSchema, input, async (parsed) => client.getSaleListing(parsed.id)),
    },
    {
      name: "market_statistics",
      description:
        "Returns aggregate rental statistics and listing trends for a single US zip code (GET /markets).",
      method: "GET",
      path: "/markets",
      operationId: "market-statistics",
      inputSchema: marketStatisticsSchema,
      handler: (input) =>
        run(marketStatisticsSchema, input, async (parsed) => client.getMarketStatistics(parsed)),
    },
    {
      name: "property_records",
      description:
        "Searches property records in a geographical area, or by a specific address (GET /properties).",
      method: "GET",
      path: "/properties",
      operationId: "property-records",
      inputSchema: propertyRecordsSchema,
      handler: (input) =>
        run(propertyRecordsSchema, input, async (parsed) => client.getProperties(parsed)),
    },
    {
      name: "property_records_random",
      description: "Returns a list of property records selected at random (GET /properties/random).",
      method: "GET",
      path: "/properties/random",
      operationId: "property-records-random",
      inputSchema: randomPropertiesSchema,
      handler: (input) =>
        run(randomPropertiesSchema, input, async (parsed) => client.getRandomProperties(parsed.limit)),
    },
    {
      name: "property_record_by_id",
      description: "Returns a single property record matching the specified id (GET /properties/{id}).",
      method: "GET",
      path: "/properties/{id}",
      operationId: "property-record-by-id",
      inputSchema: propertyByIdSchema,
      handler: (input) => run(propertyByIdSchema, input, async (parsed) => client.getProperty(parsed.id)),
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
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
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

export type { ClientOptions };
