import { z } from "zod";
import {
  API_KEY_PARAM,
  OrgHunterClient,
  type ApiResponse,
  type ClientOptions,
  type RequestParams,
} from "./client.js";

const ApiKeyField = z
  .string()
  .min(1)
  .describe(`OrgHunter API access key, sent as the "${API_KEY_PARAM}" query parameter.`);

const EinField = z
  .string()
  .min(1)
  .optional()
  .describe("Employer Identification Number (EIN) of the organization.");

const CharitySearchFields = {
  ein: EinField,
  searchTerm: z
    .string()
    .min(1)
    .optional()
    .describe("Charity name or keyword, for example 'humane society' or 'cancer'."),
  city: z.string().min(1).optional().describe("City name, for example Miami."),
  state: z.string().min(1).optional().describe("Two letter state abbreviation."),
  zipCode: z.string().min(1).optional().describe("Five digit zipcode value."),
  category: z.string().min(1).optional().describe("Category value returned by the categories endpoint."),
  eligible: z
    .string()
    .min(1)
    .optional()
    .describe("eligible=1 returns only organizations that are tax deductible and in good standing with the IRS."),
  start: z.string().min(1).optional().describe("Record set start position."),
  rows: z.string().min(1).optional().describe("Records per page. Default value is 20."),
};

export const CategoriesInput = z.object({ apiKey: ApiKeyField }).strict();
export const CharityBasicInput = z.object({ apiKey: ApiKeyField, ein: EinField }).strict();
export const CharityFinancialInput = z.object({ apiKey: ApiKeyField, ein: EinField }).strict();
export const CharityGeoLocationInput = z.object({ apiKey: ApiKeyField, ein: EinField }).strict();
export const CharityPremiumInput = z.object({ apiKey: ApiKeyField, ein: EinField }).strict();
export const CharitySearchInput = z.object({ apiKey: ApiKeyField, ...CharitySearchFields }).strict();

export type CategoriesInput = z.infer<typeof CategoriesInput>;
export type CharityBasicInput = z.infer<typeof CharityBasicInput>;
export type CharityFinancialInput = z.infer<typeof CharityFinancialInput>;
export type CharityGeoLocationInput = z.infer<typeof CharityGeoLocationInput>;
export type CharityPremiumInput = z.infer<typeof CharityPremiumInput>;
export type CharitySearchInput = z.infer<typeof CharitySearchInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<ApiResponse>;
}

function defineTool<TInput extends RequestParams>(
  options: ClientOptions,
  meta: {
    name: string;
    description: string;
    operationId: string;
    path: string;
    schema: z.ZodType<TInput>;
    invoke: (client: OrgHunterClient, input: TInput) => Promise<ApiResponse>;
  }
): McpTool<TInput> {
  return {
    name: meta.name,
    description: meta.description,
    method: "POST",
    path: meta.path,
    operationId: meta.operationId,
    inputSchema: meta.schema,
    handler: async (input: TInput): Promise<ApiResponse> => {
      const parsed = meta.schema.parse(input);
      const client = new OrgHunterClient(options);
      return meta.invoke(client, parsed);
    },
  };
}

export function createCategoriesTool(options: ClientOptions = {}): McpTool<CategoriesInput> {
  return defineTool<CategoriesInput>(options, {
    name: "get_categories",
    description: "List the charity categories that can be used to filter charity searches.",
    operationId: "getCategories",
    path: "/v1/categories",
    schema: CategoriesInput,
    invoke: (client, input) => client.getCategories(input),
  });
}

export function createCharityBasicTool(options: ClientOptions = {}): McpTool<CharityBasicInput> {
  return defineTool<CharityBasicInput>(options, {
    name: "get_charity_basic",
    description: "Fetch the basic IRS profile of a charity by Employer Identification Number.",
    operationId: "getCharityBasic",
    path: "/v1/charitybasic",
    schema: CharityBasicInput,
    invoke: (client, input) => client.getCharityBasic(input),
  });
}

export function createCharityFinancialTool(options: ClientOptions = {}): McpTool<CharityFinancialInput> {
  return defineTool<CharityFinancialInput>(options, {
    name: "get_charity_financial",
    description: "Fetch the financial statements and revenue figures reported by a charity.",
    operationId: "getCharityFinancial",
    path: "/v1/charityfinancial",
    schema: CharityFinancialInput,
    invoke: (client, input) => client.getCharityFinancial(input),
  });
}

export function createCharityGeoLocationTool(options: ClientOptions = {}): McpTool<CharityGeoLocationInput> {
  return defineTool<CharityGeoLocationInput>(options, {
    name: "get_charity_geolocation",
    description: "Fetch the address and geographic location details of a charity.",
    operationId: "getCharityGeoLocation",
    path: "/v1/charitygeolocation",
    schema: CharityGeoLocationInput,
    invoke: (client, input) => client.getCharityGeoLocation(input),
  });
}

export function createCharityPremiumTool(options: ClientOptions = {}): McpTool<CharityPremiumInput> {
  return defineTool<CharityPremiumInput>(options, {
    name: "get_charity_premium",
    description: "Fetch the premium charity dossier including classification and filing history.",
    operationId: "getCharityPremium",
    path: "/v1/charitypremium",
    schema: CharityPremiumInput,
    invoke: (client, input) => client.getCharityPremium(input),
  });
}

export function createCharitySearchTool(options: ClientOptions = {}): McpTool<CharitySearchInput> {
  return defineTool<CharitySearchInput>(options, {
    name: "get_charity_search",
    description:
      "Search charities by name, city, state, zipcode, category or tax-deductible eligibility with paging.",
    operationId: "getCharitySearch",
    path: "/v1/charitysearch",
    schema: CharitySearchInput,
    invoke: (client, input) => client.getCharitySearch(input),
  });
}

export const MCP_TOOLS: readonly McpTool<RequestParams>[] = [
  createCategoriesTool(),
  createCharityBasicTool(),
  createCharityFinancialTool(),
  createCharityGeoLocationTool(),
  createCharityPremiumTool(),
  createCharitySearchTool(),
] as readonly McpTool<RequestParams>[];

export function findTool(name: string): McpTool<RequestParams> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
