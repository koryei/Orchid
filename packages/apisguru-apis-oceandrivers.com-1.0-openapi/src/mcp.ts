import { z } from "zod";
import { ApiError, OrchidClient, type WeatherPayload } from "./client";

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

/** Semantic MCP server exposing every operation of the ODWeather API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-oceandrivers.com-1.0-openapi";
const SERVER_VERSION = "1.0.0";

const stationNameSchema = z
  .string()
  .min(1)
  .describe("Weather station name, e.g. cnarenal, boyaenderrocat or aeropuertopalma");

const periodSchema = z
  .string()
  .min(1)
  .describe("Period of time to fetch, e.g. lastdata, lasthour or lastday");

const latitudeSchema = z.number().min(-90).max(90).describe("Latitude of the forecast point");
const longitudeSchema = z.number().min(-180).max(180).describe("Longitude of the forecast point");

const isoTimeSchema = z
  .string()
  .min(1)
  .describe("ISO date-time string formatted YYYY-MM-DDTHH:mm:SS.SZ");

const timeSeriesShape = {
  latitude: latitudeSchema,
  longitude: longitudeSchema,
  inittime: isoTimeSchema.optional().describe("Initial date for the forecast"),
  endtime: isoTimeSchema.optional().describe("End date for the forecast"),
  days: z.number().int().optional().describe("Days added to the initial forecast date"),
  hours: z.number().int().optional().describe("Hours added to the initial forecast date"),
  weather: z
    .string()
    .min(1)
    .describe("Comma separated weather parameters, e.g. temperature,rain,wind_u,wind_v,gust"),
  wave: z.string().min(1).optional().describe("Comma separated wave parameters height,direction,period"),
  entryid: z.string().min(1).optional().describe("Direct file identifier to extract"),
};

const compareStationSchema = z.object({ stationName: stationNameSchema }).strict();

const aemetStationSchema = z.object({ stationName: stationNameSchema, period: periodSchema }).strict();

const easywindSchema = z
  .object({
    easywindId: z.string().min(1).describe("Easywind station id, e.g. EW013 or EW008"),
    period: periodSchema,
  })
  .strict();

const eventStationsSchema = z
  .object({
    eventId: z.string().min(1).describe("Event id, e.g. trofeoprincesasofia or palmavela"),
  })
  .strict();

const forecastPointsSchema = z
  .object({
    yatchclubid: z.string().min(1).describe("Yatch club id, e.g. cnarenal"),
    language: z.string().min(1).describe("Language code for the response labels"),
  })
  .strict();

const forecastTimeSeriesSchema = z.object(timeSeriesShape).strict();
const forecastTimeSeriesWrfSchema = z.object(timeSeriesShape).strict();

const socibStationSchema = z.object({ stationName: stationNameSchema, period: periodSchema }).strict();

const weatherDisplaySchema = z.object({ stationName: stationNameSchema, period: periodSchema }).strict();

const webCamsSchema = z.object({}).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: text ?? "null" }] };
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
      name: "compare_station",
      description:
        "Compare forecast and realtime conditions at a known weather station (GET /v1.0/compareStation/{stationName}/).",
      method: "GET",
      path: "/v1.0/compareStation/{stationName}/",
      operationId: "compareStation",
      inputSchema: compareStationSchema,
      handler: (input) =>
        run(compareStationSchema, input, async (parsed): Promise<WeatherPayload> =>
          client.compareStation({ stationName: parsed.stationName })
        ),
    },
    {
      name: "get_aemet_station",
      description:
        "Read observations from an AEMET station for a period (GET /v1.0/getAemetStation/{stationName}/{period}/).",
      method: "GET",
      path: "/v1.0/getAemetStation/{stationName}/{period}/",
      operationId: "getAemetStation",
      inputSchema: aemetStationSchema,
      handler: (input) =>
        run(aemetStationSchema, input, async (parsed): Promise<WeatherPayload> =>
          client.getAemetStation({ stationName: parsed.stationName, period: parsed.period })
        ),
    },
    {
      name: "get_easywind",
      description:
        "Read data from an Easywind weather station (GET /v1.0/getEasyWind/{easywindId}/).",
      method: "GET",
      path: "/v1.0/getEasyWind/{easywindId}/",
      operationId: "getEasywind",
      inputSchema: easywindSchema,
      handler: (input) =>
        run(easywindSchema, input, async (parsed): Promise<WeatherPayload> =>
          client.getEasywind({ easywindId: parsed.easywindId, period: parsed.period })
        ),
    },
    {
      name: "get_event_stations",
      description: "List the stations taking part in an event (GET /v1.0/getEventStations/{eventId}/).",
      method: "GET",
      path: "/v1.0/getEventStations/{eventId}/",
      operationId: "getEventStations",
      inputSchema: eventStationsSchema,
      handler: (input) =>
        run(eventStationsSchema, input, async (parsed): Promise<WeatherPayload> =>
          client.getEventStations({ eventId: parsed.eventId })
        ),
    },
    {
      name: "get_forecast_points",
      description:
        "List the forecast points of a yatch club in a language (GET /v1.0/getForecastPoints/{yatchclubid}/language/{language}).",
      method: "GET",
      path: "/v1.0/getForecastPoints/{yatchclubid}/language/{language}",
      operationId: "getForecastPoints",
      inputSchema: forecastPointsSchema,
      handler: (input) =>
        run(forecastPointsSchema, input, async (parsed): Promise<WeatherPayload> =>
          client.getForecastPoints({ yatchclubid: parsed.yatchclubid, language: parsed.language })
        ),
    },
    {
      name: "get_forecast_time_series",
      description:
        "Fetch time-series forecast data for a coordinate (GET /v1.0/getForecastTimeSeries/{latitude}/{longitude}/).",
      method: "GET",
      path: "/v1.0/getForecastTimeSeries/{latitude}/{longitude}/",
      operationId: "getForecastTimeSeries",
      inputSchema: forecastTimeSeriesSchema,
      handler: (input) =>
        run(forecastTimeSeriesSchema, input, async (parsed): Promise<WeatherPayload> =>
          client.getForecastTimeSeries(parsed)
        ),
    },
    {
      name: "get_forecast_time_series_wrf",
      description:
        "Fetch WRF time-series forecast data for a coordinate (GET /v1.0/getForecastTimeSeriesWrf/{latitude}/{longitude}/).",
      method: "GET",
      path: "/v1.0/getForecastTimeSeriesWrf/{latitude}/{longitude}/",
      operationId: "getForecastTimeSeriesWrf",
      inputSchema: forecastTimeSeriesWrfSchema,
      handler: (input) =>
        run(forecastTimeSeriesWrfSchema, input, async (parsed): Promise<WeatherPayload> =>
          client.getForecastTimeSeriesWrf(parsed)
        ),
    },
    {
      name: "get_socib_weather_station",
      description:
        "Read data from the SOCIB Palma bay buoy (GET /v1.0/getSocibWeatherStation/{stationName}/{period}/).",
      method: "GET",
      path: "/v1.0/getSocibWeatherStation/{stationName}/{period}/",
      operationId: "getSocibWeatherStation",
      inputSchema: socibStationSchema,
      handler: (input) =>
        run(socibStationSchema, input, async (parsed): Promise<WeatherPayload> =>
          client.getSocibWeatherStation({ stationName: parsed.stationName, period: parsed.period })
        ),
    },
    {
      name: "get_weather_display",
      description:
        "Read data from the weather display software (GET /v1.0/getWeatherDisplay/{stationName}/).",
      method: "GET",
      path: "/v1.0/getWeatherDisplay/{stationName}/",
      operationId: "getWeatherDisplay",
      inputSchema: weatherDisplaySchema,
      handler: (input) =>
        run(weatherDisplaySchema, input, async (parsed): Promise<WeatherPayload> =>
          client.getWeatherDisplay({ stationName: parsed.stationName, period: parsed.period })
        ),
    },
    {
      name: "get_web_cams",
      description: "List the available web cameras (GET /v1.0/getWebCams/).",
      method: "GET",
      path: "/v1.0/getWebCams/",
      operationId: "getWebCams",
      inputSchema: webCamsSchema,
      handler: (input) =>
        run(webCamsSchema, input, async (): Promise<WeatherPayload> => client.getWebCams()),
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

export type { WeatherPayload };
