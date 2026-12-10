import { z } from "zod";
import {
  CivicInfoClient,
  type ClientOptions,
  type DivisionSearchResponse,
  type ElectionsQueryResponse,
  type RepresentativeInfoData,
  type RepresentativeInfoResponse,
  type VoterInfoResponse,
} from "./client.js";

const OfficeLevelSchema = z.enum([
  "international",
  "country",
  "administrativeArea1",
  "regional",
  "administrativeArea2",
  "locality",
  "subLocality1",
  "subLocality2",
  "special",
]);

const OfficeRoleSchema = z.enum([
  "headOfState",
  "headOfGovernment",
  "deputyHeadOfGovernment",
  "governmentOfficer",
  "executiveCouncil",
  "legislatorUpperBody",
  "legislatorLowerBody",
  "highestCourtJudge",
  "judge",
  "schoolBoard",
  "specialPurposeOfficer",
  "otherRole",
]);

const CommonShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  accessToken: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key identifying the calling project."),
  oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation and line breaks."),
  quotaUser: z
    .string()
    .max(40)
    .optional()
    .describe("Arbitrary quota identifier for server-side applications, at most 40 characters."),
  uploadProtocol: z.string().optional().describe("Upload protocol for media requests."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media requests."),
};

export const DivisionsSearchInput = z
  .object({
    query: z
      .string()
      .optional()
      .describe(
        "Search query covering any part of an OCD id or a human readable division name; all words are required patterns and most Apache Lucene operators are supported."
      ),
    ...CommonShape,
  })
  .strict();
export type DivisionsSearchInput = z.infer<typeof DivisionsSearchInput>;

export const ElectionsListInput = z
  .object({
    productionDataOnly: z
      .boolean()
      .optional()
      .describe("Whether to include data that has not been allowlisted yet."),
    ...CommonShape,
  })
  .strict();
export type ElectionsListInput = z.infer<typeof ElectionsListInput>;

export const RepresentativesByAddressInput = z
  .object({
    address: z
      .string()
      .optional()
      .describe("The address to look up. May only be specified if ocdId is not given."),
    includeOffices: z
      .boolean()
      .optional()
      .describe(
        "Whether to return information about offices and officials. If false, only the top-level district information is returned."
      ),
    levels: z.array(OfficeLevelSchema).optional().describe("Office levels to filter by."),
    roles: z.array(OfficeRoleSchema).optional().describe("Office roles to filter by."),
    ...CommonShape,
  })
  .strict();
export type RepresentativesByAddressInput = z.infer<typeof RepresentativesByAddressInput>;

export const RepresentativesByDivisionInput = z
  .object({
    ocdId: z
      .string()
      .min(1)
      .describe("The Open Civic Data division identifier of the division to look up."),
    levels: z.array(OfficeLevelSchema).optional().describe("Office levels to filter by."),
    recursive: z
      .boolean()
      .optional()
      .describe("If true, information about all divisions contained in the requested division is included."),
    roles: z.array(OfficeRoleSchema).optional().describe("Office roles to filter by."),
    ...CommonShape,
  })
  .strict();
export type RepresentativesByDivisionInput = z.infer<typeof RepresentativesByDivisionInput>;

export const VoterInfoInput = z
  .object({
    address: z.string().min(1).describe("The registered address of the voter to look up."),
    electionId: z
      .string()
      .optional()
      .describe("The unique id of the election to look up; omit to use the earliest available election."),
    officialOnly: z
      .boolean()
      .optional()
      .describe("If true, only data from official state sources is returned."),
    productionDataOnly: z
      .boolean()
      .optional()
      .describe("Whether to include data that has not been vetted yet."),
    returnAllAvailableData: z
      .boolean()
      .optional()
      .describe("If true, returns partial information instead of an error when the address or election cannot be matched."),
    ...CommonShape,
  })
  .strict();
