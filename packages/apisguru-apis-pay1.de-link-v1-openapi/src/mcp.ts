import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type LinkCreateRequest,
  type LinkResponse,
  type PageLinkResponse,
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

/** Semantic MCP server exposing every operation of the PAYONE Link API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-pay1.de-link-v1-openapi";
const SERVER_VERSION = "0.0.1";
const NUMERIC_ID = z.string().regex(/^[0-9]+$/, "must contain digits only");
const LINK_ID = z
  .string()
  .regex(/^[0N1RWU4X6F8Z9ALBQC3EG5HJKM2PS7TVDY]{32}$/, "must be a 32 character PAYONE link id");
const MODE = z.enum(["live", "test"]);

const addressDataSchema = z
  .object({
    addressAddition: z.string().min(1).max(50).optional(),
    city: z.string().min(1).max(50).optional(),
    company: z.string().min(2).max(50).optional(),
    country: z.string().length(2).optional(),
    firstName: z.string().min(1).max(50).optional(),
    lastName: z.string().min(2).max(50).optional(),
    state: z.string().length(2).optional(),
    street: z.string().min(2).max(50).optional(),
    zip: z.string().min(2).max(10).optional(),
  })
  .strict();

const cartItemSchema = z
  .object({
    deliveryDateEnd: z.string().optional(),
    deliveryDateStart: z.string().optional(),
    description: z.string().min(1).max(255).optional(),
    number: z.string().min(1).max(32),
    price: z.number().int().min(-1999999999).max(1999999999),
    quantity: z.number().int().min(1).max(999999),
    type: z.enum(["goods", "shipment", "handling", "voucher"]),
    vatRate: z.number().int().min(0).max(9999).optional(),
  })
  .strict();

const invoiceInformationSchema = z
  .object({
    invoiceId: z.string().max(20).optional(),
    invoiceText: z.string().max(255).optional(),
  })
  .strict();

const linkCreateRequestSchema = z
  .object({
    accountId: NUMERIC_ID,
    active: z.boolean().optional(),
    backgroundImage: z.string().optional(),
    billing: addressDataSchema.optional(),
    currency: z.string().length(3),
    description: z.string().max(255).optional(),
    email: z.string().min(4).max(254).optional(),
    errorUrl: z.string().optional(),
    expiration: z.string().optional(),
    intent: z.enum(["authorization", "preauthorization"]).optional(),
    invoiceInformation: invoiceInformationSchema.optional(),
    language: z.enum(["de_DE", "en_US"]).optional(),
    logo: z.string().optional(),
    merchantId: NUMERIC_ID,
    mode: MODE,
    notifyUrl: z.string().optional(),
    paymentMethods: z
      .array(
        z.enum([
          "visa",
          "mastercard",
          "amex",
          "paypal",
          "sofort",
          "paydirekt",
          "postfinance-e",
          "postfinance-card",
          "bancontact",
          "przelewy24",
          "alipay",
          "ideal",
          "eps",
          "giropay",
          "sepa",
        ])
      )
      .optional(),
    portalId: NUMERIC_ID,
    reference: z.string().regex(/^[0-9a-zA-Z.\-_/]{1,20}$/),
    shipping: addressDataSchema.optional(),
    shoppingCart: z.array(cartItemSchema).min(1).max(400),
    successUrl: z.string().optional(),
    userId: NUMERIC_ID.optional(),
  })
  .strict();

const listLinksSchema = z
  .object({
    merchantId: NUMERIC_ID.describe("identifier for the merchant"),
    accountId: NUMERIC_ID.describe("identifier for the subaccount"),
    portalId: NUMERIC_ID.describe("identifier for the portal"),
    mode: MODE.describe("execution mode"),
    page: z.number().int().min(0).optional().describe("zero based page index (default 0)"),
    limit: z.number().int().min(1).optional().describe("page size (default 25)"),
  })
  .strict();

const createLinkSchema = z
  .object({ body: linkCreateRequestSchema.describe("payment link to create") })
  .strict();

const getLinkSchema = z.object({ linkId: LINK_ID.describe("identifier of the link") }).strict();

const updateLinkSchema = z
  .object({
    linkId: LINK_ID.describe("identifier of the link"),
    body: linkCreateRequestSchema.describe("replacement payment link payload"),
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
      name: "list_payment_links",
      description:
        "List all payment links of a portal with pagination from GET /v1/payment-links.",
      method: "GET",
      path: "/v1/payment-links",
      operationId: "getPaymentLinks",
      inputSchema: listLinksSchema,
      handler: (input) =>
        run(listLinksSchema, input, async (parsed): Promise<PageLinkResponse> =>
          client.getPaymentLinks({
            merchantId: parsed.merchantId,
            accountId: parsed.accountId,
            portalId: parsed.portalId,
            mode: parsed.mode,
            page: parsed.page,
            limit: parsed.limit,
          })
        ),
    },
    {
      name: "create_payment_link",
      description: "Create a payment link for a shopping cart from POST /v1/payment-links.",
      method: "POST",
      path: "/v1/payment-links",
      operationId: "createPaymentLink",
      inputSchema: createLinkSchema,
      handler: (input) =>
        run(createLinkSchema, input, async (parsed): Promise<LinkResponse> =>
          client.createPaymentLink(parsed.body as LinkCreateRequest)
        ),
    },
    {
      name: "get_payment_link",
      description: "Get a single payment link by its id from GET /v1/payment-links/{linkId}.",
      method: "GET",
      path: "/v1/payment-links/{linkId}",
      operationId: "getPaymentLink",
      inputSchema: getLinkSchema,
      handler: (input) =>
        run(getLinkSchema, input, async (parsed): Promise<LinkResponse> =>
          client.getPaymentLink(parsed.linkId)
        ),
    },
    {
      name: "update_payment_link",
      description: "Update an existing payment link from PUT /v1/payment-links/{linkId}.",
      method: "PUT",
      path: "/v1/payment-links/{linkId}",
      operationId: "updatePaymentLink",
      inputSchema: updateLinkSchema,
      handler: (input) =>
        run(updateLinkSchema, input, async (parsed): Promise<LinkResponse> =>
          client.updatePaymentLink(parsed.linkId, parsed.body as LinkCreateRequest)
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
