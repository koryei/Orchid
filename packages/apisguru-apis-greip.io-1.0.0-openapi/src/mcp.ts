import { z } from "zod";
import { GreipClient, type ClientOptions, type GreipResult } from "./client.js";

const formatField = z
  .enum(["JSON", "XML", "CSV", "Newline"])
  .optional()
  .describe("Response format. JSON is the default.");

const langField = z
  .string()
  .min(1)
  .optional()
  .describe("Two letter language code used to localise the response, for example AR, RU, ES, DE, FR, JA, ZH, EN.");

const paramsField = z
  .string()
  .min(1)
  .optional()
  .describe("Comma separated response modules to include, for example security,timezone,currency,device.");

export const AsnLookupInput = z
  .object({
    key: z.string().min(1).describe("Greip API key."),
    asn: z.string().min(1).describe("The AS Number to look up, for example 15169."),
    isList: z.enum(["yes", "no"]).optional().describe("Set to yes to list IPv4 and IPv6 routes."),
    format: formatField,
  })
  .strict();
export type AsnLookupInput = z.infer<typeof AsnLookupInput>;

export const BinLookupInput = z
  .object({
    key: z.string().min(1).describe("Greip API key."),
    bin: z.string().min(1).describe("The BIN/IIN number to validate, for example 489022."),
    format: formatField,
  })
  .strict();
export type BinLookupInput = z.infer<typeof BinLookupInput>;

export const BulkLookupInput = z
  .object({
    key: z.string().min(1).describe("Greip API key."),
    ips: z.string().min(1).describe("Comma separated list of IP addresses, for example 1.1.1.1,2.2.2.2."),
    params: paramsField,
    lang: langField,
    format: formatField,
  })
  .strict();
export type BulkLookupInput = z.infer<typeof BulkLookupInput>;

export const CountryInput = z
  .object({
    key: z.string().min(1).describe("Greip API key."),
    CountryCode: z.string().min(1).describe("ISO country code of the country to fetch, for example PS."),
    params: paramsField,
    lang: langField,
    format: formatField,
  })
  .strict();
export type CountryInput = z.infer<typeof CountryInput>;

export const GeoIpInput = z
  .object({
    key: z.string().min(1).describe("Greip API key."),
    params: paramsField,
    lang: langField,
    format: formatField,
  })
  .strict();
export type GeoIpInput = z.infer<typeof GeoIpInput>;

export const IpLookupInput = z
  .object({
    key: z.string().min(1).describe("Greip API key."),
    ip: z.string().min(1).describe("IP address to look up, for example 1.1.1.1."),
    params: paramsField,
    lang: langField,
    format: formatField,
  })
  .strict();
export type IpLookupInput = z.infer<typeof IpLookupInput>;

export const BadWordsInput = z
  .object({
    key: z.string().min(1).describe("Greip API key."),
    text: z.string().min(1).describe("Text to check for profanity."),
    listBadWords: z.enum(["yes", "no"]).optional().describe("Set to yes to return the bad words as an array."),
    scoreOnly: z.enum(["yes", "no"]).optional().describe("Set to yes to return only the safety score."),
    format: formatField,
  })
  .strict();
export type BadWordsInput = z.infer<typeof BadWordsInput>;

export const ValidateEmailInput = z
  .object({
    key: z.string().min(1).describe("Greip API key."),
    email: z.string().min(1).describe("Email address to validate."),
    format: formatField,
  })
  .strict();
export type ValidateEmailInput = z.infer<typeof ValidateEmailInput>;

export const ValidatePhoneInput = z
  .object({
    key: z.string().min(1).describe("Greip API key."),
    phone: z.string().min(1).describe("Phone number to validate."),
    countryCode: z.string().min(1).describe("ISO 3166-1 alpha-2 country code of the phone number, for example US."),
    format: formatField,
  })
  .strict();
export type ValidatePhoneInput = z.infer<typeof ValidatePhoneInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: unknown) => Promise<GreipResult>;
}

interface ToolMeta<TInput> {
  name: string;
  description: string;
  operationId: string;
  path: string;
  schema: z.ZodType<TInput>;
}

