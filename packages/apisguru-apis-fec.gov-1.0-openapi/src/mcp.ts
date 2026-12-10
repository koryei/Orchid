import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type QueryValue,
} from "./client";
import { assertSafeKey, assertSafePathParam, inspectInput, redactSecrets } from "./security";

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

/** Semantic MCP server exposing every operation of the OpenFEC API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-fec.gov-1.0-openapi";
const SERVER_VERSION = "1.0.0";

/** Hard caps that keep schemas linear-time and payloads bounded. */
export const MAX_STRING_LENGTH = 512;
export const MAX_ARRAY_ITEMS = 100;

type QueryBag = Record<string, QueryValue>;
type PathBag = Record<string, string | number>;
type Caller = (client: OrchidClient, query: QueryBag, params: PathBag) => Promise<unknown>;

const CONTROL_CHAR = /[\u0000-\u001f\u007f]/;

/** Bounded string: rejects empty, oversized and control-character payloads. */
const boundedString = z
  .string()
  .min(1)
  .max(MAX_STRING_LENGTH)
  .refine((value) => !CONTROL_CHAR.test(value), { message: "Control characters are not allowed" });

/** Bounded array so repeated query parameters cannot exhaust memory. */
const boundedArray = <T extends z.ZodTypeAny>(inner: T): z.ZodArray<T> => z.array(inner).max(MAX_ARRAY_ITEMS);

const id = boundedString;
const int32 = z.number().int();
const multi = <T extends z.ZodTypeAny>(inner: T): z.ZodTypeAny => z.union([inner, boundedArray(inner)]);
const dateString = boundedString;

/** Query parameters accepted across the OpenFEC surface. */
const COMMON_QUERY: z.ZodRawShape = {
  api_key: boundedString.optional(),
  page: int32.min(1).optional(),
  per_page: int32.min(1).max(100).optional(),
  sort: multi(boundedString).optional(),
  sort_nulls_last: z.boolean().optional(),
  sort_null_only: z.boolean().optional(),
  sort_hide_null: z.boolean().optional(),
  cycle: multi(int32).optional(),
  election_full: z.boolean().optional(),
  election_year: multi(int32).optional(),
  candidate_id: multi(id).optional(),
  committee_id: multi(id).optional(),
  office: boundedString.optional(),
  party: multi(boundedString).optional(),
  state: multi(boundedString).optional(),
  district: multi(boundedString).optional(),
  min_date: dateString.optional(),
  max_date: dateString.optional(),
  min_amount: boundedString.optional(),
  max_amount: boundedString.optional(),
  q: multi(boundedString).optional(),
  year: multi(boundedString).optional(),
  report_year: multi(int32).optional(),
  report_type: multi(boundedString).optional(),
  form_type: multi(boundedString).optional(),
  filing_form: multi(boundedString).optional(),
  is_amended: z.boolean().optional(),
  most_recent: z.boolean().optional(),
  contributor_name: multi(boundedString).optional(),
  contributor_state: multi(boundedString).optional(),
  contributor_employer: multi(boundedString).optional(),
  contributor_occupation: multi(boundedString).optional(),
  contributor_city: multi(boundedString).optional(),
  contributor_zip: multi(boundedString).optional(),
  two_year_transaction_period: multi(int32).optional(),
  document_type: multi(boundedString).optional(),
  amendment_indicator: multi(boundedString).optional(),
  beginning_image_number: multi(boundedString).optional(),
  image_number: multi(boundedString).optional(),
  line_number: boundedString.optional(),
  last_index: int32.optional(),
  last_contribution_receipt_date: dateString.optional(),
  candidate_office: multi(boundedString).optional(),
  candidate_office_state: multi(boundedString).optional(),
  candidate_office_district: multi(boundedString).optional(),
  support_oppose_indicator: multi(boundedString).optional(),
  aggregate_by: boundedString.optional(),
  size: multi(int32).optional(),
};

/** Schemas for templated path parameters, keyed by parameter name. */
const PATH_PARAMS: Record<string, z.ZodTypeAny> = {
  candidate_id: id,
  committee_id: id,
  sub_id: id,
  cycle: int32.positive(),
  entity_type: boundedString,
};

function pathParamNames(path: string): string[] {
  return [...path.matchAll(/\{(\w+)\}/g)]
    .map((match) => match[1] ?? "")
    .filter((name) => name.length > 0);
}

