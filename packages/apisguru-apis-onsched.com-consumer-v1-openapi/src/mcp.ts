/**
 * Semantic MCP server for the OnSched Consumer API.
 *
 * Every tool uses a strict Zod schema with bounded strings, bounded arrays and
 * strict object shapes so hostile input cannot exhaust memory or smuggle
 * unexpected keys into the SDK. Errors are redacted before they are surfaced.
 */
import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AppointmentBookInput,
  type AppointmentInitialInput,
  type AppointmentRescheduleInput,
  type ClientOptions,
  type CustomerInput,
} from "./client";
import { MAX_STRING_LENGTH, redact } from "./guard";

/** Text content block returned by an MCP tool handler. */
export type McpTextContent = {
  readonly type: "text";
  readonly text: string;
};

/** Result envelope returned by an MCP tool handler. */
export type McpToolResult = {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
};

/** A semantic MCP tool bound to one OpenAPI operation. */
export type McpTool = {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
};

/** Semantic MCP server exposing every operation of the OnSched Consumer API. */
export type McpServer = {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
};

const SERVER_NAME = "apisguru-apis-onsched.com-consumer-v1-openapi";
const SERVER_VERSION = "0.0.1";
const MAX_ID_LENGTH = 256;
const MAX_TEXT_LENGTH = 4096;
const MAX_ARRAY_ITEMS = 50;

const idString = z.string().min(1).max(MAX_ID_LENGTH);
const idNumber = z.number().int().safe();
const text = z.string().max(MAX_TEXT_LENGTH);
const page = {
  offset: z.number().int().min(0).max(1_000_000).optional(),
  limit: z.number().int().min(1).max(100).optional(),
};
const locationId = z.string().min(1).max(MAX_ID_LENGTH).optional();
const jsonBody = z.record(z.string().max(MAX_ID_LENGTH), z.unknown());
const bookingFieldItem = z.object({ name: text.optional(), value: text.optional() }).strict();
const bookingFields = z.array(bookingFieldItem).max(MAX_ARRAY_ITEMS).optional();
const customFields = z.record(z.string().max(64), z.string().max(MAX_TEXT_LENGTH).optional()).optional();

