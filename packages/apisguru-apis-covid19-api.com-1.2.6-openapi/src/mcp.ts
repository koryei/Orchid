import { z } from "zod";
import {
  Covid19Client,
  type ClientOptions,
  type CountryHelp,
  type CountryStats,
  type DailyReport,
  type DailyTotals,
  type DateFormat,
  type ResponseFormat,
  type TotalsStats,
} from "./client.js";

const DateFormatSchema = z
  .enum(["YYYY-MM-DD", "YYYY-DD-MM", "DD-MM-YYYY", "MM-DD-YYYY"])
  .describe("Interpretation of the date string. Defaults to ISO 8601 (YYYY-MM-DD).");

const FormatSchema = z
  .enum(["json", "xml"])
  .describe("Response encoding requested from the upstream API. Defaults to json.");

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

function clientFor(options: ClientOptions): Covid19Client {
  return new Covid19Client(options);
}

export const LatestCountryByNameInput = z
  .object({
    name: z.string().min(1).describe("Country name, for example Italy."),
    format: FormatSchema.optional(),
  })
  .strict();

export type LatestCountryByNameInput = z.infer<typeof LatestCountryByNameInput>;

export function createLatestCountryByNameTool(
  options: ClientOptions = {}
): McpTool<LatestCountryByNameInput, CountryStats[]> {
  return {
    name: "latest_country_data_by_name",
    description: "Get the latest COVID-19 figures (confirmed, deaths, recovered, critical) for one country by name.",
    method: "GET",
    path: "/country",
    operationId: "getLatestCountryDataByName",
    inputSchema: LatestCountryByNameInput,
    handler: async (input: LatestCountryByNameInput): Promise<CountryStats[]> => {
      const parsed = LatestCountryByNameInput.parse(input);
      return clientFor(options).getLatestCountryDataByName(parsed);
    },
  };
}

export const LatestAllCountriesInput = z
  .object({
    format: FormatSchema.optional(),
  })
  .strict();

export type LatestAllCountriesInput = z.infer<typeof LatestAllCountriesInput>;

export function createLatestAllCountriesTool(
  options: ClientOptions = {}
): McpTool<LatestAllCountriesInput, CountryStats[]> {
  return {
    name: "latest_all_countries",
    description: "Get the latest COVID-19 figures for every country tracked by the API.",
    method: "GET",
    path: "/country/all",
    operationId: "getLatestAllCountries",
    inputSchema: LatestAllCountriesInput,
    handler: async (input: LatestAllCountriesInput): Promise<CountryStats[]> => {
      const parsed = LatestAllCountriesInput.parse(input);
      return clientFor(options).getLatestAllCountries(parsed);
    },
  };
}

export const LatestCountryByCodeInput = z
  .object({
    code: z
      .string()
      .min(2)
      .describe("ISO 3166-1 country code, either Alpha-2 (IT) or Alpha-3 (ITA) form."),
    format: FormatSchema.optional(),
  })
  .strict();

export type LatestCountryByCodeInput = z.infer<typeof LatestCountryByCodeInput>;

export function createLatestCountryByCodeTool(
  options: ClientOptions = {}
): McpTool<LatestCountryByCodeInput, CountryStats[]> {
  return {
    name: "latest_country_data_by_code",
    description: "Get the latest COVID-19 figures for one country by ISO 3166-1 Alpha-2 or Alpha-3 code.",
    method: "GET",
    path: "/country/code",
    operationId: "getLatestCountryDataByCode",
    inputSchema: LatestCountryByCodeInput,
    handler: async (input: LatestCountryByCodeInput): Promise<CountryStats[]> => {
      const parsed = LatestCountryByCodeInput.parse(input);
      return clientFor(options).getLatestCountryDataByCode(parsed);
    },
  };
}

export const ListCountriesInput = z
  .object({
    format: FormatSchema.optional(),
  })
  .strict();

export type ListCountriesInput = z.infer<typeof ListCountriesInput>;

export function createListCountriesTool(options: ClientOptions = {}): McpTool<ListCountriesInput, CountryHelp[]> {
  return {
    name: "list_countries",
    description: "List every country with its name, Alpha-2 code, Alpha-3 code, latitude and longitude.",
    method: "GET",
    path: "/help/countries",
    operationId: "getListOfCountries",
    inputSchema: ListCountriesInput,
    handler: async (input: ListCountriesInput): Promise<CountryHelp[]> => {
      const parsed = ListCountriesInput.parse(input);
      return clientFor(options).getListOfCountries(parsed);
    },
  };
}

export const DailyReportAllCountriesInput = z
  .object({
    date: z.string().min(1).describe("Date of the report, expressed using the date-format field."),
    dateFormat: DateFormatSchema.optional(),
    format: FormatSchema.optional(),
  })
  .strict();

export type DailyReportAllCountriesInput = z.infer<typeof DailyReportAllCountriesInput>;

