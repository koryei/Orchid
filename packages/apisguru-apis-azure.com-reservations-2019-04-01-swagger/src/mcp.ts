import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AppliedReservations,
  type CalculatePriceResponse,
  type Catalog,
  type ClientOptions,
  type MergeRequest,
  type OperationList,
  type Patch,
  type Properties,
  type PurchaseRequest,
  type ReservationList,
  type ReservationOrderList,
  type ReservationOrderResponse,
  type ReservationResponse,
  type SplitRequest,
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

const SERVER_NAME = "apisguru-apis-azure.com-reservations-2019-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const CALCULATE_PATH = "/providers/Microsoft.Capacity/calculatePrice";
const OPERATIONS_PATH = "/providers/Microsoft.Capacity/operations";
const ORDERS_PATH = "/providers/Microsoft.Capacity/reservationOrders";
const ORDER_PATH = "/providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}";
const MERGE_PATH = "/providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/merge";
const SPLIT_PATH = "/providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/split";
const ORDER_RESERVATIONS_PATH =
  "/providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations";
const RESERVATION_PATH =
  "/providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations/{reservationId}";
const AVAILABLE_SCOPES_PATH = `${RESERVATION_PATH}/availableScopes`;
const REVISIONS_PATH = `${RESERVATION_PATH}/revisions`;
const APPLIED_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Capacity/appliedReservations";
const CATALOG_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Capacity/catalogs";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-04-01");

const reservationOrderIdSchema = z
  .string()
  .min(1)
  .describe("Order Id of the reservation");

const reservationIdSchema = z
  .string()
  .min(1)
  .describe("Id of the Reservation Item");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Id of the subscription");

