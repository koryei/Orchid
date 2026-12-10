import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type CollectionResponse,
  type BaseResponse,
  type AssignRoomResponse,
  type CancellationResponse,
  type ReservationConfirmation,
  type TotalCountResponse,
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

/** Semantic MCP server exposing every operation of the hetras Booking API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-hetras-certification.net-booking-v0-swagger";
const SERVER_VERSION = "0.0.1";

const jsonBody = z.record(z.unknown()).describe("Raw JSON request body as defined by the OpenAPI document");
const patchBody = z
  .array(z.record(z.unknown()))
  .min(1)
  .describe("A set of JSON Patch operations ({op, path, value})");

const expandNoneBreakdown = z.enum(["None", "Breakdown"]);
const expandNoneRoomRates = z.enum(["None", "RoomRates"]);
const excludeNoneCustomers = z.enum(["None", "Customers"]);
const paging = {
  skip: z.number().int().optional().describe("Amount of items to skip"),
  top: z.number().int().optional().describe("Amount of items to select"),
  inlinecount: z.enum(["None", "AllPages"]).optional().describe("Return total number of items for a filter"),
};
const bookingFilters = {
  hotelId: z.number().int().optional().describe("Only return bookings for this specific hotel"),
  cancellationId: z.string().optional().describe("Return bookings for this cancellation id"),
  reservationNumber: z.number().int().optional().describe("Return bookings matching this reservation number"),
  customerName: z.string().optional().describe("Guest or contact first/last name contains this value"),
  customerEmail: z.string().optional().describe("Primary email of a guest or contact contains this value"),
  customerId: z.string().optional().describe("Id of one of the guests or the contact matches this value"),
  roomNumber: z.string().optional().describe("Bookings having the specified room number assigned"),
  externalId: z.string().optional().describe("Bookings exactly matching the specified external id"),
  companyName: z.string().optional().describe("Company or travel agent profile name contains this value"),
  companyId: z.string().optional().describe("Id of the company or travel agent profile matches this value"),
  companyEmail: z.string().optional().describe("Primary email of the company or travel agent profile"),
  blockCode: z.string().optional().describe("Bookings where the block code matches this value"),
  reservationStatuses: z.array(z.string()).optional().describe("Reservation statuses to match"),
  marketCodes: z.array(z.string()).optional().describe("Market codes to match"),
  channelCodes: z.array(z.string()).optional().describe("Channel codes to match"),
  subChannelCodes: z.array(z.string()).optional().describe("Subchannel codes to match"),
  roomTypes: z.array(z.string()).optional().describe("Room types to match"),
  ratePlanCodes: z.array(z.string()).optional().describe("Rate plan codes to match"),
  labels: z.array(z.string()).optional().describe("Reservations carrying at least one of the labels"),
  from: z.string().optional().describe("Start date for the selected date filter"),
  to: z.string().optional().describe("End date for the selected date filter"),
  dateFilter: z
    .enum(["ArrivalDate", "DepartureDate", "StayDate", "CreationDate", "ModificationDate"])
    .optional()
    .describe("Date field the from/to range applies to"),
  exclude: z.enum(["Customers"]).optional().describe("Request reservations without personal data (GDPR)"),
};

const addonsSchema = z
  .object({
    hotelId: z.number().int().describe("Hotel id to request offers for"),
    arrivalDate: z.string().min(1).describe("Arrival date (ISO-8601)"),
    departureDate: z.string().min(1).describe("Departure date (ISO-8601)"),
    channelCode: z.string().min(1).describe("Channel code the rate plan is configured for"),
    adults: z.string().min(1).describe("Number of adults per room"),
    rooms: z.string().min(1).describe("Number of rooms"),
    roomType: z.string().min(1).describe("Room type code to filter offers"),
    ratePlanCode: z.string().min(1).describe("Rate plan code to filter offers"),
    expand: expandNoneBreakdown.optional().describe("Expand the rates breakdown if required"),
  })
  .strict();

const availabilitySchema = z
  .object({
    hotelId: z.number().int().describe("Hotel id to request availability for"),
    from: z.string().min(1).describe("First business day of the range"),
    to: z.string().min(1).describe("Last business day of the range"),
    expand: z.enum(["RoomTypes"]).optional().describe("Expand the room type breakdown"),
    ...paging,
  })
  .strict();

const blocksSchema = z
  .object({
    hotelId: z.number().int().optional().describe("Only return blocks for this hotel"),
    groupCode: z.string().optional().describe("Filter blocks by group code"),
    from: z.string().optional().describe("Blocks whose last departure is after this date"),
    to: z.string().optional().describe("Blocks whose last departure is before this date"),
    status: z.enum(["Cancelled", "Tentative", "Definite"]).optional().describe("Block statuses to match"),
    ratePlanCodes: z.array(z.string()).optional().describe("Related rate plan codes"),
    countDetails: z.boolean().optional().describe("Include block count details per room type"),
    ...paging,
  })
  .strict();

const blocksCountSchema = blocksSchema.omit({ skip: true, top: true, inlinecount: true });

const blockSchema = z
  .object({
    blockCode: z.string().min(1).describe("Block code composed of hotel code, dash and block code"),
  })
  .strict();

const bookingsSchema = z.object({ ...bookingFilters, ...paging }).strict();

const bookingsCountSchema = z
  .object({
    ...bookingFilters,
  })
  .strict();

const createBookingSchema = z
  .object({
    sendConfirmation: z.boolean().optional().describe("Whether to send a confirmation email to the primary guest"),
    reservation: jsonBody.describe("The reservation request model of the booking to create"),
  })
  .strict();

const bookingSchema = z
  .object({
    confirmationId: z.string().min(1).describe("Confirmation id of the booking"),
    expand: expandNoneRoomRates.optional().describe("Specifies the expand type"),
    exclude: excludeNoneCustomers.optional().describe("Specifies the exclude type"),
  })
  .strict();

const reservationSchema = z
  .object({
    confirmationId: z.string().min(1).describe("Confirmation id of the booking"),
    reservationNumber: z.number().int().describe("Reservation number"),
    expand: expandNoneRoomRates.optional().describe("Specifies the expand type"),
    exclude: excludeNoneCustomers.optional().describe("Specifies the exclude type"),
  })
  .strict();

const patchSchema = z
  .object({
    confirmationId: z.string().min(1).describe("Confirmation id of the booking"),
    reservationNumber: z.number().int().describe("Reservation number to update"),
    patch: patchBody.describe("A set of JSON Patch operations"),
  })
  .strict();

const assignRoomSchema = z
  .object({
    confirmationId: z.string().min(1).describe("Confirmation id of the booking"),
    reservationNumber: z.number().int().describe("Reservation number to assign a room to"),
    criteria: jsonBody
      .optional()
      .describe("Room selection criteria (condition, amenities, views, locations, room number)"),
  })
  .strict();

const cancelSchema = z
  .object({
    confirmationId: z.string().min(1).describe("Confirmation id of the booking"),
    reservationNumber: z.number().int().describe("Reservation number to cancel"),
    sendConfirmation: z.boolean().optional().describe("Whether to send a confirmation email to the primary guest"),
  })
  .strict();

const checkInSchema = z
  .object({
    confirmationId: z.string().min(1).describe("Confirmation id of the booking"),
    reservationNumber: z.number().int().describe("Reservation number to check in"),
    details: jsonBody.describe("Check-in details, for example the client identity"),
  })
  .strict();

const checkOutSchema = z
  .object({
    confirmationId: z.string().min(1).describe("Confirmation id of the booking"),
    reservationNumber: z.number().int().describe("Reservation number to check out"),
  })
  .strict();

const paymentTokenSchema = z
  .object({
    confirmationId: z.string().min(1).describe("Confirmation id of the booking"),
    reservationNumber: z.number().int().describe("Reservation number receiving the payment token"),
    authorization: jsonBody.describe("Authorization request with payment token and optional details"),
  })
  .strict();

const preAuthorizeSchema = z
  .object({
    confirmationId: z.string().min(1).describe("Confirmation id of the booking"),
    reservationNumber: z.number().int().describe("Reservation number to authorize"),
    authorization: jsonBody.describe("Terminal authorization details such as amount and client identity"),
  })
  .strict();

const dailyRatesSchema = z
  .object({
    hotelId: z.number().int().describe("Hotel id to request rates for"),
    from: z.string().min(1).describe("First business day of the range"),
    to: z.string().min(1).describe("Last business day of the range (inclusive)"),
    channelCode: z.string().min(1).describe("Channel code to look up rates for"),
    expand: z.array(z.enum(["None", "Policies", "RatePlans"])).optional().describe("Sections to expand"),
    ratePlanCodes: z.array(z.string()).optional().describe("Rate plan codes to show"),
    ...paging,
  })
  .strict();

const ratesSchema = z
  .object({
    hotelId: z.number().int().describe("Hotel id to request offers for"),
    arrivalDate: z.string().min(1).describe("Arrival date (ISO-8601)"),
    departureDate: z.string().min(1).describe("Departure date (ISO-8601)"),
    channelCode: z.string().min(1).describe("Channel code the rate plan is configured for"),
    adults: z.string().min(1).describe("Number of adults per room"),
    rooms: z.string().min(1).optional().describe("Number of rooms (default is 1)"),
    roomType: z.string().optional().describe("Only return offers with rates for this room type"),
    ratePlanCode: z.string().optional().describe("Only return offers for this rate plan"),
    groupCode: z.string().optional().describe("Only return offers for this group"),
    expand: expandNoneBreakdown.optional().describe("Expand the rates breakdown if required"),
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
      name: "addons_get",
      description: "Get a list of offers for addon services for the specified guest stay details.",
      method: "GET",
      path: "/api/booking/v0/addons",
      operationId: "Addons_Get",
      inputSchema: addonsSchema,
      handler: (input) =>
        run(addonsSchema, input, (parsed): Promise<CollectionResponse> => client.getAddons(parsed)),
    },
    {
      name: "availability_get",
      description: "Gets the availability and occupancy for a specific hotel and timespan.",
      method: "GET",
      path: "/api/booking/v0/availability",
      operationId: "Availability_Get",
      inputSchema: availabilitySchema,
      handler: (input) =>
        run(availabilitySchema, input, (parsed): Promise<CollectionResponse> => client.getAvailability(parsed)),
    },
    {
      name: "blocks_get",
      description: "Gets a list of blocks, optionally filtered by hotel, group code, dates or status.",
      method: "GET",
      path: "/api/booking/v0/blocks",
      operationId: "Blocks_GetBlocksAsync",
      inputSchema: blocksSchema,
      handler: (input) => run(blocksSchema, input, (parsed): Promise<CollectionResponse> => client.getBlocks(parsed)),
    },
    {
      name: "blocks_count",
      description: "Get total blocks count that match the given filter criteria.",
      method: "GET",
      path: "/api/booking/v0/blocks/$count",
      operationId: "Blocks_GetBlocksCountAsync",
      inputSchema: blocksCountSchema,
      handler: (input) =>
        run(blocksCountSchema, input, (parsed): Promise<TotalCountResponse> => client.getBlocksCount(parsed)),
    },
    {
      name: "blocks_get_single",
      description: "Gets the details for a specific block including blocked rooms per room type and day.",
      method: "GET",
      path: "/api/booking/v0/blocks/{blockCode}",
      operationId: "Blocks_GetSingleBlockAsync",
      inputSchema: blockSchema,
      handler: (input) =>
        run(blockSchema, input, (parsed): Promise<CollectionResponse> => client.getBlock(parsed)),
    },
    {
      name: "bookings_get_bookings",
      description: "Find bookings matching the given filter criteria.",
      method: "GET",
      path: "/api/booking/v0/bookings",
      operationId: "Bookings_GetBookings",
      inputSchema: bookingsSchema,
      handler: (input) =>
        run(bookingsSchema, input, (parsed): Promise<CollectionResponse> => client.getBookings(parsed)),
    },
    {
      name: "bookings_create_booking",
      description: "Create a new booking as defined in the request payload.",
      method: "POST",
      path: "/api/booking/v0/bookings",
      operationId: "Bookings_CreateBooking",
      inputSchema: createBookingSchema,
      handler: (input) =>
        run(createBookingSchema, input, (parsed): Promise<ReservationConfirmation> =>
          client.createBooking({ sendConfirmation: parsed.sendConfirmation }, parsed.reservation)
        ),
    },
    {
      name: "bookings_get_bookings_count",
      description: "Get total count of bookings matching the given filter criteria.",
      method: "GET",
      path: "/api/booking/v0/bookings/$count",
      operationId: "Bookings_GetBookingsCount",
      inputSchema: bookingsCountSchema,
      handler: (input) =>
        run(bookingsCountSchema, input, (parsed): Promise<TotalCountResponse> => client.getBookingsCount(parsed)),
    },
    {
      name: "bookings_get_booking",
      description: "Load all reservations for one booking by confirmation id.",
      method: "GET",
      path: "/api/booking/v0/bookings/{confirmationId}",
      operationId: "Bookings_GetBooking",
      inputSchema: bookingSchema,
      handler: (input) =>
        run(bookingSchema, input, (parsed): Promise<CollectionResponse> => client.getBooking(parsed)),
    },
    {
      name: "bookings_get_reservation",
      description: "Load a specific reservation from a booking.",
      method: "GET",
      path: "/api/booking/v0/bookings/{confirmationId}/reservations/{reservationNumber}",
      operationId: "Bookings_GetReservation",
      inputSchema: reservationSchema,
      handler: (input) =>
        run(reservationSchema, input, (parsed): Promise<CollectionResponse> => client.getReservation(parsed)),
    },
    {
      name: "bookings_patch",
      description: "Partially updates a reservation using JSON Patch operations.",
      method: "PATCH",
      path: "/api/booking/v0/bookings/{confirmationId}/reservations/{reservationNumber}",
      operationId: "Bookings_Patch",
      inputSchema: patchSchema,
      handler: (input) =>
        run(patchSchema, input, (parsed): Promise<CollectionResponse> =>
          client.patchReservation(
            { confirmationId: parsed.confirmationId, reservationNumber: parsed.reservationNumber },
            parsed.patch
          )
        ),
    },
    {
      name: "bookings_assign_room",
      description: "Assign a room to a reservation, optionally using room selection criteria.",
      method: "POST",
      path: "/api/booking/v0/bookings/{confirmationId}/reservations/{reservationNumber}/assign_room",
      operationId: "Bookings_PostRoomAssignment",
      inputSchema: assignRoomSchema,
      handler: (input) =>
        run(assignRoomSchema, input, (parsed): Promise<AssignRoomResponse> =>
          client.assignRoom(
            { confirmationId: parsed.confirmationId, reservationNumber: parsed.reservationNumber },
            parsed.criteria
          )
        ),
    },
    {
      name: "bookings_cancel_reservation",
      description: "Cancel one reservation and return the cancellation id and fee.",
      method: "POST",
      path: "/api/booking/v0/bookings/{confirmationId}/reservations/{reservationNumber}/cancel",
      operationId: "Bookings_CancelReservation",
      inputSchema: cancelSchema,
      handler: (input) =>
        run(cancelSchema, input, (parsed): Promise<CancellationResponse> =>
          client.cancelReservation({
            confirmationId: parsed.confirmationId,
            reservationNumber: parsed.reservationNumber,
            sendConfirmation: parsed.sendConfirmation,
          })
        ),
    },
    {
      name: "bookings_check_in",
      description: "Performs a check in operation for a reservation.",
      method: "POST",
      path: "/api/booking/v0/bookings/{confirmationId}/reservations/{reservationNumber}/check_in",
      operationId: "Bookings_CheckIn",
      inputSchema: checkInSchema,
      handler: (input) =>
        run(checkInSchema, input, (parsed): Promise<BaseResponse> =>
          client.checkIn(
            { confirmationId: parsed.confirmationId, reservationNumber: parsed.reservationNumber },
            parsed.details
          )
        ),
    },
    {
      name: "bookings_check_out",
      description: "Performs a check out operation for a reservation.",
      method: "POST",
      path: "/api/booking/v0/bookings/{confirmationId}/reservations/{reservationNumber}/check_out",
      operationId: "Bookings_CheckOut",
      inputSchema: checkOutSchema,
      handler: (input) =>
        run(checkOutSchema, input, (parsed): Promise<BaseResponse> =>
          client.checkOut({ confirmationId: parsed.confirmationId, reservationNumber: parsed.reservationNumber })
        ),
    },
    {
      name: "bookings_payment_token",
      description: "Post a payment token for a reservation.",
      method: "PUT",
      path: "/api/booking/v0/bookings/{confirmationId}/reservations/{reservationNumber}/payment_token",
      operationId: "Bookings_PaymentToken",
      inputSchema: paymentTokenSchema,
      handler: (input) =>
        run(paymentTokenSchema, input, (parsed): Promise<BaseResponse> =>
          client.putPaymentToken(
            { confirmationId: parsed.confirmationId, reservationNumber: parsed.reservationNumber },
            parsed.authorization
          )
        ),
    },
    {
      name: "bookings_pre_authorize",
      description: "Performs a chip and pin credit card authorization for a reservation.",
      method: "POST",
      path: "/api/booking/v0/bookings/{confirmationId}/reservations/{reservationNumber}/pre_authorize",
      operationId: "Bookings_TerminalAuthorization",
      inputSchema: preAuthorizeSchema,
      handler: (input) =>
        run(preAuthorizeSchema, input, (parsed): Promise<BaseResponse> =>
          client.preAuthorize(
            { confirmationId: parsed.confirmationId, reservationNumber: parsed.reservationNumber },
            parsed.authorization
          )
        ),
    },
    {
      name: "daily_rates_get",
      description: "Get a list of daily rates given a hotel id, a channel code and a date range.",
      method: "GET",
      path: "/api/booking/v0/daily_rates",
      operationId: "DailyRates_GetDailyRates",
      inputSchema: dailyRatesSchema,
      handler: (input) =>
        run(dailyRatesSchema, input, (parsed): Promise<CollectionResponse> => client.getDailyRates(parsed)),
    },
    {
      name: "rates_get",
      description: "Get a list of room offers for the specified guest stay details.",
      method: "GET",
      path: "/api/booking/v0/rates",
      operationId: "Rates_Get",
      inputSchema: ratesSchema,
      handler: (input) => run(ratesSchema, input, (parsed): Promise<CollectionResponse> => client.getRates(parsed)),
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

export type { ClientOptions };
