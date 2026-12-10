import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AppliedReservations,
  type Catalog,
  type OperationList,
  type ReservationList,
  type ReservationOrderList,
  type ReservationOrderResponse,
  type ReservationResponse,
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

/** Semantic MCP server exposing every operation of the Azure Reservation API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-reservations-2018-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const PROVIDER_PATH = "/providers/Microsoft.Capacity";
const ORDER_PATH = `${PROVIDER_PATH}/reservationOrders/{reservationOrderId}`;
const RESERVATION_PATH = `${ORDER_PATH}/reservations/{reservationId}`;
const APPLIED_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Capacity/appliedReservations";
const CATALOG_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Capacity/catalogs";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2018-06-01)");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("A unique identifier for a Microsoft Azure subscription");

const reservationOrderIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Order Id of the reservation");

const reservationIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Id of the Reservation Item");

const appliedScopeTypeSchema = z.enum(["Single", "Shared"]).describe("Type of the Applied Scope");

const instanceFlexibilitySchema = z
  .enum(["On", "Off", "NotSupported"])
  .describe("Allows the reservation discount to be applied across skus within the same Autofit group");

const resourceIdSchema = z
  .string()
  .min(1)
  .describe(
    "Reservation resource id: /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations/{reservationId}"
  );

const noParamsSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const orderSchema = z
  .object({
    reservationOrderId: reservationOrderIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const reservationSchema = z
  .object({
    reservationOrderId: reservationOrderIdSchema,
    reservationId: reservationIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const mergeSchema = z
  .object({
    reservationOrderId: reservationOrderIdSchema,
    properties: z
      .object({
        sources: z.array(resourceIdSchema).min(1).describe("Resource ids of the reservations to merge"),
      })
      .strict()
      .optional()
      .describe("Merge request properties"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const splitSchema = z
  .object({
    reservationOrderId: reservationOrderIdSchema,
    properties: z
      .object({
        quantities: z
          .array(z.number().int().positive())
          .length(2)
          .describe("List of the quantities in the new reservations to create"),
        reservationId: resourceIdSchema.describe("Resource id of the reservation to be split"),
      })
      .strict()
      .optional()
      .describe("Split request properties"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const patchSchema = z
  .object({
    reservationOrderId: reservationOrderIdSchema,
    reservationId: reservationIdSchema,
    properties: z
      .object({
        appliedScopeType: appliedScopeTypeSchema.optional(),
        appliedScopes: z.array(z.string().min(1)).max(1).optional().describe("Subscriptions the benefit applies to"),
        instanceFlexibility: instanceFlexibilitySchema.optional(),
        name: z.string().min(1).optional().describe("Name of the Reservation"),
      })
      .strict()
      .optional()
      .describe("Fields to patch on the reservation"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const catalogSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    reservedResourceType: z.string().min(1).describe("The type of the resource for which the skus should be provided"),
    location: z
      .string()
      .min(1)
      .optional()
      .describe("Filters the skus based on the location specified in this parameter"),
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
      name: "operation_list",
      description: "List all the operations supported by the Microsoft.Capacity resource provider.",
      method: "GET",
      path: `${PROVIDER_PATH}/operations`,
      operationId: "Operation_List",
      inputSchema: noParamsSchema,
      handler: (input) =>
        run(noParamsSchema, input, async (parsed): Promise<OperationList> =>
          client.listOperations({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "reservation_order_list",
      description: "List all reservation orders the user has access to in the current tenant.",
      method: "GET",
      path: `${PROVIDER_PATH}/reservationOrders`,
      operationId: "ReservationOrder_List",
      inputSchema: noParamsSchema,
      handler: (input) =>
        run(noParamsSchema, input, async (parsed): Promise<ReservationOrderList> =>
          client.listReservationOrders({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "reservation_order_get",
      description: "Get the details of one reservation order.",
      method: "GET",
      path: ORDER_PATH,
      operationId: "ReservationOrder_Get",
      inputSchema: orderSchema,
      handler: (input) =>
        run(orderSchema, input, async (parsed): Promise<ReservationOrderResponse> =>
          client.getReservationOrder({ reservationOrderId: parsed.reservationOrderId }, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "reservation_merge",
      description: "Merge the specified reservations into a new reservation (long running operation).",
      method: "POST",
      path: `${ORDER_PATH}/merge`,
      operationId: "Reservation_Merge",
      inputSchema: mergeSchema,
      handler: (input) =>
        run(mergeSchema, input, async (parsed): Promise<readonly ReservationResponse[]> =>
          client.mergeReservations(
            { reservationOrderId: parsed.reservationOrderId },
            { properties: parsed.properties },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "reservation_list",
      description: "List reservations within a single reservation order.",
      method: "GET",
      path: `${ORDER_PATH}/reservations`,
      operationId: "Reservation_List",
      inputSchema: orderSchema,
      handler: (input) =>
        run(orderSchema, input, async (parsed): Promise<ReservationList> =>
          client.listReservations({ reservationOrderId: parsed.reservationOrderId }, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "reservation_get",
      description: "Get specific reservation details.",
      method: "GET",
      path: RESERVATION_PATH,
      operationId: "Reservation_Get",
      inputSchema: reservationSchema,
      handler: (input) =>
        run(reservationSchema, input, async (parsed): Promise<ReservationResponse> =>
          client.getReservation(
            { reservationOrderId: parsed.reservationOrderId, reservationId: parsed.reservationId },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "reservation_update",
      description: "Update the applied scopes of a reservation (long running operation).",
      method: "PATCH",
      path: RESERVATION_PATH,
      operationId: "Reservation_Update",
      inputSchema: patchSchema,
      handler: (input) =>
        run(patchSchema, input, async (parsed): Promise<ReservationResponse> =>
          client.updateReservation(
            { reservationOrderId: parsed.reservationOrderId, reservationId: parsed.reservationId },
            { properties: parsed.properties },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "reservation_list_revisions",
      description: "List all the revisions for a reservation.",
      method: "GET",
      path: `${RESERVATION_PATH}/revisions`,
      operationId: "Reservation_ListRevisions",
      inputSchema: reservationSchema,
      handler: (input) =>
        run(reservationSchema, input, async (parsed): Promise<ReservationList> =>
          client.listReservationRevisions(
            { reservationOrderId: parsed.reservationOrderId, reservationId: parsed.reservationId },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "reservation_split",
      description:
        "Split a reservation into two reservations with a specified quantity distribution (long running operation).",
      method: "POST",
      path: `${ORDER_PATH}/split`,
      operationId: "Reservation_Split",
      inputSchema: splitSchema,
      handler: (input) =>
        run(splitSchema, input, async (parsed): Promise<readonly ReservationResponse[]> =>
          client.splitReservation(
            { reservationOrderId: parsed.reservationOrderId },
            { properties: parsed.properties },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "get_applied_reservation_list",
      description: "Get applicable reservations that are applied to a subscription.",
      method: "GET",
      path: APPLIED_PATH,
      operationId: "GetAppliedReservationList",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<AppliedReservations> =>
          client.getAppliedReservationList({
            apiVersion: parsed.apiVersion,
            subscriptionId: parsed.subscriptionId,
          })
        ),
    },
    {
      name: "get_catalog",
      description: "Get the regions and skus available for reserved instance purchase for a subscription.",
      method: "GET",
      path: CATALOG_PATH,
      operationId: "GetCatalog",
      inputSchema: catalogSchema,
      handler: (input) =>
        run(catalogSchema, input, async (parsed): Promise<readonly Catalog[]> =>
          client.getCatalog(
            { reservedResourceType: parsed.reservedResourceType, location: parsed.location },
            { apiVersion: parsed.apiVersion, subscriptionId: parsed.subscriptionId }
          )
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
