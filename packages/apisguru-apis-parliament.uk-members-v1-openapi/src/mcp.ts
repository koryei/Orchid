/**
 * Semantic MCP server for the UK Parliament Members API.
 *
 * Every tool is bound to exactly one OpenAPI operation. The catalogue is
 * generated from a tool table: each row declares the operation, the tool name
 * and its input fields, and the strict Zod schema is built from that
 * declaration (path parameters required, query parameters optional, every
 * field bounded). Handlers dispatch to the matching SDK method, and every
 * error result is redacted and truncated before it leaves the server.
 */
import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, redactSecrets } from "./client";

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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Members API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-parliament.uk-members-v1-openapi";
const SERVER_VERSION = "1.0.0";
const MAX_ARRAY_LENGTH = 200;
const MAX_ERROR_LENGTH = 512;
const CONTROL_FREE = /^[^\u0000-\u001f\u007f]*$/;

function boundedText(max = 256): z.ZodString {
  return z
    .string()
    .max(max)
    .regex(CONTROL_FREE, { message: "Must not contain control characters" });
}

const MAX_ID = Number.MAX_SAFE_INTEGER;
const dateSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(CONTROL_FREE, { message: "Must not contain control characters" });

/** Bounded schema per field type referenced by the tool table. */
const SCHEMAS: Record<string, z.ZodTypeAny> = {
  id: z.number().int().positive().max(MAX_ID),
  house: z.number().int().min(1).max(2),
  locationType: z.number().int().min(0).max(3),
  postType: z.number().int().min(0).max(2),
  cropType: z.number().int().min(0).max(3),
  date: dateSchema,
  text: boundedText(),
  text64: boundedText(64),
  skip: z.number().int().min(0).max(1_000_000),
  take: z.number().int().min(1).max(20),
  page: z.number().int().min(0).max(1_000_000),
  flag: z.boolean(),
  count: z.number().int().min(0).max(MAX_ID),
  ids: z.array(z.number().int().positive().max(MAX_ID)).min(1).max(MAX_ARRAY_LENGTH),
  numbers: z.array(z.number().int()).max(MAX_ARRAY_LENGTH),
};

/**
 * Tool table: `operationId tool_name field:type,...`.
 * A field named after a `{placeholder}` of the path is required.
 */
const TOOLS = `browseLocation browse_location locationType:locationType,locationName:text
searchConstituencies search_constituencies searchText:text,skip:skip,take:take
getConstituency get_constituency id:id
getConstituencyLatestElectionResult get_constituency_latest_election_result id:id
getConstituencyElectionResult get_constituency_election_result id:id,electionId:id
listConstituencyElectionResults list_constituency_election_results id:id
getConstituencyGeometry get_constituency_geometry id:id
listConstituencyRepresentations list_constituency_representations id:id
getConstituencySynopsis get_constituency_synopsis id:id
searchLordsInterestsRegister search_lords_interests_register searchTerm:text,page:page,includeDeleted:flag
searchLordsInterestsStaff search_lords_interests_staff searchTerm:text,page:page
getMemberHistory get_member_history ids:ids
searchMembers search_members Name:text,Location:text,PostTitle:text,PartyId:count,House:house,ConstituencyId:count,NameStartsWith:text,Gender:text64,MembershipStartedSince:date,MembershipEnded.MembershipEndedSince:date,MembershipEnded.MembershipEndReasonIds:numbers,MembershipInDateRange.WasMemberOnOrAfter:date,MembershipInDateRange.WasMemberOnOrBefore:date,MembershipInDateRange.WasMemberOfHouse:house,IsEligible:flag,IsCurrentMember:flag,PolicyInterestId:count,Experience:text,skip:skip,take:take
searchHistoricalMembers search_historical_members name:text,dateToSearchFor:date,skip:skip,take:take
getMember get_member id:id,detailsForDate:date
getMemberBiography get_member_biography id:id
getMemberContact get_member_contact id:id
getMemberContributionSummary get_member_contribution_summary id:id,page:page
getMemberEarlyDayMotions get_member_edms id:id,page:page
getMemberExperience get_member_experience id:id
getMemberFocus get_member_focus id:id
getMemberLatestElectionResult get_member_latest_election_result id:id
getMemberPortrait get_member_portrait id:id,cropType:cropType,webVersion:flag
getMemberPortraitUrl get_member_portrait_url id:id
getMemberRegisteredInterests get_member_registered_interests id:id,house:house
getMemberStaff get_member_staff id:id
getMemberSynopsis get_member_synopsis id:id
getMemberThumbnail get_member_thumbnail id:id
getMemberThumbnailUrl get_member_thumbnail_url id:id
getMemberVoting get_member_voting id:id,house:house,page:page
getMemberWrittenQuestions get_member_written_questions id:id,page:page
getActiveParties get_active_parties house:house
getLordsByType get_lords_by_type forDate:date
getStateOfTheParties get_state_of_the_parties house:house,forDate:date
listDepartmentsByType list_departments_by_type type:postType
listGovernmentPosts list_government_posts departmentId:count
listOppositionPosts list_opposition_posts departmentId:count
listSpeakerAndDeputies list_speaker_and_deputies forDate:date
listSpokespersons list_spokespersons partyId:count
listAnsweringBodies list_answering_bodies id:count,nameContains:text
listReferenceDepartments list_reference_departments id:count,nameContains:text
getDepartmentLogo get_department_logo id:id
listPolicyInterests list_policy_interests`;

