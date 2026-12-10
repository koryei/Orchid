import { z } from "zod";
import {
  ApiError,
  SignalRClient,
  type NameAvailability,
  type OperationList,
  type OperationOutcome,
  type SignalRKeys,
  type SignalRResource,
  type SignalRResourceList,
  type SignalRUsageList,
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

/** Semantic MCP server exposing every operation of the Azure SignalR API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-signalr-2018-03-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription ID which uniquely identifies the Microsoft Azure subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource.");
const resourceNameSchema = z.string().min(1).describe("The name of the SignalR resource.");
const locationSchema = z.string().min(1).describe('The Azure region, e.g. "eastus".');

const resourceSkuSchema = z
  .object({
    capacity: z.number().int().optional().describe("The number of instances of the resource."),
    family: z.string().optional().describe("The hardware generation of the SKU."),
    name: z.string().describe("The SKU name, e.g. Standard_S1."),
    size: z.string().optional().describe("The standalone size code of the SKU."),
    tier: z
      .enum(["Free", "Basic", "Standard", "Premium"])
      .optional()
      .describe("The pricing tier of the SKU."),
  })
  .strict();

const createOrUpdatePropertiesSchema = z
  .object({
    hostNamePrefix: z.string().optional().describe("Prefix for the hostName of the SignalR service."),
  })
  .strict();

const updateParametersSchema = z
  .object({
    properties: createOrUpdatePropertiesSchema.optional().describe("Resource properties to update."),
    sku: resourceSkuSchema.optional().describe("The billing information of the resource."),
    tags: z.record(z.string()).optional().describe("Key/value pairs describing the resource."),
  })
  .strict();

const createParametersSchema = z
  .object({
    location: z.string().min(1).describe("The Azure GEO region of the resource."),
    properties: createOrUpdatePropertiesSchema.optional().describe("Resource properties."),
    sku: resourceSkuSchema.optional().describe("The billing information of the resource."),
    tags: z.record(z.string()).optional().describe("Key/value pairs describing the resource."),
  })
  .strict();

const regenerateKeyParametersSchema = z
  .object({
    keyType: z
      .enum(["Primary", "Secondary"])
      .optional()
      .describe("The key type to regenerate; both keys cannot be regenerated at once."),
  })
  .strict();

const nameAvailabilityParametersSchema = z
  .object({
    name: z.string().min(1).describe("The SignalR service name to validate."),
    type: z.string().min(1).describe("The resource type, always Microsoft.SignalRService/SignalR."),
  })
  .strict();

const emptySchema = z.object({}).strict();

const subscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const locationInputSchema = z
  .object({ subscriptionId: subscriptionIdSchema, location: locationSchema })
  .strict();

const resourceGroupSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const resourceKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
  })
  .strict();

const checkNameAvailabilitySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    body: nameAvailabilityParametersSchema.describe("Parameters supplied to the operation."),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    body: createParametersSchema.describe("Parameters for the create or update operation."),
  })
  .strict();

const updateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    body: updateParametersSchema.describe("Parameters for the update operation."),
  })
  .strict();

const regenerateKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    body: regenerateKeyParametersSchema.describe("Parameter that describes the regenerate key operation."),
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
export function createMcpTools(client: SignalRClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all of the available REST API operations of the Microsoft.SignalRService provider.",
      method: "GET",
      path: "/providers/Microsoft.SignalRService/operations",
      operationId: "Operations_List",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<OperationList> => client.listOperations()),
    },
    {
      name: "signalr_list_by_subscription",
      description: "Handles requests to list all SignalR resources in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.SignalRService/SignalR",
      operationId: "SignalR_ListBySubscription",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<SignalRResourceList> => client.listBySubscription(parsed.subscriptionId)
        ),
    },
    {
      name: "signalr_check_name_availability",
      description: "Checks that the SignalR name is valid and is not already in use.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.SignalRService/locations/{location}/checkNameAvailability",
      operationId: "SignalR_CheckNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(
          checkNameAvailabilitySchema,
          input,
          async (parsed): Promise<NameAvailability> =>
            client.checkNameAvailability(parsed.subscriptionId, parsed.location, parsed.body)
        ),
    },
    {
      name: "usages_list",
      description: "List usage quotas for Azure SignalR service by location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.SignalRService/locations/{location}/usages",
      operationId: "Usages_List",
      inputSchema: locationInputSchema,
      handler: (input) =>
        run(
          locationInputSchema,
          input,
          async (parsed): Promise<SignalRUsageList> => client.listUsages(parsed.subscriptionId, parsed.location)
        ),
    },
    {
      name: "signalr_list_by_resource_group",
      description: "Handles requests to list all SignalR resources in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/SignalR",
      operationId: "SignalR_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(
          resourceGroupSchema,
          input,
          async (parsed): Promise<SignalRResourceList> =>
            client.listByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "signalr_delete",
      description: "Operation to delete a SignalR service.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/SignalR/{resourceName}",
      operationId: "SignalR_Delete",
      inputSchema: resourceKeySchema,
      handler: (input) =>
        run(
          resourceKeySchema,
          input,
          async (parsed): Promise<OperationOutcome<void>> =>
            client.delete(parsed.subscriptionId, parsed.resourceGroupName, parsed.resourceName)
        ),
    },
    {
      name: "signalr_get",
      description: "Get the SignalR service and its properties.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/SignalR/{resourceName}",
      operationId: "SignalR_Get",
      inputSchema: resourceKeySchema,
      handler: (input) =>
        run(
          resourceKeySchema,
          input,
          async (parsed): Promise<SignalRResource> =>
            client.get(parsed.subscriptionId, parsed.resourceGroupName, parsed.resourceName)
        ),
    },
    {
      name: "signalr_update",
      description: "Operation to update an existing SignalR service.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/SignalR/{resourceName}",
      operationId: "SignalR_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(
          updateSchema,
          input,
          async (parsed): Promise<OperationOutcome<SignalRResource>> =>
            client.update(parsed.subscriptionId, parsed.resourceGroupName, parsed.resourceName, parsed.body)
        ),
    },
    {
      name: "signalr_create_or_update",
      description: "Create a new SignalR service or update an existing one.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/SignalR/{resourceName}",
      operationId: "SignalR_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<OperationOutcome<SignalRResource>> =>
            client.createOrUpdate(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.resourceName,
              parsed.body
            )
        ),
    },
    {
      name: "signalr_list_keys",
      description: "Get the access keys of the SignalR resource.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/SignalR/{resourceName}/listKeys",
      operationId: "SignalR_ListKeys",
      inputSchema: resourceKeySchema,
      handler: (input) =>
        run(
          resourceKeySchema,
          input,
          async (parsed): Promise<SignalRKeys> =>
            client.listKeys(parsed.subscriptionId, parsed.resourceGroupName, parsed.resourceName)
        ),
    },
    {
      name: "signalr_regenerate_key",
      description:
        "Regenerate the SignalR service access key; primary and secondary keys cannot be regenerated at the same time.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/SignalR/{resourceName}/regenerateKey",
      operationId: "SignalR_RegenerateKey",
      inputSchema: regenerateKeySchema,
      handler: (input) =>
        run(
          regenerateKeySchema,
          input,
          async (parsed): Promise<SignalRKeys> =>
            client.regenerateKey(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.resourceName,
              parsed.body
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SignalRClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SignalRClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SignalRClient());
