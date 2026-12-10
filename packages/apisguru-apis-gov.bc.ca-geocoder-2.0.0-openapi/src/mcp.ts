import { z } from "zod";
import { API, ApiError, OrchidClient, type ClientOptions, type EndpointSpec, type QueryRecord } from "./client";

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

/** Semantic MCP server exposing every operation of the BC Address Geocoder API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-gov.bc.ca-geocoder-2.0.0-openapi";
const SERVER_VERSION = "2.0.0";

const OUTPUT_FORMATS = ["json", "geojson", "xhtml", "kml", "gml", "csv", "shpz"] as const;
const LOCATION_DESCRIPTORS = [
  "any",
  "accessPoint",
  "frontDoorPoint",
  "parcelPoint",
  "rooftopPoint",
  "routingPoint",
] as const;
const UNIT_DESIGNATORS = [
  "APT",
  "BLDG",
  "BSMT",
  "FLR",
  "LOBBY",
  "LWR",
  "PAD",
  "PH",
  "REAR",
  "RM",
  "SIDE",
  "SITE",
  "SUITE",
  "TH",
  "UNIT",
  "UPPR",
] as const;
const STREET_DIRECTIONS = ["N", "S", "E", "W", "O", "NE", "NO", "NW", "SE", "SO", "SW"] as const;

const outputFormatField = z
  .enum(OUTPUT_FORMATS)
  .optional()
  .describe("Response format (path suffix); defaults to json");
const outputSRSField = z
  .union([
    z.literal(4326),
    z.literal(4269),
    z.literal(3005),
    z.literal(26907),
    z.literal(26908),
    z.literal(26909),
    z.literal(26910),
    z.literal(26911),
  ])
  .optional()
  .describe("EPSG code of the output spatial reference system; defaults to 4326");
const locationDescriptorField = z
  .enum(LOCATION_DESCRIPTORS)
  .optional()
  .describe("Nature of the address location to return; defaults to any");
const briefField = z.boolean().optional().describe("Return only basic match and address details");
const setBackField = z
  .number()
  .int()
  .optional()
  .describe("Metres to move the accessPoint inside the parcel; ignored unless locationDescriptor=accessPoint");
const pointField = z.string().min(1).describe("Point (x,y) in the output SRS, e.g. -122.377,50.121");
const bboxField = z
  .string()
  .min(1)
  .describe("Bounding box (xmin,ymin,xmax,ymax) limiting the search area");
const maxDistanceField = z.number().optional().describe("Maximum search distance in metres");
const maxResultsField = z.number().int().optional().describe("Maximum number of results to return");
const minDegreeField = z
  .number()
  .int()
  .optional()
  .describe("Minimum intersection degree to include (a dead-end has degree 1)");
const maxDegreeField = z
  .number()
  .int()
  .optional()
  .describe("Maximum intersection degree to include (a four-way stop has degree 4)");
const excludeUnitsField = z.boolean().optional().describe("Exclude sites that are units of a parent site");
const onlyCivicField = z.boolean().optional().describe("Exclude sites without a civic address");
const tagsField = z.string().optional().describe("Semicolon-separated occupant tags, e.g. schools;courts");

const addressFields = {
  addressString: z
    .string()
    .optional()
    .describe("Civic or intersection address as a single string, e.g. 525 Superior Street, Victoria, BC"),
  interpolation: z
    .enum(["adaptive", "linear", "none"])
    .optional()
    .describe("accessPoint interpolation method; defaults to adaptive"),
  echo: z.boolean().optional().describe("Include unmatched address details such as site name"),
  autoComplete: z
    .boolean()
    .optional()
    .describe("Treat addressString as a partial address that requires completion"),
  minScore: z.number().int().optional().describe("Minimum match score required for a result"),
  matchPrecision: z
    .string()
    .optional()
    .describe("Comma-separated match precision levels to include, e.g. street,locality"),
  matchPrecisionNot: z
    .string()
    .optional()
    .describe("Comma-separated match precision levels to exclude, e.g. street,locality"),
  siteName: z.string().optional().describe("Name of the building, facility or institution"),
  unitDesignator: z.enum(UNIT_DESIGNATORS).optional().describe("Type of unit within a building"),
  unitNumber: z.string().optional().describe("Unit, suite or apartment number"),
  unitNumberSuffix: z.string().optional().describe("Letter following the unit number, e.g. A in Unit 1A"),
  civicNumber: z.string().optional().describe("Official number assigned to a site"),
  civicNumberSuffix: z.string().optional().describe("Letter or fraction following the civic number"),
  streetName: z.string().optional().describe("Official street name"),
  streetType: z.string().optional().describe("Street type, e.g. ST"),
  streetDirection: z.enum(STREET_DIRECTIONS).optional().describe("Compass direction of the street"),
  streetQualifier: z.string().optional().describe("Qualifier of a street name, e.g. Bridge"),
  localityName: z.string().optional().describe("Locality assigned to the site"),
  provinceCode: z.string().optional().describe("ISO 3166-2 sub-country code; BC for British Columbia"),
  localities: z.string().optional().describe("Comma-separated localities results must belong to"),
  notLocalities: z.string().optional().describe("Comma-separated localities to exclude"),
  bbox: z.string().optional().describe("Bounding box (xmin,ymin,xmax,ymax) limiting the search area"),
  centre: z.string().optional().describe("Centre point (x,y) of a bounding circle; requires maxDistance"),
  maxDistance: z.number().optional().describe("Maximum search distance in metres from centre"),
  extrapolate: z.boolean().optional().describe("Derive an accessPoint from the supplied parcelPoint"),
  parcelPoint: z.string().optional().describe("Point (x,y) known to be inside the parcel"),
};

const commonFields = {
  outputFormat: outputFormatField,
  outputSRS: outputSRSField,
  locationDescriptor: locationDescriptorField,
  brief: briefField,
  setBack: setBackField,
};

const geocodeAddressSchema = z
  .object({ ...commonFields, ...addressFields, maxResults: maxResultsField })
  .strict();

const occupantAddressesSchema = z
  .object({ ...commonFields, ...addressFields, maxResults: maxResultsField, tags: tagsField })
  .strict();

const pointSchema = z
  .object({
    ...commonFields,
    point: pointField,
    maxDistance: maxDistanceField,
    maxResults: maxResultsField,
    minDegree: minDegreeField,
    maxDegree: maxDegreeField,
    excludeUnits: excludeUnitsField,
    onlyCivic: onlyCivicField,
    tags: tagsField,
  })
  .strict();

const nearestSchema = z
  .object({
    ...commonFields,
    point: pointField,
    maxDistance: maxDistanceField,
    minDegree: minDegreeField,
    maxDegree: maxDegreeField,
    excludeUnits: excludeUnitsField,
    onlyCivic: onlyCivicField,
    tags: tagsField,
  })
  .strict();

const bboxSchema = z
  .object({
    ...commonFields,
    bbox: bboxField,
    maxResults: maxResultsField,
    minDegree: minDegreeField,
    maxDegree: maxDegreeField,
    excludeUnits: excludeUnitsField,
    onlyCivic: onlyCivicField,
    tags: tagsField,
  })
  .strict();

const siteSchema = z
  .object({ ...commonFields, siteID: z.string().min(1).describe("Unique, mutable site identifier") })
  .strict();

const intersectionSchema = z
  .object({
    ...commonFields,
    intersectionID: z.string().min(1).describe("Unique intersection identifier"),
  })
  .strict();

const occupantSchema = z
  .object({
    ...commonFields,
    occupantID: z.string().min(1).describe("Unique occupant identifier"),
  })
  .strict();

const sitePidsSchema = z
  .object({
    outputFormat: outputFormatField,
    siteID: z.string().min(1).describe("Unique, mutable site identifier"),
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

function toQuery(input: Record<string, unknown>): QueryRecord {
  const query: QueryRecord = {};
  for (const [key, value] of Object.entries(input)) {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      query[key] = value;
    }
  }
  return query;
}

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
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

function makeTool<Schema extends z.ZodTypeAny>(
  client: OrchidClient,
  endpoint: EndpointSpec,
  name: string,
  description: string,
  schema: Schema
): McpTool<Schema> {
  return {
    name,
    description,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: schema,
    handler: (input) =>
      run(schema, input, async (parsed: z.infer<Schema>) =>
        client.call(endpoint, toQuery(parsed as Record<string, unknown>))
      ),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client (100% of OpenAPI operations). */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    makeTool(
      client,
      API.geocodeAddress,
      "geocode_address",
      "Geocode and standardise a civic or intersection address, returning matching sites and intersections.",
      geocodeAddressSchema
    ),
    makeTool(
      client,
      API.intersectionsNear,
      "intersections_near",
      "Find intersections near a geographic point, ordered by distance.",
      pointSchema
    ),
    makeTool(
      client,
      API.intersectionsNearest,
      "intersections_nearest",
      "Find the intersection closest to a geographic point.",
      nearestSchema
    ),
    makeTool(
      client,
      API.intersectionsWithin,
      "intersections_within",
      "Find all intersections inside a bounding box.",
      bboxSchema
    ),
    makeTool(
      client,
      API.getIntersection,
      "get_intersection",
      "Fetch a single intersection by its unique identifier.",
      intersectionSchema
    ),
    makeTool(
      client,
      API.occupantAddresses,
      "occupant_addresses",
      "Geocode an address or occupant name and return every matching occupant with its site.",
      occupantAddressesSchema
    ),
    makeTool(
      client,
      API.occupantsNear,
      "occupants_near",
      "Find occupants of sites near a geographic point, ordered by distance.",
      pointSchema
    ),
    makeTool(
      client,
      API.occupantsNearest,
      "occupants_nearest",
      "Find the occupant of the site nearest to a geographic point.",
      nearestSchema
    ),
    makeTool(
      client,
      API.occupantsWithin,
      "occupants_within",
      "Find occupants of sites inside a bounding box.",
      bboxSchema
    ),
    makeTool(
      client,
      API.getOccupant,
      "get_occupant",
      "Fetch a single occupant of a site by its unique identifier.",
      occupantSchema
    ),
    makeTool(
      client,
      API.getSitePids,
      "get_site_pids",
      "Return a comma-separated string of every parcel identifier associated with a site.",
      sitePidsSchema
    ),
    makeTool(
      client,
      API.sitesNear,
      "sites_near",
      "Find sites near a geographic point, ordered by distance.",
      pointSchema
    ),
    makeTool(
      client,
      API.sitesNearest,
      "sites_nearest",
      "Find the site nearest to a geographic point.",
      nearestSchema
    ),
    makeTool(client, API.sitesWithin, "sites_within", "Find sites inside a bounding box.", bboxSchema),
    makeTool(client, API.getSite, "get_site", "Fetch a single site by its unique identifier.", siteSchema),
    makeTool(
      client,
      API.getSiteSubsites,
      "get_site_subsites",
      "Fetch every subsite of a given site.",
      siteSchema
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

export type { ClientOptions, EndpointSpec };
