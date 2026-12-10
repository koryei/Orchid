import { z } from "zod";
import {
  ApiError,
  IdealSpotClient,
  type DescribeInsight,
  type Describetheregionwithin5minutedrive,
  type FetchAdministrativeRegionsusingLat_Lng,
  type InsightQueryResult,
  type ListAllLocalInsights,
  type SearchRoadSegments,
  type VehicleTrafficCountsforRoadSegment,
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

/** One tool advertised by {@link McpServer.listTools}. */
export interface McpToolListing {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the IdealSpot GeoData API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolListing[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-rapidapi.com-idealspot-geodata-1.0-openapi";
const SERVER_VERSION = "1.0";

/** Insight identifier path parameter. */
const insightIdSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/, "insight id must be a plain identifier like occupation")
  .describe("Insight ID, for example occupation or residential-population");

const latitudeSchema = z.number().min(-90).max(90).describe("Latitude in decimal degrees");
const longitudeSchema = z.number().min(-180).max(180).describe("Longitude in decimal degrees");

/** JSON encoded `Location` model accepted by the location query parameters. */
const locationSchema = z
  .string()
  .min(2)
  .max(2048)
  .describe(
    'Location model as a JSON string, for example {"type":"buffer","areatype":"ring","latitude":30.26,"longitude":-97.73,"radius":"1","units":"mi"}'
  );

const emptySchema = z.object({}).strict();

const insightIdOnlySchema = z.object({ insightId: insightIdSchema }).strict();

const queryInsightSchema = z
  .object({
    insightId: insightIdSchema,
    version: z.string().min(1).max(32).describe("Insight version, for example v2"),
    location: z
      .array(locationSchema)
      .min(1)
      .max(50)
      .describe("One or more locations; each entry is a JSON encoded Location model"),
    option: z
      .string()
      .max(4096)
      .optional()
      .describe('Optional Insight filter, for example {"data":{"category":[2469]}}'),
  })
  .strict();

const geometrySchema = z
  .object({
    location: z
      .array(locationSchema)
      .min(1)
      .max(50)
      .describe("One or more locations; each entry is a JSON encoded Location model"),
  })
  .strict();

const intersectingRegionsSchema = z
  .object({ latitude: latitudeSchema, longitude: longitudeSchema })
  .strict();

const trafficCountsSchema = z
  .object({
    segmentId: z
      .number()
      .int()
      .min(0)
      .describe("Road segment ID fetched from the nearest road segments endpoint"),
  })
  .strict();

const nearestRoadsSchema = z
  .object({
    latitude: latitudeSchema,
    longitude: longitudeSchema,
    n: z.number().int().min(1).max(20).describe("Number of road segments to return (1-20)"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
  }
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
export function createMcpTools(client: IdealSpotClient): readonly McpTool[] {
  return [
    {
      name: "fetch_available_insights",
      description:
        "List every hyperlocal insight available to the account: demographics, housing, spending, labour, traffic, consumer segments and more (GET /data/insights).",
      method: "GET",
      path: "/data/insights",
      operationId: "FetchAvailableInsights",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<ListAllLocalInsights> =>
          client.fetchAvailableInsights()
        ),
    },
    {
      name: "fetch_insight_query_parameters",
      description:
        "Describe one insight: its periods of available data, groups and the parameters it can be queried by (GET /data/insights/{insight_id:}).",
      method: "GET",
      path: "/data/insights/{insight_id:}",
      operationId: "FetchInsightQueryParameters",
      inputSchema: insightIdOnlySchema,
      handler: (input) =>
        run(insightIdOnlySchema, input, async (parsed): Promise<DescribeInsight> =>
          client.fetchInsightQueryParameters(parsed.insightId)
        ),
    },
    {
      name: "query_insight_at_location",
      description:
        "Execute an insight query for one or more locations, optionally filtering the insight with an option payload (GET /data/insights/{insight_id:}/query).",
      method: "GET",
      path: "/data/insights/{insight_id:}/query",
      operationId: "QueryInsightatLocation",
      inputSchema: queryInsightSchema,
      handler: (input) =>
        run(queryInsightSchema, input, async (parsed): Promise<InsightQueryResult> =>
          client.queryInsightAtLocation(parsed.insightId, {
            version: parsed.version,
            location: parsed.location,
            ...(parsed.option !== undefined ? { option: parsed.option } : {}),
          })
        ),
    },
    {
      name: "fetch_geometries",
      description:
        "Fetch the GeoJSON geometry of one or more locations: rings, drive time, walk time, bike time or transit polygons (GET /geometries/geometry).",
      method: "GET",
      path: "/geometries/geometry",
      operationId: "FetchGeometries",
      inputSchema: geometrySchema,
      handler: (input) =>
        run(geometrySchema, input, async (parsed): Promise<Describetheregionwithin5minutedrive> =>
          client.fetchGeometries(parsed.location)
        ),
    },
    {
      name: "fetch_administrative_regions",
      description:
        "For a latitude and longitude, list the intersecting administrative regions (US, states, CBSAs, counties, places, tracts, zipcodes, block groups, opportunity zones) as simplified web-mapping polygons (GET /geometries/regions/intersecting/{latitude}/{longitude}).",
      method: "GET",
      path: "/geometries/regions/intersecting/{latitude}/{longitude}",
      operationId: "FetchAdministrativeRegionsusingLat/Lng",
      inputSchema: intersectingRegionsSchema,
      handler: (input) =>
        run(
          intersectingRegionsSchema,
          input,
          async (parsed): Promise<FetchAdministrativeRegionsusingLat_Lng> =>
            client.fetchAdministrativeRegions(parsed.latitude, parsed.longitude)
        ),
    },
    {
      name: "vehicle_traffic_counts",
      description:
        "Vehicle traffic counts by time of day, day of week and side of street for a road segment (GET /traffic/counts/{segment_id}).",
      method: "GET",
      path: "/traffic/counts/{segment_id}",
      operationId: "VehicleTrafficCountsforRoadSegment",
      inputSchema: trafficCountsSchema,
      handler: (input) =>
        run(trafficCountsSchema, input, async (parsed): Promise<VehicleTrafficCountsforRoadSegment> =>
          client.vehicleTrafficCounts(parsed.segmentId)
        ),
    },
    {
      name: "fetch_nearest_road_segments",
      description:
        "For a latitude and longitude, find the n nearest road segments with their geometry and metadata (GET /traffic/roads/nearest/{latitude}/{longitude}).",
      method: "GET",
      path: "/traffic/roads/nearest/{latitude}/{longitude}",
      operationId: "FetchNearestRoadSegments",
      inputSchema: nearestRoadsSchema,
      handler: (input) =>
        run(nearestRoadsSchema, input, async (parsed): Promise<SearchRoadSegments> =>
          client.fetchNearestRoadSegments(parsed.latitude, parsed.longitude, parsed.n)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: IdealSpotClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new IdealSpotClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new IdealSpotClient());
