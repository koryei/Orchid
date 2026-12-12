import { z } from "zod";
import { ApiError, OpenStatesClient } from "./client";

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

/** Semantic MCP server exposing every operation of the Open States API v3. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-openstates.org-2021.11.12-openapi";
const SERVER_VERSION = "2021.11.12";

/** Keys that would let a payload rewrite object prototypes. */
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const MAX_INPUT_DEPTH = 8;
const MAX_INPUT_NODES = 5_000;
const MAX_INPUT_TEXT = 4_096;
const MAX_INPUT_ARRAY = 200;
const MAX_QUERY_TEXT = 512;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Raised when an MCP payload is structurally hostile (too deep, too big, polluting). */
export class UnsafeInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeInputError";
  }
}

/**
 * Walk an untrusted payload before schema validation: reject prototype-polluting
 * keys, exotic prototypes, control characters, oversized strings and deep nesting.
 */
export function assertSafeInput(value: unknown, depth = 0, budget = { nodes: 0 }): void {
  if (depth > MAX_INPUT_DEPTH) {
    throw new UnsafeInputError("Input nesting is too deep");
  }
  budget.nodes += 1;
  if (budget.nodes > MAX_INPUT_NODES) {
    throw new UnsafeInputError("Input is too large");
  }
  if (value === null || value === undefined) {
    return;
  }
  if (typeof value === "string") {
    if (value.length > MAX_INPUT_TEXT) {
      throw new UnsafeInputError("Input string is too long");
    }
    if (CONTROL_CHARS.test(value)) {
      throw new UnsafeInputError("Input string contains control characters");
    }
    return;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_INPUT_ARRAY) {
      throw new UnsafeInputError("Input array is too long");
    }
    for (const item of value) {
      assertSafeInput(item, depth + 1, budget);
    }
    return;
  }
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    const proto = Object.getPrototypeOf(record) as unknown;
    if (proto !== Object.prototype && proto !== null) {
      throw new UnsafeInputError("Input object has an unexpected prototype");
    }
    for (const key of Object.keys(record)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new UnsafeInputError(`Forbidden input key: ${key}`);
      }
      assertSafeInput(record[key], depth + 1, budget);
    }
    return;
  }
  throw new UnsafeInputError("Unsupported input type");
}

/** A bounded, control-character-free string. */
const printable = (label: string, max: number): z.ZodString =>
  z
    .string()
    .min(1)
    .max(max)
    .regex(/^[^\u0000-\u001f\u007f]*$/, `${label} must not contain control characters`);

const shortText = (label: string): z.ZodString => printable(label, MAX_QUERY_TEXT);

/**
 * Identifier segment shared by path parameters.
 * Jurisdiction names contain spaces and OCD IDs contain slashes, so both are allowed.
 * Traversal sequences and backslashes are rejected.
 */
const segment = (label: string, example: string, pattern: RegExp): z.ZodTypeAny =>
  z
    .string()
    .min(1)
    .max(255)
    .regex(pattern, `${label} must be a plain identifier`)
    .refine((value) => !value.includes(".."), `${label} must not contain path traversal`)
    .describe(`${label} (example: ${example})`);

const ocdId = (label: string, prefix: string): z.ZodTypeAny =>
  z
    .string()
    .min(1)
    .max(255)
    .regex(/^[A-Za-z0-9][A-Za-z0-9 ._:/-]*$/, `${label} must be a plain identifier`)
    .refine((value) => value.startsWith(prefix), `${label} must start with ${prefix}`)
    .refine((value) => !value.includes(".."), `${label} must not contain path traversal`)
    .describe(`${label} (example: ${prefix}12345678-0000-1111-2222-333344445555)`);

const apikey = shortText("apikey").optional().describe("API key as a query parameter.");
const page = z.number().int().min(1).optional().describe("Page number, starting at 1.");
const perPage = z.number().int().min(1).max(200).optional().describe("Results per page.");
const idList = (label: string): z.ZodTypeAny =>
  z.array(printable(label, 255)).max(50).optional().describe(label);

const billInclude = z
  .array(
    z.enum([
      "sponsorships",
      "abstracts",
      "other_titles",
      "other_identifiers",
      "actions",
      "sources",
      "documents",
      "versions",
      "votes",
      "related_bills",
    ])
  )
  .max(20)
  .optional()
  .describe("Additional bill information to embed in the response.");

const committeeInclude = z
  .array(z.enum(["memberships", "links", "sources"]))
  .max(10)
  .optional()
  .describe("Additional committee information to embed in the response.");

const eventInclude = z
  .array(z.enum(["links", "sources", "media", "documents", "participants", "agenda"]))
  .max(10)
  .optional()
  .describe("Additional event information to embed in the response.");

const jurisdictionInclude = z
  .array(z.enum(["organizations", "legislative_sessions", "latest_runs"]))
  .max(10)
  .optional()
  .describe("Additional jurisdiction information to embed in the response.");

const personInclude = z
  .array(z.enum(["other_names", "other_identifiers", "links", "sources", "offices"]))
  .max(10)
  .optional()
  .describe("Additional person information to embed in the response.");

