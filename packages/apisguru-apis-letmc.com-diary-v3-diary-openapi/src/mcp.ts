import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the agentOS Diary API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-letmc.com-diary-v3-diary-openapi";
const SERVER_VERSION = "v3-diary";

const bookingSchema = z
  .object({
    Start: z.string().optional().describe("The start time of the booking"),
    End: z.string().optional().describe("The end time of the booking"),
    StaffID: z.string().optional().describe("The unique ID of the staff member this booking is with"),
    StaffName: z.string().optional().describe("The name of the staff member this booking is with"),
  })
  .strict();

const guestDetailsSchema = z
  .object({
    OID: z.string().optional().describe("The unique identifier of a user, only submit this is known"),
    Forename: z.string().optional().describe("Forename"),
    Surname: z.string().optional().describe("Surname"),
    EmailAddress: z.string().optional().describe("Email address"),
    MobilePhone: z.string().optional().describe("Mobile phone"),
    AllowMarketingCorrespondence: z.boolean().optional().describe("Marketing Correspondence Preferences"),
  })
  .strict();

const appointmentDetailsSchema = z
  .object({
    AllocationDetails: bookingSchema.optional().describe("The allocation slot to book"),
    AppointmentType: z.string().optional().describe("The Appointment Type ID"),
    ExtraComments: z.string().optional().describe("Additional appointment comments"),
    Guests: z.array(guestDetailsSchema).optional().describe("A collection of guests linked to the appointment"),
    Subject: z.string().optional().describe("The subject of the appointment"),
  })
  .strict();

const feedbackSchema = z
  .object({
    AppointmentID: z.string().optional().describe("Appointment to submit feedback to"),
    Feedback: z.string().optional().describe("Feedback to submit"),
    PropertyID: z.string().optional().describe("Property to submit feedback to"),
  })
  .strict();

const pagingSchema = {
  offset: z.number().int().describe("The index of the first item to return"),
  count: z.number().int().describe("The maximum number of items to return (up to 1000 per request)"),
};

const shortName = z.string().min(1).describe("The unique client short-name");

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

const allocationsSchema = z
  .object({
    shortName,
    preferredDate: z.string().min(1).describe("The date to search from"),
    appointmentType: z.string().min(1).describe("The unique appointment type identifier"),
    lettings: z.boolean().optional().describe("Sales or Lettings property?"),
    propertyIdentifier: z
      .string()
      .optional()
      .describe("The unique property identifier (Sales or Lettings) determines branch and property type"),
    branchID: z.string().optional().describe("Branch ID to check appointments (required if no property submitted)"),
  })
  .strict();

const appointmentByIdSchema = z
  .object({
    shortName,
    appointmentID: z.string().min(1).describe("The unique appointment id"),
    lettings: z.boolean().optional().describe("Sales or Lettings property?"),
    allowMarketingCorrespondence: z.boolean().optional().describe("Marketing correspondence preference"),
  })
  .strict();

const postAppointmentSchema = z
  .object({
    shortName,
    propertyIdentifier: z
      .array(z.string().min(1))
      .min(1)
      .describe("The unique property identifiers (Sales or Lettings)"),
    lettings: z.boolean().optional().describe("Sales or Lettings property?"),
    body: appointmentDetailsSchema.describe("The appointment details model"),
  })
  .strict();

const putAppointmentSchema = z
  .object({
    shortName,
    appointmentID: z.string().min(1).describe("The unique appointment id"),
    lettings: z.boolean().optional().describe("Sales or Lettings property?"),
    allowMarketingCorrespondence: z.boolean().optional().describe("Marketing correspondence preference"),
    body: appointmentDetailsSchema.describe("The appointment details model"),
  })
  .strict();

const feedbackSubmissionSchema = z
  .object({
    shortName,
    body: feedbackSchema.describe("Feedback submission model"),
  })
  .strict();

const cancelSchema = z
  .object({
    shortName,
    appointmentID: z.string().min(1).describe("The unique appointment id"),
  })
  .strict();

const betweenDatesSchema = z
  .object({
    shortName,
    branchID: z.string().min(1).describe("The unique ID of the Branch"),
    startDate: z.string().min(1).describe("The search from date"),
    endDate: z.string().min(1).describe("The search to date"),
    appointmentTypesToSearch: z.array(z.string().min(1)).min(1).describe("The appointment IDs to search for"),
    ...pagingSchema,
  })
  .strict();

