import { z } from "zod";
import {
  ZipCodeClient,
  type ClientOptions,
  type DistanceResponse,
  type MsaGroupListResponse,
  type MsaGroupResponse,
  type RadiusResponse,
  type ZipCodeListResponse,
  type ZipCodeResponse,
} from "./client.js";

const subscriptionKeyField = z
  .string()
  .min(1)
  .optional()
  .describe("Metadapi subscription key sent as the Ocp-Apim-Subscription-Key header.");

export const ValidateLicenseKeyInput = z
  .object({
    subscriptionKey: subscriptionKeyField,
  })
  .strict();

export const GetDistanceInput = z
  .object({
    subscriptionKey: subscriptionKeyField,
    zipCode1: z.string().min(1).describe("First 5 digit US zip code."),
    zipCode2: z.string().min(1).describe("Second 5 digit US zip code."),
  })
  .strict();

export const ListMsaGroupsInput = z
  .object({
    subscriptionKey: subscriptionKeyField,
    limit: z.number().int().min(1).max(50).describe("Number of records to return in each page. Max value: 50."),
    offset: z.number().int().min(0).describe("Position in the dataset to start retrieval of records."),
    stateCode: z.string().length(2).optional().describe("Two character state code filter, for example CA."),
  })
  .strict();

export const GetMsaGroupInput = z
  .object({
    subscriptionKey: subscriptionKeyField,
    msaCode: z.string().min(5).max(5).describe("5 digit MSA (Metropolitan Statistical Area) code."),
  })
  .strict();

export const GetRadiusInput = z
  .object({
    subscriptionKey: subscriptionKeyField,
    zipCode: z.string().length(5).describe("5 digit US zip code used as the radius center."),
    radius: z.number().int().min(1).describe("Radius distance. Max 322 km or 200 mi."),
    uom: z.enum(["mi", "km"]).describe("Unit of measure for the radius."),
  })
  .strict();

export const ListZipCodesInput = z
  .object({
    subscriptionKey: subscriptionKeyField,
    offset: z.number().int().min(0).optional().describe("Offset in the dataset to start retrieval of records."),
    limit: z.number().min(1).max(50).optional().describe("Number of records to return in each page."),
    zipcode: z.string().min(1).optional().describe("5 digit zip code, multiple values separated by comma."),
    uspsMainCityKey: z.string().min(1).optional().describe("USPS city key identifier for the main city."),
    zipClassificationCode: z.string().length(1).optional().describe("USPS zip classification code."),
    uspsFacilityCode: z.string().min(1).optional().describe("USPS facility code."),
    uspsDeliveryCode: z.string().min(1).optional().describe("USPS delivery code."),
    uspsCarrierRouteSortCode: z.string().min(1).optional().describe("USPS carrier route sort code."),
    uniqueZipNameInd: z.boolean().optional().describe("Unique zip name indicator."),
    uspsFinanceNumber: z.string().min(1).optional().describe("USPS finance number."),
    stateCode: z.string().length(2).optional().describe("Two character state code filter, for example CA."),
    stateFipsCode: z.string().min(1).optional().describe("State FIPS code, for example 06."),
    countyFipsCode: z.string().min(1).optional().describe("County FIPS code, for example 037."),
    divisionCode: z.string().min(1).optional().describe("Census division code."),
    regionCode: z.string().min(1).optional().describe("Census region code."),
    msaCode: z.string().min(1).optional().describe("MSA code filter."),
  })
  .strict();

export const GetZipCodeInput = z
  .object({
    subscriptionKey: subscriptionKeyField,
    zipcode: z.string().min(1).describe("5 digit US zip code."),
  })
  .strict();

export type ValidateLicenseKeyInput = z.infer<typeof ValidateLicenseKeyInput>;
export type GetDistanceInput = z.infer<typeof GetDistanceInput>;
export type ListMsaGroupsInput = z.infer<typeof ListMsaGroupsInput>;
export type GetMsaGroupInput = z.infer<typeof GetMsaGroupInput>;
export type GetRadiusInput = z.infer<typeof GetRadiusInput>;
export type ListZipCodesInput = z.infer<typeof ListZipCodesInput>;
export type GetZipCodeInput = z.infer<typeof GetZipCodeInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

type Tool = McpTool<unknown, unknown>;

function clientFor(options: ClientOptions, subscriptionKey: string | undefined): ZipCodeClient {
  return new ZipCodeClient({ ...options, subscriptionKey: subscriptionKey ?? options.subscriptionKey });
}