function textResult(data: unknown): McpToolResult {
  const textValue = data === undefined ? "" : typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: textValue }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safe = redact(message);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  if (typeof input === "string" && input.length > MAX_STRING_LENGTH) {
    return errorResult(new Error(`input exceeds the maximum string length (${MAX_STRING_LENGTH})`));
  }
  const parsed = schema.safeParse(input ?? {});
  if (!parsed.success) {
    const detail = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
      .join("; ");
    return errorResult(new Error(detail));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

type ToolDef<Schema extends z.ZodTypeAny> = {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  schema: Schema;
  execute: (client: OrchidClient, parsed: z.infer<Schema>) => Promise<unknown>;
};

type ToolFactory = (client: OrchidClient) => McpTool;

function tool<Schema extends z.ZodTypeAny>(def: ToolDef<Schema>): ToolFactory {
  return (client) => ({
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.schema,
    handler: (input: unknown) => run(def.schema, input, (parsed) => def.execute(client, parsed)),
  });
}

const appointmentListSchema = z
  .object({
    locationId,
    email: text.optional(),
    lastname: text.optional(),
    phone: text.optional(),
    serviceId: text.optional(),
    calendarId: text.optional(),
    resourceId: text.optional(),
    customerId: text.optional(),
    serviceAllocationId: text.optional(),
    startDate: text.optional(),
    endDate: text.optional(),
    status: text.optional(),
    bookedBy: text.optional(),
    ...page,
  })
  .strict();

const createAppointmentSchema = z
  .object({
    completeBooking: z.enum(["BK", "RS", "IN"]).optional(),
    body: z.object({
      startDateTime: text.min(1),
      endDateTime: text.min(1),
      serviceId: text.min(1),
      locationId: z.string().max(MAX_ID_LENGTH).optional(),
      resourceId: text.optional(),
      resourceIds: text.optional(),
      resourceGroupId: text.optional(),
      serviceAllocationId: text.optional(),
      customerId: text.optional(),
      calendarId: text.optional(),
      bookingWindowId: text.optional(),
      travelAppointmentId: text.optional(),
      travelTimeMins: z.number().int().optional(),
      bookedBy: text.optional(),
      email: text.optional(),
      name: text.optional(),
      phone: text.optional(),
      phoneType: text.optional(),
      notes: text.optional(),
      customerMessage: text.optional(),
      groupSize: z.number().int().optional(),
      location: text.optional(),
      timezoneName: text.optional(),
      appointmentBookingFields: bookingFields,
      customerBookingFields: bookingFields,
      customFields,
    }),
  })
  .strict();

const locationFilterSchema = z.object({ locationId }).strict();

const idStringSchema = z.object({ id: idString }).strict();
const idNumberSchema = z.object({ id: idNumber }).strict();

const bookingBodySchema = z
  .object({
    email: text.optional(),
    name: text.optional(),
    phone: text.optional(),
    phoneExt: text.optional(),
    phoneType: text.optional(),
    notes: text.optional(),
    customerMessage: text.optional(),
    groupSize: z.number().int().optional(),
    appointmentBookingFields: bookingFields,
    customerBookingFields: bookingFields,
    customFields,
  })
  .strict();

const bookSchema = z.object({ id: idString, body: bookingBodySchema.optional() }).strict();

const confirmSchema = z.object({ id: idNumber, undo: z.boolean().optional() }).strict();

const noShowSchema = z.object({ id: idNumber, body: jsonBody.optional() }).strict();

const rescheduleSchema = z
  .object({
    id: idString,
    body: z.object({
      startDateTime: text.min(1),
      endDateTime: text.min(1),
      serviceId: text.optional(),
      resourceId: text.optional(),
      resourceIds: text.optional(),
      travelAppointmentId: text.optional(),
      travelTimeMins: z.number().int().optional(),
    }),
  })
  .strict();

const reserveSchema = z
  .object({ id: idString, sendNotifications: z.boolean().optional(), body: bookingBodySchema.optional() })
  .strict();

const availabilityBase = {
  serviceId: z.string().min(1).max(MAX_ID_LENGTH),
  startDate: z.string().min(1).max(64),
  endDate: z.string().min(1).max(64),
};

const availabilitySchema = z
  .object({
    ...availabilityBase,
    startTime: z.number().int().optional(),
    endTime: z.number().int().optional(),
    locationId,
    resourceId: text.optional(),
    resourceGroupId: text.optional(),
    resourceIds: text.optional(),
    roundRobin: text.optional(),
    duration: z.number().int().optional(),
    interval: z.number().int().optional(),
    timezoneName: text.optional(),
    tzOffset: z.number().int().optional(),
    destination: text.optional(),
    dayAvailabilityStartDate: text.optional(),
    dayAvailability: z.number().int().optional(),
    firstDayAvailable: z.boolean().optional(),
  })
  .strict();

const availabilityDaysSchema = z
  .object({
    ...availabilityBase,
    locationId,
    resourceId: text.optional(),
    tzOffset: z.number().int().optional(),
  })
  .strict();

const unavailableSchema = z
  .object({
    ...availabilityBase,
    locationId,
    resourceId: text.optional(),
    duration: z.number().int().optional(),
    tzOffset: z.number().int().optional(),
    skipTimePastUnavailability: z.boolean().optional(),
  })
  .strict();

const customerListSchema = z
  .object({
    locationId,
    groupId: text.optional(),
    email: text.optional(),
    lastname: text.optional(),
    deleted: z.boolean().optional(),
    ...page,
  })
  .strict();

const customerBodySchema = z
  .object({
    email: text.optional(),
    name: text.optional(),
    firstname: text.optional(),
    lastname: text.optional(),
    locationId,
    type: z.number().int().optional(),
    notificationType: text.optional(),
    sendLeadNotification: z.boolean().optional(),
    stripeCustomerId: text.optional(),
    address: z
      .object({
        addressLine1: text.optional(),
        addressLine2: text.optional(),
        city: text.optional(),
        state: text.optional(),
        postalCode: text.optional(),
        country: text.optional(),
      })
      .strict()
      .optional(),
    contact: z
      .object({
        businessPhone: text.optional(),
        businessPhoneExt: text.optional(),
        conferenceInfo: text.optional(),
        homePhone: text.optional(),
        mobilePhone: text.optional(),
        preferredPhoneType: text.optional(),
        skypeUsername: text.optional(),
      })
      .strict()
      .optional(),
    customFields,
  })
  .strict();

const updateCustomerSchema = z.object({ id: idString, body: customerBodySchema.optional() }).strict();

const emptySchema = z.object({}).strict();

const customerCustomFieldsSchema = z.object({ locationId, leadQuestions: z.boolean().optional() }).strict();

const statesSchema = z.object({ country: text.optional() }).strict();

const locationListSchema = z
  .object({
    name: text.optional(),
    nearestTo: text.optional(),
    proximity: z.number().int().optional(),
    units: text.optional(),
    serviceId: text.optional(),
    friendlyId: text.optional(),
    regionId: text.optional(),
    ignorePrimary: z.boolean().optional(),
    ...page,
  })
  .strict();

const resourceGroupListSchema = z.object({ locationId, deleted: z.boolean().optional(), ...page }).strict();

const resourceListSchema = z
  .object({
    locationId,
    resourceGroupId: z.number().int().optional(),
    email: text.optional(),
    name: text.optional(),
    sortOrder: text.optional(),
    ...page,
  })
  .strict();

const resourceServicesSchema = z.object({ id: idNumber, ...page }).strict();

const serviceGroupListSchema = z.object({ locationId, ...page }).strict();

const serviceListSchema = z
  .object({
    locationId,
    serviceGroupId: z.number().int().optional(),
    defaultService: z.boolean().optional(),
    allLocations: z.boolean().optional(),
    scope: z.enum(["company", "location", "all"]).optional(),
    name: text.optional(),
    serviceId: text.optional(),
    sortOrder: z.enum(["natural", "name"]).optional(),
    sortDescending: z.boolean().optional(),
    ...page,
  })
  .strict();

const serviceAllocationsSchema = z
  .object({
    id: z.string().min(1).max(MAX_ID_LENGTH),
    locationId,
    resourceId: text.optional(),
    startDate: text.optional(),
    endDate: text.optional(),
    ...page,
  })
  .strict();

const serviceResourcesSchema = z.object({ id: idString, locationId, ...page }).strict();

const TOOL_FACTORIES: readonly ToolFactory[] = [
  tool({
    name: "list_appointments",
    description: "List appointments with paging and filters (GET /consumer/v1/appointments).",
    method: "GET",
    path: "/consumer/v1/appointments",
    operationId: "listAppointments",
    schema: appointmentListSchema,
    execute: (client, p) => client.listAppointments(p),
  }),
  tool({
    name: "create_appointment",
    description: "Create an appointment, optionally completing the booking (POST /consumer/v1/appointments).",
    method: "POST",
    path: "/consumer/v1/appointments",
    operationId: "createAppointment",
    schema: createAppointmentSchema,
    execute: (client, p) =>
      client.createAppointment(
        p.body as AppointmentInitialInput,
        p.completeBooking === undefined ? {} : { completeBooking: p.completeBooking }
      ),
  }),
  tool({
    name: "get_appointment_booking_fields",
    description: "Read the appointment booking field definitions for a location.",
    method: "GET",
    path: "/consumer/v1/appointments/bookingfields",
    operationId: "getAppointmentBookingFields",
    schema: locationFilterSchema,
    execute: (client, p) => client.getAppointmentBookingFields(p),
  }),
  tool({
    name: "get_appointment_custom_fields",
    description: "Read the appointment custom field definitions for a location.",
    method: "GET",
    path: "/consumer/v1/appointments/customfields",
    operationId: "getAppointmentCustomFields",
    schema: locationFilterSchema,
    execute: (client, p) => client.getAppointmentCustomFields(p),
  }),
  tool({
    name: "delete_appointment",
    description: "Permanently delete an appointment in Initial status.",
    method: "DELETE",
    path: "/consumer/v1/appointments/{id}",
    operationId: "deleteAppointment",
    schema: idStringSchema,
    execute: (client, p) => client.deleteAppointment(p.id),
  }),
  tool({
    name: "get_appointment",
    description: "Fetch a single appointment by id.",
    method: "GET",
    path: "/consumer/v1/appointments/{id}",
    operationId: "getAppointment",
    schema: idStringSchema,
    execute: (client, p) => client.getAppointment(p.id),
  }),
  tool({
    name: "book_appointment",
    description: "Book an appointment that is in Initial status.",
    method: "PUT",
    path: "/consumer/v1/appointments/{id}/book",
    operationId: "bookAppointment",
    schema: bookSchema,
    execute: (client, p) => client.bookAppointment(p.id, (p.body ?? {}) as AppointmentBookInput),
  }),
  tool({
    name: "cancel_appointment",
    description: "Cancel a booked or reserved appointment.",
    method: "PUT",
    path: "/consumer/v1/appointments/{id}/cancel",
    operationId: "cancelAppointment",
    schema: idStringSchema,
    execute: (client, p) => client.cancelAppointment(p.id),
  }),
  tool({
    name: "confirm_appointment",
    description: "Confirm an appointment, optionally undoing the confirmation.",
    method: "PUT",
    path: "/consumer/v1/appointments/{id}/confirm",
    operationId: "confirmAppointment",
    schema: confirmSchema,
    execute: (client, p) => client.confirmAppointment(p.id, p.undo === undefined ? {} : { undo: p.undo }),
  }),
  tool({
    name: "set_appointment_no_show",
    description: "Mark an appointment as NoShow.",
    method: "PUT",
    path: "/consumer/v1/appointments/{id}/noshow",
    operationId: "setAppointmentNoShow",
    schema: noShowSchema,
    execute: (client, p) => client.setAppointmentNoShow(p.id, p.body ?? {}),
  }),
  tool({
    name: "reschedule_appointment",
    description: "Reschedule a booked appointment to a new time, service and/or resource.",
    method: "PUT",
    path: "/consumer/v1/appointments/{id}/reschedule",
    operationId: "rescheduleAppointment",
    schema: rescheduleSchema,
    execute: (client, p) => client.rescheduleAppointment(p.id, p.body as AppointmentRescheduleInput),
  }),
  tool({
    name: "reserve_appointment",
    description: "Reserve an appointment in Initial status without completing the booking.",
    method: "PUT",
    path: "/consumer/v1/appointments/{id}/reserve",
    operationId: "reserveAppointment",
    schema: reserveSchema,
    execute: (client, p) =>
      client.reserveAppointment(
        p.id,
        (p.body ?? {}) as AppointmentBookInput,
        p.sendNotifications === undefined ? {} : { sendNotifications: p.sendNotifications }
      ),
  }),
  tool({
    name: "get_availability",
    description: "Search available time slots for a service within a date range.",
    method: "GET",
    path: "/consumer/v1/availability/{serviceId}/{startDate}/{endDate}",
    operationId: "getAvailability",
    schema: availabilitySchema,
    execute: (client, p) => {
      const { serviceId, startDate, endDate, ...rest } = p;
      return client.getAvailability(serviceId, startDate, endDate, rest);
    },
  }),
  tool({
    name: "get_available_days",
    description: "Day-level availability for a service within a date range.",
    method: "GET",
    path: "/consumer/v1/availability/{serviceId}/{startDate}/{endDate}/days",
    operationId: "getAvailableDays",
    schema: availabilityDaysSchema,
    execute: (client, p) => {
      const { serviceId, startDate, endDate, ...rest } = p;
      return client.getAvailableDays(serviceId, startDate, endDate, rest);
    },
  }),
  tool({
    name: "get_unavailable_times",
    description: "Explain why times are unavailable for a service within a date range.",
    method: "GET",
    path: "/consumer/v1/availability/{serviceId}/{startDate}/{endDate}/unavailable",
    operationId: "getUnavailableTimes",
    schema: unavailableSchema,
    execute: (client, p) => {
      const { serviceId, startDate, endDate, ...rest } = p;
      return client.getUnavailableTimes(serviceId, startDate, endDate, rest);
    },
  }),
  tool({
    name: "list_customers",
    description: "List customers with paging and filters.",
    method: "GET",
    path: "/consumer/v1/customers",
    operationId: "listCustomers",
    schema: customerListSchema,
    execute: (client, p) => client.listCustomers(p),
  }),
  tool({
    name: "create_customer",
    description: "Create a customer record.",
    method: "POST",
    path: "/consumer/v1/customers",
    operationId: "createCustomer",
    schema: customerBodySchema,
    execute: (client, p) => client.createCustomer(p as CustomerInput),
  }),
  tool({
    name: "get_customer_booking_fields",
    description: "Read the customer booking field definitions for a location.",
    method: "GET",
    path: "/consumer/v1/customers/bookingfields",
    operationId: "getCustomerBookingFields",
    schema: locationFilterSchema,
    execute: (client, p) => client.getCustomerBookingFields(p),
  }),
  tool({
    name: "list_countries",
    description: "List country codes supported by OnSched.",
    method: "GET",
    path: "/consumer/v1/customers/countries",
    operationId: "listCountries",
    schema: emptySchema,
    execute: (client) => client.listCountries(),
  }),
  tool({
    name: "get_customer_custom_fields",
    description: "Read the customer custom field definitions for a location.",
    method: "GET",
    path: "/consumer/v1/customers/customfields",
    operationId: "getCustomerCustomFields",
    schema: customerCustomFieldsSchema,
    execute: (client, p) => client.getCustomerCustomFields(p),
  }),
  tool({
    name: "list_states",
    description: "List state codes, optionally filtered by country.",
    method: "GET",
    path: "/consumer/v1/customers/states",
    operationId: "listStates",
    schema: statesSchema,
    execute: (client, p) => client.listStates(p),
  }),
  tool({
    name: "delete_customer",
    description: "Permanently delete a customer.",
    method: "DELETE",
    path: "/consumer/v1/customers/{id}",
    operationId: "deleteCustomer",
    schema: idStringSchema,
    execute: (client, p) => client.deleteCustomer(p.id),
  }),
  tool({
    name: "get_customer",
    description: "Fetch a single customer by id.",
    method: "GET",
    path: "/consumer/v1/customers/{id}",
    operationId: "getCustomer",
    schema: idStringSchema,
    execute: (client, p) => client.getCustomer(p.id),
  }),
  tool({
    name: "update_customer",
    description: "Update a customer record; blank fields are left unchanged.",
    method: "PUT",
    path: "/consumer/v1/customers/{id}",
    operationId: "updateCustomer",
    schema: updateCustomerSchema,
    execute: (client, p) => client.updateCustomer(p.id, (p.body ?? {}) as CustomerInput),
  }),
  tool({
    name: "list_locations",
    description: "List business locations with paging and filters.",
    method: "GET",
    path: "/consumer/v1/locations",
    operationId: "listLocations",
    schema: locationListSchema,
    execute: (client, p) => client.listLocations(p),
  }),
  tool({
    name: "get_location",
    description: "Fetch a single business location by id.",
    method: "GET",
    path: "/consumer/v1/locations/{id}",
    operationId: "getLocation",
    schema: idStringSchema,
    execute: (client, p) => client.getLocation(p.id),
  }),
  tool({
    name: "list_resource_groups",
    description: "List resource groups for a location.",
    method: "GET",
    path: "/consumer/v1/resourcegroups",
    operationId: "listResourceGroups",
    schema: resourceGroupListSchema,
    execute: (client, p) => client.listResourceGroups(p),
  }),
  tool({
    name: "get_resource_group",
    description: "Fetch a single resource group by id.",
    method: "GET",
    path: "/consumer/v1/resourcegroups/{id}",
    operationId: "getResourceGroup",
    schema: idStringSchema,
    execute: (client, p) => client.getResourceGroup(p.id),
  }),
  tool({
    name: "list_resources",
    description: "List resources for a location with paging and filters.",
    method: "GET",
    path: "/consumer/v1/resources",
    operationId: "listResources",
    schema: resourceListSchema,
    execute: (client, p) => client.listResources(p),
  }),
  tool({
    name: "get_resource",
    description: "Fetch a single resource by id.",
    method: "GET",
    path: "/consumer/v1/resources/{id}",
    operationId: "getResource",
    schema: idNumberSchema,
    execute: (client, p) => client.getResource(p.id),
  }),
  tool({
    name: "get_resource_services",
    description: "List services linked to a resource.",
    method: "GET",
    path: "/consumer/v1/resources/{id}/services",
    operationId: "getResourceServices",
    schema: resourceServicesSchema,
    execute: (client, p) => {
      const { id, ...rest } = p;
      return client.getResourceServices(id, rest);
    },
  }),
  tool({
    name: "list_service_groups",
    description: "List service groups for a location.",
    method: "GET",
    path: "/consumer/v1/servicegroups",
    operationId: "listServiceGroups",
    schema: serviceGroupListSchema,
    execute: (client, p) => client.listServiceGroups(p),
  }),
  tool({
    name: "get_service_group",
    description: "Fetch a single service group by id.",
    method: "GET",
    path: "/consumer/v1/servicegroups/{id}",
    operationId: "getServiceGroup",
    schema: idNumberSchema,
    execute: (client, p) => client.getServiceGroup(p.id),
  }),
  tool({
    name: "list_services",
    description: "List services for a location with paging, filtering and sorting.",
    method: "GET",
    path: "/consumer/v1/services",
    operationId: "listServices",
    schema: serviceListSchema,
    execute: (client, p) => client.listServices(p),
  }),
  tool({
    name: "get_service_allocation",
    description: "Fetch a single service allocation by id.",
    method: "GET",
    path: "/consumer/v1/services/allocations/{id}",
    operationId: "getServiceAllocation",
    schema: idStringSchema,
    execute: (client, p) => client.getServiceAllocation(p.id),
  }),
  tool({
    name: "get_service",
    description: "Fetch a single service by id.",
    method: "GET",
    path: "/consumer/v1/services/{id}",
    operationId: "getService",
    schema: idNumberSchema,
    execute: (client, p) => client.getService(p.id),
  }),
  tool({
    name: "list_service_allocations",
    description: "List allocations for a service (0 for every allocation at a location).",
    method: "GET",
    path: "/consumer/v1/services/{id}/allocations",
    operationId: "listServiceAllocations",
    schema: serviceAllocationsSchema,
    execute: (client, p) => {
      const { id, ...rest } = p;
      return client.listServiceAllocations(id, rest);
    },
  }),
  tool({
    name: "list_service_resources",
    description: "List resources that provide a service.",
    method: "GET",
    path: "/consumer/v1/services/{id}/resources",
    operationId: "listServiceResources",
    schema: serviceResourcesSchema,
    execute: (client, p) => {
      const { id, ...rest } = p;
      return client.listServiceResources(id, rest);
    },
  }),
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_FACTORIES.map((factory) => factory(client));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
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
      const entry = tools.find((candidate) => candidate.name === name);
      if (!entry) {
        return { content: [{ type: "text", text: `Unknown tool: ${redact(String(name))}` }], isError: true };
      }
      return entry.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
