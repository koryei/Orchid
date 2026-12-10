import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AtmsResponse,
  type CategoriesResponse,
  type ClientOptions,
  type CountriesResponse,
  type CountrySubdivisionResponse,
  type MerchantsResponse,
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

/** Semantic MCP server exposing every operation of the MasterCard Locations API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-mastercard.com-locations-1.0.0-swagger";
const SERVER_VERSION = "1.0.0";

const pageOffsetSchema = z
  .number()
  .int()
  .min(0)
  .describe("Zero-based offset where the response starts (actual start is this value + 1)");
const pageLengthSchema = z
  .number()
  .int()
  .min(1)
  .describe("Maximum number of items to retrieve within the current page of results");

const atmLocationsSchema = z
  .object({
    PageOffset: pageOffsetSchema,
    PageLength: pageLengthSchema,
    AddressLine1: z.string().min(1).optional().describe("Line 1 of the street address"),
    AddressLine2: z.string().min(1).optional().describe("Line 2 of the street address"),
    City: z.string().min(1).optional().describe("City of the ATM location"),
    CountrySubdivision: z
      .string()
      .min(1)
      .optional()
      .describe("State or province (US and Canada only)"),
    PostalCode: z.string().min(1).optional().describe("Zip or postal code"),
    Country: z
      .string()
      .min(1)
      .optional()
      .describe("Three digit alpha ISO 3166-1 country code, e.g. USA"),
    Latitude: z.number().optional().describe("Latitude of the search point"),
    Longitude: z.number().optional().describe("Longitude of the search point"),
    DistanceUnit: z.string().min(1).optional().describe("Unit for radius and distances, e.g. MILE"),
    Radius: z.number().int().min(0).optional().describe("Search radius in the distance unit"),
    SupportEMV: z.number().int().optional().describe("1 when the ATM reads chip cards"),
    InternationalMaestroAccepted: z
      .number()
      .int()
      .optional()
      .describe("1 when the ATM still processes Maestro transactions"),
  })
  .strict();

const emptySchema = z.object({}).strict();

const atmCountrySubdivisionSchema = z
  .object({
    Country: z.string().min(1).describe("Three digit alpha ISO 3166-1 country code, e.g. USA"),
  })
  .strict();

const merchantCountrySchema = z
  .object({
    details: z
      .string()
      .min(1)
      .describe(
        "Merchant location type: acceptance.paypass, topup.repower, products.prepaidtravelcard or offers.easysavings"
      ),
  })
  .strict();

const merchantCountrySubdivisionSchema = z
  .object({
    details: z
      .string()
      .min(1)
      .describe(
        "Merchant location type: acceptance.paypass, topup.repower, products.prepaidtravelcard or offers.easysavings"
      ),
    country: z.string().min(1).describe("Three digit alpha ISO 3166-1 country code, e.g. USA"),
  })
  .strict();

const merchantLocationsSchema = z
  .object({
    Details: z
      .string()
      .min(1)
      .describe(
        "Merchant location type: acceptance.paypass, topup.repower, products.prepaidtravelcard, offers.easysavings or features.cashback"
      ),
    PageOffset: pageOffsetSchema,
    PageLength: pageLengthSchema,
    Category: z.string().min(1).optional().describe("Merchant category filter"),
    AddressLine1: z.string().min(1).optional().describe("Line 1 of the street address"),
    AddressLine2: z.string().min(1).optional().describe("Line 2 of the street address"),
    City: z.string().min(1).optional().describe("City of the merchant location"),
    CountrySubdivision: z
      .string()
      .min(1)
      .optional()
      .describe("State or province (US and Canada only)"),
    PostalCode: z.string().min(1).optional().describe("Zip or postal code"),
    Country: z
      .string()
      .min(1)
      .optional()
      .describe("Three digit alpha ISO 3166-1 country code, e.g. USA"),
    Latitude: z.number().optional().describe("Latitude of the search point"),
    Longitude: z.number().optional().describe("Longitude of the search point"),
    DistanceUnit: z.string().min(1).optional().describe("Unit for radius and distances, e.g. MILE"),
    Radius: z.number().int().min(0).optional().describe("Search radius in the distance unit"),
    OfferMerchantID: z.string().min(1).optional().describe("Merchant sponsor identifier for offers"),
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
      name: "get_atm_locations",
      description:
        "Search ATM locations by address, postal code, country or geo point with paging, from GET /atms/v1/atm.",
      method: "GET",
      path: "/atms/v1/atm",
      operationId: "getAtmLocations",
      inputSchema: atmLocationsSchema,
      handler: (input) =>
        run(atmLocationsSchema, input, async (parsed): Promise<AtmsResponse> =>
          client.getAtmLocations(parsed)
        ),
    },
    {
      name: "get_atm_countries",
      description: "List every country that has ATM locations, from GET /atms/v1/country.",
      method: "GET",
      path: "/atms/v1/country",
      operationId: "getAtmCountries",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<CountriesResponse> => client.getAtmCountries()),
    },
    {
      name: "get_atm_country_subdivisions",
      description:
        "List the states or provinces of a country that have ATM locations, from GET /atms/v1/countrysubdivision.",
      method: "GET",
      path: "/atms/v1/countrysubdivision",
      operationId: "getAtmCountrySubdivisions",
      inputSchema: atmCountrySubdivisionSchema,
      handler: (input) =>
        run(atmCountrySubdivisionSchema, input, async (parsed): Promise<CountrySubdivisionResponse> =>
          client.getAtmCountrySubdivisions(parsed.Country)
        ),
    },
    {
      name: "get_merchant_categories",
      description:
        "List every supported merchant category for contactless and cash back merchants, from GET /merchants/v1/category.",
      method: "GET",
      path: "/merchants/v1/category",
      operationId: "getMerchantCategories",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<CategoriesResponse> => client.getMerchantCategories()),
    },
    {
      name: "get_merchant_countries",
      description:
        "List countries with merchants offering a service type (paypass, repower, prepaid travel card, easy savings), from GET /merchants/v1/country.",
      method: "GET",
      path: "/merchants/v1/country",
      operationId: "getMerchantCountries",
      inputSchema: merchantCountrySchema,
      handler: (input) =>
        run(merchantCountrySchema, input, async (parsed): Promise<CountriesResponse> =>
          client.getMerchantCountries(parsed.details)
        ),
    },
    {
      name: "get_merchant_country_subdivisions",
      description:
        "List the states or provinces of a country with merchants offering a service type, from GET /merchants/v1/countrysubdivision.",
      method: "GET",
      path: "/merchants/v1/countrysubdivision",
      operationId: "getMerchantCountrySubdivisions",
      inputSchema: merchantCountrySubdivisionSchema,
      handler: (input) =>
        run(merchantCountrySubdivisionSchema, input, async (parsed): Promise<CountrySubdivisionResponse> =>
          client.getMerchantCountrySubdivisions(parsed.details, parsed.country)
        ),
    },
    {
      name: "get_merchant_locations",
      description:
        "Search merchant locations by service type, category, address, postal code, country or geo point with paging, from GET /merchants/v1/merchant.",
      method: "GET",
      path: "/merchants/v1/merchant",
      operationId: "getMerchantLocations",
      inputSchema: merchantLocationsSchema,
      handler: (input) =>
        run(merchantLocationsSchema, input, async (parsed): Promise<MerchantsResponse> =>
          client.getMerchantLocations(parsed)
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