function schemaFor(path: string): z.ZodTypeAny {
  const shape: z.ZodRawShape = { ...COMMON_QUERY };
  for (const name of pathParamNames(path)) {
    shape[name] = PATH_PARAMS[name] ?? id;
  }
  return z.object(shape).strict();
}

function seg(params: PathBag, name: string): string {
  const value = params[name];
  if (value === undefined) {
    throw new Error(`Missing path parameter: ${name}`);
  }
  const raw = String(value);
  assertSafePathParam(name, raw);
  return raw;
}

function num(params: PathBag, name: string): number {
  const parsed = Number(seg(params, name));
  if (!Number.isFinite(parsed)) {
    throw new Error(`Invalid numeric path parameter: ${name}`);
  }
  return parsed;
}

function isQueryValue(value: unknown): value is QueryValue {
  if (value === undefined || value === null) {
    return true;
  }
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return true;
  }
  return Array.isArray(value) && value.every((item) => typeof item === "string" || typeof item === "number");
}

/** Typed SDK dispatch table keyed by OpenAPI path (100% of operations). */
const CALLERS: Record<string, Caller> = {
  "/audit-case/": (c, q) => c.getAuditCase(q),
  "/audit-category/": (c, q) => c.getAuditCategory(q),
  "/audit-primary-category/": (c, q) => c.getAuditPrimaryCategory(q),
  "/calendar-dates/": (c, q) => c.getCalendarDates(q),
  "/calendar-dates/export/": (c, q) => c.getCalendarDatesExport(q),
  "/candidate/{candidate_id}/": (c, q, p) => c.getCandidate(seg(p, "candidate_id"), q),
  "/candidate/{candidate_id}/committees/": (c, q, p) => c.getCandidateCommittees(seg(p, "candidate_id"), q),
  "/candidate/{candidate_id}/committees/history/": (c, q, p) =>
    c.getCandidateCommitteeHistory(seg(p, "candidate_id"), q),
  "/candidate/{candidate_id}/committees/history/{cycle}/": (c, q, p) =>
    c.getCandidateCommitteeHistoryByCycle(seg(p, "candidate_id"), num(p, "cycle"), q),
  "/candidate/{candidate_id}/filings/": (c, q, p) => c.getCandidateFilings(seg(p, "candidate_id"), q),
  "/candidate/{candidate_id}/history/": (c, q, p) => c.getCandidateHistory(seg(p, "candidate_id"), q),
  "/candidate/{candidate_id}/history/{cycle}/": (c, q, p) =>
    c.getCandidateHistoryByCycle(seg(p, "candidate_id"), num(p, "cycle"), q),
  "/candidate/{candidate_id}/totals/": (c, q, p) => c.getCandidateTotals(seg(p, "candidate_id"), q),
  "/candidates/": (c, q) => c.getCandidates(q),
  "/candidates/search/": (c, q) => c.getCandidatesSearch(q),
  "/candidates/totals/": (c, q) => c.getCandidatesTotals(q),
  "/candidates/totals/aggregates/": (c, q) => c.getCandidatesTotalsAggregates(q),
  "/candidates/totals/by_office/": (c, q) => c.getCandidatesTotalsByOffice(q),
  "/candidates/totals/by_office/by_party/": (c, q) => c.getCandidatesTotalsByOfficeByParty(q),
  "/committee/{committee_id}/": (c, q, p) => c.getCommittee(seg(p, "committee_id"), q),
  "/committee/{committee_id}/candidates/": (c, q, p) => c.getCommitteeCandidates(seg(p, "committee_id"), q),
  "/committee/{committee_id}/candidates/history/": (c, q, p) =>
    c.getCommitteeCandidatesHistory(seg(p, "committee_id"), q),
  "/committee/{committee_id}/candidates/history/{cycle}/": (c, q, p) =>
    c.getCommitteeCandidatesHistoryByCycle(seg(p, "committee_id"), num(p, "cycle"), q),
  "/committee/{committee_id}/filings/": (c, q, p) => c.getCommitteeFilings(seg(p, "committee_id"), q),
  "/committee/{committee_id}/history/": (c, q, p) => c.getCommitteeHistory(seg(p, "committee_id"), q),
  "/committee/{committee_id}/history/{cycle}/": (c, q, p) =>
    c.getCommitteeHistoryByCycle(seg(p, "committee_id"), num(p, "cycle"), q),
  "/committee/{committee_id}/reports/": (c, q, p) => c.getCommitteeReports(seg(p, "committee_id"), q),
  "/committee/{committee_id}/totals/": (c, q, p) => c.getCommitteeTotals(seg(p, "committee_id"), q),
  "/committees/": (c, q) => c.getCommittees(q),
  "/communication_costs/": (c, q) => c.getCommunicationCosts(q),
  "/communication_costs/aggregates/": (c, q) => c.getCommunicationCostsAggregates(q),
  "/communication_costs/by_candidate/": (c, q) => c.getCommunicationCostsByCandidate(q),
  "/communication_costs/totals/by_candidate/": (c, q) => c.getCommunicationCostsTotalsByCandidate(q),
  "/efile/filings/": (c, q) => c.getEfileFilings(q),
  "/efile/reports/house-senate/": (c, q) => c.getEfileReportsHouseSenate(q),
  "/efile/reports/pac-party/": (c, q) => c.getEfileReportsPacParty(q),
  "/efile/reports/presidential/": (c, q) => c.getEfileReportsPresidential(q),
  "/election-dates/": (c, q) => c.getElectionDates(q),
  "/electioneering/": (c, q) => c.getElectioneering(q),
  "/electioneering/aggregates/": (c, q) => c.getElectioneeringAggregates(q),
  "/electioneering/by_candidate/": (c, q) => c.getElectioneeringByCandidate(q),
  "/electioneering/totals/by_candidate/": (c, q) => c.getElectioneeringTotalsByCandidate(q),
  "/elections/": (c, q) => c.getElections(q),
  "/elections/search/": (c, q) => c.getElectionsSearch(q),
  "/elections/summary/": (c, q) => c.getElectionsSummary(q),
  "/filings/": (c, q) => c.getFilings(q),
  "/legal/search/": (c, q) => c.getLegalSearch(q),
  "/names/audit_candidates/": (c, q) => c.getNamesAuditCandidates(q),
  "/names/audit_committees/": (c, q) => c.getNamesAuditCommittees(q),
  "/names/candidates/": (c, q) => c.getNamesCandidates(q),
  "/names/committees/": (c, q) => c.getNamesCommittees(q),
  "/operations-log/": (c, q) => c.getOperationsLog(q),
  "/presidential/contributions/by_candidate/": (c, q) => c.getPresidentialContributionsByCandidate(q),
  "/presidential/contributions/by_size/": (c, q) => c.getPresidentialContributionsBySize(q),
  "/presidential/contributions/by_state/": (c, q) => c.getPresidentialContributionsByState(q),
  "/presidential/coverage_end_date/": (c, q) => c.getPresidentialCoverageEndDate(q),
  "/presidential/financial_summary/": (c, q) => c.getPresidentialFinancialSummary(q),
  "/rad-analyst/": (c, q) => c.getRadAnalyst(q),
  "/reporting-dates/": (c, q) => c.getReportingDates(q),
  "/reports/{entity_type}/": (c, q, p) => c.getReports(seg(p, "entity_type"), q),
  "/schedules/schedule_a/": (c, q) => c.getScheduleA(q),
  "/schedules/schedule_a/by_employer/": (c, q) => c.getScheduleAByEmployer(q),
  "/schedules/schedule_a/by_occupation/": (c, q) => c.getScheduleAByOccupation(q),
  "/schedules/schedule_a/by_size/": (c, q) => c.getScheduleABySize(q),
  "/schedules/schedule_a/by_size/by_candidate/": (c, q) => c.getScheduleABySizeByCandidate(q),
  "/schedules/schedule_a/by_state/": (c, q) => c.getScheduleAByState(q),
  "/schedules/schedule_a/by_state/by_candidate/": (c, q) => c.getScheduleAByStateByCandidate(q),
  "/schedules/schedule_a/by_state/by_candidate/totals/": (c, q) => c.getScheduleAByStateByCandidateTotals(q),
  "/schedules/schedule_a/by_state/totals/": (c, q) => c.getScheduleAByStateTotals(q),
  "/schedules/schedule_a/by_zip/": (c, q) => c.getScheduleAByZip(q),
  "/schedules/schedule_a/efile/": (c, q) => c.getScheduleAEfile(q),
  "/schedules/schedule_a/{sub_id}/": (c, q, p) => c.getScheduleABySubId(seg(p, "sub_id"), q),
  "/schedules/schedule_b/": (c, q) => c.getScheduleB(q),
  "/schedules/schedule_b/by_purpose/": (c, q) => c.getScheduleBByPurpose(q),
  "/schedules/schedule_b/by_recipient/": (c, q) => c.getScheduleBByRecipient(q),
  "/schedules/schedule_b/by_recipient_id/": (c, q) => c.getScheduleBByRecipientId(q),
  "/schedules/schedule_b/efile/": (c, q) => c.getScheduleBEfile(q),
  "/schedules/schedule_b/{sub_id}/": (c, q, p) => c.getScheduleBBySubId(seg(p, "sub_id"), q),
  "/schedules/schedule_c/": (c, q) => c.getScheduleC(q),
  "/schedules/schedule_c/{sub_id}/": (c, q, p) => c.getScheduleCBySubId(seg(p, "sub_id"), q),
  "/schedules/schedule_d/": (c, q) => c.getScheduleD(q),
  "/schedules/schedule_d/{sub_id}/": (c, q, p) => c.getScheduleDBySubId(seg(p, "sub_id"), q),
  "/schedules/schedule_e/": (c, q) => c.getScheduleE(q),
  "/schedules/schedule_e/by_candidate/": (c, q) => c.getScheduleEByCandidate(q),
  "/schedules/schedule_e/efile/": (c, q) => c.getScheduleEEfile(q),
  "/schedules/schedule_e/totals/by_candidate/": (c, q) => c.getScheduleETotalsByCandidate(q),
  "/schedules/schedule_f/": (c, q) => c.getScheduleF(q),
  "/schedules/schedule_f/{sub_id}/": (c, q, p) => c.getScheduleFBySubId(seg(p, "sub_id"), q),
  "/state-election-office/": (c, q) => c.getStateElectionOffice(q),
  "/totals/by_entity/": (c, q) => c.getTotalsByEntity(q),
  "/totals/inaugural_committees/by_contributor/": (c, q) => c.getTotalsInauguralCommitteesByContributor(q),
  "/totals/{entity_type}/": (c, q, p) => c.getTotals(seg(p, "entity_type"), q),
};

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown, secrets: readonly (string | undefined)[] = []): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safe = redactSecrets(message, secrets);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }],
    isError: true,
  };
}