export type VoterInfoInput = z.infer<typeof VoterInfoInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createDivisionsSearchTool(
  options: ClientOptions = {}
): McpTool<DivisionsSearchInput, DivisionSearchResponse> {
  return {
    name: "civicinfo_divisions_search",
    description:
      "Searches for political divisions by their natural name or Open Civic Data id, returning matching divisions with their ocdId, name and aliases.",
    method: "GET",
    path: "/civicinfo/v2/divisions",
    operationId: "civicinfo.divisions.search",
    inputSchema: DivisionsSearchInput,
    handler: async (input: DivisionsSearchInput): Promise<DivisionSearchResponse> => {
      const parsed = DivisionsSearchInput.parse(input);
      return new CivicInfoClient(options).searchDivisions(parsed);
    },
  };
}

export function createElectionsListTool(
  options: ClientOptions = {}
): McpTool<ElectionsListInput, ElectionsQueryResponse> {
  return {
    name: "civicinfo_elections_list",
    description:
      "Lists the elections available to query, each with its id, name, election day, OCD division id and shape lookup behaviour.",
    method: "GET",
    path: "/civicinfo/v2/elections",
    operationId: "civicinfo.elections.electionQuery",
    inputSchema: ElectionsListInput,
    handler: async (input: ElectionsListInput): Promise<ElectionsQueryResponse> => {
      const parsed = ElectionsListInput.parse(input);
      return new CivicInfoClient(options).listElections(parsed);
    },
  };
}

export function createRepresentativesByAddressTool(
  options: ClientOptions = {}
): McpTool<RepresentativesByAddressInput, RepresentativeInfoResponse> {
  return {
    name: "civicinfo_representatives_by_address",
    description:
      "Looks up political geography and representative information for a single US residential address, optionally filtered by office levels and roles.",
    method: "GET",
    path: "/civicinfo/v2/representatives",
    operationId: "civicinfo.representatives.representativeInfoByAddress",
    inputSchema: RepresentativesByAddressInput,
    handler: async (input: RepresentativesByAddressInput): Promise<RepresentativeInfoResponse> => {
      const parsed = RepresentativesByAddressInput.parse(input);
      return new CivicInfoClient(options).representativeInfoByAddress(parsed);
    },
  };
}

export function createRepresentativesByDivisionTool(
  options: ClientOptions = {}
): McpTool<RepresentativesByDivisionInput, RepresentativeInfoData> {
  return {
    name: "civicinfo_representatives_by_division",
    description:
      "Looks up representative information for a single geographic division identified by an Open Civic Data id, optionally recursing into contained divisions.",
    method: "GET",
    path: "/civicinfo/v2/representatives/{ocdId}",
    operationId: "civicinfo.representatives.representativeInfoByDivision",
    inputSchema: RepresentativesByDivisionInput,
    handler: async (input: RepresentativesByDivisionInput): Promise<RepresentativeInfoData> => {
      const parsed = RepresentativesByDivisionInput.parse(input);
      const { ocdId, ...query } = parsed;
      return new CivicInfoClient(options).representativeInfoByDivision(ocdId, query);
    },
  };
}

export function createVoterInfoTool(
  options: ClientOptions = {}
): McpTool<VoterInfoInput, VoterInfoResponse> {
  return {
    name: "civicinfo_voter_info",
    description:
      "Looks up election information relevant to a voter based on the voter's registered address: polling locations, contests, early vote sites, drop-off locations and election administration bodies.",
    method: "GET",
    path: "/civicinfo/v2/voterinfo",
    operationId: "civicinfo.elections.voterInfoQuery",
    inputSchema: VoterInfoInput,
    handler: async (input: VoterInfoInput): Promise<VoterInfoResponse> => {
      const parsed = VoterInfoInput.parse(input);
      return new CivicInfoClient(options).voterInfoQuery(parsed);
    },
  };
}

export type CivicInfoMcpTool =
  | McpTool<DivisionsSearchInput, DivisionSearchResponse>
  | McpTool<ElectionsListInput, ElectionsQueryResponse>
  | McpTool<RepresentativesByAddressInput, RepresentativeInfoResponse>
  | McpTool<RepresentativesByDivisionInput, RepresentativeInfoData>
  | McpTool<VoterInfoInput, VoterInfoResponse>;

export const MCP_TOOLS: readonly CivicInfoMcpTool[] = [
  createDivisionsSearchTool(),
  createElectionsListTool(),
  createRepresentativesByAddressTool(),
  createRepresentativesByDivisionTool(),
  createVoterInfoTool(),
];

export function findTool(name: string): CivicInfoMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