const pagedSchema = z
  .object({
    shortName,
    ...pagingSchema,
  })
  .strict();

const branchSchema = z
  .object({
    shortName,
    branchID: z.string().min(1).describe("The unique ID of the Branch"),
  })
  .strict();

const recurringSchema = z
  .object({
    shortName,
    branchID: z.string().min(1).describe("The unique ID of the Branch"),
    appointmentTypesToSearch: z.array(z.string().min(1)).min(1).describe("The appointment IDs to search for"),
    ...pagingSchema,
  })
  .strict();

const guestSearchSchema = z
  .object({
    shortname: z.string().min(1).describe("The unique client short-name"),
    branchID: z.string().min(1).describe("The unique ID of the Branch"),
    forename: z.string().min(1).describe("Guest forename"),
    emailaddress: z.string().min(1).describe("Guest email address"),
    surname: z.string().min(1).describe("Guest surname"),
    ...pagingSchema,
  })
  .strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_allocations",
      description:
        "Get a list of all available allocations for a date + 7 days for a specified appointment type from GET /v3/diary/{shortName}/allocations.",
      method: "GET",
      path: "/v3/diary/{shortName}/allocations",
      operationId: "DiaryController_GetAllocations",
      inputSchema: allocationsSchema,
      handler: (input) =>
        run(allocationsSchema, input, async (parsed) =>
          client.getAllocations({
            shortName: parsed.shortName,
            preferredDate: parsed.preferredDate,
            appointmentType: parsed.appointmentType,
            lettings: parsed.lettings,
            propertyIdentifier: parsed.propertyIdentifier,
            branchID: parsed.branchID,
          })
        ),
    },
    {
      name: "get_appointment",
      description: "Get an appointment by ID from GET /v3/diary/{shortName}/appointment.",
      method: "GET",
      path: "/v3/diary/{shortName}/appointment",
      operationId: "DiaryController_GetAppointment",
      inputSchema: appointmentByIdSchema,
      handler: (input) =>
        run(appointmentByIdSchema, input, async (parsed) =>
          client.getAppointment({ shortName: parsed.shortName, appointmentID: parsed.appointmentID })
        ),
    },
    {
      name: "post_appointment",
      description:
        "Post an appointment into a valid diary allocation via POST /v3/diary/{shortName}/appointment.",
      method: "POST",
      path: "/v3/diary/{shortName}/appointment",
      operationId: "DiaryController_PostAppointment",
      inputSchema: postAppointmentSchema,
      handler: (input) =>
        run(postAppointmentSchema, input, async (parsed) =>
          client.postAppointment({
            shortName: parsed.shortName,
            propertyIdentifier: parsed.propertyIdentifier,
            lettings: parsed.lettings,
            body: parsed.body,
          })
        ),
    },
    {
      name: "put_appointment",
      description:
        "Update an existing appointment using its unique identifier via PUT /v3/diary/{shortName}/appointment.",
      method: "PUT",
      path: "/v3/diary/{shortName}/appointment",
      operationId: "DiaryController_PutAppointment",
      inputSchema: putAppointmentSchema,
      handler: (input) =>
        run(putAppointmentSchema, input, async (parsed) =>
          client.putAppointment({
            shortName: parsed.shortName,
            appointmentID: parsed.appointmentID,
            lettings: parsed.lettings,
            allowMarketingCorrespondence: parsed.allowMarketingCorrespondence,
            body: parsed.body,
          })
        ),
    },
    {
      name: "delete_appointment",
      description:
        "Delete an existing appointment using its unique identifier via DELETE /v3/diary/{shortName}/appointment.",
      method: "DELETE",
      path: "/v3/diary/{shortName}/appointment",
      operationId: "DiaryController_DeleteAppointment",
      inputSchema: appointmentByIdSchema,
      handler: (input) =>
        run(appointmentByIdSchema, input, async (parsed) =>
          client.deleteAppointment({ shortName: parsed.shortName, appointmentID: parsed.appointmentID })
        ),
    },
    {
      name: "add_feedback",
      description: "Submit appointment feedback via POST /v3/diary/{shortName}/appointment/feedback.",
      method: "POST",
      path: "/v3/diary/{shortName}/appointment/feedback",
      operationId: "DiaryController_AddFeedback",
      inputSchema: feedbackSubmissionSchema,
      handler: (input) =>
        run(feedbackSubmissionSchema, input, async (parsed) =>
          client.addFeedback({ shortName: parsed.shortName, body: parsed.body })
        ),
    },
    {
      name: "cancel_appointment",
      description:
        "Cancel an existing appointment using its unique identifier via PATCH /v3/diary/{shortName}/appointment/{appointmentID}/cancel.",
      method: "PATCH",
      path: "/v3/diary/{shortName}/appointment/{appointmentID}/cancel",
      operationId: "DiaryController_CancelAppointment",
      inputSchema: cancelSchema,
      handler: (input) =>
        run(cancelSchema, input, async (parsed) =>
          client.cancelAppointment({ shortName: parsed.shortName, appointmentID: parsed.appointmentID })
        ),
    },
    {
      name: "get_appointments_between_dates",
      description:
        "A collection of diary appointments linked to a company filtered between specific dates and by appointment type from GET /v3/diary/{shortName}/appointmentsbetweendates.",
      method: "GET",
      path: "/v3/diary/{shortName}/appointmentsbetweendates",
      operationId: "DiaryController_GetAppointmentsBetweenDates",
      inputSchema: betweenDatesSchema,
      handler: (input) =>
        run(betweenDatesSchema, input, async (parsed) =>
          client.getAppointmentsBetweenDates({
            shortName: parsed.shortName,
            branchID: parsed.branchID,
            startDate: parsed.startDate,
            endDate: parsed.endDate,
            appointmentTypesToSearch: parsed.appointmentTypesToSearch,
            offset: parsed.offset,
            count: parsed.count,
          })
        ),
    },
    {
      name: "get_appointment_types",
      description: "A collection of all diary appointment types from GET /v3/diary/{shortName}/appointmenttypes.",
      method: "GET",
      path: "/v3/diary/{shortName}/appointmenttypes",
      operationId: "DiaryController_GetAppointmentTypes",
      inputSchema: pagedSchema,
      handler: (input) =>
        run(pagedSchema, input, async (parsed) =>
          client.getAppointmentTypes({ shortName: parsed.shortName, offset: parsed.offset, count: parsed.count })
        ),
    },
    {
      name: "get_branches",
      description: "All branches defined for a company from GET /v3/diary/{shortName}/company/branches.",
      method: "GET",
      path: "/v3/diary/{shortName}/company/branches",
      operationId: "CompanyController_GetBranches",
      inputSchema: pagedSchema,
      handler: (input) =>
        run(pagedSchema, input, async (parsed) =>
          client.getBranches({ shortName: parsed.shortName, offset: parsed.offset, count: parsed.count })
        ),
    },
    {
      name: "get_branch",
      description:
        "Get a specific branch given its unique Object ID (OID) from GET /v3/diary/{shortName}/company/branches/{branchID}.",
      method: "GET",
      path: "/v3/diary/{shortName}/company/branches/{branchID}",
      operationId: "CompanyController_GetBranch",
      inputSchema: branchSchema,
      handler: (input) =>
        run(branchSchema, input, async (parsed) =>
          client.getBranch({ shortName: parsed.shortName, branchID: parsed.branchID })
        ),
    },
    {
      name: "get_recurring_appointments",
      description:
        "Retrieves all recurring appointments from GET /v3/diary/{shortName}/recurringappointment.",
      method: "GET",
      path: "/v3/diary/{shortName}/recurringappointment",
      operationId: "DiaryController_GetRecurringAppointments",
      inputSchema: recurringSchema,
      handler: (input) =>
        run(recurringSchema, input, async (parsed) =>
          client.getRecurringAppointments({
            shortName: parsed.shortName,
            branchID: parsed.branchID,
            appointmentTypesToSearch: parsed.appointmentTypesToSearch,
            offset: parsed.offset,
            count: parsed.count,
          })
        ),
    },
    {
      name: "search_guest",
      description:
        "Match Guest Parameters with existing applicants from GET /v3/diary/{shortname}/{branchID}/guest/search.",
      method: "GET",
      path: "/v3/diary/{shortname}/{branchID}/guest/search",
      operationId: "DiaryController_SearchGuest",
      inputSchema: guestSearchSchema,
      handler: (input) =>
        run(guestSearchSchema, input, async (parsed) =>
          client.searchGuest({
            shortname: parsed.shortname,
            branchID: parsed.branchID,
            forename: parsed.forename,
            emailaddress: parsed.emailaddress,
            surname: parsed.surname,
            offset: parsed.offset,
            count: parsed.count,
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
