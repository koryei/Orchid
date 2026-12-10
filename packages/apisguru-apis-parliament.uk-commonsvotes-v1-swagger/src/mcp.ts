import { z } from "zod";
import { ApiError, CommonsVotesClient, type ResponseFormat } from "./client";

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

/** Semantic MCP server exposing every operation of the Commons Votes API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-parliament.uk-commonsvotes-v1-swagger";
const SERVER_VERSION = "1.0.0";

function num(p: Record<string, unknown>, key: string): number {
  const value = p[key];
  if (typeof value !== "number" || Number.isNaN(value)) {
    throw new Error(`Missing required number parameter: ${key}`);
  }
  return value;
}

function optStr(p: Record<string, unknown>, key: string): string | undefined {
  const value = p[key];
  return typeof value === "string" ? value : undefined;
}

function optNum(p: Record<string, unknown>, key: string): number | undefined {
  const value = p[key];
  return typeof value === "number" ? value : undefined;
}

function optBool(p: Record<string, unknown>, key: string): boolean | undefined {
  const value = p[key];
  return typeof value === "boolean" ? value : undefined;
}

function formatOf(p: Record<string, unknown>): ResponseFormat {
  const value = p.format;
  return value === "xml" ? "xml" : "json";
}

function searchParams(p: Record<string, unknown>): {
  searchTerm?: string;
  memberId?: number;
  includeWhenMemberWasTeller?: boolean;
  startDate?: string;
  endDate?: string;
  divisionNumber?: number;
} {
  return {
    searchTerm: optStr(p, "searchTerm"),
    memberId: optNum(p, "memberId"),
    includeWhenMemberWasTeller: optBool(p, "includeWhenMemberWasTeller"),
    startDate: optStr(p, "startDate"),
    endDate: optStr(p, "endDate"),
    divisionNumber: optNum(p, "divisionNumber"),
  };
}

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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: Record<string, unknown>) => Promise<unknown>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    const flat: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(parsed.data as object)) {
      flat[key] = value;
    }
    return textResult(await execute(flat));
  } catch (error) {
    return errorResult(error);
  }
}

const format = z
  .enum(["json", "xml"])
  .describe("Response serialization format: json or xml");
const divisionId = z.number().int().describe("Id number of the Division to return");
const memberId = z
  .number()
  .int()
  .min(1)
  .max(2147483647)
  .describe("Id number of a Member whose voting records are to be returned");
const optionalMemberId = z
  .number()
  .int()
  .optional()
  .describe("Divisions returning Member with Member ID voting records");
const skip = z.number().int().optional().describe("The number of records to skip. Default is 0");
const take = z
  .number()
  .int()
  .optional()
  .describe("The number of records to return per page. Default is 25");
const searchTerm = z
  .string()
  .optional()
  .describe("Divisions containing search term within title or number");
const includeWhenMemberWasTeller = z
  .boolean()
  .optional()
  .describe("Divisions where member was a teller as well as if they actually voted");
const startDate = z
  .string()
  .optional()
  .describe("Divisions on or after this date. Date format is yyyy-MM-dd");
const endDate = z
  .string()
  .optional()
  .describe("Divisions on or before this date. Date format is yyyy-MM-dd");
const divisionNumber = z
  .number()
  .int()
  .optional()
  .describe("Division Number as specified by the House, unique within a session");

interface ToolDef {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: z.ZodTypeAny;
  readonly exec: (client: CommonsVotesClient, p: Record<string, unknown>) => Promise<unknown>;
}

const DEFS: readonly ToolDef[] = [
  {
    name: "get_division_by_id",
    description:
      "Return a single Division (tallies, recorded members and metadata) which has the specified Id.",
    method: "GET",
    path: "/data/division/{divisionId}.{format}",
    operationId: "Divisions_GetDivisionById",
    schema: z.object({ divisionId, format }).strict(),
    exec: (c, p) =>
      c.getDivisionById({ divisionId: num(p, "divisionId"), format: formatOf(p) }),
  },
  {
    name: "get_divisions_groups_by_party",
    description: "Return Division results which meet the specified criteria grouped by parties.",
    method: "GET",
    path: "/data/divisions.{format}/groupedbyparty",
    operationId: "Divisions_GetDivisionsGroupsByParty",
    schema: z
      .object({
        format,
        searchTerm,
        memberId: optionalMemberId,
        includeWhenMemberWasTeller,
        startDate,
        endDate,
        divisionNumber,
      })
      .strict(),
    exec: (c, p) =>
      c.getDivisionsGroupsByParty({
        format: formatOf(p),
        queryParameters: searchParams(p),
      }),
  },
  {
    name: "get_voting_records_for_member",
    description: "Return a paged list of voting records for a Member which meet the criteria.",
    method: "GET",
    path: "/data/divisions.{format}/membervoting",
    operationId: "Divisions_GetVotingRecordsForMember",
    schema: z
      .object({
        format,
        memberId,
        skip,
        take,
        searchTerm,
        includeWhenMemberWasTeller,
        startDate,
        endDate,
        divisionNumber,
      })
      .strict(),
    exec: (c, p) =>
      c.getVotingRecordsForMember({
        format: formatOf(p),
        queryParameters: {
          memberId: num(p, "memberId"),
          skip: optNum(p, "skip"),
          take: optNum(p, "take"),
          ...searchParams(p),
        },
      }),
  },
  {
    name: "search_divisions",
    description: "Return a paged list of Divisions which meet the specified criteria.",
    method: "GET",
    path: "/data/divisions.{format}/search",
    operationId: "Divisions_SearchDivisions",
    schema: z
      .object({
        format,
        skip,
        take,
        searchTerm,
        memberId: optionalMemberId,
        includeWhenMemberWasTeller,
        startDate,
        endDate,
        divisionNumber,
      })
      .strict(),
    exec: (c, p) =>
      c.searchDivisions({
        format: formatOf(p),
        queryParameters: {
          skip: optNum(p, "skip"),
          take: optNum(p, "take"),
          ...searchParams(p),
        },
      }),
  },
  {
    name: "search_total_results",
    description: "Return the total count of Divisions meeting the specified criteria.",
    method: "GET",
    path: "/data/divisions.{format}/searchTotalResults",
    operationId: "Divisions_SearchTotalResults",
    schema: z
      .object({
        format,
        searchTerm,
        memberId: optionalMemberId,
        includeWhenMemberWasTeller,
        startDate,
        endDate,
        divisionNumber,
      })
      .strict(),
    exec: (c, p) =>
      c.searchTotalResults({
        format: formatOf(p),
        queryParameters: searchParams(p),
      }),
  },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: CommonsVotesClient): readonly McpTool[] {
  return DEFS.map((def) => ({
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.schema,
    handler: (input: unknown) => run(def.schema, input, (p) => def.exec(client, p)),
  }));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CommonsVotesClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CommonsVotesClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CommonsVotesClient());
