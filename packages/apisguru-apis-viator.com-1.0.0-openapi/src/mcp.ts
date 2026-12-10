import { z } from "zod";
import {
  ApiError,
  ViatorClient,
  type CancellationReason,
  type CancelBookingQuoteResponse,
  type CancelBookingResponse,
  type ClientOptions,
  type HealthCheckResponse,
  type JsonObject,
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

/** Semantic MCP server exposing every operation of the Viator Partner API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-viator.com-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

/** Free-form JSON object accepted by request bodies of the Viator services. */
const bodySchema = z.record(z.string(), z.unknown());
const bodyOnlySchema = z.object({ body: bodySchema.optional() }).strict();

const bookingReferenceSchema = z.string().min(1).describe("Booking reference identifier, e.g. BR-580669678");

const currencyCode = z.string().min(1).describe("Currency code, e.g. USD, EUR, AUD");
const topX = z.string().min(1).describe("Inclusive result range, e.g. 1-10");
const showUnavailable = z.boolean().describe("Include unavailable entries when true");
const sortOrderReview = z.string().min(1).describe("Review sort order, e.g. REVIEW_RATING_A");

const productSchema = z
  .object({
    code: z.string().min(1).describe("Unique alphanumeric product code, e.g. 5010SYDNEY"),
    currencyCode: currencyCode.optional(),
    sortOrder: sortOrderReview.optional(),
    voucherOption: z.enum(["VOUCHER_PAPER_ONLY", "VOUCHER_E"]).optional(),
    showUnavailable: showUnavailable.optional(),
    excludeTourGradeAvailability: z.boolean().optional(),
  })
  .strict();

const productPhotosSchema = z
  .object({
    code: z.string().min(1).describe("Unique alphanumeric product code"),
    topX: topX.optional(),
    showUnavailable: showUnavailable.optional(),
  })
  .strict();

const productReviewsSchema = z
  .object({
    code: z.string().min(1).describe("Unique alphanumeric product code"),
    sortOrder: sortOrderReview.optional(),
    topX: topX.optional(),
    showUnavailable: showUnavailable.optional(),
  })
  .strict();

const availabilityDatesSchema = z
  .object({ productCode: z.string().min(1).describe("Unique alphanumeric product code") })
  .strict();

const hotelsSchema = z
  .object({
    productCode: z.string().min(1).optional().describe("Product for which to list pick-up hotels"),
    destId: z.number().int().optional().describe("Destination identifier"),
  })
  .strict();

const myBookingsSchema = z
  .object({
    voucherKey: z.string().min(1).optional(),
    email: z.string().min(1).optional(),
    itineraryOrItemId: z.string().min(1).optional(),
  })
  .strict();

const pastBookingSchema = z
  .object({
    voucherKey: z.string().min(1).optional(),
    email: z.string().min(1).optional(),
    itemId: z.string().min(1).optional(),
  })
  .strict();

const voucherSchema = z
  .object({
    leadLastName: z.string().min(1).optional(),
    itemId: z.number().int().optional(),
    embeddedResources: z.boolean().optional(),
    voucherKey: z.string().min(1).optional(),
    fullHTML: z.boolean().optional(),
    mobileVoucher: z.boolean().optional(),
  })
  .strict();

const categoriesSchema = z.object({ destId: z.number().int().optional() }).strict();

const cancelBookingSchema = z
  .object({
    bookingReference: bookingReferenceSchema,
    reasonCode: z.string().min(1).describe("Cancellation reason code from GET /bookings/cancel-reasons"),
  })
  .strict();

const cancelQuoteSchema = z.object({ bookingReference: bookingReferenceSchema }).strict();

const emptySchema = z.object({}).strict();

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

function asBody(parsed: unknown): JsonObject {
  const value = parsed as { body?: JsonObject };
  return value.body ?? {};
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ViatorClient): readonly McpTool[] {
  const postBody = (
    name: string,
    description: string,
    path: string,
    operationId: string,
    execute: (body: JsonObject) => Promise<unknown>
  ): McpTool => ({
    name,
    description,
    method: "POST",
    path,
    operationId,
    inputSchema: bodyOnlySchema,
    handler: (input) =>
      run(bodyOnlySchema, input, async (parsed) => execute(asBody(parsed))),
  });

  return [
    postBody(
      "available_products",
      "Find products available for a product-code list, date range or number of adult travelers (POST /available/products).",
      "/available/products",
      "availableProducts",
      (body) => client.availableProducts(body)
    ),
    postBody(
      "booking_availability",
      "Get the tour grade with the lowest price available on each day of a month (POST /booking/availability).",
      "/booking/availability",
      "bookingAvailability",
      (body) => client.bookingAvailability(body)
    ),
    {
      name: "booking_availability_dates",
      description: "List every date on which a product operates (GET /booking/availability/dates).",
      method: "GET",
      path: "/booking/availability/dates",
      operationId: "bookingAvailabilityDates",
      inputSchema: availabilityDatesSchema,
      handler: (input) =>
        run(availabilityDatesSchema, input, async (parsed) =>
          client.bookingAvailabilityDates({ productCode: parsed.productCode })
        ),
    },
    postBody(
      "booking_availability_tourgrades",
      "List available tour grades, pricing breakdown and totals for a date and traveler mix (POST /booking/availability/tourgrades).",
      "/booking/availability/tourgrades",
      "bookingAvailabilityTourgrades",
      (body) => client.bookingAvailabilityTourgrades(body)
    ),
    postBody(
      "booking_availability_tourgrades_pricingmatrix",
      "Get the month pricing matrix including availability and tour grades (POST /booking/availability/tourgrades/pricingmatrix).",
      "/booking/availability/tourgrades/pricingmatrix",
      "bookingAvailabilityTourgradesPricingmatrix",
      (body) => client.bookingAvailabilityTourgradesPricingmatrix(body)
    ),
    postBody(
      "booking_book",
      "Make a booking for one or more items (POST /booking/book).",
      "/booking/book",
      "bookingBook",
      (body) => client.bookingBook(body)
    ),
    postBody(
      "booking_calculateprice",
      "Reconfirm availability and calculate the total price prior to booking (POST /booking/calculateprice).",
      "/booking/calculateprice",
      "bookingCalculateprice",
      (body) => client.bookingCalculateprice(body)
    ),
    {
      name: "booking_hotels",
      description: "List hotel pick-up points for a product or a destination (GET /booking/hotels).",
      method: "GET",
      path: "/booking/hotels",
      operationId: "bookingHotels",
      inputSchema: hotelsSchema,
      handler: (input) =>
        run(hotelsSchema, input, async (parsed) =>
          client.bookingHotels({ productCode: parsed.productCode, destId: parsed.destId })
        ),
    },
    {
      name: "booking_mybookings",
      description: "Get a user's future bookings or check a booking status (GET /booking/mybookings).",
      method: "GET",
      path: "/booking/mybookings",
      operationId: "bookingMybookings",
      inputSchema: myBookingsSchema,
      handler: (input) =>
        run(myBookingsSchema, input, async (parsed) =>
          client.bookingMybookings({
            voucherKey: parsed.voucherKey,
            email: parsed.email,
            itineraryOrItemId: parsed.itineraryOrItemId,
          })
        ),
    },
    {
      name: "booking_pastbooking",
      description: "Get the details of a single past booking (GET /booking/pastbooking).",
      method: "GET",
      path: "/booking/pastbooking",
      operationId: "bookingPastbooking",
      inputSchema: pastBookingSchema,
      handler: (input) =>
        run(pastBookingSchema, input, async (parsed) =>
          client.bookingPastbooking({
            voucherKey: parsed.voucherKey,
            email: parsed.email,
            itemId: parsed.itemId,
          })
        ),
    },
    postBody(
      "booking_pricingmatrix",
      "Get the pricing matrix for tour grades, age bands and pax mixes (POST /booking/pricingmatrix).",
      "/booking/pricingmatrix",
      "bookingPricingmatrix",
      (body) => client.bookingPricingmatrix(body)
    ),
    postBody(
      "booking_status",
      "Get booking statuses for multiple items based on different criteria (POST /booking/status).",
      "/booking/status",
      "bookingStatus",
      (body) => client.bookingStatus(body)
    ),
    postBody(
      "booking_status_items",
      "Get brief booking statuses for multiple items (POST /booking/status/items).",
      "/booking/status/items",
      "bookingStatusItems",
      (body) => client.bookingStatusItems(body)
    ),
    {
      name: "booking_voucher",
      description: "Retrieve the HTML voucher for an itinerary or a single item (GET /booking/voucher).",
      method: "GET",
      path: "/booking/voucher",
      operationId: "bookingVoucher",
      inputSchema: voucherSchema,
      handler: (input) =>
        run(voucherSchema, input, async (parsed) =>
          client.bookingVoucher({
            leadLastName: parsed.leadLastName,
            itemId: parsed.itemId,
            embeddedResources: parsed.embeddedResources,
            voucherKey: parsed.voucherKey,
            fullHTML: parsed.fullHTML,
            mobileVoucher: parsed.mobileVoucher,
          })
        ),
    },
    {
      name: "cancellation_reasons",
      description: "Retrieve valid cancellation reason codes and descriptions (GET /bookings/cancel-reasons).",
      method: "GET",
      path: "/bookings/cancel-reasons",
      operationId: "cancellationReasons",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<CancellationReason[]> => client.cancellationReasons()),
    },
    {
      name: "cancel_booking",
      description: "Submit a cancellation request for a booking (POST /bookings/{booking-reference}/cancel).",
      method: "POST",
      path: "/bookings/{booking-reference}/cancel",
      operationId: "cancelBooking",
      inputSchema: cancelBookingSchema,
      handler: (input) =>
        run(cancelBookingSchema, input, async (parsed): Promise<CancelBookingResponse> =>
          client.cancelBooking(parsed.bookingReference, { reasonCode: parsed.reasonCode })
        ),
    },
    {
      name: "cancel_booking_quote",
      description:
        "Retrieve a refund quote before cancelling a booking (GET /bookings/{booking-reference}/cancel-quote).",
      method: "GET",
      path: "/bookings/{booking-reference}/cancel-quote",
      operationId: "cancelBookingQuote",
      inputSchema: cancelQuoteSchema,
      handler: (input) =>
        run(cancelQuoteSchema, input, async (parsed): Promise<CancelBookingQuoteResponse> =>
          client.cancelBookingQuote(parsed.bookingReference)
        ),
    },
    {
      name: "health_check",
      description: "Check whether the Viator API is online and the API key is valid (GET /health/check).",
      method: "GET",
      path: "/health/check",
      operationId: "healthCheck",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<HealthCheckResponse> => client.healthCheck()),
    },
    postBody(
      "merchant_cancellation",
      "Legacy booking cancellation service, superseded by the cancellation endpoints (POST /merchant/cancellation).",
      "/merchant/cancellation",
      "merchantCancellation",
      (body) => client.merchantCancellation(body)
    ),
    {
      name: "product",
      description: "Get all product details required for a product display page and booking (GET /product).",
      method: "GET",
      path: "/product",
      operationId: "product",
      inputSchema: productSchema,
      handler: (input) =>
        run(productSchema, input, async (parsed) =>
          client.product({
            code: parsed.code,
            currencyCode: parsed.currencyCode,
            sortOrder: parsed.sortOrder,
            voucherOption: parsed.voucherOption,
            showUnavailable: parsed.showUnavailable,
            excludeTourGradeAvailability: parsed.excludeTourGradeAvailability,
          })
        ),
    },
    {
      name: "product_photos",
      description: "Get photos of a product submitted by users (GET /product/photos).",
      method: "GET",
      path: "/product/photos",
      operationId: "productPhotos",
      inputSchema: productPhotosSchema,
      handler: (input) =>
        run(productPhotosSchema, input, async (parsed) =>
          client.productPhotos({
            code: parsed.code,
            topX: parsed.topX,
            showUnavailable: parsed.showUnavailable,
          })
        ),
    },
    {
      name: "product_reviews",
      description: "Get user-submitted reviews of a product (GET /product/reviews).",
      method: "GET",
      path: "/product/reviews",
      operationId: "productReviews",
      inputSchema: productReviewsSchema,
      handler: (input) =>
        run(productReviewsSchema, input, async (parsed) =>
          client.productReviews({
            code: parsed.code,
            sortOrder: parsed.sortOrder,
            topX: parsed.topX,
            showUnavailable: parsed.showUnavailable,
          })
        ),
    },
    postBody(
      "search_freetext",
      "Free-text search across all products and destinations (POST /search/freetext).",
      "/search/freetext",
      "searchFreetext",
      (body) => client.searchFreetext(body)
    ),
    postBody(
      "search_products",
      "Search products by destination, attraction, category, subcategory or date range (POST /search/products).",
      "/search/products",
      "searchProducts",
      (body) => client.searchProducts(body)
    ),
    postBody(
      "search_products_codes",
      "Retrieve product details for a list of product codes (POST /search/products/codes).",
      "/search/products/codes",
      "searchProductsCodes",
      (body) => client.searchProductsCodes(body)
    ),
    postBody(
      "taxonomy_attractions",
      "List attractions and their seoId identifiers for a destination (POST /taxonomy/attractions).",
      "/taxonomy/attractions",
      "taxonomyAttractions",
      (body) => client.taxonomyAttractions(body)
    ),
    {
      name: "taxonomy_categories",
      description:
        "List product categories and subcategories, optionally for a destination (GET /taxonomy/categories).",
      method: "GET",
      path: "/taxonomy/categories",
      operationId: "taxonomyCategories",
      inputSchema: categoriesSchema,
      handler: (input) =>
        run(categoriesSchema, input, async (parsed) => client.taxonomyCategories({ destId: parsed.destId })),
    },
    {
      name: "taxonomy_destinations",
      description: "List every destination with names and parent identifiers (GET /taxonomy/destinations).",
      method: "GET",
      path: "/taxonomy/destinations",
      operationId: "taxonomyDestinations",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.taxonomyDestinations()),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ViatorClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ViatorClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ViatorClient());

export type { ClientOptions };
