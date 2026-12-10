import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type NameAvailability,
  type OperationList,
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

/** Semantic MCP server exposing every operation of Azure SignalR. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-signalr-2018-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.SignalRService/operations";
const SUBSCRIPTION_LIST_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.SignalRService/SignalR";
const CHECK_NAME_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.SignalRService/locations/{location}/checkNameAvailability";
const USAGES_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.SignalRService/locations/{location}/usages";
const GROUP_LIST_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/SignalR";
const KEYS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/SignalR/{resourceName}/listKeys";
const REGENERATE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/SignalR/{resourceName}/regenerateKey";
const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/signalR/{resourceName}";
const RESTART_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/signalR/{resourceName}/restart";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client Api Version (defaults to 2018-10-01)");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Gets subscription Id which uniquely identify the Microsoft Azure subscription");

const locationSchema = z.string().min(1).describe("The region, for example eastus");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource");

const resourceNameSchema = z.string().min(1).describe("The name of the SignalR resource");

const commonShape = { apiVersion: apiVersionSchema };

const subscriptionShape = { subscriptionId: subscriptionIdSchema, ...commonShape };

const locationShape = { ...subscriptionShape, location: locationSchema };

const groupShape = { ...subscriptionShape, resourceGroupName: resourceGroupNameSchema };

const serviceShape = { ...groupShape, resourceName: resourceNameSchema };

const operationsSchema = z.object({ ...commonShape }).strict();

const listBySubscriptionSchema = z.object({ ...subscriptionShape }).strict();

const checkNameAvailabilitySchema = z
  .object({
    ...locationShape,
    body: z
      .object({
        name: z.string().min(1).describe("The SignalR service name to validate"),
        type: z.string().min(1).describe('The resource type, always "Microsoft.SignalRService/SignalR"'),
      })
      .strict()
      .describe("Parameters supplied to the operation"),
  })
  .strict();

const usagesSchema = z.object({ ...locationShape }).strict();

const listByResourceGroupSchema = z.object({ ...groupShape }).strict();

const listKeysSchema = z.object({ ...serviceShape }).strict();

const regenerateKeySchema = z
  .object({
    ...serviceShape,
    body: z
      .object({
        keyType: z
          .enum(["Primary", "Secondary"])
          .optional()
          .describe("The keyType to regenerate, either primary or secondary"),
      })
      .strict()
      .optional()
      .describe("Parameter that describes the Regenerate Key Operation"),
  })
  .strict();

const deleteSchema = z.object({ ...serviceShape }).strict();

const getSchema = z.object({ ...serviceShape }).strict();

const resourceSkuSchema = z
  .object({
    name: z.string().min(1).describe("The name of the SKU, e.g. Standard_S1 or Free_F1"),
    tier: z.enum(["Free", "Basic", "Standard", "Premium"]).optional(),
    size: z.string().optional(),
    family: z.string().optional(),
    capacity: z.number().int().optional(),
  })
  .strict();

const propertiesSchema = z
  .object({
    hostNamePrefix: z.string().optional(),
    cors: z
      .object({ allowedOrigins: z.array(z.string()).optional() })
      .strict()
      .optional(),
    features: z
      .array(
        z
          .object({
            flag: z.enum(["ServiceMode", "EnableConnectivityLogs"]),
            value: z.string().min(1).max(128),
            properties: z.record(z.string()).optional(),
          })
          .strict()
      )
      .optional(),
  })
  .strict();

const updateParametersSchema = z
  .object({
    tags: z.record(z.string()).optional(),
    sku: resourceSkuSchema.optional(),
    properties: propertiesSchema.optional(),
  })
  .strict();

const updateSchema = z
  .object({
    ...serviceShape,
    body: updateParametersSchema.optional().describe("Parameters for the update operation"),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...serviceShape,
    body: updateParametersSchema
      .extend({ location: z.string().min(1).describe("Azure GEO region of the resource") })
      .describe("Parameters for the create or update operation"),
  })
  .strict();

const restartSchema = z.object({ ...serviceShape }).strict();

type OperationsInput = z.infer<typeof operationsSchema>;
type SubscriptionInput = z.infer<typeof listBySubscriptionSchema>;
type CheckNameInput = z.infer<typeof checkNameAvailabilitySchema>;
type UsagesInput = z.infer<typeof usagesSchema>;
type GroupInput = z.infer<typeof listByResourceGroupSchema>;
type ServiceInput = z.infer<typeof listKeysSchema>;
type RegenerateInput = z.infer<typeof regenerateKeySchema>;
type UpdateInput = z.infer<typeof updateSchema>;
type CreateInput = z.infer<typeof createOrUpdateSchema>;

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
      description: `Lists all available REST API operations of the Microsoft.SignalRService provider (GET ${OPERATIONS_PATH}).`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsSchema,
      handler: (input) =>
        run(operationsSchema, input, async (parsed: OperationsInput): Promise<OperationList> =>
          client.listOperations({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "signalr_list_by_subscription",
      description: `Handles requests to list all resources in a subscription (GET ${SUBSCRIPTION_LIST_PATH}).`,
      method: "GET",
      path: SUBSCRIPTION_LIST_PATH,
      operationId: "SignalR_ListBySubscription",
      inputSchema: listBySubscriptionSchema,
      handler: (input) =>
        run(
          listBySubscriptionSchema,
          input,
          async (parsed: SubscriptionInput): Promise<SignalRResourceList> =>
            client.listBySubscription({ ...parsed })
        ),
    },
    {
      name: "signalr_check_name_availability",
      description: `Checks that the SignalR name is valid and is not already in use (POST ${CHECK_NAME_PATH}).`,
      method: "POST",
      path: CHECK_NAME_PATH,
      operationId: "SignalR_CheckNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(checkNameAvailabilitySchema, input, async (parsed: CheckNameInput): Promise<NameAvailability> =>
          client.checkNameAvailability({ ...parsed })
        ),
    },
    {
      name: "usages_list",
      description: `Lists usage quotas for the Azure SignalR service by location (GET ${USAGES_PATH}).`,
      method: "GET",
      path: USAGES_PATH,
      operationId: "Usages_List",
      inputSchema: usagesSchema,
      handler: (input) =>
        run(usagesSchema, input, async (parsed: UsagesInput): Promise<SignalRUsageList> =>
          client.listUsages({ ...parsed })
        ),
    },
    {
      name: "signalr_list_by_resource_group",
      description: `Handles requests to list all resources in a resource group (GET ${GROUP_LIST_PATH}).`,
      method: "GET",
      path: GROUP_LIST_PATH,
      operationId: "SignalR_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(listByResourceGroupSchema, input, async (parsed: GroupInput): Promise<SignalRResourceList> =>
          client.listByResourceGroup({ ...parsed })
        ),
    },
    {
      name: "signalr_list_keys",
      description: `Gets the access keys of the SignalR resource (POST ${KEYS_PATH}).`,
      method: "POST",
      path: KEYS_PATH,
      operationId: "SignalR_ListKeys",
      inputSchema: listKeysSchema,
      handler: (input) =>
        run(listKeysSchema, input, async (parsed: ServiceInput): Promise<SignalRKeys> =>
          client.listKeys({ ...parsed })
        ),
    },
    {
      name: "signalr_regenerate_key",
      description: `Regenerates a SignalR service access key (POST ${REGENERATE_PATH}).`,
      method: "POST",
      path: REGENERATE_PATH,
      operationId: "SignalR_RegenerateKey",
      inputSchema: regenerateKeySchema,
      handler: (input) =>
        run(regenerateKeySchema, input, async (parsed: RegenerateInput): Promise<SignalRKeys> =>
          client.regenerateKey({ ...parsed })
        ),
    },
    {
      name: "signalr_delete",
      description: `Deletes a SignalR service (DELETE ${SERVICE_PATH}).`,
      method: "DELETE",
      path: SERVICE_PATH,
      operationId: "SignalR_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed: ServiceInput): Promise<void> =>
          client.deleteResource({ ...parsed })
        ),
    },
    {
      name: "signalr_get",
      description: `Gets the SignalR service and its properties (GET ${SERVICE_PATH}).`,
      method: "GET",
      path: SERVICE_PATH,
      operationId: "SignalR_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed: ServiceInput): Promise<SignalRResource> =>
          client.getResource({ ...parsed })
        ),
    },
    {
      name: "signalr_update",
      description: `Updates an existing SignalR service (PATCH ${SERVICE_PATH}).`,
      method: "PATCH",
      path: SERVICE_PATH,
      operationId: "SignalR_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed: UpdateInput): Promise<SignalRResource> =>
          client.updateResource({ ...parsed })
        ),
    },
    {
      name: "signalr_create_or_update",
      description: `Creates a new SignalR service or updates an existing one (PUT ${SERVICE_PATH}).`,
      method: "PUT",
      path: SERVICE_PATH,
      operationId: "SignalR_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed: CreateInput): Promise<SignalRResource> =>
          client.createOrUpdate({ ...parsed })
        ),
    },
    {
      name: "signalr_restart",
      description: `Restarts a SignalR service (POST ${RESTART_PATH}).`,
      method: "POST",
      path: RESTART_PATH,
      operationId: "SignalR_Restart",
      inputSchema: restartSchema,
      handler: (input) =>
        run(restartSchema, input, async (parsed: ServiceInput): Promise<void> =>
          client.restart({ ...parsed })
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
