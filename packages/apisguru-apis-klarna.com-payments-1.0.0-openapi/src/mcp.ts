import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type CreateOrderRequest,
  type CustomerTokenCreationRequest,
  type SessionCreateRequest,
  type SessionUpdateRequest,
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

/** Semantic MCP server exposing every operation of the Klarna Payments API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-klarna.com-payments-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const authorizationTokenSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[A-Za-z0-9._~-]+$/, "authorization token must be a URL-safe identifier")
  .describe("Authorization token obtained after a successful Klarna authorization");

const sessionIdSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[A-Za-z0-9._~-]+$/, "session id must be a URL-safe identifier")
  .describe("Klarna payment session identifier returned by create_credit_session");

const addressSchema = z
  .object({
    attention: z.string().max(99).optional(),
    city: z.string().max(99).optional(),
    country: z.string().regex(/^[A-Za-z]{2}$/).optional(),
    email: z.string().max(99).optional(),
    family_name: z.string().max(99).optional(),
    given_name: z.string().max(99).optional(),
    organization_name: z.string().max(99).optional(),
    phone: z.string().min(5).max(99).optional(),
    postal_code: z.string().max(10).optional(),
    region: z.string().max(99).optional(),
    street_address: z.string().max(99).optional(),
    street_address2: z.string().max(99).optional(),
    title: z.string().max(20).optional(),
  })
  .strict();

const merchantUrlsSchema = z
  .object({
    authorization: z.string().max(2000).optional(),
    confirmation: z.string().max(2000).optional(),
    notification: z.string().max(2000).optional(),
    push: z.string().max(2000).optional(),
  })
  .strict();

const orderLineSchema = z
  .object({
    name: z.string().min(1).max(255),
    quantity: z.number().int().min(0),
    total_amount: z.number().int().max(100_000_000),
    unit_price: z.number().int().max(100_000_000),
    image_url: z.string().max(1024).optional(),
    merchant_data: z.string().max(1024).optional(),
    product_url: z.string().max(1024).optional(),
    quantity_unit: z.string().min(1).max(8).optional(),
    reference: z.string().max(256).optional(),
    tax_rate: z.number().int().min(0).max(10_000).optional(),
    total_discount_amount: z.number().int().min(0).optional(),
    total_tax_amount: z.number().int().optional(),
    type: z.string().optional(),
  })
  .strict();

const customerSchema = z
  .object({
    date_of_birth: z.string().optional(),
    gender: z.string().optional(),
    last_four_ssn: z.string().regex(/^([0-9]{4}|[0-9]{9})$/).optional(),
    national_identification_number: z.string().optional(),
    organization_entity_type: z
      .enum([
        "LIMITED_COMPANY",
        "PUBLIC_LIMITED_COMPANY",
        "ENTREPRENEURIAL_COMPANY",
        "LIMITED_PARTNERSHIP_LIMITED_COMPANY",
        "LIMITED_PARTNERSHIP",
        "GENERAL_PARTNERSHIP",
        "REGISTERED_SOLE_TRADER",
        "SOLE_TRADER",
        "CIVIL_LAW_PARTNERSHIP",
        "PUBLIC_INSTITUTION",
        "OTHER",
      ])
      .optional(),
    organization_registration_id: z.string().optional(),
    title: z.string().optional(),
    type: z.string().regex(/^(person|organization)$/).optional(),
    vat_id: z.string().optional(),
  })
  .strict();

const attachmentSchema = z
  .object({ body: z.string(), content_type: z.string() })
  .strict();

const optionsSchema = z
  .object({
    color_border: z.string().regex(/^#[A-Fa-f0-9]{6}$/).optional(),
    color_border_selected: z.string().regex(/^#[A-Fa-f0-9]{6}$/).optional(),
    color_details: z.string().regex(/^#[A-Fa-f0-9]{6}$/).optional(),
    color_text: z.string().regex(/^#[A-Fa-f0-9]{6}$/).optional(),
    radius_border: z.string().optional(),
  })
  .strict();

const sessionFields = {
  acquiring_channel: z.enum(["ECOMMERCE", "IN_STORE", "TELESALES"]).optional(),
  attachment: attachmentSchema.optional(),
  billing_address: addressSchema.optional(),
  custom_payment_method_ids: z.array(z.string()).optional(),
  customer: customerSchema.optional(),
  design: z.string().optional(),
  intent: z.enum(["buy", "tokenize", "buy_and_tokenize"]).optional(),
  locale: z.string().regex(/^[A-Za-z]{2}(?:-[A-Za-z]{2})*$/).optional(),
  merchant_data: z.string().max(6000).optional(),
  merchant_reference1: z.string().max(255).optional(),
  merchant_reference2: z.string().max(255).optional(),
  merchant_urls: merchantUrlsSchema.optional(),
  options: optionsSchema.optional(),
  order_amount: z.number().int().min(0).optional(),
  order_lines: z.array(orderLineSchema).min(1).max(1000).optional(),
  order_tax_amount: z.number().int().min(0).optional(),
  purchase_country: z.string().regex(/^[A-Za-z]{2}$/).optional(),
  purchase_currency: z.string().regex(/^[A-Za-z]{3}$/).optional(),
  shipping_address: addressSchema.optional(),
};

const sessionCreateSchema = z
  .object({
    ...sessionFields,
    order_amount: z.number().int().min(0).describe("Total order amount in minor units, e.g. 2500 = 25 EUR"),
    order_lines: z.array(orderLineSchema).min(1).max(1000),
    purchase_country: z.string().regex(/^[A-Za-z]{2}$/),
    purchase_currency: z.string().regex(/^[A-Za-z]{3}$/),
  })
  .strict();

const sessionUpdateSchema = z.object({ session_id: sessionIdSchema, ...sessionFields }).strict();

const createOrderSchema = z
  .object({
    authorizationToken: authorizationTokenSchema,
    auto_capture: z.boolean().optional(),
    ...sessionFields,
    order_amount: z.number().int().min(0),
    order_lines: z.array(orderLineSchema).min(1).max(1000),
    purchase_country: z.string().regex(/^[A-Za-z]{2}$/),
    purchase_currency: z.string().regex(/^[A-Za-z]{3}$/),
  })
  .strict();

const customerTokenSchema = z
  .object({
    authorizationToken: authorizationTokenSchema,
    description: z.string().min(1).max(255),
    intended_use: z.enum(["SUBSCRIPTION"]),
    locale: z.string().regex(/^[A-Za-z]{2}(?:-[A-Za-z]{2})*$/),
    purchase_country: z.string().regex(/^[A-Za-z]{2}$/),
    purchase_currency: z.string().regex(/^[A-Za-z]{3}$/),
    billing_address: addressSchema.optional(),
    customer: customerSchema.optional(),
  })
  .strict();

const cancelAuthorizationSchema = z.object({ authorizationToken: authorizationTokenSchema }).strict();

const readSessionSchema = z.object({ session_id: sessionIdSchema }).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "null" }] };
  }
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

function splitPathAndBody<T extends { authorizationToken?: string; session_id?: string }>(
  parsed: T
): { pathValue: string; body: Record<string, unknown> } {
  const { authorizationToken, session_id, ...rest } = parsed;
  const pathValue = authorizationToken ?? session_id ?? "";
  return { pathValue, body: rest };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "cancel_authorization",
      description:
        "Cancel/release an authorization that will not be used to place an order immediately (DELETE /payments/v1/authorizations/{authorizationToken}).",
      method: "DELETE",
      path: "/payments/v1/authorizations/{authorizationToken}",
      operationId: "cancelAuthorization",
      inputSchema: cancelAuthorizationSchema,
      handler: (input) =>
        run(cancelAuthorizationSchema, input, async (parsed) => {
          await client.cancelAuthorization(parsed.authorizationToken);
          return { cancelled: true, authorizationToken: parsed.authorizationToken };
        }),
    },
    {
      name: "purchase_token",
      description:
        "Create a Klarna customer token from an authorization so future purchases can reuse stored customer and payment method details (POST /payments/v1/authorizations/{authorizationToken}/customer-token).",
      method: "POST",
      path: "/payments/v1/authorizations/{authorizationToken}/customer-token",
      operationId: "purchaseToken",
      inputSchema: customerTokenSchema,
      handler: (input) =>
        run(customerTokenSchema, input, async (parsed) => {
          const { authorizationToken, ...rest } = parsed;
          const body: CustomerTokenCreationRequest = rest;
          return client.purchaseToken(authorizationToken, body);
        }),
    },
    {
      name: "create_order",
      description:
        "Place a Klarna order for a successful authorization, closing the session (POST /payments/v1/authorizations/{authorizationToken}/order).",
      method: "POST",
      path: "/payments/v1/authorizations/{authorizationToken}/order",
      operationId: "createOrder",
      inputSchema: createOrderSchema,
      handler: (input) =>
        run(createOrderSchema, input, async (parsed) => {
          const { authorizationToken, ...rest } = parsed;
          const body = rest as CreateOrderRequest;
          return client.createOrder(authorizationToken, body);
        }),
    },
    {
      name: "create_credit_session",
      description:
        "Create a Klarna Payments session and receive the client_token, session_id and available payment method categories (POST /payments/v1/sessions).",
      method: "POST",
      path: "/payments/v1/sessions",
      operationId: "createCreditSession",
      inputSchema: sessionCreateSchema,
      handler: (input) =>
        run(sessionCreateSchema, input, async (parsed) =>
          client.createCreditSession(parsed as SessionCreateRequest)
        ),
    },
    {
      name: "read_credit_session",
      description:
        "Read an existing Klarna Payments session with all data collected so far (GET /payments/v1/sessions/{session_id}).",
      method: "GET",
      path: "/payments/v1/sessions/{session_id}",
      operationId: "readCreditSession",
      inputSchema: readSessionSchema,
      handler: (input) =>
        run(readSessionSchema, input, async (parsed) => client.readCreditSession(parsed.session_id)),
    },
    {
      name: "update_credit_session",
      description:
        "Update an existing Klarna Payments session when the cart or consumer details changed (POST /payments/v1/sessions/{session_id}).",
      method: "POST",
      path: "/payments/v1/sessions/{session_id}",
      operationId: "updateCreditSession",
      inputSchema: sessionUpdateSchema,
      handler: (input) =>
        run(sessionUpdateSchema, input, async (parsed) => {
          const { pathValue, body } = splitPathAndBody(parsed);
          await client.updateCreditSession(pathValue, body as SessionUpdateRequest);
          return { updated: true, session_id: pathValue };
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

export type { ClientOptions };
