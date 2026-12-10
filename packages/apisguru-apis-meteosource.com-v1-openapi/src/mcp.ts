import { z } from "zod";
import {
  ApiError,
  MeteosourceClient,
  type AirQualityResult,
  type FindPlace,
  type JsonObject,
  type PointResult,
  type TimeMachineResult,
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

/** Semantic MCP server exposing every operation of the Meteosource API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-meteosource.com-v1-openapi";
const SERVER_VERSION = "v1";

const languageSchema = z
  .enum(["cs", "en", "de", "es", "fr", "pl", "pt"])
  .optional()
  .describe("Language of text summaries and place names");

const unitsSchema = z
  .enum(["auto", "metric", "us", "uk", "ca"])
  .optional()
  .describe("Unit system: auto, metric, us, uk or ca");

const placeIdSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Identifier of a place obtained from /find_places or /find_places_prefix");

const latSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Latitude in format 12N, 12.3N, 12.3, or 13S, 13.2S, -13.4");

const lonSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Longitude in format 12E, 12.3E, 12.3, or 13W, 13.2W, -13.4");

const timezoneSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Timezone used for date fields, e.g. Europe/Prague, UTC or auto");

const locationShape = {
  place_id: placeIdSchema,
  lat: latSchema,
  lon: lonSchema,
};

const airQualityInputSchema = z
  .object({
    ...locationShape,
    timezone: timezoneSchema,
  })
  .strict();

const findPlacesInputSchema = z
  .object({
    text: z.string().min(1).describe("Place name or ZIP code"),
    language: languageSchema,
  })
  .strict();

const mapInputSchema = z
  .object({
    variable: z
      .enum([
        "temperature",
        "feels_like_temperature",
        "clouds",
        "precipitation",
        "wind_speed",
        "wind_gust",
        "pressure",
        "humidity",
        "wave_height",
        "wave_period",
        "sea_temperature",
        "air_quality",
        "ozone_surface",
        "ozone_total",
        "no2",
        "pm2.5",
      ])
      .describe("Variable rendered on the PNG weather map"),
    datetime: z
      .string()
      .min(1)
      .describe("YYYY-MM-DDTHH:MM in UTC, or an offset such as +10minutes, -2hours, +1days"),
    tile_x: z.number().int().optional().describe("X coordinate of the Google Maps tile"),
    tile_y: z.number().int().optional().describe("Y coordinate of the Google Maps tile"),
    tile_zoom: z.number().int().optional().describe("Zoom level of the Google Maps tile"),
    min_lat: z.string().min(1).optional().describe("Minimal latitude of the area"),
    min_lon: z.string().min(1).optional().describe("Minimal longitude of the area"),
    max_lat: z.string().min(1).optional().describe("Maximal latitude of the area"),
    max_lon: z.string().min(1).optional().describe("Maximal longitude of the area"),
  })
  .strict();

const nearestPlaceInputSchema = z
  .object({
    lat: z.string().min(1).describe("Latitude in format 12N, 12.3N, 12.3, or 13S, 13.2S, -13.4"),
    lon: z.string().min(1).describe("Longitude in format 12E, 12.3E, 12.3, or 13W, 13.2W, -13.4"),
    language: languageSchema,
  })
  .strict();

const pointInputSchema = z
  .object({
    ...locationShape,
    sections: z
      .string()
      .min(1)
      .optional()
      .describe("Comma-separated sections: current, daily, daily-parts, hourly, minutely, alerts, all"),
    timezone: timezoneSchema,
    language: languageSchema,
    units: unitsSchema,
  })
  .strict();

const timeMachineInputSchema = z
  .object({
    ...locationShape,
    date: z.string().min(1).describe("Day of the data in the past, YYYY-MM-DD format"),
    timezone: timezoneSchema,
    units: unitsSchema,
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

function encodeBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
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
export function createMcpTools(client: MeteosourceClient): readonly McpTool[] {
  return [
    {
      name: "get_air_quality",
      description:
        "Return the air quality forecast (AQI, ozone, NO2, PM2.5, PM10, SO2, CO) for a single location given place_id or GPS coordinates (GET /air_quality).",
      method: "GET",
      path: "/air_quality",
      operationId: "air_quality_air_quality_get",
      inputSchema: airQualityInputSchema,
      handler: (input) =>
        run(airQualityInputSchema, input, async (parsed): Promise<AirQualityResult> =>
          client.airQuality({
            place_id: parsed.place_id,
            lat: parsed.lat,
            lon: parsed.lon,
            timezone: parsed.timezone,
          })
        ),
    },
    {
      name: "find_places",
      description:
        "Search the Meteosource place database using complete words (city, mountain, lake, country, ZIP code) and return matching places with coordinates and timezone (GET /find_places).",
      method: "GET",
      path: "/find_places",
      operationId: "find_places_find_places_get",
      inputSchema: findPlacesInputSchema,
      handler: (input) =>
        run(findPlacesInputSchema, input, async (parsed): Promise<FindPlace[]> =>
          client.findPlaces({ text: parsed.text, language: parsed.language })
        ),
    },
    {
      name: "find_places_prefix",
      description:
        "Prefix search over the Meteosource place database, suited to autocomplete inputs; returns matching places with coordinates and timezone (GET /find_places_prefix).",
      method: "GET",
      path: "/find_places_prefix",
      operationId: "find_places_prefix_find_places_prefix_get",
      inputSchema: findPlacesInputSchema,
      handler: (input) =>
        run(findPlacesInputSchema, input, async (parsed): Promise<FindPlace[]> =>
          client.findPlacesPrefix({ text: parsed.text, language: parsed.language })
        ),
    },
    {
      name: "get_weather_map",
      description:
        "Render a PNG weather map for a Google Maps tile or a latitude/longitude bounding box for a given variable and datetime, returned as base64 (GET /map).",
      method: "GET",
      path: "/map",
      operationId: "map_map_get",
      inputSchema: mapInputSchema,
      handler: (input) =>
        run(mapInputSchema, input, async (parsed): Promise<JsonObject> => {
          const png = await client.map({
            variable: parsed.variable,
            datetime: parsed.datetime,
            tile_x: parsed.tile_x,
            tile_y: parsed.tile_y,
            tile_zoom: parsed.tile_zoom,
            min_lat: parsed.min_lat,
            min_lon: parsed.min_lon,
            max_lat: parsed.max_lat,
            max_lon: parsed.max_lon,
          });
          return { contentType: "image/png", byteLength: png.byteLength, base64: encodeBase64(png) };
        }),
    },
    {
      name: "get_nearest_place",
      description:
        "Resolve GPS coordinates to the nearest named place, returning its name, place_id, coordinates, country and timezone (GET /nearest_place).",
      method: "GET",
      path: "/nearest_place",
      operationId: "nearest_place_nearest_place_get",
      inputSchema: nearestPlaceInputSchema,
      handler: (input) =>
        run(nearestPlaceInputSchema, input, async (parsed): Promise<FindPlace> =>
          client.nearestPlace({ lat: parsed.lat, lon: parsed.lon, language: parsed.language })
        ),
    },
    {
      name: "get_point_forecast",
      description:
        "Return current weather, hourly, daily, minutely precipitation and alerts for a single location, selecting only the sections you need (GET /point).",
      method: "GET",
      path: "/point",
      operationId: "point_point_get",
      inputSchema: pointInputSchema,
      handler: (input) =>
        run(pointInputSchema, input, async (parsed): Promise<PointResult> =>
          client.point({
            place_id: parsed.place_id,
            lat: parsed.lat,
            lon: parsed.lon,
            sections: parsed.sections,
            timezone: parsed.timezone,
            language: parsed.language,
            units: parsed.units,
          })
        ),
    },
    {
      name: "get_time_machine",
      description:
        "Return the actual historical weather for a single location on a given past day, plus long-term statistics (GET /time_machine).",
      method: "GET",
      path: "/time_machine",
      operationId: "time_machine_time_machine_get",
      inputSchema: timeMachineInputSchema,
      handler: (input) =>
        run(timeMachineInputSchema, input, async (parsed): Promise<TimeMachineResult> =>
          client.timeMachine({
            place_id: parsed.place_id,
            lat: parsed.lat,
            lon: parsed.lon,
            date: parsed.date,
            timezone: parsed.timezone,
            units: parsed.units,
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: MeteosourceClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new MeteosourceClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new MeteosourceClient());

export type { FindPlace, JsonObject };
