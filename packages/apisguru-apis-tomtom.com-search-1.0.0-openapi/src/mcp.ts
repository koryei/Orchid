import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AdditionalDataResponse,
  type ReverseGeocodeResponse,
  type SearchResponse,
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

/** Semantic MCP server exposing every operation of the TomTom Search API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-tomtom.com-search-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const versionSchema = z
  .number()
  .int()
  .optional()
  .describe("Service version number; the current value is 2");

const extSchema = z
  .enum(["json", "jsonp", "js", "xml"])
  .optional()
  .describe("Expected response format (default json)");

const typeaheadSchema = z
  .boolean()
  .optional()
  .describe("Interpret the query as partial input and enter predictive mode");

const limitSchema = z
  .number()
  .int()
  .min(0)
  .max(100)
  .optional()
  .describe("Maximum number of search results (default 10, max 100)");

const ofsSchema = z
  .number()
  .int()
  .min(0)
  .max(1900)
  .optional()
  .describe("Starting offset of the returned results (max 1900)");

const countrySetSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Comma separated country codes limiting the search, e.g. FR,NL");

const latSchema = z.number().min(-90).max(90).optional().describe("Latitude the results should be biased to");

const lonSchema = z.number().min(-180).max(180).optional().describe("Longitude the results should be biased to");

const radiusSchema = z
  .number()
  .int()
  .min(0)
  .max(50_000)
  .optional()
  .describe("Radius in meters constraining the results around the position");

const topLeftSchema = z.string().optional().describe("Top-left corner of the bounding box as lat,lon");

const btmRightSchema = z.string().optional().describe("Bottom-right corner of the bounding box as lat,lon");

const languageSchema = z
  .string()
  .min(2)
  .optional()
  .describe("IETF language tag in which search results should be returned");

const extendedPostalCodesSchema = z
  .string()
  .optional()
  .describe("Indexes for which extended postal codes are included, e.g. POI,PAD");

const fuzzyLevelSchema = z.number().int().min(1).max(4);

const idxSetSchema = z
  .string()
  .optional()
  .describe("Comma separated indexes to search, e.g. POI,Addr,Geo,PAD,Str,Xstr");

const viewSchema = z
  .enum(["Unified", "IN", "PK", "IL", "MA"])
  .optional()
  .describe("Geopolitical view used when a map has disputed borders");

const storeResultSchema = z
  .boolean()
  .optional()
  .describe("Interpret the query as a stored geocode (deprecated by the API)");

const positionSchema = z
  .string()
  .min(3)
  .describe("Position as a comma separated string composed of latitude and longitude");

const headingSchema = z
  .number()
  .describe("Directional heading in degrees, clockwise from north (north is 0, east is 90)");

const routingTimeoutSchema = z
  .number()
  .int()
  .min(0)
  .optional()
  .describe("Only accept results arriving from the routing engine within this time limit in ms");

const geometryListStringSchema = z
  .string()
  .min(2)
  .describe("JSON encoded list of geometries: CIRCLE with position and radius in meters, or POLYGON with vertices");

const poiListStringSchema = z
  .string()
  .min(2)
  .describe("JSON encoded list of POIs; position is required, poi name and address are echoed back");

const geometrySchema = z
  .object({
    type: z.string().min(1).describe("Geometry type: CIRCLE or POLYGON"),
    position: z.string().optional().describe("Centre of a CIRCLE as lat,lon"),
    radius: z.number().int().positive().optional().describe("Radius of a CIRCLE in meters"),
    vertices: z.array(z.string()).optional().describe("Vertices of a POLYGON as lat,lon strings"),
  })
  .strict();

const poiEntrySchema = z
  .object({
    poi: z.object({ name: z.string().optional() }).strict().optional(),
    address: z.object({ freeformAddress: z.string().optional() }).strict().optional(),
    position: z.object({ lat: z.number(), lon: z.number() }).strict().optional(),
  })
  .strict();

const searchShape = {
  versionNumber: versionSchema,
  ext: extSchema,
  typeahead: typeaheadSchema,
  limit: limitSchema,
  ofs: ofsSchema,
  countrySet: countrySetSchema,
  lat: latSchema,
  lon: lonSchema,
  radius: radiusSchema,
  topLeft: topLeftSchema,
  btmRight: btmRightSchema,
  language: languageSchema,
  extendedPostalCodesFor: extendedPostalCodesSchema,
  minFuzzyLevel: fuzzyLevelSchema.optional().describe("Minimum fuzziness level (1-4)"),
  maxFuzzyLevel: fuzzyLevelSchema.optional().describe("Maximum fuzziness level (1-4)"),
  idxSet: idxSetSchema,
  view: viewSchema,
};

const additionalDataSchema = z
  .object({
    versionNumber: versionSchema,
    ext: z.enum(["json"]).optional().describe("Expected response format (json only)"),
    geometries: z
      .string()
      .min(1)
      .describe("Comma separated list of geometry UUIDs previously returned by a Search API request"),
    geometriesZoom: z
      .number()
      .int()
      .min(0)
      .max(22)
      .optional()
      .describe("Precision of the returned geometries (0-22)"),
  })
  .strict();

const categoryLowBandwidthSchema = z
  .object({
    category: z.string().min(1).describe("Category name or id; must be properly URL encoded"),
    ...searchShape,
  })
  .strict();

const categorySearchSchema = z
  .object({
    query: z.string().min(1).describe("Query string; must be properly URL encoded"),
    ...searchShape,
  })
  .strict();

const geocodeSchema = z
  .object({
    query: z.string().min(1).describe("Address query, e.g. 4 north 2nd street san jose"),
    storeResult: storeResultSchema,
    ...searchShape,
  })
  .strict();

const geometryFilterGetSchema = z
  .object({
    versionNumber: versionSchema,
    ext: extSchema,
    geometryList: geometryListStringSchema,
    poiList: poiListStringSchema,
  })
  .strict();

const geometryFilterPostSchema = z
  .object({
    versionNumber: versionSchema,
    ext: extSchema,
    geometryList: z.array(geometrySchema).optional().describe("Geometries to filter by"),
    poiList: z.array(poiEntrySchema).optional().describe("POIs to filter"),
  })
  .strict();

const geometrySearchGetSchema = z
  .object({
    query: z.string().min(1).describe("Query string; must be properly URL encoded"),
    geometryList: geometryListStringSchema.optional(),
    limit: limitSchema,
    language: languageSchema,
    extendedPostalCodesFor: extendedPostalCodesSchema,
    idxSet: idxSetSchema,
    versionNumber: versionSchema,
    ext: extSchema,
  })
  .strict();

const geometrySearchPostSchema = z
  .object({
    query: z.string().min(1).describe("Query string; must be properly URL encoded"),
    geometryList: z.array(geometrySchema).optional().describe("Geometries to search inside"),
    limit: limitSchema,
    language: languageSchema,
    extendedPostalCodesFor: extendedPostalCodesSchema,
    idxSet: idxSetSchema,
    versionNumber: versionSchema,
    ext: extSchema,
  })
  .strict();

const nearbySearchSchema = z
  .object({
    ...searchShape,
    lat: z.number().min(-90).max(90).describe("Latitude of the search centre"),
    lon: z.number().min(-180).max(180).describe("Longitude of the search centre"),
  })
  .strict();

const poiSearchSchema = z
  .object({
    query: z.string().min(1).describe("Query string; must be properly URL encoded"),
    ...searchShape,
  })
  .strict();

const crossStreetSchema = z
  .object({
    position: positionSchema,
    versionNumber: versionSchema,
    ext: extSchema,
    limit: z.number().int().min(0).max(100).optional().describe("Maximum number of cross streets (default 1)"),
    spatialKeys: z.boolean().optional().describe("Include proprietary geospatial keys (deprecated)"),
    heading: headingSchema.optional(),
    radius: z.number().int().min(0).optional().describe("Maximum distance in meters (default 10000)"),
    language: languageSchema,
  })
  .strict();

const reverseGeocodeSchema = z
  .object({
    position: positionSchema,
    versionNumber: versionSchema,
    ext: extSchema,
    spatialKeys: z.boolean().optional().describe("Include proprietary geospatial keys (deprecated)"),
    returnSpeedLimit: z.boolean().optional().describe("Return the posted speed limit where available"),
    heading: headingSchema.optional(),
    radius: z.number().int().min(0).optional().describe("Maximum distance in meters (default 10000)"),
    number: z.string().optional().describe("Street number used to resolve the side of the street"),
    returnRoadUse: z.boolean().optional().describe("Return the road use array for street level reverse geocodes"),
    roadUse: z
      .string()
      .optional()
      .describe("Restrict to road use types: LimitedAccess, Arterial, Terminal, Ramp, Rotary, LocalStreet"),
    callback: z.string().optional().describe("JSON-P callback method name"),
    language: languageSchema,
  })
  .strict();

const routedFilterGetSchema = z
  .object({
    position: positionSchema,
    heading: headingSchema,
    poiList: poiListStringSchema,
    routingTimeout: routingTimeoutSchema,
    versionNumber: versionSchema,
    ext: extSchema,
  })
  .strict();

const routedFilterPostSchema = z
  .object({
    position: positionSchema,
    heading: headingSchema,
    poiList: z.array(poiEntrySchema).optional().describe("POIs to filter"),
    routingTimeout: routingTimeoutSchema,
    versionNumber: versionSchema,
    ext: extSchema,
  })
  .strict();

const routedSearchSchema = z
  .object({
    query: z.string().min(1).describe("Query string; must be properly URL encoded"),
    position: positionSchema,
    heading: headingSchema,
    multiplier: z.number().int().min(1).optional().describe("Multiplies the limit to gather more candidate POIs"),
    routingTimeout: routingTimeoutSchema,
    language: languageSchema,
    extendedPostalCodesFor: extendedPostalCodesSchema,
    idxSet: idxSetSchema,
    typeahead: typeaheadSchema,
    limit: limitSchema,
    versionNumber: versionSchema,
    ext: extSchema,
  })
  .strict();

const lowBandwidthSearchSchema = z
  .object({
    query: z.string().min(1).describe("Query string; must be properly URL encoded"),
    ...searchShape,
  })
  .strict();

const fuzzySearchSchema = z
  .object({
    query: z
      .string()
      .min(1)
      .describe("Query string; latitude and longitude may be given directly to reverse geocode"),
    ...searchShape,
  })
  .strict();

const searchAlongRouteSchema = z
  .object({
    query: z.string().min(1).describe("Query string; must be properly URL encoded"),
    maxDetourTime: z.number().int().min(0).max(3600).describe("Maximum detour time in seconds (max 3600)"),
    limit: limitSchema,
    route: z
      .object({
        points: z.array(z.object({ lat: z.number(), lon: z.number() }).strict()).optional(),
      })
      .strict()
      .optional()
      .describe("Route polyline the search is performed along"),
    versionNumber: versionSchema,
    ext: extSchema,
  })
  .strict();

const structuredGeocodeSchema = z
  .object({
    countryCode: z.string().min(2).max(3).describe("Two or three letter country code, e.g. NL"),
    versionNumber: versionSchema,
    ext: extSchema,
    limit: limitSchema,
    ofs: ofsSchema,
    streetNumber: z.string().optional().describe("Street number"),
    streetName: z.string().optional().describe("Street name"),
    crossStreet: z.string().optional().describe("Cross street name"),
    municipality: z.string().optional().describe("Municipality (city or town)"),
    municipalitySubdivision: z.string().optional().describe("Municipality subdivision"),
    countryTertiarySubdivision: z.string().optional().describe("Named area"),
    countrySecondarySubdivision: z.string().optional().describe("County"),
    countrySubdivision: z.string().optional().describe("State or province"),
    postalCode: z.string().optional().describe("Zip or postal code"),
    language: languageSchema,
    extendedPostalCodesFor: extendedPostalCodesSchema,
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

function define<Schema extends z.ZodTypeAny, Out>(
  meta: { name: string; description: string; method: string; path: string; operationId: string },
  inputSchema: Schema,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): McpTool<Schema> {
  return {
    ...meta,
    inputSchema,
    handler: (input: unknown) => run(inputSchema, input, execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    define(
      {
        name: "get_additional_data",
        description:
          "Retrieve the geometry payloads previously returned by a search, addressed by geometry UUIDs (GET /search/{versionNumber}/additionalData.{ext}).",
        method: "GET",
        path: "/search/{versionNumber}/additionalData.{ext}",
        operationId: "getAdditionalData",
      },
      additionalDataSchema,
      async (p): Promise<AdditionalDataResponse> =>
        client.getAdditionalData({
          geometries: p.geometries,
          geometriesZoom: p.geometriesZoom,
          versionNumber: p.versionNumber,
          ext: p.ext,
        })
    ),
    define(
      {
        name: "category_search_low_bandwidth",
        description:
          "Low bandwidth category search returning compact results for a category name (GET /search/{versionNumber}/cS/{category}.{ext}); deprecated by the API.",
        method: "GET",
        path: "/search/{versionNumber}/cS/{category}.{ext}",
        operationId: "categorySearchLowBandwidth",
      },
      categoryLowBandwidthSchema,
      async (p): Promise<SearchResponse> => {
        const { category, ...rest } = p;
        return client.categorySearchLowBandwidth(category, rest);
      }
    ),
    define(
      {
        name: "category_search",
        description:
          "Search points of interest restricted to a category, with optional position bias, country set and paging (GET /search/{versionNumber}/categorySearch/{query}.{ext}).",
        method: "GET",
        path: "/search/{versionNumber}/categorySearch/{query}.{ext}",
        operationId: "categorySearch",
      },
      categorySearchSchema,
      async (p): Promise<SearchResponse> => {
        const { query, ...rest } = p;
        return client.categorySearch(query, rest);
      }
    ),
    define(
      {
        name: "geocode",
        description:
          "Geocode a free form address query into coordinates and structured address components (GET /search/{versionNumber}/geocode/{query}.{ext}).",
        method: "GET",
        path: "/search/{versionNumber}/geocode/{query}.{ext}",
        operationId: "geocode",
      },
      geocodeSchema,
      async (p): Promise<SearchResponse> => {
        const { query, ...rest } = p;
        return client.geocode(query, rest);
      }
    ),
    define(
      {
        name: "geometry_filter",
        description:
          "Filter a geometry list and a POI list supplied in the query string, returning the surviving entries (GET /search/{versionNumber}/geometryFilter.{ext}).",
        method: "GET",
        path: "/search/{versionNumber}/geometryFilter.{ext}",
        operationId: "geometryFilter",
      },
      geometryFilterGetSchema,
      async (p): Promise<SearchResponse> =>
        client.geometryFilter({
          geometryList: p.geometryList,
          poiList: p.poiList,
          versionNumber: p.versionNumber,
          ext: p.ext,
        })
    ),
    define(
      {
        name: "geometry_filter_post",
        description:
          "Filter a geometry list and a POI list supplied in the JSON body (POST /search/{versionNumber}/geometryFilter.{ext}).",
        method: "POST",
        path: "/search/{versionNumber}/geometryFilter.{ext}",
        operationId: "geometryFilterPost",
      },
      geometryFilterPostSchema,
      async (p): Promise<SearchResponse> =>
        client.geometryFilterPost(
          { geometryList: p.geometryList, poiList: p.poiList },
          { versionNumber: p.versionNumber, ext: p.ext }
        )
    ),
    define(
      {
        name: "geometry_search",
        description:
          "Search within one or more CIRCLE or POLYGON geometries passed in the query string (GET /search/{versionNumber}/geometrySearch/{query}.{ext}).",
        method: "GET",
        path: "/search/{versionNumber}/geometrySearch/{query}.{ext}",
        operationId: "geometrySearch",
      },
      geometrySearchGetSchema,
      async (p): Promise<SearchResponse> => {
        const { query, ...rest } = p;
        return client.geometrySearch(query, rest);
      }
    ),
    define(
      {
        name: "geometry_search_post",
        description:
          "Search within one or more CIRCLE or POLYGON geometries passed in the JSON body (POST /search/{versionNumber}/geometrySearch/{query}.{ext}).",
        method: "POST",
        path: "/search/{versionNumber}/geometrySearch/{query}.{ext}",
        operationId: "geometrySearchPost",
      },
      geometrySearchPostSchema,
      async (p): Promise<SearchResponse> => {
        const { query, geometryList, ...rest } = p;
        return client.geometrySearchPost(query, { geometryList }, rest);
      }
    ),
    define(
      {
        name: "nearby_search",
        description:
          "Search around a latitude/longitude, optionally constrained by a radius in meters (GET /search/{versionNumber}/nearbySearch/.{ext}).",
        method: "GET",
        path: "/search/{versionNumber}/nearbySearch/.{ext}",
        operationId: "nearbySearch",
      },
      nearbySearchSchema,
      async (p): Promise<SearchResponse> => {
        const { lat, lon, ...rest } = p;
        return client.nearbySearch({ ...rest, lat, lon });
      }
    ),
    define(
      {
        name: "poi_search",
        description:
          "Search points of interest by name or category, biased by position (GET /search/{versionNumber}/poiSearch/{query}.{ext}).",
        method: "GET",
        path: "/search/{versionNumber}/poiSearch/{query}.{ext}",
        operationId: "poiSearch",
      },
      poiSearchSchema,
      async (p): Promise<SearchResponse> => {
        const { query, ...rest } = p;
        return client.poiSearch(query, rest);
      }
    ),
    define(
      {
        name: "reverse_geocode_cross_street",
        description:
          "Resolve the cross streets around a position, with optional heading, radius and result limit (GET /search/{versionNumber}/reverseGeocode/crossStreet/{position}.{ext}).",
        method: "GET",
        path: "/search/{versionNumber}/reverseGeocode/crossStreet/{position}.{ext}",
        operationId: "reverseGeocodeCrossStreet",
      },
      crossStreetSchema,
      async (p): Promise<ReverseGeocodeResponse> => {
        const { position, ...rest } = p;
        return client.reverseGeocodeCrossStreet(position, rest);
      }
    ),
    define(
      {
        name: "reverse_geocode",
        description:
          "Reverse geocode a position into an address, optionally returning the speed limit and road use (GET /search/{versionNumber}/reverseGeocode/{position}.{ext}).",
        method: "GET",
        path: "/search/{versionNumber}/reverseGeocode/{position}.{ext}",
        operationId: "reverseGeocode",
      },
      reverseGeocodeSchema,
      async (p): Promise<ReverseGeocodeResponse> => {
        const { position, ...rest } = p;
        return client.reverseGeocode(position, rest);
      }
    ),
    define(
      {
        name: "routed_filter",
        description:
          "Filter POIs supplied in the query string by drive time from a position and heading (GET /search/{versionNumber}/routedFilter/{position}/{heading}.{ext}); deprecated by the API.",
        method: "GET",
        path: "/search/{versionNumber}/routedFilter/{position}/{heading}.{ext}",
        operationId: "routedFilter",
      },
      routedFilterGetSchema,
      async (p): Promise<SearchResponse> => {
        const { position, heading, ...rest } = p;
        return client.routedFilter(position, heading, rest);
      }
    ),
    define(
      {
        name: "routed_filter_post",
        description:
          "Filter POIs supplied in the JSON body by drive time from a position and heading (POST /search/{versionNumber}/routedFilter/{position}/{heading}.{ext}); deprecated by the API.",
        method: "POST",
        path: "/search/{versionNumber}/routedFilter/{position}/{heading}.{ext}",
        operationId: "routedFilterPost",
      },
      routedFilterPostSchema,
      async (p): Promise<SearchResponse> => {
        const { position, heading, poiList, ...rest } = p;
        return client.routedFilterPost(position, heading, { poiList }, rest);
      }
    ),
    define(
      {
        name: "routed_search",
        description:
          "Search for POIs sorted by drive distance from a position and heading (GET /search/{versionNumber}/routedSearch/{query}/{position}/{heading}.{ext}); deprecated by the API.",
        method: "GET",
        path: "/search/{versionNumber}/routedSearch/{query}/{position}/{heading}.{ext}",
        operationId: "routedSearch",
      },
      routedSearchSchema,
      async (p): Promise<SearchResponse> => {
        const { query, position, heading, ...rest } = p;
        return client.routedSearch(query, position, heading, rest);
      }
    ),
    define(
      {
        name: "search_low_bandwidth",
        description:
          "Low bandwidth fuzzy search returning compact results (GET /search/{versionNumber}/s/{query}.{ext}); deprecated by the API.",
        method: "GET",
        path: "/search/{versionNumber}/s/{query}.{ext}",
        operationId: "searchLowBandwidth",
      },
      lowBandwidthSearchSchema,
      async (p): Promise<SearchResponse> => {
        const { query, ...rest } = p;
        return client.searchLowBandwidth(query, rest);
      }
    ),
    define(
      {
        name: "fuzzy_search",
        description:
          "Single line fuzzy search across addresses, cross streets, geographic features and POIs (GET /search/{versionNumber}/search/{query}.{ext}).",
        method: "GET",
        path: "/search/{versionNumber}/search/{query}.{ext}",
        operationId: "fuzzySearch",
      },
      fuzzySearchSchema,
      async (p): Promise<SearchResponse> => {
        const { query, ...rest } = p;
        return client.fuzzySearch(query, rest);
      }
    ),
    define(
      {
        name: "search_along_route",
        description:
          "Search for POIs along a route polyline, bounded by a maximum detour time in seconds (POST /search/{versionNumber}/searchAlongRoute/{query}.{ext}).",
        method: "POST",
        path: "/search/{versionNumber}/searchAlongRoute/{query}.{ext}",
        operationId: "searchAlongRoute",
      },
      searchAlongRouteSchema,
      async (p): Promise<SearchResponse> => {
        const { query, route, maxDetourTime, limit, versionNumber, ext } = p;
        return client.searchAlongRoute(query, { route }, { maxDetourTime, limit, versionNumber, ext });
      }
    ),
    define(
      {
        name: "structured_geocode",
        description:
          "Geocode a structured address made of country code, street, municipality and postal code fields (GET /search/{versionNumber}/structuredGeocode.{ext}).",
        method: "GET",
        path: "/search/{versionNumber}/structuredGeocode.{ext}",
        operationId: "structuredGeocode",
      },
      structuredGeocodeSchema,
      async (p): Promise<SearchResponse> => client.structuredGeocode(p)
    ),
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

export type { AdditionalDataResponse, ReverseGeocodeResponse, SearchResponse };
