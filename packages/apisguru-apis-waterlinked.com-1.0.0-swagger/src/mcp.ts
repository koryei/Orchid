import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Underwater GPS API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-waterlinked.com-1.0.0-swagger";
const SERVER_VERSION = "0.0.1";

const idSchema = z
  .number()
  .int()
  .min(0)
  .describe("Numeric resource identifier used in the URL path");

const noInput = z.object({}).strict();
const idInput = z.object({ id: idSchema }).strict();

function bodyInput<S extends z.ZodTypeAny>(schema: S): z.ZodObject<{ body: S }, "strict"> {
  return z.object({ body: schema }).strict();
}

function idBodyInput<S extends z.ZodTypeAny>(
  schema: S
): z.ZodObject<{ id: z.ZodNumber; body: S }, "strict"> {
  return z.object({ id: idSchema, body: schema }).strict();
}

const providerSchema = z.enum(["onboard", "static", "external"]);
const locatorTypeSchema = z.enum(["d1", "a1", "s2", "p2", "u1"]);

const antennaConfigBody = z
  .object({
    x: z.number().min(-100).max(100).describe("X position relative to master electronics (m)"),
    y: z.number().min(-100).max(100).describe("Y position relative to master electronics (m)"),
    depth: z.number().min(0.1).max(10).describe("Depth relative to surface (m)"),
    antenna_rotation: z
      .number()
      .int()
      .min(0)
      .max(360)
      .describe("Antenna rotation relative to the forward arrow (degrees)"),
  })
  .strict();

const configurationBody = z
  .object({
    channel: z.number().int().min(0).max(6000).describe("Channel to use"),
    locator_type: locatorTypeSchema.describe("Locator type in use"),
    gps: providerSchema.describe("GPS provider setting"),
    compass: providerSchema.describe("Compass provider setting"),
    static_lat: z.number().min(-90).max(90).describe("Latitude used in static mode"),
    static_lon: z.number().min(-180).max(180).describe("Longitude used in static mode"),
    static_orientation: z.number().min(0).max(359).describe("Compass reading in static mode"),
    antenna_enabled: z.boolean().optional().describe("Enable use of the antenna"),
    environment: z.enum(["reflective", "openwater"]).optional().describe("Deprecated environment"),
    external_pps_enabled: z.boolean().optional().describe("Enable external PPS input"),
    imu_vehicle_enabled: z.boolean().optional().describe("Deprecated vehicle IMU input"),
    range_max_x: z.number().min(0).max(100).optional(),
    range_max_y: z.number().min(0).max(100).optional(),
    range_max_z: z.number().min(0).max(100).optional(),
    range_min_x: z.number().min(-100).max(0).optional(),
    range_min_y: z.number().min(-100).max(0).optional(),
    search_direction: z.number().min(0).max(360).optional(),
    search_radius: z.number().min(1).max(300).optional(),
    search_sector: z.number().min(1).max(360).optional(),
    speed_of_sound: z.number().int().min(1000).max(2000).optional(),
  })
  .strict();

const ipConfigBody = z
  .object({
    address: z.string().min(1).describe("IP address to use"),
    gateway: z.string().min(1).describe("Gateway to use"),
    prefix: z.number().int().min(1).max(31).describe("Network prefix length"),
    dns: z.string().min(1).describe("DNS server to use"),
    dhcp: z.boolean().describe("Whether DHCP is enabled"),
  })
  .strict();

const receiverBody = z
  .object({
    id: z.number().int().describe("Unique receiver identifier"),
    x: z.number().describe("X position relative to master electronics (m)"),
    y: z.number().describe("Y position relative to master electronics (m)"),
    z: z.number().describe("Z position relative to master electronics (m)"),
  })
  .strict();

const wifiConfigBody = z
  .object({
    ssid: z.string().describe("SSID used in client mode"),
    password: z.string().describe("Password used in client mode"),
    mode: z.enum(["ap", "client"]).describe("WiFi mode"),
  })
  .strict();

