import { z } from "zod";
import { AtmLocatorClient, type AtmResponse, type ClientOptions } from "./client.js";

const COORDINATE_PATTERN = /^-?\d{1,3}(\.\d+)?$/;

const countrySchema = z
  .string()
  .min(1)
  .describe('ISO country code, e.g. "GB".');

export const GetAtmsInput = z.object({}).strict();
export type GetAtmsInput = z.infer<typeof GetAtmsInput>;

export const GetAtmsByCountryInput = z
  .object({
    country: countrySchema,
  })
  .strict();
export type GetAtmsByCountryInput = z.infer<typeof GetAtmsByCountryInput>;

export const GetAtmsByCountryAndTownInput = z
  .object({
    country: countrySchema,
    town: z.string().min(1).describe("Town name, not case sensitive."),
  })
  .strict();
export type GetAtmsByCountryAndTownInput = z.infer<typeof GetAtmsByCountryAndTownInput>;

export const GetAtmsByGeoLocationInput = z
  .object({
    latitude: z
      .string()
      .regex(COORDINATE_PATTERN)
      .describe('Positive or negative decimal value in degrees, e.g. "51.50551621597067".'),
    longitude: z
      .string()
      .regex(COORDINATE_PATTERN)
      .describe('Positive or negative decimal value in degrees, e.g. "-0.0180120225995".'),
    radius: z.number().int().min(1).max(10).describe("Number of miles (1 to 10) as an integer. Default = 1."),
  })
  .strict();
export type GetAtmsByGeoLocationInput = z.infer<typeof GetAtmsByGeoLocationInput>;

export const GetAtmsByPostcodeInput = z
  .object({
    postcode: z
      .string()
      .min(1)
      .describe('Letters and numerals only, no spaces or special characters, e.g. "SW1A1AA".'),
  })
  .strict();
export type GetAtmsByPostcodeInput = z.infer<typeof GetAtmsByPostcodeInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export interface AnyMcpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  handler(input: unknown): Promise<AtmResponse>;
}

export function createGetAtmsTool(options: ClientOptions = {}): McpTool<GetAtmsInput, AtmResponse> {
  return {
    name: "get_atms",
    description: "Returns data about every HSBC ATM, prepared to the Open Banking standards (data dictionary 2.2).",
    method: "GET",
    path: "/open-banking/v2.2/atms",
    operationId: "get_atms",
    inputSchema: GetAtmsInput,
    handler: async (input: GetAtmsInput): Promise<AtmResponse> => {
      GetAtmsInput.parse(input);
      return new AtmLocatorClient(options).getAtms();
    },
  };
}

export function createGetAtmsByCountryTool(options: ClientOptions = {}): McpTool<GetAtmsByCountryInput, AtmResponse> {
  return {
    name: "get_atms_by_country",
    description: "Returns data about every HSBC ATM in the specified ISO country code.",
    method: "GET",
    path: "/x-open-banking/v2.2/atms/country/{country}",
    operationId: "get_atms_by_country",
    inputSchema: GetAtmsByCountryInput,
    handler: async (input: GetAtmsByCountryInput): Promise<AtmResponse> => {
      const parsed = GetAtmsByCountryInput.parse(input);
      return new AtmLocatorClient(options).getAtmsByCountry(parsed.country);
    },
  };
}

export function createGetAtmsByCountryAndTownTool(
  options: ClientOptions = {}
): McpTool<GetAtmsByCountryAndTownInput, AtmResponse> {
  return {
    name: "get_atms_by_country_and_town",
    description: "Returns data about every HSBC ATM in the specified town of an ISO country code.",
    method: "GET",
    path: "/x-open-banking/v2.2/atms/country/{country}/town/{town}",
    operationId: "get_atms_by_country_and_town",
    inputSchema: GetAtmsByCountryAndTownInput,
    handler: async (input: GetAtmsByCountryAndTownInput): Promise<AtmResponse> => {
      const parsed = GetAtmsByCountryAndTownInput.parse(input);
      return new AtmLocatorClient(options).getAtmsByCountryAndTown(parsed.country, parsed.town);
    },
  };
}

export function createGetAtmsByGeoLocationTool(
  options: ClientOptions = {}
): McpTool<GetAtmsByGeoLocationInput, AtmResponse> {
  return {
    name: "get_atms_by_geo_location",
    description: "Returns data about every HSBC ATM within a radius in miles of a latitude/longitude coordinate.",
    method: "GET",
    path: "/x-open-banking/v2.2/atms/geo-location/lat/{latitude}/long/{longitude}",
    operationId: "get_atms_by_geo_location",
    inputSchema: GetAtmsByGeoLocationInput,
    handler: async (input: GetAtmsByGeoLocationInput): Promise<AtmResponse> => {
      const parsed = GetAtmsByGeoLocationInput.parse(input);
      return new AtmLocatorClient(options).getAtmsByGeoLocation(parsed);
    },
  };
}

export function createGetAtmsByPostcodeTool(
  options: ClientOptions = {}
): McpTool<GetAtmsByPostcodeInput, AtmResponse> {
  return {
    name: "get_atms_by_postcode",
    description: "Returns data about every HSBC ATM within a 5 mile radius of the specified postcode.",
    method: "GET",
    path: "/x-open-banking/v2.2/atms/postcode/{postcode}",
    operationId: "get_atms_by_postcode",
    inputSchema: GetAtmsByPostcodeInput,
    handler: async (input: GetAtmsByPostcodeInput): Promise<AtmResponse> => {
      const parsed = GetAtmsByPostcodeInput.parse(input);
      return new AtmLocatorClient(options).getAtmsByPostcode(parsed.postcode);
    },
  };
}

export const MCP_TOOLS: readonly AnyMcpTool[] = [
  createGetAtmsTool(),
  createGetAtmsByCountryTool(),
  createGetAtmsByCountryAndTownTool(),
  createGetAtmsByGeoLocationTool(),
  createGetAtmsByPostcodeTool(),
];

export function findTool(name: string): AnyMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