async function execute(
  client: OrchidClient,
  path: string,
  caller: Caller,
  schema: z.ZodTypeAny,
  input: unknown
): Promise<McpToolResult> {
  const hostile = inspectInput(input);
  if (hostile !== null) {
    return { content: [{ type: "text", text: hostile }], isError: true };
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  const data = parsed.data as Record<string, unknown>;
  const pathNames = new Set(pathParamNames(path));
  const query: QueryBag = {};
  const params: PathBag = {};
  const secrets: (string | undefined)[] = [];
  for (const [key, value] of Object.entries(data)) {
    try {
      assertSafeKey(key);
    } catch (error) {
      return errorResult(error);
    }
    if (pathNames.has(key)) {
      if (typeof value === "string" || typeof value === "number") {
        params[key] = value;
      }
    } else if (isQueryValue(value)) {
      if (key === "api_key" && typeof value === "string") {
        secrets.push(value);
      }
      query[key] = value;
    }
  }
  try {
    return textResult(await caller(client, query, params));
  } catch (error) {
    return errorResult(error, secrets);
  }
}

function toolName(path: string): string {
  const cleaned = path
    .replace(/\{(\w+)\}/g, "$1")
    .split("/")
    .filter((segment) => segment.length > 0)
    .join("_")
    .replace(/[^a-zA-Z0-9_]/g, "_");
  return `get_${cleaned}`;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint): McpTool => {
    const schema = schemaFor(endpoint.path);
    const caller = CALLERS[endpoint.path];
    if (!caller) {
      throw new Error(`No SDK dispatcher registered for ${endpoint.method} ${endpoint.path}`);
    }
    return {
      name: toolName(endpoint.path),
      description: `OpenFEC ${endpoint.method} ${endpoint.path} (${endpoint.operationId}).`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: (input) => execute(client, endpoint.path, caller, schema, input),
    };
  });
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
