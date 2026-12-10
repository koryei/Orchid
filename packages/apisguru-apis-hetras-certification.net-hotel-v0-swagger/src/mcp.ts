import { z } from "zod";
import { CODE_TYPES } from "./code-types";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type CodeFullEntry,
  type CodeType,
  type CodesListResponse,
  type ExtendedRateplanEntry,
  type Hotel,
  type Json,
  type RateResponse,
  type RateplansListResponse,
  type RatesResponse,
  type Room,
  type RoomListResponse,
  type RoomType,
  type TotalCountResponse,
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

/** Semantic MCP server exposing every operation of the hetras Hotel API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-hetras-certification.net-hotel-v0-swagger";
const SERVER_VERSION = "0.0.1";

const hotelId = z.number().int().describe("The hotel id the operation applies to");
const rateplanCode = z.string().min(1).describe("The rateplan code");
const businessDay = z.string().min(1).describe("The business day (ISO-8601 date-time)");
const fromDay = z.string().min(1).describe("First business day of the time period");
const toDay = z.string().min(1).describe("Last business day of the time period");
const roomNumber = z.string().min(1).describe("The room number");

const pagingSchema = {
  skip: z.number().int().optional().describe("Amount of items to skip"),
  top: z.number().int().optional().describe("Amount of items to select"),
  inlinecount: z.enum(["None", "AllPages"]).optional().describe("Return the total number of items"),
};

const rateplanFilterSchema = {
  sellingStatus: z.enum(["Active", "Inactive", "All"]).optional().describe("Which rateplans to return"),
  commissionable: z.boolean().optional().describe("Return only commissionable rateplans"),
  group: z.string().optional().describe("Rateplan group code"),
  baseRateplan: z.string().optional().describe("Base rateplan code"),
  channelGroup: z.string().optional().describe("Distribution channel group code"),
  channelCode: z.string().optional().describe("Distribution channel code"),
  marketCodes: z.array(z.string()).optional().describe("Market codes to match"),
  roomTypes: z.array(z.string()).optional().describe("Room type codes sold by the rateplan"),
  includedServices: z.array(z.string()).optional().describe("Included service codes"),
};

const roomFilterSchema = {
  occupancy: z.enum(["Occupied", "Vacant"]).optional().describe("Frontdesk occupancy status"),
  conditions: z
    .array(z.enum(["CleanNotInspected", "Clean", "Dirty"]))
    .optional()
    .describe("Room condition statuses"),
  maintenances: z
    .array(z.enum(["NotSet", "None", "OutOfInventory", "OutOfOrder", "OutOfService"]))
    .optional()
    .describe("Maintenance statuses"),
  roomTypes: z.array(z.string()).optional().describe("Room type codes"),
  amenities: z.array(z.string()).optional().describe("Amenity codes the room must have"),
  views: z.array(z.string()).optional().describe("View codes"),
  locations: z.array(z.string()).optional().describe("Location codes"),
};

const jsonPatchOperation = z
  .object({
    op: z.string().optional().describe("Patch operation, e.g. replace"),
    path: z.string().optional().describe("JSON pointer to the target property"),
    value: z.unknown().optional().describe("New value for the target property"),
    from: z.string().optional().describe("Source pointer for move/copy operations"),
  })
  .strict();

const jsonPatchDocument = z.array(jsonPatchOperation).min(1).describe("A set of JSON Patch operations");

const emptySchema = z.object({}).strict();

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
  const hotelsSchema = emptySchema;
  const hotelSchema = z.object({ hotelId }).strict();
  const codesSchema = z
    .object({
      hotelId,
      code: z.string().optional().describe("Return only codes matching this code value"),
      type: z.enum(CODE_TYPES).optional().describe("Return only codes of this type"),
    })
    .strict();
  const codeSchema = z.object({ hotelId, id: z.string().min(1).describe("The code identifier") }).strict();
  const rateplansSchema = z.object({ hotelId, ...rateplanFilterSchema, ...pagingSchema }).strict();
  const rateplansCountSchema = z.object({ hotelId, ...rateplanFilterSchema }).strict();
  const ratesBatchSchema = z
    .object({
      hotelId,
      body: z
        .array(
          z
            .object({
              rateplan: z.string().min(1).describe("Base rateplan code to update"),
              from: fromDay,
              to: toDay,
              base_price: z.number().describe("Price for the default room type and single occupancy"),
            })
            .strict()
        )
        .min(1)
        .describe("Rate updates to apply"),
    })
    .strict();
  const rateplanSchema = z.object({ hotelId, rateplanCode }).strict();
  const ratesSchema = z
    .object({
      hotelId,
      rateplanCode,
      from: fromDay,
      to: toDay,
      expand: z.enum(["RoomTypeSupplements"]).optional().describe("Expand the room type supplements"),
      ...pagingSchema,
    })
    .strict();
  const ratesPatchSchema = z
    .object({ hotelId, rateplanCode, from: fromDay, to: toDay, body: jsonPatchDocument })
    .strict();
  const ratesCountSchema = z.object({ hotelId, rateplanCode, from: fromDay, to: toDay }).strict();
  const rateSchema = z.object({ hotelId, rateplanCode, businessDay }).strict();
  const ratePatchSchema = z.object({ hotelId, rateplanCode, businessDay, body: jsonPatchDocument }).strict();
  const roomTypesSchema = z.object({ hotelId }).strict();
  const roomTypeSchema = z.object({ hotelId, code: z.string().min(1).describe("The room type code") }).strict();
  const roomsSchema = z.object({ hotelId, ...roomFilterSchema, ...pagingSchema }).strict();
  const roomsCountSchema = z.object({ hotelId, ...roomFilterSchema }).strict();
  const availableRoomsSchema = z
    .object({
      hotelId,
      from: fromDay,
      to: toDay,
      adults: z.string().optional().describe("Number of adults the room must house"),
      includeOutOfService: z.boolean().optional().describe("Include rooms set OutOfService"),
      ...roomFilterSchema,
      ...pagingSchema,
    })
    .strict();
  const roomSchema = z.object({ hotelId, roomNumber }).strict();
  const roomPatchSchema = z.object({ hotelId, roomNumber, body: jsonPatchDocument }).strict();
  const yieldableSchema = z
    .object({
      hotelId,
      rateplanCode,
      body: z
        .array(
          z
            .object({
              room_type: z.string().min(1).describe("Room type code"),
              number_of_persons: z.number().int().describe("Persons the rate price applies to"),
              rate_value: z.number().describe("Rate amount"),
              date: z.string().optional().describe("Business day of the rate"),
            })
            .strict()
        )
        .min(1)
        .describe("Yieldable rate prices to create or update"),
    })
    .strict();

  return [
    {
      name: "hotels_get_hotels",
      description: "Load the details of all hotels the application has access to (GET /api/hotel/v0/hotels).",
      method: "GET",
      path: "/api/hotel/v0/hotels",
      operationId: "Hotels_GetHotels",
      inputSchema: hotelsSchema,
      handler: (input) => run(hotelsSchema, input, async (): Promise<Hotel[]> => client.getHotels()),
    },
    {
      name: "hotels_get_hotel",
      description: "Load the details of a single hotel by id (GET /api/hotel/v0/hotels/{hotelId}).",
      method: "GET",
      path: "/api/hotel/v0/hotels/{hotelId}",
      operationId: "Hotels_GetHotel",
      inputSchema: hotelSchema,
      handler: (input) => run(hotelSchema, input, async (parsed): Promise<Hotel> => client.getHotel(parsed)),
    },
    {
      name: "codes_get_codes",
      description: "List the codes of a hotel, filtered by code value or code type (GET /hotels/{hotelId}/codes).",
      method: "GET",
      path: "/api/hotel/v0/hotels/{hotelId}/codes",
      operationId: "Codes_GetCodes",
      inputSchema: codesSchema,
      handler: (input) =>
        run(codesSchema, input, async (parsed): Promise<CodesListResponse> =>
          client.getCodes({ hotelId: parsed.hotelId, code: parsed.code, type: parsed.type as CodeType | undefined })
        ),
    },
    {
      name: "codes_get_code",
      description: "Read the details of one code of a hotel (GET /hotels/{hotelId}/codes/{id}).",
      method: "GET",
      path: "/api/hotel/v0/hotels/{hotelId}/codes/{id}",
      operationId: "Codes_GetCode",
      inputSchema: codeSchema,
      handler: (input) =>
        run(codeSchema, input, async (parsed): Promise<CodeFullEntry> => client.getCode(parsed)),
    },
    {
      name: "rateplans_get_rateplans",
      description: "List rateplans of a hotel matching the filter criteria (GET /hotels/{hotelId}/rateplans).",
      method: "GET",
      path: "/api/hotel/v0/hotels/{hotelId}/rateplans",
      operationId: "RatePlans_GetRateplans",
      inputSchema: rateplansSchema,
      handler: (input) =>
        run(rateplansSchema, input, async (parsed): Promise<RateplansListResponse> =>
          client.getRateplans(parsed)
        ),
    },
    {
      name: "rateplans_get_rateplans_count",
      description:
        "Count the rateplans of a hotel matching the filter criteria (GET /hotels/{hotelId}/rateplans/$count).",
      method: "GET",
      path: "/api/hotel/v0/hotels/{hotelId}/rateplans/$count",
      operationId: "RatePlans_GetRateplansCount",
      inputSchema: rateplansCountSchema,
      handler: (input) =>
        run(rateplansCountSchema, input, async (parsed): Promise<TotalCountResponse> =>
          client.getRateplansCount(parsed)
        ),
    },
    {
      name: "rateplans_batch_update_rates",
      description: "Update base prices for a list of rateplans over a period (PUT /rateplans/batch/$rates).",
      method: "PUT",
      path: "/api/hotel/v0/hotels/{hotelId}/rateplans/batch/$rates",
      operationId: "RatePlans_BatchUpdateRates",
      inputSchema: ratesBatchSchema,
      handler: (input) =>
        run(ratesBatchSchema, input, async (parsed): Promise<Json> => client.batchUpdateRates(parsed)),
    },
    {
      name: "rateplans_get_rateplan",
      description: "Read the details of one rateplan of a hotel (GET /hotels/{hotelId}/rateplans/{rateplanCode}).",
      method: "GET",
      path: "/api/hotel/v0/hotels/{hotelId}/rateplans/{rateplanCode}",
      operationId: "RatePlans_GetRateplan",
      inputSchema: rateplanSchema,
      handler: (input) =>
        run(rateplanSchema, input, async (parsed): Promise<ExtendedRateplanEntry> =>
          client.getRateplan(parsed)
        ),
    },
    {
      name: "rateplans_get_rates",
      description: "Read daily rates of a rateplan for a time period (GET /rateplans/{rateplanCode}/rates).",
      method: "GET",
      path: "/api/hotel/v0/hotels/{hotelId}/rateplans/{rateplanCode}/rates",
      operationId: "RatePlans_GetRates",
      inputSchema: ratesSchema,
      handler: (input) =>
        run(ratesSchema, input, async (parsed): Promise<RatesResponse> => client.getRates(parsed)),
    },
    {
      name: "rateplans_patch_rates",
      description: "Partially update daily rates of a rateplan (PATCH /rateplans/{rateplanCode}/rates).",
      method: "PATCH",
      path: "/api/hotel/v0/hotels/{hotelId}/rateplans/{rateplanCode}/rates",
      operationId: "RatePlans_PatchRates",
      inputSchema: ratesPatchSchema,
      handler: (input) =>
        run(ratesPatchSchema, input, async (parsed): Promise<Json> => client.patchRates(parsed)),
    },
    {
      name: "rateplans_get_rates_count",
      description:
        "Count daily rates of a rateplan for a time period (GET /rateplans/{rateplanCode}/rates/$count).",
      method: "GET",
      path: "/api/hotel/v0/hotels/{hotelId}/rateplans/{rateplanCode}/rates/$count",
      operationId: "RatePlans_GetRatesCount",
      inputSchema: ratesCountSchema,
      handler: (input) =>
        run(ratesCountSchema, input, async (parsed): Promise<TotalCountResponse> =>
          client.getRatesCount(parsed)
        ),
    },
    {
      name: "rateplans_get_rate",
      description: "Read the daily rate of a rateplan for one business day (GET /rates/{businessDay}).",
      method: "GET",
      path: "/api/hotel/v0/hotels/{hotelId}/rateplans/{rateplanCode}/rates/{businessDay}",
      operationId: "RatePlans_GetRate",
      inputSchema: rateSchema,
      handler: (input) =>
        run(rateSchema, input, async (parsed): Promise<RateResponse> => client.getRate(parsed)),
    },
    {
      name: "rateplans_patch_rate",
      description: "Partially update the daily rate of one business day (PATCH /rates/{businessDay}).",
      method: "PATCH",
      path: "/api/hotel/v0/hotels/{hotelId}/rateplans/{rateplanCode}/rates/{businessDay}",
      operationId: "RatePlans_PatchRate",
      inputSchema: ratePatchSchema,
      handler: (input) =>
        run(ratePatchSchema, input, async (parsed): Promise<Json> => client.patchRate(parsed)),
    },
    {
      name: "room_types_get_room_types",
      description: "List all room types of a hotel (GET /hotels/{hotelId}/room_types).",
      method: "GET",
      path: "/api/hotel/v0/hotels/{hotelId}/room_types",
      operationId: "RoomTypes_GetRoomTypes",
      inputSchema: roomTypesSchema,
      handler: (input) =>
        run(roomTypesSchema, input, async (parsed): Promise<RoomType[]> => client.getRoomTypes(parsed)),
    },
    {
      name: "room_types_get_room_type",
      description: "Read the details of one room type (GET /hotels/{hotelId}/room_types/{code}).",
      method: "GET",
      path: "/api/hotel/v0/hotels/{hotelId}/room_types/{code}",
      operationId: "RoomTypes_GetRoomType",
      inputSchema: roomTypeSchema,
      handler: (input) =>
        run(roomTypeSchema, input, async (parsed): Promise<RoomType> => client.getRoomType(parsed)),
    },
    {
      name: "rooms_get_rooms",
      description: "List rooms of a hotel matching the filter criteria (GET /hotels/{hotelId}/rooms).",
      method: "GET",
      path: "/api/hotel/v0/hotels/{hotelId}/rooms",
      operationId: "Rooms_GetRooms",
      inputSchema: roomsSchema,
      handler: (input) =>
        run(roomsSchema, input, async (parsed): Promise<RoomListResponse> => client.getRooms(parsed)),
    },
    {
      name: "rooms_get_rooms_count",
      description: "Count rooms of a hotel matching the filter criteria (GET /hotels/{hotelId}/rooms/$count).",
      method: "GET",
      path: "/api/hotel/v0/hotels/{hotelId}/rooms/$count",
      operationId: "Rooms_GetRoomsCount",
      inputSchema: roomsCountSchema,
      handler: (input) =>
        run(roomsCountSchema, input, async (parsed): Promise<TotalCountResponse> => client.getRoomsCount(parsed)),
    },
    {
      name: "rooms_get_available_rooms",
      description: "List rooms available in a time period (GET /hotels/{hotelId}/rooms/available).",
      method: "GET",
      path: "/api/hotel/v0/hotels/{hotelId}/rooms/available",
      operationId: "Rooms_GetAvailableRooms",
      inputSchema: availableRoomsSchema,
      handler: (input) =>
        run(availableRoomsSchema, input, async (parsed): Promise<RoomListResponse> =>
          client.getAvailableRooms(parsed)
        ),
    },
    {
      name: "rooms_get_room",
      description: "Read the details of one room (GET /hotels/{hotelId}/rooms/{roomNumber}).",
      method: "GET",
      path: "/api/hotel/v0/hotels/{hotelId}/rooms/{roomNumber}",
      operationId: "Rooms_GetRoom",
      inputSchema: roomSchema,
      handler: (input) => run(roomSchema, input, async (parsed): Promise<Room> => client.getRoom(parsed)),
    },
    {
      name: "rooms_patch_room",
      description: "Partially update a room's condition and occupancy (PATCH /rooms/{roomNumber}).",
      method: "PATCH",
      path: "/api/hotel/v0/hotels/{hotelId}/rooms/{roomNumber}",
      operationId: "Rooms_PatchRoom",
      inputSchema: roomPatchSchema,
      handler: (input) =>
        run(roomPatchSchema, input, async (parsed): Promise<Json> => client.patchRoom(parsed)),
    },
    {
      name: "yieldable_rates_save_prices",
      description:
        "Save yieldable rate prices for an existing yieldable rateplan (PUT /yieldable_rateplans/{rateplanCode}/$rates).",
      method: "PUT",
      path: "/api/hotel/v0/hotels/{hotelId}/yieldable_rateplans/{rateplanCode}/$rates",
      operationId: "YieldableRates_SavePrices",
      inputSchema: yieldableSchema,
      handler: (input) =>
        run(yieldableSchema, input, async (parsed): Promise<Json> => client.saveYieldableRates(parsed)),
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