const depthBody = z
  .object({
    depth: z.number().min(0).max(500).describe("Current depth (m)"),
    temp: z.number().min(-10).max(60).describe("Current water temperature (C)"),
  })
  .strict();

const vehicleImuBody = z
  .object({
    pitch: z.number().min(-90).max(90).describe("Vehicle pitch (degrees)"),
    roll: z.number().min(-180).max(180).describe("Vehicle roll (degrees)"),
    yaw: z.number().min(-180).max(180).describe("Vehicle yaw (degrees)"),
    x: z.number().min(-20).max(20).describe("Acceleration on the x axis"),
    y: z.number().min(-20).max(20).describe("Acceleration on the y axis"),
    z: z.number().min(-20).max(20).describe("Acceleration on the z axis"),
  })
  .strict();

const masterBody = z
  .object({
    lat: z.number().min(-90).max(90).describe("Current latitude"),
    lon: z.number().min(-180).max(180).describe("Current longitude"),
    orientation: z.number().min(0).max(359.999).describe("Compass heading (degrees)"),
    cog: z.number().min(-1).max(359.999).optional().describe("Course over ground"),
    fix_quality: z.number().min(0).optional().describe("GPS fix quality"),
    hdop: z.number().min(-1).optional().describe("Horizontal dilution of precision"),
    numsats: z.number().min(-1).optional().describe("Number of satellites"),
    sog: z.number().min(-1).optional().describe("Speed over ground (km/h)"),
  })
  .strict();

const orientationBody = z
  .object({
    orientation: z
      .number()
      .min(-1)
      .max(359.999)
      .describe("Compass heading in degrees, -1 when unset"),
  })
  .strict();

const setNorthBody = z
  .object({
    heading: z.number().min(0).max(360).describe("Current heading"),
  })
  .strict();

const calibrateImuBody = z
  .object({
    action: z.enum(["start", "abort"]).describe("IMU calibration action"),
  })
  .strict();

