import { z } from "zod";
import {
  HotelBookingClient,
  type ClientOptions,
  type HotelBookedResponse,
} from "./client.js";

export const GuestNameInput = z
  .object({
    firstName: z
      .string()
      .min(1)
      .max(56)
      .describe("First name (and middle name) of the room guest."),
    lastName: z.string().min(1).max(57).describe("Last name of the room guest."),
    title: z.enum(["MR", "MRS", "MS"]).optional().describe("Title/gender of the room guest."),
  })
  .strict();

export const ContactInput = z
  .object({
    email: z
      .string()
      .min(3)
      .max(90)
      .regex(/^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$/)
      .describe("Email address of the guest."),
    phone: z
      .string()
      .min(6)
      .max(20)
      .regex(/^[+][1-9][0-9]{4,18}$/)
      .describe("Phone number of the guest in E.123 format, e.g. +33679278416."),
  })
  .strict();

export const StakeholderInput = z
  .object({
    name: GuestNameInput,
    contact: ContactInput,
    id: z.number().int().optional().describe("Item identifier of the guest."),
    hotelRewardsMember: z
      .string()
      .min(1)
      .max(21)
      .regex(/^[A-Z0-9-]{1,21}$/)
      .optional()
      .describe("Hotel chain rewards member number used for points and online check-in."),
  })
  .strict();

export const CardInput = z
  .object({
    vendorCode: z
      .string()
      .length(2)
      .regex(/^[A-Z]{2}$/)
      .describe("Card type code, e.g. VI (Visa), CA (MasterCard), AX (American Express)."),
    cardNumber: z.string().min(2).max(22).regex(/^[0-9]*$/).describe("Payment card number."),
    expiryDate: z
      .string()
      .length(7)
      .regex(/^[0-9]{4}-[0-9]{2}$/)
      .describe("Card expiration date formatted as YYYY-MM."),
  })
  .strict();

export const PaymentInput = z
  .object({
    method: z.enum(["creditCard"]).describe("Payment method, only creditCard is supported."),
    card: CardInput.optional().describe("Payment card details, mandatory for the creditCard method."),
    id: z.number().int().optional().describe("Payment identifier referenced by rooms."),
  })
  .strict();

export const RoomInput = z
  .object({
    guestIds: z.array(z.number().int()).optional().describe("Room main guest and accompanying guest ids."),
    paymentId: z.number().int().optional().describe("Payment id, defaults to the first payment."),
    specialRequest: z
      .string()
      .min(2)
      .max(120)
      .optional()
      .describe("Special request forwarded to the hotel reception."),
  })
  .strict();

export const CreateBookingInput = z
  .object({
    data: z
      .object({
        offerId: z
          .string()
          .min(2)
          .max(100)
          .regex(/^[A-Z0-9]*$/)
          .describe("Identifier of the hotel offer to book."),
        guests: z
          .array(StakeholderInput)
          .min(1)
          .max(99)
          .describe("Guest list, at least one guest is mandatory."),
        payments: z
          .array(PaymentInput)
          .min(1)
          .max(9)
          .optional()
          .describe("Payment information, often mandatory."),
        rooms: z
          .array(RoomInput)
          .min(1)
          .max(9)
          .optional()
          .describe("Room repartition, must match the shopping offer room quantity when used."),
      })
      .strict()
      .describe("Hotel booking query payload."),
    amaClientRef: z
      .string()
      .regex(/^[A-Z0-9_]*$/)
      .optional()
      .describe("Client reference used to track the request/response pair."),
    acceptEncoding: z
      .enum(["gzip", "identity"])
      .optional()
      .describe("Requested compression of the response."),
  })
  .strict();

export type CreateBookingInput = z.infer<typeof CreateBookingInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createCreateBookingTool(
  options: ClientOptions = {}
): McpTool<CreateBookingInput, HotelBookedResponse> {
  return {
    name: "create_hotel_booking",
    description:
      "Creates a hotel booking order for a shopped offer id, sending guests, payments and optional room repartition to the Amadeus Hotel Booking API.",
    method: "POST",
    path: "/booking/hotel-bookings",
    operationId: "createBooking",
    inputSchema: CreateBookingInput,
    handler: async (input: CreateBookingInput): Promise<HotelBookedResponse> => {
      const parsed = CreateBookingInput.parse(input);
      const client = new HotelBookingClient(options);
      return client.createBooking({
        body: { data: parsed.data },
        amaClientRef: parsed.amaClientRef,
        acceptEncoding: parsed.acceptEncoding,
      });
    },
  };
}

type AnyMcpTool = McpTool<CreateBookingInput, HotelBookedResponse>;

export const MCP_TOOLS: readonly AnyMcpTool[] = [createCreateBookingTool()];

export function findTool(name: string): AnyMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