function bodySchema<T>(label: string, check: (value: unknown) => boolean): z.ZodType<T> {
  return z.custom<T>((value) => check(value), {
    message: `${label} must be a JSON object`,
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === "string");
}

const purchaseRequestSchema = bodySchema<PurchaseRequest>("purchaseRequest", isRecord);
const mergeRequestSchema = bodySchema<MergeRequest>("mergeRequest", isRecord);
const splitRequestSchema = bodySchema<SplitRequest>("splitRequest", isRecord);
const patchSchema = bodySchema<Patch>("patch", isRecord);
const scopeListSchema = bodySchema<readonly string[]>("appliedScopes", isStringArray);

const noParamsSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const reservationOrderGetSchema = z
  .object({
    reservationOrderId: reservationOrderIdSchema,
    expand: z
      .string()
      .min(1)
      .optional()
      .describe("May be used to expand the planInformation, e.g. schedule"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const reservationOrderIdSchemaObject = z
  .object({
    reservationOrderId: reservationOrderIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const reservationGetSchema = z
  .object({
    reservationOrderId: reservationOrderIdSchema,
    reservationId: reservationIdSchema,
    expand: z
      .string()
      .min(1)
      .optional()
      .describe("Supported value of this query is renewProperties"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const reservationIdSchemaObject = z
  .object({
    reservationOrderId: reservationOrderIdSchema,
    reservationId: reservationIdSchema,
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
    reservedResourceType: z
      .string()
      .min(1)
      .describe("The type of the resource for which the skus should be provided"),
    location: z
      .string()
      .min(1)
      .optional()
      .describe("Filters the skus based on the location specified in this parameter"),
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      name: "reservation_order_calculate",
      description:
        "Calculates the price of a prospective ReservationOrder before purchasing it from " +
        `POST ${CALCULATE_PATH}.`,
      method: "POST",
      path: CALCULATE_PATH,
      operationId: "ReservationOrder_Calculate",
      inputSchema: z
        .object({
          purchaseRequest: purchaseRequestSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z.object({ purchaseRequest: purchaseRequestSchema, apiVersion: apiVersionSchema }).strict(),
          input,
          async (parsed): Promise<CalculatePriceResponse> =>
            client.reservationOrderCalculate(parsed.purchaseRequest, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "operation_list",
      description: `Lists all the operations of the Reservation resource provider from GET ${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operation_List",
      inputSchema: noParamsSchema,
      handler: (input) =>
        run(noParamsSchema, input, async (parsed): Promise<OperationList> =>
          client.operationList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "reservation_order_list",
      description:
        "Lists all the ReservationOrders the user has access to in the current tenant from " +
        `GET ${ORDERS_PATH}.`,
      method: "GET",
      path: ORDERS_PATH,
      operationId: "ReservationOrder_List",
      inputSchema: noParamsSchema,
      handler: (input) =>
        run(noParamsSchema, input, async (parsed): Promise<ReservationOrderList> =>
          client.reservationOrderList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "reservation_order_get",
      description: `Gets the details of one ReservationOrder from GET ${ORDER_PATH}.`,
      method: "GET",
      path: ORDER_PATH,
      operationId: "ReservationOrder_Get",
      inputSchema: reservationOrderGetSchema,
      handler: (input) =>
        run(reservationOrderGetSchema, input, async (parsed): Promise<ReservationOrderResponse> =>
          client.reservationOrderGet({
            reservationOrderId: parsed.reservationOrderId,
            expand: parsed.expand,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "reservation_order_purchase",
      description: `Purchases a ReservationOrder and creates the resource at PUT ${ORDER_PATH}.`,
      method: "PUT",
      path: ORDER_PATH,
      operationId: "ReservationOrder_Purchase",
      inputSchema: z
        .object({
          purchaseRequest: purchaseRequestSchema,
          reservationOrderId: reservationOrderIdSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              purchaseRequest: purchaseRequestSchema,
              reservationOrderId: reservationOrderIdSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<ReservationOrderResponse> =>
            client.reservationOrderPurchase(parsed.purchaseRequest, {
              reservationOrderId: parsed.reservationOrderId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "reservation_merge",
      description: `Merges two Reservations into a new one from POST ${MERGE_PATH}.`,
      method: "POST",
      path: MERGE_PATH,
      operationId: "Reservation_Merge",
      inputSchema: z
        .object({
          mergeRequest: mergeRequestSchema,
          reservationOrderId: reservationOrderIdSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              mergeRequest: mergeRequestSchema,
              reservationOrderId: reservationOrderIdSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<readonly ReservationResponse[]> =>
            client.reservationMerge(parsed.mergeRequest, {
              reservationOrderId: parsed.reservationOrderId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "reservation_list",
      description: `Lists the Reservations within a single ReservationOrder from GET ${ORDER_RESERVATIONS_PATH}.`,
      method: "GET",
      path: ORDER_RESERVATIONS_PATH,
      operationId: "Reservation_List",
      inputSchema: reservationOrderIdSchemaObject,
      handler: (input) =>
        run(reservationOrderIdSchemaObject, input, async (parsed): Promise<ReservationList> =>
          client.reservationList({
            reservationOrderId: parsed.reservationOrderId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "reservation_get",
      description: `Gets specific Reservation details from GET ${RESERVATION_PATH}.`,
      method: "GET",
      path: RESERVATION_PATH,
      operationId: "Reservation_Get",
      inputSchema: reservationGetSchema,
      handler: (input) =>
        run(reservationGetSchema, input, async (parsed): Promise<ReservationResponse> =>
          client.reservationGet({
            reservationOrderId: parsed.reservationOrderId,
            reservationId: parsed.reservationId,
            expand: parsed.expand,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "reservation_update",
      description: `Updates the applied scopes of a Reservation from PATCH ${RESERVATION_PATH}.`,
      method: "PATCH",
      path: RESERVATION_PATH,
      operationId: "Reservation_Update",
      inputSchema: z
        .object({
          patch: patchSchema,
          reservationOrderId: reservationOrderIdSchema,
          reservationId: reservationIdSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              patch: patchSchema,
              reservationOrderId: reservationOrderIdSchema,
              reservationId: reservationIdSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<ReservationResponse> =>
            client.reservationUpdate(parsed.patch, {
              reservationOrderId: parsed.reservationOrderId,
              reservationId: parsed.reservationId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "reservation_available_scopes",
      description: `Gets the available scopes for a Reservation from POST ${AVAILABLE_SCOPES_PATH}.`,
      method: "POST",
      path: AVAILABLE_SCOPES_PATH,
      operationId: "Reservation_AvailableScopes",
      inputSchema: z
        .object({
          appliedScopes: scopeListSchema,
          reservationOrderId: reservationOrderIdSchema,
          reservationId: reservationIdSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              appliedScopes: scopeListSchema,
              reservationOrderId: reservationOrderIdSchema,
              reservationId: reservationIdSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<Properties> =>
            client.reservationAvailableScopes(parsed.appliedScopes, {
              reservationOrderId: parsed.reservationOrderId,
              reservationId: parsed.reservationId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "reservation_list_revisions",
      description: `Lists all the revisions of a Reservation from GET ${REVISIONS_PATH}.`,
      method: "GET",
      path: REVISIONS_PATH,
      operationId: "Reservation_ListRevisions",
      inputSchema: reservationIdSchemaObject,
      handler: (input) =>
        run(reservationIdSchemaObject, input, async (parsed): Promise<ReservationList> =>
          client.reservationListRevisions({
            reservationOrderId: parsed.reservationOrderId,
            reservationId: parsed.reservationId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "reservation_split",
      description: `Splits a Reservation into two with a quantity distribution from POST ${SPLIT_PATH}.`,
      method: "POST",
      path: SPLIT_PATH,
      operationId: "Reservation_Split",
      inputSchema: z
        .object({
          splitRequest: splitRequestSchema,
          reservationOrderId: reservationOrderIdSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              splitRequest: splitRequestSchema,
              reservationOrderId: reservationOrderIdSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<readonly ReservationResponse[]> =>
            client.reservationSplit(parsed.splitRequest, {
              reservationOrderId: parsed.reservationOrderId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "get_applied_reservation_list",
      description:
        "Gets the applicable Reservations applied to this subscription or a resource group under it from " +
        `GET ${APPLIED_PATH}.`,
      method: "GET",
      path: APPLIED_PATH,
      operationId: "GetAppliedReservationList",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<AppliedReservations> =>
          client.getAppliedReservationList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "get_catalog",
      description:
        "Gets the regions and skus available for RI purchase for the specified Azure subscription from " +
        `GET ${CATALOG_PATH}.`,
      method: "GET",
      path: CATALOG_PATH,
      operationId: "GetCatalog",
      inputSchema: catalogSchema,
      handler: (input) =>
        run(catalogSchema, input, async (parsed): Promise<readonly Catalog[]> =>
          client.getCatalog({
            subscriptionId: parsed.subscriptionId,
            reservedResourceType: parsed.reservedResourceType,
            location: parsed.location,
            apiVersion: parsed.apiVersion,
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
