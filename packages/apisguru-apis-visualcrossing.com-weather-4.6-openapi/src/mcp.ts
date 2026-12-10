import { z } from "zod";
import {
  WeatherClient,
  type ClientOptions,
  type WeatherDataResponse,
  type WeatherTimelineResponse,
} from "./client.js";

const keyField = z
  .string()
  .min(1)
  .optional()
  .describe("Visual Crossing API key. Falls back to the key configured on the client.");

const commonQuery = {
  contentType: z
    .string()
    .min(1)
    .optional()
    .describe("Output format, either json or csv. Defaults to json."),
  unitGroup: z
    .string()
    .min(1)
    .optional()
    .describe("Unit system for the response, for example us, metric or uk."),
  include: z
    .string()
    .min(1)
    .optional()
    .describe("Sections to include, for example days,hours,alerts,current,events."),
  lang: z.string().min(1).optional().describe("Language used for weather descriptions."),
  key: keyField,
};

export const TimelineInput = z
  .object({
    location: z
      .string()
      .min(1)
      .describe("Location of interest: address, partial address, or 'latitude,longitude'."),
    ...commonQuery,
  })
  .strict();

export const TimelineDateInput = z
  .object({
    location: z.string().min(1).describe("Location of interest: address or 'latitude,longitude'."),
    startdate: z
      .string()
      .min(1)
      .describe("Start date (or date-time) of the timeline request, for example 2022-02-01."),
    ...commonQuery,
  })
  .strict();

export const TimelineRangeInput = z
  .object({
    location: z.string().min(1).describe("Location of interest: address or 'latitude,longitude'."),
    startdate: z.string().min(1).describe("Start date (or date-time) of the requested range."),
    enddate: z.string().min(1).describe("End date (or date-time) of the requested range."),
    ...commonQuery,
  })
  .strict();

export const ForecastInput = z
  .object({
    locations: z
      .string()
      .min(1)
      .optional()
      .describe("Comma separated locations, for example 'Sterling, VA, US'."),
    aggregateHours: z
      .string()
      .min(1)
      .optional()
      .describe("Aggregation window in hours, for example 1, 12 or 24."),
    contentType: z.string().min(1).optional().describe("Output format, json or csv."),
    unitGroup: z.string().min(1).optional().describe("Unit system, for example us or metric."),
    sendAsDatasource: z.boolean().optional().describe("Return the result as a datasource payload."),
    allowAsynch: z.boolean().optional().describe("Allow the request to be handled asynchronously."),
    shortColumnNames: z.boolean().optional().describe("Use short column names in the response."),
    key: keyField,
  })
  .strict();

export const HistoryInput = z
  .object({
    locations: z
      .string()
      .min(1)
      .optional()
      .describe("Comma separated locations, for example 'Sterling, VA, US'."),
    startDateTime: z.string().min(1).optional().describe("Start of the historical window, ISO 8601."),
    endDateTime: z.string().min(1).optional().describe("End of the historical window, ISO 8601."),
    aggregateHours: z.string().min(1).optional().describe("Aggregation window in hours, for example 24."),
    maxDistance: z.string().min(1).optional().describe("Maximum distance in km to look for a weather station."),
    maxStations: z.string().min(1).optional().describe("Maximum number of contributing stations."),
    includeNormals: z.boolean().optional().describe("Include climate normals in the response."),
    allowAsynch: z.boolean().optional().describe("Allow the request to be handled asynchronously."),
    collectStationContributions: z
      .boolean()
      .optional()
      .describe("Report the contribution of each station to the values."),
    shortColumnNames: z.boolean().optional().describe("Use short column names in the response."),
    contentType: z.string().min(1).optional().describe("Output format, json or csv."),
    unitGroup: z.string().min(1).optional().describe("Unit system, for example us or metric."),
    key: keyField,
  })
  .strict();

