import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type APIDistrict,
  type APIDistrictList,
  type APIDistrictListRank,
  type APISchool10Full,
  type APISchoolList,
  type APISchoolListRank,
  type ClientOptions,
  type DistrictsGetAllDistrictsParams,
  type RankingsGetRankDistrictParams,
  type RankingsGetRankParams,
  type SchoolsGetAllSchoolsParams,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the SchoolDigger API V1. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-schooldigger.com-v1-swagger";
const SERVER_VERSION = "0.0.1";

const credentials = {
  appID: z.string().min(1).optional().describe("Your API app id (overrides the client default)"),
  appKey: z.string().min(1).optional().describe("Your API app key (overrides the client default)"),
};

const paging = {
  page: z.number().int().min(1).optional().describe("Page number to retrieve (default 1)"),
  perPage: z.number().int().min(1).max(50).optional().describe("Records per page (50 max, default 10)"),
};

const stateCode = z.string().min(2).max(2).describe("Two character state code, e.g. CA");

const districtsListSchema = z
  .object({
    st: stateCode,
    q: z.string().optional().describe("Search term matching district name or city"),
    city: z.string().optional().describe("Restrict results to this city"),
    zip: z.string().optional().describe("Restrict results to this 5-digit zip code"),
    nearLatitude: z.number().optional().describe("Latitude for distance search (Pro/Enterprise)"),
    nearLongitude: z.number().optional().describe("Longitude for distance search (Pro/Enterprise)"),
    boundaryAddress: z
      .string()
      .optional()
      .describe("Full U.S. address used to flag districts containing it (Enterprise)"),
    distanceMiles: z.number().int().optional().describe("Search radius in miles (default 50)"),
    isInBoundaryOnly: z.boolean().optional().describe("Return only districts containing the location"),
    boxLatitudeNW: z.number().optional().describe("Bounding box north-west latitude"),
    boxLongitudeNW: z.number().optional().describe("Bounding box north-west longitude"),
    boxLatitudeSE: z.number().optional().describe("Bounding box south-east latitude"),
    boxLongitudeSE: z.number().optional().describe("Bounding box south-east longitude"),
    ...paging,
    sortBy: z
      .string()
      .optional()
      .describe("districtname, distance or rank; prefix with - for descending order"),
    includeUnrankedDistrictsInRankSort: z
      .boolean()
      .optional()
      .describe("Include unranked districts when sorting by rank"),
    ...credentials,
  })
  .strict();

const districtByIdSchema = z
  .object({
    id: z.string().min(1).describe("The 7 digit district id, e.g. 0642150"),
    ...credentials,
  })
  .strict();

const districtRankingsSchema = z
  .object({
    st: stateCode,
    year: z.number().int().optional().describe("Ranking year; omit for the most recent year"),
    ...paging,
    ...credentials,
  })
  .strict();

const schoolRankingsSchema = z
  .object({
    st: stateCode,
    year: z.number().int().optional().describe("Ranking year; omit for the most recent year"),
    level: z.string().optional().describe("Level of ranking: Elementary, Middle or High"),
    ...paging,
    ...credentials,
  })
  .strict();

const schoolsListSchema = z
  .object({
    st: stateCode,
    q: z.string().optional().describe("Search term matching school name or city"),
    qSearchSchoolNameOnly: z.boolean().optional().describe("Only match school names for q"),
    districtID: z.string().optional().describe("Restrict results to this 7 digit district id"),
    level: z
      .string()
      .optional()
      .describe("Elementary, Middle, High, Alt, Public or Private"),
    city: z.string().optional().describe("Restrict results to this city"),
    zip: z.string().optional().describe("Restrict results to this 5-digit zip code"),
    isMagnet: z.boolean().optional().describe("Magnet filter (Pro/Enterprise)"),
    isCharter: z.boolean().optional().describe("Charter filter (Pro/Enterprise)"),
    isVirtual: z.boolean().optional().describe("Virtual filter (Pro/Enterprise)"),
    isTitleI: z.boolean().optional().describe("Title I filter (Pro/Enterprise)"),
    isTitleISchoolwide: z.boolean().optional().describe("Title I school-wide filter (Pro/Enterprise)"),
    nearLatitude: z.number().optional().describe("Latitude for distance search (Pro/Enterprise)"),
    nearLongitude: z.number().optional().describe("Longitude for distance search (Pro/Enterprise)"),
    boundaryAddress: z
      .string()
      .optional()
      .describe("Full U.S. address used to flag schools containing it (Enterprise)"),
    distanceMiles: z.number().int().optional().describe("Search radius in miles (default 5)"),
    isInBoundaryOnly: z.boolean().optional().describe("Return only schools containing the location"),
    boxLatitudeNW: z.number().optional().describe("Bounding box north-west latitude"),
    boxLongitudeNW: z.number().optional().describe("Bounding box north-west longitude"),
    boxLatitudeSE: z.number().optional().describe("Bounding box south-east latitude"),
    boxLongitudeSE: z.number().optional().describe("Bounding box south-east longitude"),
    ...paging,
    sortBy: z
      .string()
      .optional()
      .describe("schoolname, distance or rank; prefix with - for descending order"),
    includeUnrankedSchoolsInRankSort: z
      .boolean()
      .optional()
      .describe("Include unranked schools when sorting by rank"),
    ...credentials,
  })
  .strict();