interface ToolRow {
  readonly operationId: string;
  readonly name: string;
  readonly fields: readonly (readonly [string, string])[];
}

const ROWS: readonly ToolRow[] = TOOLS.split("\n").map((line) => {
  const [operationId = "", name = "", fields = ""] = line.trim().split(" ");
  return {
    operationId,
    name,
    fields: fields
      .split(",")
      .filter(Boolean)
      .map((field) => {
        const [key = "", type = "text"] = field.split(":");
        return [key, type] as const;
      }),
  };
});

const PATHS = new Map<string, string>(SDK_ENDPOINTS.map((entry) => [entry.operationId, entry.path]));

function placeholders(path: string): readonly string[] {
  return [...path.matchAll(/\{([^}]*)\}/g)].map((match) => match[1] ?? "");
}

function textResult(data: unknown): McpToolResult {
  if (data instanceof Response) {
    const summary = { status: data.status, contentType: data.headers.get("Content-Type") ?? "" };
    return { content: [{ type: "text", text: JSON.stringify(summary) }] };
  }
  return { content: [{ type: "text", text: typeof data === "string" ? data : JSON.stringify(data) }] };
}

function safeMessage(message: string): string {
  const redacted = redactSecrets(message);
  return redacted.length > MAX_ERROR_LENGTH ? `${redacted.slice(0, MAX_ERROR_LENGTH)}[truncated]` : redacted;
}

function errorResult(error: unknown): McpToolResult {
  let message = "Unknown error";
  if (error instanceof ApiError) {
    message = `${error.status}: ${error.message}`;
  } else if (error instanceof Error) {
    message = error.message;
  } else if (typeof error === "string") {
    message = error;
  }
  return { content: [{ type: "text", text: safeMessage(message) }], isError: true };
}

type Dispatch = (input: unknown) => Promise<unknown>;

function buildTool(row: ToolRow, client: OrchidClient): McpTool {
  const path = PATHS.get(row.operationId) ?? "";
  const required = placeholders(path);
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const [field, type] of row.fields) {
    const schema = SCHEMAS[type] ?? boundedText();
    shape[field] = required.includes(field) ? schema : schema.optional();
  }
  const inputSchema = z.object(shape).strict();

  return {
    name: row.name,
    description: `${row.name.replace(/_/g, " ")} (GET ${path})`,
    method: "GET",
    path,
    operationId: row.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ") || "Invalid input"));
      }
      try {
        const dispatch = (client as unknown as Record<string, Dispatch | undefined>)[row.operationId];
        if (dispatch === undefined) {
          return errorResult(new Error(`Unknown operation: ${row.operationId}`));
        }
        return textResult(await dispatch.call(client, parsed.data));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ROWS.map((row) => buildTool(row, client));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  const byName = new Map(tools.map((entry) => [entry.name, entry]));
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const found = byName.get(name);
      if (!found) {
        return { content: [{ type: "text", text: `Unknown tool: ${safeMessage(name)}` }], isError: true };
      }
      return found.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
