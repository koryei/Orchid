import { z } from "zod";
import {
  ApiError,
  IotCentralClient,
  type ApiToken,
  type ApiTokenCollection,
  type ClientOptions,
  type ContinuousDataExport,
  type ContinuousDataExportCollection,
  type Device,
  type DeviceCloudProperties,
  type DeviceCollection,
  type DeviceCommand,
  type DeviceCommandCollection,
  type DeviceCredentials,
  type DeviceProperties,
  type DeviceTemplate,
  type DeviceTemplateCollection,
  type Role,
  type RoleCollection,
  type Value,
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

/** Semantic MCP server exposing every operation of Azure IoT Central. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-iotcentral-preview-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The API version to be used with the HTTP request");

const commonShape = { apiVersion: apiVersionSchema };

const commonSchema = z.object({ ...commonShape }).strict();

const tokenIdSchema = z.string().min(1).describe("Unique ID for the API token");
const exportIdSchema = z.string().min(1).describe("Unique ID for the continuous data export");
const deviceTemplateIdSchema = z.string().min(1).describe("Unique ID of the device template");
const deviceIdSchema = z.string().min(1).describe("Unique ID of the device");
const componentNameSchema = z.string().min(1).describe("Name of the device component");
const commandNameSchema = z.string().min(1).describe("Name of this device command");
const telemetryNameSchema = z.string().min(1).describe("Name of this device telemetry");
const roleIdSchema = z.string().min(1).describe("Unique ID for the role");

const jsonObjectSchema = z.record(z.unknown()).describe("Arbitrary JSON object payload");

const apiTokenBodySchema = z
  .object({
    id: z.string().optional().describe("Unique ID of the api token"),
    token: z.string().optional().describe("Value of the api token"),
    expiry: z.string().optional().describe("When the token expires"),
    roles: z.array(z.string()).min(1).max(1).describe("Roles granted to the token"),
  })
  .strict()
  .describe("API token body");

const exportEndpointSchema = z
  .object({
    type: z.string().describe("Type of the endpoint"),
    connectionString: z.string().describe("Information for connecting to the endpoint"),
    name: z.string().describe("Name of the entity to send data to"),
  })
  .strict();

const continuousDataExportBodySchema = z
  .object({
    id: z.string().optional(),
    displayName: z.string().optional().describe("Display name of the continuous data export"),
    enabled: z.boolean().describe("Whether the export should be running"),
    endpoint: exportEndpointSchema,
    etag: z.string().optional(),
    sources: z
      .array(z.enum(["devices", "deviceTemplates", "telemetry"]))
      .min(1)
      .describe("Data sources to export to the endpoint"),
    status: z.string().optional(),
  })
  .strict()
  .describe("Continuous data export body");

const deviceTemplateBodySchema = z
  .object({
    id: z.string().optional(),
    displayName: z.string().optional(),
    description: z.string().optional(),
    etag: z.string().optional(),
    types: z.array(z.string()).describe("The types of device to which this template applies"),
    capabilityModel: jsonObjectSchema,
    solutionModel: jsonObjectSchema.optional(),
  })
  .strict()
  .describe("Device template body");

const deviceBodySchema = z
  .object({
    id: z.string().optional(),
    displayName: z.string().optional(),
    description: z.string().optional(),
    approved: z.boolean().optional(),
    etag: z.string().optional(),
    instanceOf: z.string().describe("The model definition for the device"),
    provisioned: z.boolean().optional(),
    simulated: z.boolean().optional(),
  })
  .strict()
  .describe("Device body");

const deviceCommandBodySchema = z
  .object({
    id: z.string().optional(),
    request: z.unknown().optional().describe("The payload for the device command"),
    response: z.unknown().optional(),
    responseCode: z.number().optional(),
  })
  .strict()
  .describe("Device command body");

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function defineTool<Schema extends z.ZodTypeAny>(
  name: string,
  description: string,
  method: string,
  path: string,
  operationId: string,
  inputSchema: Schema,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): McpTool<Schema> {
  return {
    name,
    description,
    method,
    path,
    operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      let parsed: z.infer<Schema>;
      try {
        parsed = inputSchema.parse(input);
      } catch (error) {
        return errorResult(error);
      }
      try {
        return textResult(await execute(parsed));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: IotCentralClient): readonly McpTool[] {
  return [
    defineTool(
      "list_api_tokens",
      "Get the list of API tokens in an application.",
      "GET",
      "/apiTokens",
      "ApiTokens_List",
      commonSchema,
      (parsed): Promise<ApiTokenCollection> => client.listApiTokens(parsed)
    ),
    defineTool(
      "remove_api_token",
      "Delete an API token.",
      "DELETE",
      "/apiTokens/{token_id}",
      "ApiTokens_Remove",
      z.object({ tokenId: tokenIdSchema, ...commonShape }).strict(),
      async (parsed): Promise<void> => client.removeApiToken(parsed)
    ),
    defineTool(
      "get_api_token",
      "Get an API token by ID.",
      "GET",
      "/apiTokens/{token_id}",
      "ApiTokens_Get",
      z.object({ tokenId: tokenIdSchema, ...commonShape }).strict(),
      (parsed): Promise<ApiToken> => client.getApiToken(parsed)
    ),
    defineTool(
      "set_api_token",
      "Create a new API token in the application.",
      "PUT",
      "/apiTokens/{token_id}",
      "ApiTokens_Set",
      z.object({ tokenId: tokenIdSchema, body: apiTokenBodySchema, ...commonShape }).strict(),
      (parsed): Promise<ApiToken> => client.setApiToken(parsed)
    ),
    defineTool(
      "list_continuous_data_exports",
      "Get the list of continuous data exports in an application.",
      "GET",
      "/continuousDataExports",
      "ContinuousDataExports_List",
      commonSchema,
      (parsed): Promise<ContinuousDataExportCollection> => client.listContinuousDataExports(parsed)
    ),
    defineTool(
      "remove_continuous_data_export",
      "Delete a continuous data export.",
      "DELETE",
      "/continuousDataExports/{export_id}",
      "ContinuousDataExports_Remove",
      z.object({ exportId: exportIdSchema, ...commonShape }).strict(),
      async (parsed): Promise<void> => client.removeContinuousDataExport(parsed)
    ),
    defineTool(
      "get_continuous_data_export",
      "Get a continuous data export by ID.",
      "GET",
      "/continuousDataExports/{export_id}",
      "ContinuousDataExports_Get",
      z.object({ exportId: exportIdSchema, ...commonShape }).strict(),
      (parsed): Promise<ContinuousDataExport> => client.getContinuousDataExport(parsed)
    ),
    defineTool(
      "set_continuous_data_export",
      "Create a new continuous data export or update an existing one by ID.",
      "PUT",
      "/continuousDataExports/{export_id}",
      "ContinuousDataExports_Set",
      z
        .object({
          exportId: exportIdSchema,
          body: continuousDataExportBodySchema,
          ...commonShape,
        })
        .strict(),
      (parsed): Promise<ContinuousDataExport> => client.setContinuousDataExport(parsed)
    ),
    defineTool(
      "list_device_templates",
      "Get the list of device templates in an application.",
      "GET",
      "/deviceTemplates",
      "DeviceTemplates_List",
      commonSchema,
      (parsed): Promise<DeviceTemplateCollection> => client.listDeviceTemplates(parsed)
    ),
    defineTool(
      "remove_device_template",
      "Delete an existing device template by device ID.",
      "DELETE",
      "/deviceTemplates/{device_template_id}",
      "DeviceTemplates_Remove",
      z.object({ deviceTemplateId: deviceTemplateIdSchema, ...commonShape }).strict(),
      async (parsed): Promise<void> => client.removeDeviceTemplate(parsed)
    ),
    defineTool(
      "get_device_template",
      "Get a device template by ID.",
      "GET",
      "/deviceTemplates/{device_template_id}",
      "DeviceTemplates_Get",
      z.object({ deviceTemplateId: deviceTemplateIdSchema, ...commonShape }).strict(),
      (parsed): Promise<DeviceTemplate> => client.getDeviceTemplate(parsed)
    ),
    defineTool(
      "set_device_template",
      "Create or update a device template by ID.",
      "PUT",
      "/deviceTemplates/{device_template_id}",
      "DeviceTemplates_Set",
      z
        .object({
          deviceTemplateId: deviceTemplateIdSchema,
          body: deviceTemplateBodySchema,
          ...commonShape,
        })
        .strict(),
      (parsed): Promise<DeviceTemplate> => client.setDeviceTemplate(parsed)
    ),
    defineTool(
      "list_device_template_devices",
      "Get devices for a template.",
      "GET",
      "/deviceTemplates/{device_template_id}/devices",
      "DeviceTemplates_ListDevices",
      z.object({ deviceTemplateId: deviceTemplateIdSchema, ...commonShape }).strict(),
      (parsed): Promise<DeviceCollection> => client.listDeviceTemplateDevices(parsed)
    ),
    defineTool(
      "get_merged_device_template",
      "Get a merged device template by ID.",
      "GET",
      "/deviceTemplates/{device_template_id}/merged",
      "DeviceTemplates_GetMerged",
      z.object({ deviceTemplateId: deviceTemplateIdSchema, ...commonShape }).strict(),
      (parsed): Promise<DeviceTemplate> => client.getMergedDeviceTemplate(parsed)
    ),
    defineTool(
      "list_devices",
      "Get the list of devices in an application.",
      "GET",
      "/devices",
      "Devices_List",
      commonSchema,
      (parsed): Promise<DeviceCollection> => client.listDevices(parsed)
    ),
    defineTool(
      "remove_device",
      "Delete an existing device by device ID.",
      "DELETE",
      "/devices/{device_id}",
      "Devices_Remove",
      z.object({ deviceId: deviceIdSchema, ...commonShape }).strict(),
      async (parsed): Promise<void> => client.removeDevice(parsed)
    ),
    defineTool(
      "get_device",
      "Get details about an existing device by device ID.",
      "GET",
      "/devices/{device_id}",
      "Devices_Get",
      z.object({ deviceId: deviceIdSchema, ...commonShape }).strict(),
      (parsed): Promise<Device> => client.getDevice(parsed)
    ),
    defineTool(
      "set_device",
      "Create a new device or update an existing one by device ID.",
      "PUT",
      "/devices/{device_id}",
      "Devices_Set",
      z.object({ deviceId: deviceIdSchema, body: deviceBodySchema, ...commonShape }).strict(),
      (parsed): Promise<Device> => client.setDevice(parsed)
    ),
    defineTool(
      "get_device_cloud_properties",
      "Get all cloud property values of a device by device ID.",
      "GET",
      "/devices/{device_id}/cloudProperties",
      "Devices_GetCloudProperties",
      z.object({ deviceId: deviceIdSchema, ...commonShape }).strict(),
      (parsed): Promise<DeviceCloudProperties> => client.getDeviceCloudProperties(parsed)
    ),
    defineTool(
      "update_device_cloud_properties",
      "Update all cloud property values of a device by device ID.",
      "PUT",
      "/devices/{device_id}/cloudProperties",
      "Devices_UpdateCloudProperties",
      z
        .object({
          deviceId: deviceIdSchema,
          body: jsonObjectSchema.describe("Device cloud properties"),
          ...commonShape,
        })
        .strict(),
      (parsed): Promise<DeviceCloudProperties> => client.updateDeviceCloudProperties(parsed)
    ),
    defineTool(
      "get_device_command_history",
      "Get device command history.",
      "GET",
      "/devices/{device_id}/components/{component_name}/commands/{command_name}",
      "Devices_GetCommandHistory",
      z
        .object({
          deviceId: deviceIdSchema,
          componentName: componentNameSchema,
          commandName: commandNameSchema,
          ...commonShape,
        })
        .strict(),
      (parsed): Promise<DeviceCommandCollection> => client.getDeviceCommandHistory(parsed)
    ),
    defineTool(
      "execute_device_command",
      "Execute a command on a device.",
      "POST",
      "/devices/{device_id}/components/{component_name}/commands/{command_name}",
      "Devices_ExecuteCommand",
      z
        .object({
          deviceId: deviceIdSchema,
          componentName: componentNameSchema,
          commandName: commandNameSchema,
          body: deviceCommandBodySchema,
          ...commonShape,
        })
        .strict(),
      (parsed): Promise<DeviceCommand> => client.executeDeviceCommand(parsed)
    ),
    defineTool(
      "get_device_component_properties",
      "Get device properties for a specific component.",
      "GET",
      "/devices/{device_id}/components/{component_name}/properties",
      "Devices_GetComponentProperties",
      z.object({ deviceId: deviceIdSchema, componentName: componentNameSchema, ...commonShape }).strict(),
      (parsed): Promise<DeviceProperties> => client.getDeviceComponentProperties(parsed)
    ),
    defineTool(
      "update_device_component_properties",
      "Update device properties for a specific component.",
      "PUT",
      "/devices/{device_id}/components/{component_name}/properties",
      "Devices_UpdateComponentProperties",
      z
        .object({
          deviceId: deviceIdSchema,
          componentName: componentNameSchema,
          body: jsonObjectSchema.describe("Device properties"),
          ...commonShape,
        })
        .strict(),
      (parsed): Promise<DeviceProperties> => client.updateDeviceComponentProperties(parsed)
    ),
    defineTool(
      "get_device_telemetry_value",
      "Get device telemetry value.",
      "GET",
      "/devices/{device_id}/components/{component_name}/telemetry/{telemetry_name}",
      "Devices_GetTelemetryValue",
      z
        .object({
          deviceId: deviceIdSchema,
          componentName: componentNameSchema,
          telemetryName: telemetryNameSchema,
          ...commonShape,
        })
        .strict(),
      (parsed): Promise<Value> => client.getDeviceTelemetryValue(parsed)
    ),
    defineTool(
      "get_device_credentials",
      "Get device credentials.",
      "GET",
      "/devices/{device_id}/credentials",
      "Devices_GetCredentials",
      z.object({ deviceId: deviceIdSchema, ...commonShape }).strict(),
      (parsed): Promise<DeviceCredentials> => client.getDeviceCredentials(parsed)
    ),
    defineTool(
      "get_device_properties",
      "Get all property values of a device by device ID.",
      "GET",
      "/devices/{device_id}/properties",
      "Devices_GetProperties",
      z.object({ deviceId: deviceIdSchema, ...commonShape }).strict(),
      (parsed): Promise<DeviceProperties> => client.getDeviceProperties(parsed)
    ),
    defineTool(
      "update_device_properties",
      "Update all property values of a device by device ID.",
      "PUT",
      "/devices/{device_id}/properties",
      "Devices_UpdateProperties",
      z
        .object({
          deviceId: deviceIdSchema,
          body: jsonObjectSchema.describe("Device properties"),
          ...commonShape,
        })
        .strict(),
      (parsed): Promise<DeviceProperties> => client.updateDeviceProperties(parsed)
    ),
    defineTool(
      "list_roles",
      "Get the list of roles in an application.",
      "GET",
      "/roles",
      "Roles_List",
      commonSchema,
      (parsed): Promise<RoleCollection> => client.listRoles(parsed)
    ),
    defineTool(
      "get_role",
      "Get a role by ID.",
      "GET",
      "/roles/{role_id}",
      "Roles_Get",
      z.object({ roleId: roleIdSchema, ...commonShape }).strict(),
      (parsed): Promise<Role> => client.getRole(parsed)
    ),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: IotCentralClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new IotCentralClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new IotCentralClient());

export type { ClientOptions };
