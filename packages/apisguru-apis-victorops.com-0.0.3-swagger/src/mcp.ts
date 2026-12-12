import { z } from "zod";
import { ApiError, OrchidClient, SDK_ROUTES, type ClientOptions, type RouteDescriptor } from "./client";
import { guarded, jsonBody, queryValue } from "./guard";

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

/** Semantic MCP server exposing every operation of the VictorOps API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-victorops.com-0.0.3-swagger";
const SERVER_VERSION = "0.0.3";

/** Path parameter descriptions keyed by parameter name. */
const PARAM_DESCRIPTIONS: Readonly<Record<string, string>> = {
  uuid: "The VictorOps uuid of the alert",
  maintenancemodeid: "The id of the active maintenance mode",
  publicId: "The publicId of the scheduled override",
  policySlug: "The policySlug of the assignment",
  policy: "The VictorOps policy 'slug'",
  username: "The VictorOps username",
  step: "Paging policy step",
  rule: "Rule for a paging policy step",
  team: "The VictorOps team 'slug'",
  user: "The VictorOps user ID",
  contactId: "The unique contact identifier",
};

/** Integer path parameters (everything else is a string). */
const NUMERIC_PARAMS = new Set(["step", "rule"]);

/** Query parameter schemas keyed by name. */
const QUERY_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  daysForward: z.number().min(0).max(30).optional().describe("Days to include in returned schedule (30 max)"),
  daysSkip: z.number().min(0).max(90).optional().describe("Days to skip before computing the schedule (90 max)"),
  step: z.number().min(0).max(3).optional().describe("Step of escalation policy (3 max)"),
  offset: z.number().optional().describe("The offset within the set of matching incidents"),
  limit: z.number().max(100).optional().describe("The maximum number of matching incidents to return (100 max)"),
  entityId: z.string().max(512).optional().describe("The entity ID involved in the incident"),
  incidentNumber: z.string().max(512).optional().describe("Incident number(s), e.g. 4,5,20:50"),
  startedAfter: z.string().max(64).optional().describe("Return incidents started after this ISO8601 timestamp"),
  startedBefore: z.string().max(64).optional().describe("Return incidents started before this ISO8601 timestamp"),
  host: z.string().max(512).optional().describe("The host involved in the incident (comma separated)"),
  service: z.string().max(512).optional().describe("The service involved in the incident (comma separated)"),
  currentPhase: z.string().max(128).optional().describe("resolved, triggered or acknowledged (comma separated)"),
  routingKey: z.string().max(512).optional().describe("The original routing of the incident"),
  start: z.string().max(64).optional().describe("Return shift changes occurring after this ISO8601 timestamp"),
  end: z.string().max(64).optional().describe("Return shift changes occurring before this ISO8601 timestamp"),
  userName: z.string().max(256).optional().describe("Limit shift changes to this VictorOps user ID"),
};

/** Query parameter order for operations that accept a query string. */
const QUERY_ORDER: Readonly<Record<string, readonly string[]>> = {
  getTeamOnCallSchedule: ["daysForward", "daysSkip", "step"],
  getTeamOnCallScheduleV2: ["daysForward", "daysSkip", "step"],
  getUserOnCallSchedule: ["daysForward", "daysSkip", "step"],
  getUserOnCallScheduleV2: ["daysForward", "daysSkip", "step"],
  searchIncidents: [
    "offset",
    "limit",
    "entityId",
    "incidentNumber",
    "startedAfter",
    "startedBefore",
    "host",
    "service",
    "currentPhase",
  ],
  searchIncidentsV2: [
    "offset",
    "limit",
    "entityId",
    "incidentNumber",
    "startedAfter",
    "startedBefore",
    "host",
    "service",
    "currentPhase",
    "routingKey",
  ],
  getTeamShiftChanges: ["start", "end", "userName"],
};

