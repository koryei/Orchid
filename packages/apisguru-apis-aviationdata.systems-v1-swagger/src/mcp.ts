import { z } from "zod";
import {
  AirportsClient,
  type AirportResponse,
  type AutocompleteResponse,
  type ClientOptions,
  type CountryAirportListResponse,
  type CountryListResponse,
} from "./client.js";

const AirportServiceTypeSchema = z
  .enum(["All", "Scheduled", "NonScheduled"])
  .describe("Airport service filter: All, Scheduled or NonScheduled.");

export const AutocompleteAirportNameInput = z
  .object({
    airportName: z
      .string()
      .min(1)
      .describe("Airport name fragment to autocomplete, for example Munich or Heathrow."),
    airportServiceType: AirportServiceTypeSchema,
    optionalCountryCode: z
      .string()
      .regex(/^[A-Za-z]{2,3}$/)
      .optional()
      .describe("Optional ISO 3166-1 country code filter, for example DE or US."),
  })
  .strict();

export const AirportIataInput = z
  .object({
    airportIata: z
      .string()
      .regex(/^[A-Za-z0-9]{3}$/)
      .describe("Three letter IATA airport code, for example MUC, FRA or LHR."),
  })
  .strict();

export const AirportDetailsInput = z
  .object({
    airportName: z.string().min(1).describe("Full or partial airport name to search for."),
  })
  .strict();

export const NearestAirportsInput = z
  .object({
    resultCount: z
      .number()
      .int()
      .min(1)
      .max(20)
      .describe("Number of airports to return. Minimum 1, maximum 20."),
    latitude: z.number().min(-90).max(90).describe("Latitude in decimal degrees."),
    longitude: z.number().min(-180).max(180).describe("Longitude in decimal degrees."),
  })
  .strict();

export const CountryAirportListInput = z
  .object({
    countryCode: z
      .string()
      .regex(/^[A-Za-z]{2,3}$/)
      .describe("ISO 3166-1 country code, for example DE. Discoverable via the country_list tool."),
    airportServiceType: AirportServiceTypeSchema,
  })
  .strict();

export const CountryListInput = z.object({}).strict();

export type AutocompleteAirportNameInput = z.infer<typeof AutocompleteAirportNameInput>;
export type AirportIataInput = z.infer<typeof AirportIataInput>;
export type AirportDetailsInput = z.infer<typeof AirportDetailsInput>;
export type NearestAirportsInput = z.infer<typeof NearestAirportsInput>;
export type CountryAirportListInput = z.infer<typeof CountryAirportListInput>;
export type CountryListInput = z.infer<typeof CountryListInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

/** Runtime-validating view over any MCP tool, used for registries and name lookups. */
export interface McpToolDescriptor {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<unknown>;
}

function toDescriptor<TInput, TOutput>(tool: McpTool<TInput, TOutput>): McpToolDescriptor {
  return {
    name: tool.name,
    description: tool.description,
    method: tool.method,
    path: tool.path,
    operationId: tool.operationId,
    inputSchema: tool.inputSchema,
    handler: async (input: unknown): Promise<unknown> =>
      tool.handler(tool.inputSchema.parse(input)),
  };
}

function makeHandler<TInput, TOutput>(
  options: ClientOptions,
  schema: z.ZodType<TInput>,
  call: (client: AirportsClient, input: TInput) => Promise<TOutput>,
): (input: TInput) => Promise<TOutput> {
  return async (input: TInput): Promise<TOutput> => {
    const parsed = schema.parse(input);
    const client = new AirportsClient(options);
    return call(client, parsed);
  };
}

export function createAutocompleteAirportNameTool(
  options: ClientOptions = {},
): McpTool<AutocompleteAirportNameInput, AutocompleteResponse> {
  return {
    name: "autocomplete_airport_name",
    description:
      "Autocomplete airport names and return at most 10 matches as label/value pairs. Requires an airport service filter and accepts an optional ISO 3166-1 country code.",
    method: "GET",
    path: "/v1/airport/autocomplete/{airport_name}",
    operationId: "AutoCompleteAirportName_AirportNameSearch",
    inputSchema: AutocompleteAirportNameInput,
    handler: makeHandler(options, AutocompleteAirportNameInput, (client, input) =>
      client.autocompleteAirportName(input),
    ),
  };
}

