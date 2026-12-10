import { z } from "zod";
import {
  AMADEUS_MEDIA_TYPE,
  ApiError,
  OrchidClient,
  type ClientOptions,
  type FlightOrderResponse,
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

/** Semantic MCP server exposing every operation of the Flight Create Orders API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amadeus.com-amadeus-flight-create-orders-1.9.0-swagger";
const SERVER_VERSION = "0.0.1";

const phoneSchema = z
  .object({
    countryCallingCode: z.string().regex(/^[0-9+]{2,5}$/).optional(),
    deviceType: z.enum(["MOBILE", "LANDLINE", "FAX"]).optional(),
    number: z.string().regex(/^[0-9]{1,15}$/).optional(),
  })
  .strict();

const addressSchema = z
  .object({
    cityName: z.string().optional(),
    countryCode: z.string().optional(),
    lines: z.array(z.string()).optional(),
    postalBox: z.string().optional(),
    postalCode: z.string().optional(),
    stateName: z.string().optional(),
  })
  .strict();

const nameSchema = z
  .object({
    firstName: z.string().optional(),
    lastName: z.string().optional(),
    middleName: z.string().optional(),
    secondLastName: z.string().optional(),
  })
  .strict();

const contactSchema = z
  .object({
    address: addressSchema.optional(),
    addresseeName: nameSchema.optional(),
    companyName: z.string().optional(),
    emailAddress: z.string().optional(),
    language: z.string().optional(),
    phones: z.array(phoneSchema).optional(),
    purpose: z.enum(["STANDARD", "INVOICE", "STANDARD_WITHOUT_TRANSMISSION"]).optional(),
  })
  .strict();

const identityDocumentSchema = z
  .object({
    birthCountry: z.string().optional(),
    birthPlace: z.string().optional(),
    documentType: z
      .enum(["VISA", "PASSPORT", "IDENTITY_CARD", "KNOWN_TRAVELER", "REDRESS"])
      .optional(),
    expiryDate: z.string().optional(),
    holder: z.boolean().optional(),
    issuanceCountry: z.string().optional(),
    issuanceDate: z.string().optional(),
    issuanceLocation: z.string().optional(),
    nationality: z.string().optional(),
    number: z.string().optional(),
    validityCountry: z.string().optional(),
  })
  .strict();

const travelerSchema = z
  .object({
    contact: contactSchema.optional(),
    dateOfBirth: z.string().optional(),
    documents: z.array(identityDocumentSchema).optional(),
    gender: z.enum(["MALE", "FEMALE", "UNSPECIFIED", "UNDISCLOSED"]).optional(),
    id: z.string().optional(),
    name: nameSchema.optional(),
  })
  .strict();

const flightOfferSchema = z
  .object({
    id: z.string().optional(),
    type: z.string().optional(),
    source: z.enum(["GDS"]).optional(),
    instantTicketingRequired: z.boolean().optional(),
    disablePricing: z.boolean().optional(),
    paymentCardRequired: z.boolean().optional(),
    nonHomogeneous: z.boolean().optional(),
    oneWay: z.boolean().optional(),
    lastTicketingDate: z.string().optional(),
    numberOfBookableSeats: z.number().min(1).max(9).optional(),
    itineraries: z
      .array(
        z
          .object({
            duration: z.string().optional(),
            segments: z
              .array(
                z
                  .object({
                    id: z.string().optional(),
                    number: z.string().optional(),
                    carrierCode: z.string().optional(),
                    numberOfStops: z.number().optional(),
                    duration: z.string().optional(),
                    aircraft: z.object({ code: z.string().optional() }).strict().optional(),
                    arrival: z
                      .object({
                        at: z.string().optional(),
                        iataCode: z.string().optional(),
                        terminal: z.string().optional(),
                      })
                      .strict()
                      .optional(),
                    departure: z
                      .object({
                        at: z.string().optional(),
                        iataCode: z.string().optional(),
                        terminal: z.string().optional(),
                      })
                      .strict()
                      .optional(),
                    operating: z.object({ carrierCode: z.string().optional() }).strict().optional(),
                  })
                  .strict()
              )
              .min(1),
          })
          .strict()
      )
      .optional(),
    price: z
      .object({
        base: z.string().optional(),
        currency: z.string().optional(),
        billingCurrency: z.string().optional(),
        total: z.string().optional(),
        grandTotal: z.string().optional(),
      })
      .strict()
      .optional(),
    pricingOptions: z
      .object({
        fareType: z.array(z.literal("PUBLISHED")).optional(),
        includedCheckedBagsOnly: z.boolean().optional(),
        refundableFare: z.boolean().optional(),
        noPenaltyFare: z.boolean().optional(),
        noRestrictionFare: z.boolean().optional(),
      })
      .strict()
      .optional(),
    travelerPricings: z
      .array(
        z
          .object({
            travelerId: z.string(),
            travelerType: z
              .enum(["ADULT", "CHILD", "SENIOR", "YOUNG", "HELD_INFANT", "SEATED_INFANT", "STUDENT"])
              .optional(),
            fareOption: z.string().optional(),
            associatedAdultId: z.string().optional(),
            fareDetailsBySegment: z.array(z.record(z.string(), z.unknown())).optional(),
            price: z.record(z.string(), z.unknown()).optional(),
          })
          .strict()
      )
      .optional(),
    validatingAirlineCodes: z.array(z.string()).optional(),
  })
  .strict();

const remarksSchema = z
  .object({
    airline: z
      .array(
        z
          .object({
            subType: z.enum([
              "OTHER_SERVICE_INFORMATION",
              "KEYWORD",
              "OTHER_SERVICE",
              "CLIENT_ID",
              "ADVANCED_TICKET_TIME_LIMIT",
            ]),
            airlineCode: z.string(),
            text: z.string(),
            keyword: z.string().optional(),
            flightOfferIds: z.array(z.string()).optional(),
            travelerIds: z.array(z.string()).optional(),
          })
          .strict()
      )
      .optional(),
    general: z
      .array(
        z
          .object({
            subType: z.enum([
              "GENERAL_MISCELLANEOUS",
              "CONFIDENTIAL",
              "INVOICE",
              "QUALITY_CONTROL",
              "BACKOFFICE",
              "FULFILLMENT",
              "ITINERARY",
              "TICKETING_MISCELLANEOUS",
              "TOUR_CODE",
            ]),
            text: z.string(),
            category: z.string().optional(),
            flightOfferIds: z.array(z.string()).optional(),
            travelerIds: z.array(z.string()).optional(),
          })
          .strict()
      )
      .optional(),
  })
  .strict();

const ticketingAgreementSchema = z
  .object({
    option: z.enum(["CONFIRM", "DELAY_TO_QUEUE", "DELAY_TO_CANCEL"]).optional(),
    delay: z.string().optional(),
    dateTime: z.string().optional(),
    segmentIds: z.array(z.string()).optional(),
  })
  .strict();

const formOfIdentificationSchema = z
  .object({
    carrierCode: z.string().optional(),
    flightOfferIds: z.array(z.string()).optional(),
    identificationType: z
      .enum([
        "DRIVERS_LICENSE",
        "PASSPORT",
        "NATIONAL_IDENTITY_CARD",
        "BOOKING_CONFIRMATION",
        "TICKET",
        "OTHER_ID",
      ])
      .optional(),
    number: z.string().optional(),
    travelerIds: z.array(z.string()).optional(),
  })
  .strict();

const creditCardSchema = z
  .object({
    brand: z
      .enum([
        "VISA",
        "AMERICAN_EXPRESS",
        "MASTERCARD",
        "VISA_ELECTRON",
        "VISA_DEBIT",
        "MASTERCARD_DEBIT",
        "MAESTRO",
        "DINERS",
        "EASYPAY",
      ])
      .optional(),
    expiryDate: z.string().optional(),
    holder: z.string().optional(),
    number: z.string().optional(),
    securityCode: z.string().optional(),
    flightOfferIds: z.array(z.string()).optional(),
  })
  .strict();

const formOfPaymentSchema = z
  .object({
    creditCard: creditCardSchema.optional(),
    other: z
      .object({
        method: z.enum(["ACCOUNT", "CHECK", "CASH", "NONREFUNDABLE"]).optional(),
        flightOfferIds: z.array(z.string()).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const flightOrderSchema = z
  .object({
    type: z.string(),
    id: z.string().optional(),
    queuingOfficeId: z.string().optional(),
    ownerOfficeId: z.string().optional(),
    associatedRecords: z.array(z.record(z.string(), z.unknown())).optional(),
    automatedProcess: z.array(z.record(z.string(), z.unknown())).optional(),
    contacts: z.array(contactSchema).optional(),
    flightOffers: z.array(flightOfferSchema).min(1).max(6),
    formOfIdentifications: z.array(formOfIdentificationSchema).optional(),
    formOfPayments: z.array(formOfPaymentSchema).optional(),
    remarks: remarksSchema.optional(),
    ticketingAgreement: ticketingAgreementSchema.optional(),
    tickets: z.array(z.record(z.string(), z.unknown())).optional(),
    travelers: z.array(travelerSchema).min(1).max(18).optional(),
  })
  .strict();

const createFlightOrdersSchema = z
  .object({
    data: flightOrderSchema,
    accessToken: z
      .string()
      .min(1)
      .optional()
      .describe("Per-call OAuth2 bearer token overriding the client token"),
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
      name: "create_flight_orders",
      description:
        "Create a flight order (booking) from priced flight offers via POST /booking/flight-orders, " +
        `returning the order envelope as ${AMADEUS_MEDIA_TYPE}.`,
      method: "POST",
      path: "/booking/flight-orders",
      operationId: "createFligtOrders",
      inputSchema: createFlightOrdersSchema,
      handler: (input) =>
        run(createFlightOrdersSchema, input, async (parsed): Promise<FlightOrderResponse> =>
          client.createFlightOrders({
            body: { data: parsed.data },
            accessToken: parsed.accessToken,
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