/** Short human descriptions keyed by operationId. */
const DESCRIPTIONS: Readonly<Record<string, string>> = {
  getAlert: "Retrieve the details of an alert sent to VictorOps.",
  getIncidents: "Get currently open, acknowledged and recently resolved incidents.",
  createIncident: "Create a new incident replicating the manual incident creation process.",
  ackIncidents: "Acknowledge an incident or list of incidents.",
  ackIncidentsByUser: "Acknowledge all incidents for which a user was paged.",
  resolveIncidentsByUser: "Resolve all incidents for which a user was paged.",
  rerouteIncidents: "Reroute one or more incidents to new users and/or escalation policies.",
  resolveIncidents: "Resolve an incident or list of incidents.",
  getMaintenanceMode: "Get an organization's current maintenance mode state.",
  startMaintenanceMode: "Start maintenance mode for routing keys (or globally when names is empty).",
  endMaintenanceMode: "End maintenance mode for routing keys.",
  getOnCallUsers: "Get all on-call users and teams for the organization.",
  listRoutingKeys: "List routing keys with their associated teams.",
  listOverrides: "List all scheduled overrides on the organization.",
  createOverride: "Create a new scheduled override (ISO8601 start and end dates).",
  deleteOverride: "Delete a scheduled override.",
  getOverride: "Get the specified scheduled override.",
  listOverrideAssignments: "Get the assignments for a scheduled override.",
  deleteOverrideAssignment: "Delete the assignment of a scheduled override for a policy slug.",
  getOverrideAssignment: "Get the assignment of a scheduled override for a policy slug.",
  updateOverrideAssignment: "Update the assignment of a scheduled override for a policy slug.",
  getEscalationPolicies: "Retrieve a list of escalation policy information.",
  getContactTypes: "Get the available contact types (email, phone).",
  getNotificationTypes: "Get the available notification types (push, email, sms, phone).",
  getTimeoutTypes: "Get the available timeout values for paging policies.",
  takeOnCallForPolicy: "Create an on-call override by replacing the on-call user of an escalation policy.",
  getUserPagingPolicy: "Get all paging policy steps for a user.",
  createPagingPolicyStep: "Create a paging policy step for a user.",
  getPagingPolicyStep: "Get one paging policy step.",
  createPagingPolicyStepRule: "Create a rule for a paging policy step.",
  updatePagingPolicyStep: "Update a paging policy step.",
  deletePagingPolicyStepRule: "Delete a rule from a paging policy step.",
  getPagingPolicyStepRule: "Get a rule from a paging policy step.",
  updatePagingPolicyStepRule: "Update a rule for a paging policy step.",
  listTeams: "Get a list of teams for your organization.",
  addTeam: "Add a team to your organization.",
  removeTeam: "Remove a team from your organization.",
  getTeam: "Get the information for the specified team.",
  updateTeam: "Update the designated team.",
  getTeamAdmins: "Retrieve a list of team admins for a team.",
  listTeamMembers: "Retrieve a list of members for a team.",
  addTeamMember: "Add a team member to your team.",
  removeTeamMember: "Remove a team member from your team.",
  getTeamOnCallSchedule: "Get the on-call schedule for a team, including overrides (v1, deprecated upstream).",
  takeOnCallForTeam: "Replace the currently on-call user of a team (deprecated upstream).",
  getTeamPolicies: "Get the escalation policies for the specified team.",
  listUsers: "Get a list of users for your organization.",
  addUser: "Add a user to your organization.",
  removeUser: "Remove a user from your organization, optionally with a replacement.",
  getUser: "Get the information for the specified user.",
  updateUser: "Update the designated user.",
  getContactMethods: "Get all contact methods (devices, emails, phones) for a user.",
  getContactDevices: "Get all contact devices for a user.",
  deleteContactDevice: "Delete a contact device for a user.",
  getContactDevice: "Get the indicated contact device for a user.",
  updateContactDevice: "Update a contact device for a user.",
  getContactEmails: "Get the contact emails for a user.",
  createContactEmail: "Create a contact email for a user.",
  deleteContactEmail: "Delete the indicated contact email for a user.",
  getContactEmail: "Get the indicated contact email for a user.",
  getContactPhones: "Get the contact phones for a user.",
  createContactPhone: "Create a contact phone for a user.",
  deleteContactPhone: "Delete the indicated contact phone for a user.",
  getContactPhone: "Get the indicated contact phone for a user.",
  getUserOnCallSchedule: "Get the on-call schedule for a user across all teams (v1, deprecated upstream).",
  getUserPolicies: "Get the paging policies configured for a user.",
  getUserTeams: "Retrieve the user's team membership.",
  getTeamOnCallScheduleV2: "Get the on-call schedule for a team, including overrides (v2).",
  getUserOnCallScheduleV2: "Get the on-call schedule for a user across all teams (v2).",
  searchIncidents: "Search incident history with date ranges and filters (v1, deprecated upstream).",
  getTeamShiftChanges: "A list of user shift changes for a team over a time interval.",
  searchIncidentsV2: "Search incident history with date ranges, filters and routing key (v2).",
};

