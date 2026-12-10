import { z } from "zod";
import { DaymetClient, type ClientOptions, type DaymetFormat } from "./client.js";

const latSchema = z
  .number()
  .min(-90)
  .max(90)
  .describe("Latitude component of the location in decimal degrees.");

const lonSchema = z
  .number()
  .min(-180)
  .max(180)
  .describe("Longitude component of the location in decimal degrees.");

const varsSchema = z
  .array(z.string().min(1))
  .optional()
  .describe("Daymet daily weather variables to return, for example tmax, tmin, prcp, dayl, srad, swe, vp.");

const yearsSchema = z
  .array(z.string().regex(/^\d{4}$/))
  .optional()
  .describe("Years to subset on, for example [\"2010\", \"2011\"].");

const startSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional()
  .describe("Start date for the subset, ISO YYYY-MM-DD.");

const endSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional()
  .describe("End date for the subset, ISO YYYY-MM-DD.");

const formatSchema = z
  .enum(["csv", "json"])
  .describe("Data retrieval format: csv or json.");

export const DaymetQueryInput = z
  .object({
    lat: latSchema,
    lon: lonSchema,
    vars: varsSchema,
    years: yearsSchema,
    start: startSchema,
    end: endSchema,
    format: formatSchema,
  })
  .strict();

export type DaymetQueryInput = z.infer<typeof DaymetQueryInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<string>;
}

type DaymetMethod = "downloadData" | "previewData" | "saveData" | "visualizeData";

function createTool(
  name: string,
  description: string,
  method: string,
  path: string,
  operationId: string,
  call: DaymetMethod,
  options: ClientOptions = {}
): McpTool<DaymetQueryInput> {
  return {
    name,
    description,
    method,
    path,
    operationId,
    inputSchema: DaymetQueryInput,
    handler: async (input: DaymetQueryInput): Promise<string> => {
      const parsed = DaymetQueryInput.parse(input) as DaymetQueryInput;
      const client = new DaymetClient(options);
      return client[call]({
        lat: parsed.lat,
        lon: parsed.lon,
        vars: parsed.vars,
        years: parsed.years,
        start: parsed.start,
        end: parsed.end,
        format: parsed.format as DaymetFormat,
      });
    },
  };
}

export function createDownloadDataTool(options: ClientOptions = {}): McpTool<DaymetQueryInput> {
  return createTool(
    "download_daymet_data",
    "Download daily Daymet surface weather data for a single point as csv or json.",
    "GET",
    "/api/data",
    "get_api_data",
    "downloadData",
    options
  );
}

export function createPreviewDataTool(options: ClientOptions = {}): McpTool<DaymetQueryInput> {
  return createTool(
    "preview_daymet_data",
    "Preview daily Daymet surface weather data for a single point as an HTML table.",
    "GET",
    "/preview",
    "get_preview",
    "previewData",
    options
  );
}

export function createSaveDataTool(options: ClientOptions = {}): McpTool<DaymetQueryInput> {
  return createTool(
    "save_daymet_data",
    "Download daily Daymet surface weather data for a single point through the save endpoint.",
    "GET",
    "/send/saveData",
    "get_send_saveData",
    "saveData",
    options
  );
}

export function createVisualizeDataTool(options: ClientOptions = {}): McpTool<DaymetQueryInput> {
  return createTool(
    "visualize_daymet_data",
    "Render interactive Plotly plots of daily Daymet weather data for a single point.",
    "GET",
    "/visualize",
    "get_visualize",
    "visualizeData",
    options
  );
}

export const MCP_TOOLS: readonly McpTool<DaymetQueryInput>[] = [
  createDownloadDataTool(),
  createPreviewDataTool(),
  createSaveDataTool(),
  createVisualizeDataTool(),
];

export function findTool(name: string): McpTool<DaymetQueryInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
