import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CancellationRequestBody,
  type JsonResponse,
  type NewRideBody,
  type RatingRequestBody,
  type SandboxDriverAvailabilityBody,
  type SandboxPrimetimeBody,
  type SandboxRideStatusBody,
  type SandboxRideTypeBody,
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

/** Semantic MCP server exposing every operation of the Lyft API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-lyft.com-1.0.0-swagger";
const SERVER_VERSION = "1.0.0";

const rideTypeSchema = z.enum([
  "lyft",
  "lyft_line",
  "lyft_plus",
  "lyft_premier",
  "lyft_lux",
  "lyft_luxsuv",
]);

const rideStatusSchema = z.enum([
  "pending",
  "accepted",
  "arrived",
  "pickedUp",
  "droppedOff",
  "canceled",
  "scheduled",
  "unknown",
]);

const latLngShape = {
  lat: z.number().describe("Latitude of the location"),
  lng: z.number().describe("Longitude of the location"),
};

const locationSchema = z
  .object({
    lat: z.number().describe("Latitude component of the location"),
    lng: z.number().describe("Longitude component of the location"),
    address: z.string().optional().describe("Human readable address at/near the location"),
  })
  .strict();

const costSchema = z
  .object({
    startLat: z.number().describe("Latitude of the starting location"),
    startLng: z.number().describe("Longitude of the starting location"),
    endLat: z.number().optional().describe("Latitude of the ending location"),
    endLng: z.number().optional().describe("Longitude of the ending location"),
    rideType: rideTypeSchema.optional().describe("ID of a ride type"),
  })
  .strict();

const driversSchema = z.object(latLngShape).strict();

const etaSchema = z
  .object({
    ...latLngShape,
    destinationLat: z.number().optional().describe("Latitude of destination location"),
    destinationLng: z.number().optional().describe("Longitude of destination location"),
    rideType: rideTypeSchema.optional().describe("ID of a ride type"),
  })
  .strict();

const emptySchema = z.object({}).strict();

const ridesSchema = z
  .object({
    startTime: z.string().describe("Restrict to rides starting after this date-time"),
    endTime: z.string().optional().describe("Restrict to rides starting before this date-time"),
    limit: z.number().int().min(1).max(50).optional().describe("Maximum number of rides to return"),
  })
  .strict();

const newRideSchema = z
  .object({
    ride_type: rideTypeSchema.describe("ID of the ride type to request"),
    origin: locationSchema.describe("The requested location for passenger pickup"),
    destination: locationSchema
      .optional()
      .describe("The requested location for passenger drop off"),
    cost_token: z
      .string()
      .optional()
      .describe("Token accepting current Prime Time / fixed price charges"),
    primetime_confirmation_token: z
      .string()
      .optional()
      .describe("Deprecated Prime Time confirmation token"),
  })
  .strict();

const rideIdSchema = z.object({ id: z.string().min(1).describe("The ID of the ride") }).strict();

const cancelRideSchema = z
  .object({
    id: z.string().min(1).describe("The ID of the ride"),
    cancelConfirmationToken: z
      .string()
      .optional()
      .describe("Token affirming the user accepts the cancellation fee"),
  })
  .strict();

const destinationSchema = z
  .object({
    id: z.string().min(1).describe("The ID of the ride"),
    destination: locationSchema.describe(
      "The coordinates and optional address of the destination"
    ),
  })
  .strict();

const ratingSchema = z
  .object({
    id: z.string().min(1).describe("The ID of the ride"),
    rating: z
      .number()
      .int()
      .min(1)
      .max(5)
      .describe("The passenger's rating of this ride from 1 to 5"),
    feedback: z.string().optional().describe("The passenger's written feedback about this ride"),
    tip: z
      .object({
        amount: z.number().int().min(0).describe("Tip amount in cents"),
        currency: z.string().describe("Currency of the tip, e.g. USD"),
      })
      .strict()
      .optional()
      .describe("Tip amount in minor units and tip currency"),
  })
  .strict();

const primetimeSchema = z
  .object({
    ...latLngShape,
    primetime_percentage: z
      .string()
      .describe("The Prime Time to apply as a string, e.g. '25%'"),
  })
  .strict();

const sandboxRideStatusSchema = z
  .object({
    id: z.string().min(1).describe("The ID of the ride"),
    status: rideStatusSchema.describe("Status to propagate the ride into"),
  })
  .strict();

const sandboxRideTypeSchema = z
  .object({
    ...latLngShape,
    ride_types: z.array(rideTypeSchema).min(1).describe("Ride types to preset in the region"),
  })
  .strict();

const sandboxAvailabilitySchema = z
  .object({
    ride_type: rideTypeSchema.describe("Ride type whose driver availability is preset"),
    ...latLngShape,
    driver_availability: z.boolean().describe("The availability of drivers in the region"),
  })
  .strict();

function textResult(data: JsonResponse | undefined): McpToolResult {
  const text = data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<JsonResponse | undefined>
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
      name: "get_cost",
      description: "Estimate the cost of taking a Lyft between two points (GET /cost).",
      method: "GET",
      path: "/cost",
      operationId: "GetCost",
      inputSchema: costSchema,
      handler: (input) =>
        run(costSchema, input, (parsed) =>
          client.getCost({
            startLat: parsed.startLat,
            startLng: parsed.startLng,
            endLat: parsed.endLat,
            endLng: parsed.endLng,
            rideType: parsed.rideType,
          })
        ),
    },
    {
      name: "get_drivers",
      description:
        "List nearby drivers' latitude and longitude at a given location (GET /drivers).",
      method: "GET",
      path: "/drivers",
      operationId: "GetDrivers",
      inputSchema: driversSchema,
      handler: (input) =>
        run(driversSchema, input, (parsed) =>
          client.getDrivers({ lat: parsed.lat, lng: parsed.lng })
        ),
    },
    {
      name: "get_eta",
      description: "Pickup ETA estimates by ride type for a location (GET /eta).",
      method: "GET",
      path: "/eta",
      operationId: "GetETA",
      inputSchema: etaSchema,
      handler: (input) =>
        run(etaSchema, input, (parsed) =>
          client.getEta({
            lat: parsed.lat,
            lng: parsed.lng,
            destinationLat: parsed.destinationLat,
            destinationLng: parsed.destinationLng,
            rideType: parsed.rideType,
          })
        ),
    },
    {
      name: "get_profile",
      description: "Return the authenticated user's general info (GET /profile).",
      method: "GET",
      path: "/profile",
      operationId: "GetProfile",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.getProfile()),
    },
    {
      name: "get_rides",
      description: "List past and current rides for the passenger (GET /rides).",
      method: "GET",
      path: "/rides",
      operationId: "GetRides",
      inputSchema: ridesSchema,
      handler: (input) =>
        run(ridesSchema, input, (parsed) =>
          client.getRides({
            startTime: parsed.startTime,
            endTime: parsed.endTime,
            limit: parsed.limit,
          })
        ),
    },
    {
      name: "new_ride",
      description: "Request a Lyft to pick the passenger up at the given location (POST /rides).",
      method: "POST",
      path: "/rides",
      operationId: "NewRide",
      inputSchema: newRideSchema,
      handler: (input) =>
        run(newRideSchema, input, (parsed) =>
          client.newRide({
            ride_type: parsed.ride_type,
            origin: parsed.origin,
            destination: parsed.destination,
            cost_token: parsed.cost_token,
            primetime_confirmation_token: parsed.primetime_confirmation_token,
          } satisfies NewRideBody)
        ),
    },
    {
      name: "get_ride",
      description:
        "Get the detail of a ride by ID, including driver, vehicle and price (GET /rides/{id}).",
      method: "GET",
      path: "/rides/{id}",
      operationId: "GetRide",
      inputSchema: rideIdSchema,
      handler: (input) => run(rideIdSchema, input, (parsed) => client.getRide(parsed.id)),
    },
    {
      name: "cancel_ride",
      description: "Cancel an ongoing requested ride by ID (POST /rides/{id}/cancel).",
      method: "POST",
      path: "/rides/{id}/cancel",
      operationId: "CancelRide",
      inputSchema: cancelRideSchema,
      handler: (input) =>
        run(cancelRideSchema, input, (parsed) =>
          client.cancelRide(parsed.id, {
            cancel_confirmation_token: parsed.cancelConfirmationToken,
          } satisfies CancellationRequestBody)
        ),
    },
    {
      name: "set_ride_destination",
      description: "Add or update the destination of an active ride (PUT /rides/{id}/destination).",
      method: "PUT",
      path: "/rides/{id}/destination",
      operationId: "SetRideDestination",
      inputSchema: destinationSchema,
      handler: (input) =>
        run(destinationSchema, input, (parsed) =>
          client.setRideDestination(parsed.id, parsed.destination)
        ),
    },
    {
      name: "set_ride_rating",
      description:
        "Rate a completed ride with optional feedback and tip (PUT /rides/{id}/rating).",
      method: "PUT",
      path: "/rides/{id}/rating",
      operationId: "SetRideRating",
      inputSchema: ratingSchema,
      handler: (input) =>
        run(ratingSchema, input, (parsed) =>
          client.setRideRating(parsed.id, {
            rating: parsed.rating,
            feedback: parsed.feedback,
            tip: parsed.tip,
          } satisfies RatingRequestBody)
        ),
    },
    {
      name: "get_ride_receipt",
      description: "Get the receipt information of a processed ride (GET /rides/{id}/receipt).",
      method: "GET",
      path: "/rides/{id}/receipt",
      operationId: "GetRideReceipt",
      inputSchema: rideIdSchema,
      handler: (input) => run(rideIdSchema, input, (parsed) => client.getRideReceipt(parsed.id)),
    },
    {
      name: "get_ride_types",
      description: "List the kinds of Lyft rides requestable at a location (GET /ridetypes).",
      method: "GET",
      path: "/ridetypes",
      operationId: "GetRideTypes",
      inputSchema: etaSchema,
      handler: (input) =>
        run(etaSchema, input, (parsed) =>
          client.getRideTypes({ lat: parsed.lat, lng: parsed.lng, rideType: parsed.rideType })
        ),
    },
    {
      name: "set_prime_time",
      description:
        "Preset a Prime Time percentage around a location in sandbox (PUT /sandbox/primetime).",
      method: "PUT",
      path: "/sandbox/primetime",
      operationId: "SetPrimeTime",
      inputSchema: primetimeSchema,
      handler: (input) =>
        run(primetimeSchema, input, (parsed) =>
          client.setPrimeTime({
            lat: parsed.lat,
            lng: parsed.lng,
            primetime_percentage: parsed.primetime_percentage,
          } satisfies SandboxPrimetimeBody)
        ),
    },
    {
      name: "set_ride_status",
      description: "Propagate a sandbox ride through a ride status (PUT /sandbox/rides/{id}).",
      method: "PUT",
      path: "/sandbox/rides/{id}",
      operationId: "SetRideStatus",
      inputSchema: sandboxRideStatusSchema,
      handler: (input) =>
        run(sandboxRideStatusSchema, input, (parsed) =>
          client.setRideStatus(parsed.id, {
            status: parsed.status,
          } satisfies SandboxRideStatusBody)
        ),
    },
    {
      name: "set_ride_types",
      description:
        "Preset the ride types available around a location in sandbox (PUT /sandbox/ridetypes).",
      method: "PUT",
      path: "/sandbox/ridetypes",
      operationId: "SetRideTypes",
      inputSchema: sandboxRideTypeSchema,
      handler: (input) =>
        run(sandboxRideTypeSchema, input, (parsed) =>
          client.setRideTypes({
            lat: parsed.lat,
            lng: parsed.lng,
            ride_types: parsed.ride_types,
          } satisfies SandboxRideTypeBody)
        ),
    },
    {
      name: "set_ride_type_availability",
      description:
        "Set driver availability for a ride type around a location in sandbox (PUT /sandbox/ridetypes/{ride_type}).",
      method: "PUT",
      path: "/sandbox/ridetypes/{ride_type}",
      operationId: "SetRideTypeAvailability",
      inputSchema: sandboxAvailabilitySchema,
      handler: (input) =>
        run(sandboxAvailabilitySchema, input, (parsed) =>
          client.setRideTypeAvailability(parsed.ride_type, {
            lat: parsed.lat,
            lng: parsed.lng,
            driver_availability: parsed.driver_availability,
          } satisfies SandboxDriverAvailabilityBody)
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
