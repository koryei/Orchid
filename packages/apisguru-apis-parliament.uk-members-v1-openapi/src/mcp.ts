/**
 * Semantic MCP server for the UK Parliament Members API.
 *
 * Every tool is bound to exactly one OpenAPI operation with a strict Zod
 * input schema and an executable handler wired to the SDK client. Schemas are
 * bounded (length, range, array size) and reject control characters so hostile
 * payloads cannot cause ReDoS, deep-nesting denial of service or CRLF
 * injection, and every error result is redacted before it leaves the server.
 */
import { z } from "zod";
import { ApiError, OrchidClient, redactSecrets } from "./client";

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

/** Longest free-text value accepted by any tool (keeps payloads bounded). */
const MAX_TEXT_LENGTH = 256;
/** Longest identifier array accepted by any tool. */
const MAX_ARRAY_LENGTH = 200;
/** Longest error message echoed back to a caller. */
const MAX_ERROR_LENGTH = 512;

const CONTROL_FREE = /^[^\u0000-\u001f\u007f]*$/;

function boundedText(max: number = MAX_TEXT_LENGTH): z.ZodString {
  return z
    .string()
    .max(max)
    .regex(CONTROL_FREE, { message: "Must not contain control characters" });
}

const idSchema = z
  .number()
  .int()
  .positive()
  .max(Number.MAX_SAFE_INTEGER)
  .describe("Numeric identifier from the Members API");
const electionIdSchema = z.number().int().positive().max(Number.MAX_SAFE_INTEGER).describe("Election identifier");
const houseSchema = z.number().int().min(1).max(2).describe("House: 1 = Commons, 2 = Lords");
const locationTypeSchema = z
  .number()
  .int()
  .min(0)
  .max(3)
  .describe("Location granularity: 0 = Country, 1 = Region, 2 = County, 3 = Constituency");
const postTypeSchema = z.number().int().min(0).max(2).describe("Post type discriminator (0-2)");
const cropTypeSchema = z.number().int().min(0).max(3).describe("Portrait crop mode (0-3)");
const dateSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(CONTROL_FREE, { message: "Must not contain control characters" })
  .describe("ISO-8601 date-time string, e.g. 2024-01-31T00:00:00Z");
const pageSchema = z.number().int().min(0).max(1_000_000).describe("Zero-based page index");
const skipSchema = z.number().int().min(0).max(1_000_000).describe("Records to skip from the first result");
const takeSchema = z.number().int().min(1).max(20).describe("Records to return (maximum 20)");

