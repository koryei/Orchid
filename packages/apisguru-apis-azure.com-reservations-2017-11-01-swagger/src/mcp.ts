import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AppliedReservations,
  type CallOptions,
  type Catalog,
  type ClientOptions,
  type MergeRequest,
  type OperationList,
  type PatchRequest,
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

const SERVER_NAME = "apisguru-apis-azure.com-reservations-2017-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const idSchema = z.string().min(1);
const apiVersionSchema = z.string().min(1).optional().describe("Overrides the default api-version 2017-11-01");

const listSchema = z.object({ apiVersion: apiVersionSchema }).strict();
const orderIdSchema = z.object({ reservationOrderId: idSchema, apiVersion: apiVersionSchema }).strict();
const reservationIdSchema = z
  .object({ reservationOrderId: idSchema, reservationId: idSchema, apiVersion: apiVersionSchema })
  .strict();
const subscriptionIdSchema = z.object({ subscriptionId: idSchema, apiVersion: apiVersionSchema }).strict();

const mergeSchema = z
  .object({
    reservationOrderId: idSchema,
    sources: z.array(idSchema).min(1).describe("Reservation resource ids to merge"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const patchSchema = z
  .object({
    reservationOrderId: idSchema,
    reservationId: idSchema,
    appliedScopeType: z.enum(["Single", "Shared"]).optional(),
    appliedScopes: z.array(idSchema).optional(),
    apiVersion: apiVersionSchema,
  })
  .strict();

const splitSchema = z
  .object({
    reservationOrderId: idSchema,
    reservationId: idSchema,
    quantities: z.array(z.number().int().positive()).length(2).describe("Two quantities summing to the source"),
    apiVersion: apiVersionSchema,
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

function callOptions(apiVersion: string | undefined): CallOptions {
  return apiVersion === undefined ? {} : { apiVersion };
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
      description: "List every operation exposed by the Microsoft.Capacity provider (GET operations).",
      method: "GET",
      path: "/providers/Microsoft.Capacity/operations",
      operationId: "Operation_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<OperationList> => client.operationList(callOptions(parsed.apiVersion))),
    },
    {
      name: "reservation_order_list",
      description: "List every reservation order accessible to the current tenant.",
      method: "GET",
      path: "/providers/Microsoft.Capacity/reservationOrders",
      operationId: "ReservationOrder_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ReservationOrderList> =>
          client.reservationOrderList(callOptions(parsed.apiVersion))
        ),
    },
    {
      name: "reservation_order_get",
      description: "Fetch the details of a single reservation order by its id.",
      method: "GET",
      path: "/providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}",
      operationId: "ReservationOrder_Get",
      inputSchema: orderIdSchema,
      handler: (input) =>
        run(orderIdSchema, input, async (parsed): Promise<ReservationOrderResponse> =>
          client.reservationOrderGet(parsed.reservationOrderId, callOptions(parsed.apiVersion))
        ),
    },
    {
      name: "reservation_merge",
      description: "Merge the given reservations of an order into a single new reservation.",
      method: "POST",
      path: "/providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/merge",
      operationId: "Reservation_Merge",
      inputSchema: mergeSchema,
      handler: (input) =>
        run(mergeSchema, input, async (parsed): Promise<readonly ReservationResponse[]> => {
          const body: MergeRequest = { properties: { sources: parsed.sources } };
          return client.reservationMerge(parsed.reservationOrderId, body, callOptions(parsed.apiVersion));
        }),
    },
    {
      name: "reservation_list",
      description: "List every reservation contained in a single reservation order.",
      method: "GET",
      path: "/providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations",
      operationId: "Reservation_List",
      inputSchema: orderIdSchema,
      handler: (input) =>
        run(orderIdSchema, input, async (parsed): Promise<ReservationList> =>
          client.reservationList(parsed.reservationOrderId, callOptions(parsed.apiVersion))
        ),
    },
    {
      name: "reservation_get",
      description: "Fetch the details of a specific reservation inside a reservation order.",
      method: "GET",
      path: "/providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations/{reservationId}",
      operationId: "Reservation_Get",
      inputSchema: reservationIdSchema,
      handler: (input) =>
        run(reservationIdSchema, input, async (parsed): Promise<ReservationResponse> =>
          client.reservationGet(parsed.reservationOrderId, parsed.reservationId, callOptions(parsed.apiVersion))
        ),
    },
    {
      name: "reservation_update",
      description: "Update the applied scope type and scopes of a reservation.",
      method: "PATCH",
      path: "/providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations/{reservationId}",
      operationId: "Reservation_Update",
      inputSchema: patchSchema,
      handler: (input) =>
        run(patchSchema, input, async (parsed): Promise<ReservationResponse> => {
          const body: PatchRequest = {
            properties: {
              appliedScopeType: parsed.appliedScopeType,
              appliedScopes: parsed.appliedScopes,
            },
          };
          return client.reservationUpdate(
            parsed.reservationOrderId,
            parsed.reservationId,
            body,
            callOptions(parsed.apiVersion)
          );
        }),
    },
    {
      name: "reservation_list_revisions",
      description: "List every revision of a reservation.",
      method: "GET",
      path: "/providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations/{reservationId}/revisions",
      operationId: "Reservation_ListRevisions",
      inputSchema: reservationIdSchema,
      handler: (input) =>
        run(reservationIdSchema, input, async (parsed): Promise<ReservationList> =>
          client.reservationListRevisions(parsed.reservationOrderId, parsed.reservationId, callOptions(parsed.apiVersion))
        ),
    },
    {
      name: "reservation_split",
      description: "Split a reservation into two reservations with the given quantity distribution.",
      method: "POST",
      path: "/providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/split",
      operationId: "Reservation_Split",
      inputSchema: splitSchema,
      handler: (input) =>
        run(splitSchema, input, async (parsed): Promise<readonly ReservationResponse[]> => {
          const body: SplitRequest = {
            properties: { quantities: parsed.quantities, reservationId: parsed.reservationId },
          };
          return client.reservationSplit(parsed.reservationOrderId, body, callOptions(parsed.apiVersion));
        }),
    },
    {
      name: "get_applied_reservation_list",
      description: "List the reservations applied to a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Capacity/appliedReservations",
      operationId: "GetAppliedReservationList",
      inputSchema: subscriptionIdSchema,
      handler: (input) =>
        run(subscriptionIdSchema, input, async (parsed): Promise<AppliedReservations> =>
          client.appliedReservationList(parsed.subscriptionId, callOptions(parsed.apiVersion))
        ),
    },
    {
      name: "get_catalog",
      description: "List the regions and SKUs available for reservation purchase for a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Capacity/catalogs",
      operationId: "GetCatalog",
      inputSchema: subscriptionIdSchema,
      handler: (input) =>
        run(subscriptionIdSchema, input, async (parsed): Promise<readonly Catalog[]> =>
          client.catalog(parsed.subscriptionId, callOptions(parsed.apiVersion))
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

export type { ClientOptions };
