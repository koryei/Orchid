import { z } from "zod";
import {
  TaxratesClient,
  type AllRatesParams,
  type ClientOptions,
  type CountryCodeParams,
  type CountryTaxRates,
  type IpAddressParams,
  type LocationTaxRates,
  type RatePage,
} from "./client.js";

export const TaxRatesByCountryCodeInput = z
  .object({
    domain: z.string().min(1).optional().describe("API domain, normally api.taxrates.io."),
    countryCode: z
      .string()
      .min(2)
      .max(2)
      .describe("Two letter ISO 3166-1 alpha-2 country code, for example US or IE."),
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("Tax type filter: standard, reduced, second reduced, third reduced or super reduced."),
    zip: z
      .string()
      .min(1)
      .optional()
      .describe("Zip code, required for United States results when a state is selected on the dashboard."),
    productCodes: z
      .array(z.string().min(1))
      .optional()
      .describe("One or more product codes such as C010, C011 or C018."),
    province: z.string().min(1).optional().describe("Province code, used for Canada."),
    date: z.string().min(1).optional().describe("Rate date in ISO form, for example 2020-09-02."),
  })
  .strict();

export const TaxRatesByIpAddressInput = z
  .object({
    domain: z.string().min(1).optional().describe("API domain, normally api.taxrates.io."),
    ip: z.string().min(1).optional().describe("IPv4 or IPv6 address. Defaults to the caller's own address."),
    filter: z.string().min(1).optional().describe("Tax type filter for US sales tax."),
    zip: z.string().min(1).optional().describe("Zip code, required for US sales tax."),
    productCode: z.string().min(1).optional().describe("Product code filter, for example C010."),
  })
  .strict();

export const AllTaxRatesInput = z
  .object({
    domain: z.string().min(1).optional().describe("API domain, normally api.taxrates.io."),
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("Tax type filter: standard, CombinedRate, CountyRate, CityRate, SPDRate or MTARate."),
    cursor: z
      .string()
      .min(1)
      .optional()
      .describe("Pagination cursor, taken from the X-Cursor-Next response header. Defaults to 0."),
    productCode: z.string().min(1).optional().describe("Product code filter, for example C012."),
  })
  .strict();

export type TaxRatesByCountryCodeInput = z.infer<typeof TaxRatesByCountryCodeInput>;
export type TaxRatesByIpAddressInput = z.infer<typeof TaxRatesByIpAddressInput>;
export type AllTaxRatesInput = z.infer<typeof AllTaxRatesInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export type TaxratesTool =
  | McpTool<TaxRatesByCountryCodeInput, CountryTaxRates>
  | McpTool<TaxRatesByIpAddressInput, CountryTaxRates[]>
  | McpTool<AllTaxRatesInput, RatePage<LocationTaxRates[]>>;

export function createTaxRatesByCountryCodeTool(
  options: ClientOptions = {}
): McpTool<TaxRatesByCountryCodeInput, CountryTaxRates> {
  return {
    name: "tax_rates_by_country_code",
    description:
      "Look up every monitored tax rate (VAT, GST or US sales tax) for a country from its two letter ISO country code.",
    method: "GET",
    path: "/v1/tax/countrycode",
    operationId: "taxRatesByCountryCode",
    inputSchema: TaxRatesByCountryCodeInput,
    handler: async (input: TaxRatesByCountryCodeInput): Promise<CountryTaxRates> => {
      const parsed = TaxRatesByCountryCodeInput.parse(input);
      const params: CountryCodeParams = parsed;
      return new TaxratesClient(options).taxRatesByCountryCode(params);
    },
  };
}

export function createTaxRatesByIpAddressTool(
  options: ClientOptions = {}
): McpTool<TaxRatesByIpAddressInput, CountryTaxRates[]> {
  return {
    name: "tax_rates_by_ip_address",
    description:
      "Resolve the country behind an IP address (or the caller's own address) and return its VAT, GST and sales tax rates.",
    method: "GET",
    path: "/v1/tax/ip",
    operationId: "taxRatesByIpAddress",
    inputSchema: TaxRatesByIpAddressInput,
    handler: async (input: TaxRatesByIpAddressInput): Promise<CountryTaxRates[]> => {
      const parsed = TaxRatesByIpAddressInput.parse(input);
      const params: IpAddressParams = parsed;
      return new TaxratesClient(options).taxRatesByIpAddress(params);
    },
  };
}

export function createAllTaxRatesTool(
  options: ClientOptions = {}
): McpTool<AllTaxRatesInput, RatePage<LocationTaxRates[]>> {
  return {
    name: "all_tax_rates",
    description:
      "List every tax rate configured on the account with its location, state, zip and product codes, plus the next pagination cursor.",
    method: "GET",
    path: "/v3/tax/rates",
    operationId: "allTaxRates",
    inputSchema: AllTaxRatesInput,
    handler: async (input: AllTaxRatesInput): Promise<RatePage<LocationTaxRates[]>> => {
      const parsed = AllTaxRatesInput.parse(input);
      const params: AllRatesParams = parsed;
      return new TaxratesClient(options).allTaxRatesPage(params);
    },
  };
}

export const MCP_TOOLS: readonly TaxratesTool[] = [
  createTaxRatesByCountryCodeTool(),
  createTaxRatesByIpAddressTool(),
  createAllTaxRatesTool(),
];

export function findTool(name: string): TaxratesTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