function makeTool<TInput>(
  meta: ToolMeta<TInput>,
  run: (client: GreipClient, input: TInput) => Promise<GreipResult>,
  options: ClientOptions
): McpTool<TInput> {
  return {
    name: meta.name,
    description: meta.description,
    method: "GET",
    path: meta.path,
    operationId: meta.operationId,
    inputSchema: meta.schema,
    handler: async (input: unknown): Promise<GreipResult> => {
      const parsed = meta.schema.parse(input);
      return run(new GreipClient(options), parsed);
    },
  };
}

export function createAsnLookupTool(options: ClientOptions = {}): McpTool<AsnLookupInput> {
  return makeTool(
    {
      name: "asn_lookup",
      description: "Look up an AS Number and return its type, organisation details and routes.",
      operationId: "getAsnLookup",
      path: "/ASNLookup",
      schema: AsnLookupInput,
    },
    (client, input) => client.asnLookup(input),
    options
  );
}

export function createBinLookupTool(options: ClientOptions = {}): McpTool<BinLookupInput> {
  return makeTool(
    {
      name: "bin_lookup",
      description: "Validate a BIN/IIN number and return the related bank, brand, type, scheme and country.",
      operationId: "getBinLookup",
      path: "/BINLookup",
      schema: BinLookupInput,
    },
    (client, input) => client.binLookup(input),
    options
  );
}

export function createBulkLookupTool(options: ClientOptions = {}): McpTool<BulkLookupInput> {
  return makeTool(
    {
      name: "bulk_lookup",
      description: "Return the geolocation data of multiple IP addresses in a single request.",
      operationId: "getBulkLookup",
      path: "/BulkLookup",
      schema: BulkLookupInput,
    },
    (client, input) => client.bulkLookup(input),
    options
  );
}

export function createCountryTool(options: ClientOptions = {}): McpTool<CountryInput> {
  return makeTool(
    {
      name: "country_lookup",
      description: "Return the information of a specific country such as language, flag, currency and timezone.",
      operationId: "getCountry",
      path: "/Country",
      schema: CountryInput,
    },
    (client, input) => client.country(input),
    options
  );
}

export function createGeoIpTool(options: ClientOptions = {}): McpTool<GeoIpInput> {
  return makeTool(
    {
      name: "geo_ip",
      description: "Return the geolocation data of the visitor making the request.",
      operationId: "getGeoIp",
      path: "/GeoIP",
      schema: GeoIpInput,
    },
    (client, input) => client.geoIp(input),
    options
  );
}

export function createIpLookupTool(options: ClientOptions = {}): McpTool<IpLookupInput> {
  return makeTool(
    {
      name: "ip_lookup",
      description: "Return the geolocation data of a specific IP address.",
      operationId: "getIpLookup",
      path: "/IPLookup",
      schema: IpLookupInput,
    },
    (client, input) => client.ipLookup(input),
    options
  );
}

export function createBadWordsTool(options: ClientOptions = {}): McpTool<BadWordsInput> {
  return makeTool(
    {
      name: "bad_words",
      description: "Detect whether user input contains profanity and return the safety score.",
      operationId: "getBadWords",
      path: "/badWords",
      schema: BadWordsInput,
    },
    (client, input) => client.badWords(input),
    options
  );
}

export function createValidateEmailTool(options: ClientOptions = {}): McpTool<ValidateEmailInput> {
  return makeTool(
    {
      name: "validate_email",
      description: "Validate an email address as an extra layer of a signup or checkout flow.",
      operationId: "getValidateEmail",
      path: "/validateEmail",
      schema: ValidateEmailInput,
    },
    (client, input) => client.validateEmail(input),
    options
  );
}

export function createValidatePhoneTool(options: ClientOptions = {}): McpTool<ValidatePhoneInput> {
  return makeTool(
    {
      name: "validate_phone",
      description: "Validate a phone number against the ISO country code it belongs to.",
      operationId: "getValidatePhone",
      path: "/validatePhone",
      schema: ValidatePhoneInput,
    },
    (client, input) => client.validatePhone(input),
    options
  );
}

export const MCP_TOOLS: readonly McpTool<unknown>[] = [
  createAsnLookupTool(),
  createBinLookupTool(),
  createBulkLookupTool(),
  createCountryTool(),
  createGeoIpTool(),
  createIpLookupTool(),
  createBadWordsTool(),
  createValidateEmailTool(),
  createValidatePhoneTool(),
];

export function findTool(name: string): McpTool<unknown> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
