import { z } from "zod";
import {
  NetatmoClient,
  type ClientOptions,
  type NetatmoEnvelope,
  type NaThermProgram,
} from "./client.js";

const ProgramSchema = z
  .object({
    name: z.string().optional().describe("Name of the thermostat program."),
    program_id: z.string().optional().describe("Identifier of the thermostat program."),
    selected: z.boolean().optional().describe("Whether this program is the active one."),
    timetable: z
      .array(z.object({ id: z.number().optional(), m_offset: z.number().optional() }).strict())
      .optional()
      .describe("Weekly timetable entries (zone id and minute offset)."),
    zones: z
      .array(
        z
          .object({
            id: z.number().optional(),
            name: z.string().optional(),
            temp: z.number().optional(),
            type: z.number().optional(),
          })
          .strict()
      )
      .optional()
      .describe("Heating zones with their target temperature."),
  })
  .strict();

const MeasureScaleSchema = z
  .enum(["max", "30min", "1hour", "3hours", "1day", "1week", "1month"])
  .describe("Time interval between two measurements.");

const MeasureTypeSchema = z
  .enum([
    "Temperature",
    "CO2",
    "Humidity",
    "Pressure",
    "Noise",
    "Rain",
    "WindStrength",
    "WindAngle",
    "Guststrength",
    "GustAngle",
    "Sp_Temperature",
    "BoilerOn",
    "BoilerOff",
    "min_temp",
    "date_min_temp",
    "max_temp",
    "date_max_temp",
    "min_hum",
    "date_min_hum",
    "max_hum",
    "date_max_hum",
    "min_pressure",
    "date_min_pressure",
    "max_pressure",
    "date_max_pressure",
    "min_noise",
    "date_min_noise",
    "max_noise",
    "date_max_noise",
    "date_min_co2",
    "date_max_co2",
    "date_max_gust",
    "sum_rain",
    "sum_boiler_on",
    "sum_boiler_off",
  ])
  .describe("Measurement to request; the allowed set depends on the scale.");

