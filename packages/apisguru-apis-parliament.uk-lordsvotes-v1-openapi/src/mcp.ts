import { z } from "zod";
import {
  ApiError,
  LordsVotesClient,
  type ClientOptions,
  type DivisionGroupByPartyViewModel,
  type DivisionViewModel,
  type MemberVotingRecordViewModel,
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

/** Semantic MCP server exposing every operation of the Lords Votes API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-parliament.uk-lordsvotes-v1-openapi";
const SERVER_VERSION = "0.0.1";

const comparatorSchema = z
  .enum(["LessThan", "LessThanOrEqualTo", "EqualTo", "GreaterThanOrEqualTo", "GreaterThan"])
  .describe("Comparison operator");

const divisionFiltersShape = {
  searchTerm: z
    .string()
    .optional()
    .describe("Divisions containing the search term within title or number"),
  memberId: z
    .number()
    .int()
    .optional()
    .describe("Divisions returning the member with this id's voting records"),
  includeWhenMemberWasTeller: z
    .boolean()
    .optional()
    .describe("Include divisions where the member was a teller as well as if they voted"),
  startDate: z.string().optional().describe("Divisions on or after this date (yyyy-MM-dd)"),
  endDate: z.string().optional().describe("Divisions on or before this date (yyyy-MM-dd)"),
  divisionNumber: z
    .number()
    .int()
    .optional()
    .describe("Division number as specified by the House, unique within a session"),
  totalVotesCastComparator: comparatorSchema.optional(),
  totalVotesCastValueToCompare: z.number().int().optional(),
  majorityComparator: comparatorSchema.optional(),
  majorityValueToCompare: z.number().int().optional(),
};

const pagingShape = {
  skip: z.number().int().min(0).optional().describe("Number of records to skip (default 0)"),
  take: z.number().int().min(1).optional().describe("Number of records per page (default 25)"),
};

const groupedByPartySchema = z.object(divisionFiltersShape).strict();

const searchSchema = z.object({ ...divisionFiltersShape, ...pagingShape }).strict();

const searchTotalResultsSchema = z.object(divisionFiltersShape).strict();

const memberVotingSchema = z
  .object({ ...divisionFiltersShape, ...pagingShape })
  .extend({
    memberId: z
      .number()
      .int()
      .min(1)
      .max(2147483647)
      .describe("Id number of the member whose voting records are returned"),
  })
  .strict();

const divisionByIdSchema = z
  .object({
    divisionId: z.number().int().min(0).describe("Division with the given id"),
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
export function createMcpTools(client: LordsVotesClient): readonly McpTool[] {
  return [
    {
      name: "grouped_by_party",
      description:
        "Return Lords divisions with the content / not-content votes grouped by party from GET /data/Divisions/groupedbyparty.",
      method: "GET",
      path: "/data/Divisions/groupedbyparty",
      operationId: "get_grouped_by_party",
      inputSchema: groupedByPartySchema,
      handler: (input) =>
        run(groupedByPartySchema, input, async (parsed): Promise<DivisionGroupByPartyViewModel[]> =>
          client.groupedByParty(parsed)
        ),
    },
    {
      name: "member_voting",
      description:
        "Return the paginated voting records of a member of the House of Lords from GET /data/Divisions/membervoting.",
      method: "GET",
      path: "/data/Divisions/membervoting",
      operationId: "get_member_voting",
      inputSchema: memberVotingSchema,
      handler: (input) =>
        run(memberVotingSchema, input, async (parsed): Promise<MemberVotingRecordViewModel[]> =>
          client.memberVoting(parsed)
        ),
    },
    {
      name: "search_divisions",
      description:
        "Return Lords divisions matching the supplied filters from GET /data/Divisions/search.",
      method: "GET",
      path: "/data/Divisions/search",
      operationId: "get_divisions_search",
      inputSchema: searchSchema,
      handler: (input) =>
        run(searchSchema, input, async (parsed): Promise<DivisionViewModel[]> =>
          client.searchDivisions(parsed)
        ),
    },
    {
      name: "search_total_results",
      description:
        "Return the total number of Lords divisions matching the supplied filters from GET /data/Divisions/searchTotalResults.",
      method: "GET",
      path: "/data/Divisions/searchTotalResults",
      operationId: "get_divisions_search_total_results",
      inputSchema: searchTotalResultsSchema,
      handler: (input) =>
        run(searchTotalResultsSchema, input, async (parsed): Promise<number> =>
          client.searchTotalResults(parsed)
        ),
    },
    {
      name: "get_division",
      description:
        "Return a single Lords division, including the member breakdown, by its id from GET /data/Divisions/{divisionId}.",
      method: "GET",
      path: "/data/Divisions/{divisionId}",
      operationId: "get_division_by_id",
      inputSchema: divisionByIdSchema,
      handler: (input) =>
        run(divisionByIdSchema, input, async (parsed): Promise<DivisionViewModel> =>
          client.getDivision(parsed.divisionId)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: LordsVotesClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new LordsVotesClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new LordsVotesClient());

export type { ClientOptions };