const schoolByIdSchema = z
  .object({
    id: z.string().min(1).describe("The 12 digit school id, e.g. 064215006903"),
    ...credentials,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "districts_get_all_districts",
      description:
        "Search the SchoolDigger district database with any combination of criteria (GET /v1/districts).",
      method: "GET",
      path: "/v1/districts",
      operationId: "Districts_GetAllDistricts",
      inputSchema: districtsListSchema,
      handler: (input) =>
        run(districtsListSchema, input, async (parsed): Promise<APIDistrictList> =>
          client.districtsGetAllDistricts(parsed as DistrictsGetAllDistrictsParams)
        ),
    },
    {
      name: "districts_get_district",
      description: "Retrieve a single district record by its 7 digit id (GET /v1/districts/{id}).",
      method: "GET",
      path: "/v1/districts/{id}",
      operationId: "Districts_GetDistrict",
      inputSchema: districtByIdSchema,
      handler: (input) =>
        run(districtByIdSchema, input, async (parsed): Promise<APIDistrict> =>
          client.districtsGetDistrict(parsed)
        ),
    },
    {
      name: "rankings_get_rank_district",
      description: "Return the SchoolDigger district ranking list for a state (GET /v1/rankings/districts/{st}).",
      method: "GET",
      path: "/v1/rankings/districts/{st}",
      operationId: "Rankings_GetRank_District",
      inputSchema: districtRankingsSchema,
      handler: (input) =>
        run(districtRankingsSchema, input, async (parsed): Promise<APIDistrictListRank> =>
          client.rankingsGetRankDistrict(parsed as RankingsGetRankDistrictParams)
        ),
    },
    {
      name: "rankings_get_rank",
      description:
        "Return the SchoolDigger school ranking list for a state and optional level (GET /v1/rankings/schools/{st}).",
      method: "GET",
      path: "/v1/rankings/schools/{st}",
      operationId: "Rankings_GetRank",
      inputSchema: schoolRankingsSchema,
      handler: (input) =>
        run(schoolRankingsSchema, input, async (parsed): Promise<APISchoolListRank> =>
          client.rankingsGetRank(parsed as RankingsGetRankParams)
        ),
    },
    {
      name: "schools_get_all_schools",
      description:
        "Search the SchoolDigger school database with any combination of criteria (GET /v1/schools).",
      method: "GET",
      path: "/v1/schools",
      operationId: "Schools_GetAllSchools",
      inputSchema: schoolsListSchema,
      handler: (input) =>
        run(schoolsListSchema, input, async (parsed): Promise<APISchoolList> =>
          client.schoolsGetAllSchools(parsed as SchoolsGetAllSchoolsParams)
        ),
    },
    {
      name: "schools_get_school",
      description: "Retrieve a full school record by its 12 digit id (GET /v1/schools/{id}).",
      method: "GET",
      path: "/v1/schools/{id}",
      operationId: "Schools_GetSchool10",
      inputSchema: schoolByIdSchema,
      handler: (input) =>
        run(schoolByIdSchema, input, async (parsed): Promise<APISchool10Full> =>
          client.schoolsGetSchool10(parsed)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