export function createDailyReportAllCountriesTool(
  options: ClientOptions = {}
): McpTool<DailyReportAllCountriesInput, DailyReport[]> {
  return {
    name: "daily_report_all_countries",
    description: "Get the per-country daily COVID-19 report, including province breakdowns, for a given date.",
    method: "GET",
    path: "/report/country/all",
    operationId: "getDailyReportAllCountries",
    inputSchema: DailyReportAllCountriesInput,
    handler: async (input: DailyReportAllCountriesInput): Promise<DailyReport[]> => {
      const parsed = DailyReportAllCountriesInput.parse(input);
      return clientFor(options).getDailyReportAllCountries(parsed);
    },
  };
}

export const DailyReportByCodeInput = z
  .object({
    code: z.string().min(2).describe("ISO 3166-1 country code, Alpha-2 or Alpha-3."),
    date: z.string().min(1).describe("Date of the report, expressed using the date-format field."),
    dateFormat: DateFormatSchema.optional(),
    format: FormatSchema.optional(),
  })
  .strict();

export type DailyReportByCodeInput = z.infer<typeof DailyReportByCodeInput>;

export function createDailyReportByCodeTool(
  options: ClientOptions = {}
): McpTool<DailyReportByCodeInput, DailyReport[]> {
  return {
    name: "daily_report_by_country_code",
    description: "Get the daily COVID-19 report for one country identified by ISO 3166-1 code on a given date.",
    method: "GET",
    path: "/report/country/code",
    operationId: "getDailyReportByCountryCode",
    inputSchema: DailyReportByCodeInput,
    handler: async (input: DailyReportByCodeInput): Promise<DailyReport[]> => {
      const parsed = DailyReportByCodeInput.parse(input);
      return clientFor(options).getDailyReportByCountryCode(parsed);
    },
  };
}

export const DailyReportByNameInput = z
  .object({
    name: z.string().min(1).describe("Country name, for example Spain."),
    date: z.string().min(1).describe("Date of the report, expressed using the date-format field."),
    dateFormat: DateFormatSchema.optional(),
    format: FormatSchema.optional(),
  })
  .strict();

export type DailyReportByNameInput = z.infer<typeof DailyReportByNameInput>;

export function createDailyReportByNameTool(
  options: ClientOptions = {}
): McpTool<DailyReportByNameInput, DailyReport[]> {
  return {
    name: "daily_report_by_country_name",
    description: "Get the daily COVID-19 report for one country identified by name on a given date.",
    method: "GET",
    path: "/report/country/name",
    operationId: "getDailyReportByCountryName",
    inputSchema: DailyReportByNameInput,
    handler: async (input: DailyReportByNameInput): Promise<DailyReport[]> => {
      const parsed = DailyReportByNameInput.parse(input);
      return clientFor(options).getDailyReportByCountryName(parsed);
    },
  };
}

export const DailyReportTotalsInput = z
  .object({
    date: z.string().min(1).optional().describe("Date of the report. When omitted every date is returned."),
    dateFormat: DateFormatSchema.optional(),
    format: FormatSchema.optional(),
  })
  .strict();

export type DailyReportTotalsInput = z.infer<typeof DailyReportTotalsInput>;

export function createDailyReportTotalsTool(
  options: ClientOptions = {}
): McpTool<DailyReportTotalsInput, DailyTotals[]> {
  return {
    name: "daily_report_totals",
    description: "Get the daily COVID-19 totals (active, confirmed, deaths, recovered, critical) for the whole world.",
    method: "GET",
    path: "/report/totals",
    operationId: "getDailyReportTotals",
    inputSchema: DailyReportTotalsInput,
    handler: async (input: DailyReportTotalsInput): Promise<DailyTotals[]> => {
      const parsed = DailyReportTotalsInput.parse(input);
      return clientFor(options).getDailyReportTotals(parsed);
    },
  };
}

export const LatestTotalsInput = z
  .object({
    format: FormatSchema.optional(),
  })
  .strict();

export type LatestTotalsInput = z.infer<typeof LatestTotalsInput>;

export function createLatestTotalsTool(options: ClientOptions = {}): McpTool<LatestTotalsInput, TotalsStats[]> {
  return {
    name: "latest_totals",
    description: "Get the latest COVID-19 totals for the whole world with the time of the last change and update.",
    method: "GET",
    path: "/totals",
    operationId: "getLatestTotals",
    inputSchema: LatestTotalsInput,
    handler: async (input: LatestTotalsInput): Promise<TotalsStats[]> => {
      const parsed = LatestTotalsInput.parse(input);
      return clientFor(options).getLatestTotals(parsed);
    },
  };
}

export const MCP_TOOLS = [
  createLatestCountryByNameTool(),
  createLatestAllCountriesTool(),
  createLatestCountryByCodeTool(),
  createListCountriesTool(),
  createDailyReportAllCountriesTool(),
  createDailyReportByCodeTool(),
  createDailyReportByNameTool(),
  createDailyReportTotalsTool(),
  createLatestTotalsTool(),
] as const;

export type CovidMcpTool = (typeof MCP_TOOLS)[number];

export function findTool(name: string): CovidMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export type { DateFormat, ResponseFormat };
