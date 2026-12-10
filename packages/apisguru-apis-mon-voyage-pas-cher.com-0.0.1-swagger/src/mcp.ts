import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ApiEnvelope,
  type Airport,
  type City,
  type Continent,
  type Country,
  type CorsInfo,
  type CorsPath,
  type ElevationSample,
  type SunPosition,
  type TimezoneInfo,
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

/** Semantic MCP server exposing every operation of the Mon-voyage-pas-cher.com API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-mon-voyage-pas-cher.com-0.0.1-swagger";
const SERVER_VERSION = "0.0.1";

const languageSchema = z.enum(["en", "fr", "de", "es"]).describe("Language code of the returned content");

const countryCodeSchema = z
  .string()
  .regex(/^[A-Za-z]{2}$/)
  .describe("Two letter ISO country code, as returned by GET /countries");

const latLongSchema = z
  .string()
  .regex(/^(-?\d+(\.\d+)?),\s*(-?\d+(\.\d+)?)$/)
  .describe("Latitude/longitude pair, e.g. 45.4478988,3.23456");

const locationSchema = z
  .string()
  .regex(/^[A-Za-z]{3}$|^(-?\d+(\.\d+)?),\s*(-?\d+(\.\d+)?)$/)
  .describe("Either a latitude/longitude pair or a three letter airport IATA code");

const citySortSchema = z
  .enum([
    "distance,desc",
    "distance,asc",
    "population,desc",
    "population,asc",
    "elevation,desc",
    "elevation,asc",
    "name,desc",
    "name,asc",
    "timezone,asc",
    "timezone,desc",
  ])
  .optional()
  .describe("Ordering of the result rows");

const limitSchema = z
  .number()
  .int()
  .min(1)
  .max(50)
  .optional()
  .describe("Maximum number of rows returned (1-50, default 20)");

const offsetSchema = z.number().int().min(0).optional().describe("Offset of the result set");

const radiusSchema = z
  .number()
  .int()
  .min(0)
  .max(200)
  .optional()
  .describe("Radius in km for a lat/long search, max 200, default 20");

const airportsSchema = z
  .object({
    language: languageSchema,
    location: locationSchema.optional(),
    radius: z
      .number()
      .int()
      .min(0)
      .max(500)
      .optional()
      .describe("Radius in km for a lat/long search, max 500, default 100"),
    countrycode: countryCodeSchema.optional(),
    top_airports: z.boolean().optional().describe("Only return top and large airports"),
  })
  .strict();

const citiesSchema = z
  .object({
    language: languageSchema,
    sort: citySortSchema,
    countrycode: countryCodeSchema.optional(),
    location: latLongSchema.optional(),
    radius: radiusSchema,
    limit: limitSchema,
    offset: offsetSchema,
  })
  .strict();

const autocompleteSchema = z
  .object({
    q: z.string().min(3).describe("Text to search cities for (minimum 3 characters)"),
    language: languageSchema,
    sort: z
      .enum([
        "population,desc",
        "population,asc",
        "elevation,desc",
        "elevation,asc",
        "name,desc",
        "name,asc",
        "timezone,asc",
        "timezone,desc",
        "match_score,desc",
        "match_score,asc",
      ])
      .optional()
      .describe("Ordering of the result rows, default population,desc"),
    countrycode: countryCodeSchema.optional(),
  })
  .strict();

const significantCitiesSchema = z
  .object({
    language: languageSchema,
    sort: citySortSchema,
    pourcent: z
      .number()
      .min(0.05)
      .max(5)
      .optional()
      .describe("Population percentage a city needs to appear (0.05-5, default 0.5)"),
    countrycode: countryCodeSchema.optional(),
    location: latLongSchema.optional(),
    radius: radiusSchema,
    limit: limitSchema,
    offset: offsetSchema,
  })
  .strict();

const continentsSchema = z
  .object({
    language: languageSchema,
    continentcode: z
      .string()
      .min(1)
      .optional()
      .describe("Continent code to retrieve a single continent"),
  })
  .strict();

const countriesSchema = z
  .object({
    language: languageSchema,
    countrycode: z.string().min(1).optional().describe("Country code to retrieve a single country"),
  })
  .strict();

const distanceSchema = z
  .object({
    locationA: locationSchema.describe("Point A as lat/long or IATA code"),
    locationB: locationSchema.describe("Point B as lat/long or IATA code"),
    unit: z.enum(["kms", "miles"]).optional().describe("Unit of the returned distance, default kms"),
  })
  .strict();

const elevationSchema = z
  .object({
    locations: z
      .string()
      .min(1)
      .describe("One lat/long pair or several pairs separated by the pipe character"),
    unit: z
      .enum(["meters", "feet"])
      .optional()
      .describe("Unit of the returned elevation, default meters"),
  })
  .strict();

const pingSchema = z.object({}).strict();

const sunSchema = z
  .object({
    location: locationSchema,
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional()
      .describe("RFC 3339 full-date, e.g. 2017-07-21 (defaults to today)"),
  })
  .strict();

const timezoneSchema = z
  .object({
    location: locationSchema.describe("Lat/long pair or IATA code, e.g. LHR"),
  })
  .strict();

const corsSchema = z.object({}).strict();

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

interface CorsToolSpec {
  readonly name: string;
  readonly path: CorsPath;
  readonly operationId: string;
}

const CORS_TOOLS: readonly CorsToolSpec[] = [
  { name: "options_airports", path: "/airports", operationId: "optionsAirports" },
  {
    name: "options_cities_from_lat_long",
    path: "/cities/findcitiesfromlatlong",
    operationId: "optionsCitiesFromLatLong",
  },
  {
    name: "options_cities_from_text",
    path: "/cities/findcitiesfromtext",
    operationId: "optionsCitiesFromText",
  },
  {
    name: "options_significant_cities",
    path: "/cities/significant",
    operationId: "optionsSignificantCities",
  },
  { name: "options_continents", path: "/continents", operationId: "optionsContinents" },
  { name: "options_countries", path: "/countries", operationId: "optionsCountries" },
  { name: "options_distance", path: "/distance", operationId: "optionsDistance" },
  { name: "options_elevation", path: "/elevation", operationId: "optionsElevation" },
  { name: "options_sun_positions", path: "/sun_positions", operationId: "optionsSunPositions" },
  { name: "options_timezone", path: "/timezone", operationId: "optionsTimezone" },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const corsTools: McpTool[] = CORS_TOOLS.map((spec) => ({
    name: spec.name,
    description: `CORS preflight (OPTIONS ${spec.path}) returning the Access-Control headers of the endpoint.`,
    method: "OPTIONS",
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: corsSchema,
    handler: (input) =>
      run(
        corsSchema,
        input,
        async (): Promise<CorsInfo> => client.getCorsPreflight(spec.path)
      ),
  }));

  const operationTools: McpTool[] = [
    {
      name: "get_airport",
      description:
        "Search airports by country code, by latitude/longitude with a radius, or by a single IATA code from GET /airports.",
      method: "GET",
      path: "/airports",
      operationId: "getAirport",
      inputSchema: airportsSchema,
      handler: (input) =>
        run(
          airportsSchema,
          input,
          async (parsed): Promise<ApiEnvelope<Airport[]>> =>
            client.getAirport({
              language: parsed.language,
              location: parsed.location,
              radius: parsed.radius,
              countrycode: parsed.countrycode,
              topAirports: parsed.top_airports,
            })
        ),
    },
    {
      name: "get_cities",
      description:
        "Search cities from a latitude/longitude point plus radius or from a country code, with paging and sorting, from GET /cities/findcitiesfromlatlong.",
      method: "GET",
      path: "/cities/findcitiesfromlatlong",
      operationId: "getCities",
      inputSchema: citiesSchema,
      handler: (input) =>
        run(
          citiesSchema,
          input,
          async (parsed): Promise<ApiEnvelope<City[]>> =>
            client.getCities({
              language: parsed.language,
              sort: parsed.sort,
              countrycode: parsed.countrycode,
              location: parsed.location,
              radius: parsed.radius,
              limit: parsed.limit,
              offset: parsed.offset,
            })
        ),
    },
    {
      name: "get_autocomplete",
      description:
        "Autocomplete cities from a free text query, optionally restricted to one country, from GET /cities/findcitiesfromtext.",
      method: "GET",
      path: "/cities/findcitiesfromtext",
      operationId: "getAutocomplete",
      inputSchema: autocompleteSchema,
      handler: (input) =>
        run(
          autocompleteSchema,
          input,
          async (parsed): Promise<ApiEnvelope<City[]>> =>
            client.getAutocomplete({
              q: parsed.q,
              language: parsed.language,
              sort: parsed.sort,
              countrycode: parsed.countrycode,
            })
        ),
    },
    {
      name: "get_significant_cities",
      description:
        "List the significant cities of a country or around a point, filtered by a population percentage, from GET /cities/significant.",
      method: "GET",
      path: "/cities/significant",
      operationId: "getSignificantCities",
      inputSchema: significantCitiesSchema,
      handler: (input) =>
        run(
          significantCitiesSchema,
          input,
          async (parsed): Promise<ApiEnvelope<City[]>> =>
            client.getSignificantCities({
              language: parsed.language,
              sort: parsed.sort,
              pourcent: parsed.pourcent,
              countrycode: parsed.countrycode,
              location: parsed.location,
              radius: parsed.radius,
              limit: parsed.limit,
              offset: parsed.offset,
            })
        ),
    },
    {
      name: "get_continents",
      description:
        "Retrieve every continent or one continent by code, with country membership, from GET /continents.",
      method: "GET",
      path: "/continents",
      operationId: "getContinents",
      inputSchema: continentsSchema,
      handler: (input) =>
        run(
          continentsSchema,
          input,
          async (parsed): Promise<ApiEnvelope<Continent[]>> =>
            client.getContinents({
              language: parsed.language,
              continentcode: parsed.continentcode,
            })
        ),
    },
    {
      name: "get_countries",
      description:
        "Retrieve every country or one country by code, including currency, population and postal code rules, from GET /countries.",
      method: "GET",
      path: "/countries",
      operationId: "getCountries",
      inputSchema: countriesSchema,
      handler: (input) =>
        run(
          countriesSchema,
          input,
          async (parsed): Promise<ApiEnvelope<Country[]>> =>
            client.getCountries({ language: parsed.language, countrycode: parsed.countrycode })
        ),
    },
    {
      name: "get_distance",
      description:
        "Compute the distance between two latitude/longitude points (or IATA codes) in km or miles from GET /distance.",
      method: "GET",
      path: "/distance",
      operationId: "getDistance",
      inputSchema: distanceSchema,
      handler: (input) =>
        run(
          distanceSchema,
          input,
          async (parsed): Promise<ApiEnvelope<number>> =>
            client.getDistance({
              locationA: parsed.locationA,
              locationB: parsed.locationB,
              unit: parsed.unit,
            })
        ),
    },
    {
      name: "get_elevation",
      description:
        "Retrieve the elevation in meters or feet of one or many latitude/longitude points from GET /elevation.",
      method: "GET",
      path: "/elevation",
      operationId: "getElevation",
      inputSchema: elevationSchema,
      handler: (input) =>
        run(
          elevationSchema,
          input,
          async (parsed): Promise<ApiEnvelope<ElevationSample[]>> =>
            client.getElevation({ locations: parsed.locations, unit: parsed.unit })
        ),
    },
    {
      name: "get_ping",
      description: "Health check endpoint returning pong from GET /pong.",
      method: "GET",
      path: "/pong",
      operationId: "getPing",
      inputSchema: pingSchema,
      handler: (input) =>
        run(pingSchema, input, async (): Promise<ApiEnvelope<string>> => client.getPing()),
    },
    {
      name: "get_sun",
      description:
        "Retrieve sun cycle phases (dawn, sunrise, solar noon, sunset, dusk, golden hour) for a location and date from GET /sun_positions.",
      method: "GET",
      path: "/sun_positions",
      operationId: "getSun",
      inputSchema: sunSchema,
      handler: (input) =>
        run(
          sunSchema,
          input,
          async (parsed): Promise<ApiEnvelope<SunPosition>> =>
            client.getSun({ location: parsed.location, date: parsed.date })
        ),
    },
    {
      name: "get_timezone",
      description:
        "Retrieve the tz database timezone name and the current time for a location from GET /timezone.",
      method: "GET",
      path: "/timezone",
      operationId: "getTimezone",
      inputSchema: timezoneSchema,
      handler: (input) =>
        run(
          timezoneSchema,
          input,
          async (parsed): Promise<ApiEnvelope<TimezoneInfo>> =>
            client.getTimezone({ location: parsed.location })
        ),
    },
  ];

  return [...operationTools, ...corsTools];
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
