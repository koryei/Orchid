import { z } from "zod";
import {
  ApiError,
  ManagedApplicationsClient,
  type Appliance,
  type ApplianceDefinition,
  type ApplianceDefinitionListResult,
  type ApplianceListResult,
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

/** Semantic MCP server exposing every operation of the Managed Applications API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-resources-managedapplications-2016-09-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The ID of the target subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/)
  .describe("The name of the resource group. The name is case insensitive.");
const applianceNameSchema = z.string().min(3).max(64).describe("The name of the appliance.");
const applianceDefinitionNameSchema = z
  .string()
  .min(3)
  .max(64)
  .describe("The name of the appliance definition.");
const applianceIdSchema = z
  .string()
  .min(1)
  .describe(
    "The fully qualified ID of the appliance: /subscriptions/{guid}/resourceGroups/{group}/Microsoft.Solutions/appliances/{name}"
  );
const applianceDefinitionIdSchema = z
  .string()
  .min(1)
  .describe(
    "The fully qualified ID of the appliance definition: /subscriptions/{guid}/resourceGroups/{group}/Microsoft.Solutions/applianceDefinitions/{name}"
  );

const artifactSchema = z
  .object({
    name: z.string().optional().describe("The appliance artifact name."),
    type: z.enum(["Template", "Custom"]).optional().describe("The appliance artifact type."),
    uri: z.string().optional().describe("The appliance artifact blob uri."),
  })
  .strict();

const providerAuthorizationSchema = z
  .object({
    principalId: z.string().min(1).describe("The provider's principal identifier."),
    roleDefinitionId: z.string().min(1).describe("The provider's role definition identifier."),
  })
  .strict();

const planSchema = z
  .object({
    name: z.string().min(1).describe("The plan name."),
    product: z.string().min(1).describe("The product code."),
    promotionCode: z.string().optional().describe("The promotion code."),
    publisher: z.string().min(1).describe("The publisher ID."),
    version: z.string().min(1).describe("The plan's version."),
  })
  .strict();

const planPatchableSchema = z
  .object({
    name: z.string().optional().describe("The plan name."),
    product: z.string().optional().describe("The product code."),
    promotionCode: z.string().optional().describe("The promotion code."),
    publisher: z.string().optional().describe("The publisher ID."),
    version: z.string().optional().describe("The plan's version."),
  })
  .strict();

const identitySchema = z
  .object({
    principalId: z.string().optional().describe("The principal ID of resource identity."),
    tenantId: z.string().optional().describe("The tenant ID of resource."),
    type: z.enum(["SystemAssigned"]).optional().describe("The identity type."),
  })
  .strict();

const skuSchema = z
  .object({
    capacity: z.number().int().optional().describe("The SKU capacity."),
    family: z.string().optional().describe("The SKU family."),
    model: z.string().optional().describe("The SKU model."),
    name: z.string().min(1).describe("The SKU name."),
    size: z.string().optional().describe("The SKU size."),
    tier: z.string().optional().describe("The SKU tier."),
  })
  .strict();

const provisioningStateSchema = z
  .enum([
    "Accepted",
    "Running",
    "Ready",
    "Creating",
    "Created",
    "Deleting",
    "Deleted",
    "Canceled",
    "Failed",
    "Succeeded",
    "Updating",
  ])
  .describe("Provisioning status of the appliance.");

const baseResourceFields = {
  id: z.string().optional().describe("Resource ID."),
  location: z.string().optional().describe("Resource location."),
  name: z.string().optional().describe("Resource name."),
  tags: z.record(z.string()).optional().describe("Resource tags."),
  type: z.string().optional().describe("Resource type."),
};

const genericResourceFields = {
  ...baseResourceFields,
  identity: identitySchema.optional().describe("Identity for the resource."),
  managedBy: z.string().optional().describe("ID of the resource that manages this resource."),
  sku: skuSchema.optional().describe("SKU for the resource."),
};

const appliancePropertiesSchema = z
  .object({
    applianceDefinitionId: z.string().optional().describe("The fully qualified path of appliance definition Id."),
    managedResourceGroupId: z.string().min(1).describe("The managed resource group Id."),
    outputs: z.record(z.unknown()).optional().describe("Name and value pairs that define the appliance outputs."),
    parameters: z
      .record(z.unknown())
      .optional()
      .describe("Name and value pairs that define the appliance parameters."),
    provisioningState: provisioningStateSchema.optional(),
    uiDefinitionUri: z.string().optional().describe("The blob URI where the UI definition file is located."),
  })
  .strict();

const appliancePropertiesPatchableSchema = z
  .object({
    applianceDefinitionId: z.string().optional().describe("The fully qualified path of appliance definition Id."),
    managedResourceGroupId: z.string().optional().describe("The managed resource group Id."),
    outputs: z.record(z.unknown()).optional().describe("Name and value pairs that define the appliance outputs."),
    parameters: z
      .record(z.unknown())
      .optional()
      .describe("Name and value pairs that define the appliance parameters."),
    provisioningState: provisioningStateSchema.optional(),
    uiDefinitionUri: z.string().optional().describe("The blob URI where the UI definition file is located."),
  })
  .strict();

const applianceKindSchema = z
  .string()
  .regex(/^[-\w.,()]+$/)
  .optional()
  .describe("The kind of the appliance. Allowed values are MarketPlace and ServiceCatalog.");

const applianceSchema = z
  .object({
    ...genericResourceFields,
    kind: applianceKindSchema,
    plan: planSchema.optional().describe("Plan for the appliance."),
    properties: appliancePropertiesSchema.optional().describe("The appliance properties."),
  })
  .strict();

const appliancePatchableSchema = z
  .object({
    ...baseResourceFields,
    identity: identitySchema.optional().describe("Identity for the resource."),
    managedBy: z.string().optional().describe("ID of the resource that manages this resource."),
    kind: applianceKindSchema,
    plan: planPatchableSchema.optional().describe("Plan for the appliance."),
    properties: appliancePropertiesPatchableSchema.optional().describe("The appliance properties."),
  })
  .strict();

const applianceDefinitionPropertiesSchema = z
  .object({
    artifacts: z
      .array(artifactSchema)
      .optional()
      .describe("The collection of appliance artifacts used to construct the portal experience."),
    authorizations: z.array(providerAuthorizationSchema).min(1).describe("The appliance provider authorizations."),
    description: z.string().optional().describe("The appliance definition description."),
    displayName: z.string().optional().describe("The appliance definition display name."),
    lockLevel: z.enum(["CanNotDelete", "ReadOnly", "None"]).describe("The appliance lock level."),
    packageFileUri: z.string().min(1).describe("The appliance definition package file Uri."),
  })
  .strict();

const applianceDefinitionSchema = z
  .object({
    ...genericResourceFields,
    properties: applianceDefinitionPropertiesSchema.describe("The appliance definition properties."),
  })
  .strict();

const emptySchema = z.object({}).strict();

const subscriptionScopeSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const resourceGroupScopeSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const applianceKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    applianceName: applianceNameSchema,
  })
  .strict();

const applianceDefinitionKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    applianceDefinitionName: applianceDefinitionNameSchema,
  })
  .strict();

const applianceByIdSchema = z.object({ applianceId: applianceIdSchema }).strict();

const applianceDefinitionByIdSchema = z.object({ applianceDefinitionId: applianceDefinitionIdSchema }).strict();

const createApplianceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    applianceName: applianceNameSchema,
    body: applianceSchema.describe("Parameters supplied to the create or update an appliance."),
  })
  .strict();

const updateApplianceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    applianceName: applianceNameSchema,
    body: appliancePatchableSchema.describe("Parameters supplied to update an existing appliance."),
  })
  .strict();

const createApplianceDefinitionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    applianceDefinitionName: applianceDefinitionNameSchema,
    body: applianceDefinitionSchema.describe("Parameters supplied to the create or update an appliance definition."),
  })
  .strict();

const createApplianceByIdSchema = z
  .object({
    applianceId: applianceIdSchema,
    body: applianceSchema.describe("Parameters supplied to the create or update an appliance."),
  })
  .strict();

const updateApplianceByIdSchema = z
  .object({
    applianceId: applianceIdSchema,
    body: appliancePatchableSchema.describe("Parameters supplied to update an existing appliance."),
  })
  .strict();

const createApplianceDefinitionByIdSchema = z
  .object({
    applianceDefinitionId: applianceDefinitionIdSchema,
    body: applianceDefinitionSchema.describe("Parameters supplied to the create or update an appliance definition."),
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
export function createMcpTools(client: ManagedApplicationsClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all of the available Microsoft.Solutions REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.Solutions/operations",
      operationId: "ListOperations",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<OperationListResult> => client.listOperations()),
    },
    {
      name: "appliances_list_by_subscription",
      description: "Gets all the appliances within a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Solutions/appliances",
      operationId: "Appliances_ListBySubscription",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(subscriptionScopeSchema, input, async (parsed): Promise<ApplianceListResult> =>
          client.listAppliancesBySubscription(parsed.subscriptionId)
        ),
    },
    {
      name: "appliance_definitions_list_by_resource_group",
      description: "Lists the appliance definitions in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applianceDefinitions",
      operationId: "ApplianceDefinitions_ListByResourceGroup",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(resourceGroupScopeSchema, input, async (parsed): Promise<ApplianceDefinitionListResult> =>
          client.listApplianceDefinitions(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "appliance_definitions_delete",
      description: "Deletes the appliance definition.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applianceDefinitions/{applianceDefinitionName}",
      operationId: "ApplianceDefinitions_Delete",
      inputSchema: applianceDefinitionKeySchema,
      handler: (input) =>
        run(applianceDefinitionKeySchema, input, async (parsed): Promise<{ status: number }> => ({
          status: await client.deleteApplianceDefinition(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.applianceDefinitionName
          ),
        })),
    },
    {
      name: "appliance_definitions_get",
      description: "Gets the appliance definition.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applianceDefinitions/{applianceDefinitionName}",
      operationId: "ApplianceDefinitions_Get",
      inputSchema: applianceDefinitionKeySchema,
      handler: (input) =>
        run(applianceDefinitionKeySchema, input, async (parsed): Promise<ApplianceDefinition> =>
          client.getApplianceDefinition(parsed.subscriptionId, parsed.resourceGroupName, parsed.applianceDefinitionName)
        ),
    },
    {
      name: "appliance_definitions_create_or_update",
      description: "Creates a new appliance definition.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applianceDefinitions/{applianceDefinitionName}",
      operationId: "ApplianceDefinitions_CreateOrUpdate",
      inputSchema: createApplianceDefinitionSchema,
      handler: (input) =>
        run(createApplianceDefinitionSchema, input, async (parsed): Promise<ApplianceDefinition> =>
          client.createOrUpdateApplianceDefinition(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.applianceDefinitionName,
            parsed.body
          )
        ),
    },
    {
      name: "appliances_list_by_resource_group",
      description: "Gets all the appliances within a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/appliances",
      operationId: "Appliances_ListByResourceGroup",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(resourceGroupScopeSchema, input, async (parsed): Promise<ApplianceListResult> =>
          client.listAppliancesByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "appliances_delete",
      description: "Deletes the appliance.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/appliances/{applianceName}",
      operationId: "Appliances_Delete",
      inputSchema: applianceKeySchema,
      handler: (input) =>
        run(applianceKeySchema, input, async (parsed): Promise<{ status: number }> => ({
          status: await client.deleteAppliance(parsed.subscriptionId, parsed.resourceGroupName, parsed.applianceName),
        })),
    },
    {
      name: "appliances_get",
      description: "Gets the appliance.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/appliances/{applianceName}",
      operationId: "Appliances_Get",
      inputSchema: applianceKeySchema,
      handler: (input) =>
        run(applianceKeySchema, input, async (parsed): Promise<Appliance> =>
          client.getAppliance(parsed.subscriptionId, parsed.resourceGroupName, parsed.applianceName)
        ),
    },
    {
      name: "appliances_update",
      description:
        "Updates an existing appliance. The only value that can be updated via PATCH currently is the tags.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/appliances/{applianceName}",
      operationId: "Appliances_Update",
      inputSchema: updateApplianceSchema,
      handler: (input) =>
        run(updateApplianceSchema, input, async (parsed): Promise<Appliance> =>
          client.updateAppliance(parsed.subscriptionId, parsed.resourceGroupName, parsed.applianceName, parsed.body)
        ),
    },
    {
      name: "appliances_create_or_update",
      description: "Creates a new appliance.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/appliances/{applianceName}",
      operationId: "Appliances_CreateOrUpdate",
      inputSchema: createApplianceSchema,
      handler: (input) =>
        run(createApplianceSchema, input, async (parsed): Promise<Appliance> =>
          client.createOrUpdateAppliance(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.applianceName,
            parsed.body
          )
        ),
    },
    {
      name: "appliance_definitions_delete_by_id",
      description: "Deletes the appliance definition identified by its fully qualified resource ID.",
      method: "DELETE",
      path: "/{applianceDefinitionId}",
      operationId: "ApplianceDefinitions_DeleteById",
      inputSchema: applianceDefinitionByIdSchema,
      handler: (input) =>
        run(applianceDefinitionByIdSchema, input, async (parsed): Promise<{ status: number }> => ({
          status: await client.deleteApplianceDefinitionById(parsed.applianceDefinitionId),
        })),
    },
    {
      name: "appliance_definitions_get_by_id",
      description: "Gets the appliance definition identified by its fully qualified resource ID.",
      method: "GET",
      path: "/{applianceDefinitionId}",
      operationId: "ApplianceDefinitions_GetById",
      inputSchema: applianceDefinitionByIdSchema,
      handler: (input) =>
        run(applianceDefinitionByIdSchema, input, async (parsed): Promise<ApplianceDefinition> =>
          client.getApplianceDefinitionById(parsed.applianceDefinitionId)
        ),
    },
    {
      name: "appliance_definitions_create_or_update_by_id",
      description: "Creates a new appliance definition identified by its fully qualified resource ID.",
      method: "PUT",
      path: "/{applianceDefinitionId}",
      operationId: "ApplianceDefinitions_CreateOrUpdateById",
      inputSchema: createApplianceDefinitionByIdSchema,
      handler: (input) =>
        run(createApplianceDefinitionByIdSchema, input, async (parsed): Promise<ApplianceDefinition> =>
          client.createOrUpdateApplianceDefinitionById(parsed.applianceDefinitionId, parsed.body)
        ),
    },
    {
      name: "appliances_delete_by_id",
      description: "Deletes the appliance identified by its fully qualified resource ID.",
      method: "DELETE",
      path: "/{applianceId}",
      operationId: "Appliances_DeleteById",
      inputSchema: applianceByIdSchema,
      handler: (input) =>
        run(applianceByIdSchema, input, async (parsed): Promise<{ status: number }> => ({
          status: await client.deleteApplianceById(parsed.applianceId),
        })),
    },
    {
      name: "appliances_get_by_id",
      description: "Gets the appliance identified by its fully qualified resource ID.",
      method: "GET",
      path: "/{applianceId}",
      operationId: "Appliances_GetById",
      inputSchema: applianceByIdSchema,
      handler: (input) =>
        run(applianceByIdSchema, input, async (parsed): Promise<Appliance> =>
          client.getApplianceById(parsed.applianceId)
        ),
    },
    {
      name: "appliances_update_by_id",
      description:
        "Updates an existing appliance identified by its fully qualified resource ID. The only value that can be updated via PATCH currently is the tags.",
      method: "PATCH",
      path: "/{applianceId}",
      operationId: "Appliances_UpdateById",
      inputSchema: updateApplianceByIdSchema,
      handler: (input) =>
        run(updateApplianceByIdSchema, input, async (parsed): Promise<Appliance> =>
          client.updateApplianceById(parsed.applianceId, parsed.body)
        ),
    },
    {
      name: "appliances_create_or_update_by_id",
      description: "Creates a new appliance identified by its fully qualified resource ID.",
      method: "PUT",
      path: "/{applianceId}",
      operationId: "Appliances_CreateOrUpdateById",
      inputSchema: createApplianceByIdSchema,
      handler: (input) =>
        run(createApplianceByIdSchema, input, async (parsed): Promise<Appliance> =>
          client.createOrUpdateApplianceById(parsed.applianceId, parsed.body)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ManagedApplicationsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ManagedApplicationsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ManagedApplicationsClient());