export interface McpToolMeta {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface McpTool extends McpToolMeta {
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<unknown>;
}

function tool<TSchema extends z.ZodTypeAny>(
  meta: McpToolMeta & { readonly inputSchema: TSchema },
  call: (client: NetatmoClient, input: z.infer<TSchema>) => Promise<unknown>,
  options: ClientOptions = {}
): McpTool {
  return {
    ...meta,
    handler: async (input: unknown): Promise<unknown> => {
      const parsed = meta.inputSchema.parse(input) as z.infer<TSchema>;
      return call(new NetatmoClient(options), parsed);
    },
  };
}

const EmptySchema = z.object({}).strict();

export function createTools(options: ClientOptions = {}): McpTool[] {
  return [
    tool(
      {
        name: "add_webhook",
        description: "Links a webhook callback url to a user (Welcome cameras only).",
        method: "GET",
        path: "/addwebhook",
        operationId: "addwebhook",
        inputSchema: z
          .object({
            url: z.string().url().describe("Your webhook callback url."),
            appType: z.string().min(1).describe("Application type; use app_camera for Welcome."),
          })
          .strict(),
      },
      (client, input: { url: string; appType: string }) =>
        client.addwebhook({ url: input.url, appType: input.appType }),
      options
    ),
    tool(
      {
        name: "create_new_schedule",
        description: "Creates a new thermostat schedule stored in the backup list.",
        method: "POST",
        path: "/createnewschedule",
        operationId: "createnewschedule",
        inputSchema: z
          .object({
            deviceId: z.string().min(1).describe("The relay id."),
            moduleId: z.string().min(1).describe("The thermostat id."),
            program: ProgramSchema.describe("The thermostat program (zones and timetable)."),
          })
          .strict(),
      },
      (client, input: { deviceId: string; moduleId: string; program: NaThermProgram }) =>
        client.createnewschedule(input),
      options
    ),
    tool(
      {
        name: "device_list",
        description: "Lists the devices owned by the user and their modules.",
        method: "GET",
        path: "/devicelist",
        operationId: "devicelist",
        inputSchema: z
          .object({
            appType: z.enum(["app_thermostat", "app_station"]).optional().describe("Device type filter."),
            deviceId: z.string().optional().describe("Restrict the answer to a single device."),
            getFavorites: z.boolean().optional().describe("Return the user's favourite devices."),
          })
          .strict(),
      },
      (client, input: { appType?: "app_thermostat" | "app_station"; deviceId?: string; getFavorites?: boolean }) =>
        client.devicelist(input),
      options
    ),
    tool(
      {
        name: "drop_webhook",
        description: "Dissociates a webhook from a user.",
        method: "GET",
        path: "/dropwebhook",
        operationId: "dropwebhook",
        inputSchema: z
          .object({ appType: z.string().min(1).describe("For Welcome, use app_camera.") })
          .strict(),
      },
      (client, input: { appType: string }) => client.dropwebhook(input),
      options
    ),
    tool(
      {
        name: "get_camera_picture",
        description: "Returns the snapshot associated to an event, encoded as base64.",
        method: "GET",
        path: "/getcamerapicture",
        operationId: "getcamerapicture",
        inputSchema: z
          .object({
            imageId: z.string().min(1).describe("Id of the image, from a face or snapshot entry."),
            key: z.string().min(1).describe("Security key to access snapshots."),
          })
          .strict(),
      },
      (client, input: { imageId: string; key: string }) => client.getcamerapicture(input),
      options
    ),
    tool(
      {
        name: "get_events_until",
        description: "Returns the events of a home until a given event.",
        method: "GET",
        path: "/geteventsuntil",
        operationId: "geteventsuntil",
        inputSchema: z
          .object({
            homeId: z.string().min(1).describe("ID of the Home you're interested in."),
            eventId: z.string().min(1).describe("Retrieve all events until this one."),
          })
          .strict(),
      },
      (client, input: { homeId: string; eventId: string }) => client.geteventsuntil(input),
      options
    ),
    tool(
      {
        name: "get_home_coach_data",
        description: "Returns data from the user's Healthy Home Coach station.",
        method: "GET",
        path: "/gethomecoachsdata",
        operationId: "gethomecoachsdata",
        inputSchema: z
          .object({ deviceId: z.string().optional().describe("Id of the device to inspect.") })
          .strict(),
      },
      (client, input: { deviceId?: string }) => client.gethomecoachsdata(input),
      options
    ),
    tool(
      {
        name: "get_home_data",
        description: "Returns information about the user's homes and cameras.",
        method: "GET",
        path: "/gethomedata",
        operationId: "gethomedata",
        inputSchema: z
          .object({
            homeId: z.string().optional().describe("Look for events of a specific home."),
            size: z.number().int().optional().describe("Number of events to retrieve (default 30)."),
          })
          .strict(),
      },
      (client, input: { homeId?: string; size?: number }) => client.gethomedata(input),
      options
    ),
    tool(
      {
        name: "get_last_event_of",
        description: "Returns the most recent events of a home up to a person's latest event.",
        method: "GET",
        path: "/getlasteventof",
        operationId: "getlasteventof",
        inputSchema: z
          .object({
            homeId: z.string().min(1).describe("ID of the Home you're interested in."),
            personId: z.string().min(1).describe("Person whose most recent event bounds the result."),
            offset: z.number().int().optional().describe("Number of events to retrieve (default 30)."),
          })
          .strict(),
      },
      (client, input: { homeId: string; personId: string; offset?: number }) => client.getlasteventof(input),
      options
    ),
    tool(
      {
        name: "get_measure",
        description: "Returns the measurements of a device or one of its modules.",
        method: "GET",
        path: "/getmeasure",
        operationId: "getmeasure",
        inputSchema: z
          .object({
            deviceId: z.string().min(1).describe("Id of the device."),
            moduleId: z.string().optional().describe("Id of the module to measure instead of the device."),
            scale: MeasureScaleSchema,
            type: z.array(MeasureTypeSchema).min(1).describe("Measurements you are interested in."),
            dateBegin: z.number().int().optional().describe("Starting UTC timestamp."),
            dateEnd: z
              .union([z.number().int(), z.literal("last")])
              .optional()
              .describe("Ending UTC timestamp, or last for the latest measurement."),
            limit: z.number().int().max(1024).optional().describe("Maximum number of measurements (1024)."),
            optimize: z.boolean().optional().describe("Return regularly spaced series when true."),
            realTime: z.boolean().optional().describe("Do not offset aggregated timestamps by scale/2."),
          })
          .strict(),
      },
      (client, input: Parameters<NetatmoClient["getmeasure"]>[0]) => client.getmeasure(input),
      options
    ),
    tool(
      {
        name: "get_next_events",
        description: "Returns the events that occurred before a given event.",
        method: "GET",
        path: "/getnextevents",
        operationId: "getnextevents",
        inputSchema: z
          .object({
            homeId: z.string().min(1).describe("ID of the Home you're interested in."),
            eventId: z.string().min(1).describe("Retrieve events that occurred before this one."),
            size: z.number().int().optional().describe("Number of events to retrieve (default 30)."),
          })
          .strict(),
      },
      (client, input: { homeId: string; eventId: string; size?: number }) => client.getnextevents(input),
      options
    ),
    tool(
      {
        name: "get_public_data",
        description: "Retrieves publicly shared weather data from outdoor modules in a bounding box.",
        method: "GET",
        path: "/getpublicdata",
        operationId: "getpublicdata",
        inputSchema: z
          .object({
            latNe: z.number().int().describe("Latitude of the north east corner (-85..85)."),
            lonNe: z.number().int().describe("Longitude of the north east corner (-180..180)."),
            latSw: z.number().int().describe("Latitude of the south west corner (-85..85)."),
            lonSw: z.number().int().describe("Longitude of the south west corner (-180..180)."),
            requiredData: z
              .array(z.enum(["temperature", "humidity", "pressure", "wind", "rain"]))
              .optional()
              .describe("Only return stations measuring these values."),
            filter: z.boolean().optional().describe("Exclude stations with abnormal temperature."),
          })
          .strict(),
      },
      (client, input: Parameters<NetatmoClient["getpublicdata"]>[0]) => client.getpublicdata(input),
      options
    ),
    tool(
      {
        name: "get_stations_data",
        description: "Returns data from the user's Weather Stations.",
        method: "GET",
        path: "/getstationsdata",
        operationId: "getstationsdata",
        inputSchema: z
          .object({
            deviceId: z.string().optional().describe("Id of the device to inspect."),
            getFavorites: z.boolean().optional().describe("Include the user's favourite stations."),
          })
          .strict(),
      },
      (client, input: { deviceId?: string; getFavorites?: boolean }) => client.getstationsdata(input),
      options
    ),
    tool(
      {
        name: "get_thermostats_data",
        description: "Returns information about the user's thermostats and their last measurements.",
        method: "GET",
        path: "/getthermostatsdata",
        operationId: "getthermostatsdata",
        inputSchema: z
          .object({ deviceId: z.string().optional().describe("Id of the device to inspect.") })
          .strict(),
      },
      (client, input: { deviceId?: string }) => client.getthermostatsdata(input),
      options
    ),
    tool(
      {
        name: "get_therm_state",
        description: "Returns the last thermostat measurements, weekly schedule and manual setpoint.",
        method: "GET",
        path: "/getthermstate",
        operationId: "getthermstate",
        inputSchema: z
          .object({
            deviceId: z.string().min(1).describe("The relay id."),
            moduleId: z.string().min(1).describe("The thermostat id."),
          })
          .strict(),
      },
      (client, input: { deviceId: string; moduleId: string }) => client.getthermstate(input),
      options
    ),
    tool(
      {
        name: "get_user",
        description: "Returns information about the user: language, units and device list.",
        method: "GET",
        path: "/getuser",
        operationId: "getuser",
        inputSchema: EmptySchema,
      },
      (client) => client.getuser(),
      options
    ),
    tool(
      {
        name: "partner_devices",
        description: "Returns the device ids your partner application has access to.",
        method: "GET",
        path: "/partnerdevices",
        operationId: "partnerdevices",
        inputSchema: EmptySchema,
      },
      (client) => client.partnerdevices(),
      options
    ),
    tool(
      {
        name: "set_persons_away",
        description: "Sets a person as away, or the whole home as empty.",
        method: "POST",
        path: "/setpersonsaway",
        operationId: "setpersonsaway",
        inputSchema: z
          .object({
            homeId: z.string().min(1).describe("ID of the Home you're interested in."),
            personId: z
              .string()
              .optional()
              .describe("Set this person away; omit to mark the home as empty."),
          })
          .strict(),
      },
      (client, input: { homeId: string; personId?: string }) => client.setpersonsaway(input),
      options
    ),
    tool(
      {
        name: "set_persons_home",
        description: "Sets one or more persons as at home.",
        method: "POST",
        path: "/setpersonshome",
        operationId: "setpersonshome",
        inputSchema: z
          .object({
            homeId: z.string().min(1).describe("ID of the Home you're interested in."),
            personIds: z.string().min(1).describe("Comma separated list of person ids."),
          })
          .strict(),
      },
      (client, input: { homeId: string; personIds: string }) => client.setpersonshome(input),
      options
    ),
    tool(
      {
        name: "set_therm_point",
        description: "Changes the thermostat manual temperature setpoint.",
        method: "POST",
        path: "/setthermpoint",
        operationId: "setthermpoint",
        inputSchema: z
          .object({
            deviceId: z.string().min(1).describe("The relay id."),
            moduleId: z.string().min(1).describe("The thermostat id."),
            setpointMode: z
              .enum(["program", "away", "hg", "manual", "off", "max"])
              .describe("Chosen setpoint mode."),
            setpointEndtime: z.number().int().optional().describe("Expiry timestamp for manual or max."),
            setpointTemp: z.number().optional().describe("Target temperature in Celsius for manual mode."),
          })
          .strict(),
      },
      (client, input: Parameters<NetatmoClient["setthermpoint"]>[0]) => client.setthermpoint(input),
      options
    ),
    tool(
      {
        name: "switch_schedule",
        description: "Switches the thermostat schedule to another existing schedule.",
        method: "POST",
        path: "/switchschedule",
        operationId: "switchschedule",
        inputSchema: z
          .object({
            deviceId: z.string().min(1).describe("The relay id."),
            moduleId: z.string().min(1).describe("The thermostat id."),
            scheduleId: z.string().min(1).describe("The schedule id to activate."),
          })
          .strict(),
      },
      (client, input: { deviceId: string; moduleId: string; scheduleId: string }) =>
        client.switchschedule(input),
      options
    ),
    tool(
      {
        name: "sync_schedule",
        description: "Changes the thermostat weekly schedule.",
        method: "POST",
        path: "/syncschedule",
        operationId: "syncschedule",
        inputSchema: z
          .object({
            deviceId: z.string().min(1).describe("The relay id."),
            moduleId: z.string().min(1).describe("The thermostat id."),
            program: ProgramSchema.describe("The thermostat program (zones, timetable and name)."),
          })
          .strict(),
      },
      (client, input: { deviceId: string; moduleId: string; program: NaThermProgram }) =>
        client.syncschedule(input),
      options
    ),
  ];
}

export const MCP_TOOLS: readonly McpTool[] = createTools();

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}

export type { NetatmoEnvelope };
