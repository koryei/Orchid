import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ConfirmOrderBody,
  type CreateModelBody,
  type CreateOrderBody,
  type Material,
  type Model,
  type ModelQuote,
  type ModelQuoteAttrsParams,
  type ModelQuoteParams,
  type Order,
  type OrderConfirmationResponse,
  type OrderQuoteResponse,
  type ShippingOptionsBody,
  type ShippingOptionsResponse,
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

/** Semantic MCP server exposing every operation of the Voodoo Manufacturing API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-voodoomfg.com-2.0.0-swagger";
const SERVER_VERSION = "2.0.0";

const unitsSchema = z.enum(["mm", "cm", "in"]).describe("Units of the model file");
const orientationSchema = z
  .boolean()
  .optional()
  .describe("Re-orient the model before printing (extra charge applies)");
const materialIdSchema = z.number().int().positive().describe("Material id from GET /materials");
const quantitySchema = z.number().int().positive().describe("Number of units to print");
const printSchema = z
  .object({
    material_id: materialIdSchema,
    model_id: z.number().int().positive().describe("Model id from POST /model"),
    options: z.object({ orientation: orientationSchema }).strict().optional(),
    quantity: quantitySchema,
    units: unitsSchema.optional(),
  })
  .strict();
const addressSchema = z
  .object({
    city: z.string().min(1),
    country: z.string().min(1),
    email: z.string().email().describe("Contact email for the recipient"),
    name: z.string().min(1).describe("Recipient name"),
    state: z.string().min(1),
    street1: z.string().min(1).describe("First street address line"),
    street2: z.string().optional().describe("Apartment or suite number"),
    zip: z.string().min(1),
  })
  .strict();

const emptySchema = z.object({}).strict();
const materialsSchema = emptySchema;
const modelsSchema = emptySchema;
const ordersSchema = emptySchema;

const createModelSchema = z
  .object({
    file_url: z
      .string()
      .url()
      .describe("URL to download the model data from; must end in .STL or .OBJ"),
  })
  .strict();

const modelQuoteSchema = z
  .object({
    model_id: z.number().int().positive().describe("Id of an already uploaded model"),
    material_id: materialIdSchema,
    quantity: quantitySchema,
    units: unitsSchema,
    orientation: orientationSchema,
  })
  .strict();

const modelQuoteAttrsSchema = z
  .object({
    x: z.number().describe("Bounding box x dimension"),
    y: z.number().describe("Bounding box y dimension"),
    z: z.number().describe("Bounding box z dimension"),
    volume: z.number().describe("Calculated model volume"),
    surface_area: z.number().describe("Calculated model surface area"),
    material_id: materialIdSchema,
    quantity: quantitySchema,
    units: unitsSchema,
    orientation: orientationSchema,
  })
  .strict();

const modelIdSchema = z.object({ model_id: z.number().int().positive() }).strict();
const orderIdSchema = z.object({ order_id: z.string().min(1) }).strict();

const confirmOrderSchema = z
  .object({ quote_id: z.string().min(1).describe("quote_id returned by POST /order/create") })
  .strict();

const createOrderSchema = z
  .object({
    models: z.array(printSchema).min(1),
    notes: z.string().optional().describe("Free-form notes stored with the order"),
    shipping_address: addressSchema,
    shipping_service: z.string().min(1).describe("Service id from POST /order/shipping rates"),
  })
  .strict();

const shippingOptionsSchema = z
  .object({ models: z.array(printSchema).min(1), shipping_address: addressSchema })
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
      name: "list_materials",
      description:
        "List every material currently available for production, with display color details and the id used when submitting prints. Maps to GET /materials.",
      method: "GET",
      path: "/materials",
      operationId: "get_materials",
      inputSchema: materialsSchema,
      handler: (input) =>
        run(materialsSchema, input, async (): Promise<Material[]> => client.getMaterials()),
    },
    {
      name: "list_models",
      description: "List every 3D model previously created by this account. Maps to GET /model.",
      method: "GET",
      path: "/model",
      operationId: "get_models",
      inputSchema: modelsSchema,
      handler: (input) => run(modelsSchema, input, async (): Promise<Model[]> => client.getModels()),
    },
    {
      name: "create_model",
      description:
        "Download a .STL or .OBJ file from a URL, repair its mesh and store it as a printable model. Maps to POST /model.",
      method: "POST",
      path: "/model",
      operationId: "create_model",
      inputSchema: createModelSchema,
      handler: (input) =>
        run(createModelSchema, input, async (parsed): Promise<Model> =>
          client.createModel(parsed as CreateModelBody)
        ),
    },
    {
      name: "quote_model",
      description:
        "Quote an already uploaded model in a material and quantity. Maps to GET /model/quote.",
      method: "GET",
      path: "/model/quote",
      operationId: "get_model_quote",
      inputSchema: modelQuoteSchema,
      handler: (input) =>
        run(modelQuoteSchema, input, async (parsed): Promise<ModelQuote> =>
          client.getModelQuote(parsed as ModelQuoteParams)
        ),
    },
    {
      name: "quote_model_attrs",
      description:
        "Quote a model from calculated bounding-box attributes without uploading it. Maps to GET /model/quote_attrs.",
      method: "GET",
      path: "/model/quote_attrs",
      operationId: "get_model_quote_attrs",
      inputSchema: modelQuoteAttrsSchema,
      handler: (input) =>
        run(modelQuoteAttrsSchema, input, async (parsed): Promise<ModelQuote> =>
          client.getModelQuoteAttrs(parsed as ModelQuoteAttrsParams)
        ),
    },
    {
      name: "get_model",
      description: "Retrieve one previously created model by its id. Maps to GET /model/{model_id}.",
      method: "GET",
      path: "/model/{model_id}",
      operationId: "get_model",
      inputSchema: modelIdSchema,
      handler: (input) =>
        run(modelIdSchema, input, async (parsed): Promise<Model> => client.getModel(parsed.model_id)),
    },
    {
      name: "list_orders",
      description: "List every confirmed order for this account. Maps to GET /order.",
      method: "GET",
      path: "/order",
      operationId: "get_orders",
      inputSchema: ordersSchema,
      handler: (input) => run(ordersSchema, input, async (): Promise<Order[]> => client.getOrders()),
    },
    {
      name: "confirm_order",
      description:
        "Submit a quoted order to the factory using its quote_id, returning the order_id. Maps to POST /order/confirm.",
      method: "POST",
      path: "/order/confirm",
      operationId: "confirm_order",
      inputSchema: confirmOrderSchema,
      handler: (input) =>
        run(confirmOrderSchema, input, async (parsed): Promise<OrderConfirmationResponse> =>
          client.confirmOrder(parsed as ConfirmOrderBody)
        ),
    },
    {
      name: "create_order",
      description:
        "Quote an order for the given prints, address and shipping service, returning a quote_id valid for 15 minutes. Maps to POST /order/create.",
      method: "POST",
      path: "/order/create",
      operationId: "create_order",
      inputSchema: createOrderSchema,
      handler: (input) =>
        run(createOrderSchema, input, async (parsed): Promise<OrderQuoteResponse> =>
          client.createOrder(parsed as CreateOrderBody)
        ),
    },
    {
      name: "quote_shipping",
      description:
        "List shipping services and prices for a set of prints and a destination address. Maps to POST /order/shipping.",
      method: "POST",
      path: "/order/shipping",
      operationId: "get_shipping_options",
      inputSchema: shippingOptionsSchema,
      handler: (input) =>
        run(shippingOptionsSchema, input, async (parsed): Promise<ShippingOptionsResponse> =>
          client.getShippingOptions(parsed as ShippingOptionsBody)
        ),
    },
    {
      name: "get_order",
      description: "Retrieve one confirmed order by its reference id. Maps to GET /order/{order_id}.",
      method: "GET",
      path: "/order/{order_id}",
      operationId: "get_order",
      inputSchema: orderIdSchema,
      handler: (input) =>
        run(orderIdSchema, input, async (parsed): Promise<Order> => client.getOrder(parsed.order_id)),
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
