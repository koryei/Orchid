import { z } from "zod";
import {
  type ClientOptions,
  FlightOrderManagementClient,
  type FlightOrderResponse,
} from "./client.js";

export const FlightOrderIdInput = z
  .object({
    flightOrderId: z
      .string()
      .min(1)
      .max(512)
      .regex(/^[A-Za-z0-9_.~%+=:-]+$/, "flightOrderId contains unsupported characters")
      .describe("Identifier of the flight order, as returned when the order was created."),
  })
  .strict();

export type FlightOrderIdInput = z.infer<typeof FlightOrderIdInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createGetFlightOrderTool(
  options: ClientOptions = {}
): McpTool<FlightOrderIdInput, FlightOrderResponse> {
  return {
    name: "get_flight_order",
    description:
      "Retrieve a given flight order: travelers, contacts, flight offers, tickets, remarks, ticketing agreement and associated records.",
    method: "GET",
    path: "/booking/flight-orders/{flight-orderId}",
    operationId: "getFlightOrder",
    inputSchema: FlightOrderIdInput,
    handler: async (input: FlightOrderIdInput): Promise<FlightOrderResponse> => {
      const parsed = FlightOrderIdInput.parse(input);
      const client = new FlightOrderManagementClient(options);
      return client.getFlightOrder(parsed);
    },
  };
}

export function createCancelFlightOrderTool(
  options: ClientOptions = {}
): McpTool<FlightOrderIdInput, { cancelled: boolean; flightOrderId: string }> {
  return {
    name: "cancel_flight_order",
    description: "Cancel a given flight order. Returns a confirmation when the order has been deleted.",
    method: "DELETE",
    path: "/booking/flight-orders/{flight-orderId}",
    operationId: "cancelFlightOrder",
    inputSchema: FlightOrderIdInput,
    handler: async (input: FlightOrderIdInput): Promise<{ cancelled: boolean; flightOrderId: string }> => {
      const parsed = FlightOrderIdInput.parse(input);
      const client = new FlightOrderManagementClient(options);
      await client.cancelFlightOrder(parsed);
      return { cancelled: true, flightOrderId: parsed.flightOrderId };
    },
  };
}

export const MCP_TOOLS: readonly (
  | McpTool<FlightOrderIdInput, FlightOrderResponse>
  | McpTool<FlightOrderIdInput, { cancelled: boolean; flightOrderId: string }>
)[] = [createGetFlightOrderTool(), createCancelFlightOrderTool()];

export function findTool(
  name: string
):
  | McpTool<FlightOrderIdInput, FlightOrderResponse>
  | McpTool<FlightOrderIdInput, { cancelled: boolean; flightOrderId: string }>
  | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
