import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type User,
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

/** Semantic MCP server exposing every operation of the SafetyLine API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-slmonitor.com-2.1-openapi";
const SERVER_VERSION = "2.1";

const companyId = z.string().min(1).describe("The company identifier");
const uniqueUserId = z.string().min(1).describe("The unique user id");

const deviceType = z
  .union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.literal(10), z.literal(11)])
  .optional()
  .describe("Optional, the device type performing the command (default 10 = HTTP API)");

const interval = z
  .number()
  .int()
  .min(0)
  .optional()
  .describe("The optional check-in interval in minutes");

const audioSchema = z
  .object({
    data: z.string().min(1).describe("The base64 encoded audio data"),
    container: z
      .union([
        z.literal(0),
        z.literal(1),
        z.literal(2),
        z.literal(3),
        z.literal(4),
        z.literal(5),
        z.literal(6),
        z.literal(7),
        z.literal(8),
      ])
      .describe("Audio container type (0=AIFF, 4=MP3, 5=M4A, 8=WAVE)"),
    encoding: z
      .union([
        z.literal(0),
        z.literal(1),
        z.literal(2),
        z.literal(3),
        z.literal(4),
        z.literal(5),
        z.literal(6),
        z.literal(7),
      ])
      .describe("Audio encoding format (0=A_LAW, 4=LPCM, 5=MP3, 7=U_LAW)"),
  })
  .strict();

const locationDataSchema = z
  .object({
    latitude: z.number().min(-90).max(90).describe("Latitude in degrees"),
    longitude: z.number().min(-180).max(180).describe("Longitude in degrees"),
    date: z.string().min(1).describe("ISO-8601 date-time of the measurement"),
    device: z
      .object({
        model: z.string().optional(),
        platform: z.string().optional(),
        battery: z
          .object({
            powerSource: z
              .union([z.literal(0), z.literal(1), z.literal(2), z.literal(3), z.literal(4)])
              .describe("0=Unknown, 1=Battery, 2=AC, 3=Usb, 4=Wireless"),
            batteryLevel: z.number().describe("Battery level between 0 and 1"),
          })
          .strict()
          .optional(),
      })
      .strict()
      .describe("The reporting device information"),
    address: z.string().optional(),
    altitude: z.number().min(-6371000).optional(),
    heading: z.number().min(0).max(360).optional(),
    horizontalAccuracy: z.number().min(0).optional(),
    speed: z.number().min(0).optional(),
    verticalAccuracy: z.number().min(0).optional(),
  })
  .strict();

const companySchema = z.object({ companyId }).strict();
const userSchema = z.object({ companyId, uniqueUserId }).strict();
const commandSchema = z.object({ companyId, uniqueUserId, interval, deviceType }).strict();
const commandAudioSchema = z
  .object({ companyId, uniqueUserId, audio: audioSchema, interval, deviceType })
  .strict();
const commandTextSchema = z
  .object({ companyId, uniqueUserId, text: z.string().describe("The text report"), interval, deviceType })
  .strict();
const itinerarySchema = z.object({ companyId, uniqueUserId, itinerary: z.string() }).strict();
const itineraryFileSchema = z
  .object({
    companyId,
    uniqueUserId,
    itinerary: z.string().describe("The itinerary file content"),
  })
  .strict();
const locationSchema = z
  .object({ companyId, uniqueUserId, data: locationDataSchema, deviceType })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : data === undefined ? "ok" : JSON.stringify(data);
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "api_get_user",
      description: "Get the authenticated user's profile from GET /api/v2.1/companies/{companyId}/me.",
      method: "GET",
      path: "/api/v2.1/companies/{companyId}/me",
      operationId: "Api_GetUser",
      inputSchema: companySchema,
      handler: (input) =>
        run(companySchema, input, (p): Promise<User> => client.getMe(p.companyId)),
    },
    {
      name: "api_get_users",
      description: "Get all user profiles of a company from GET /api/v2.1/companies/{companyId}/users.",
      method: "GET",
      path: "/api/v2.1/companies/{companyId}/users",
      operationId: "Api_GetUsers",
      inputSchema: companySchema,
      handler: (input) =>
        run(companySchema, input, (p): Promise<User[]> => client.getUsers(p.companyId)),
    },
    {
      name: "api_get_user_by_id",
      description: "Get one user's profile from GET /api/v2.1/companies/{companyId}/users/{uniqueUserId}.",
      method: "GET",
      path: "/api/v2.1/companies/{companyId}/users/{uniqueUserId}",
      operationId: "Api_GetUser2",
      inputSchema: userSchema,
      handler: (input) =>
        run(userSchema, input, (p): Promise<User> => client.getUser(p.companyId, p.uniqueUserId)),
    },
    {
      name: "api_check_in",
      description: "Check the worker in from POST .../checkin, optionally with a custom interval.",
      method: "POST",
      path: "/api/v2.1/companies/{companyId}/users/{uniqueUserId}/checkin",
      operationId: "Api_CheckIn",
      inputSchema: commandSchema,
      handler: (input) =>
        run(commandSchema, input, (p): Promise<User> =>
          client.checkIn(p.companyId, p.uniqueUserId, { interval: p.interval, deviceType: p.deviceType })
        ),
    },
    {
      name: "api_check_in_with_audio",
      description: "Check the worker in with an audio attachment from POST .../checkin-audio.",
      method: "POST",
      path: "/api/v2.1/companies/{companyId}/users/{uniqueUserId}/checkin-audio",
      operationId: "Api_CheckInWithAudio",
      inputSchema: commandAudioSchema,
      handler: (input) =>
        run(commandAudioSchema, input, (p): Promise<User> =>
          client.checkInWithAudio(p.companyId, p.uniqueUserId, p.audio, {
            interval: p.interval,
            deviceType: p.deviceType,
          })
        ),
    },
    {
      name: "api_check_in_with_text",
      description: "Check the worker in with a text report from POST .../checkin-text.",
      method: "POST",
      path: "/api/v2.1/companies/{companyId}/users/{uniqueUserId}/checkin-text",
      operationId: "Api_CheckInWithText",
      inputSchema: commandTextSchema,
      handler: (input) =>
        run(commandTextSchema, input, (p): Promise<User> =>
          client.checkInWithText(p.companyId, p.uniqueUserId, p.text, {
            interval: p.interval,
            deviceType: p.deviceType,
          })
        ),
    },
    {
      name: "api_emergency",
      description: "Declare an emergency for the worker from POST .../emergency.",
      method: "POST",
      path: "/api/v2.1/companies/{companyId}/users/{uniqueUserId}/emergency",
      operationId: "Api_Emergency",
      inputSchema: commandSchema,
      handler: (input) =>
        run(commandSchema, input, (p): Promise<User> =>
          client.emergency(p.companyId, p.uniqueUserId, { interval: p.interval, deviceType: p.deviceType })
        ),
    },
    {
      name: "api_emergency_with_audio",
      description: "Declare an emergency with an audio attachment from POST .../emergency-audio.",
      method: "POST",
      path: "/api/v2.1/companies/{companyId}/users/{uniqueUserId}/emergency-audio",
      operationId: "Api_EmergencyWithAudio",
      inputSchema: commandAudioSchema,
      handler: (input) =>
        run(commandAudioSchema, input, (p): Promise<User> =>
          client.emergencyWithAudio(p.companyId, p.uniqueUserId, p.audio, {
            interval: p.interval,
            deviceType: p.deviceType,
          })
        ),
    },
    {
      name: "api_emergency_with_text",
      description: "Declare an emergency with a text report from POST .../emergency-text.",
      method: "POST",
      path: "/api/v2.1/companies/{companyId}/users/{uniqueUserId}/emergency-text",
      operationId: "Api_EmergencyWithText",
      inputSchema: commandTextSchema,
      handler: (input) =>
        run(commandTextSchema, input, (p): Promise<User> =>
          client.emergencyWithText(p.companyId, p.uniqueUserId, p.text, {
            interval: p.interval,
            deviceType: p.deviceType,
          })
        ),
    },
    {
      name: "api_end",
      description: "End monitoring for the worker from POST .../end.",
      method: "POST",
      path: "/api/v2.1/companies/{companyId}/users/{uniqueUserId}/end",
      operationId: "Api_End",
      inputSchema: commandSchema,
      handler: (input) =>
        run(commandSchema, input, (p): Promise<User> =>
          client.end(p.companyId, p.uniqueUserId, { interval: p.interval, deviceType: p.deviceType })
        ),
    },
    {
      name: "api_end_with_audio",
      description: "End monitoring with an audio attachment from POST .../end-audio.",
      method: "POST",
      path: "/api/v2.1/companies/{companyId}/users/{uniqueUserId}/end-audio",
      operationId: "Api_EndWithAudio",
      inputSchema: commandAudioSchema,
      handler: (input) =>
        run(commandAudioSchema, input, (p): Promise<User> =>
          client.endWithAudio(p.companyId, p.uniqueUserId, p.audio, {
            interval: p.interval,
            deviceType: p.deviceType,
          })
        ),
    },
    {
      name: "api_end_with_text",
      description: "End monitoring with a text report from POST .../end-text.",
      method: "POST",
      path: "/api/v2.1/companies/{companyId}/users/{uniqueUserId}/end-text",
      operationId: "Api_EndWithText",
      inputSchema: commandTextSchema,
      handler: (input) =>
        run(commandTextSchema, input, (p): Promise<User> =>
          client.endWithText(p.companyId, p.uniqueUserId, p.text, {
            interval: p.interval,
            deviceType: p.deviceType,
          })
        ),
    },
    {
      name: "api_update_itinerary",
      description: "Update the worker's itinerary text from PUT .../itinerary.",
      method: "PUT",
      path: "/api/v2.1/companies/{companyId}/users/{uniqueUserId}/itinerary",
      operationId: "Api_UpdateItinerary",
      inputSchema: itinerarySchema,
      handler: (input) =>
        run(itinerarySchema, input, (p): Promise<User> =>
          client.updateItinerary(p.companyId, p.uniqueUserId, p.itinerary)
        ),
    },
    {
      name: "api_update_itinerary_file",
      description: "Update the worker's itinerary from a text file upload at PUT .../itinerary-file.",
      method: "PUT",
      path: "/api/v2.1/companies/{companyId}/users/{uniqueUserId}/itinerary-file",
      operationId: "Api_UpdateItineraryFile",
      inputSchema: itineraryFileSchema,
      handler: (input) =>
        run(itineraryFileSchema, input, (p): Promise<User> =>
          client.updateItineraryFile(
            p.companyId,
            p.uniqueUserId,
            new Blob([p.itinerary], { type: "text/plain" })
          )
        ),
    },
    {
      name: "api_report_location",
      description: "Add a location to the worker's event history at POST .../location.",
      method: "POST",
      path: "/api/v2.1/companies/{companyId}/users/{uniqueUserId}/location",
      operationId: "Api_ReportLocation",
      inputSchema: locationSchema,
      handler: (input) =>
        run(locationSchema, input, (p): Promise<User> =>
          client.reportLocation(p.companyId, p.uniqueUserId, p.data, { deviceType: p.deviceType })
        ),
    },
    {
      name: "api_report_text",
      description: "Send a text message to the worker's event history at POST .../text.",
      method: "POST",
      path: "/api/v2.1/companies/{companyId}/users/{uniqueUserId}/text",
      operationId: "Api_ReportText",
      inputSchema: commandTextSchema,
      handler: (input) =>
        run(commandTextSchema, input, async (p): Promise<string> => {
          await client.reportText(p.companyId, p.uniqueUserId, p.text, {
            interval: p.interval,
            deviceType: p.deviceType,
          });
          return "ok";
        }),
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
