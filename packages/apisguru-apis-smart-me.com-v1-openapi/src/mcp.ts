import { z } from "zod";
import { ApiError, OrchidClient, type RequestParams } from "./client";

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

/** Semantic MCP server exposing every operation of the smart-me API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-smart-me.com-v1-openapi";
const SERVER_VERSION = "0.0.1";

const METER_ENERGY_TYPES = [
  "MeterTypeUnknown",
  "MeterTypeElectricity",
  "MeterTypeWater",
  "MeterTypeGas",
  "MeterTypeHeat",
  "MeterTypeHCA",
  "MeterTypeAllMeters",
  "MeterTypeTemperature",
  "MeterTypeMBusGateway",
  "MeterTypeRS485Gateway",
  "MeterTypeCustomDevice",
  "MeterTypeCompressedAir",
  "MeterTypeSolarLog",
  "MeterTypeVirtualMeter",
  "MeterTypeWMBusGateway",
] as const;

const METER_SUB_TYPES = [
  "MeterSubTypeUnknown",
  "MeterSubTypeCold",
  "MeterSubTypeHeat",
  "MeterSubTypeChargingStation",
  "MeterSubTypeElectricity",
  "MeterSubTypeWater",
  "MeterSubTypeGas",
  "MeterSubTypeElectricityHeat",
  "MeterSubTypeTemperature",
  "MeterSubTypeVirtualBattery",
] as const;

const idSchema = z
  .object({ id: z.string().min(1).describe("The ID of the device, folder or registration") })
  .strict();

const emptySchema = z.object({}).strict();

const jsonBody = z
  .record(z.unknown())
  .describe("JSON request body as defined by the OpenAPI request schema");

const bodySchema = z.object({ body: jsonBody }).strict();

const idAndBodySchema = z
  .object({ id: z.string().min(1).describe("The ID of the target resource"), body: jsonBody })
  .strict();

const dateTimeSchema = z.string().min(1).describe("ISO-8601 date-time value");

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

interface ToolSpec<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly params: (input: z.infer<Schema>) => RequestParams;
}

function defineTool<Schema extends z.ZodTypeAny>(
  client: OrchidClient,
  spec: ToolSpec<Schema>
): McpTool<Schema> {
  const handler = async (input: unknown): Promise<McpToolResult> => {
    const parsed = spec.inputSchema.safeParse(input);
    if (!parsed.success) {
      return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
    }
    try {
      const data = await client.request<unknown>(spec.method, spec.path, spec.params(parsed.data));
      return textResult(data);
    } catch (error) {
      return errorResult(error);
    }
  };
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.inputSchema,
    handler,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool(client, {
      name: "access_token_put",
      description: "Creates an Access Token to write on a Card (e.g. NFC).",
      method: "PUT",
      path: "/api/AccessToken",
      operationId: "AccessToken_Put",
      inputSchema: bodySchema,
      params: (input) => ({ body: input.body }),
    }),
    defineTool(client, {
      name: "account_login",
      description: "Returns the login state of the authenticated account.",
      method: "GET",
      path: "/api/Account/login",
      operationId: "Account_Login",
      inputSchema: emptySchema,
      params: () => ({}),
    }),
    defineTool(client, {
      name: "account_login_post",
      description: "Submits a login for the account.",
      method: "POST",
      path: "/api/Account/login",
      operationId: "POST_api_Account_login",
      inputSchema: emptySchema,
      params: () => ({}),
    }),
    defineTool(client, {
      name: "actions_post",
      description: "Set an action for the specified device.",
      method: "POST",
      path: "/api/Actions",
      operationId: "Actions_Post",
      inputSchema: bodySchema,
      params: (input) => ({ body: input.body }),
    }),
    defineTool(client, {
      name: "actions_get",
      description: "Gets all available Actions of a Device.",
      method: "GET",
      path: "/api/Actions/{id}",
      operationId: "Actions_Get",
      inputSchema: idSchema,
      params: (input) => ({ pathParams: { id: input.id } }),
    }),
    defineTool(client, {
      name: "additional_device_information_get",
      description: "Gets the additional information (e.g. Firmware Version) about a device.",
      method: "GET",
      path: "/api/AdditionalDeviceInformation/{id}",
      operationId: "AdditionalDeviceInformation_Get",
      inputSchema: idSchema,
      params: (input) => ({ pathParams: { id: input.id } }),
    }),
    defineTool(client, {
      name: "custom_device_get",
      description: "Gets all Custom Devices.",
      method: "GET",
      path: "/api/CustomDevice",
      operationId: "CustomDevice_Get",
      inputSchema: emptySchema,
      params: () => ({}),
    }),
    defineTool(client, {
      name: "custom_device_post",
      description: "Creates or updates a Custom Device or updates its values.",
      method: "POST",
      path: "/api/CustomDevice",
      operationId: "CustomDevice_Post",
      inputSchema: bodySchema,
      params: (input) => ({ body: input.body }),
    }),
    defineTool(client, {
      name: "custom_device_get_by_id",
      description: "Gets a Custom Device by its ID.",
      method: "GET",
      path: "/api/CustomDevice/{id}",
      operationId: "GET_api_CustomDevice_id",
      inputSchema: idSchema,
      params: (input) => ({ pathParams: { id: input.id } }),
    }),
    defineTool(client, {
      name: "device_by_serial",
      description: "Gets a Device by its Serial Number. The Serial is the part before the '-'.",
      method: "GET",
      path: "/api/DeviceBySerial",
      operationId: "DeviceBySerial_Get",
      inputSchema: z
        .object({ serial: z.number().int().describe("The Serial Number of the device") })
        .strict(),
      params: (input) => ({ query: { serial: input.serial } }),
    }),
    defineTool(client, {
      name: "devices_get",
      description: "Gets all Devices.",
      method: "GET",
      path: "/api/Devices",
      operationId: "Devices_Get",
      inputSchema: emptySchema,
      params: () => ({}),
    }),
    defineTool(client, {
      name: "devices_post",
      description: "Creates or updates a Device or updates its values.",
      method: "POST",
      path: "/api/Devices",
      operationId: "Devices_Post",
      inputSchema: bodySchema,
      params: (input) => ({ body: input.body }),
    }),
    defineTool(client, {
      name: "devices_get_by_id",
      description: "Gets a Device by its ID.",
      method: "GET",
      path: "/api/Devices/{id}",
      operationId: "GET_api_Devices_id",
      inputSchema: idSchema,
      params: (input) => ({ pathParams: { id: input.id } }),
    }),
    defineTool(client, {
      name: "devices_put",
      description: "Updates the On/Off Switch on a device.",
      method: "PUT",
      path: "/api/Devices/{id}",
      operationId: "Devices_Put",
      inputSchema: z
        .object({
          id: z.string().min(1).describe("The ID of the device"),
          switchState: z.boolean().describe("The new state of the switch"),
          switchNumber: z
            .number()
            .int()
            .optional()
            .describe("The number of the switch if there are multiple (1 for L1, 3 for L3)"),
        })
        .strict(),
      params: (input) => ({
        pathParams: { id: input.id },
        query: { switchState: input.switchState, switchNumber: input.switchNumber },
      }),
    }),
    defineTool(client, {
      name: "devices_by_energy",
      description: "Gets all Devices for an Energy Type.",
      method: "GET",
      path: "/api/DevicesByEnergy",
      operationId: "DevicesByEnergy_Get",
      inputSchema: z.object({ meterEnergyType: z.enum(METER_ENERGY_TYPES) }).strict(),
      params: (input) => ({ query: { meterEnergyType: input.meterEnergyType } }),
    }),
    defineTool(client, {
      name: "devices_by_sub_type",
      description: "Gets all Devices by its Sub Type (e.g. E-Charging Station).",
      method: "GET",
      path: "/api/DevicesBySubType",
      operationId: "DevicesBySubType_Get",
      inputSchema: z.object({ meterSubType: z.enum(METER_SUB_TYPES) }).strict(),
      params: (input) => ({ query: { meterSubType: input.meterSubType } }),
    }),
    defineTool(client, {
      name: "fast_send_device_values_get",
      description: "Force a device to send the data every second (if supported), for about 30s.",
      method: "GET",
      path: "/api/FastSendDeviceValues/{id}",
      operationId: "FastSendDeviceValues_Get",
      inputSchema: idSchema,
      params: (input) => ({ pathParams: { id: input.id } }),
    }),
    defineTool(client, {
      name: "folder_get",
      description: "Gets the Values for a folder or a meter.",
      method: "GET",
      path: "/api/Folder/{id}",
      operationId: "Folder_Get",
      inputSchema: idSchema,
      params: (input) => ({ pathParams: { id: input.id } }),
    }),
    defineTool(client, {
      name: "folder_menu_get",
      description: "Gets the folder menu items (each item might contain child items).",
      method: "GET",
      path: "/api/FolderMenu",
      operationId: "FolderMenu_Get",
      inputSchema: z
        .object({
          filter: z
            .string()
            .optional()
            .describe("Filter: all, assigned, unassigend, user or subuserlist"),
        })
        .strict(),
      params: (input) => ({ query: { filter: input.filter } }),
    }),
    defineTool(client, {
      name: "folder_menu_post",
      description: "Creates and updates the folder menu items.",
      method: "POST",
      path: "/api/FolderMenu",
      operationId: "FolderMenu_Post",
      inputSchema: bodySchema,
      params: (input) => ({ body: input.body }),
    }),
    defineTool(client, {
      name: "health_get",
      description: "Returns HTTP 200 OK when queried; used by Kubernetes probes.",
      method: "GET",
      path: "/api/Health",
      operationId: "Health_Get",
      inputSchema: emptySchema,
      params: () => ({}),
    }),
    defineTool(client, {
      name: "mbus_post",
      description: "M-BUS API: Adds data of a M-BUS Meter to the smart-me Cloud.",
      method: "POST",
      path: "/api/MBus",
      operationId: "MBus_Post",
      inputSchema: bodySchema,
      params: (input) => ({ body: input.body }),
    }),
    defineTool(client, {
      name: "meter_folder_information_post",
      description: "Sets the Name of a Meter or a Folder.",
      method: "POST",
      path: "/api/MeterFolderInformation",
      operationId: "MeterFolderInformation_Post",
      inputSchema: bodySchema,
      params: (input) => ({ body: input.body }),
    }),
    defineTool(client, {
      name: "meter_folder_information_get",
      description: "Beta: Gets the General Information for a Meter or a Folder.",
      method: "GET",
      path: "/api/MeterFolderInformation/{id}",
      operationId: "MeterFolderInformation_Get",
      inputSchema: idSchema,
      params: (input) => ({ pathParams: { id: input.id } }),
    }),
    defineTool(client, {
      name: "meter_values_get",
      description: "Gets the Values for a Meter at a given Date.",
      method: "GET",
      path: "/api/MeterValues/{id}",
      operationId: "MeterValues_Get",
      inputSchema: z.object({ id: z.string().min(1), date: dateTimeSchema }).strict(),
      params: (input) => ({ pathParams: { id: input.id }, query: { date: input.date } }),
    }),
    defineTool(client, {
      name: "register_for_realtime_api_get",
      description: "Gets all registrations for the Realtime API.",
      method: "GET",
      path: "/api/RegisterForRealtimeApi",
      operationId: "RegisterForRealtimeApi_Get",
      inputSchema: emptySchema,
      params: () => ({}),
    }),
    defineTool(client, {
      name: "register_for_realtime_api_post",
      description: "Creates a new registration for the realtime API.",
      method: "POST",
      path: "/api/RegisterForRealtimeApi",
      operationId: "RegisterForRealtimeApi_Post",
      inputSchema: bodySchema,
      params: (input) => ({ body: input.body }),
    }),
    defineTool(client, {
      name: "register_for_realtime_api_delete",
      description: "Deletes a realtime API registration.",
      method: "DELETE",
      path: "/api/RegisterForRealtimeApi/{id}",
      operationId: "RegisterForRealtimeApi_Delete",
      inputSchema: idSchema,
      params: (input) => ({ pathParams: { id: input.id } }),
    }),
    defineTool(client, {
      name: "smart_me_device_configuration_post",
      description: "Sets the configuration of a smart-me device. The device needs to be online.",
      method: "POST",
      path: "/api/SmartMeDeviceConfiguration",
      operationId: "SmartMeDeviceConfiguration_Post",
      inputSchema: bodySchema,
      params: (input) => ({ body: input.body }),
    }),
    defineTool(client, {
      name: "smart_me_device_configuration_get",
      description: "Gets the configuration of a smart-me device.",
      method: "GET",
      path: "/api/SmartMeDeviceConfiguration/{id}",
      operationId: "SmartMeDeviceConfiguration_Get",
      inputSchema: idSchema,
      params: (input) => ({ pathParams: { id: input.id } }),
    }),
    defineTool(client, {
      name: "sub_user_post",
      description: "Creates or updates a subuser.",
      method: "POST",
      path: "/api/SubUser",
      operationId: "SubUser_Post",
      inputSchema: bodySchema,
      params: (input) => ({ body: input.body }),
    }),
    defineTool(client, {
      name: "sub_user_delete",
      description: "Delete a subuser.",
      method: "DELETE",
      path: "/api/SubUser/{id}",
      operationId: "SubUser_Delete",
      inputSchema: idSchema,
      params: (input) => ({ pathParams: { id: input.id } }),
    }),
    defineTool(client, {
      name: "sub_user_get",
      description: "Get a sub user assigned to the calling user.",
      method: "GET",
      path: "/api/SubUser/{id}",
      operationId: "SubUser_Get",
      inputSchema: idSchema,
      params: (input) => ({ pathParams: { id: input.id } }),
    }),
    defineTool(client, {
      name: "user_delete",
      description: "Triggers user account deletion.",
      method: "DELETE",
      path: "/api/User",
      operationId: "User_Delete",
      inputSchema: emptySchema,
      params: () => ({}),
    }),
    defineTool(client, {
      name: "user_get",
      description: "Gets the information for the user.",
      method: "GET",
      path: "/api/User",
      operationId: "User_Get",
      inputSchema: emptySchema,
      params: () => ({}),
    }),
    defineTool(client, {
      name: "values_get",
      description: "Gets all (last) values of a device.",
      method: "GET",
      path: "/api/Values/{id}",
      operationId: "Values_Get",
      inputSchema: idSchema,
      params: (input) => ({ pathParams: { id: input.id } }),
    }),
    defineTool(client, {
      name: "values_in_past_get",
      description: "Gets the Values for a device at a given Date.",
      method: "GET",
      path: "/api/ValuesInPast/{id}",
      operationId: "ValuesInPast_Get",
      inputSchema: z.object({ id: z.string().min(1), date: dateTimeSchema }).strict(),
      params: (input) => ({ pathParams: { id: input.id }, query: { date: input.date } }),
    }),
    defineTool(client, {
      name: "values_in_past_multiple_get",
      description: "Gets multiple values of a device. This call needs a professional licence.",
      method: "GET",
      path: "/api/ValuesInPastMultiple/{id}",
      operationId: "ValuesInPastMultiple_Get",
      inputSchema: z
        .object({
          id: z.string().min(1).describe("The ID of the device"),
          startDate: dateTimeSchema,
          endDate: dateTimeSchema,
          interval: z.number().int().describe("Interval in minutes; 0 means as fast as possible"),
        })
        .strict(),
      params: (input) => ({
        pathParams: { id: input.id },
        query: { startDate: input.startDate, endDate: input.endDate, interval: input.interval },
      }),
    }),
    defineTool(client, {
      name: "virtual_billing_meter_active_get",
      description: "Beta: Gets all active virtual meters.",
      method: "GET",
      path: "/api/VirtualBillingMeterActive",
      operationId: "VirtualBillingMeterActive_Get",
      inputSchema: emptySchema,
      params: () => ({}),
    }),
    defineTool(client, {
      name: "virtual_billing_meter_active_post",
      description: "Beta: Activates a Meter and adds the Consumption to a Virtual Meter.",
      method: "POST",
      path: "/api/VirtualBillingMeterActive",
      operationId: "VirtualBillingMeterActive_Post",
      inputSchema: bodySchema,
      params: (input) => ({ body: input.body }),
    }),
    defineTool(client, {
      name: "virtual_billing_meter_deactivate_post",
      description: "Beta: Virtual Meter API: Deactivates a Virtual Meter.",
      method: "POST",
      path: "/api/VirtualBillingMeterDeactivate",
      operationId: "VirtualBillingMeterDeactivate_Post",
      inputSchema: bodySchema,
      params: (input) => ({ body: input.body }),
    }),
    defineTool(client, {
      name: "virtual_billing_meters_get",
      description: "Beta: Gets all Meters available to activate as a Virtual Meter.",
      method: "GET",
      path: "/api/VirtualBillingMeters",
      operationId: "VirtualBillingMeters_Get",
      inputSchema: emptySchema,
      params: () => ({}),
    }),
    defineTool(client, {
      name: "virtual_meter_calculate_formula_get",
      description: "Calculates a virtual meter from a formula where a meter is coded as ID(\"METERID\").",
      method: "GET",
      path: "/api/VirtualMeterCalculateFormula",
      operationId: "VirtualMeterCalculateFormula_Get",
      inputSchema: z.object({ formula: z.string().min(1) }).strict(),
      params: (input) => ({ query: { formula: input.formula } }),
    }),
    defineTool(client, {
      name: "virtual_tariff_get",
      description: "Gets all Virtual Tariffs of a user.",
      method: "GET",
      path: "/api/VirtualTariff",
      operationId: "VirtualTariff_Get",
      inputSchema: emptySchema,
      params: () => ({}),
    }),
    defineTool(client, {
      name: "virtual_tariff_get_by_id",
      description: "Gets all virtual tariffs of a folder.",
      method: "GET",
      path: "/api/VirtualTariff/{id}",
      operationId: "GET_api_VirtualTariff_id",
      inputSchema: idSchema,
      params: (input) => ({ pathParams: { id: input.id } }),
    }),
    defineTool(client, {
      name: "virtual_tariff_consumption_get",
      description: "Gets the consumption of a folder with virtual tariffs.",
      method: "GET",
      path: "/api/VirtualTariffConsumption",
      operationId: "VirtualTariffConsumption_Get",
      inputSchema: z
        .object({
          folderId: z.string().min(1).describe("The ID of the Folder"),
          startDate: dateTimeSchema,
          endDate: dateTimeSchema,
        })
        .strict(),
      params: (input) => ({
        query: { folderId: input.folderId, startDate: input.startDate, endDate: input.endDate },
      }),
    }),
    defineTool(client, {
      name: "virtual_tariffs_for_property_get",
      description: "Gets all Virtual Tariffs for a property (folder).",
      method: "GET",
      path: "/api/VirtualTariffsForProperty/{id}",
      operationId: "VirtualTariffsForProperty_Get",
      inputSchema: idSchema,
      params: (input) => ({ pathParams: { id: input.id } }),
    }),
    defineTool(client, {
      name: "virtual_tariffs_status_for_property_get",
      description: "Gets the calculation status for a virtual tariff property.",
      method: "GET",
      path: "/api/VirtualTariffsStatusForProperty/{id}",
      operationId: "VirtualTariffsStatusForProperty_Get",
      inputSchema: idSchema,
      params: (input) => ({ pathParams: { id: input.id } }),
    }),
    defineTool(client, {
      name: "folder_assign_post",
      description: "Assign a folder (source) or meter to another folder (target).",
      method: "POST",
      path: "/api/folder/assign",
      operationId: "FolderAssign_Post",
      inputSchema: z
        .object({
          source: z.string().min(1).describe("The ID of the meter or folder that should be assigned"),
          target: z.string().min(1).describe("The ID of the meter or folder that should be the parent"),
        })
        .strict(),
      params: (input) => ({ query: { source: input.source, target: input.target } }),
    }),
    defineTool(client, {
      name: "folder_settings_delete",
      description: "Deletes a folder.",
      method: "DELETE",
      path: "/api/folder/settings/{id}",
      operationId: "FolderSettings_Delete",
      inputSchema: idSchema,
      params: (input) => ({ pathParams: { id: input.id } }),
    }),
    defineTool(client, {
      name: "folder_settings_get",
      description: "Gets the settings of a folder or meter.",
      method: "GET",
      path: "/api/folder/settings/{id}",
      operationId: "FolderSettings_Get",
      inputSchema: idSchema,
      params: (input) => ({ pathParams: { id: input.id } }),
    }),
    defineTool(client, {
      name: "folder_settings_post",
      description: "Add or edit a folder or a meter. To add a new folder use an empty ID.",
      method: "POST",
      path: "/api/folder/settings/{id}",
      operationId: "FolderSettings_Post",
      inputSchema: idAndBodySchema,
      params: (input) => ({ pathParams: { id: input.id }, body: input.body }),
    }),
    defineTool(client, {
      name: "user_to_folder_assign_delete",
      description: "Deletes a user to folder assignment.",
      method: "DELETE",
      path: "/api/folder/user/assign",
      operationId: "UserToFolderAssign_Delete",
      inputSchema: z
        .object({
          source: z.string().min(1).describe("The ID of the user that should be de-assigned"),
          target: z.string().min(1).describe("The ID of the folder"),
        })
        .strict(),
      params: (input) => ({ query: { source: input.source, target: input.target } }),
    }),
    defineTool(client, {
      name: "user_to_folder_assign_post",
      description: "Assign a user to a folder.",
      method: "POST",
      path: "/api/folder/user/assign",
      operationId: "UserToFolderAssign_Post",
      inputSchema: z
        .object({
          source: z.string().min(1).describe("The ID of the user that should be assigned"),
          target: z.string().min(1).describe("The ID of the folder that should be the parent"),
          oldFolder: z.string().min(1).describe("The ID of the old folder"),
        })
        .strict(),
      params: (input) => ({
        query: { source: input.source, target: input.target, oldFolder: input.oldFolder },
      }),
    }),
    defineTool(client, {
      name: "oauth_authorize",
      description: "OAuth authorization endpoint (GET).",
      method: "GET",
      path: "/api/oauth/authorize",
      operationId: "OAuth_Authorize",
      inputSchema: z
        .object({
          client_id: z.string().min(1),
          redirect_uri: z.string().min(1),
          state: z.string().min(1),
          scope: z.string().optional(),
          client_secret: z.string().optional(),
        })
        .strict(),
      params: (input) => ({
        query: {
          client_id: input.client_id,
          redirect_uri: input.redirect_uri,
          state: input.state,
          scope: input.scope,
          client_secret: input.client_secret,
        },
      }),
    }),
    defineTool(client, {
      name: "oauth_authorize_post",
      description: "OAuth authorization endpoint (POST).",
      method: "POST",
      path: "/api/oauth/authorize",
      operationId: "POST_api_oauth_authorize",
      inputSchema: z
        .object({
          client_id: z.string().min(1),
          redirect_uri: z.string().min(1),
          state: z.string().min(1),
          scope: z.string().optional(),
          client_secret: z.string().optional(),
        })
        .strict(),
      params: (input) => ({
        query: {
          client_id: input.client_id,
          redirect_uri: input.redirect_uri,
          state: input.state,
          scope: input.scope,
          client_secret: input.client_secret,
        },
      }),
    }),
    defineTool(client, {
      name: "pico_get",
      description: "Gets all pico charging stations for this user.",
      method: "GET",
      path: "/api/pico",
      operationId: "Pico_Get",
      inputSchema: emptySchema,
      params: () => ({}),
    }),
    defineTool(client, {
      name: "pico_charging_get",
      description: "Gets the active charging data of a pico station.",
      method: "GET",
      path: "/api/pico/charging/{id}",
      operationId: "PicoCharging_Get",
      inputSchema: idSchema,
      params: (input) => ({ pathParams: { id: input.id } }),
    }),
    defineTool(client, {
      name: "pico_charging_history_get",
      description: "Gets the last charging history for a pico station.",
      method: "GET",
      path: "/api/pico/history/{id}",
      operationId: "PicoChargingHistory_Get",
      inputSchema: idSchema,
      params: (input) => ({ pathParams: { id: input.id } }),
    }),
    defineTool(client, {
      name: "pico_loadmanagement_group_list",
      description: "Returns all available load management groups.",
      method: "GET",
      path: "/api/pico/loadmanagementgroup",
      operationId: "GET_api_pico_loadmanagementgroup",
      inputSchema: emptySchema,
      params: () => ({}),
    }),
    defineTool(client, {
      name: "pico_loadmanagement_set_dynamic_current",
      description: "Sets the dynamic current of a load management group or a single station.",
      method: "POST",
      path: "/api/pico/loadmanagementgroup/current/{serial}",
      operationId: "PicoLoadmanagementSetDynamicCurrent_Post",
      inputSchema: z
        .object({
          serial: z.number().int().describe("Any pico serial in the group (e.g. 700001)"),
          current: z.number().int().describe("The dynamic current of the group (in mA)"),
        })
        .strict(),
      params: (input) => ({ pathParams: { serial: input.serial }, query: { current: input.current } }),
    }),
    defineTool(client, {
      name: "pico_loadmanagement_group_get",
      description: "Returns a pico load management group by its id.",
      method: "GET",
      path: "/api/pico/loadmanagementgroup/{id}",
      operationId: "PicoLoadmanagementGroup_Get",
      inputSchema: idSchema,
      params: (input) => ({ pathParams: { id: input.id } }),
    }),
    defineTool(client, {
      name: "pico_settings_get",
      description: "Returns the settings of a pico charging station.",
      method: "GET",
      path: "/api/pico/settings/{id}",
      operationId: "PicoSettings_Get",
      inputSchema: idSchema,
      params: (input) => ({ pathParams: { id: input.id } }),
    }),
    defineTool(client, {
      name: "pico_enable_fix_cable_lock_post",
      description: "Try to fix lock the cable of a pico.",
      method: "POST",
      path: "/api/pico/tryenablecablelock/{id}",
      operationId: "PicoEnableFixCableLock_Post",
      inputSchema: idSchema,
      params: (input) => ({ pathParams: { id: input.id } }),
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
