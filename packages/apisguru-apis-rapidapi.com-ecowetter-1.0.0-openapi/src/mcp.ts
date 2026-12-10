import { z } from "zod";
import {
  EcowetterClient,
  MAX_RANGE_DAYS,
  type ClientOptions,
  type HistoryParams,
  type WeatherHistory,
} from "./client.js";

const dateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "expected YYYY-MM-DD")
  .describe("Calendar date in YYYY-MM-DD format.");

export const GetHistoryInput = z
  .object({
    q: z
      .string()
      .min(1)
      .optional()
      .describe("Free-text place search, for example 'Berlin, Reichstag'."),
    from: dateString.optional().describe("Start date of the query window (inclusive)."),
    to: dateString.optional().describe("End date of the query window (inclusive)."),
    lat: z
      .number()
      .min(-90)
      .max(90)
      .optional()
      .describe("Latitude of the location. Must be supplied together with lon."),
    lon: z
      .number()
      .min(-180)
      .max(180)
      .optional()
      .describe("Longitude of the location. Must be supplied together with lat."),
  })
  .strict()
  .refine((value) => (value.lat === undefined) === (value.lon === undefined), {
    message: "lat and lon must be supplied together",
    path: ["lat"],
  })
  .refine(
    (value) => {
      if (!value.from || !value.to) return true;
      const start = Date.parse(`${value.from}T00:00:00Z`);
      const end = Date.parse(`${value.to}T00:00:00Z`);
      if (Number.isNaN(start) || Number.isNaN(end)) return true;
      return end >= start && (end - start) / 86_400_000 <= MAX_RANGE_DAYS;
    },
    { message: `date range must be valid and at most ${MAX_RANGE_DAYS} days`, path: ["to"] }
  );

export type GetHistoryInput = z.infer<typeof GetHistoryInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<WeatherHistory>;
}

export function createGetHistoryTool(options: ClientOptions = {}): McpTool<GetHistoryInput> {
  return {
    name: "get_public_history",
    description:
      "Query historical weather data for a place (free-text q) or coordinates (lat/lon) between two dates; the maximum window is 366 days.",
    method: "GET",
    path: "/public/history",
    operationId: "getPublicHistory",
    inputSchema: GetHistoryInput,
    handler: async (input: GetHistoryInput): Promise<WeatherHistory> => {
      const parsed = GetHistoryInput.parse(input);
      const params: HistoryParams = {
        q: parsed.q,
        from: parsed.from,
        to: parsed.to,
        lat: parsed.lat,
        lon: parsed.lon,
      };
      const client = new EcowetterClient(options);
      return client.getHistory(params);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<GetHistoryInput>[] = [createGetHistoryTool()];

export function findTool(name: string): McpTool<GetHistoryInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
