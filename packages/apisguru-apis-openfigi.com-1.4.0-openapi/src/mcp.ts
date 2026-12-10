import { z } from "zod";
import {
  OpenFigiClient,
  type BulkMappingJobResult,
  type ClientOptions,
  type MappingValues,
} from "./client.js";

export const NullableNumberInterval = z
  .tuple([z.number().nullable(), z.number().nullable()])
  .nullable()
  .describe("At least one entry should be non-null: [low, high].");

export const NullableDateInterval = z
  .tuple([z.string().nullable(), z.string().nullable()])
  .nullable()
  .describe("At least one entry should be non-null: [start date, end date] in YYYY-MM-DD form.");

export const MappingJobInput = z
  .object({
    idType: z
      .enum([
        "ID_ISIN",
        "ID_BB_UNIQUE",
        "ID_SEDOL",
        "ID_COMMON",
        "ID_WERTPAPIER",
        "ID_CUSIP",
        "ID_BB",
        "ID_ITALY",
        "ID_EXCH_SYMBOL",
        "ID_FULL_EXCHANGE_SYMBOL",
        "COMPOSITE_ID_BB_GLOBAL",
        "ID_BB_GLOBAL_SHARE_CLASS_LEVEL",
        "ID_BB_SEC_NUM_DES",
        "ID_BB_GLOBAL",
        "TICKER",
        "ID_CUSIP_8_CHR",
        "OCC_SYMBOL",
        "UNIQUE_ID_FUT_OPT",
        "OPRA_SYMBOL",
        "TRADING_SYSTEM_IDENTIFIER",
        "ID_CINS",
        "ID_SHORT_CODE",
        "BASE_TICKER",
        "VENDOR_INDEX_CODE",
      ])
      .describe("Type of the third-party identifier supplied in idValue."),
    idValue: z
      .union([z.string(), z.number().int()])
      .describe("Third-party identifier value, for example an ISIN, CUSIP or ticker."),
    currency: z.string().nullable().optional().describe("Currency filter for the security."),
    exchCode: z.string().nullable().optional().describe("Exchange code filter, for example UN."),
    expiration: NullableDateInterval.optional().describe("Expiration date interval for options and warrants."),
    maturity: NullableDateInterval.optional().describe("Maturity date interval for pools."),
    contractSize: NullableNumberInterval.optional().describe("Contract size interval for derivatives."),
    coupon: NullableNumberInterval.optional().describe("Coupon interval for fixed income instruments."),
    includeUnlistedEquities: z
      .boolean()
      .nullable()
      .optional()
      .describe("Include unlisted equities in the result set."),
    marketSecDes: z.string().nullable().optional().describe("Market sector description filter."),
    micCode: z.string().nullable().optional().describe("ISO 10383 MIC code filter."),
    optionType: z.enum(["Put", "Call"]).nullable().optional().describe("Option type filter."),
    securityType: z.string().nullable().optional().describe("Security type filter."),
    securityType2: z.string().nullable().optional().describe("Secondary security type filter."),
    stateCode: z.string().nullable().optional().describe("US state or country code filter."),
    strike: NullableNumberInterval.optional().describe("Strike price interval for options."),
  })
  .strict();

export type MappingJobInput = z.infer<typeof MappingJobInput>;

export const MapIdentifiersInput = z
  .object({
    jobs: z.array(MappingJobInput).min(1).max(100).describe("List of mapping jobs (max 100 per request)."),
  })
  .strict();

export type MapIdentifiersInput = z.infer<typeof MapIdentifiersInput>;

export const GetMappingValuesInput = z
  .object({
    key: z
      .enum([
        "idType",
        "exchCode",
        "micCode",
        "currency",
        "marketSecDes",
        "securityType",
        "securityType2",
      ])
      .describe("MappingJob field whose enum-like values should be listed."),
  })
  .strict();

export type GetMappingValuesInput = z.infer<typeof GetMappingValuesInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createMapIdentifiersTool(
  options: ClientOptions = {}
): McpTool<MapIdentifiersInput, BulkMappingJobResult> {
  return {
    name: "map_identifiers",
    description:
      "Map third-party identifiers such as ISIN, CUSIP, SEDOL or ticker to FIGIs with associated metadata.",
    method: "POST",
    path: "/mapping",
    operationId: "mapIdentifiers",
    inputSchema: MapIdentifiersInput,
    handler: async (input: MapIdentifiersInput): Promise<BulkMappingJobResult> => {
      const parsed = MapIdentifiersInput.parse(input);
      const client = new OpenFigiClient(options);
      return client.mapIdentifiers(parsed.jobs);
    },
  };
}

export function createGetMappingValuesTool(
  options: ClientOptions = {}
): McpTool<GetMappingValuesInput, MappingValues> {
  return {
    name: "get_mapping_values",
    description:
      "List the enum-like values accepted for a MappingJob field such as idType, currency or securityType.",
    method: "GET",
    path: "/mapping/values/{key}",
    operationId: "getMappingValues",
    inputSchema: GetMappingValuesInput,
    handler: async (input: GetMappingValuesInput): Promise<MappingValues> => {
      const parsed = GetMappingValuesInput.parse(input);
      const client = new OpenFigiClient(options);
      return client.getMappingValues(parsed.key);
    },
  };
}

export type McpToolEntry =
  | McpTool<MapIdentifiersInput, BulkMappingJobResult>
  | McpTool<GetMappingValuesInput, MappingValues>;

export const MCP_TOOLS: readonly McpToolEntry[] = [
  createMapIdentifiersTool(),
  createGetMappingValuesTool(),
];

export function findTool(name: string): McpToolEntry | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