const emptySchema = z.object({}).strict();

const billsSearchSchema = z
  .object({
    jurisdiction: shortText("jurisdiction").optional().describe("Jurisdiction name or ID."),
    session: shortText("session").optional().describe("Legislative session identifier."),
    chamber: shortText("chamber").optional().describe("Chamber of origination."),
    identifier: idList("Bill identifiers to match."),
    classification: shortText("classification").optional().describe("Bill classification, e.g. bill."),
    subject: idList("Subjects to match."),
    updated_since: shortText("updated_since").optional().describe("Only bills updated since this date."),
    created_since: shortText("created_since").optional().describe("Only bills created since this date."),
    action_since: shortText("action_since").optional().describe("Only bills with an action since this date."),
    sort: z
      .enum([
        "updated_asc",
        "updated_desc",
        "first_action_asc",
        "first_action_desc",
        "latest_action_asc",
        "latest_action_desc",
      ])
      .optional()
      .describe("Sort order for results."),
    sponsor: shortText("sponsor").optional().describe("Sponsor name or person ID."),
    sponsor_classification: shortText("sponsor_classification")
      .optional()
      .describe("Sponsorship classification."),
    q: shortText("q").optional().describe("Full text search term."),
    include: billInclude,
    page,
    per_page: perPage,
    apikey,
  })
  .strict();

const billDetailShape = { include: billInclude, apikey };

const billByIdSchema = z
  .object({ openstates_bill_id: ocdId("openstates_bill_id", "ocd-bill/"), ...billDetailShape })
  .strict();

const billSchema = z
  .object({
    jurisdiction: segment("jurisdiction", "North Carolina", /^[A-Za-z0-9][A-Za-z0-9 ._:/-]*$/),
    session: segment("session", "2019", /^[A-Za-z0-9][A-Za-z0-9._:-]*$/),
    bill_id: segment("bill_id", "HB1105", /^[A-Za-z0-9][A-Za-z0-9._:-]*$/),
    ...billDetailShape,
  })
  .strict();

const committeesSchema = z
  .object({
    jurisdiction: shortText("jurisdiction").optional().describe("Jurisdiction name or ID."),
    classification: z
      .enum(["committee", "subcommittee"])
      .optional()
      .describe("Committee classification."),
    parent: shortText("parent").optional().describe("ocd-organization ID of the parent committee."),
    chamber: z
      .enum(["legislature", "executive", "lower", "upper", "government"])
      .optional()
      .describe("Chamber of the committee."),
    include: committeeInclude,
    page,
    per_page: perPage,
    apikey,
  })
  .strict();

const committeeSchema = z
  .object({
    committee_id: ocdId("committee_id", "ocd-organization/"),
    include: committeeInclude,
    apikey,
  })
  .strict();

const eventsSchema = z
  .object({
    jurisdiction: shortText("jurisdiction").optional().describe("Jurisdiction name or ID."),
    deleted: z.boolean().optional().describe("Include events marked as deleted."),
    before: shortText("before").optional().describe("Only events starting before this datetime."),
    after: shortText("after").optional().describe("Only events starting after this datetime."),
    require_bills: z.boolean().optional().describe("Only events with associated bills."),
    include: eventInclude,
    page,
    per_page: perPage,
    apikey,
  })
  .strict();

const eventSchema = z
  .object({ event_id: ocdId("event_id", "ocd-event/"), include: eventInclude, apikey })
  .strict();

const jurisdictionsSchema = z
  .object({
    classification: z
      .enum(["state", "municipality", "country"])
      .optional()
      .describe("Jurisdiction classification filter."),
    include: jurisdictionInclude,
    page,
    per_page: perPage,
    apikey,
  })
  .strict();

const jurisdictionSchema = z
  .object({
    jurisdiction_id: ocdId("jurisdiction_id", "ocd-jurisdiction/"),
    include: jurisdictionInclude,
    apikey,
  })
  .strict();

const peopleSchema = z
  .object({
    jurisdiction: shortText("jurisdiction").optional().describe("Jurisdiction name or ID."),
    name: shortText("name").optional().describe("Case-insensitive name match."),
    id: idList("Person IDs to match."),
    org_classification: z
      .enum(["legislature", "executive", "lower", "upper", "government"])
      .optional()
      .describe("Current role classification."),
    district: shortText("district").optional().describe("District name."),
    include: personInclude,
    page,
    per_page: perPage,
    apikey,
  })
  .strict();

