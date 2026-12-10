import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AutocompleteSchoolResult,
  type ClientOptions,
  type DistrictFull,
  type DistrictList,
  type DistrictRankList,
  type SchoolFull,
  type SchoolList,
  type SchoolRankList,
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

/** Semantic MCP server exposing every operation of the SchoolDigger API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-schooldigger.com-v2.0-swagger";
const SERVER_VERSION = "0.0.1";

const authShape = {
  appId: z.string().min(1).optional().describe("SchoolDigger API app id (appID) overriding the client value"),
  appKey: z.string().min(1).optional().describe("SchoolDigger API app key (appKey) overriding the client value"),
};

const boxShape = {
  boxLatitudeNW: z.number().optional().describe("Latitude of the north-west corner of the search box"),
  boxLongitudeNW: z.number().optional().describe("Longitude of the north-west corner of the search box"),
  boxLatitudeSE: z.number().optional().describe("Latitude of the south-east corner of the search box"),
  boxLongitudeSE: z.number().optional().describe("Longitude of the south-east corner of the search box"),
};

const pagingShape = {
  page: z.number().int().min(1).optional().describe("Page number to retrieve (default 1)"),
  perPage: z.number().int().min(1).max(50).optional().describe("Records per page, 50 max (default 10)"),
};

const autocompleteSchoolsSchema = z
  .object({
    q: z.string().min(1).optional().describe("Autocomplete search term, for example 'Lincol'"),
    qSearchCityStateName: z
      .boolean()
      .optional()
      .describe("Extend the search term to include city and state, for example 'Lincoln el paso'"),
    st: z.string().length(2).optional().describe("Two character state code (leave blank for the entire U.S.)"),
    level: z
      .enum(["Elementary", "Middle", "High", "Alt", "Private"])
      .optional()
      .describe("Restrict results to a single school level"),
    ...boxShape,
    returnCount: z.number().int().min(1).max(20).optional().describe("Number of schools to return, 1-20 (default 10)"),
    ...authShape,
  })
  .strict();

const listDistrictsSchema = z
  .object({
    st: z.string().length(2).describe("Two character state code, required"),
    q: z.string().min(1).optional().describe("Search term matching district name or city"),
    city: z.string().min(1).optional().describe("Restrict to a city"),
    zip: z.string().min(1).optional().describe("Restrict to a 5-digit zip code"),
    nearLatitude: z.number().optional().describe("Latitude used with nearLongitude and distanceMiles"),
    nearLongitude: z.number().optional().describe("Longitude used with nearLatitude and distanceMiles"),
    distanceMiles: z.number().int().optional().describe("Radius in miles around the near coordinates"),
    boundaryAddress: z.string().min(1).optional().describe("Full U.S. address to test boundary containment"),
    isInBoundaryOnly: z.boolean().optional().describe("Return only districts whose boundary contains the location"),
    ...boxShape,
    ...pagingShape,
    sortBy: z
      .string()
      .min(1)
      .optional()
      .describe("Sort field: districtname, distance or rank; prefix with '-' for descending"),
    includeUnrankedDistrictsInRankSort: z
      .boolean()
      .optional()
      .describe("When sorting by rank, include districts without a rank"),
    ...authShape,
  })
  .strict();

const getDistrictSchema = z
  .object({
    id: z.string().min(1).describe("The 7 digit district id, for example 0642150"),
    ...authShape,
  })
  .strict();

const rankDistrictsSchema = z
  .object({
    st: z.string().length(2).describe("Two character state code, for example 'CA'"),
    year: z.number().int().optional().describe("Ranking year (omit for the most recent year)"),
    ...pagingShape,
    ...authShape,
  })
  .strict();

const rankSchoolsSchema = z
  .object({
    st: z.string().length(2).describe("Two character state code, for example 'CA'"),
    year: z.number().int().optional().describe("Ranking year (omit for the most recent year)"),
    level: z.enum(["Elementary", "Middle", "High"]).optional().describe("Ranking level"),
    ...pagingShape,
    ...authShape,
  })
  .strict();

const listSchoolsSchema = z
  .object({
    st: z.string().length(2).describe("Two character state code, required"),
    q: z.string().min(1).optional().describe("Search term matching school name or city"),
    qSearchSchoolNameOnly: z.boolean().optional().describe("Match the search term against school names only"),
    districtID: z.string().min(1).optional().describe("7 digit district id to search within"),
    level: z
      .enum(["Elementary", "Middle", "High", "Alt", "Public", "Private"])
      .optional()
      .describe("School level filter"),
    city: z.string().min(1).optional().describe("Restrict to a city"),
    zip: z.string().min(1).optional().describe("Restrict to a 5-digit zip code"),
    isMagnet: z.boolean().optional().describe("True only magnet schools, false only non-magnet schools"),
    isCharter: z.boolean().optional().describe("True only charter schools, false only non-charter schools"),
    isVirtual: z.boolean().optional().describe("True only virtual schools, false only non-virtual schools"),
    isTitleI: z.boolean().optional().describe("True only Title I schools, false only non-Title I schools"),
    isTitleISchoolwide: z
      .boolean()
      .optional()
      .describe("True only Title I school-wide schools, false only non school-wide schools"),
    nearLatitude: z.number().optional().describe("Latitude used with nearLongitude and distanceMiles"),
    nearLongitude: z.number().optional().describe("Longitude used with nearLatitude and distanceMiles"),
    nearAddress: z.string().min(1).optional().describe("Search within distanceMiles of this address"),
    distanceMiles: z.number().int().optional().describe("Radius in miles around the near coordinates"),
    boundaryLatitude: z.number().optional().describe("Latitude to test attendance boundary containment"),
    boundaryLongitude: z.number().optional().describe("Longitude to test attendance boundary containment"),
    boundaryAddress: z.string().min(1).optional().describe("Full U.S. address to test boundary containment"),
    isInBoundaryOnly: z.boolean().optional().describe("Return only schools whose boundary contains the location"),
    ...boxShape,
    ...pagingShape,
    sortBy: z
      .string()
      .min(1)
      .optional()
      .describe("Sort field: schoolname, distance or rank; prefix with '-' for descending"),
    includeUnrankedSchoolsInRankSort: z
      .boolean()
      .optional()
      .describe("When sorting by rank, include schools without a rank"),
    ...authShape,
  })
  .strict();

const getSchoolSchema = z
  .object({
    id: z.string().min(1).describe("The 12 digit school id, for example 064215006903"),
    ...authShape,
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
      .join("; ");
    return errorResult(new ApiError(issues, 400, null));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "autocomplete_schools",
      description:
        "Returns a simple and quick list of schools for use in a client-typed autocomplete from GET /v2.0/autocomplete/schools.",
      method: "GET",
      path: "/v2.0/autocomplete/schools",
      operationId: "Autocomplete_GetSchools",
      inputSchema: autocompleteSchoolsSchema,
      handler: (input) =>
        run(
          autocompleteSchoolsSchema,
          input,
          async (parsed): Promise<AutocompleteSchoolResult> => client.autocompleteSchools(parsed)
        ),
    },
    {
      name: "list_districts",
      description:
        "Search the SchoolDigger database for districts using any combination of criteria from GET /v2.0/districts.",
      method: "GET",
      path: "/v2.0/districts",
      operationId: "Districts_GetAllDistricts2",
      inputSchema: listDistrictsSchema,
      handler: (input) =>
        run(listDistrictsSchema, input, async (parsed): Promise<DistrictList> => client.listDistricts(parsed)),
    },
    {
      name: "get_district",
      description: "Retrieve a single district record from the SchoolDigger database from GET /v2.0/districts/{id}.",
      method: "GET",
      path: "/v2.0/districts/{id}",
      operationId: "Districts_GetDistrict2",
      inputSchema: getDistrictSchema,
      handler: (input) =>
        run(getDistrictSchema, input, async (parsed): Promise<DistrictFull> => client.getDistrict(parsed.id, parsed)),
    },
    {
      name: "rank_districts",
      description: "Returns the SchoolDigger district ranking list for a state from GET /v2.0/rankings/districts/{st}.",
      method: "GET",
      path: "/v2.0/rankings/districts/{st}",
      operationId: "Rankings_GetRank_District",
      inputSchema: rankDistrictsSchema,
      handler: (input) =>
        run(rankDistrictsSchema, input, async (parsed): Promise<DistrictRankList> =>
          client.rankDistricts(parsed.st, parsed)
        ),
    },
    {
      name: "rank_schools",
      description: "Returns the SchoolDigger school ranking list for a state from GET /v2.0/rankings/schools/{st}.",
      method: "GET",
      path: "/v2.0/rankings/schools/{st}",
      operationId: "Rankings_GetSchoolRank2",
      inputSchema: rankSchoolsSchema,
      handler: (input) =>
        run(rankSchoolsSchema, input, async (parsed): Promise<SchoolRankList> => client.rankSchools(parsed.st, parsed)),
    },
    {
      name: "list_schools",
      description:
        "Search the SchoolDigger database for schools using any combination of criteria from GET /v2.0/schools.",
      method: "GET",
      path: "/v2.0/schools",
      operationId: "Schools_GetAllSchools20",
      inputSchema: listSchoolsSchema,
      handler: (input) =>
        run(listSchoolsSchema, input, async (parsed): Promise<SchoolList> => client.listSchools(parsed)),
    },
    {
      name: "get_school",
      description: "Retrieve a school record from the SchoolDigger database from GET /v2.0/schools/{id}.",
      method: "GET",
      path: "/v2.0/schools/{id}",
      operationId: "Schools_GetSchool20",
      inputSchema: getSchoolSchema,
      handler: (input) =>
        run(getSchoolSchema, input, async (parsed): Promise<SchoolFull> => client.getSchool(parsed.id, parsed)),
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
