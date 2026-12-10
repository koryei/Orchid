import { z } from "zod";
import {
  ImpalaClient,
  type Booking,
  type BookingList,
  type ClientOptions,
  type Hotel,
  type HotelList,
  type RatePlan,
  type RatePlanList,
} from "./client.js";

const deepObject = z
  .record(z.union([z.string(), z.number(), z.boolean()]))
  .describe("Filter modifiers such as eq, gt, gte, lt and lte.");

const notes = z
  .object({
    fromGuest: z.string().optional(),
    fromSeller: z.string().optional(),
  })
  .strict();

const personInfo = z
  .object({
    firstName: z.string().min(1),
    lastName: z.string().min(1),
    email: z.string().min(1),
  })
  .strict();

const requestedRoom = z
  .object({
    rateId: z.string().min(1),
    adults: z.number().int().min(1),
    notes: notes.optional(),
  })
  .strict();

const bookingRequestFields = {
  start: z.string().min(1).describe("Arrival day in ISO 8601 format (YYYY-MM-DD)."),
  end: z.string().min(1).describe("Departure day in ISO 8601 format (YYYY-MM-DD)."),
  bookingContact: personInfo,
  rooms: z.array(requestedRoom).min(1),
  notes: notes.optional(),
  paymentType: z.literal("API").optional(),
};

export const ListBookingsInput = z
  .object({
    start: deepObject.optional(),
    end: deepObject.optional(),
    created: deepObject.optional(),
    updated: deepObject.optional(),
    size: z.number().int().min(1).optional(),
    offset: z.number().int().min(0).optional(),
    sortBy: z.string().min(1).optional(),
  })
  .strict();

export const CreateBookingInput = z.object(bookingRequestFields).strict();

export const RetrieveBookingInput = z.object({ bookingId: z.string().min(1) }).strict();

export const UpdateBookingInput = z
  .object({
    bookingId: z.string().min(1),
    ...bookingRequestFields,
    updateBookingVersionAtTimestamp: z.string().min(1),
  })
  .strict();

export const CancelBookingInput = z.object({ bookingId: z.string().min(1) }).strict();

export const UpdateBookingContactInput = z
  .object({
    bookingId: z.string().min(1),
    bookingContact: personInfo,
    updateBookingVersionAtTimestamp: z.string().min(1),
  })
  .strict();

export const ListHotelsInput = z
  .object({
    name: deepObject.optional(),
    starRating: deepObject.optional(),
    country: deepObject.optional(),
    start: z.string().min(1).optional(),
    end: z.string().min(1).optional(),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    radius: z.number().int().min(0).optional(),
    hotelIds: z.array(z.string().min(1)).optional(),
    created: deepObject.optional(),
    updated: deepObject.optional(),
    size: z.number().int().min(1).max(300).optional(),
    offset: z.number().int().min(0).optional(),
    sortBy: z.string().min(1).optional(),
  })
  .strict();

export const RetrieveHotelInput = z
  .object({
    hotelId: z.string().min(1),
    start: z.string().min(1).optional(),
    end: z.string().min(1).optional(),
  })
  .strict();

const ratePlanQuery = {
  updatedAt: deepObject.optional(),
  size: z.number().int().min(1).max(300).optional(),
  offset: z.number().int().min(0).optional(),
  start: z.string().min(1).optional(),
  end: z.string().min(1).optional(),
};

export const ListRatePlansForHotelInput = z
  .object({
    hotelId: z.string().min(1),
    roomId: z.string().min(1).optional(),
    ...ratePlanQuery,
  })
  .strict();

export const ListRatePlanForHotelForRatePlanIdInput = z
  .object({
    hotelId: z.string().min(1),
    ratePlanId: z.number().int(),
    roomTypeId: z.string().min(1).optional(),
    ...ratePlanQuery,
  })
  .strict();

export type ListBookingsArgs = z.infer<typeof ListBookingsInput>;
export type CreateBookingArgs = z.infer<typeof CreateBookingInput>;
export type RetrieveBookingArgs = z.infer<typeof RetrieveBookingInput>;
export type UpdateBookingArgs = z.infer<typeof UpdateBookingInput>;
export type CancelBookingArgs = z.infer<typeof CancelBookingInput>;
export type UpdateBookingContactArgs = z.infer<typeof UpdateBookingContactInput>;
export type ListHotelsArgs = z.infer<typeof ListHotelsInput>;
export type RetrieveHotelArgs = z.infer<typeof RetrieveHotelInput>;
export type ListRatePlansForHotelArgs = z.infer<typeof ListRatePlansForHotelInput>;
export type ListRatePlanForHotelForRatePlanIdArgs = z.infer<
  typeof ListRatePlanForHotelForRatePlanIdInput
>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

interface ToolDefinition<TInput, TOutput> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodType<TInput>;
  call: (client: ImpalaClient, input: TInput) => Promise<TOutput>;
}

function defineTool<TInput, TOutput>(
  definition: ToolDefinition<TInput, TOutput>,
  options: ClientOptions
): McpTool<TInput, TOutput> {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: async (input: TInput): Promise<TOutput> => {
      const parsed = definition.inputSchema.parse(input);
      return definition.call(new ImpalaClient(options), parsed);
    },
  };
}

export function createListBookingsTool(options: ClientOptions = {}) {
  return defineTool<ListBookingsArgs, BookingList>(
    {
      name: "list_bookings",
      description:
        "List all bookings, filtered by arrival, departure, creation or update timestamps with pagination and sorting.",
      method: "GET",
      path: "/bookings",
      operationId: "listBookings",
      inputSchema: ListBookingsInput,
      call: (client, input) => client.listBookings(input),
    },
    options
  );
}

