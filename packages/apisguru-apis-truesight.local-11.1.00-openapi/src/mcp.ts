import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DeviceSummary,
  type EnergyBasis,
  type GroupConfiguration,
  type JsonObject,
  type ReinitializeActionConfiguration,
  type ResultPage,
  type RollPeriod,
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

/** Semantic MCP server exposing every operation of the TrueSight REST API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-truesight.local-11.1.00-openapi";
const SERVER_VERSION = "0.0.1";

const deviceId = z.number().int().describe("The ID of the device");
const pageFields = {
  page: z.string().optional().describe("The page number to retrieve (first page is 0)"),
  limit: z.number().int().optional().describe("The maximum number of entries per page"),
  direction: z.enum(["asc", "desc"]).optional().describe("The sorting order (case insensitive)"),
  sort: z.string().optional().describe("The column to sort by (case insensitive)"),
};
const parentFields = {
  groupId: z.string().optional().describe("The ID of the group"),
  applicationId: z.string().optional().describe("The ID of the application"),
  serviceId: z.string().optional().describe("The ID of the service"),
};

const collectNowSchema = z
  .object({ deviceId, monitorClass: z.string().min(1).describe("The Monitor Class of the device") })
  .strict();
const rediscoverSchema = z.object({ deviceId }).strict();
const reinitializeSchema = z
  .object({
    deviceId,
    body: z
      .object({
        resetAlertActions: z.number().int().min(0).max(1).optional(),
        resetAlertAfterNTimes: z.number().int().min(0).max(1).optional(),
        resetDebugMode: z.number().int().min(0).max(1).optional(),
        resetDiscoveryAndPollingIntervals: z.number().int().min(0).max(1).optional(),
        resetJavaSettings: z.number().int().min(0).max(1).optional(),
        resetOtherAlertSettings: z.number().int().min(0).max(1).optional(),
        resetRemovedPausedObjectList: z.number().int().min(0).max(1).optional(),
        resetReportSettings: z.number().int().min(0).max(1).optional(),
        resetThresholds: z.number().int().min(0).max(1).optional(),
      })
      .strict()
      .optional()
      .describe("Which settings the Reinitialize KM command should reset"),
  })
  .strict();
const monitorTargetFields = {
  deviceId,
  monitorClass: z.string().min(1).describe("The Monitor Class of the device"),
  monitorSid: z.string().min(1).describe("The Monitor SID of the device"),
};

const removeSchema = z.object(monitorTargetFields).strict();
const resetSchema = z.object(monitorTargetFields).strict();
const listSchema = z.object(pageFields).strict();
const devicesSchema = z.object({ ...pageFields, ...parentFields }).strict();
const heatingMarginSchema = z
  .object({ covered: z.boolean().optional().describe("Only get devices whose heating margin is available"), ...pageFields, ...parentFields })
  .strict();
const applicationIdSchema = z.object({ applicationId: z.string().min(1).describe("The ID of the application") }).strict();
const groupIdSchema = z.object({ groupId: z.string().min(1).describe("The ID of the group") }).strict();
const serviceIdSchema = z.object({ serviceId: z.string().min(1).describe("The ID of the service") }).strict();
const deviceIdSchema = z.object({ deviceId }).strict();
const parameterHistorySchema = z
  .object({
    deviceId,
    parameterName: z.string().min(1).describe("The name of the parameter"),
    monitorType: z.string().min(1).describe("The unique name of the Monitor type"),
    from: z.number().int().optional().describe("Beginning of the period (Epoch time, in seconds)"),
    to: z.number().int().optional().describe("End of the period (Epoch time, in seconds)"),
    monitorSid: z.string().optional().describe("The Monitor SID (to filter the list of Monitors)"),
  })
  .strict();
const energyUsageSchema = z
  .object({
    deviceId,
    rollPeriod: z
      .enum(["ONE_DAY", "ONE_WEEK", "ONE_MONTH", "SIX_MONTHS", "ONE_YEAR"])
      .optional()
      .describe("The period for which to retrieve energy usage data"),
    basis: z.enum(["MONTHLY", "DAILY", "HOURLY"]).optional().describe("Subdivision of the period"),
  })
  .strict();
const updateEnergyCostSchema = z
  .object({
    groupId: z.string().min(1).describe('The ID of the group (or "global")'),
    body: z
      .object({
        co2Emission: z.number().optional().describe("Updates the CO2 emission (unit: kg/kWh)"),
        energyCost: z.number().optional().describe("Updates the electricity rate (unit: $/kWh)"),
        groupNameFilter: z.string().optional().describe("Regular expression filtering reported groups"),
      })
      .strict()
      .optional(),
  })
  .strict();
const historySchema = z
  .object({
    ...parentFields,
    from: z.number().int().optional().describe("Beginning of the period (Epoch time, in seconds)"),
    to: z.number().int().optional().describe("End of the period (Epoch time, in seconds)"),
  })
  .strict();
const searchDevicesSchema = z
  .object({
    searchTerms: z.string().min(1).describe("Space-separated search criteria"),
    ...parentFields,
    ...pageFields,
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
      name: "collect_now",
      description: "Triggers a new collect on a specific device (POST /hardware/actions/{deviceId}/collect-now).",
      method: "POST",
      path: "/hardware/actions/{deviceId}/collect-now",
      operationId: "collectNow",
      inputSchema: collectNowSchema,
      handler: (input) =>
        run(collectNowSchema, input, (parsed) => client.collectNow(parsed.deviceId, { monitorClass: parsed.monitorClass })),
    },
    {
      name: "rediscover",
      description: "Triggers a new discovery on a specific device (POST /hardware/actions/{deviceId}/rediscover).",
      method: "POST",
      path: "/hardware/actions/{deviceId}/rediscover",
      operationId: "rediscover",
      inputSchema: rediscoverSchema,
      handler: (input) => run(rediscoverSchema, input, (parsed) => client.rediscover(parsed.deviceId)),
    },
    {
      name: "reinitialize",
      description: "Sends a 'Reinitialize KM' command to reset intervals, thresholds and settings for a device (POST /hardware/actions/{deviceId}/reinitialize).",
      method: "POST",
      path: "/hardware/actions/{deviceId}/reinitialize",
      operationId: "reinitialize",
      inputSchema: reinitializeSchema,
      handler: (input) =>
        run(reinitializeSchema, input, (parsed) =>
          client.reinitialize(parsed.deviceId, (parsed.body ?? {}) as ReinitializeActionConfiguration)
        ),
    },
    {
      name: "remove",
      description: "Removes a specific instance (Monitor Class + Monitor SID) from the monitoring environment (POST /hardware/actions/{deviceId}/remove).",
      method: "POST",
      path: "/hardware/actions/{deviceId}/remove",
      operationId: "remove",
      inputSchema: removeSchema,
      handler: (input) =>
        run(removeSchema, input, (parsed) =>
          client.remove(parsed.deviceId, { monitorClass: parsed.monitorClass, monitorSid: parsed.monitorSid })
        ),
    },
    {
      name: "reset_error_count",
      description: "Resets the Error Count parameter of a monitor instance to 0 (POST /hardware/actions/{deviceId}/reset-error-count).",
      method: "POST",
      path: "/hardware/actions/{deviceId}/reset-error-count",
      operationId: "reset",
      inputSchema: resetSchema,
      handler: (input) =>
        run(resetSchema, input, (parsed) =>
          client.reset(parsed.deviceId, { monitorClass: parsed.monitorClass, monitorSid: parsed.monitorSid })
        ),
    },
    {
      name: "get_applications",
      description: "Gets summarized information about all monitored applications (GET /hardware/applications).",
      method: "GET",
      path: "/hardware/applications",
      operationId: "getApplications",
      inputSchema: listSchema,
      handler: (input) => run(listSchema, input, (parsed) => client.getApplications(parsed)),
    },
    {
      name: "get_one_application",
      description: "Gets detailed information for a specific application (GET /hardware/applications/{applicationId}).",
      method: "GET",
      path: "/hardware/applications/{applicationId}",
      operationId: "getOneApplication",
      inputSchema: applicationIdSchema,
      handler: (input) =>
        run(applicationIdSchema, input, (parsed) => client.getOneApplication(parsed.applicationId)),
    },
    {
      name: "get_device_monitors",
      description: "Gets the Monitors for a specific device (GET /hardware/device-monitors/{deviceId}).",
      method: "GET",
      path: "/hardware/device-monitors/{deviceId}",
      operationId: "getDeviceMonitors",
      inputSchema: deviceIdSchema,
      handler: (input) => run(deviceIdSchema, input, (parsed) => client.getDeviceMonitors(parsed.deviceId)),
    },
    {
      name: "get_devices",
      description: "Gets summarized information about all monitored devices, optionally narrowed by parent group, application or service (GET /hardware/devices).",
      method: "GET",
      path: "/hardware/devices",
      operationId: "getDevices",
      inputSchema: devicesSchema,
      handler: (input) => run(devicesSchema, input, (parsed) => client.getDevices(parsed)),
    },
    {
      name: "get_devices_summary",
      description: "Gets overall information (power, heating margin, energy cost) for all devices (GET /hardware/devices-summary).",
      method: "GET",
      path: "/hardware/devices-summary",
      operationId: "getDevicesSummary",
      inputSchema: z.object({}).strict(),
      handler: (input) =>
        run(z.object({}).strict(), input, () => client.getDevicesSummary()),
    },
    {
      name: "get_device",
      description: "Gets detailed information about a specific device (GET /hardware/devices/{deviceId}).",
      method: "GET",
      path: "/hardware/devices/{deviceId}",
      operationId: "getDevice",
      inputSchema: deviceIdSchema,
      handler: (input) => run(deviceIdSchema, input, (parsed) => client.getDevice(parsed.deviceId)),
    },
    {
      name: "get_device_agent",
      description: "Gets detailed information about the Agent monitoring a device (GET /hardware/devices/{deviceId}/agent).",
      method: "GET",
      path: "/hardware/devices/{deviceId}/agent",
      operationId: "getDeviceAgent",
      inputSchema: deviceIdSchema,
      handler: (input) => run(deviceIdSchema, input, (parsed) => client.getDeviceAgent(parsed.deviceId)),
    },
    {
      name: "get_agent_devices",
      description: "Gets a list of all the devices monitored by the Agent of a device (GET /hardware/devices/{deviceId}/agent-devices).",
      method: "GET",
      path: "/hardware/devices/{deviceId}/agent-devices",
      operationId: "getAgentDevices",
      inputSchema: deviceIdSchema,
      handler: (input) => run(deviceIdSchema, input, (parsed) => client.getAgentDevices(parsed.deviceId)),
    },
    {
      name: "get_device_parameter_history",
      description: "Gets data history for a parameter of a specific device over a given period (GET /hardware/devices/{deviceId}/parameter-history).",
      method: "GET",
      path: "/hardware/devices/{deviceId}/parameter-history",
      operationId: "getDeviceParameterHistory",
      inputSchema: parameterHistorySchema,
      handler: (input) =>
        run(parameterHistorySchema, input, (parsed) =>
          client.getDeviceParameterHistory(parsed.deviceId, {
            parameterName: parsed.parameterName,
            monitorType: parsed.monitorType,
            from: parsed.from,
            to: parsed.to,
            monitorSid: parsed.monitorSid,
          })
        ),
    },
    {
      name: "get_device_energy_usage",
      description: "Gets the energy usage for a specific device and a given period (GET /hardware/energy-usage/{deviceId}).",
      method: "GET",
      path: "/hardware/energy-usage/{deviceId}",
      operationId: "getDeviceEnergyUsage",
      inputSchema: energyUsageSchema,
      handler: (input) =>
        run(energyUsageSchema, input, (parsed) =>
          client.getDeviceEnergyUsage(parsed.deviceId, {
            rollPeriod: parsed.rollPeriod as RollPeriod | undefined,
            basis: parsed.basis as EnergyBasis | undefined,
          })
        ),
    },
    {
      name: "get_groups",
      description: "Gets all group summaries (GET /hardware/groups).",
      method: "GET",
      path: "/hardware/groups",
      operationId: "getGroups",
      inputSchema: listSchema,
      handler: (input) => run(listSchema, input, (parsed) => client.getGroups(parsed)),
    },
    {
      name: "get_one_group",
      description: "Gets detailed information about a specific group (GET /hardware/groups/{groupId}).",
      method: "GET",
      path: "/hardware/groups/{groupId}",
      operationId: "getOneGroup",
      inputSchema: groupIdSchema,
      handler: (input) => run(groupIdSchema, input, (parsed) => client.getOneGroup(parsed.groupId)),
    },
    {
      name: "update_energy_cost",
      description: "Updates the energy footprint values (electricity rate, CO2 emission, group filter) of a group (PUT /hardware/groups/{groupId}).",
      method: "PUT",
      path: "/hardware/groups/{groupId}",
      operationId: "updateEnergyCost",
      inputSchema: updateEnergyCostSchema,
      handler: (input) =>
        run(updateEnergyCostSchema, input, (parsed) =>
          client.updateEnergyCost(parsed.groupId, (parsed.body ?? {}) as GroupConfiguration)
        ),
    },
    {
      name: "get_heating_margin_coverage",
      description: "Gets the heating margin values for each monitored device, when available (GET /hardware/heating-margin-devices).",
      method: "GET",
      path: "/hardware/heating-margin-devices",
      operationId: "getHeatingMarginCoverage",
      inputSchema: heatingMarginSchema,
      handler: (input) => run(heatingMarginSchema, input, (parsed) => client.getHeatingMarginCoverage(parsed)),
    },
    {
      name: "get_history",
      description: "Gets historical data for a specific group, application or service over a period (GET /hardware/history).",
      method: "GET",
      path: "/hardware/history",
      operationId: "getHistory",
      inputSchema: historySchema,
      handler: (input) => run(historySchema, input, (parsed) => client.getHistory(parsed)),
    },
    {
      name: "search_devices",
      description: "Searches devices by name, model, manufacturer or serial number (GET /hardware/search-devices).",
      method: "GET",
      path: "/hardware/search-devices",
      operationId: "searchDevices",
      inputSchema: searchDevicesSchema,
      handler: (input) => run(searchDevicesSchema, input, (parsed) => client.searchDevices(parsed)),
    },
    {
      name: "get_services",
      description: "Gets summarized information about all monitored services (GET /hardware/services).",
      method: "GET",
      path: "/hardware/services",
      operationId: "getServices",
      inputSchema: listSchema,
      handler: (input) => run(listSchema, input, (parsed) => client.getServices(parsed)),
    },
    {
      name: "get_one_service",
      description: "Gets detailed information about a specific service (GET /hardware/services/{serviceId}).",
      method: "GET",
      path: "/hardware/services/{serviceId}",
      operationId: "getOneService",
      inputSchema: serviceIdSchema,
      handler: (input) => run(serviceIdSchema, input, (parsed) => client.getOneService(parsed.serviceId)),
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

export type { ClientOptions, DeviceSummary, JsonObject, ResultPage };
