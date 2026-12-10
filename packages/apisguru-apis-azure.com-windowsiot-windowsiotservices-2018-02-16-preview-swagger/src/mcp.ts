import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DeviceService,
  type DeviceServiceDescriptionListResult,
  type DeviceServiceNameAvailabilityInfo,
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

/** Semantic MCP server exposing every operation of the Device Services provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-windowsiot-windowsiotservices-2018-02-16-preview-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.WindowsIoT/operations";
const CHECK_NAME_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.WindowsIoT/checkDeviceServiceNameAvailability";
const SUBSCRIPTION_SERVICES_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.WindowsIoT/deviceServices";
const GROUP_SERVICES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.WindowsIoT/deviceServices";
const ITEM_PATH = `${GROUP_SERVICES_PATH}/{deviceName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The version of the API, e.g. 2018-02-16-preview (defaults to the client value)");

const subscriptionIdSchema = z.string().min(1).describe("The subscription identifier");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the Windows IoT Device Service");

const deviceNameSchema = z.string().min(1).describe("The name of the Windows IoT Device Service");

const ifMatchSchema = z
  .string()
  .optional()
  .describe("ETag of the Windows IoT Device Service; required to update an existing service");

const deviceServicePropertiesSchema = z
  .object({
    adminDomainName: z.string().optional().describe("Windows IoT Device Service OEM AAD domain"),
    billingDomainName: z.string().optional().describe("Windows IoT Device Service ODM AAD domain"),
    notes: z.string().optional().describe("Windows IoT Device Service notes"),
    quantity: z.number().int().optional().describe("Windows IoT Device Service device allocation"),
    startDate: z.string().optional().describe("Windows IoT Device Service start date"),
  })
  .strict();

const deviceServiceSchema = z
  .object({
    id: z.string().optional().describe("Fully qualified resource Id for the resource"),
    name: z.string().optional().describe("The name of the resource"),
    type: z.string().optional().describe("The type of the resource"),
    location: z.string().optional().describe("The Azure Region where the resource lives"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    etag: z.string().optional().describe("The Etag of the Windows IoT Device Service"),
    properties: deviceServicePropertiesSchema.optional(),
  })
  .strict();

const listSchema = z.object({ apiVersion: apiVersionSchema }).strict();

const subscriptionListSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const groupListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const itemReadSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    deviceName: deviceNameSchema,
    ifMatch: ifMatchSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const itemWriteSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    deviceName: deviceNameSchema,
    ifMatch: ifMatchSchema,
    apiVersion: apiVersionSchema,
    body: deviceServiceSchema.describe("The Windows IoT Device Service metadata and security metadata"),
  })
  .strict();

const checkNameSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
    body: z
      .object({ name: z.string().min(1).describe("The name of the Windows IoT Device Service to check") })
      .strict()
      .describe("Set the name parameter to the Device Service name to check"),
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
      description: `Lists all of the available Windows IoT Services REST API operations from GET ${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
          input,
          async (parsed): Promise<OperationListResult> => client.operationsList({ ...parsed })
        ),
    },
    {
      name: "services_check_device_service_name_availability",
      description: `Checks whether a Windows IoT Device Service name is available via POST ${CHECK_NAME_PATH}.`,
      method: "POST",
      path: CHECK_NAME_PATH,
      operationId: "Services_CheckDeviceServiceNameAvailability",
      inputSchema: checkNameSchema,
      handler: (input) =>
        run(
          checkNameSchema,
          input,
          async (parsed): Promise<DeviceServiceNameAvailabilityInfo> =>
            client.servicesCheckDeviceServiceNameAvailability({ ...parsed })
        ),
    },
    {
      name: "services_list",
      description: `Gets all the Windows IoT Device Services in a subscription from GET ${SUBSCRIPTION_SERVICES_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_SERVICES_PATH,
      operationId: "Services_List",
      inputSchema: subscriptionListSchema,
      handler: (input) =>
        run(
          subscriptionListSchema,
          input,
          async (parsed): Promise<DeviceServiceDescriptionListResult> => client.servicesList({ ...parsed })
        ),
    },
    {
      name: "services_list_by_resource_group",
      description: `Gets all the Windows IoT Device Services in a resource group from GET ${GROUP_SERVICES_PATH}.`,
      method: "GET",
      path: GROUP_SERVICES_PATH,
      operationId: "Services_ListByResourceGroup",
      inputSchema: groupListSchema,
      handler: (input) =>
        run(
          groupListSchema,
          input,
          async (parsed): Promise<DeviceServiceDescriptionListResult> =>
            client.servicesListByResourceGroup({ ...parsed })
        ),
    },
    {
      name: "services_get",
      description: `Gets the non-security related metadata of a Windows IoT Device Service from GET ${ITEM_PATH}.`,
      method: "GET",
      path: ITEM_PATH,
      operationId: "Services_Get",
      inputSchema: itemReadSchema,
      handler: (input) =>
        run(
          itemReadSchema,
          input,
          async (parsed): Promise<DeviceService> => client.servicesGet({ ...parsed })
        ),
    },
    {
      name: "services_create_or_update",
      description: `Creates or updates the metadata of a Windows IoT Device Service via PUT ${ITEM_PATH}.`,
      method: "PUT",
      path: ITEM_PATH,
      operationId: "Services_CreateOrUpdate",
      inputSchema: itemWriteSchema,
      handler: (input) =>
        run(
          itemWriteSchema,
          input,
          async (parsed): Promise<DeviceService> => client.servicesCreateOrUpdate({ ...parsed })
        ),
    },
    {
      name: "services_update",
      description: `Updates the metadata of a Windows IoT Device Service via PATCH ${ITEM_PATH}.`,
      method: "PATCH",
      path: ITEM_PATH,
      operationId: "Services_Update",
      inputSchema: itemWriteSchema,
      handler: (input) =>
        run(
          itemWriteSchema,
          input,
          async (parsed): Promise<DeviceService> => client.servicesUpdate({ ...parsed })
        ),
    },
    {
      name: "services_delete",
      description: `Deletes a Windows IoT Device Service via DELETE ${ITEM_PATH}.`,
      method: "DELETE",
      path: ITEM_PATH,
      operationId: "Services_Delete",
      inputSchema: itemReadSchema,
      handler: (input) =>
        run(
          itemReadSchema,
          input,
          async (parsed): Promise<DeviceService | undefined> => client.servicesDelete({ ...parsed })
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