const poiBody = z
  .object({
    name: z.string().min(1).describe("Name of the POI"),
    lat: z.number().min(-90).max(90).describe("Latitude of the POI"),
    lng: z.number().min(-180).max(180).describe("Longitude of the POI"),
    depth: z.number().describe("Depth of the POI"),
    icon: z.string().min(1).describe("Icon of the POI"),
    visible: z.boolean().describe("Visibility of the POI"),
    id: z.number().int().optional().describe("Unique POI id"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text =
    data === undefined ? "ok" : typeof data === "string" ? data : JSON.stringify(data);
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

async function run<S extends z.ZodTypeAny>(
  schema: S,
  input: unknown,
  execute: (parsed: z.infer<S>) => Promise<unknown>
): Promise<McpToolResult> {
  let parsed: z.infer<S>;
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

interface ToolDef<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: S;
  readonly execute: (client: OrchidClient, input: z.infer<S>) => Promise<unknown>;
}

function defineTool<S extends z.ZodTypeAny>(client: OrchidClient, def: ToolDef<S>): McpTool<S> {
  return {
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.inputSchema,
    handler: (input) => run(def.inputSchema, input, (parsed) => def.execute(client, parsed)),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool(client, {
      name: "get_api_version",
      description: "List the API versions supported by the Underwater GPS (GET /api/).",
      method: "GET",
      path: "/api/",
      operationId: "about#ApiVersion",
      inputSchema: noInput,
      execute: async (sdk) => sdk.getApiVersion(),
    }),
    defineTool(client, {
      name: "get_about",
      description: "Get about information: firmware version, product name and hardware ids.",
      method: "GET",
      path: "/api/v1/about",
      operationId: "about#Get",
      inputSchema: noInput,
      execute: async (sdk) => sdk.getAbout(),
    }),
    defineTool(client, {
      name: "factory_reset",
      description: "Reset all settings on the master electronics (POST /api/v1/about/factoryreset).",
      method: "POST",
      path: "/api/v1/about/factoryreset",
      operationId: "about#FactoryReset",
      inputSchema: noInput,
      execute: async (sdk) => sdk.factoryReset(),
    }),
    defineTool(client, {
      name: "flash_led",
      description: "Flash LED1 on the master electronics (GET /api/v1/about/led).",
      method: "GET",
      path: "/api/v1/about/led",
      operationId: "about#LED",
      inputSchema: noInput,
      execute: async (sdk) => sdk.flashLed(),
    }),
    defineTool(client, {
      name: "get_status",
      description: "Get the current IMU, GPS and battery status.",
      method: "GET",
      path: "/api/v1/about/status",
      operationId: "about#Status",
      inputSchema: noInput,
      execute: async (sdk) => sdk.getStatus(),
    }),
    defineTool(client, {
      name: "get_temperature",
      description: "Get board and water temperature.",
      method: "GET",
      path: "/api/v1/about/temperature",
      operationId: "about#Temperature",
      inputSchema: noInput,
      execute: async (sdk) => sdk.getTemperature(),
    }),
    defineTool(client, {
      name: "get_antenna_config",
      description: "Get the antenna geometry configuration.",
      method: "GET",
      path: "/api/v1/config/antenna",
      operationId: "config#GetAntennaConfig",
      inputSchema: noInput,
      execute: async (sdk) => sdk.getAntennaConfig(),
    }),
    defineTool(client, {
      name: "modify_antenna_config",
      description: "Modify the antenna geometry configuration.",
      method: "PUT",
      path: "/api/v1/config/antenna",
      operationId: "config#ModifyAntennaConfig",
      inputSchema: bodyInput(antennaConfigBody),
      execute: async (sdk, input) => sdk.modifyAntennaConfig(input.body),
    }),
    defineTool(client, {
      name: "get_config",
      description: "Get the generic system configuration.",
      method: "GET",
      path: "/api/v1/config/generic",
      operationId: "config#Get",
      inputSchema: noInput,
      execute: async (sdk) => sdk.getConfig(),
    }),
    defineTool(client, {
      name: "modify_config",
      description: "Modify the generic system configuration.",
      method: "PUT",
      path: "/api/v1/config/generic",
      operationId: "config#Modify",
      inputSchema: bodyInput(configurationBody),
      execute: async (sdk, input) => sdk.modifyConfig(input.body),
    }),
    defineTool(client, {
      name: "get_ip_config",
      description: "Get the IP network configuration.",
      method: "GET",
      path: "/api/v1/config/ip",
      operationId: "config#GetIP",
      inputSchema: noInput,
      execute: async (sdk) => sdk.getIpConfig(),
    }),
    defineTool(client, {
      name: "modify_ip_config",
      description: "Modify the IP network configuration.",
      method: "PUT",
      path: "/api/v1/config/ip",
      operationId: "config#ModifyIP",
      inputSchema: bodyInput(ipConfigBody),
      execute: async (sdk, input) => sdk.modifyIpConfig(input.body),
    }),
    defineTool(client, {
      name: "list_receivers",
      description: "Reload current receiver settings and return them.",
      method: "GET",
      path: "/api/v1/config/receivers/",
      operationId: "config#ListReceiver",
      inputSchema: noInput,
      execute: async (sdk) => sdk.listReceivers(),
    }),
    defineTool(client, {
      name: "show_receiver",
      description: "Get the receiver configuration for one receiver id.",
      method: "GET",
      path: "/api/v1/config/receivers/{ID}",
      operationId: "config#ShowReceiver",
      inputSchema: idInput,
      execute: async (sdk, input) => sdk.showReceiver(input.id),
    }),
    defineTool(client, {
      name: "modify_receiver",
      description: "Modify a receiver configuration; applies on the next generic modify call.",
      method: "PUT",
      path: "/api/v1/config/receivers/{ID}",
      operationId: "config#ModifyReceiver",
      inputSchema: idBodyInput(receiverBody),
      execute: async (sdk, input) => sdk.modifyReceiver(input.id, input.body),
    }),
    defineTool(client, {
      name: "get_wifi_config",
      description: "Get the WiFi configuration.",
      method: "GET",
      path: "/api/v1/config/wifi",
      operationId: "config#GetWIFI",
      inputSchema: noInput,
      execute: async (sdk) => sdk.getWifiConfig(),
    }),
    defineTool(client, {
      name: "modify_wifi_config",
      description: "Modify the WiFi configuration.",
      method: "PUT",
      path: "/api/v1/config/wifi",
      operationId: "config#ModifyWIFI",
      inputSchema: bodyInput(wifiConfigBody),
      execute: async (sdk, input) => sdk.modifyWifiConfig(input.body),
    }),
    defineTool(client, {
      name: "set_depth",
      description: "Set depth and water temperature from an external source.",
      method: "PUT",
      path: "/api/v1/external/depth",
      operationId: "external#SetDepth",
      inputSchema: bodyInput(depthBody),
      execute: async (sdk, input) => sdk.setDepth(input.body),
    }),
    defineTool(client, {
      name: "get_vehicle_imu",
      description: "Get the vehicle rotation and acceleration previously set (deprecated).",
      method: "GET",
      path: "/api/v1/external/imu",
      operationId: "external#GetVehicleIMU",
      inputSchema: noInput,
      execute: async (sdk) => sdk.getVehicleImu(),
    }),
    defineTool(client, {
      name: "set_vehicle_imu",
      description: "Set vehicle rotation and acceleration used to improve positioning (deprecated).",
      method: "PUT",
      path: "/api/v1/external/imu",
      operationId: "external#SetVehicleIMU",
      inputSchema: bodyInput(vehicleImuBody),
      execute: async (sdk, input) => sdk.setVehicleImu(input.body),
    }),
    defineTool(client, {
      name: "set_master",
      description: "Set the global master position from an external GPS source.",
      method: "PUT",
      path: "/api/v1/external/master",
      operationId: "external#SetMaster",
      inputSchema: bodyInput(masterBody),
      execute: async (sdk, input) => sdk.setMaster(input.body),
    }),
    defineTool(client, {
      name: "get_orientation",
      description: "Get the orientation of the vehicle, ROV or locator.",
      method: "GET",
      path: "/api/v1/external/orientation",
      operationId: "external#GetOrientation",
      inputSchema: noInput,
      execute: async (sdk) => sdk.getOrientation(),
    }),
    defineTool(client, {
      name: "set_orientation",
      description: "Set the compass heading of the vehicle, ROV or locator for visualization.",
      method: "PUT",
      path: "/api/v1/external/orientation",
      operationId: "external#SetOrientation",
      inputSchema: bodyInput(orientationBody),
      execute: async (sdk, input) => sdk.setOrientation(input.body),
    }),
    defineTool(client, {
      name: "get_imu",
      description: "Get IMU status, calibration progress and orientation.",
      method: "GET",
      path: "/api/v1/imu/calibrate",
      operationId: "imu#Get",
      inputSchema: noInput,
      execute: async (sdk) => sdk.getImu(),
    }),
    defineTool(client, {
      name: "calibrate_imu",
      description: "Start or abort IMU calibration (deprecated).",
      method: "POST",
      path: "/api/v1/imu/calibrate",
      operationId: "imu#Calibrate",
      inputSchema: bodyInput(calibrateImuBody),
      execute: async (sdk, input) => sdk.calibrateImu(input.body),
    }),
    defineTool(client, {
      name: "reset_gyros",
      description: "Reset the IMU gyroscopes.",
      method: "POST",
      path: "/api/v1/imu/resetgyros",
      operationId: "imu#ResetGyro",
      inputSchema: noInput,
      execute: async (sdk) => sdk.resetGyros(),
    }),
    defineTool(client, {
      name: "set_north",
      description: "Set the north point of the IMU using the current heading.",
      method: "POST",
      path: "/api/v1/imu/setnorth",
      operationId: "imu#SetNorth",
      inputSchema: bodyInput(setNorthBody),
      execute: async (sdk, input) => sdk.setNorth(input.body),
    }),
    defineTool(client, {
      name: "list_poi",
      description: "List all points of interest.",
      method: "GET",
      path: "/api/v1/poi/",
      operationId: "poi#List",
      inputSchema: noInput,
      execute: async (sdk) => sdk.listPoi(),
    }),
    defineTool(client, {
      name: "create_poi",
      description: "Create a new point of interest.",
      method: "POST",
      path: "/api/v1/poi/",
      operationId: "poi#Create",
      inputSchema: bodyInput(poiBody),
      execute: async (sdk, input) => sdk.createPoi(input.body),
    }),
    defineTool(client, {
      name: "delete_poi",
      description: "Delete a point of interest by id.",
      method: "DELETE",
      path: "/api/v1/poi/{ID}",
      operationId: "poi#Delete",
      inputSchema: idInput,
      execute: async (sdk, input) => sdk.deletePoi(input.id),
    }),
    defineTool(client, {
      name: "show_poi",
      description: "Get a single point of interest by id.",
      method: "GET",
      path: "/api/v1/poi/{ID}",
      operationId: "poi#Show",
      inputSchema: idInput,
      execute: async (sdk, input) => sdk.showPoi(input.id),
    }),
    defineTool(client, {
      name: "update_poi",
      description: "Update a point of interest by id.",
      method: "PATCH",
      path: "/api/v1/poi/{ID}",
      operationId: "poi#Update",
      inputSchema: idBodyInput(poiBody),
      execute: async (sdk, input) => sdk.updatePoi(input.id, input.body),
    }),
    defineTool(client, {
      name: "get_acoustic_filtered",
      description: "Get the Kalman filtered acoustic position relative to the master acoustics.",
      method: "GET",
      path: "/api/v1/position/acoustic/filtered",
      operationId: "position#AcousticFiltered",
      inputSchema: noInput,
      execute: async (sdk) => sdk.getAcousticFiltered(),
    }),
    defineTool(client, {
      name: "get_acoustic_raw",
      description: "Get the unfiltered acoustic position relative to the master acoustics.",
      method: "GET",
      path: "/api/v1/position/acoustic/raw",
      operationId: "position#AcousticRaw",
      inputSchema: noInput,
      execute: async (sdk) => sdk.getAcousticRaw(),
    }),
    defineTool(client, {
      name: "get_position",
      description: "Get the current global position of the locator.",
      method: "GET",
      path: "/api/v1/position/global",
      operationId: "position#Get",
      inputSchema: noInput,
      execute: async (sdk) => sdk.getPosition(),
    }),
    defineTool(client, {
      name: "get_master_position",
      description: "Get the current global position of the master electronics.",
      method: "GET",
      path: "/api/v1/position/master",
      operationId: "position#GetMaster",
      inputSchema: noInput,
      execute: async (sdk) => sdk.getMasterPosition(),
    }),
    defineTool(client, {
      name: "get_status_report",
      description: "Get the list of status reports from all status groups.",
      method: "GET",
      path: "/api/v1/status_report/",
      operationId: "status_report#Get",
      inputSchema: noInput,
      execute: async (sdk) => sdk.getStatusReport(),
    }),
    defineTool(client, {
      name: "get_warnings",
      description: "Get the current list of warning messages (deprecated).",
      method: "GET",
      path: "/api/v1/warnings/",
      operationId: "warnings#Get",
      inputSchema: noInput,
      execute: async (sdk) => sdk.getWarnings(),
    }),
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
