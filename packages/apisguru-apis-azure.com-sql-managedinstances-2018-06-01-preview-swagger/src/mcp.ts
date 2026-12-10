import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ManagedInstance,
  type ManagedInstanceListResult,
  type ManagedInstanceUpdate,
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

/** Semantic MCP server exposing every managed-instance operation. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-managedinstances-2018-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const INSTANCES_BY_SUBSCRIPTION = "/subscriptions/{subscriptionId}/providers/Microsoft.Sql/managedInstances";
const INSTANCES_BY_POOL =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/instancePools/{instancePoolName}/managedInstances";
const INSTANCES_BY_RESOURCE_GROUP =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances";
const INSTANCE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-06-01-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription ID that identifies an Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource");

const instancePoolNameSchema = z.string().min(1).describe("The instance pool name");

const managedInstanceNameSchema = z.string().min(1).describe("The name of the managed instance");

const skuSchema = z
  .object({
    capacity: z.number().int().optional().describe("Capacity of the particular SKU"),
    family: z.string().optional().describe("Hardware generation of the SKU"),
    name: z.string().min(1).describe("The name of the SKU, e.g. GP_Gen4"),
    size: z.string().optional().describe("Size of the particular SKU"),
    tier: z.string().optional().describe("The tier or edition of the SKU, e.g. GeneralPurpose"),
  })
  .strict();

const instancePropertiesSchema = z
  .object({
    administratorLogin: z.string().optional(),
    administratorLoginPassword: z.string().optional(),
    collation: z.string().optional(),
    dnsZone: z.string().optional(),
    dnsZonePartner: z.string().optional(),
    fullyQualifiedDomainName: z.string().optional(),
    instancePoolId: z.string().optional(),
    licenseType: z.enum(["LicenseIncluded", "BasePrice"]).optional(),
    managedInstanceCreateMode: z.enum(["Default", "PointInTimeRestore"]).optional(),
    proxyOverride: z.enum(["Proxy", "Redirect", "Default"]).optional(),
    publicDataEndpointEnabled: z.boolean().optional(),
    restorePointInTime: z.string().optional(),
    sourceManagedInstanceId: z.string().optional(),
    state: z.string().optional(),
    storageSizeInGB: z.number().int().optional(),
    subnetId: z.string().optional(),
    timezoneId: z.string().optional(),
    vCores: z.number().int().optional(),
  })
  .strict();

const identitySchema = z
  .object({
    principalId: z.string().optional(),
    tenantId: z.string().optional(),
    type: z.enum(["SystemAssigned"]).optional(),
  })
  .strict();

const managedInstanceSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().min(1).describe("Resource location"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    identity: identitySchema.optional(),
    properties: instancePropertiesSchema.optional(),
    sku: skuSchema.optional(),
  })
  .strict();

const managedInstanceUpdateSchema = z
  .object({
    properties: instancePropertiesSchema.optional(),
    sku: skuSchema.optional(),
    tags: z.record(z.string()).optional(),
  })
  .strict();

const listBySubscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema }).strict();

const listByResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const listByInstancePoolSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    instancePoolName: instancePoolNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const instanceParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    managedInstanceName: managedInstanceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = instanceParamsSchema
  .extend({ body: managedInstanceSchema.describe("The requested managed instance resource state") })
  .strict();

const updateSchema = instanceParamsSchema
  .extend({ body: managedInstanceUpdateSchema.describe("The requested managed instance resource state") })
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
      name: "managed_instances_list",
      description:
        `Gets a list of all managed instances in the subscription from GET ${INSTANCES_BY_SUBSCRIPTION}.`,
      method: "GET",
      path: INSTANCES_BY_SUBSCRIPTION,
      operationId: "ManagedInstances_List",
      inputSchema: listBySubscriptionSchema,
      handler: (input) =>
        run(
          listBySubscriptionSchema,
          input,
          async (parsed): Promise<ManagedInstanceListResult> =>
            client.managedInstancesList({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "managed_instances_list_by_instance_pool",
      description: `Gets a list of all managed instances in an instance pool from GET ${INSTANCES_BY_POOL}.`,
      method: "GET",
      path: INSTANCES_BY_POOL,
      operationId: "ManagedInstances_ListByInstancePool",
      inputSchema: listByInstancePoolSchema,
      handler: (input) =>
        run(
          listByInstancePoolSchema,
          input,
          async (parsed): Promise<ManagedInstanceListResult> =>
            client.managedInstancesListByInstancePool({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              instancePoolName: parsed.instancePoolName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "managed_instances_list_by_resource_group",
      description: `Gets a list of managed instances in a resource group from GET ${INSTANCES_BY_RESOURCE_GROUP}.`,
      method: "GET",
      path: INSTANCES_BY_RESOURCE_GROUP,
      operationId: "ManagedInstances_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(
          listByResourceGroupSchema,
          input,
          async (parsed): Promise<ManagedInstanceListResult> =>
            client.managedInstancesListByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "managed_instances_get",
      description: `Gets a managed instance from GET ${INSTANCE}.`,
      method: "GET",
      path: INSTANCE,
      operationId: "ManagedInstances_Get",
      inputSchema: instanceParamsSchema,
      handler: (input) =>
        run(
          instanceParamsSchema,
          input,
          async (parsed): Promise<ManagedInstance> =>
            client.managedInstancesGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              managedInstanceName: parsed.managedInstanceName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "managed_instances_create_or_update",
      description: `Creates or updates a managed instance from PUT ${INSTANCE}.`,
      method: "PUT",
      path: INSTANCE,
      operationId: "ManagedInstances_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<ManagedInstance> => {
            const body: ManagedInstance = {
              location: parsed.body.location,
              tags: parsed.body.tags,
              identity: parsed.body.identity,
              properties: parsed.body.properties,
              sku: parsed.body.sku,
            };
            return client.managedInstancesCreateOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                managedInstanceName: parsed.managedInstanceName,
                apiVersion: parsed.apiVersion,
              },
              body
            );
          }
        ),
    },
    {
      name: "managed_instances_update",
      description: `Updates a managed instance from PATCH ${INSTANCE}.`,
      method: "PATCH",
      path: INSTANCE,
      operationId: "ManagedInstances_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(
          updateSchema,
          input,
          async (parsed): Promise<ManagedInstance> => {
            const body: ManagedInstanceUpdate = {
              properties: parsed.body.properties,
              sku: parsed.body.sku,
              tags: parsed.body.tags,
            };
            return client.managedInstancesUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                managedInstanceName: parsed.managedInstanceName,
                apiVersion: parsed.apiVersion,
              },
              body
            );
          }
        ),
    },
    {
      name: "managed_instances_delete",
      description: `Deletes a managed instance from DELETE ${INSTANCE}.`,
      method: "DELETE",
      path: INSTANCE,
      operationId: "ManagedInstances_Delete",
      inputSchema: instanceParamsSchema,
      handler: (input) =>
        run(instanceParamsSchema, input, async (parsed): Promise<void> => {
          await client.managedInstancesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            managedInstanceName: parsed.managedInstanceName,
            apiVersion: parsed.apiVersion,
          });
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