export type TimelineInput = z.infer<typeof TimelineInput>;
export type TimelineDateInput = z.infer<typeof TimelineDateInput>;
export type TimelineRangeInput = z.infer<typeof TimelineRangeInput>;
export type ForecastInput = z.infer<typeof ForecastInput>;
export type HistoryInput = z.infer<typeof HistoryInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export type TimelineTool = McpTool<TimelineInput, WeatherTimelineResponse>;
export type TimelineDateTool = McpTool<TimelineDateInput, WeatherTimelineResponse>;
export type TimelineRangeTool = McpTool<TimelineRangeInput, WeatherTimelineResponse>;
export type ForecastTool = McpTool<ForecastInput, WeatherDataResponse>;
export type HistoryTool = McpTool<HistoryInput, WeatherDataResponse>;

export type AnyMcpTool = TimelineTool | TimelineDateTool | TimelineRangeTool | ForecastTool | HistoryTool;

function makeTool<TInput, TOutput>(
  options: ClientOptions,
  definition: Omit<McpTool<TInput, TOutput>, "handler"> & {
    invoke: (client: WeatherClient, input: TInput) => Promise<TOutput>;
  }
): McpTool<TInput, TOutput> {
  const { invoke, ...meta } = definition;
  return {
    ...meta,
    handler: async (input: TInput): Promise<TOutput> => {
      const parsed = meta.inputSchema.parse(input);
      return invoke(new WeatherClient(options), parsed);
    },
  };
}

export function createTimelineTool(options: ClientOptions = {}): TimelineTool {
  return makeTool<TimelineInput, WeatherTimelineResponse>(options, {
    name: "get_timeline_weather",
    description:
      "Retrieve current conditions, daily and hourly forecast, historical observations and alerts for a location.",
    method: "GET",
    path: "/VisualCrossingWebServices/rest/services/timeline/{location}",
    operationId: "getTimelineWeather",
    inputSchema: TimelineInput,
    invoke: (client, input) => client.getTimeline(input),
  });
}

export function createTimelineDateTool(options: ClientOptions = {}): TimelineDateTool {
  return makeTool<TimelineDateInput, WeatherTimelineResponse>(options, {
    name: "get_timeline_weather_for_date",
    description: "Retrieve weather observations or forecast for a location on a single date.",
    method: "GET",
    path: "/VisualCrossingWebServices/rest/services/timeline/{location}/{startdate}",
    operationId: "getTimelineWeatherForDate",
    inputSchema: TimelineDateInput,
    invoke: (client, input) => client.getTimelineForDate(input),
  });
}

export function createTimelineRangeTool(options: ClientOptions = {}): TimelineRangeTool {
  return makeTool<TimelineRangeInput, WeatherTimelineResponse>(options, {
    name: "get_timeline_weather_for_range",
    description: "Retrieve weather observations or forecast for a location across an inclusive date range.",
    method: "GET",
    path: "/VisualCrossingWebServices/rest/services/timeline/{location}/{startdate}/{enddate}",
    operationId: "getTimelineWeatherForRange",
    inputSchema: TimelineRangeInput,
    invoke: (client, input) => client.getTimelineForRange(input),
  });
}

export function createForecastTool(options: ClientOptions = {}): ForecastTool {
  return makeTool<ForecastInput, WeatherDataResponse>(options, {
    name: "get_weather_forecast",
    description:
      "Fetch the hourly, 12-hour or daily weather forecast for up to 15 days for one or more locations.",
    method: "GET",
    path: "/VisualCrossingWebServices/rest/services/weatherdata/forecast",
    operationId: "getWeatherForecast",
    inputSchema: ForecastInput,
    invoke: (client, input) => client.getForecast(input),
  });
}

export function createHistoryTool(options: ClientOptions = {}): HistoryTool {
  return makeTool<HistoryInput, WeatherDataResponse>(options, {
    name: "get_weather_history",
    description:
      "Fetch hourly or daily historical weather records for one or more locations over a time window.",
    method: "GET",
    path: "/VisualCrossingWebServices/rest/services/weatherdata/history",
    operationId: "getWeatherHistory",
    inputSchema: HistoryInput,
    invoke: (client, input) => client.getHistory(input),
  });
}

export const MCP_TOOLS: readonly AnyMcpTool[] = [
  createTimelineTool(),
  createTimelineDateTool(),
  createTimelineRangeTool(),
  createForecastTool(),
  createHistoryTool(),
];

export function findTool(name: string): AnyMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