export function createValidateLicenseKeyTool(
  options: ClientOptions = {}
): McpTool<ValidateLicenseKeyInput, void> {
  return {
    name: "validate_license_key",
    description: "Validate the Metadapi subscription/license key. Returns no content on success.",
    method: "GET",
    path: "/zipc/v1",
    operationId: "get-zipc-v1",
    inputSchema: ValidateLicenseKeyInput,
    handler: async (input: ValidateLicenseKeyInput): Promise<void> => {
      const parsed = ValidateLicenseKeyInput.parse(input);
      await clientFor(options, parsed.subscriptionKey).validateLicenseKey();
    },
  };
}

export function createGetDistanceTool(options: ClientOptions = {}): McpTool<GetDistanceInput, DistanceResponse> {
  return {
    name: "get_distance",
    description: "Compute the distance in miles and kilometers between two US zip codes.",
    method: "GET",
    path: "/zipc/v1/distance",
    operationId: "get-distance",
    inputSchema: GetDistanceInput,
    handler: async (input: GetDistanceInput): Promise<DistanceResponse> => {
      const parsed = GetDistanceInput.parse(input);
      return clientFor(options, parsed.subscriptionKey).getDistance(parsed);
    },
  };
}

export function createListMsaGroupsTool(
  options: ClientOptions = {}
): McpTool<ListMsaGroupsInput, MsaGroupListResponse> {
  return {
    name: "list_msa_groups",
    description:
      "List Metropolitan and Micropolitan Statistical Areas with their states and counties, paginated.",
    method: "GET",
    path: "/zipc/v1/msagroups",
    operationId: "get-msagroups",
    inputSchema: ListMsaGroupsInput,
    handler: async (input: ListMsaGroupsInput): Promise<MsaGroupListResponse> => {
      const parsed = ListMsaGroupsInput.parse(input);
      return clientFor(options, parsed.subscriptionKey).listMsaGroups(parsed);
    },
  };
}

export function createGetMsaGroupTool(options: ClientOptions = {}): McpTool<GetMsaGroupInput, MsaGroupResponse> {
  return {
    name: "get_msa_group",
    description: "Get details for a single 5 digit MSA code, including states and counties.",
    method: "GET",
    path: "/zipc/v1/msagroups/{msaCode}",
    operationId: "get-msagroups-msacode",
    inputSchema: GetMsaGroupInput,
    handler: async (input: GetMsaGroupInput): Promise<MsaGroupResponse> => {
      const parsed = GetMsaGroupInput.parse(input);
      return clientFor(options, parsed.subscriptionKey).getMsaGroup(parsed.msaCode);
    },
  };
}

export function createGetRadiusTool(options: ClientOptions = {}): McpTool<GetRadiusInput, RadiusResponse> {
  return {
    name: "get_radius",
    description: "List zip codes inside a radius of a center zip code, sorted by distance.",
    method: "GET",
    path: "/zipc/v1/radius",
    operationId: "get-radius",
    inputSchema: GetRadiusInput,
    handler: async (input: GetRadiusInput): Promise<RadiusResponse> => {
      const parsed = GetRadiusInput.parse(input);
      return clientFor(options, parsed.subscriptionKey).getRadius(parsed);
    },
  };
}

export function createListZipCodesTool(
  options: ClientOptions = {}
): McpTool<ListZipCodesInput, ZipCodeListResponse> {
  return {
    name: "list_zip_codes",
    description: "List US zip codes with optional filters such as state, county, MSA and classification codes.",
    method: "GET",
    path: "/zipc/v1/zipcodes",
    operationId: "get-zipcodes",
    inputSchema: ListZipCodesInput,
    handler: async (input: ListZipCodesInput): Promise<ZipCodeListResponse> => {
      const parsed = ListZipCodesInput.parse(input);
      return clientFor(options, parsed.subscriptionKey).listZipCodes(parsed);
    },
  };
}

export function createGetZipCodeTool(options: ClientOptions = {}): McpTool<GetZipCodeInput, ZipCodeResponse> {
  return {
    name: "get_zip_code",
    description: "Get full details for a single US zip code including city aliases and population statistics.",
    method: "GET",
    path: "/zipc/v1/zipcodes/{zipcode}",
    operationId: "get-zipcode",
    inputSchema: GetZipCodeInput,
    handler: async (input: GetZipCodeInput): Promise<ZipCodeResponse> => {
      const parsed = GetZipCodeInput.parse(input);
      return clientFor(options, parsed.subscriptionKey).getZipCode(parsed.zipcode);
    },
  };
}

export function createTools(options: ClientOptions = {}): Tool[] {
  return [
    createValidateLicenseKeyTool(options) as Tool,
    createGetDistanceTool(options) as Tool,
    createListMsaGroupsTool(options) as Tool,
    createGetMsaGroupTool(options) as Tool,
    createGetRadiusTool(options) as Tool,
    createListZipCodesTool(options) as Tool,
    createGetZipCodeTool(options) as Tool,
  ];
}

export const MCP_TOOLS: readonly Tool[] = createTools();

export function findTool(name: string): Tool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
