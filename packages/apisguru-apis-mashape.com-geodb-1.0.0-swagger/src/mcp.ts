import { z } from "zod";
import { GeoDbClient, type ClientOptions, type GeoDbParams } from "./client.js";

const optionalShape = {
  asciiMode: z.boolean().optional().describe("Display results using ASCII characters."),
  hateoasMode: z.boolean().optional().describe("Include HATEOAS-style links in results."),
  languageCode: z.string().min(1).optional().describe("Display results in this language code."),
  limit: z.number().int().min(1).optional().describe("The maximum number of results to retrieve."),
  offset: z.number().int().min(0).optional().describe("The zero-based offset index into the results."),
  namePrefix: z.string().optional().describe("Only entities whose names start with this prefix."),
  namePrefixDefaultLangResults: z
    .boolean()
    .optional()
    .describe("When name-prefix matching, also match names in the default language."),
  timeZoneIds: z.string().optional().describe("Only places in these time-zones (comma-delimited)."),
  countryIds: z
    .string()
    .optional()
    .describe("Only places in these countries (comma-delimited ISO-3166 codes or WikiData ids)."),
  excludedCountryIds: z
    .string()
    .optional()
    .describe("Only places NOT in these countries (comma-delimited ISO-3166 codes or WikiData ids)."),
  minPopulation: z.number().int().min(0).optional().describe("Only places having at least this population."),
  maxPopulation: z.number().int().min(0).optional().describe("Only places having no more than this population."),
  location: z
    .string()
    .optional()
    .describe("Only places near this location. Latitude/longitude in ISO-6709 format: ±DD.DDDD±DDD.DDDD"),
  radius: z.number().int().min(0).optional().describe("The location radius within which to find places."),
  distanceUnit: z.enum(["MI", "KM"]).optional().describe("The unit of distance: MI or KM."),
  types: z.string().optional().describe("Only places for these types (comma-delimited): CITY | ADM2."),
  sort: z
    .string()
    .optional()
    .describe("How to sort results. Format: ±SORT_FIELD,±SORT_FIELD where SORT_FIELD depends on the endpoint."),
  includeDeleted: z
    .enum(["ALL", "SINCE_YESTERDAY", "SINCE_LAST_WEEK", "NONE"])
    .optional()
    .describe("Whether to include divisions marked deleted."),
  currencyCode: z.string().min(1).optional().describe("Only countries supporting this currency."),
  toCityId: z.string().min(1).optional().describe("Distance to this city."),
  countryId: z.string().min(1).optional().describe("Country id filter (ISO-3166 code or WikiData id)."),
} as const;

const pathShape = {
  divisionId: z.string().min(1).optional().describe("An admin-division id (either native 'id' or 'wikiDataId')."),
  cityId: z.string().min(1).optional().describe("A city id (either native 'id' or 'wikiDataId')."),
  countryId: z.string().min(1).optional().describe("An ISO-3166 country code or WikiData id."),
  regionCode: z.string().min(1).optional().describe("An ISO-3166 or FIPS region code."),
  locationId: z
    .string()
    .min(1)
    .optional()
    .describe("A latitude/longitude in ISO-6709 format: ±DD.DDDD±DDD.DDDD"),
  zoneId: z.string().min(1).optional().describe("A time-zone id."),
} as const;

type ParamKey = keyof GeoDbParams;

const shapeEntries: Record<ParamKey, z.ZodTypeAny> = { ...optionalShape, ...pathShape };

function paramsSchema(required: readonly ParamKey[] = []): z.ZodType<GeoDbParams> {
  const shape: Record<string, z.ZodTypeAny> = { ...shapeEntries };
  for (const key of required) {
    shape[key] = z.string().min(1);
  }
  return z.object(shape).strict() as z.ZodType<GeoDbParams>;
}

