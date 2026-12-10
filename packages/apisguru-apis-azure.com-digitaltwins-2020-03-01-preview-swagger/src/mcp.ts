import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CheckNameRequest,
  type CheckNameResult,
  type DigitalTwinsDescription,
  type DigitalTwinsDescriptionListResult,
  type DigitalTwinsEndpointResource,
  type DigitalTwinsEndpointResourceListResult,
  type DigitalTwinsIntegrationResourceListResult,
  type DigitalTwinsPatchDescription,
  type IntegrationResource,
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

/** Semantic MCP server exposing every operation of the Azure Digital Twins Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-digitaltwins-2020-03-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.DigitalTwins";
const INSTANCES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DigitalTwins/digitalTwinsInstances";
const INSTANCE = `${INSTANCES}/{resourceName}`;
const ENDPOINT = `${INSTANCE}/endpoints/{endpointName}`;
const INTEGRATION = "/{scope}/providers/Microsoft.DigitalTwins/integrationResources/{integrationResourceName}";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription identifier (UUID of an Azure subscription)");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2020-03-01-preview)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group that contains the DigitalTwinsInstance");

const resourceNameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/)
  .describe("The name of the DigitalTwinsInstance");

const endpointNameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9._-]+$/)
  .describe("Name of the endpoint resource");

const locationSchema = z
  .string()
  .min(3)
  .max(64)
  .regex(/^[A-Za-z0-9]+$/)
  .describe("Location of the DigitalTwinsInstance, for example WestUS");

const scopeSchema = z
  .string()
  .min(1)
  .max(1024)
  .regex(/^[A-Za-z0-9._/-]+$/)
  .refine((value) => !value.split("/").some((segment) => segment === "." || segment === ".."), {
    message: "scope must not contain path traversal segments",
  })
  .describe(
    "The scope of the Digital Twins integration; has to be an IoTHub resource such as subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IoTHubs/{resourceName}"
  );

const integrationResourceNameSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("Name of the IoTHub and DigitalTwinsInstance integration instance");

const tagsSchema = z.record(z.string()).describe("Resource tags as a string map");

const instancePropertiesSchema = z
  .object({
    createdTime: z.string().min(1).optional().describe("Time when DigitalTwinsInstance was created"),
    lastUpdatedTime: z.string().min(1).optional().describe("Time when DigitalTwinsInstance was last updated"),
    hostName: z.string().min(1).optional().describe("Api endpoint to work with DigitalTwinsInstance"),
  })
  .strict();

const skuSchema = z
  .object({
    name: z.literal("F1").describe("The name of the SKU"),
  })
  .strict();

const instanceBodySchema = z
  .object({
    location: z.string().min(1).describe("The resource location"),
    sku: skuSchema,
    tags: tagsSchema.optional(),
    properties: instancePropertiesSchema.optional(),
  })
  .strict();

const patchBodySchema = z
  .object({
    tags: tagsSchema.optional(),
  })
  .strict();

const checkNameBodySchema = z
  .object({
    name: z.string().min(1).describe("Resource name to check"),
    type: z
      .literal("Microsoft.DigitalTwins/digitalTwinsInstances")
      .describe("The type of resource, Microsoft.DigitalTwins/digitalTwinsInstances"),
  })
  .strict();

const endpointPropertiesSchema = z
  .object({
    endpointType: z.enum(["EventHub", "EventGrid", "ServiceBus"]).describe("The type of Digital Twins endpoint"),
    tags: tagsSchema.optional(),
    primaryConnectionString: z.string().min(1).optional().describe("ServiceBus primary connection string"),
    secondaryConnectionString: z.string().min(1).optional().describe("ServiceBus secondary connection string"),
    "connectionString-PrimaryKey": z.string().min(1).optional().describe("EventHub primary connection string"),
    "connectionString-SecondaryKey": z.string().min(1).optional().describe("EventHub secondary connection string"),
    TopicEndpoint: z.string().min(1).optional().describe("EventGrid topic endpoint"),
    accessKey1: z.string().min(1).optional().describe("EventGrid primary access key"),
    accessKey2: z.string().min(1).optional().describe("EventGrid secondary access key"),
  })
  .strict();

const endpointBodySchema = z
  .object({
    properties: endpointPropertiesSchema,
  })
  .strict();

const integrationPropertiesSchema = z
  .object({
    resourceId: z.string().min(1).optional().describe("Fully qualified resource identifier of the DigitalTwins resource"),
  })
  .strict();

const integrationBodySchema = z
  .object({
    properties: integrationPropertiesSchema.optional(),
  })
  .strict();

const subscriptionOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const instanceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const endpointSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    endpointName: endpointNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const integrationSchema = z
  .object({
    scope: scopeSchema,
    integrationResourceName: integrationResourceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const checkNameSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    name: z.string().min(1).describe("DigitalTwinsInstance name to check"),
    type: z
      .literal("Microsoft.DigitalTwins/digitalTwinsInstances")
      .optional()
      .describe("The resource type of the DigitalTwinsInstance"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const createInstanceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    instance: instanceBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateInstanceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    patch: patchBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createEndpointSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    endpointName: endpointNameSchema,
    endpoint: endpointBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createIntegrationSchema = z
  .object({
    scope: scopeSchema,
    integrationResourceName: integrationResourceNameSchema,
    integration: integrationBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const checkNameRequestSchema = checkNameBodySchema;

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
      description: "Lists all of the available DigitalTwins service REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.DigitalTwins/operations",
      operationId: "Operations_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<OperationListResult> =>
          client.listOperations({ apiVersion: parsed.apiVersion, subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "digital_twins_list",
      description: "Get all the DigitalTwinsInstances in a subscription.",
      method: "GET",
      path: `${SUBSCRIPTION_BASE}/digitalTwinsInstances`,
      operationId: "DigitalTwins_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<DigitalTwinsDescriptionListResult> =>
          client.listDigitalTwinsInstances({
            apiVersion: parsed.apiVersion,
            subscriptionId: parsed.subscriptionId,
          })
        ),
    },
    {
      name: "digital_twins_check_name_availability",
      description: "Check if a DigitalTwinsInstance name is available.",
      method: "POST",
      path: `${SUBSCRIPTION_BASE}/locations/{location}/checkNameAvailability`,
      operationId: "DigitalTwins_CheckNameAvailability",
      inputSchema: checkNameSchema,
      handler: (input) =>
        run(checkNameSchema, input, async (parsed): Promise<CheckNameResult> => {
          const body: CheckNameRequest = checkNameRequestSchema.parse({
            name: parsed.name,
            type: parsed.type ?? "Microsoft.DigitalTwins/digitalTwinsInstances",
          });
          return client.checkNameAvailability(parsed.location, body, {
            apiVersion: parsed.apiVersion,
            subscriptionId: parsed.subscriptionId,
          });
        }),
    },
    {
      name: "digital_twins_list_by_resource_group",
      description: "Get all the DigitalTwinsInstances in a resource group.",
      method: "GET",
      path: INSTANCES,
      operationId: "DigitalTwins_ListByResourceGroup",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<DigitalTwinsDescriptionListResult> =>
          client.listByResourceGroup(parsed.resourceGroupName, {
            apiVersion: parsed.apiVersion,
            subscriptionId: parsed.subscriptionId,
          })
        ),
    },
    {
      name: "digital_twins_delete",
      description: "Delete a DigitalTwinsInstance (long running operation).",
      method: "DELETE",
      path: INSTANCE,
      operationId: "DigitalTwins_Delete",
      inputSchema: instanceSchema,
      handler: (input) =>
        run(instanceSchema, input, async (parsed): Promise<DigitalTwinsDescription | null> => {
          const result = await client.deleteDigitalTwinsInstance(
            { resourceGroupName: parsed.resourceGroupName, resourceName: parsed.resourceName },
            { apiVersion: parsed.apiVersion, subscriptionId: parsed.subscriptionId }
          );
          return result ?? null;
        }),
    },
    {
      name: "digital_twins_get",
      description: "Get a DigitalTwinsInstance resource.",
      method: "GET",
      path: INSTANCE,
      operationId: "DigitalTwins_Get",
      inputSchema: instanceSchema,
      handler: (input) =>
        run(instanceSchema, input, async (parsed): Promise<DigitalTwinsDescription> =>
          client.getDigitalTwinsInstance(
            { resourceGroupName: parsed.resourceGroupName, resourceName: parsed.resourceName },
            { apiVersion: parsed.apiVersion, subscriptionId: parsed.subscriptionId }
          )
        ),
    },
    {
      name: "digital_twins_update",
      description: "Update metadata of a DigitalTwinsInstance (long running operation).",
      method: "PATCH",
      path: INSTANCE,
      operationId: "DigitalTwins_Update",
      inputSchema: updateInstanceSchema,
      handler: (input) =>
        run(updateInstanceSchema, input, async (parsed): Promise<DigitalTwinsDescription> => {
          const body: DigitalTwinsPatchDescription = { tags: parsed.patch.tags };
          return client.updateDigitalTwinsInstance(
            { resourceGroupName: parsed.resourceGroupName, resourceName: parsed.resourceName },
            body,
            { apiVersion: parsed.apiVersion, subscriptionId: parsed.subscriptionId }
          );
        }),
    },
    {
      name: "digital_twins_create_or_update",
      description: "Create or update the metadata of a DigitalTwinsInstance (long running operation).",
      method: "PUT",
      path: INSTANCE,
      operationId: "DigitalTwins_CreateOrUpdate",
      inputSchema: createInstanceSchema,
      handler: (input) =>
        run(createInstanceSchema, input, async (parsed): Promise<DigitalTwinsDescription> => {
          const body: DigitalTwinsDescription = {
            location: parsed.instance.location,
            sku: parsed.instance.sku,
            tags: parsed.instance.tags,
            properties: parsed.instance.properties,
          };
          return client.createOrUpdateDigitalTwinsInstance(
            { resourceGroupName: parsed.resourceGroupName, resourceName: parsed.resourceName },
            body,
            { apiVersion: parsed.apiVersion, subscriptionId: parsed.subscriptionId }
          );
        }),
    },
    {
      name: "digital_twins_endpoint_list",
      description: "Get DigitalTwinsInstance endpoints.",
      method: "GET",
      path: `${INSTANCE}/endpoints`,
      operationId: "DigitalTwinsEndpoint_List",
      inputSchema: instanceSchema,
      handler: (input) =>
        run(instanceSchema, input, async (parsed): Promise<DigitalTwinsEndpointResourceListResult> =>
          client.listEndpoints(
            { resourceGroupName: parsed.resourceGroupName, resourceName: parsed.resourceName },
            { apiVersion: parsed.apiVersion, subscriptionId: parsed.subscriptionId }
          )
        ),
    },
    {
      name: "digital_twins_endpoint_delete",
      description: "Delete a DigitalTwinsInstance endpoint (long running operation).",
      method: "DELETE",
      path: ENDPOINT,
      operationId: "DigitalTwinsEndpoint_Delete",
      inputSchema: endpointSchema,
      handler: (input) =>
        run(endpointSchema, input, async (parsed): Promise<DigitalTwinsEndpointResource | null> => {
          const result = await client.deleteEndpoint(
            {
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              endpointName: parsed.endpointName,
            },
            { apiVersion: parsed.apiVersion, subscriptionId: parsed.subscriptionId }
          );
          return result ?? null;
        }),
    },
    {
      name: "digital_twins_endpoint_get",
      description: "Get a DigitalTwinsInstance endpoint.",
      method: "GET",
      path: ENDPOINT,
      operationId: "DigitalTwinsEndpoint_Get",
      inputSchema: endpointSchema,
      handler: (input) =>
        run(endpointSchema, input, async (parsed): Promise<DigitalTwinsEndpointResource> =>
          client.getEndpoint(
            {
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              endpointName: parsed.endpointName,
            },
            { apiVersion: parsed.apiVersion, subscriptionId: parsed.subscriptionId }
          )
        ),
    },
    {
      name: "digital_twins_endpoint_create_or_update",
      description: "Create or update a DigitalTwinsInstance endpoint (long running operation).",
      method: "PUT",
      path: ENDPOINT,
      operationId: "DigitalTwinsEndpoint_CreateOrUpdate",
      inputSchema: createEndpointSchema,
      handler: (input) =>
        run(createEndpointSchema, input, async (parsed): Promise<DigitalTwinsEndpointResource> => {
          const body: DigitalTwinsEndpointResource = { properties: parsed.endpoint.properties };
          return client.createOrUpdateEndpoint(
            {
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              endpointName: parsed.endpointName,
            },
            body,
            { apiVersion: parsed.apiVersion, subscriptionId: parsed.subscriptionId }
          );
        }),
    },
    {
      name: "digital_twins_io_t_hubs_list",
      description: "Get DigitalTwinsInstance IoTHubs integration resources.",
      method: "GET",
      path: `${INSTANCE}/integrationResources`,
      operationId: "DigitalTwinsIoTHubs_List",
      inputSchema: instanceSchema,
      handler: (input) =>
        run(instanceSchema, input, async (parsed): Promise<DigitalTwinsIntegrationResourceListResult> =>
          client.listIntegrationResources(
            { resourceGroupName: parsed.resourceGroupName, resourceName: parsed.resourceName },
            { apiVersion: parsed.apiVersion, subscriptionId: parsed.subscriptionId }
          )
        ),
    },
    {
      name: "io_t_hub_delete",
      description: "Deletes a DigitalTwinsInstance link with IoTHub (long running operation).",
      method: "DELETE",
      path: INTEGRATION,
      operationId: "IoTHub_Delete",
      inputSchema: integrationSchema,
      handler: (input) =>
        run(integrationSchema, input, async (parsed): Promise<IntegrationResource | null> => {
          const result = await client.deleteIntegrationResource(
            { scope: parsed.scope, integrationResourceName: parsed.integrationResourceName },
            { apiVersion: parsed.apiVersion }
          );
          return result ?? null;
        }),
    },
    {
      name: "io_t_hub_get",
      description: "Gets properties of an IoTHub Integration.",
      method: "GET",
      path: INTEGRATION,
      operationId: "IoTHub_Get",
      inputSchema: integrationSchema,
      handler: (input) =>
        run(integrationSchema, input, async (parsed): Promise<IntegrationResource> =>
          client.getIntegrationResource(
            { scope: parsed.scope, integrationResourceName: parsed.integrationResourceName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "io_t_hub_create_or_update",
      description: "Creates or updates an IoTHub Integration with DigitalTwinsInstances.",
      method: "PUT",
      path: INTEGRATION,
      operationId: "IoTHub_CreateOrUpdate",
      inputSchema: createIntegrationSchema,
      handler: (input) =>
        run(createIntegrationSchema, input, async (parsed): Promise<IntegrationResource> => {
          const body: IntegrationResource = { properties: parsed.integration.properties };
          return client.createOrUpdateIntegrationResource(
            { scope: parsed.scope, integrationResourceName: parsed.integrationResourceName },
            body,
            { apiVersion: parsed.apiVersion }
          );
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
