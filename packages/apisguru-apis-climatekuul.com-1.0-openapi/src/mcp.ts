import { z } from "zod";
import { FootprintClient, type ApiResult, type ClientOptions } from "./client.js";

/** A semantic MCP tool: strict input schema plus an executable handler. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<ApiResult>;
}

interface ToolConfig<T extends object> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  schema: z.ZodType<T>;
  call: (client: FootprintClient, input: T) => Promise<ApiResult>;
}

function defineTool<T extends object>(config: ToolConfig<T>, options: ClientOptions): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.schema,
    handler: async (input: unknown): Promise<ApiResult> => {
      const parsed = config.schema.parse(input);
      const client = new FootprintClient(options);
      return config.call(client, parsed);
    },
  };
}

const apiKeyL1 = z.string().min(1).describe("Client Api Key issued by climateKuul.");
const apiKeyL2 = z.string().min(1).describe("Integration partner Api Key issued by climateKuul.");
const transactionId = z
  .string()
  .min(1)
  .describe("Transaction identifier returned by the pricing endpoint.");

function yesNo(label: string): z.ZodEnum<["y", "n"]> {
  return z.enum(["y", "n"]).describe(`${label}: y to confirm, n to decline.`);
}

const carbonOffsetSchema = z
  .object({
    transaction_id: transactionId,
    carbonOffset: yesNo("Confirm carbon offset"),
    contactEmail: z.string().min(1).optional().describe("Contact email address."),
    contactFirstName: z.string().min(1).optional().describe("Contact first name."),
    contactLastName: z.string().min(1).optional().describe("Contact last name."),
  })
  .strict();

const paymentSchema = z
  .object({
    transaction_id: transactionId,
    confirmPayment: yesNo("Confirm payment"),
    paymentID: z.number().int().describe("Payment identifier."),
    apiKey_l1: apiKeyL1,
    apiKey_l2: apiKeyL2,
  })
  .strict();

const plantingSchema = z
  .object({
    transaction_id: transactionId,
    confirmPlanting: yesNo("Confirm planting"),
    apiKey_l1: apiKeyL1,
    apiKey_l2: apiKeyL2,
  })
  .strict();

const transactionSchema = z
  .object({
    transaction_id: transactionId,
    confirmTransaction: yesNo("Confirm payment of transaction"),
  })
  .strict();

const latitude = (label: string): z.ZodNumber =>
  z.number().min(-90).max(90).describe(`${label} latitude, -90 <= x <= 90.`);
const longitude = (label: string): z.ZodNumber =>
  z.number().min(-180).max(180).describe(`${label} longitude, -180 <= x <= 180.`);

const airtravelCoordinatesSchema = z
  .object({
    number_of_passengers: z.number().int().min(1).describe("Number of passengers."),
    travel_class: z
      .string()
      .min(1)
      .describe("Travel class: First Class, Economy, Business or Premium Economy."),
    travel_mode: z.string().min(1).describe("Travel mode: one way or round trip."),
    origin_airport_latitude: latitude("Origin airport"),
    origin_airport_longitude: longitude("Origin airport"),
    destination_airport_latitude: latitude("Destination airport"),
    destination_airport_longitude: longitude("Destination airport"),
    apiKey_l1: apiKeyL1,
    apiKey_l2: apiKeyL2,
  })
  .strict();

const legSchema = z
  .object({
    origin_airport_code: z.string().min(1).describe("Origin airport IATA code."),
    destination_airport_code: z.string().min(1).describe("Destination airport IATA code."),
    travel_class: z.string().min(1).describe("Travel class for this leg."),
  })
  .strict();

const airtravelMultilegSchema = z
  .object({
    travel_mode: z.string().min(1).describe("Travel mode, for example multileg."),
    legs_count: z.string().min(1).describe("Number of legs in the itinerary."),
    leg1: legSchema,
    leg2: legSchema,
    leg3: legSchema,
    number_of_passengers: z.string().min(1).describe("Number of passengers."),
    apiKey_l1: apiKeyL1,
    apiKey_l2: apiKeyL2,
    contactFirstName: z.string().min(1).describe("Contact first name."),
    contactLastName: z.string().min(1).describe("Contact last name."),
    contactEmail: z.string().min(1).describe("Contact email address."),
  })
  .strict();

const ecommerceDeliverySchema = z
  .object({
    waybill_type: z.string().min(1).describe("Waybill type: air only, road only or air and road."),
    origin_latitude: latitude("Origin"),
    origin_longitude: longitude("Origin"),
    destination_latitude: latitude("Destination"),
    destination_longitude: longitude("Destination"),
    volumetric_weight: z.number().nonnegative().describe("Volumetric weight of the shipment."),
    apiKey_l1: apiKeyL1,
    apiKey_l2: apiKeyL2,
    origin_airport_code: z.string().min(1).optional().describe("Origin airport IATA code."),
    destination_airport_code: z
      .string()
      .min(1)
      .optional()
      .describe("Destination airport IATA code."),
  })
  .strict();

const requestApiKeySchema = z
  .object({
    userFirstName: z.string().min(1).describe("User first name."),
    userLastName: z.string().min(1).describe("User last name."),
    email: z.string().min(1).describe("User email address."),
    password: z.number().int().describe("User password."),
    apiKey_l1: apiKeyL1,
    apiKey_l2: apiKeyL2,
  })
  .strict();

const roadDistanceSchema = z
  .object({
    travel_distance: z.number().int().nonnegative().describe("Travel distance in kilometres."),
    vehicle_type: z
      .string()
      .min(1)
      .describe("Vehicle type: personal car, light truck or heavy-duty truck."),
    trip_start: z.number().int().describe("Trip start timestamp in epoch time."),
    trip_end: z.number().int().describe("Trip end timestamp in epoch time."),
    apiKey_l1: apiKeyL1,
    apiKey_l2: apiKeyL2,
    vehicle_make: z.string().min(1).optional().describe("Vehicle make, required for personal car."),
    vehicle_year: z
      .number()
      .int()
      .optional()
      .describe("Vehicle year, required for personal car."),
  })
  .strict();

const urbanDeliverySchema = z
  .object({
    vehicle_type: z
      .string()
      .min(1)
      .describe("Vehicle type: private car, motorcycle, cargo van or zero-emission."),
    origin_latitude: latitude("Origin"),
    origin_longitude: longitude("Origin"),
    destination_latitude: latitude("Destination"),
    destination_longitude: longitude("Destination"),
    item_count: z.number().int().min(1).max(100).describe("Number of items delivered."),
    apiKey_l1: apiKeyL1,
    apiKey_l2: apiKeyL2,
  })
  .strict();

/** Build every MCP tool bound to the given client options. */
export function createTools(options: ClientOptions = {}): McpTool[] {
  const tool = <T extends object>(config: ToolConfig<T>): McpTool => defineTool(config, options);
  const confirm = (
    prefix: string,
    pathBase: string,
    call: {
      carbonOffset: (client: FootprintClient, body: object) => Promise<ApiResult>;
      payment: (client: FootprintClient, body: object) => Promise<ApiResult>;
      planting: (client: FootprintClient, body: object) => Promise<ApiResult>;
      transaction: (client: FootprintClient, body: object) => Promise<ApiResult>;
    },
    operationIds: { carbonOffset: string; payment: string; planting: string; transaction: string },
  ): McpTool[] => [
    tool({
      name: `${prefix}_confirm_carbon_offset`,
      description: `Confirm the carbon offset purchase for a ${prefix.replace(/_/g, " ")} transaction.`,
      method: "PATCH",
      path: `${pathBase}/confirmCarbonOffset`,
      operationId: operationIds.carbonOffset,
      schema: carbonOffsetSchema,
      call: call.carbonOffset,
    }),
    tool({
      name: `${prefix}_confirm_payment`,
      description: `Confirm payment for a ${prefix.replace(/_/g, " ")} transaction.`,
      method: "PATCH",
      path: `${pathBase}/confirmPayment`,
      operationId: operationIds.payment,
      schema: paymentSchema,
      call: call.payment,
    }),
    tool({
      name: `${prefix}_confirm_planting`,
      description: `Confirm tree planting for a ${prefix.replace(/_/g, " ")} transaction.`,
      method: "PATCH",
      path: `${pathBase}/confirmPlanting`,
      operationId: operationIds.planting,
      schema: plantingSchema,
      call: call.planting,
    }),
    tool({
      name: `${prefix}_confirm_transaction`,
      description: `Confirm the final state of a ${prefix.replace(/_/g, " ")} transaction.`,
      method: "PATCH",
      path: `${pathBase}/confirmTransaction`,
      operationId: operationIds.transaction,
      schema: transactionSchema,
      call: call.transaction,
    }),
  ];

  return [
    tool({
      name: "airtravel_coordinates",
      description:
        "Price the carbon footprint of a flight between two airport coordinates for a passenger count and travel class.",
      method: "POST",
      path: "/airtravelCoordinates",
      operationId: "airtravelCoordinates",
      schema: airtravelCoordinatesSchema,
      call: (client, input) => client.airtravelCoordinates(input),
    }),
    ...confirm(
      "airtravel_coordinates",
      "/airtravelCoordinates",
      {
        carbonOffset: (client, body) => client.airtravelCoordinatesConfirmCarbonOffset(body),
        payment: (client, body) => client.airtravelCoordinatesConfirmPayment(body),
        planting: (client, body) => client.airtravelCoordinatesConfirmPlanting(body),
        transaction: (client, body) => client.airtravelCoordinatesConfirmTransaction(body),
      },
      {
        carbonOffset: "confirmCarbonOffset4",
        payment: "confirmPayment4",
        planting: "confirmsPlanting4",
        transaction: "confirmPaymentOfTransaction4",
      },
    ),
    tool({
      name: "airtravel_multileg",
      description:
        "Price the carbon footprint of a multi-leg flight itinerary described as up to three airport-code legs.",
      method: "POST",
      path: "/airtravelMultileg",
      operationId: "airtravelMultileg",
      schema: airtravelMultilegSchema,
      call: (client, input) => client.airtravelMultileg(input),
    }),
    ...confirm(
      "airtravel_multileg",
      "/airtravelMultileg",
      {
        carbonOffset: (client, body) => client.airtravelMultilegConfirmCarbonOffset(body),
        payment: (client, body) => client.airtravelMultilegConfirmPayment(body),
        planting: (client, body) => client.airtravelMultilegConfirmPlanting(body),
        transaction: (client, body) => client.airtravelMultilegConfirmTransaction(body),
      },
      {
        carbonOffset: "confirmCarbonOffset3",
        payment: "confirmPayment3",
        planting: "confirmsPlanting3",
        transaction: "confirmPaymentOfTransaction3",
      },
    ),
    tool({
      name: "ecommerce_delivery",
      description:
        "Price the carbon footprint of an e-commerce shipment between two coordinates by waybill type and volumetric weight.",
      method: "POST",
      path: "/ecommerceDelivery",
      operationId: "ecommerceDelivery",
      schema: ecommerceDeliverySchema,
      call: (client, input) => client.ecommerceDelivery(input),
    }),
    ...confirm(
      "ecommerce_delivery",
      "/ecommerceDelivery",
      {
        carbonOffset: (client, body) => client.ecommerceDeliveryConfirmCarbonOffset(body),
        payment: (client, body) => client.ecommerceDeliveryConfirmPayment(body),
        planting: (client, body) => client.ecommerceDeliveryConfirmPlanting(body),
        transaction: (client, body) => client.ecommerceDeliveryConfirmTransaction(body),
      },
      {
        carbonOffset: "confirmCarbonOffset1",
        payment: "confirmPayment1",
        planting: "confirmsPlanting2",
        transaction: "confirmPaymentOfTransaction1",
      },
    ),
    tool({
      name: "request_api_key",
      description: "Request a climateKuul Api Key for a registered user and integration partner.",
      method: "POST",
      path: "/requestApiKey",
      operationId: "requestApiKey",
      schema: requestApiKeySchema,
      call: (client, input) => client.requestApiKey(input),
    }),
    tool({
      name: "road_distance",
      description:
        "Price the carbon footprint of a road trip for a vehicle type over a travel distance and time window.",
      method: "POST",
      path: "/roadDistance",
      operationId: "roadDistance",
      schema: roadDistanceSchema,
      call: (client, input) => client.roadDistance(input),
    }),
    ...confirm(
      "road_distance",
      "/roadDistance",
      {
        carbonOffset: (client, body) => client.roadDistanceConfirmCarbonOffset(body),
        payment: (client, body) => client.roadDistanceConfirmPayment(body),
        planting: (client, body) => client.roadDistanceConfirmPlanting(body),
        transaction: (client, body) => client.roadDistanceConfirmTransaction(body),
      },
      {
        carbonOffset: "confirmCarbonOffset5",
        payment: "confirmPayment5",
        planting: "confirmsPlanting5",
        transaction: "confirmPaymentOfTransaction5",
      },
    ),
    tool({
      name: "urban_delivery",
      description:
        "Price the carbon footprint of an urban delivery between two coordinates for a vehicle type and item count.",
      method: "POST",
      path: "/urbanDelivery",
      operationId: "urbanDelivery",
      schema: urbanDeliverySchema,
      call: (client, input) => client.urbanDelivery(input),
    }),
    ...confirm(
      "urban_delivery",
      "/urbanDelivery",
      {
        carbonOffset: (client, body) => client.urbanDeliveryConfirmCarbonOffset(body),
        payment: (client, body) => client.urbanDeliveryConfirmPayment(body),
        planting: (client, body) => client.urbanDeliveryConfirmPlanting(body),
        transaction: (client, body) => client.urbanDeliveryConfirmTransaction(body),
      },
      {
        carbonOffset: "confirmCarbonOffset",
        payment: "confirmPayment",
        planting: "confirmsPlanting",
        transaction: "confirmPaymentOfTransaction",
      },
    ),
  ];
}

export const MCP_TOOLS: readonly McpTool[] = createTools();

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
