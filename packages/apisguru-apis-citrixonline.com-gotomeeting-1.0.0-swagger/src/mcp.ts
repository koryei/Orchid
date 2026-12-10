import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AttendeeByGroup,
  type AttendeeByMeeting,
  type AttendeeByOrganizer,
  type ClientOptions,
  type Group,
  type HistoricalMeeting,
  type HistoricalMeetingByGroup,
  type HistoryMeetingByGroup,
  type MeetingByOrganizer,
  type MeetingById,
  type MeetingCreated,
  type MeetingHistory,
  type MeetingReqCreate,
  type MeetingReqUpdate,
  type MeetingType,
  type Organizer,
  type OrganizerByGroup,
  type OrganizerReq,
  type OrganizerShort,
  type OrganizerStatus,
  type Product,
  type StartUrl,
  type UpcomingMeeting,
  type UpcomingMeetingByGroup,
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

/** Semantic MCP server exposing every operation of the GoToMeeting API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-citrixonline.com-gotomeeting-1.0.0-swagger";
const SERVER_VERSION = "1.0.0";

const productSchema = z.enum(["G2M", "G2T", "G2W", "OPENVOICE"]);
const meetingTypeSchema = z.enum(["immediate", "recurring", "scheduled"]);
const organizerKeySchema = z.number().int().describe("The key of the organizer");
const groupKeySchema = z.number().int().describe("The key of the group");
const meetingIdSchema = z.number().int().describe("The meeting ID");
const dateTimeSchema = z.string().min(1).describe("ISO8601 UTC timestamp, e.g. 2015-07-01T22:00:00Z");

const organizerReqSchema: z.ZodType<OrganizerReq> = z
  .object({
    organizerEmail: z.string().min(3).describe("The email address of the organizer"),
    firstName: z.string().min(1).describe("The first name of the organizer"),
    lastName: z.string().min(1).describe("The surname of the organizer"),
    productType: productSchema.describe("The product the organizer is provisioned for"),
  })
  .strict();

const organizerStatusSchema: z.ZodType<OrganizerStatus> = z
  .object({
    productType: productSchema.optional().describe("Product to add for the organizer"),
    status: z.literal("suspended").optional().describe("Use 'suspended' to remove all products"),
  })
  .strict();

const meetingReqCreateSchema: z.ZodType<MeetingReqCreate> = z
  .object({
    subject: z.string().min(1).max(100).describe("The subject of the meeting, 100 characters maximum"),
    starttime: dateTimeSchema.describe("The starting time of the meeting"),
    endtime: dateTimeSchema.describe("The ending time of the meeting"),
    passwordrequired: z.boolean().describe("Indicates whether a password is required to join"),
    conferencecallinfo: z.string().min(1).describe("Audio options: PSTN, Free, Hybrid, Private or VoIP"),
    timezonekey: z.string().describe("DEPRECATED. Must be provided and set to empty string ''"),
    meetingtype: meetingTypeSchema.describe("The meeting type"),
  })
  .strict();

const meetingReqUpdateSchema: z.ZodType<MeetingReqUpdate> = meetingReqCreateSchema;

const emptySchema = z.object({}).strict();
const rangeSchema = z.object({ startDate: dateTimeSchema, endDate: dateTimeSchema }).strict();

interface ToolSpec<Schema extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: Schema;
  execute: (input: z.infer<Schema>) => Promise<unknown>;
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
  }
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
    return errorResult(new Error(parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function buildTools(client: OrchidClient): readonly McpTool[] {
  const specs: readonly ToolSpec<z.ZodTypeAny>[] = [
    {
      name: "get_groups",
      description: "List all groups for an account (admin role required) from GET /groups.",
      method: "GET",
      path: "/groups",
      operationId: "getGroups",
      inputSchema: emptySchema,
      execute: async (): Promise<Group[]> => client.getGroups(),
    },
    {
      name: "get_group_attendees",
      description:
        "Returns all attendees for all meetings within a date range held by organizers of a group (admin role, max 50 organizers) from GET /groups/{groupKey}/attendees.",
      method: "GET",
      path: "/groups/{groupKey}/attendees",
      operationId: "getGroupAttendees",
      inputSchema: z
        .object({ groupKey: groupKeySchema, startDate: dateTimeSchema.optional(), endDate: dateTimeSchema.optional() })
        .strict(),
      execute: async (input): Promise<AttendeeByGroup[]> =>
        client.getGroupAttendees({
          groupKey: input.groupKey as number,
          startDate: input.startDate as string | undefined,
          endDate: input.endDate as string | undefined,
        }),
    },
    {
      name: "get_group_historical_meetings",
      description:
        "Get historical meetings for a group started within a date range (admin role) from GET /groups/{groupKey}/historicalMeetings.",
      method: "GET",
      path: "/groups/{groupKey}/historicalMeetings",
      operationId: "getGroupHistoricalMeetings",
      inputSchema: z.object({ groupKey: groupKeySchema, startDate: dateTimeSchema, endDate: dateTimeSchema }).strict(),
      execute: async (input): Promise<HistoricalMeetingByGroup[]> =>
        client.getGroupHistoricalMeetings({
          groupKey: input.groupKey as number,
          startDate: input.startDate as string,
          endDate: input.endDate as string,
        }),
    },
    {
      name: "get_group_meetings",
      description:
        "DEPRECATED: get meetings for a group with optional history date range. Prefer get_group_historical_meetings / get_group_upcoming_meetings. GET /groups/{groupKey}/meetings.",
      method: "GET",
      path: "/groups/{groupKey}/meetings",
      operationId: "getGroupMeetings",
      inputSchema: z
        .object({ groupKey: groupKeySchema, history: z.boolean(), startDate: dateTimeSchema, endDate: dateTimeSchema })
        .strict(),
      execute: async (input): Promise<HistoryMeetingByGroup[]> =>
        client.getGroupMeetings({
          groupKey: input.groupKey as number,
          history: input.history as boolean,
          startDate: input.startDate as string,
          endDate: input.endDate as string,
        }),
    },
    {
      name: "get_group_organizers",
      description: "Returns all organizers within a group (admin role) from GET /groups/{groupKey}/organizers.",
      method: "GET",
      path: "/groups/{groupKey}/organizers",
      operationId: "getGroupOrganizers",
      inputSchema: z.object({ groupKey: groupKeySchema }).strict(),
      execute: async (input): Promise<OrganizerByGroup[]> =>
        client.getGroupOrganizers({ groupKey: input.groupKey as number }),
    },
    {
      name: "create_group_organizer",
      description:
        "Creates a new organizer in a group and emails the address in the request (admin role) via POST /groups/{groupKey}/organizers.",
      method: "POST",
      path: "/groups/{groupKey}/organizers",
      operationId: "createGroupOrganizer",
      inputSchema: z.object({ groupKey: groupKeySchema, body: organizerReqSchema }).strict(),
      execute: async (input): Promise<OrganizerShort[]> =>
        client.createGroupOrganizer({ groupKey: input.groupKey as number, body: input.body as OrganizerReq }),
    },
    {
      name: "get_group_upcoming_meetings",
      description:
        "Get upcoming meetings for a group (admin role, max 50 organizers) from GET /groups/{groupKey}/upcomingMeetings.",
      method: "GET",
      path: "/groups/{groupKey}/upcomingMeetings",
      operationId: "getGroupUpcomingMeetings",
      inputSchema: z.object({ groupKey: groupKeySchema }).strict(),
      execute: async (input): Promise<UpcomingMeetingByGroup[]> =>
        client.getGroupUpcomingMeetings({ groupKey: input.groupKey as number }),
    },
    {
      name: "get_historical_meetings",
      description:
        "Get historical meetings started within a date range for the authenticated organizer from GET /historicalMeetings.",
      method: "GET",
      path: "/historicalMeetings",
      operationId: "getHistoricalMeetings",
      inputSchema: rangeSchema,
      execute: async (input): Promise<HistoricalMeeting[]> =>
        client.getHistoricalMeetings({ startDate: input.startDate as string, endDate: input.endDate as string }),
    },
    {
      name: "get_meetings",
      description:
        "DEPRECATED: get historical meetings of the authenticated organizer within a date range from GET /meetings.",
      method: "GET",
      path: "/meetings",
      operationId: "getMeetings",
      inputSchema: z
        .object({ history: z.boolean().optional(), startDate: dateTimeSchema.optional(), endDate: dateTimeSchema.optional() })
        .strict(),
      execute: async (input): Promise<MeetingHistory[]> =>
        client.getMeetings({
          history: input.history as boolean | undefined,
          startDate: input.startDate as string | undefined,
          endDate: input.endDate as string | undefined,
        }),
    },
    {
      name: "create_meeting",
      description: "Create a new meeting based on the parameters specified via POST /meetings.",
      method: "POST",
      path: "/meetings",
      operationId: "createMeeting",
      inputSchema: z.object({ body: meetingReqCreateSchema }).strict(),
      execute: async (input): Promise<MeetingCreated[]> =>
        client.createMeeting({ body: input.body as MeetingReqCreate }),
    },
    {
      name: "delete_meeting",
      description: "Deletes the meeting identified by meetingId via DELETE /meetings/{meetingId}.",
      method: "DELETE",
      path: "/meetings/{meetingId}",
      operationId: "deleteMeeting",
      inputSchema: z.object({ meetingId: meetingIdSchema }).strict(),
      execute: async (input): Promise<void> => client.deleteMeeting({ meetingId: input.meetingId as number }),
    },
    {
      name: "get_meeting",
      description: "Returns the meeting details for the specified meeting from GET /meetings/{meetingId}.",
      method: "GET",
      path: "/meetings/{meetingId}",
      operationId: "getMeeting",
      inputSchema: z.object({ meetingId: meetingIdSchema }).strict(),
      execute: async (input): Promise<MeetingById[]> => client.getMeeting({ meetingId: input.meetingId as number }),
    },
    {
      name: "update_meeting",
      description: "Updates an existing meeting specified by meetingId via PUT /meetings/{meetingId}.",
      method: "PUT",
      path: "/meetings/{meetingId}",
      operationId: "updateMeeting",
      inputSchema: z.object({ meetingId: meetingIdSchema, body: meetingReqUpdateSchema }).strict(),
      execute: async (input): Promise<void> =>
        client.updateMeeting({ meetingId: input.meetingId as number, body: input.body as MeetingReqUpdate }),
    },
    {
      name: "get_meeting_attendees",
      description:
        "List all attendees for a specified historical meetingId from GET /meetings/{meetingId}/attendees.",
      method: "GET",
      path: "/meetings/{meetingId}/attendees",
      operationId: "getMeetingAttendees",
      inputSchema: z.object({ meetingId: meetingIdSchema }).strict(),
      execute: async (input): Promise<AttendeeByMeeting[]> =>
        client.getMeetingAttendees({ meetingId: input.meetingId as number }),
    },
    {
      name: "start_meeting",
      description: "Returns a host URL that can be used to start a meeting from GET /meetings/{meetingId}/start.",
      method: "GET",
      path: "/meetings/{meetingId}/start",
      operationId: "startMeeting",
      inputSchema: z.object({ meetingId: meetingIdSchema }).strict(),
      execute: async (input): Promise<StartUrl> => client.startMeeting({ meetingId: input.meetingId as number }),
    },
    {
      name: "delete_organizer_by_email",
      description: "Deletes the organizer with the given email address via DELETE /organizers (admin role).",
      method: "DELETE",
      path: "/organizers",
      operationId: "deleteOrganizerByEmail",
      inputSchema: z.object({ email: z.string().min(3).describe("The email address of the organizer") }).strict(),
      execute: async (input): Promise<void> => client.deleteOrganizerByEmail({ email: input.email as string }),
    },
    {
      name: "get_organizers",
      description:
        "Gets the organizer with the given email address, or all organizers when no email is given, from GET /organizers (admin role).",
      method: "GET",
      path: "/organizers",
      operationId: "getOrganizers",
      inputSchema: z.object({ email: z.string().min(3).optional() }).strict(),
      execute: async (input): Promise<Organizer[]> =>
        client.getOrganizers({ email: input.email as string | undefined }),
    },
    {
      name: "create_organizer",
      description:
        "Creates a new organizer and emails the address in the request (admin role) via POST /organizers.",
      method: "POST",
      path: "/organizers",
      operationId: "createOrganizer",
      inputSchema: z.object({ body: organizerReqSchema }).strict(),
      execute: async (input): Promise<OrganizerShort[]> =>
        client.createOrganizer({ body: input.body as OrganizerReq }),
    },
    {
      name: "delete_organizer",
      description: "Deletes the organizer specified by organizerKey via DELETE /organizers/{organizerKey} (admin role).",
      method: "DELETE",
      path: "/organizers/{organizerKey}",
      operationId: "deleteOrganizer",
      inputSchema: z.object({ organizerKey: organizerKeySchema }).strict(),
      execute: async (input): Promise<void> =>
        client.deleteOrganizer({ organizerKey: input.organizerKey as number }),
    },
    {
      name: "get_organizer",
      description:
        "Returns the organizer specified by the key from GET /organizers/{organizerKey} (admin role, or own key).",
      method: "GET",
      path: "/organizers/{organizerKey}",
      operationId: "getOrganizer",
      inputSchema: z.object({ organizerKey: organizerKeySchema }).strict(),
      execute: async (input): Promise<Organizer[]> =>
        client.getOrganizer({ organizerKey: input.organizerKey as number }),
    },
    {
      name: "update_organizer",
      description:
        "Updates the products of the specified organizer via PUT /organizers/{organizerKey}; send once per product to add, or status 'suspended' to remove all (admin role).",
      method: "PUT",
      path: "/organizers/{organizerKey}",
      operationId: "updateOrganizer",
      inputSchema: z.object({ organizerKey: organizerKeySchema, body: organizerStatusSchema }).strict(),
      execute: async (input): Promise<void> =>
        client.updateOrganizer({
          organizerKey: input.organizerKey as number,
          body: input.body as OrganizerStatus,
        }),
    },
    {
      name: "get_organizer_attendees",
      description:
        "Lists all attendees for all meetings within a date range for an organizer from GET /organizers/{organizerKey}/attendees (admin role).",
      method: "GET",
      path: "/organizers/{organizerKey}/attendees",
      operationId: "getOrganizerAttendees",
      inputSchema: z.object({ organizerKey: organizerKeySchema, startDate: dateTimeSchema, endDate: dateTimeSchema }).strict(),
      execute: async (input): Promise<AttendeeByOrganizer[]> =>
        client.getOrganizerAttendees({
          organizerKey: input.organizerKey as number,
          startDate: input.startDate as string,
          endDate: input.endDate as string,
        }),
    },
    {
      name: "get_organizer_historical_meetings",
      description:
        "Get historical meetings of an organizer started within a date range from GET /organizers/{organizerKey}/historicalMeetings.",
      method: "GET",
      path: "/organizers/{organizerKey}/historicalMeetings",
      operationId: "getOrganizerHistoricalMeetings",
      inputSchema: z.object({ organizerKey: organizerKeySchema, startDate: dateTimeSchema, endDate: dateTimeSchema }).strict(),
      execute: async (input): Promise<HistoricalMeeting[]> =>
        client.getOrganizerHistoricalMeetings({
          organizerKey: input.organizerKey as number,
          startDate: input.startDate as string,
          endDate: input.endDate as string,
        }),
    },
    {
      name: "get_organizer_meetings",
      description:
        "DEPRECATED: gets future (scheduled) or past (history) meetings for an organizer from GET /organizers/{organizerKey}/meetings.",
      method: "GET",
      path: "/organizers/{organizerKey}/meetings",
      operationId: "getOrganizerMeetings",
      inputSchema: z
        .object({
          organizerKey: organizerKeySchema,
          scheduled: z.boolean().optional().describe("When true returns all future meetings"),
          history: z.boolean().optional().describe("When true returns all past meetings within date range"),
          startDate: dateTimeSchema.optional(),
          endDate: dateTimeSchema.optional(),
        })
        .strict(),
      execute: async (input): Promise<MeetingByOrganizer[]> =>
        client.getOrganizerMeetings({
          organizerKey: input.organizerKey as number,
          scheduled: input.scheduled as boolean | undefined,
          history: input.history as boolean | undefined,
          startDate: input.startDate as string | undefined,
          endDate: input.endDate as string | undefined,
        }),
    },
    {
      name: "get_organizer_upcoming_meetings",
      description:
        "Get upcoming meetings for an organizer from GET /organizers/{organizerKey}/upcomingMeetings (admin role).",
      method: "GET",
      path: "/organizers/{organizerKey}/upcomingMeetings",
      operationId: "getOrganizerUpcomingMeetings",
      inputSchema: z.object({ organizerKey: organizerKeySchema }).strict(),
      execute: async (input): Promise<UpcomingMeeting[]> =>
        client.getOrganizerUpcomingMeetings({ organizerKey: input.organizerKey as number }),
    },
    {
      name: "get_upcoming_meetings",
      description:
        "Gets upcoming meetings for the current authenticated organizer from GET /upcomingMeetings.",
      method: "GET",
      path: "/upcomingMeetings",
      operationId: "getUpcomingMeetings",
      inputSchema: emptySchema,
      execute: async (): Promise<UpcomingMeeting[]> => client.getUpcomingMeetings(),
    },
  ];

  return specs.map((spec) => ({
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.inputSchema,
    handler: (input: unknown) => run(spec.inputSchema, input, spec.execute),
  }));
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return buildTools(client);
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

export type { ClientOptions, MeetingType, Product };