/** `getAlert` → `get_alert`. */
function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

/** Query schema for one operation, or `undefined` when it takes none. */
function querySchema(operationId: string): z.ZodTypeAny | undefined {
  const names = QUERY_ORDER[operationId];
  if (names === undefined) {
    return undefined;
  }
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of names) {
    const schema = QUERY_SCHEMAS[name];
    if (schema !== undefined) {
      shape[name] = schema;
    }
  }
  return z.object(shape).strict().optional().describe("Query string parameters");
}

/** Build the strict Zod input schema for one route. */
export function schemaFor(route: RouteDescriptor): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of route.pathParams) {
    const description = PARAM_DESCRIPTIONS[name] ?? `The ${name} path parameter`;
    shape[name] = NUMERIC_PARAMS.has(name)
      ? z.number().int().describe(description)
      : z.string().min(1).max(512).describe(description);
  }
  if (route.hasBody) {
    shape.body = jsonBody.describe("JSON request body as defined by the OpenAPI schema");
  }
  if (route.hasQuery) {
    const query = querySchema(route.operationId);
    if (query !== undefined) {
      shape.query = query;
    }
  }
  return guarded(z.object(shape).strict());
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : data === undefined ? "" : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

/** Error result that never echoes credentials or raw input back to the caller. */
function errorResult(error: unknown): McpToolResult {
  if (error instanceof ApiError) {
    return { content: [{ type: "text", text: `${error.status}: ${error.message}` }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Invalid input";
  return { content: [{ type: "text", text: `Invalid input: ${message}` }], isError: true };
}

/** Validate then execute a tool call. */
async function run(
  schema: z.ZodTypeAny,
  input: unknown,
  execute: (parsed: Record<string, unknown>) => Promise<unknown>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = issue === undefined ? "" : issue.path.join(".");
    const message = issue === undefined ? "Invalid input" : issue.message;
    const text = path === "" ? message : `${path}: ${message}`;
    return { content: [{ type: "text", text: `Invalid input: ${text}` }], isError: true };
  }
  try {
    return textResult(await execute(parsed.data as Record<string, unknown>));
  } catch (error) {
    return errorResult(error);
  }
}

/** Query object for a parsed MCP input, skipping undefined values. */
function queryOf(route: RouteDescriptor, parsed: Record<string, unknown>): Record<string, string | number | boolean> {
  const source = (parsed.query ?? {}) as Record<string, unknown>;
  const out: Record<string, string | number | boolean> = {};
  for (const name of QUERY_ORDER[route.operationId] ?? []) {
    const value = source[name];
    if (value === undefined || value === null) {
      continue;
    }
    const checked = queryValue.safeParse(value);
    if (checked.success) {
      out[name] = checked.data;
    }
  }
  return out;
}

/** Build one MCP tool from a route descriptor and a client. */
function buildTool(route: RouteDescriptor, client: OrchidClient): McpTool {
  const schema = schemaFor(route);
  const name = toolName(route.operationId);
  const description = `${DESCRIPTIONS[route.operationId] ?? route.operationId} (${route.method} ${route.path})`;
  return {
    name,
    description,
    method: route.method,
    path: route.path,
    operationId: route.operationId,
    inputSchema: schema,
    handler: (input) =>
      run(schema, input, async (parsed) => {
        const path: Record<string, string | number> = {};
        for (const param of route.pathParams) {
          const value = parsed[param];
          path[param] = typeof value === "number" ? value : String(value ?? "");
        }
        const params: {
          path: Record<string, string | number>;
          query?: Record<string, string | number | boolean>;
          body?: unknown;
        } = { path };
        if (route.hasBody) {
          params.body = parsed.body;
        }
        if (route.hasQuery) {
          params.query = queryOf(route, parsed);
        }
        return client.request<unknown>(route.method, route.path, params);
      }),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ROUTES.map((route) => buildTool(route, client));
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
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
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