export function createCreateBookingTool(options: ClientOptions = {}) {
  return defineTool<CreateBookingArgs, Booking>(
    {
      name: "create_booking",
      description: "Create a booking for the given rate ids, stay dates and guest contact.",
      method: "POST",
      path: "/bookings",
      operationId: "createBooking",
      inputSchema: CreateBookingInput,
      call: (client, input) => client.createBooking(input),
    },
    options
  );
}

export function createRetrieveBookingTool(options: ClientOptions = {}) {
  return defineTool<RetrieveBookingArgs, Booking>(
    {
      name: "retrieve_booking",
      description: "Retrieve every detail of a single booking by its identifier.",
      method: "GET",
      path: "/bookings/{bookingId}",
      operationId: "retrieveBooking",
      inputSchema: RetrieveBookingInput,
      call: (client, input) => client.retrieveBooking(input.bookingId),
    },
    options
  );
}

export function createUpdateBookingTool(options: ClientOptions = {}) {
  return defineTool<UpdateBookingArgs, Booking>(
    {
      name: "update_booking",
      description:
        "Change a confirmed booking: stay dates, rooms, rates or notes using the last known version timestamp.",
      method: "PUT",
      path: "/bookings/{bookingId}",
      operationId: "updateBooking",
      inputSchema: UpdateBookingInput,
      call: (client, input) => {
        const { bookingId, ...body } = input;
        return client.updateBooking(bookingId, body);
      },
    },
    options
  );
}

export function createCancelBookingTool(options: ClientOptions = {}) {
  return defineTool<CancelBookingArgs, Booking>(
    {
      name: "cancel_booking",
      description: "Cancel a booking immediately and return the applied cancellation fee.",
      method: "DELETE",
      path: "/bookings/{bookingId}",
      operationId: "cancelBooking",
      inputSchema: CancelBookingInput,
      call: (client, input) => client.cancelBooking(input.bookingId),
    },
    options
  );
}

export function createUpdateBookingContactTool(options: ClientOptions = {}) {
  return defineTool<UpdateBookingContactArgs, Booking>(
    {
      name: "update_booking_contact",
      description: "Change the contact details attached to a confirmed booking.",
      method: "PUT",
      path: "/bookings/{bookingId}/booking-contact",
      operationId: "updateBookingContact",
      inputSchema: UpdateBookingContactInput,
      call: (client, input) =>
        client.updateBookingContact(input.bookingId, {
          bookingContact: input.bookingContact,
          updateBookingVersionAtTimestamp: input.updateBookingVersionAtTimestamp,
        }),
    },
    options
  );
}

export function createListHotelsTool(options: ClientOptions = {}) {
  return defineTool<ListHotelsArgs, HotelList>(
    {
      name: "list_hotels",
      description:
        "List bookable hotels worldwide, filtered by name, star rating, country, geo radius, hotel ids or availability dates.",
      method: "GET",
      path: "/hotels",
      operationId: "listHotels",
      inputSchema: ListHotelsInput,
      call: (client, input) => client.listHotels(input),
    },
    options
  );
}

export function createRetrieveHotelTool(options: ClientOptions = {}) {
  return defineTool<RetrieveHotelArgs, Hotel>(
    {
      name: "retrieve_hotel",
      description: "Retrieve the full content, room types and rates of a single hotel.",
      method: "GET",
      path: "/hotels/{hotelId}",
      operationId: "retrieveHotel",
      inputSchema: RetrieveHotelInput,
      call: (client, input) =>
        client.retrieveHotel(input.hotelId, { start: input.start, end: input.end }),
    },
    options
  );
}

export function createListRatePlansForHotelTool(options: ClientOptions = {}) {
  return defineTool<ListRatePlansForHotelArgs, RatePlanList>(
    {
      name: "list_rate_plans_for_hotel",
      description:
        "List every rate plan of a hotel with per-date prices, occupancy levels and availability (rate calendar).",
      method: "GET",
      path: "/hotels/{hotelId}/rate-plans",
      operationId: "listRatePlansForHotel",
      inputSchema: ListRatePlansForHotelInput,
      call: (client, input) => {
        const { hotelId, ...query } = input;
        return client.listRatePlansForHotel(hotelId, query);
      },
    },
    options
  );
}

export function createListRatePlanForHotelTool(options: ClientOptions = {}) {
  return defineTool<ListRatePlanForHotelForRatePlanIdArgs, RatePlan>(
    {
      name: "list_rate_plan_for_hotel",
      description: "List a single rate plan of a hotel with per-date prices and availability.",
      method: "GET",
      path: "/hotels/{hotelId}/rate-plans/{ratePlanId}",
      operationId: "listRatePlanForHotelForRatePlanId",
      inputSchema: ListRatePlanForHotelForRatePlanIdInput,
      call: (client, input) => {
        const { hotelId, ratePlanId, ...query } = input;
        return client.listRatePlanForHotelForRatePlanId(hotelId, ratePlanId, query);
      },
    },
    options
  );
}

export function createMcpTools(options: ClientOptions = {}) {
  return [
    createListBookingsTool(options),
    createCreateBookingTool(options),
    createRetrieveBookingTool(options),
    createUpdateBookingTool(options),
    createCancelBookingTool(options),
    createUpdateBookingContactTool(options),
    createListHotelsTool(options),
    createRetrieveHotelTool(options),
    createListRatePlansForHotelTool(options),
    createListRatePlanForHotelTool(options),
  ] as const;
}

export const MCP_TOOLS = createMcpTools();

export type McpToolUnion = (typeof MCP_TOOLS)[number];

export function findTool(name: string): McpToolUnion | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
