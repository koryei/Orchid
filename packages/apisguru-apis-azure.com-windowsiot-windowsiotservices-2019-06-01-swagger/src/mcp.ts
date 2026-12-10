import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DeviceService,
  type DeviceServiceDescriptionListResult,
  type DeviceServiceNameAvailabilityInfo,
  type DeviceServiceProperties,
  type OperationListResult,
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

/** Semantic MCP server exposing every operation of the Windows IoT API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-windowsiot-windowsiotservices-2019-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.WindowsIoT/operations";
const CHECK_NAME_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.WindowsIoT/checkDeviceServiceNameAvailability";
const SERVICES_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.WindowsIoT/deviceServices";
const GROUP_SERVICES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.WindowsIoT/deviceServices";
const DEVICE_PATH = `${GROUP_SERVICES_PATH}/{deviceName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-06-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription identifier");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the Windows IoT Device Service");

const deviceNameSchema = z
  .string()
  .min(1)
  .describe("The name of the Windows IoT Device Service");

const ifMatchSchema = z
  .string()
  .min(1)
  .optional()
  .describe("ETag of the device service, required to update an existing one");

const deviceServicePropertiesSchema = z
  .object({
    adminDomainName: z.string().describe("Windows IoT Device Service OEM AAD domain").optional(),
    billingDomainName: z.string().describe("Windows IoT Device Service ODM AAD domain").optional(),
    notes: z.string().describe("Windows IoT Device Service notes").optional(),
    quantity: z.number().int().describe("Windows IoT Device Service device allocation").optional(),
    startDate: z
      .string()
      .describe("Windows IoT Device Service start date (read-only, date-time)")
      .optional(),
  })
  .strict()
  .describe("The Windows IoT Device Service metadata");

const operationsListSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const checkNameAvailabilitySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    body: z
      .object({ name: z.string().min(1).describe("The name to check") })
      .strict()
      .describe("Set name to the Windows IoT Device Service name to check"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const servicesListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const listByResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const deviceReadSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    deviceName: deviceNameSchema,
    ifMatch: ifMatchSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const deviceWriteSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    deviceName: deviceNameSchema,
    ifMatch: ifMatchSchema,
    body: deviceServicePropertiesSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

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
      name: "operations_list",
      description:
        "Lists all of the available Windows IoT Services REST API operations from GET " + OPERATIONS_PATH,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(
          operationsListSchema,
          input,
          async (parsed): Promise<OperationListResult> =>
            client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "services_check_device_service_name_availability",
      description:
        "Checks whether a Windows IoT Device Service name is available from POST " + CHECK_NAME_PATH,
      method: "POST",
      path: CHECK_NAME_PATH,
      operationId: "Services_CheckDeviceServiceNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(
          checkNameAvailabilitySchema,
          input,
          async (parsed): Promise<DeviceServiceNameAvailabilityInfo> =>
            client.checkDeviceServiceNameAvailability({
              subscriptionId: parsed.subscriptionId,
              body: parsed.body,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "services_list",
      description:
        "Gets all the Windows IoT Device Services in a subscription from GET " + SERVICES_PATH,
      method: "GET",
      path: SERVICES_PATH,
      operationId: "Services_List",
      inputSchema: servicesListSchema,
      handler: (input) =>
        run(
          servicesListSchema,
          input,
          async (parsed): Promise<DeviceServiceDescriptionListResult> =>
            client.servicesList({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "services_list_by_resource_group",
      description:
        "Gets all the Windows IoT Device Services in a resource group from GET " + GROUP_SERVICES_PATH,
      method: "GET",
      path: GROUP_SERVICES_PATH,
      operationId: "Services_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(
          listByResourceGroupSchema,
          input,
          async (parsed): Promise<DeviceServiceDescriptionListResult> =>
            client.servicesListByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "services_delete",
      description: "Deletes a Windows IoT Device Service from DELETE " + DEVICE_PATH,
      method: "DELETE",
      path: DEVICE_PATH,
      operationId: "Services_Delete",
      inputSchema: deviceReadSchema,
      handler: (input) =>
        run(
          deviceReadSchema,
          input,
          async (parsed): Promise<DeviceService | undefined> =>
            client.servicesDelete({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              deviceName: parsed.deviceName,
              ifMatch: parsed.ifMatch,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "services_get",
      description:
        "Gets the non-security related metadata of a Windows IoT Device Service from GET " + DEVICE_PATH,
      method: "GET",
      path: DEVICE_PATH,
      operationId: "Services_Get",
      inputSchema: deviceReadSchema,
      handler: (input) =>
        run(
          deviceReadSchema,
          input,
          async (parsed): Promise<DeviceService> =>
            client.servicesGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              deviceName: parsed.deviceName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "services_update",
      description: "Updates the metadata of a Windows IoT Device Service from PATCH " + DEVICE_PATH,
      method: "PATCH",
      path: DEVICE_PATH,
      operationId: "Services_Update",
      inputSchema: deviceWriteSchema,
      handler: (input) =>
        run(
          deviceWriteSchema,
          input,
          async (parsed): Promise<DeviceService> =>
            client.servicesUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              deviceName: parsed.deviceName,
              ifMatch: parsed.ifMatch,
              body: parsed.body as DeviceServiceProperties,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "services_create_or_update",
      description:
        "Creates or updates the metadata of a Windows IoT Device Service from PUT " + DEVICE_PATH,
      method: "PUT",
      path: DEVICE_PATH,
      operationId: "Services_CreateOrUpdate",
      inputSchema: deviceWriteSchema,
      handler: (input) =>
        run(
          deviceWriteSchema,
          input,
          async (parsed): Promise<DeviceService> =>
            client.servicesCreateOrUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              deviceName: parsed.deviceName,
              ifMatch: parsed.ifMatch,
              body: parsed.body as DeviceServiceProperties,
              apiVersion: parsed.apiVersion,
            })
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

export type { ClientOptions };
