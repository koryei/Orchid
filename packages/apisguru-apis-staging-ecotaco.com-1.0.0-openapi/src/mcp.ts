import { z } from "zod";
import { ApiError, OrchidClient, redactSecrets, type RequestOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the EcoTa.co API v2. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-staging-ecotaco.com-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

/** Hard limits enforced before a tool input reaches a Zod schema. */
export const MCP_INPUT_LIMITS = {
  maxDepth: 12,
  maxNodes: 20_000,
  maxStringLength: 4_096,
} as const;

const POLLUTION_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const MAX_TEXT = 512;

interface InspectionBudget {
  nodes: number;
}

/**
 * Walk an untrusted tool input once, rejecting prototype-polluting keys and
 * oversized or deeply nested documents before any schema runs.
 */
export function inspectToolInput(
  value: unknown,
  depth = 0,
  budget: InspectionBudget = { nodes: MCP_INPUT_LIMITS.maxNodes }
): string | null {
  budget.nodes -= 1;
  if (budget.nodes < 0) {
    return "Input exceeds the size limit";
  }
  if (depth > MCP_INPUT_LIMITS.maxDepth) {
    return "Input nesting is too deep";
  }
  if (typeof value === "string") {
    return value.length > MCP_INPUT_LIMITS.maxStringLength ? "Input string exceeds the size limit" : null;
  }
  if (Array.isArray(value)) {
    for (const entry of value) {
      const problem = inspectToolInput(entry, depth + 1, budget);
      if (problem) {
        return problem;
      }
    }
    return null;
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    for (const key of Object.keys(source)) {
      if (POLLUTION_KEYS.has(key)) {
        return "Prototype pollution key rejected";
      }
      const problem = inspectToolInput(source[key], depth + 1, budget);
      if (problem) {
        return problem;
      }
    }
  }
  return null;
}

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "OK" : typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function failure(message: string): McpToolResult {
  return { content: [{ type: "text", text: redactSecrets(message) }], isError: true };
}

function describeError(error: unknown): string {
  if (error instanceof ApiError) {
    return `${error.status}: ${error.message}`;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return "Unknown error";
}

function describeIssues(error: z.ZodError): string {
  return error.issues
    .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
    .join("; ");
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const rejection = inspectToolInput(input);
  if (rejection) {
    return failure(rejection);
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return failure(describeIssues(parsed.error));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return failure(describeError(error));
  }
}

function headersOf(input: { accept?: string; acceptLanguage?: string }): RequestOptions {
  const options: { accept?: string; acceptLanguage?: string } = {};
  if (input.accept !== undefined) {
    options.accept = input.accept;
  }
  if (input.acceptLanguage !== undefined) {
    options.acceptLanguage = input.acceptLanguage;
  }
  return options;
}

const headerText = (max: number) =>
  z
    .string()
    .min(1)
    .max(max)
    .refine((value) => !/[\r\n]/.test(value), "Header value must not contain CRLF");

const acceptSchema = headerText(128).optional().describe("Accept header value, e.g. application/json");

const languageSchema = z
  .string()
  .min(2)
  .max(5)
  .regex(/^[A-Za-z-]+$/)
  .optional()
  .describe("Accept-Language header value: en or fr");

const idSchema = z
  .number()
  .int()
  .positive()
  .max(Number.MAX_SAFE_INTEGER)
  .describe("Numeric resource identifier");

const text = (max = MAX_TEXT) => z.string().max(max);

const emailSchema = z.string().max(254).email();

const contactSchema = z
  .object({
    email: emailSchema.optional(),
    first_name: text(128).optional(),
    last_name: text(128).optional(),
    phone: text(32).optional(),
  })
  .strict();

const pointSchema = z
  .object({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    type_point: z.enum(["start", "end"]),
    address: text().optional(),
    address_complement: text().optional(),
    postal_code: z.number().int().optional(),
    city: text(128).optional(),
    country: text(128).optional(),
    user_input: text().optional(),
    catchement_areas_id: z.array(z.number().int()).max(64).optional(),
    comment: text().optional(),
    contacts: z.array(contactSchema).max(16).optional(),
  })
  .strict();

const passengerSchema = z
  .object({
    main: z.boolean(),
    first_name: text(128).optional(),
    name: text(128).optional(),
    phone: text(32).optional(),
    email: emailSchema.optional(),
    user_id: z.number().int().optional(),
    company_relation: z.union([z.number().int(), text(64)]).optional(),
    register: z.union([z.number().int(), z.boolean()]).optional(),
  })
  .strict();

const paymentSchema = z
  .record(text(64), z.union([text(256), z.number(), z.boolean(), z.null()]))
  .describe("Payment hash");

const pageSchema = z.number().int().min(1).max(10_000).describe("Number of the page to load");
const perPageSchema = z.number().int().min(1).max(100).describe("Number of items per page to load");

const headerFields = { accept: acceptSchema, acceptLanguage: languageSchema };

const rootSchema = z.object({ ...headerFields }).strict().describe("No required parameters");

const versionSchema = z
  .object({ version: text(16).min(1).describe("Ecotaco API version, e.g. v2"), ...headerFields })
  .strict();

const accountCreateSchema = z
  .object({
    email: emailSchema.optional(),
    password: text(256).min(1).optional(),
    password_confirmation: text(256).min(1).optional(),
    first_name: text(128).optional(),
    name: text(128).optional(),
    phone: text(32).optional(),
    language: text(16).optional(),
    newsletter: z.boolean().optional(),
    application_key: text(256).min(1).optional().describe("Application key issued by Ecota.co"),
    birth_date: text(32).optional(),
    avatar_url: text(512).optional(),
    ...headerFields,
  })
  .strict();

const accountUpdateSchema = z
  .object({
    auth_token: text(512).min(1).optional(),
    first_name: text(128).optional(),
    name: text(128).optional(),
    phone: text(32).optional(),
    language: text(16).optional(),
    newsletter: z.boolean().optional(),
    birth_date: text(32).optional(),
    ...headerFields,
  })
  .strict();

const forgetPasswordSchema = z
  .object({ email: emailSchema.describe("Email of the account"), ...headerFields })
  .strict();

const paymentMethodsSchema = z.object({ ...headerFields }).strict();

const settingsSchema = z
  .object({
    language: text(16).optional(),
    newsletter: z.boolean().optional(),
    phone: text(32).optional(),
    first_name: text(128).optional(),
    name: text(128).optional(),
    ...headerFields,
  })
  .strict();

const signInSchema = z
  .object({
    email: emailSchema,
    password: text(256).min(1),
    application_key: text(256).min(1).optional().describe("Application key issued by Ecota.co"),
    ...headerFields,
  })
  .strict();

const updatePasswordSchema = z
  .object({
    password: text(256).min(1),
    password_confirmation: text(256).min(1).optional(),
    current_password: text(256).min(1).optional(),
    auth_token: text(512).min(1).optional(),
    ...headerFields,
  })
  .strict();

const autocompleteSchema = z
  .object({
    search: text(128).min(3).describe("Search text (more than 3 characters)"),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    ...headerFields,
  })
  .strict();

const placeDetailsSchema = z
  .object({
    reference: text(256).min(1).describe("Place reference returned by the autocomplete endpoint"),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    ...headerFields,
  })
  .strict();

const catchementListSchema = z.object({ ...headerFields }).strict();

const catchementGetSchema = z
  .object({ id: idSchema.describe("Numeric id of the Catchement Area"), ...headerFields })
  .strict();

const creditCardsSchema = z.object({ ...headerFields }).strict();

const creditCardSchema = z
  .object({ id: idSchema.describe("Numeric id of the Credit Card") })
  .strict();

const productsSchema = z.object({ ...headerFields }).strict();

const productSchema = z
  .object({ id: idSchema.describe("Numeric id of the Product"), ...headerFields })
  .strict();

const promotionalCodesSchema = z.object({ ...headerFields }).strict();

const addPromotionalCodeSchema = z
  .object({ code: text(64).min(1).describe("Promotional code to attach"), accept: acceptSchema })
  .strict();

const ridesListSchema = z
  .object({
    page: pageSchema,
    per_page: perPageSchema,
    ...headerFields,
  })
  .strict();

const createRideSchema = z
  .object({
    requested_start: text(32).optional().describe("Requested date of the ride (ISO 8601)"),
    flight_number: text(32).optional(),
    train_number: text(32).optional(),
    nb_passengers: z.number().int().min(1).max(8).optional(),
    pick_up_or_tacking_out: z.boolean().optional(),
    comment: text(1_024).optional(),
    points: z.array(pointSchema).max(16).optional().describe("Start and end points of the ride"),
    passengers: z.array(passengerSchema).max(16).optional().describe("Passengers, one with main: true"),
    product_id: z.number().int().optional(),
    promotional_code: text(64).optional(),
    ...headerFields,
  })
  .strict();

const rideGetSchema = z
  .object({ id: idSchema.describe("Numeric id of Ride"), ...headerFields })
  .strict();

const rideSchema = z
  .object({ id: idSchema.describe("Numeric id of Ride"), ...headerFields })
  .strict();

const reserveRideSchema = z
  .object({
    id: idSchema.describe("Numeric id of Ride"),
    booking_user_id: z.number().int().optional(),
    payment: paymentSchema.optional(),
    ...headerFields,
  })
  .strict();

const createRideToolSchema = createRideSchema
  .extend({ page: pageSchema, per_page: perPageSchema })
  .strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_api_root",
      description: "Retrieve the EcoTa.co API root hypermedia document with version links (GET /).",
      method: "GET",
      path: "/",
      operationId: "getApiRoot",
      inputSchema: rootSchema,
      handler: (input) => run(rootSchema, input, async (parsed) => client.getApiRoot(headersOf(parsed))),
    },
    {
      name: "get_version_entry_point",
      description: "Retrieve the entry point links of a given EcoTa.co API version (GET /{version}).",
      method: "GET",
      path: "/{version}",
      operationId: "getVersionEntryPoint",
      inputSchema: versionSchema,
      handler: (input) =>
        run(versionSchema, input, async (parsed) =>
          client.getVersionEntryPoint(parsed.version, headersOf(parsed))
        ),
    },
    {
      name: "get_current_user",
      description: "Get the currently authenticated user of the API (GET /accounts).",
      method: "GET",
      path: "/accounts",
      operationId: "getCurrentUser",
      inputSchema: accountUpdateSchema,
      handler: (input) =>
        run(accountUpdateSchema, input, async (parsed) => client.getCurrentUser(headersOf(parsed))),
    },
    {
      name: "create_account",
      description:
        "Create a new user account using an application key, optionally returning an auth token (POST /accounts).",
      method: "POST",
      path: "/accounts",
      operationId: "createAccount",
      inputSchema: accountCreateSchema,
      handler: (input) =>
        run(accountCreateSchema, input, async (parsed) => {
          const { accept, acceptLanguage, ...body } = parsed;
          return client.createAccount(body, headersOf({ accept, acceptLanguage }));
        }),
    },
    {
      name: "update_user",
      description: "Update the profile of the current user (PUT /accounts).",
      method: "PUT",
      path: "/accounts",
      operationId: "updateUser",
      inputSchema: accountUpdateSchema,
      handler: (input) =>
        run(accountUpdateSchema, input, async (parsed) => {
          const { accept, acceptLanguage, ...body } = parsed;
          return client.updateUser(body, headersOf({ accept, acceptLanguage }));
        }),
    },
    {
      name: "forget_password",
      description: "Send a password reset email to the given address (POST /accounts/password).",
      method: "POST",
      path: "/accounts/password",
      operationId: "forgetPassword",
      inputSchema: forgetPasswordSchema,
      handler: (input) =>
        run(forgetPasswordSchema, input, async (parsed) =>
          client.forgetPassword({ email: parsed.email }, headersOf(parsed))
        ),
    },
    {
      name: "list_payment_methods",
      description: "List the payment methods available to the current user (GET /accounts/payment_methods).",
      method: "GET",
      path: "/accounts/payment_methods",
      operationId: "listPaymentMethods",
      inputSchema: paymentMethodsSchema,
      handler: (input) =>
        run(paymentMethodsSchema, input, async (parsed) =>
          client.listPaymentMethods(headersOf(parsed))
        ),
    },
    {
      name: "update_settings",
      description: "Update the settings of the current user, such as language and newsletter (POST /accounts/settings).",
      method: "POST",
      path: "/accounts/settings",
      operationId: "updateSettings",
      inputSchema: settingsSchema,
      handler: (input) =>
        run(settingsSchema, input, async (parsed) => {
          const { accept, acceptLanguage, ...body } = parsed;
          return client.updateSettings(body, headersOf({ accept, acceptLanguage }));
        }),
    },
    {
      name: "sign_in",
      description: "Log in with email, password and application key to obtain an auth token (POST /accounts/sign_in).",
      method: "POST",
      path: "/accounts/sign_in",
      operationId: "signIn",
      inputSchema: signInSchema,
      handler: (input) =>
        run(signInSchema, input, async (parsed) => {
          const { accept, acceptLanguage, ...body } = parsed;
          return client.signIn(
            {
              email: body.email,
              password: body.password,
              application_key: body.application_key,
            },
            headersOf({ accept, acceptLanguage })
          );
        }),
    },
    {
      name: "update_password",
      description: "Update the password of the current user (PUT /accounts/update_password).",
      method: "PUT",
      path: "/accounts/update_password",
      operationId: "updatePassword",
      inputSchema: updatePasswordSchema,
      handler: (input) =>
        run(updatePasswordSchema, input, async (parsed) => {
          const { accept, acceptLanguage, ...body } = parsed;
          return client.updatePassword(body, headersOf({ accept, acceptLanguage }));
        }),
    },
    {
      name: "autocomplete_places",
      description:
        "Search places by text, optionally biased by a position, and return autocomplete suggestions (POST /addresses/places_autocomplete).",
      method: "POST",
      path: "/addresses/places_autocomplete",
      operationId: "autocompletePlaces",
      inputSchema: autocompleteSchema,
      handler: (input) =>
        run(autocompleteSchema, input, async (parsed) =>
          client.autocompletePlaces(
            { search: parsed.search, latitude: parsed.latitude, longitude: parsed.longitude },
            headersOf(parsed)
          )
        ),
    },
    {
      name: "get_place_details",
      description: "Resolve a place reference into a full address with coordinates (POST /addresses/places_details).",
      method: "POST",
      path: "/addresses/places_details",
      operationId: "getPlaceDetails",
      inputSchema: placeDetailsSchema,
      handler: (input) =>
        run(placeDetailsSchema, input, async (parsed) =>
          client.getPlaceDetails(
            { reference: parsed.reference, latitude: parsed.latitude, longitude: parsed.longitude },
            headersOf(parsed)
          )
        ),
    },
    {
      name: "list_catchement_areas",
      description: "List every catchment area as a GeoJSON feature collection (GET /catchement_areas).",
      method: "GET",
      path: "/catchement_areas",
      operationId: "listCatchementAreas",
      inputSchema: catchementListSchema,
      handler: (input) =>
        run(catchementListSchema, input, async (parsed) =>
          client.listCatchementAreas(headersOf(parsed))
        ),
    },
    {
      name: "get_catchement_area",
      description: "Get a single catchment area polygon as a GeoJSON feature (GET /catchement_areas/{id}).",
      method: "GET",
      path: "/catchement_areas/{id}",
      operationId: "getCatchementArea",
      inputSchema: catchementGetSchema,
      handler: (input) =>
        run(catchementGetSchema, input, async (parsed) =>
          client.getCatchementArea(parsed.id, headersOf(parsed))
        ),
    },
    {
      name: "list_credit_cards",
      description: "List every credit card registered for the current user (GET /credit_cards).",
      method: "GET",
      path: "/credit_cards",
      operationId: "listCreditCards",
      inputSchema: creditCardsSchema,
      handler: (input) =>
        run(creditCardsSchema, input, async (parsed) => client.listCreditCards(headersOf(parsed))),
    },
    {
      name: "get_credit_card",
      description: "Get one credit card of the current user by id (GET /credit_cards/{id}).",
      method: "GET",
      path: "/credit_cards/{id}",
      operationId: "getCreditCard",
      inputSchema: creditCardSchema,
      handler: (input) =>
        run(creditCardSchema, input, async (parsed) => client.getCreditCard(parsed.id)),
    },
    {
      name: "list_products",
      description: "List every product offered by the platform (GET /products).",
      method: "GET",
      path: "/products",
      operationId: "listProducts",
      inputSchema: productsSchema,
      handler: (input) =>
        run(productsSchema, input, async (parsed) => client.listProducts(headersOf(parsed))),
    },
    {
      name: "get_product",
      description: "Get one product by id (GET /products/{id}).",
      method: "GET",
      path: "/products/{id}",
      operationId: "getProduct",
      inputSchema: productSchema,
      handler: (input) =>
        run(productSchema, input, async (parsed) => client.getProduct(parsed.id, headersOf(parsed))),
    },
    {
      name: "list_promotional_codes",
      description: "List every promotional code owned by the current user (GET /promotional_codes).",
      method: "GET",
      path: "/promotional_codes",
      operationId: "listPromotionalCodes",
      inputSchema: promotionalCodesSchema,
      handler: (input) =>
        run(promotionalCodesSchema, input, async (parsed) =>
          client.listPromotionalCodes(headersOf(parsed))
        ),
    },
    {
      name: "add_promotional_code",
      description: "Attach a promotional code to the current user account (POST /promotional_codes).",
      method: "POST",
      path: "/promotional_codes",
      operationId: "addPromotionalCode",
      inputSchema: addPromotionalCodeSchema,
      handler: (input) =>
        run(addPromotionalCodeSchema, input, async (parsed) =>
          client.addPromotionalCode({ code: parsed.code }, headersOf(parsed))
        ),
    },
    {
      name: "list_rides",
      description: "List the rides of the current user with pagination (GET /rides?page={page}&per_page={per_page}).",
      method: "GET",
      path: "/rides?page={page}&per_page={per_page}",
      operationId: "listRides",
      inputSchema: ridesListSchema,
      handler: (input) =>
        run(ridesListSchema, input, async (parsed) =>
          client.listRides({ page: parsed.page, perPage: parsed.per_page }, headersOf(parsed))
        ),
    },
    {
      name: "create_ride",
      description:
        "Create a ride with start/end points and passengers, then estimate its price (POST /rides?page={page}&per_page={per_page}).",
      method: "POST",
      path: "/rides?page={page}&per_page={per_page}",
      operationId: "createRide",
      inputSchema: createRideToolSchema,
      handler: (input) =>
        run(createRideToolSchema, input, async (parsed) => {
          const { accept, acceptLanguage, page, per_page, ...body } = parsed;
          return client.createRide(
            body,
            { page, perPage: per_page },
            headersOf({ accept, acceptLanguage })
          );
        }),
    },
    {
      name: "get_ride",
      description: "Get one ride of the current user by id (GET /rides/{id}).",
      method: "GET",
      path: "/rides/{id}",
      operationId: "getRide",
      inputSchema: rideGetSchema,
      handler: (input) =>
        run(rideGetSchema, input, async (parsed) => client.getRide(parsed.id, headersOf(parsed))),
    },
    {
      name: "cancel_ride",
      description: "Cancel a ride belonging to the current user (GET /rides/{id}/cancel).",
      method: "GET",
      path: "/rides/{id}/cancel",
      operationId: "cancelRide",
      inputSchema: rideSchema,
      handler: (input) =>
        run(rideSchema, input, async (parsed) => client.cancelRide(parsed.id, headersOf(parsed))),
    },
    {
      name: "get_ride_cancel_fee",
      description: "Get the cancellation fee that applies to a ride (GET /rides/{id}/cancel_fees).",
      method: "GET",
      path: "/rides/{id}/cancel_fees",
      operationId: "getRideCancelFee",
      inputSchema: rideSchema,
      handler: (input) =>
        run(rideSchema, input, async (parsed) =>
          client.getRideCancelFee(parsed.id, headersOf(parsed))
        ),
    },
    {
      name: "estimate_ride",
      description: "Estimate price, distance and duration of a ride before booking (GET /rides/{id}/estimate).",
      method: "GET",
      path: "/rides/{id}/estimate",
      operationId: "estimateRide",
      inputSchema: rideSchema,
      handler: (input) =>
        run(rideSchema, input, async (parsed) => client.estimateRide(parsed.id, headersOf(parsed))),
    },
    {
      name: "reserve_ride",
      description:
        "Reserve a ride that belongs to the current user, with a main passenger and a payment hash (POST /rides/{id}/reserve).",
      method: "POST",
      path: "/rides/{id}/reserve",
      operationId: "reserveRide",
      inputSchema: reserveRideSchema,
      handler: (input) =>
        run(reserveRideSchema, input, async (parsed) => {
          const { accept, acceptLanguage, id, ...body } = parsed;
          return client.reserveRide(id, body, headersOf({ accept, acceptLanguage }));
        }),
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