function requiredParam(params: GeoDbParams, key: ParamKey): string {
  const value = params[key];
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required parameter: ${key}`);
  }
  return value;
}

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<GeoDbParams>;
  readonly handler: (input: GeoDbParams) => Promise<unknown>;
}

interface ToolConfig {
  name: string;
  description: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodType<GeoDbParams>;
  run: (client: GeoDbClient, params: GeoDbParams) => Promise<unknown>;
}

function makeTool(config: ToolConfig, options: ClientOptions): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: "GET",
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.inputSchema,
    handler: async (input: GeoDbParams): Promise<unknown> => {
      const params = config.inputSchema.parse(input);
      const client = new GeoDbClient(options);
      return config.run(client, params);
    },
  };
}

/** Build the full GeoDB MCP tool set, optionally bound to custom client options. */
export function createMcpTools(options: ClientOptions = {}): McpTool[] {
  const configs: ToolConfig[] = [
    {
      name: "find_admin_divisions",
      description: "Find administrative divisions, filtering by optional criteria such as location, country and population.",
      path: "/geo/adminDivisions",
      operationId: "findAdminDivisionsUsingGET",
      inputSchema: paramsSchema(),
      run: (client, p) => client.findAdminDivisions(p),
    },
    {
      name: "get_admin_division",
      description: "Get the details for a specific administrative division, including coordinates, population and elevation.",
      path: "/geo/adminDivisions/{divisionId}",
      operationId: "getAdminDivisionUsingGET",
      inputSchema: paramsSchema(["divisionId"]),
      run: (client, p) => client.getAdminDivision({ ...p, divisionId: requiredParam(p, "divisionId") }),
    },
    {
      name: "find_cities_near_admin_division",
      description: "Find cities near the given administrative division, filtering by optional criteria.",
      path: "/geo/adminDivisions/{divisionId}/nearbyCities",
      operationId: "findCitiesNearAdminDivisionUsingGET",
      inputSchema: paramsSchema(["divisionId"]),
      run: (client, p) => client.findCitiesNearAdminDivision({ ...p, divisionId: requiredParam(p, "divisionId") }),
    },
    {
      name: "find_divisions_near_admin_division",
      description: "Find administrative divisions near the given origin division, filtering by optional criteria.",
      path: "/geo/adminDivisions/{divisionId}/nearbyDivisions",
      operationId: "findDivisionsNearAdminDivisionUsingGET",
      inputSchema: paramsSchema(["divisionId"]),
      run: (client, p) => client.findDivisionsNearAdminDivision({ ...p, divisionId: requiredParam(p, "divisionId") }),
    },
    {
      name: "find_cities",
      description: "Find cities, filtering by name prefix, country, location, time-zone and population range.",
      path: "/geo/cities",
      operationId: "findCitiesUsingGET",
      inputSchema: paramsSchema(),
      run: (client, p) => client.findCities(p),
    },
    {
      name: "get_city",
      description: "Get the details for a specific city, including coordinates, population and elevation.",
      path: "/geo/cities/{cityId}",
      operationId: "getCityUsingGET",
      inputSchema: paramsSchema(["cityId"]),
      run: (client, p) => client.getCity({ ...p, cityId: requiredParam(p, "cityId") }),
    },
    {
      name: "get_city_date_time",
      description: "Get the current date-time for a specific city.",
      path: "/geo/cities/{cityId}/dateTime",
      operationId: "getCityDateTimeUsingGET",
      inputSchema: paramsSchema(["cityId"]),
      run: (client, p) => client.getCityDateTime({ ...p, cityId: requiredParam(p, "cityId") }),
    },
    {
      name: "get_city_distance",
      description: "Get the distance from the given city to another city.",
      path: "/geo/cities/{cityId}/distance",
      operationId: "getCityDistanceUsingGET",
      inputSchema: paramsSchema(["cityId", "toCityId"]),
      run: (client, p) =>
        client.getCityDistance({
          ...p,
          cityId: requiredParam(p, "cityId"),
          toCityId: requiredParam(p, "toCityId"),
        }),
    },
    {
      name: "get_city_located_in",
      description: "Get the containing populated place (county or other administrative division) for a city.",
      path: "/geo/cities/{cityId}/locatedIn",
      operationId: "getCityLocatedInUsingGET",
      inputSchema: paramsSchema(["cityId"]),
      run: (client, p) => client.getCityLocatedIn({ ...p, cityId: requiredParam(p, "cityId") }),
    },
    {
      name: "find_cities_near_city",
      description: "Find cities near the given origin city, filtering by optional criteria.",
      path: "/geo/cities/{cityId}/nearbyCities",
      operationId: "findCitiesNearCityUsingGET",
      inputSchema: paramsSchema(["cityId"]),
      run: (client, p) => client.findCitiesNearCity({ ...p, cityId: requiredParam(p, "cityId") }),
    },
    {
      name: "get_city_time",
      description: "Get the current local time for a specific city.",
      path: "/geo/cities/{cityId}/time",
      operationId: "getCityTimeUsingGET",
      inputSchema: paramsSchema(["cityId"]),
      run: (client, p) => client.getCityTime({ ...p, cityId: requiredParam(p, "cityId") }),
    },
    {
      name: "find_countries",
      description: "Find countries, filtering by currency, name prefix and paging options.",
      path: "/geo/countries",
      operationId: "getCountriesUsingGET",
      inputSchema: paramsSchema(),
      run: (client, p) => client.findCountries(p),
    },
    {
      name: "get_country",
      description: "Get the details for a specific country, including the number of regions and flag image.",
      path: "/geo/countries/{countryId}",
      operationId: "getCountryUsingGET",
      inputSchema: paramsSchema(["countryId"]),
      run: (client, p) => client.getCountry({ ...p, countryId: requiredParam(p, "countryId") }),
    },
    {
      name: "find_country_regions",
      description: "Get all regions (states, provinces, districts) in a specific country.",
      path: "/geo/countries/{countryId}/regions",
      operationId: "getRegionsUsingGET",
      inputSchema: paramsSchema(["countryId"]),
      run: (client, p) => client.findCountryRegions({ ...p, countryId: requiredParam(p, "countryId") }),
    },
    {
      name: "get_region",
      description: "Get the details of a specific country region, including the number of cities.",
      path: "/geo/countries/{countryId}/regions/{regionCode}",
      operationId: "getRegionUsingGET",
      inputSchema: paramsSchema(["countryId", "regionCode"]),
      run: (client, p) =>
        client.getRegion({
          ...p,
          countryId: requiredParam(p, "countryId"),
          regionCode: requiredParam(p, "regionCode"),
        }),
    },
    {
      name: "find_region_admin_divisions",
      description: "Get the administrative divisions in a specific country region.",
      path: "/geo/countries/{countryId}/regions/{regionCode}/adminDivisions",
      operationId: "findRegionDivisionsUsingGET",
      inputSchema: paramsSchema(["countryId", "regionCode"]),
      run: (client, p) =>
        client.findRegionAdminDivisions({
          ...p,
          countryId: requiredParam(p, "countryId"),
          regionCode: requiredParam(p, "regionCode"),
        }),
    },
    {
      name: "find_region_cities",
      description: "Get the cities in a specific country region.",
      path: "/geo/countries/{countryId}/regions/{regionCode}/cities",
      operationId: "findRegionCitiesUsingGET",
      inputSchema: paramsSchema(["countryId", "regionCode"]),
      run: (client, p) =>
        client.findRegionCities({
          ...p,
          countryId: requiredParam(p, "countryId"),
          regionCode: requiredParam(p, "regionCode"),
        }),
    },
    {
      name: "find_cities_near_location",
      description: "Find cities near a latitude/longitude location, filtering by optional criteria.",
      path: "/geo/locations/{locationId}/nearbyCities",
      operationId: "findCitiesNearLocationUsingGET",
      inputSchema: paramsSchema(["locationId"]),
      run: (client, p) => client.findCitiesNearLocation({ ...p, locationId: requiredParam(p, "locationId") }),
    },
    {
      name: "find_divisions_near_location",
      description: "Find administrative divisions near a latitude/longitude location, filtering by optional criteria.",
      path: "/geo/locations/{locationId}/nearbyDivisions",
      operationId: "findDivisionsNearLocationUsingGET",
      inputSchema: paramsSchema(["locationId"]),
      run: (client, p) => client.findDivisionsNearLocation({ ...p, locationId: requiredParam(p, "locationId") }),
    },
    {
      name: "find_currencies",
      description: "Find currencies, filtering by country and paging options.",
      path: "/locale/currencies",
      operationId: "getCurrenciesUsingGET",
      inputSchema: paramsSchema(["countryId"]),
      run: (client, p) => client.findCurrencies({ ...p, countryId: requiredParam(p, "countryId") }),
    },
    {
      name: "get_languages",
      description: "Get all languages supported by the service.",
      path: "/locale/languages",
      operationId: "getLanguagesUsingGET",
      inputSchema: paramsSchema(),
      run: (client, p) => client.getLanguages(p),
    },
    {
      name: "get_locales",
      description: "Get all known locales (language and region combinations).",
      path: "/locale/locales",
      operationId: "getLocalesUsingGET",
      inputSchema: paramsSchema(),
      run: (client, p) => client.getLocales(p),
    },
    {
      name: "get_timezones",
      description: "Get all known time-zones.",
      path: "/locale/timezones",
      operationId: "getTimezonesUsingGET",
      inputSchema: paramsSchema(),
      run: (client, p) => client.getTimezones(p),
    },
    {
      name: "get_time_zone",
      description: "Get a specific time-zone by id.",
      path: "/locale/timezones/{zoneId}",
      operationId: "getTimeZoneUsingGET",
      inputSchema: paramsSchema(["zoneId"]),
      run: (client, p) => client.getTimeZone({ ...p, zoneId: requiredParam(p, "zoneId") }),
    },
    {
      name: "get_time_zone_date_time",
      description: "Get the current date-time for a specific time-zone.",
      path: "/locale/timezones/{zoneId}/dateTime",
      operationId: "getTimeZoneDateTimeUsingGET",
      inputSchema: paramsSchema(["zoneId"]),
      run: (client, p) => client.getTimeZoneDateTime({ ...p, zoneId: requiredParam(p, "zoneId") }),
    },
    {
      name: "get_time_zone_time",
      description: "Get the current time for a specific time-zone.",
      path: "/locale/timezones/{zoneId}/time",
      operationId: "getTimeZoneTimeUsingGET",
      inputSchema: paramsSchema(["zoneId"]),
      run: (client, p) => client.getTimeZoneTime({ ...p, zoneId: requiredParam(p, "zoneId") }),
    },
  ];
  return configs.map((config) => makeTool(config, options));
}

export const MCP_TOOLS: readonly McpTool[] = createMcpTools();

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
