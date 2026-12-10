import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type FlightOffersPricingResponse,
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

/** Semantic MCP server exposing every operation of the Flight Offers Price API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amadeus.com-amadeus-flight-offers-price-1.2.2-swagger";
const SERVER_VERSION = "0.0.1";

const paymentBrandSchema = z.enum([
  "VISA",
  "AMERICAN_EXPRESS",
  "MASTERCARD",
  "VISA_ELECTRON",
  "VISA_DEBIT",
  "MASTERCARD_DEBIT",
  "MAESTRO",
  "DINERS",
  "MASTERCARD_IXARIS",
  "VISA_IXARIS",
  "MASTERCARD_AIRPLUS",
  "UATP_AIRPLUS",
]);

const documentTypeSchema = z.enum(["VISA", "PASSPORT", "IDENTITY_CARD", "KNOWN_TRAVELER", "REDRESS"]);

const flightOfferSchema = z
  .object({
    id: z.string().min(1).describe("Id of the flight offer"),
    type: z.string().min(1).describe("the resource name, e.g. flight-offer"),
  })
  .passthrough()
  .describe("A flight offer as returned by the shopping APIs");

const phoneSchema = z
  .object({
    countryCallingCode: z.string().describe("Country calling code, e.g. 1 for US"),
    deviceType: z.enum(["MOBILE", "LANDLINE", "FAX"]).optional().describe("Type of the device"),
    number: z.string().describe("Phone number composed of digits only"),
  })
  .strict();

const contactSchema = z
  .object({
    companyName: z.string().optional().describe("Name of the company"),
    emailAddress: z.string().optional().describe("Email address, e.g. john@smith.com"),
    phones: z.array(phoneSchema).max(3).optional().describe("Phone numbers (max 3)"),
  })
  .strict();

const identityDocumentSchema = z
  .object({
    birthPlace: z.string().optional().describe("Birth place as indicated on the document"),
    documentType: documentTypeSchema.optional().describe("the nature/type of the document"),
    expiryDate: z.string().optional().describe("Date after which the document is not valid anymore"),
    holder: z.boolean().optional().describe("true when the traveler is the holder of the document"),
    issuanceCountry: z.string().optional().describe("ISO 3166-1 alpha-2 of the issuing country"),
    issuanceDate: z.string().optional().describe("Date at which the document has been issued"),
    issuanceLocation: z.string().optional().describe("Place where the document has been issued"),
    nationality: z.string().optional().describe("ISO 3166-1 alpha-2 nationality on the document"),
    number: z.string().optional().describe("The document number, e.g. QFU514563221J"),
  })
  .strict();

const nameSchema = z
  .object({
    firstName: z.string().optional().describe("First name"),
    lastName: z.string().optional().describe("Last name"),
    middleName: z.string().optional().describe("Middle name(s)"),
    secondLastName: z.string().optional().describe("second last name"),
  })
  .strict();

const travelerSchema = z
  .object({
    contact: contactSchema.optional().describe("contact information"),
    dateOfBirth: z.string().optional().describe("The date of birth in ISO 8601 format (yyyy-mm-dd)"),
    documents: z.array(identityDocumentSchema).optional().describe("Advanced Passenger Information documents"),
    gender: z.enum(["MALE", "FEMALE"]).optional().describe("The gender"),
    id: z.string().optional().describe("item identifier"),
    name: nameSchema.optional().describe("name of the traveler"),
  })
  .strict();

const pricingBodySchema = z
  .object({
    type: z.string().min(1).describe("the resource name, e.g. flight-offers-pricing"),
    flightOffers: z
      .array(flightOfferSchema)
      .min(1)
      .max(6)
      .describe("list of flight offers to price (1 to 6)"),
    payments: z
      .array(
        z
          .object({
            binNumber: z.number().int().describe("The first 6 digits of the credit card"),
            brand: paymentBrandSchema.optional().describe("credit card brand"),
            flightOfferIds: z
              .array(z.string())
              .min(1)
              .max(6)
              .optional()
              .describe("Id of the flightOffers to pay"),
          })
          .strict()
      )
      .max(6)
      .optional()
      .describe("payment information for retrieve eventual credit card fees"),
    travelers: z.array(travelerSchema).max(18).optional().describe("list of travelers"),
  })
  .strict();

const quoteAirOffersSchema = z
  .object({
    body: pricingBodySchema.describe("The flight-offers pricing query payload"),
    include: z
      .array(z.enum(["credit-card-fees", "bags", "other-services", "detailed-fare-rules"]))
      .optional()
      .describe("Sub-resources to be included in the pricing response"),
    forceClass: z
      .boolean()
      .optional()
      .describe("Force the usage of the booking class instead of the best available price"),
    httpMethodOverride: z
      .string()
      .regex(/^[A-Z]+$/, "httpMethodOverride must be an HTTP method such as GET")
      .optional()
      .describe("Value of the X-HTTP-Method-Override header (default GET)"),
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

type QuoteAirOffersInput = z.infer<typeof quoteAirOffersSchema>;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "quote_air_offers",
      description:
        "Confirm the price of a list of flight offers (with optional credit-card-fee, bag, other-service and detailed-fare-rules sub-resources) via POST /shopping/flight-offers/pricing.",
      method: "POST",
      path: "/shopping/flight-offers/pricing",
      operationId: "quoteAirOffers",
      inputSchema: quoteAirOffersSchema,
      handler: (input) =>
        run(quoteAirOffersSchema, input, async (parsed: QuoteAirOffersInput): Promise<FlightOffersPricingResponse> =>
          client.quoteAirOffers({
            body: parsed.body,
            include: parsed.include,
            forceClass: parsed.forceClass,
            httpMethodOverride: parsed.httpMethodOverride,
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