const peopleGeoSchema = z
  .object({
    lat: z.number().finite().min(-90).max(90).describe("Latitude of the point."),
    lng: z.number().finite().min(-180).max(180).describe("Longitude of the point."),
    include: personInclude,
    apikey,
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
    assertSafeInput(input);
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
export function createMcpTools(client: OpenStatesClient): readonly McpTool[] {
  return [
    {
      name: "bills_search",
      description:
        "Search bills matching the given criteria. Requires a jurisdiction or a full text query (q).",
      method: "GET",
      path: "/bills",
      operationId: "bills_search_bills_get",
      inputSchema: billsSearchSchema,
      handler: (input) => run(billsSearchSchema, input, async (parsed) => client.searchBills(parsed)),
    },
    {
      name: "bill_detail_by_id",
      description: "Obtain bill information by internal ID in the format ocd-bill/*uuid*.",
      method: "GET",
      path: "/bills/ocd-bill/{openstates_bill_id}",
      operationId: "bill_detail_by_id_bills_ocd_bill__openstates_bill_id__get",
      inputSchema: billByIdSchema,
      handler: (input) =>
        run(billByIdSchema, input, async (parsed) =>
          client.getBillById(parsed.openstates_bill_id, {
            include: parsed.include,
            apikey: parsed.apikey,
          })
        ),
    },
    {
      name: "bill_detail",
      description: "Obtain bill information based on (jurisdiction, session, bill_id).",
      method: "GET",
      path: "/bills/{jurisdiction}/{session}/{bill_id}",
      operationId: "bill_detail_bills__jurisdiction___session___bill_id__get",
      inputSchema: billSchema,
      handler: (input) =>
        run(billSchema, input, async (parsed) =>
          client.getBill(parsed.jurisdiction, parsed.session, parsed.bill_id, {
            include: parsed.include,
            apikey: parsed.apikey,
          })
        ),
    },
    {
      name: "committee_list",
      description: "List committees, filtered by jurisdiction, classification, parent or chamber.",
      method: "GET",
      path: "/committees",
      operationId: "committee_list_committees_get",
      inputSchema: committeesSchema,
      handler: (input) =>
        run(committeesSchema, input, async (parsed) => client.listCommittees(parsed)),
    },
    {
      name: "committee_detail",
      description: "Get details on a single committee by its ocd-organization ID.",
      method: "GET",
      path: "/committees/{committee_id}",
      operationId: "committee_detail_committees__committee_id__get",
      inputSchema: committeeSchema,
      handler: (input) =>
        run(committeeSchema, input, async (parsed) =>
          client.getCommittee(parsed.committee_id, {
            include: parsed.include,
            apikey: parsed.apikey,
          })
        ),
    },
    {
      name: "event_list",
      description: "List events, optionally filtered by jurisdiction, date window or bill presence.",
      method: "GET",
      path: "/events",
      operationId: "event_list_events_get",
      inputSchema: eventsSchema,
      handler: (input) => run(eventsSchema, input, async (parsed) => client.listEvents(parsed)),
    },
    {
      name: "event_detail",
      description: "Get details on a single event by its ocd-event ID.",
      method: "GET",
      path: "/events/{event_id}",
      operationId: "event_detail_events__event_id__get",
      inputSchema: eventSchema,
      handler: (input) =>
        run(eventSchema, input, async (parsed) =>
          client.getEvent(parsed.event_id, { include: parsed.include, apikey: parsed.apikey })
        ),
    },
    {
      name: "jurisdiction_list",
      description:
        "Get the list of supported jurisdictions, a jurisdiction is a state or municipality.",
      method: "GET",
      path: "/jurisdictions",
      operationId: "jurisdiction_list_jurisdictions_get",
      inputSchema: jurisdictionsSchema,
      handler: (input) =>
        run(jurisdictionsSchema, input, async (parsed) => client.listJurisdictions(parsed)),
    },
    {
      name: "jurisdiction_detail",
      description: "Get details on a single jurisdiction (e.g. state or municipality).",
      method: "GET",
      path: "/jurisdictions/{jurisdiction_id}",
      operationId: "jurisdiction_detail_jurisdictions__jurisdiction_id__get",
      inputSchema: jurisdictionSchema,
      handler: (input) =>
        run(jurisdictionSchema, input, async (parsed) =>
          client.getJurisdiction(parsed.jurisdiction_id, {
            include: parsed.include,
            apikey: parsed.apikey,
          })
        ),
    },
    {
      name: "metrics",
      description: "Endpoint that serves Prometheus metrics for the Open States API.",
      method: "GET",
      path: "/metrics",
      operationId: "metrics_metrics_get",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getMetrics()),
    },
    {
      name: "people_search",
      description:
        "Get the list of people matching the selected criteria. Requires jurisdiction, name or id.",
      method: "GET",
      path: "/people",
      operationId: "people_search_people_get",
      inputSchema: peopleSchema,
      handler: (input) => run(peopleSchema, input, async (parsed) => client.searchPeople(parsed)),
    },
    {
      name: "people_geo",
      description:
        "Get the list of people currently representing a given location (state legislators and US Congress).",
      method: "GET",
      path: "/people.geo",
      operationId: "people_geo_people_geo_get",
      inputSchema: peopleGeoSchema,
      handler: (input) =>
        run(peopleGeoSchema, input, async (parsed) =>
          client.getPeopleByGeo({
            lat: parsed.lat,
            lng: parsed.lng,
            include: parsed.include,
            apikey: parsed.apikey,
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OpenStatesClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OpenStatesClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OpenStatesClient());
