import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AccountWebinarsResponse,
  type Attendee,
  type AttendeeQuestion,
  type Audio,
  type AudioUpdate,
  type ClientOptions,
  type Coorganizer,
  type CoorganizerReqCreate,
  type CreatedPanelist,
  type CreatedWebinar,
  type DateTimeRange,
  type Panelist,
  type PanelistReqCreate,
  type Poll,
  type PollAnswer,
  type Registrant,
  type RegistrantCreated,
  type RegistrantDetailed,
  type RegistrantFields,
  type RegistrationFields,
  type Session,
  type SessionPerformance,
  type Webinar,
  type WebinarByKey,
  type WebinarReqCreate,
  type WebinarReqUpdate,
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

/** Semantic MCP server exposing every operation of the GoToWebinar API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-getgo.com-gotowebinar-1.0.0-swagger";
const SERVER_VERSION = "1.0.0";

const keySchema = (description: string): z.ZodTypeAny =>
  z.union([z.number().int(), z.string().min(1)]).describe(description);

const organizerKey = keySchema("The key of the organizer");
const webinarKey = keySchema("The key of the webinar");
const sessionKey = keySchema("The key of the webinar session");
const registrantKey = keySchema("The key of the registrant");
const coorganizerKey = keySchema("The key of the internal or external co-organizer (memberKey)");
const panelistKey = keySchema("The key of the webinar panelist");
const accountKey = keySchema("The key of the account");

const fromTime = z
  .string()
  .min(1)
  .describe("Start of the datetime range in ISO8601 UTC format, e.g. 2015-07-13T10:00:00Z");
const toTime = z
  .string()
  .min(1)
  .describe("End of the datetime range in ISO8601 UTC format, e.g. 2015-07-13T22:00:00Z");

const dateTimeRangeSchema = z
  .object({
    startTime: z.string().min(1).optional().describe("Starting time of the interval"),
    endTime: z.string().min(1).optional().describe("Ending time of the interval"),
  })
  .strict();

const webinarCreateSchema = z
  .object({
    subject: z.string().min(1).max(128).describe("The name/subject of the webinar (128 characters maximum)"),
    times: z
      .array(dateTimeRangeSchema)
      .min(1)
      .describe("Array with startTime and endTime for the webinar; one pair for a single session webinar"),
    description: z.string().max(2048).optional().describe("A short description of the webinar"),
    timeZone: z.string().min(1).optional().describe("Valid time zone ID where the webinar takes place"),
    isPasswordProtected: z.boolean().optional().describe("Whether the webinar requires a password to join"),
    type: z
      .enum(["single_session", "series", "sequence"])
      .optional()
      .describe("Webinar type; defaults to single_session"),
  })
  .strict();

const webinarUpdateSchema = z
  .object({
    subject: z.string().min(1).max(128).optional().describe("The name/subject of the webinar"),
    description: z.string().max(2048).optional().describe("A description of the webinar"),
    timeZone: z.string().min(1).optional().describe("Valid time zone ID where the webinar takes place"),
    locale: z
      .enum(["en_US", "de_DE", "es_ES", "fr_FR", "it_IT", "zh_CN"])
      .optional()
      .describe("The webinar language"),
    times: z.array(dateTimeRangeSchema).min(1).optional().describe("Array with start and end time(s) for the webinar"),
  })
  .strict();

const audioTypeSchema = z.enum(["PSTN", "VOIP", "Hybrid", "Private"]).describe("How to connect to the audio conference");

const audioUpdateSchema = z
  .object({
    type: audioTypeSchema,
    privateInfo: z
      .object({
        attendee: z.string().min(1).describe("Attendee phone number for the own conference call system"),
        organizer: z.string().min(1).optional().describe("Organizer phone number"),
        panelist: z.string().min(1).optional().describe("Panelist phone number"),
      })
      .strict()
      .optional(),
    pstnInfo: z
      .object({
        tollCountries: z.array(z.string().min(2)).optional().describe("Countries with toll PSTN numbers"),
        tollFreeCountries: z.array(z.string().min(2)).optional().describe("Countries with toll free PSTN numbers"),
      })
      .strict()
      .optional(),
  })
  .strict();

const coorganizerCreateSchema = z
  .object({
    external: z.boolean().describe("True when the co-organizer has no GoToWebinar account"),
    organizerKey: z.string().min(1).optional().describe("Organizer key; required when external is false"),
    givenName: z.string().min(1).optional().describe("Given name; required when external is true"),
    email: z.string().email().optional().describe("Email address; required when external is true"),
  })
  .strict();

const panelistCreateSchema = z
  .object({
    name: z.string().min(1).describe("The panelist's name"),
    email: z.string().email().describe("The panelist's email address"),
  })
  .strict();

const registrantFieldsSchema = z
  .object({
    firstName: z.string().min(1).describe("The registrant's first name"),
    lastName: z.string().min(1).describe("The registrant's last name"),
    email: z.string().email().describe("The registrant's email address"),
    address: z.string().optional().describe("The registrant's address"),
    city: z.string().optional().describe("The registrant's city"),
    country: z.string().optional().describe("The registrant's country"),
    industry: z.string().optional().describe("Industry of the registrant's organization"),
    jobTitle: z.string().optional().describe("The registrant's job title"),
    numberOfEmployees: z.string().optional().describe("Size in employees of the registrant's organization"),
    organization: z.string().optional().describe("The registrant's organization"),
    phone: z.string().optional().describe("The registrant's phone"),
    purchasingRole: z.string().optional().describe("The registrant's role in purchasing the product"),
    purchasingTimeFrame: z.string().optional().describe("The time frame within which the product will be purchased"),
    questionsAndComments: z.string().optional().describe("Questions or comments made at registration time"),
    state: z.string().optional().describe("The registrant's state (US only)"),
    zipCode: z.string().optional().describe("The registrant's zip (post) code"),
    source: z.string().optional().describe("The source that led to the registration"),
    responses: z
      .array(
        z
          .object({
            questionKey: z.number().int().describe("The unique key of the question"),
            answerKey: z.number().int().optional().describe("Numeric key of a multiple-choice answer"),
            responseText: z.string().optional().describe("Answer text of the question"),
          })
          .strict()
      )
      .optional()
      .describe("Answers of all registration questions"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "ok" : typeof data === "string" ? data : JSON.stringify(data);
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
      name: "list_account_webinars",
      description:
        "List the webinars of an account within a datetime range (GET /accounts/{accountKey}/webinars), with optional pagination.",
      method: "GET",
      path: "/accounts/{accountKey}/webinars",
      operationId: "getAllAccountWebinars",
      inputSchema: z
        .object({ accountKey, fromTime, toTime, page: z.number().int().min(0).optional(), size: z.number().int().min(1).optional() })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({ accountKey, fromTime, toTime, page: z.number().int().min(0).optional(), size: z.number().int().min(1).optional() })
            .strict(),
          input,
          async (parsed): Promise<AccountWebinarsResponse> =>
            client.getAllAccountWebinars({
              accountKey: parsed.accountKey,
              fromTime: parsed.fromTime,
              toTime: parsed.toTime,
              page: parsed.page,
              size: parsed.size,
            })
        ),
    },
    {
      name: "list_historical_webinars",
      description: "List completed webinars of an organizer, including webinars where they are co-organizer (GET /organizers/{organizerKey}/historicalWebinars).",
      method: "GET",
      path: "/organizers/{organizerKey}/historicalWebinars",
      operationId: "getHistoricalWebinars",
      inputSchema: z.object({ organizerKey, fromTime, toTime }).strict(),
      handler: (input) =>
        run(z.object({ organizerKey, fromTime, toTime }).strict(), input, async (parsed) =>
          client.getHistoricalWebinars({
            organizerKey: parsed.organizerKey,
            fromTime: parsed.fromTime,
            toTime: parsed.toTime,
          })
        ),
    },
    {
      name: "list_organizer_sessions",
      description: "Retrieve all completed sessions of all webinars of an organizer within a datetime range (GET /organizers/{organizerKey}/sessions).",
      method: "GET",
      path: "/organizers/{organizerKey}/sessions",
      operationId: "getOrganizerSessions",
      inputSchema: z.object({ organizerKey, fromTime, toTime }).strict(),
      handler: (input) =>
        run(z.object({ organizerKey, fromTime, toTime }).strict(), input, async (parsed): Promise<Session[]> =>
          client.getOrganizerSessions({
            organizerKey: parsed.organizerKey,
            fromTime: parsed.fromTime,
            toTime: parsed.toTime,
          })
        ),
    },
    {
      name: "list_upcoming_webinars",
      description: "List webinars scheduled for the future for an organizer (GET /organizers/{organizerKey}/upcomingWebinars).",
      method: "GET",
      path: "/organizers/{organizerKey}/upcomingWebinars",
      operationId: "getUpcomingWebinars",
      inputSchema: z.object({ organizerKey }).strict(),
      handler: (input) =>
        run(z.object({ organizerKey }).strict(), input, async (parsed) =>
          client.getUpcomingWebinars({ organizerKey: parsed.organizerKey })
        ),
    },
    {
      name: "list_webinars",
      description: "List the webinars scheduled for the future for a specific organizer (GET /organizers/{organizerKey}/webinars).",
      method: "GET",
      path: "/organizers/{organizerKey}/webinars",
      operationId: "getAllWebinars",
      inputSchema: z.object({ organizerKey }).strict(),
      handler: (input) =>
        run(z.object({ organizerKey }).strict(), input, async (parsed): Promise<Webinar[]> =>
          client.getAllWebinars({ organizerKey: parsed.organizerKey })
        ),
    },
    {
      name: "create_webinar",
      description:
        "Create a single session webinar, a sequence or a series for an organizer (POST /organizers/{organizerKey}/webinars) and return its webinarKey.",
      method: "POST",
      path: "/organizers/{organizerKey}/webinars",
      operationId: "createWebinar",
      inputSchema: z.object({ organizerKey, body: webinarCreateSchema }).strict(),
      handler: (input) =>
        run(z.object({ organizerKey, body: webinarCreateSchema }).strict(), input, async (parsed): Promise<CreatedWebinar> =>
          client.createWebinar({
            organizerKey: parsed.organizerKey,
            body: parsed.body as WebinarReqCreate,
          })
        ),
    },
    {
      name: "cancel_webinar",
      description:
        "Cancel a webinar, deleting every scheduled session of a series or sequence (DELETE /organizers/{organizerKey}/webinars/{webinarKey}).",
      method: "DELETE",
      path: "/organizers/{organizerKey}/webinars/{webinarKey}",
      operationId: "cancelWebinar",
      inputSchema: z
        .object({
          organizerKey,
          webinarKey,
          sendCancellationEmails: z.boolean().optional().describe("Send cancellation notice emails (default false)"),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({ organizerKey, webinarKey, sendCancellationEmails: z.boolean().optional() })
            .strict(),
          input,
          async (parsed): Promise<void> =>
            client.cancelWebinar({
              organizerKey: parsed.organizerKey,
              webinarKey: parsed.webinarKey,
              sendCancellationEmails: parsed.sendCancellationEmails,
            })
        ),
    },
    {
      name: "get_webinar",
      description: "Retrieve information on a specific webinar (GET /organizers/{organizerKey}/webinars/{webinarKey}).",
      method: "GET",
      path: "/organizers/{organizerKey}/webinars/{webinarKey}",
      operationId: "getWebinar",
      inputSchema: z.object({ organizerKey, webinarKey }).strict(),
      handler: (input) =>
        run(z.object({ organizerKey, webinarKey }).strict(), input, async (parsed): Promise<WebinarByKey> =>
          client.getWebinar({ organizerKey: parsed.organizerKey, webinarKey: parsed.webinarKey })
        ),
    },
    {
      name: "update_webinar",
      description:
        "Update a webinar; the request replaces the existing session, series or sequence definition (PUT /organizers/{organizerKey}/webinars/{webinarKey}).",
      method: "PUT",
      path: "/organizers/{organizerKey}/webinars/{webinarKey}",
      operationId: "updateWebinar",
      inputSchema: z
        .object({
          organizerKey,
          webinarKey,
          notifyParticipants: z.boolean().optional().describe("Send update emails to registrants"),
          body: webinarUpdateSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              organizerKey,
              webinarKey,
              notifyParticipants: z.boolean().optional(),
              body: webinarUpdateSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<void> =>
            client.updateWebinar({
              organizerKey: parsed.organizerKey,
              webinarKey: parsed.webinarKey,
              notifyParticipants: parsed.notifyParticipants,
              body: parsed.body as WebinarReqUpdate,
            })
        ),
    },
    {
      name: "list_webinar_attendees",
      description: "Return all attendees for all sessions of a webinar (GET /organizers/{organizerKey}/webinars/{webinarKey}/attendees).",
      method: "GET",
      path: "/organizers/{organizerKey}/webinars/{webinarKey}/attendees",
      operationId: "getAttendeesForAllWebinarSessions",
      inputSchema: z.object({ organizerKey, webinarKey }).strict(),
      handler: (input) =>
        run(z.object({ organizerKey, webinarKey }).strict(), input, async (parsed): Promise<Attendee[]> =>
          client.getAttendeesForAllWebinarSessions({
            organizerKey: parsed.organizerKey,
            webinarKey: parsed.webinarKey,
          })
        ),
    },
    {
      name: "get_audio_information",
      description: "Retrieve the audio/conferencing information of a webinar (GET /organizers/{organizerKey}/webinars/{webinarKey}/audio).",
      method: "GET",
      path: "/organizers/{organizerKey}/webinars/{webinarKey}/audio",
      operationId: "getAudioInformation",
      inputSchema: z.object({ organizerKey, webinarKey }).strict(),
      handler: (input) =>
        run(z.object({ organizerKey, webinarKey }).strict(), input, async (parsed): Promise<Audio> =>
          client.getAudioInformation({ organizerKey: parsed.organizerKey, webinarKey: parsed.webinarKey })
        ),
    },
    {
      name: "update_audio_information",
      description: "Update the audio/conferencing settings of a webinar (POST /organizers/{organizerKey}/webinars/{webinarKey}/audio).",
      method: "POST",
      path: "/organizers/{organizerKey}/webinars/{webinarKey}/audio",
      operationId: "updateAudioInformation",
      inputSchema: z
        .object({
          organizerKey,
          webinarKey,
          notifyParticipants: z.boolean().optional().describe("Send notifications to participants"),
          body: audioUpdateSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              organizerKey,
              webinarKey,
              notifyParticipants: z.boolean().optional(),
              body: audioUpdateSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<void> =>
            client.updateAudioInformation({
              organizerKey: parsed.organizerKey,
              webinarKey: parsed.webinarKey,
              notifyParticipants: parsed.notifyParticipants,
              body: parsed.body as AudioUpdate,
            })
        ),
    },
    {
      name: "list_coorganizers",
      description: "List the co-organizers of a webinar (GET /organizers/{organizerKey}/webinars/{webinarKey}/coorganizers).",
      method: "GET",
      path: "/organizers/{organizerKey}/webinars/{webinarKey}/coorganizers",
      operationId: "getCoorganizers",
      inputSchema: z.object({ organizerKey, webinarKey }).strict(),
      handler: (input) =>
        run(z.object({ organizerKey, webinarKey }).strict(), input, async (parsed): Promise<Coorganizer[]> =>
          client.getCoorganizers({ organizerKey: parsed.organizerKey, webinarKey: parsed.webinarKey })
        ),
    },
    {
      name: "add_coorganizers",
      description: "Create co-organizers for a webinar (POST /organizers/{organizerKey}/webinars/{webinarKey}/coorganizers).",
      method: "POST",
      path: "/organizers/{organizerKey}/webinars/{webinarKey}/coorganizers",
      operationId: "createCoorganizers",
      inputSchema: z.object({ organizerKey, webinarKey, body: z.array(coorganizerCreateSchema).min(1) }).strict(),
      handler: (input) =>
        run(
          z.object({ organizerKey, webinarKey, body: z.array(coorganizerCreateSchema).min(1) }).strict(),
          input,
          async (parsed): Promise<Coorganizer[]> =>
            client.createCoorganizers({
              organizerKey: parsed.organizerKey,
              webinarKey: parsed.webinarKey,
              body: parsed.body as readonly CoorganizerReqCreate[],
            })
        ),
    },
    {
      name: "remove_coorganizer",
      description:
        "Delete a co-organizer of a webinar (DELETE /organizers/{organizerKey}/webinars/{webinarKey}/coorganizers/{coorganizerKey}).",
      method: "DELETE",
      path: "/organizers/{organizerKey}/webinars/{webinarKey}/coorganizers/{coorganizerKey}",
      operationId: "deleteCoorganizer",
      inputSchema: z
        .object({
          organizerKey,
          webinarKey,
          coorganizerKey,
          external: z.boolean().optional().describe("Set to true for external co-organizers"),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({ organizerKey, webinarKey, coorganizerKey, external: z.boolean().optional() })
            .strict(),
          input,
          async (parsed): Promise<void> =>
            client.deleteCoorganizer({
              organizerKey: parsed.organizerKey,
              webinarKey: parsed.webinarKey,
              coorganizerKey: parsed.coorganizerKey,
              external: parsed.external,
            })
        ),
    },
    {
      name: "resend_coorganizer_invitation",
      description:
        "Resend the invitation email to a co-organizer (POST /organizers/{organizerKey}/webinars/{webinarKey}/coorganizers/{coorganizerKey}/resendInvitation).",
      method: "POST",
      path: "/organizers/{organizerKey}/webinars/{webinarKey}/coorganizers/{coorganizerKey}/resendInvitation",
      operationId: "resendCoorganizerInvitation",
      inputSchema: z
        .object({
          organizerKey,
          webinarKey,
          coorganizerKey,
          external: z.boolean().optional().describe("Set to true for external co-organizers"),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({ organizerKey, webinarKey, coorganizerKey, external: z.boolean().optional() })
            .strict(),
          input,
          async (parsed): Promise<void> =>
            client.resendCoorganizerInvitation({
              organizerKey: parsed.organizerKey,
              webinarKey: parsed.webinarKey,
              coorganizerKey: parsed.coorganizerKey,
              external: parsed.external,
            })
        ),
    },
    {
      name: "get_webinar_meeting_times",
      description: "Retrieve the meeting times of a webinar (GET /organizers/{organizerKey}/webinars/{webinarKey}/meetingtimes).",
      method: "GET",
      path: "/organizers/{organizerKey}/webinars/{webinarKey}/meetingtimes",
      operationId: "getWebinarMeetingTimes",
      inputSchema: z.object({ organizerKey, webinarKey }).strict(),
      handler: (input) =>
        run(z.object({ organizerKey, webinarKey }).strict(), input, async (parsed): Promise<DateTimeRange[]> =>
          client.getWebinarMeetingTimes({ organizerKey: parsed.organizerKey, webinarKey: parsed.webinarKey })
        ),
    },
    {
      name: "list_panelists",
      description: "Retrieve all panelists of a webinar (GET /organizers/{organizerKey}/webinars/{webinarKey}/panelists).",
      method: "GET",
      path: "/organizers/{organizerKey}/webinars/{webinarKey}/panelists",
      operationId: "getPanelists",
      inputSchema: z.object({ organizerKey, webinarKey }).strict(),
      handler: (input) =>
        run(z.object({ organizerKey, webinarKey }).strict(), input, async (parsed): Promise<Panelist[]> =>
          client.getPanelists({ organizerKey: parsed.organizerKey, webinarKey: parsed.webinarKey })
        ),
    },
    {
      name: "add_panelists",
      description: "Create panelists for a webinar (POST /organizers/{organizerKey}/webinars/{webinarKey}/panelists).",
      method: "POST",
      path: "/organizers/{organizerKey}/webinars/{webinarKey}/panelists",
      operationId: "createPanelists",
      inputSchema: z.object({ organizerKey, webinarKey, body: z.array(panelistCreateSchema).min(1) }).strict(),
      handler: (input) =>
        run(
          z.object({ organizerKey, webinarKey, body: z.array(panelistCreateSchema).min(1) }).strict(),
          input,
          async (parsed): Promise<CreatedPanelist[]> =>
            client.createPanelists({
              organizerKey: parsed.organizerKey,
              webinarKey: parsed.webinarKey,
              body: parsed.body as readonly PanelistReqCreate[],
            })
        ),
    },
    {
      name: "remove_panelist",
      description:
        "Remove a webinar panelist (DELETE /organizers/{organizerKey}/webinars/{webinarKey}/panelists/{panelistKey}).",
      method: "DELETE",
      path: "/organizers/{organizerKey}/webinars/{webinarKey}/panelists/{panelistKey}",
      operationId: "deleteWebinarPanelist",
      inputSchema: z.object({ organizerKey, webinarKey, panelistKey }).strict(),
      handler: (input) =>
        run(z.object({ organizerKey, webinarKey, panelistKey }).strict(), input, async (parsed): Promise<void> =>
          client.deleteWebinarPanelist({
            organizerKey: parsed.organizerKey,
            webinarKey: parsed.webinarKey,
            panelistKey: parsed.panelistKey,
          })
        ),
    },
    {
      name: "resend_panelist_invitation",
      description:
        "Resend the panelist invitation email (POST /organizers/{organizerKey}/webinars/{webinarKey}/panelists/{panelistKey}/resendInvitation).",
      method: "POST",
      path: "/organizers/{organizerKey}/webinars/{webinarKey}/panelists/{panelistKey}/resendInvitation",
      operationId: "resendPanelistInvitation",
      inputSchema: z.object({ organizerKey, webinarKey, panelistKey }).strict(),
      handler: (input) =>
        run(z.object({ organizerKey, webinarKey, panelistKey }).strict(), input, async (parsed): Promise<void> =>
          client.resendPanelistInvitation({
            organizerKey: parsed.organizerKey,
            webinarKey: parsed.webinarKey,
            panelistKey: parsed.panelistKey,
          })
        ),
    },
    {
      name: "get_webinar_performance",
      description:
        "Get performance details for all sessions of a webinar (GET /organizers/{organizerKey}/webinars/{webinarKey}/performance).",
      method: "GET",
      path: "/organizers/{organizerKey}/webinars/{webinarKey}/performance",
      operationId: "getPerformanceForAllWebinarSessions",
      inputSchema: z.object({ organizerKey, webinarKey }).strict(),
      handler: (input) =>
        run(
          z.object({ organizerKey, webinarKey }).strict(),
          input,
          async (parsed): Promise<Record<string, SessionPerformance>> =>
            client.getPerformanceForAllWebinarSessions({
              organizerKey: parsed.organizerKey,
              webinarKey: parsed.webinarKey,
            })
        ),
    },
    {
      name: "list_registrants",
      description: "Retrieve registration details for all registrants of a webinar (GET /organizers/{organizerKey}/webinars/{webinarKey}/registrants).",
      method: "GET",
      path: "/organizers/{organizerKey}/webinars/{webinarKey}/registrants",
      operationId: "getAllRegistrantsForWebinar",
      inputSchema: z.object({ organizerKey, webinarKey }).strict(),
      handler: (input) =>
        run(z.object({ organizerKey, webinarKey }).strict(), input, async (parsed): Promise<Registrant[]> =>
          client.getAllRegistrantsForWebinar({
            organizerKey: parsed.organizerKey,
            webinarKey: parsed.webinarKey,
          })
        ),
    },
    {
      name: "register_attendee",
      description:
        "Register an attendee for a scheduled webinar (POST /organizers/{organizerKey}/webinars/{webinarKey}/registrants) and return the registrantKey and join URL.",
      method: "POST",
      path: "/organizers/{organizerKey}/webinars/{webinarKey}/registrants",
      operationId: "createRegistrant",
      inputSchema: z
        .object({
          organizerKey,
          webinarKey,
          accept: z
            .string()
            .min(1)
            .optional()
            .describe("Set to application/vnd.citrix.g2wapi-v1.1+json to use the field-based registration version"),
          resendConfirmation: z.boolean().optional().describe("Resend the confirmation email on re-registration"),
          body: registrantFieldsSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              organizerKey,
              webinarKey,
              accept: z.string().min(1).optional(),
              resendConfirmation: z.boolean().optional(),
              body: registrantFieldsSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<RegistrantCreated> =>
            client.createRegistrant({
              organizerKey: parsed.organizerKey,
              webinarKey: parsed.webinarKey,
              accept: parsed.accept,
              resendConfirmation: parsed.resendConfirmation,
              body: parsed.body as RegistrantFields,
            })
        ),
    },
    {
      name: "get_registration_fields",
      description:
        "Retrieve required, optional and custom registration questions of a webinar (GET /organizers/{organizerKey}/webinars/{webinarKey}/registrants/fields).",
      method: "GET",
      path: "/organizers/{organizerKey}/webinars/{webinarKey}/registrants/fields",
      operationId: "getRegistrationFields",
      inputSchema: z.object({ organizerKey, webinarKey }).strict(),
      handler: (input) =>
        run(z.object({ organizerKey, webinarKey }).strict(), input, async (parsed): Promise<RegistrationFields> =>
          client.getRegistrationFields({ organizerKey: parsed.organizerKey, webinarKey: parsed.webinarKey })
        ),
    },
    {
      name: "remove_registrant",
      description:
        "Remove a registrant from a future webinar (DELETE /organizers/{organizerKey}/webinars/{webinarKey}/registrants/{registrantKey}).",
      method: "DELETE",
      path: "/organizers/{organizerKey}/webinars/{webinarKey}/registrants/{registrantKey}",
      operationId: "deleteRegistrant",
      inputSchema: z.object({ organizerKey, webinarKey, registrantKey }).strict(),
      handler: (input) =>
        run(z.object({ organizerKey, webinarKey, registrantKey }).strict(), input, async (parsed): Promise<void> =>
          client.deleteRegistrant({
            organizerKey: parsed.organizerKey,
            webinarKey: parsed.webinarKey,
            registrantKey: parsed.registrantKey,
          })
        ),
    },
    {
      name: "get_registrant",
      description:
        "Retrieve registration details of a specific registrant (GET /organizers/{organizerKey}/webinars/{webinarKey}/registrants/{registrantKey}).",
      method: "GET",
      path: "/organizers/{organizerKey}/webinars/{webinarKey}/registrants/{registrantKey}",
      operationId: "getRegistrant",
      inputSchema: z.object({ organizerKey, webinarKey, registrantKey }).strict(),
      handler: (input) =>
        run(
          z.object({ organizerKey, webinarKey, registrantKey }).strict(),
          input,
          async (parsed): Promise<RegistrantDetailed> =>
            client.getRegistrant({
              organizerKey: parsed.organizerKey,
              webinarKey: parsed.webinarKey,
              registrantKey: parsed.registrantKey,
            })
        ),
    },
    {
      name: "list_sessions",
      description: "Retrieve details for all past sessions of a webinar (GET /organizers/{organizerKey}/webinars/{webinarKey}/sessions).",
      method: "GET",
      path: "/organizers/{organizerKey}/webinars/{webinarKey}/sessions",
      operationId: "getAllSessions",
      inputSchema: z.object({ organizerKey, webinarKey }).strict(),
      handler: (input) =>
        run(z.object({ organizerKey, webinarKey }).strict(), input, async (parsed): Promise<Session[]> =>
          client.getAllSessions({ organizerKey: parsed.organizerKey, webinarKey: parsed.webinarKey })
        ),
    },
    {
      name: "get_session",
      description:
        "Retrieve attendance details of a specific ended webinar session (GET /organizers/{organizerKey}/webinars/{webinarKey}/sessions/{sessionKey}).",
      method: "GET",
      path: "/organizers/{organizerKey}/webinars/{webinarKey}/sessions/{sessionKey}",
      operationId: "getWebinarSession",
      inputSchema: z.object({ organizerKey, webinarKey, sessionKey }).strict(),
      handler: (input) =>
        run(
          z.object({ organizerKey, webinarKey, sessionKey }).strict(),
          input,
          async (parsed): Promise<Attendee[]> =>
            client.getWebinarSession({
              organizerKey: parsed.organizerKey,
              webinarKey: parsed.webinarKey,
              sessionKey: parsed.sessionKey,
            })
        ),
    },
    {
      name: "list_session_attendees",
      description:
        "Retrieve details for all attendees of a webinar session (GET /organizers/{organizerKey}/webinars/{webinarKey}/sessions/{sessionKey}/attendees).",
      method: "GET",
      path: "/organizers/{organizerKey}/webinars/{webinarKey}/sessions/{sessionKey}/attendees",
      operationId: "getAttendees",
      inputSchema: z.object({ organizerKey, webinarKey, sessionKey }).strict(),
      handler: (input) =>
        run(
          z.object({ organizerKey, webinarKey, sessionKey }).strict(),
          input,
          async (parsed): Promise<Attendee[]> =>
            client.getAttendees({
              organizerKey: parsed.organizerKey,
              webinarKey: parsed.webinarKey,
              sessionKey: parsed.sessionKey,
            })
        ),
    },
    {
      name: "get_attendee",
      description:
        "Retrieve registration details for a particular attendee of a webinar session (GET /organizers/{organizerKey}/webinars/{webinarKey}/sessions/{sessionKey}/attendees/{registrantKey}).",
      method: "GET",
      path: "/organizers/{organizerKey}/webinars/{webinarKey}/sessions/{sessionKey}/attendees/{registrantKey}",
      operationId: "getAttendee",
      inputSchema: z.object({ organizerKey, webinarKey, sessionKey, registrantKey }).strict(),
      handler: (input) =>
        run(
          z.object({ organizerKey, webinarKey, sessionKey, registrantKey }).strict(),
          input,
          async (parsed): Promise<Registrant> =>
            client.getAttendee({
              organizerKey: parsed.organizerKey,
              webinarKey: parsed.webinarKey,
              sessionKey: parsed.sessionKey,
              registrantKey: parsed.registrantKey,
            })
        ),
    },
    {
      name: "get_attendee_poll_answers",
      description:
        "Get poll answers from a particular attendee of a webinar session (GET .../attendees/{registrantKey}/polls).",
      method: "GET",
      path: "/organizers/{organizerKey}/webinars/{webinarKey}/sessions/{sessionKey}/attendees/{registrantKey}/polls",
      operationId: "getAttendeePollAnswers",
      inputSchema: z.object({ organizerKey, webinarKey, sessionKey, registrantKey }).strict(),
      handler: (input) =>
        run(
          z.object({ organizerKey, webinarKey, sessionKey, registrantKey }).strict(),
          input,
          async (parsed): Promise<PollAnswer[]> =>
            client.getAttendeePollAnswers({
              organizerKey: parsed.organizerKey,
              webinarKey: parsed.webinarKey,
              sessionKey: parsed.sessionKey,
              registrantKey: parsed.registrantKey,
            })
        ),
    },
    {
      name: "get_attendee_questions",
      description:
        "Get questions asked by an attendee during a webinar session (GET .../attendees/{registrantKey}/questions).",
      method: "GET",
      path: "/organizers/{organizerKey}/webinars/{webinarKey}/sessions/{sessionKey}/attendees/{registrantKey}/questions",
      operationId: "getAttendeeQuestions",
      inputSchema: z.object({ organizerKey, webinarKey, sessionKey, registrantKey }).strict(),
      handler: (input) =>
        run(
          z.object({ organizerKey, webinarKey, sessionKey, registrantKey }).strict(),
          input,
          async (parsed): Promise<AttendeeQuestion[]> =>
            client.getAttendeeQuestions({
              organizerKey: parsed.organizerKey,
              webinarKey: parsed.webinarKey,
              sessionKey: parsed.sessionKey,
              registrantKey: parsed.registrantKey,
            })
        ),
    },
    {
      name: "get_attendee_survey_answers",
      description:
        "Retrieve survey answers from a particular attendee during a webinar session (GET .../attendees/{registrantKey}/surveys).",
      method: "GET",
      path: "/organizers/{organizerKey}/webinars/{webinarKey}/sessions/{sessionKey}/attendees/{registrantKey}/surveys",
      operationId: "getAttendeeSurveyAnswers",
      inputSchema: z.object({ organizerKey, webinarKey, sessionKey, registrantKey }).strict(),
      handler: (input) =>
        run(
          z.object({ organizerKey, webinarKey, sessionKey, registrantKey }).strict(),
          input,
          async (parsed): Promise<PollAnswer[]> =>
            client.getAttendeeSurveyAnswers({
              organizerKey: parsed.organizerKey,
              webinarKey: parsed.webinarKey,
              sessionKey: parsed.sessionKey,
              registrantKey: parsed.registrantKey,
            })
        ),
    },
    {
      name: "get_session_performance",
      description:
        "Get performance details for a webinar session (GET /organizers/{organizerKey}/webinars/{webinarKey}/sessions/{sessionKey}/performance).",
      method: "GET",
      path: "/organizers/{organizerKey}/webinars/{webinarKey}/sessions/{sessionKey}/performance",
      operationId: "getPerformance",
      inputSchema: z.object({ organizerKey, webinarKey, sessionKey }).strict(),
      handler: (input) =>
        run(
          z.object({ organizerKey, webinarKey, sessionKey }).strict(),
          input,
          async (parsed): Promise<SessionPerformance> =>
            client.getPerformance({
              organizerKey: parsed.organizerKey,
              webinarKey: parsed.webinarKey,
              sessionKey: parsed.sessionKey,
            })
        ),
    },
    {
      name: "list_session_polls",
      description:
        "Retrieve all collated poll questions and answers of a webinar session (GET /organizers/{organizerKey}/webinars/{webinarKey}/sessions/{sessionKey}/polls).",
      method: "GET",
      path: "/organizers/{organizerKey}/webinars/{webinarKey}/sessions/{sessionKey}/polls",
      operationId: "getPolls",
      inputSchema: z.object({ organizerKey, webinarKey, sessionKey }).strict(),
      handler: (input) =>
        run(
          z.object({ organizerKey, webinarKey, sessionKey }).strict(),
          input,
          async (parsed): Promise<Poll[]> =>
            client.getPolls({
              organizerKey: parsed.organizerKey,
              webinarKey: parsed.webinarKey,
              sessionKey: parsed.sessionKey,
            })
        ),
    },
    {
      name: "list_session_questions",
      description:
        "Retrieve questions and answers of a past webinar session (GET /organizers/{organizerKey}/webinars/{webinarKey}/sessions/{sessionKey}/questions).",
      method: "GET",
      path: "/organizers/{organizerKey}/webinars/{webinarKey}/sessions/{sessionKey}/questions",
      operationId: "getQuestions",
      inputSchema: z.object({ organizerKey, webinarKey, sessionKey }).strict(),
      handler: (input) =>
        run(
          z.object({ organizerKey, webinarKey, sessionKey }).strict(),
          input,
          async (parsed): Promise<AttendeeQuestion[]> =>
            client.getQuestions({
              organizerKey: parsed.organizerKey,
              webinarKey: parsed.webinarKey,
              sessionKey: parsed.sessionKey,
            })
        ),
    },
    {
      name: "list_session_surveys",
      description:
        "Retrieve surveys of a past webinar session (GET /organizers/{organizerKey}/webinars/{webinarKey}/sessions/{sessionKey}/surveys).",
      method: "GET",
      path: "/organizers/{organizerKey}/webinars/{webinarKey}/sessions/{sessionKey}/surveys",
      operationId: "getSurveys",
      inputSchema: z.object({ organizerKey, webinarKey, sessionKey }).strict(),
      handler: (input) =>
        run(
          z.object({ organizerKey, webinarKey, sessionKey }).strict(),
          input,
          async (parsed): Promise<Poll[]> =>
            client.getSurveys({
              organizerKey: parsed.organizerKey,
              webinarKey: parsed.webinarKey,
              sessionKey: parsed.sessionKey,
            })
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
