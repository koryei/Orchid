import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  formatOrderIdentifiers,
  type CreateOrdersRequest,
  type CreateOrdersResponse,
  type DeleteOrdersResource,
  type GetOrderDetailsResource,
  type GetOrderInfoResource,
  type GetOrdersDetailsResponse,
  type GetOrdersResponse,
  type GetVersionResource,
  type LabelDocument,
  type UpdateOrderStatusResponse,
  type UpdateOrdersStatusRequest,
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

/** Semantic MCP server exposing every operation of the Royal Mail Click & Drop API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-royalmail.com-click-and-drop-1.0.0-swagger";
const SERVER_VERSION = "1.0.0";

const dateTimeSchema = z
  .string()
  .datetime({ offset: true })
  .describe("ISO-8601 date-time string, e.g. 2024-05-01T10:00:00Z");

const pageSizeSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .optional()
  .describe("The number of items to return (1-100, default 25)");

const continuationTokenSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The token for retrieving the next page of items");

const orderIdentifiersSchema = z
  .union([
    z.number().int(),
    z.string().min(1),
    z.array(z.union([z.string().min(1), z.number().int()])).min(1).max(100),
  ])
  .describe(
    "One or several Order Identifiers or Order References. Order Identifiers are integer numbers. " +
      "Order References are strings. Maximum 100 identifiers."
  );

const ordersQueryShape = {
  pageSize: pageSizeSchema,
  startDateTime: dateTimeSchema.optional().describe("Date and time lower bound for items filtering"),
  endDateTime: dateTimeSchema.optional().describe("Date and time upper bound for items filtering"),
  continuationToken: continuationTokenSchema,
};

const addressSchema = z
  .object({
    addressLine1: z.string().max(100),
    city: z.string().max(100),
    countryCode: z.string().max(3),
    addressLine2: z.string().max(100).optional(),
    addressLine3: z.string().max(100).optional(),
    companyName: z.string().max(100).optional(),
    county: z.string().max(100).optional(),
    fullName: z.string().max(210).optional(),
    postcode: z.string().max(20).optional(),
  })
  .strict();

const productItemSchema = z
  .object({
    quantity: z.number().int().min(1).max(999_999),
    SKU: z.string().max(100).optional(),
    customsCode: z.string().max(10).optional(),
    customsDeclarationCategory: z
      .enum([
        "none",
        "gift",
        "commercialSample",
        "documents",
        "other",
        "returnedGoods",
        "saleOfGoods",
        "mixedContent",
      ])
      .optional(),
    customsDescription: z.string().max(50).optional(),
    extendedCustomsDescription: z.string().max(300).optional(),
    name: z.string().max(800).optional(),
    originCountryCode: z.string().max(3).optional(),
    requiresExportLicence: z.boolean().optional(),
    unitValue: z.number().min(0).max(999_999).optional(),
    unitWeightInGrams: z.number().int().min(0).max(999_999).optional(),
  })
  .strict();

const packageSchema = z
  .object({
    weightInGrams: z.number().int().min(1).max(30_000),
    packageFormatIdentifier: z.string().min(1),
    contents: z.array(productItemSchema).optional(),
    customPackageFormatIdentifier: z.string().min(1).optional(),
    dimensions: z
      .object({
        heightInMms: z.number().int(),
        widthInMms: z.number().int(),
        depthInMms: z.number().int(),
      })
      .strict()
      .optional(),
  })
  .strict();

const tagSchema = z.object({ key: z.string().max(100).optional(), value: z.string().max(100).optional() }).strict();

const createOrderSchema = z
  .object({
    recipient: z
      .object({
        address: addressSchema.optional(),
        addressBookReference: z.string().max(100).optional(),
        emailAddress: z.string().max(254).optional(),
        phoneNumber: z.string().max(25).optional(),
      })
      .strict(),
    orderDate: dateTimeSchema,
    subtotal: z.number().min(0).max(999_999),
    shippingCostCharged: z.number().min(0).max(999_999),
    total: z.number().min(0).max(999_999),
    billing: z
      .object({
        address: addressSchema.optional(),
        emailAddress: z.string().max(254).optional(),
        phoneNumber: z.string().max(25).optional(),
      })
      .strict()
      .optional(),
    currencyCode: z.string().max(3).optional(),
    customsDutyCosts: z.number().min(0).max(99_999.99).optional(),
    label: z
      .object({
        includeLabelInResponse: z.boolean(),
        includeCN: z.boolean().optional(),
        includeReturnsLabel: z.boolean().optional(),
      })
      .strict()
      .optional(),
    orderReference: z.string().max(40).optional(),
    otherCosts: z.number().min(0).max(999_999).optional(),
    packages: z.array(packageSchema).optional(),
    plannedDespatchDate: dateTimeSchema.optional(),
    postageDetails: z
      .object({
        AIRNumber: z.string().max(50).optional(),
        IOSSNumber: z.string().max(50).optional(),
        carrierName: z.string().max(50).optional(),
        commercialInvoiceDate: dateTimeSchema.optional(),
        commercialInvoiceNumber: z.string().max(35).optional(),
        consequentialLoss: z.number().int().min(0).max(10_000).optional(),
        department: z.string().max(150).optional(),
        guaranteedSaturdayDelivery: z.boolean().optional(),
        isLocalCollect: z.boolean().optional(),
        receiveEmailNotification: z.boolean().optional(),
        receiveSmsNotification: z.boolean().optional(),
        requestSignatureUponDelivery: z.boolean().optional(),
        requiresExportLicense: z.boolean().optional(),
        safePlace: z.string().max(90).optional(),
        sendNotificationsTo: z.enum(["sender", "recipient", "billing"]).optional(),
        serviceCode: z.string().max(10).optional(),
        serviceRegisterCode: z.string().max(2).optional(),
      })
      .strict()
      .optional(),
    sender: z
      .object({
        emailAddress: z.string().max(254).optional(),
        phoneNumber: z.string().max(25).optional(),
        tradingName: z.string().max(250).optional(),
      })
      .strict()
      .optional(),
    specialInstructions: z.string().max(500).optional(),
    tags: z.array(tagSchema).optional(),
  })
  .strict();

const ordersInputSchema = z.object(ordersQueryShape).strict();

const ordersFullInputSchema = z.object(ordersQueryShape).strict();

const createOrdersInputSchema = z.object({ items: z.array(createOrderSchema).min(1) }).strict();

const updateStatusInputSchema = z
  .object({
    items: z
      .array(
        z
          .object({
            orderIdentifier: z.number().int().optional(),
            orderReference: z.string().min(1).optional(),
            status: z.enum(["new", "despatchedByOtherCourier", "despatched"]).optional(),
            despatchDate: dateTimeSchema.optional(),
            shippingCarrier: z.string().min(1).optional(),
            shippingService: z.string().min(1).optional(),
            trackingNumber: z.string().min(1).optional(),
          })
          .strict()
      )
      .min(1),
  })
  .strict();

const orderIdentifiersInputSchema = z.object({ orderIdentifiers: orderIdentifiersSchema }).strict();

const documentTypeSchema = z.enum(["postageLabel", "despatchNote", "CN22", "CN23"]);

const labelInputSchema = z
  .object({
    orderIdentifiers: orderIdentifiersSchema,
    documentType: documentTypeSchema,
    includeReturnsLabel: z.boolean().optional(),
    includeCN: z.boolean().optional(),
  })
  .strict();

const versionInputSchema = z.object({}).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function labelResult(document: LabelDocument): McpToolResult {
  const base64 = Buffer.from(document.bytes).toString("base64");
  return textResult({ contentType: document.contentType, base64 });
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
  execute: (parsed: z.infer<Schema>) => Promise<Out>,
  render: (value: Out) => McpToolResult = textResult
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return render(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_orders",
      description: "Retrieve a pageable list of orders, optionally filtered by a date/time range (GET /orders).",
      method: "GET",
      path: "/orders",
      operationId: "GetOrdersAsync",
      inputSchema: ordersInputSchema,
      handler: (input) =>
        run(ordersInputSchema, input, async (parsed): Promise<GetOrdersResponse> => client.getOrders(parsed)),
    },
    {
      name: "create_orders",
      description: "Create one or more orders, optionally generating their labels in the same call (POST /orders).",
      method: "POST",
      path: "/orders",
      operationId: "CreateOrdersAsync",
      inputSchema: createOrdersInputSchema,
      handler: (input) =>
        run(
          createOrdersInputSchema,
          input,
          async (parsed): Promise<CreateOrdersResponse> =>
            client.createOrders({ items: parsed.items } as CreateOrdersRequest)
        ),
    },
    {
      name: "get_orders_with_details",
      description:
        "Retrieve a pageable list of orders including full order, shipping and billing details (GET /orders/full).",
      method: "GET",
      path: "/orders/full",
      operationId: "GetOrdersWithDetailsAsync",
      inputSchema: ordersFullInputSchema,
      handler: (input) =>
        run(ordersFullInputSchema, input, async (parsed): Promise<GetOrdersDetailsResponse> =>
          client.getOrdersWithDetails(parsed)
        ),
    },
    {
      name: "update_orders_status",
      description:
        "Set the status of one or more orders (`new`, `despatched` or `despatchedByOtherCourier`) (PUT /orders/status).",
      method: "PUT",
      path: "/orders/status",
      operationId: "UpdateOrdersStatusAsync",
      inputSchema: updateStatusInputSchema,
      handler: (input) =>
        run(
          updateStatusInputSchema,
          input,
          async (parsed): Promise<UpdateOrderStatusResponse> =>
            client.updateOrdersStatus(parsed as UpdateOrdersStatusRequest)
        ),
    },
    {
      name: "delete_orders",
      description:
        "Delete orders by identifier or reference; generated labels are invalidated (DELETE /orders/{orderIdentifiers}).",
      method: "DELETE",
      path: "/orders/{orderIdentifiers}",
      operationId: "DeleteOrdersAsync",
      inputSchema: orderIdentifiersInputSchema,
      handler: (input) =>
        run(orderIdentifiersInputSchema, input, async (parsed): Promise<DeleteOrdersResource> =>
          client.deleteOrders(parsed.orderIdentifiers)
        ),
    },
    {
      name: "get_specific_orders",
      description: "Retrieve specific orders by identifier or reference (GET /orders/{orderIdentifiers}).",
      method: "GET",
      path: "/orders/{orderIdentifiers}",
      operationId: "GetSpecificOrdersAsync",
      inputSchema: orderIdentifiersInputSchema,
      handler: (input) =>
        run(orderIdentifiersInputSchema, input, async (parsed): Promise<GetOrderInfoResource[]> =>
          client.getSpecificOrders(parsed.orderIdentifiers)
        ),
    },
    {
      name: "get_specific_orders_with_details",
      description:
        "Retrieve full details of specific orders by identifier or reference (GET /orders/{orderIdentifiers}/full).",
      method: "GET",
      path: "/orders/{orderIdentifiers}/full",
      operationId: "GetSpecificOrdersWithDetailsAsync",
      inputSchema: orderIdentifiersInputSchema,
      handler: (input) =>
        run(orderIdentifiersInputSchema, input, async (parsed): Promise<GetOrderDetailsResource[]> =>
          client.getSpecificOrdersWithDetails(parsed.orderIdentifiers)
        ),
    },
    {
      name: "get_orders_label",
      description:
        "Return a single PDF with the generated label and/or associated documents for the given orders " +
        "(GET /orders/{orderIdentifiers}/label); the PDF is returned base64-encoded.",
      method: "GET",
      path: "/orders/{orderIdentifiers}/label",
      operationId: "GetOrdersLabelAsync",
      inputSchema: labelInputSchema,
      handler: (input) =>
        run(
          labelInputSchema,
          input,
          async (parsed): Promise<LabelDocument> =>
            client.getOrdersLabel(parsed.orderIdentifiers, {
              documentType: parsed.documentType,
              includeReturnsLabel: parsed.includeReturnsLabel,
              includeCN: parsed.includeCN,
            }),
          labelResult
        ),
    },
    {
      name: "get_version",
      description: "Get API version details such as release, build, commit and release date (GET /version).",
      method: "GET",
      path: "/version",
      operationId: "GetVersionAsync",
      inputSchema: versionInputSchema,
      handler: (input) => run(versionInputSchema, input, async (): Promise<GetVersionResource> => client.getVersion()),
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

export { formatOrderIdentifiers };
