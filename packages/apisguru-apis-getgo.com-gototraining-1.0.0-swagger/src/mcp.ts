import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Attendee,
  type DateTimeRange,
  type HostUrl,
  type NotifiedParties,
  type Organizer,
  type RecordingsListForTraining,
  type Registrant,
  type RegistrantCreated,
  type RegistrantReqCreate,
  type RegistrationSettings,
  type Session,
  type Training,
  type TrainingNameDescription,
  type TrainingOrganizers,
  type TrainingReqCreate,
  type TrainingTimes,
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

/** Semantic MCP server exposing every operation of the GoToTraining API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-getgo.com-gototraining-1.0.0-swagger";
const SERVER_VERSION = "0.0.1";

const key = (label: string) => z.number().int().positive().describe(label);
const accountKey = key("The key of the multi-user account");
const organizerKey = key("The key of the training organizer");
const trainingKey = key("The key of the training");
const registrantKey = key("The key of the registrant");
const sessionKey = key("The key of the training session");
const recordingId = key("The unique id of the recording");

const dateTimeRange = z
  .object({
    startDate: z.string().min(1).describe("The starting time of an interval (ISO-8601 date-time)"),
    endDate: z.string().min(1).describe("The ending time of an interval (ISO-8601 date-time)"),
  })
  .strict();

const registrationSettings = z
  .object({
    disableConfirmationEmail: z.boolean().describe("Disable confirmation emails to registrants"),
    disableWebRegistration: z.boolean().describe("Disable web registration for the training"),
  })
  .strict();

const trainingReqCreate = z
  .object({
    name: z.string().min(1).describe("Name of the training"),
    timeZone: z.string().min(1).describe("Time zone of the training (valid time zone ID)"),
    times: z.array(dateTimeRange).min(1).describe("Start and end times for the training sessions"),
    description: z.string().optional().describe("Description of the training"),
    organizers: z.array(z.number().int()).optional().describe("Keys of the co-organizers for this training"),
    registrationSettings: registrationSettings.optional(),
  })
  .strict();

const registrantReqCreate = z
  .object({
    email: z.string().min(1).describe("The registrant's email address"),
    givenName: z.string().min(1).describe("The registrant's first name"),
    surname: z.string().min(1).describe("The registrant's surname"),
  })
  .strict();

const nameDescriptionBody = z
  .object({
    name: z.string().min(1).describe("The training's name"),
    description: z.string().optional().describe("The training's description"),
  })
  .strict();

const organizersBody = z
  .object({
    organizers: z.array(z.number().int()).describe("List of keys of the organizers for the training"),
    notifyOrganizers: z.boolean().optional().describe("Email the new organizers about the change"),
  })
  .strict();

const trainingTimesBody = z
  .object({
    timeZone: z.string().min(1).describe("Time zone of the training"),
    times: z.array(dateTimeRange).min(1).describe("Start and end times for the training sessions"),
    notifyRegistrants: z.boolean().optional().describe("Notify registrants via email of the change"),
    notifyTrainers: z.boolean().optional().describe("Notify trainers via email of the change"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const trainingKeysSchema = z.object({ organizerKey, trainingKey }).strict();
  const registrantKeysSchema = z.object({ organizerKey, trainingKey, registrantKey }).strict();
  return [
    {
      name: "get_all_organisers",
      description: "DEPRECATED: Get organizers for a multi-user account from GET /accounts/{accountKey}/organizers.",
      method: "GET",
      path: "/accounts/{accountKey}/organizers",
      operationId: "getAllOrganisers",
      inputSchema: z.object({ accountKey }).strict(),
      handler: (input) =>
        run(z.object({ accountKey }).strict(), input, async (parsed): Promise<Organizer[]> =>
          client.getAllOrganisers(parsed.accountKey)
        ),
    },
    {
      name: "get_all_trainings",
      description: "Retrieve all scheduled trainings for an organizer from GET /organizers/{organizerKey}/trainings.",
      method: "GET",
      path: "/organizers/{organizerKey}/trainings",
      operationId: "getAllTrainings",
      inputSchema: z.object({ organizerKey }).strict(),
      handler: (input) =>
        run(z.object({ organizerKey }).strict(), input, async (parsed): Promise<Training[]> =>
          client.getAllTrainings(parsed.organizerKey)
        ),
    },
    {
      name: "schedule_training",
      description: "Schedule a training with one or more sessions via POST /organizers/{organizerKey}/trainings.",
      method: "POST",
      path: "/organizers/{organizerKey}/trainings",
      operationId: "scheduleTraining",
      inputSchema: z.object({ organizerKey, body: trainingReqCreate }).strict(),
      handler: (input) =>
        run(
          z.object({ organizerKey, body: trainingReqCreate }).strict(),
          input,
          async (parsed): Promise<string> =>
            client.scheduleTraining(parsed.organizerKey, parsed.body as TrainingReqCreate)
        ),
    },
    {
      name: "cancel_training",
      description: "Delete a scheduled or completed training via DELETE /organizers/{organizerKey}/trainings/{trainingKey}.",
      method: "DELETE",
      path: "/organizers/{organizerKey}/trainings/{trainingKey}",
      operationId: "cancelTraining",
      inputSchema: trainingKeysSchema,
      handler: (input) =>
        run(trainingKeysSchema, input, async (parsed): Promise<void> =>
          client.cancelTraining(parsed.organizerKey, parsed.trainingKey)
        ),
    },
    {
      name: "get_training",
      description:
        "Retrieve a scheduled training by organizer and training key from GET /organizers/{organizerKey}/trainings/{trainingKey}.",
      method: "GET",
      path: "/organizers/{organizerKey}/trainings/{trainingKey}",
      operationId: "getTraining",
      inputSchema: trainingKeysSchema,
      handler: (input) =>
        run(trainingKeysSchema, input, async (parsed): Promise<Training> =>
          client.getTraining(parsed.organizerKey, parsed.trainingKey)
        ),
    },
    {
      name: "get_manage_training_url",
      description:
        "Get the admin portal management URL for a training from GET /organizers/{organizerKey}/trainings/{trainingKey}/manageUrl.",
      method: "GET",
      path: "/organizers/{organizerKey}/trainings/{trainingKey}/manageUrl",
      operationId: "getManageTrainingURL",
      inputSchema: trainingKeysSchema,
      handler: (input) =>
        run(trainingKeysSchema, input, async (parsed): Promise<string> =>
          client.getManageTrainingUrl(parsed.organizerKey, parsed.trainingKey)
        ),
    },
    {
      name: "update_training_name_description",
      description:
        "Update a scheduled training's name and description via PUT /organizers/{organizerKey}/trainings/{trainingKey}/nameDescription.",
      method: "PUT",
      path: "/organizers/{organizerKey}/trainings/{trainingKey}/nameDescription",
      operationId: "updateTrainingNameDescription",
      inputSchema: z.object({ organizerKey, trainingKey, body: nameDescriptionBody }).strict(),
      handler: (input) =>
        run(
          z.object({ organizerKey, trainingKey, body: nameDescriptionBody }).strict(),
          input,
          async (parsed): Promise<void> =>
            client.updateTrainingNameDescription(
              parsed.organizerKey,
              parsed.trainingKey,
              parsed.body as TrainingNameDescription
            )
        ),
    },
    {
      name: "get_organisers_for_training",
      description: "Retrieve co-organizers of a training from GET /organizers/{organizerKey}/trainings/{trainingKey}/organizers.",
      method: "GET",
      path: "/organizers/{organizerKey}/trainings/{trainingKey}/organizers",
      operationId: "getOrganisersForTraining",
      inputSchema: trainingKeysSchema,
      handler: (input) =>
        run(trainingKeysSchema, input, async (parsed): Promise<Organizer[]> =>
          client.getOrganisersForTraining(parsed.organizerKey, parsed.trainingKey)
        ),
    },
    {
      name: "update_organisers_for_training",
      description: "Replace the co-organizers of a training via PUT /organizers/{organizerKey}/trainings/{trainingKey}/organizers.",
      method: "PUT",
      path: "/organizers/{organizerKey}/trainings/{trainingKey}/organizers",
      operationId: "updateOrganisersForTraining",
      inputSchema: z.object({ organizerKey, trainingKey, body: organizersBody }).strict(),
      handler: (input) =>
        run(
          z.object({ organizerKey, trainingKey, body: organizersBody }).strict(),
          input,
          async (parsed): Promise<void> =>
            client.updateOrganisersForTraining(
              parsed.organizerKey,
              parsed.trainingKey,
              parsed.body as TrainingOrganizers
            )
        ),
    },
    {
      name: "get_registrants",
      description: "Retrieve all registrants for a training from GET /organizers/{organizerKey}/trainings/{trainingKey}/registrants.",
      method: "GET",
      path: "/organizers/{organizerKey}/trainings/{trainingKey}/registrants",
      operationId: "getRegistrants",
      inputSchema: trainingKeysSchema,
      handler: (input) =>
        run(trainingKeysSchema, input, async (parsed): Promise<Registrant[]> =>
          client.getRegistrants(parsed.organizerKey, parsed.trainingKey)
        ),
    },
    {
      name: "register_for_training",
      description: "Register one person for a training via POST /organizers/{organizerKey}/trainings/{trainingKey}/registrants.",
      method: "POST",
      path: "/organizers/{organizerKey}/trainings/{trainingKey}/registrants",
      operationId: "registerForTraining",
      inputSchema: z.object({ organizerKey, trainingKey, body: registrantReqCreate }).strict(),
      handler: (input) =>
        run(
          z.object({ organizerKey, trainingKey, body: registrantReqCreate }).strict(),
          input,
          async (parsed): Promise<RegistrantCreated> =>
            client.registerForTraining(parsed.organizerKey, parsed.trainingKey, parsed.body as RegistrantReqCreate)
        ),
    },
    {
      name: "cancel_registration",
      description:
        "Cancel a registrant's registration via DELETE /organizers/{organizerKey}/trainings/{trainingKey}/registrants/{registrantKey}.",
      method: "DELETE",
      path: "/organizers/{organizerKey}/trainings/{trainingKey}/registrants/{registrantKey}",
      operationId: "cancelRegistration",
      inputSchema: registrantKeysSchema,
      handler: (input) =>
        run(registrantKeysSchema, input, async (parsed): Promise<void> =>
          client.cancelRegistration(parsed.organizerKey, parsed.trainingKey, parsed.registrantKey)
        ),
    },
    {
      name: "get_registrant",
      description:
        "Retrieve a specific registrant from GET /organizers/{organizerKey}/trainings/{trainingKey}/registrants/{registrantKey}.",
      method: "GET",
      path: "/organizers/{organizerKey}/trainings/{trainingKey}/registrants/{registrantKey}",
      operationId: "getRegistrant",
      inputSchema: registrantKeysSchema,
      handler: (input) =>
        run(registrantKeysSchema, input, async (parsed): Promise<Registrant> =>
          client.getRegistrant(parsed.organizerKey, parsed.trainingKey, parsed.registrantKey)
        ),
    },
    {
      name: "update_registration_settings_for_training",
      description:
        "Enable or disable web registration and confirmation emails via PUT /organizers/{organizerKey}/trainings/{trainingKey}/registrationSettings.",
      method: "PUT",
      path: "/organizers/{organizerKey}/trainings/{trainingKey}/registrationSettings",
      operationId: "updateRegistrationSettingsForTraining",
      inputSchema: z.object({ organizerKey, trainingKey, body: registrationSettings }).strict(),
      handler: (input) =>
        run(
          z.object({ organizerKey, trainingKey, body: registrationSettings }).strict(),
          input,
          async (parsed): Promise<void> =>
            client.updateRegistrationSettingsForTraining(
              parsed.organizerKey,
              parsed.trainingKey,
              parsed.body as RegistrationSettings
            )
        ),
    },
    {
      name: "get_start_url",
      description: "Get a URL that starts a training from GET /organizers/{organizerKey}/trainings/{trainingKey}/startUrl.",
      method: "GET",
      path: "/organizers/{organizerKey}/trainings/{trainingKey}/startUrl",
      operationId: "getStartUrl",
      inputSchema: trainingKeysSchema,
      handler: (input) =>
        run(trainingKeysSchema, input, async (parsed): Promise<string> =>
          client.getStartUrl(parsed.organizerKey, parsed.trainingKey)
        ),
    },
    {
      name: "update_training_times",
      description: "Update a training's start and end times via PUT /organizers/{organizerKey}/trainings/{trainingKey}/times.",
      method: "PUT",
      path: "/organizers/{organizerKey}/trainings/{trainingKey}/times",
      operationId: "updateTrainingTimes",
      inputSchema: z.object({ organizerKey, trainingKey, body: trainingTimesBody }).strict(),
      handler: (input) =>
        run(
          z.object({ organizerKey, trainingKey, body: trainingTimesBody }).strict(),
          input,
          async (parsed): Promise<NotifiedParties> =>
            client.updateTrainingTimes(parsed.organizerKey, parsed.trainingKey, parsed.body as TrainingTimes)
        ),
    },
    {
      name: "get_session_details_for_date_range",
      description: "Get session details over a date range via POST /reports/organizers/{organizerKey}/sessions.",
      method: "POST",
      path: "/reports/organizers/{organizerKey}/sessions",
      operationId: "getSessionDetailsForDateRange",
      inputSchema: z.object({ organizerKey, body: dateTimeRange }).strict(),
      handler: (input) =>
        run(
          z.object({ organizerKey, body: dateTimeRange }).strict(),
          input,
          async (parsed): Promise<Session[]> =>
            client.getSessionDetailsForDateRange(parsed.organizerKey, parsed.body as DateTimeRange)
        ),
    },
    {
      name: "get_attendance_details",
      description:
        "Retrieve attendees of a completed session from GET /reports/organizers/{organizerKey}/sessions/{sessionKey}/attendees.",
      method: "GET",
      path: "/reports/organizers/{organizerKey}/sessions/{sessionKey}/attendees",
      operationId: "getAttendanceDetails",
      inputSchema: z.object({ organizerKey, sessionKey }).strict(),
      handler: (input) =>
        run(z.object({ organizerKey, sessionKey }).strict(), input, async (parsed): Promise<Attendee[]> =>
          client.getAttendanceDetails(parsed.organizerKey, parsed.sessionKey)
        ),
    },
    {
      name: "get_session_details_for_training",
      description: "Get session details for a training from GET /reports/organizers/{organizerKey}/trainings/{trainingKey}.",
      method: "GET",
      path: "/reports/organizers/{organizerKey}/trainings/{trainingKey}",
      operationId: "getSessionDetailsForTraining",
      inputSchema: trainingKeysSchema,
      handler: (input) =>
        run(trainingKeysSchema, input, async (parsed): Promise<Session[]> =>
          client.getSessionDetailsForTraining(parsed.organizerKey, parsed.trainingKey)
        ),
    },
    {
      name: "get_recordings_for_training",
      description: "List online recordings of a training from GET /trainings/{trainingKey}/recordings.",
      method: "GET",
      path: "/trainings/{trainingKey}/recordings",
      operationId: "getRecordingsForTraining",
      inputSchema: z.object({ trainingKey }).strict(),
      handler: (input) =>
        run(z.object({ trainingKey }).strict(), input, async (parsed): Promise<RecordingsListForTraining> =>
          client.getRecordingsForTraining(parsed.trainingKey)
        ),
    },
    {
      name: "get_recording_download_by_id",
      description: "Get the download redirect for a recording from GET /trainings/{trainingKey}/recordings/{recordingId}.",
      method: "GET",
      path: "/trainings/{trainingKey}/recordings/{recordingId}",
      operationId: "getRecordingDownloadById",
      inputSchema: z.object({ trainingKey, recordingId }).strict(),
      handler: (input) =>
        run(z.object({ trainingKey, recordingId }).strict(), input, async (parsed): Promise<string> =>
          client.getRecordingDownloadById(parsed.trainingKey, parsed.recordingId)
        ),
    },
    {
      name: "start_training",
      description: "Get a login-free start URL for a training from GET /trainings/{trainingKey}/start.",
      method: "GET",
      path: "/trainings/{trainingKey}/start",
      operationId: "startTraining",
      inputSchema: z.object({ trainingKey }).strict(),
      handler: (input) =>
        run(z.object({ trainingKey }).strict(), input, async (parsed): Promise<HostUrl> =>
          client.startTraining(parsed.trainingKey)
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