function textResult(data: unknown): McpToolResult {
  if (data instanceof Response) {
    const summary = { status: data.status, contentType: data.headers.get("Content-Type") ?? "" };
    return { content: [{ type: "text", text: JSON.stringify(summary) }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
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

function tool<Schema extends z.ZodTypeAny>(spec: {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: Schema;
  run: (input: z.infer<Schema>) => Promise<unknown>;
}): McpTool<Schema> {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = spec.inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ") || "Invalid input"));
      }
      try {
        return textResult(await spec.run(parsed.data));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    tool({
      name: "browse_location",
      description:
        "Return a location tree (parent, context and child locations) with party seat counts for a given location type and name.",
      method: "GET",
      path: "/api/Location/Browse/{locationType}/{locationName}",
      operationId: "browseLocation",
      inputSchema: z.object({ locationType: locationTypeSchema, locationName: boundedText() }).strict(),
      run: (input) => client.browseLocation(input),
    }),
    tool({
      name: "search_constituencies",
      description: "Search constituencies by name fragment, with paging.",
      method: "GET",
      path: "/api/Location/Constituency/Search",
      operationId: "searchConstituencies",
      inputSchema: z
        .object({ searchText: boundedText().optional(), skip: skipSchema.optional(), take: takeSchema.optional() })
        .strict(),
      run: (input) => client.searchConstituencies(input),
    }),
    tool({
      name: "get_constituency",
      description: "Return a single constituency by its identifier.",
      method: "GET",
      path: "/api/Location/Constituency/{id}",
      operationId: "getConstituency",
      inputSchema: z.object({ id: idSchema }).strict(),
      run: (input) => client.getConstituency(input.id),
    }),
    tool({
      name: "get_constituency_latest_election_result",
      description: "Return the most recent election result for a constituency.",
      method: "GET",
      path: "/api/Location/Constituency/{id}/ElectionResult/Latest",
      operationId: "getConstituencyLatestElectionResult",
      inputSchema: z.object({ id: idSchema }).strict(),
      run: (input) => client.getConstituencyLatestElectionResult(input.id),
    }),
    tool({
      name: "get_constituency_election_result",
      description: "Return the election result of a constituency for a specific election.",
      method: "GET",
      path: "/api/Location/Constituency/{id}/ElectionResult/{electionId}",
      operationId: "getConstituencyElectionResult",
      inputSchema: z.object({ id: idSchema, electionId: electionIdSchema }).strict(),
      run: (input) => client.getConstituencyElectionResult(input.id, input.electionId),
    }),
    tool({
      name: "list_constituency_election_results",
      description: "Return every election result recorded for a constituency.",
      method: "GET",
      path: "/api/Location/Constituency/{id}/ElectionResults",
      operationId: "listConstituencyElectionResults",
      inputSchema: z.object({ id: idSchema }).strict(),
      run: (input) => client.listConstituencyElectionResults(input.id),
    }),
    tool({
      name: "get_constituency_geometry",
      description: "Return the geographic boundary geometry of a constituency as a string payload.",
      method: "GET",
      path: "/api/Location/Constituency/{id}/Geometry",
      operationId: "getConstituencyGeometry",
      inputSchema: z.object({ id: idSchema }).strict(),
      run: (input) => client.getConstituencyGeometry(input.id),
    }),
    tool({
      name: "list_constituency_representations",
      description: "Return the historical representations (members) of a constituency.",
      method: "GET",
      path: "/api/Location/Constituency/{id}/Representations",
      operationId: "listConstituencyRepresentations",
      inputSchema: z.object({ id: idSchema }).strict(),
      run: (input) => client.listConstituencyRepresentations(input.id),
    }),
    tool({
      name: "get_constituency_synopsis",
      description: "Return a short textual synopsis of a constituency.",
      method: "GET",
      path: "/api/Location/Constituency/{id}/Synopsis",
      operationId: "getConstituencySynopsis",
      inputSchema: z.object({ id: idSchema }).strict(),
      run: (input) => client.getConstituencySynopsis(input.id),
    }),
    tool({
      name: "search_lords_interests_register",
      description: "Search the House of Lords register of interests, optionally including deleted entries.",
      method: "GET",
      path: "/api/LordsInterests/Register",
      operationId: "searchLordsInterestsRegister",
      inputSchema: z
        .object({
          searchTerm: boundedText().optional(),
          page: pageSchema.optional(),
          includeDeleted: z.boolean().optional(),
        })
        .strict(),
      run: (input) => client.searchLordsInterestsRegister(input),
    }),
    tool({
      name: "search_lords_interests_staff",
      description: "Search the staff declared in the House of Lords register of interests.",
      method: "GET",
      path: "/api/LordsInterests/Staff",
      operationId: "searchLordsInterestsStaff",
      inputSchema: z.object({ searchTerm: boundedText().optional(), page: pageSchema.optional() }).strict(),
      run: (input) => client.searchLordsInterestsStaff(input),
    }),
    tool({
      name: "get_member_history",
      description: "Return members by id with their historical names, parties and house memberships.",
      method: "GET",
      path: "/api/Members/History",
      operationId: "getMemberHistory",
      inputSchema: z.object({ ids: z.array(idSchema).min(1).max(MAX_ARRAY_LENGTH).optional() }).strict(),
      run: (input) => client.getMemberHistory(input),
    }),
    tool({
      name: "search_members",
      description:
        "Search current or former members of the Commons and Lords by name, location, party, house, constituency, gender, dates and eligibility.",
      method: "GET",
      path: "/api/Members/Search",
      operationId: "searchMembers",
      inputSchema: z
        .object({
          Name: boundedText().optional(),
          Location: boundedText().optional(),
          PostTitle: boundedText().optional(),
          PartyId: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).optional(),
          House: houseSchema.optional(),
          ConstituencyId: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).optional(),
          NameStartsWith: boundedText().optional(),
          Gender: boundedText(64).optional(),
          MembershipStartedSince: dateSchema.optional(),
          "MembershipEnded.MembershipEndedSince": dateSchema.optional(),
          "MembershipEnded.MembershipEndReasonIds": z.array(z.number().int()).max(MAX_ARRAY_LENGTH).optional(),
          "MembershipInDateRange.WasMemberOnOrAfter": dateSchema.optional(),
          "MembershipInDateRange.WasMemberOnOrBefore": dateSchema.optional(),
          "MembershipInDateRange.WasMemberOfHouse": houseSchema.optional(),
          IsEligible: z.boolean().optional(),
          IsCurrentMember: z.boolean().optional(),
          PolicyInterestId: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).optional(),
          Experience: boundedText().optional(),
          skip: skipSchema.optional(),
          take: takeSchema.optional(),
        })
        .strict(),
      run: (input) => client.searchMembers(input),
    }),
    tool({
      name: "search_historical_members",
      description: "Search members who were active on a given date, filtered by name.",
      method: "GET",
      path: "/api/Members/SearchHistorical",
      operationId: "searchHistoricalMembers",
      inputSchema: z
        .object({
          name: boundedText().optional(),
          dateToSearchFor: dateSchema.optional(),
          skip: skipSchema.optional(),
          take: takeSchema.optional(),
        })
        .strict(),
      run: (input) => client.searchHistoricalMembers(input),
    }),
    tool({
      name: "get_member",
      description: "Return a single member by identifier, optionally as they were on a specific date.",
      method: "GET",
      path: "/api/Members/{id}",
      operationId: "getMember",
      inputSchema: z.object({ id: idSchema, detailsForDate: dateSchema.optional() }).strict(),
      run: (input) => client.getMember(input.id, { detailsForDate: input.detailsForDate }),
    }),
    tool({
      name: "get_member_biography",
      description: "Return the full biography of a member.",
      method: "GET",
      path: "/api/Members/{id}/Biography",
      operationId: "getMemberBiography",
      inputSchema: z.object({ id: idSchema }).strict(),
      run: (input) => client.getMemberBiography(input.id),
    }),
    tool({
      name: "get_member_contact",
      description: "Return the contact details of a member.",
      method: "GET",
      path: "/api/Members/{id}/Contact",
      operationId: "getMemberContact",
      inputSchema: z.object({ id: idSchema }).strict(),
      run: (input) => client.getMemberContact(input.id),
    }),
    tool({
      name: "get_member_contribution_summary",
      description: "Return the debate contribution summary of a member.",
      method: "GET",
      path: "/api/Members/{id}/ContributionSummary",
      operationId: "getMemberContributionSummary",
      inputSchema: z.object({ id: idSchema, page: pageSchema.optional() }).strict(),
      run: (input) => client.getMemberContributionSummary(input.id, { page: input.page }),
    }),
    tool({
      name: "get_member_edms",
      description: "Return the early day motions signed by a member.",
      method: "GET",
      path: "/api/Members/{id}/Edms",
      operationId: "getMemberEarlyDayMotions",
      inputSchema: z.object({ id: idSchema, page: pageSchema.optional() }).strict(),
      run: (input) => client.getMemberEarlyDayMotions(input.id, { page: input.page }),
    }),
    tool({
      name: "get_member_experience",
      description: "Return the professional experience recorded for a member.",
      method: "GET",
      path: "/api/Members/{id}/Experience",
      operationId: "getMemberExperience",
      inputSchema: z.object({ id: idSchema }).strict(),
      run: (input) => client.getMemberExperience(input.id),
    }),
    tool({
      name: "get_member_focus",
      description: "Return the areas of focus of a member.",
      method: "GET",
      path: "/api/Members/{id}/Focus",
      operationId: "getMemberFocus",
      inputSchema: z.object({ id: idSchema }).strict(),
      run: (input) => client.getMemberFocus(input.id),
    }),
    tool({
      name: "get_member_latest_election_result",
      description: "Return the latest election result won by a member.",
      method: "GET",
      path: "/api/Members/{id}/LatestElectionResult",
      operationId: "getMemberLatestElectionResult",
      inputSchema: z.object({ id: idSchema }).strict(),
      run: (input) => client.getMemberLatestElectionResult(input.id),
    }),
    tool({
      name: "get_member_portrait",
      description: "Fetch the portrait image of a member (returns the HTTP status and content type).",
      method: "GET",
      path: "/api/Members/{id}/Portrait",
      operationId: "getMemberPortrait",
      inputSchema: z
        .object({ id: idSchema, cropType: cropTypeSchema.optional(), webVersion: z.boolean().optional() })
        .strict(),
      run: (input) =>
        client.getMemberPortrait(input.id, { cropType: input.cropType, webVersion: input.webVersion }),
    }),
    tool({
      name: "get_member_portrait_url",
      description: "Return the portrait image URL of a member.",
      method: "GET",
      path: "/api/Members/{id}/PortraitUrl",
      operationId: "getMemberPortraitUrl",
      inputSchema: z.object({ id: idSchema }).strict(),
      run: (input) => client.getMemberPortraitUrl(input.id),
    }),
    tool({
      name: "get_member_registered_interests",
      description: "Return the registered interests of a member, optionally filtered by house.",
      method: "GET",
      path: "/api/Members/{id}/RegisteredInterests",
      operationId: "getMemberRegisteredInterests",
      inputSchema: z.object({ id: idSchema, house: houseSchema.optional() }).strict(),
      run: (input) => client.getMemberRegisteredInterests(input.id, { house: input.house }),
    }),
    tool({
      name: "get_member_staff",
      description: "Return the staff employed by a member.",
      method: "GET",
      path: "/api/Members/{id}/Staff",
      operationId: "getMemberStaff",
      inputSchema: z.object({ id: idSchema }).strict(),
      run: (input) => client.getMemberStaff(input.id),
    }),
    tool({
      name: "get_member_synopsis",
      description: "Return a short synopsis of a member.",
      method: "GET",
      path: "/api/Members/{id}/Synopsis",
      operationId: "getMemberSynopsis",
      inputSchema: z.object({ id: idSchema }).strict(),
      run: (input) => client.getMemberSynopsis(input.id),
    }),
    tool({
      name: "get_member_thumbnail",
      description: "Fetch the thumbnail image of a member (returns the HTTP status and content type).",
      method: "GET",
      path: "/api/Members/{id}/Thumbnail",
      operationId: "getMemberThumbnail",
      inputSchema: z.object({ id: idSchema }).strict(),
      run: (input) => client.getMemberThumbnail(input.id),
    }),
    tool({
      name: "get_member_thumbnail_url",
      description: "Return the thumbnail image URL of a member.",
      method: "GET",
      path: "/api/Members/{id}/ThumbnailUrl",
      operationId: "getMemberThumbnailUrl",
      inputSchema: z.object({ id: idSchema }).strict(),
      run: (input) => client.getMemberThumbnailUrl(input.id),
    }),
    tool({
      name: "get_member_voting",
      description: "Return the recorded votes of a member for a house.",
      method: "GET",
      path: "/api/Members/{id}/Voting",
      operationId: "getMemberVoting",
      inputSchema: z.object({ id: idSchema, house: houseSchema, page: pageSchema.optional() }).strict(),
      run: (input) => client.getMemberVoting(input.id, { house: input.house, page: input.page }),
    }),
    tool({
      name: "get_member_written_questions",
      description: "Return the written questions asked by a member.",
      method: "GET",
      path: "/api/Members/{id}/WrittenQuestions",
      operationId: "getMemberWrittenQuestions",
      inputSchema: z.object({ id: idSchema, page: pageSchema.optional() }).strict(),
      run: (input) => client.getMemberWrittenQuestions(input.id, { page: input.page }),
    }),
    tool({
      name: "get_active_parties",
      description: "Return the parties of a house that have at least one active member.",
      method: "GET",
      path: "/api/Parties/GetActive/{house}",
      operationId: "getActiveParties",
      inputSchema: z.object({ house: houseSchema }).strict(),
      run: (input) => client.getActiveParties(input.house),
    }),
    tool({
      name: "get_lords_by_type",
      description: "Return the composition of the House of Lords by peerage type for a date.",
      method: "GET",
      path: "/api/Parties/LordsByType/{forDate}",
      operationId: "getLordsByType",
      inputSchema: z.object({ forDate: dateSchema }).strict(),
      run: (input) => client.getLordsByType(input.forDate),
    }),
    tool({
      name: "get_state_of_the_parties",
      description: "Return the seat counts per party for a house on a given date.",
      method: "GET",
      path: "/api/Parties/StateOfTheParties/{house}/{forDate}",
      operationId: "getStateOfTheParties",
      inputSchema: z.object({ house: houseSchema, forDate: dateSchema }).strict(),
      run: (input) => client.getStateOfTheParties(input.house, input.forDate),
    }),
    tool({
      name: "list_departments_by_type",
      description: "Return government departments filtered by post type.",
      method: "GET",
      path: "/api/Posts/Departments/{type}",
      operationId: "listDepartmentsByType",
      inputSchema: z.object({ type: postTypeSchema }).strict(),
      run: (input) => client.listDepartmentsByType(input.type),
    }),
    tool({
      name: "list_government_posts",
      description: "Return government posts, optionally restricted to a department.",
      method: "GET",
      path: "/api/Posts/GovernmentPosts",
      operationId: "listGovernmentPosts",
      inputSchema: z.object({ departmentId: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).optional() }).strict(),
      run: (input) => client.listGovernmentPosts(input),
    }),
    tool({
      name: "list_opposition_posts",
      description: "Return opposition posts, optionally restricted to a department.",
      method: "GET",
      path: "/api/Posts/OppositionPosts",
      operationId: "listOppositionPosts",
      inputSchema: z.object({ departmentId: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).optional() }).strict(),
      run: (input) => client.listOppositionPosts(input),
    }),
    tool({
      name: "list_speaker_and_deputies",
      description: "Return the Speaker and deputy Speakers in office on a date.",
      method: "GET",
      path: "/api/Posts/SpeakerAndDeputies/{forDate}",
      operationId: "listSpeakerAndDeputies",
      inputSchema: z.object({ forDate: dateSchema }).strict(),
      run: (input) => client.listSpeakerAndDeputies(input.forDate),
    }),
    tool({
      name: "list_spokespersons",
      description: "Return spokespersons, optionally restricted to a party.",
      method: "GET",
      path: "/api/Posts/Spokespersons",
      operationId: "listSpokespersons",
      inputSchema: z.object({ partyId: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).optional() }).strict(),
      run: (input) => client.listSpokespersons(input),
    }),
    tool({
      name: "list_answering_bodies",
      description: "Return answering bodies for written questions, filtered by id or name fragment.",
      method: "GET",
      path: "/api/Reference/AnsweringBodies",
      operationId: "listAnsweringBodies",
      inputSchema: z
        .object({
          id: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).optional(),
          nameContains: boundedText().optional(),
        })
        .strict(),
      run: (input) => client.listAnsweringBodies(input),
    }),
    tool({
      name: "list_reference_departments",
      description: "Return reference departments, filtered by id or name fragment.",
      method: "GET",
      path: "/api/Reference/Departments",
      operationId: "listReferenceDepartments",
      inputSchema: z
        .object({
          id: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).optional(),
          nameContains: boundedText().optional(),
        })
        .strict(),
      run: (input) => client.listReferenceDepartments(input),
    }),
    tool({
      name: "get_department_logo",
      description: "Fetch the logo image of a department (returns the HTTP status and content type).",
      method: "GET",
      path: "/api/Reference/Departments/{id}/Logo",
      operationId: "getDepartmentLogo",
      inputSchema: z.object({ id: idSchema }).strict(),
      run: (input) => client.getDepartmentLogo(input.id),
    }),
    tool({
      name: "list_policy_interests",
      description: "Return every policy interest reference entry.",
      method: "GET",
      path: "/api/Reference/PolicyInterests",
      operationId: "listPolicyInterests",
      inputSchema: z.object({}).strict(),
      run: () => client.listPolicyInterests(),
    }),
  ];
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