export function createAirportByIataTool(
  options: ClientOptions = {},
): McpTool<AirportIataInput, AirportResponse> {
  return {
    name: "get_airport_by_iata",
    description:
      "Look up full airport details (runways, frequencies, region, country, website) by three letter IATA code.",
    method: "GET",
    path: "/v1/airport/iata/{airport_iata}",
    operationId: "AirportIATA_AirportIATASearch",
    inputSchema: AirportIataInput,
    handler: makeHandler(options, AirportIataInput, (client, input) =>
      client.getAirportByIata(input),
    ),
  };
}

export function createAirportByNameTool(
  options: ClientOptions = {},
): McpTool<AirportDetailsInput, AirportResponse> {
  return {
    name: "get_airport_by_name",
    description: "Search airports by name and return matching airport detail records.",
    method: "GET",
    path: "/v1/airport/name/{airport_name}",
    operationId: "AirportDetails_AirportNameSearch",
    inputSchema: AirportDetailsInput,
    handler: makeHandler(options, AirportDetailsInput, (client, input) =>
      client.getAirportByName(input),
    ),
  };
}

export function createNearestAirportsTool(
  options: ClientOptions = {},
): McpTool<NearestAirportsInput, AirportResponse> {
  return {
    name: "get_nearest_airports",
    description:
      "Return the airports nearest to a latitude/longitude pair, limited to between 1 and 20 results.",
    method: "GET",
    path: "/v1/airport/nearest/{result_count}/{latitude}/{longitude}",
    operationId: "NearestAirports_NearestAirportList",
    inputSchema: NearestAirportsInput,
    handler: makeHandler(options, NearestAirportsInput, (client, input) =>
      client.getNearestAirports(input),
    ),
  };
}

export function createCountryAirportListTool(
  options: ClientOptions = {},
): McpTool<CountryAirportListInput, CountryAirportListResponse> {
  return {
    name: "list_airports_by_country",
    description:
      "List airports for an ISO 3166-1 country code together with country metadata, filtered by airport service type.",
    method: "GET",
    path: "/v1/country/code/{country_code}",
    operationId: "CountryAirportList_CountryAirportList",
    inputSchema: CountryAirportListInput,
    handler: makeHandler(options, CountryAirportListInput, (client, input) =>
      client.listAirportsByCountry(input),
    ),
  };
}

export function createCountryListTool(
  options: ClientOptions = {},
): McpTool<CountryListInput, CountryListResponse> {
  return {
    name: "list_countries",
    description:
      "List every country where airport data is available, including continent, country code and flag URL.",
    method: "GET",
    path: "/v1/country_list",
    operationId: "CountryList_CountryAirportList",
    inputSchema: CountryListInput,
    handler: makeHandler(options, CountryListInput, (client) => client.listCountries()),
  };
}

export const MCP_TOOLS: readonly [
  McpTool<AutocompleteAirportNameInput, AutocompleteResponse>,
  McpTool<AirportIataInput, AirportResponse>,
  McpTool<AirportDetailsInput, AirportResponse>,
  McpTool<NearestAirportsInput, AirportResponse>,
  McpTool<CountryAirportListInput, CountryAirportListResponse>,
  McpTool<CountryListInput, CountryListResponse>,
] = [
  createAutocompleteAirportNameTool(),
  createAirportByIataTool(),
  createAirportByNameTool(),
  createNearestAirportsTool(),
  createCountryAirportListTool(),
  createCountryListTool(),
];

export function createMcpTools(options: ClientOptions = {}): McpToolDescriptor[] {
  return [
    toDescriptor(createAutocompleteAirportNameTool(options)),
    toDescriptor(createAirportByIataTool(options)),
    toDescriptor(createAirportByNameTool(options)),
    toDescriptor(createNearestAirportsTool(options)),
    toDescriptor(createCountryAirportListTool(options)),
    toDescriptor(createCountryListTool(options)),
  ];
}

export function findTool(name: string): McpToolDescriptor | undefined {
  return createMcpTools().find((tool) => tool.name === name);
}
