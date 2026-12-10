import { z } from "zod";
import {
  ManagedApplicationsClient,
  ApiError,
  type Application,
  type ApplicationDefinition,
  type ApplicationDefinitionListResult,
  type ApplicationListResult,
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

const SERVER_NAME = "apisguru-apis-azure.com-resources-managedapplications-2018-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The ID of the target subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .describe("The name of the resource group. The name is case insensitive.");
const applicationNameSchema = z.string().min(3).max(64).describe("The name of the managed application.");
const applicationDefinitionNameSchema = z
  .string()
  .min(3)
  .max(64)
  .describe("The name of the managed application definition.");
const applicationIdSchema = z
  .string()
  .min(1)
  .describe(
    "The fully qualified ID of the managed application, e.g. /subscriptions/{guid}/resourceGroups/{rg}/Microsoft.Solutions/applications/{name}."
  );
const applicationDefinitionIdSchema = z
  .string()
  .min(1)
  .describe(
    "The fully qualified ID of the managed application definition, e.g. /subscriptions/{guid}/resourceGroups/{rg}/Microsoft.Solutions/applicationDefinitions/{name}."
  );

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
  .describe("Provisioning status of the managed application.");

const resourceFields = {
  id: z.string().optional().describe("Resource ID."),
  identity: z
    .object({ type: z.enum(["SystemAssigned"]).optional().describe("The identity type.") })
    .strict()
    .optional()
    .describe("The identity of the resource."),
  location: z.string().optional().describe("Resource location."),
  managedBy: z.string().optional().describe("ID of the resource that manages this resource."),
  name: z.string().optional().describe("Resource name."),
  sku: z
    .object({
      capacity: z.number().int().optional().describe("The SKU capacity."),
      family: z.string().optional().describe("The SKU family."),
      model: z.string().optional().describe("The SKU model."),
      name: z.string().describe("The SKU name."),
      size: z.string().optional().describe("The SKU size."),
      tier: z.string().optional().describe("The SKU tier."),
    })
    .strict()
    .optional()
    .describe("The SKU of the resource."),
  tags: z.record(z.string()).optional().describe("Resource tags."),
  type: z.string().optional().describe("Resource type."),
};

const applicationPropertiesSchema = z
  .object({
    applicationDefinitionId: z
      .string()
      .optional()
      .describe("The fully qualified path of managed application definition Id."),
    managedResourceGroupId: z.string().describe("The managed resource group Id."),
    outputs: z.record(z.unknown()).optional().describe("Name and value pairs that define the managed application outputs."),
    parameters: z
      .record(z.unknown())
      .optional()
      .describe("Name and value pairs that define the managed application parameters."),
    provisioningState: provisioningStateSchema.optional(),
  })
  .strict();

const applicationPropertiesPatchableSchema = z
  .object({
    applicationDefinitionId: z
      .string()
      .optional()
      .describe("The fully qualified path of managed application definition Id."),
    managedResourceGroupId: z.string().optional().describe("The managed resource group Id."),
    outputs: z.record(z.unknown()).optional().describe("Name and value pairs that define the managed application outputs."),
    parameters: z
      .record(z.unknown())
      .optional()
      .describe("Name and value pairs that define the managed application parameters."),
    provisioningState: provisioningStateSchema.optional(),
  })
  .strict();

const planSchema = z
  .object({
    name: z.string().describe("The plan name."),
    product: z.string().describe("The product code."),
    promotionCode: z.string().optional().describe("The promotion code."),
    publisher: z.string().describe("The publisher ID."),
    version: z.string().describe("The plan's version."),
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

const applicationBodySchema = z
  .object({
    ...resourceFields,
    kind: z
      .string()
      .describe("The kind of the managed application. Allowed values are MarketPlace and ServiceCatalog."),
    plan: planSchema.optional().describe("The plan information."),
    properties: applicationPropertiesSchema.describe("The managed application properties."),
  })
  .strict();

const applicationPatchableSchema = z
  .object({
    ...resourceFields,
    kind: z.string().optional().describe("The kind of the managed application."),
    plan: planPatchableSchema.optional().describe("The plan information."),
    properties: applicationPropertiesPatchableSchema
      .optional()
      .describe("The managed application properties."),
  })
  .strict();

const applicationDefinitionBodySchema = z
  .object({
    ...resourceFields,
    properties: z
      .object({
        artifacts: z
          .array(
            z
              .object({
                name: z.string().optional().describe("The managed application artifact name."),
                type: z
                  .enum(["Template", "Custom"])
                  .optional()
                  .describe("The managed application artifact type."),
                uri: z.string().optional().describe("The managed application artifact blob uri."),
              })
              .strict()
          )
          .optional()
          .describe("The collection of managed application artifacts."),
        authorizations: z
          .array(
            z
              .object({
                principalId: z.string().describe("The provider's principal identifier."),
                roleDefinitionId: z.string().describe("The provider's role definition identifier."),
              })
              .strict()
          )
          .describe("The managed application provider authorizations."),
        createUiDefinition: z
          .record(z.unknown())
          .optional()
          .describe("The createUiDefinition json for the backing template."),
        description: z.string().optional().describe("The managed application definition description."),
        displayName: z.string().optional().describe("The managed application definition display name."),
        isEnabled: z
          .string()
          .optional()
          .describe("A value indicating whether the package is enabled or not."),
        lockLevel: z
          .enum(["CanNotDelete", "ReadOnly", "None"])
          .describe("The managed application lock level."),
        mainTemplate: z.record(z.unknown()).optional().describe("The inline main template json."),
        packageFileUri: z
          .string()
          .optional()
          .describe("The managed application definition package file Uri."),
      })
      .strict()
      .describe("The managed application definition properties."),
  })
  .strict();

const subscriptionOnlySchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const byResourceGroupSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const definitionKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    applicationDefinitionName: applicationDefinitionNameSchema,
  })
  .strict();

const definitionCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    applicationDefinitionName: applicationDefinitionNameSchema,
    body: applicationDefinitionBodySchema.describe("Parameters supplied to the create or update operation."),
  })
  .strict();

const applicationKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    applicationName: applicationNameSchema,
  })
  .strict();

const applicationUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    applicationName: applicationNameSchema,
    body: applicationPatchableSchema.describe(
      "Parameters supplied to update an existing managed application."
    ),
  })
  .strict();

const applicationCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    applicationName: applicationNameSchema,
    body: applicationBodySchema.describe("Parameters supplied to the create or update operation."),
  })
  .strict();

const applicationByIdSchema = z.object({ applicationId: applicationIdSchema }).strict();

const applicationByIdUpdateSchema = z
  .object({
    applicationId: applicationIdSchema,
    body: applicationPatchableSchema.describe(
      "Parameters supplied to update an existing managed application."
    ),
  })
  .strict();

const applicationByIdCreateSchema = z
  .object({
    applicationId: applicationIdSchema,
    body: applicationBodySchema.describe("Parameters supplied to the create or update operation."),
  })
  .strict();

const definitionByIdSchema = z.object({ applicationDefinitionId: applicationDefinitionIdSchema }).strict();

const definitionByIdCreateSchema = z
  .object({
    applicationDefinitionId: applicationDefinitionIdSchema,
    body: applicationDefinitionBodySchema.describe("Parameters supplied to the create or update operation."),
  })
  .strict();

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

const SUB = "{subscriptionId}";
const RG = "{resourceGroupName}";
const APPLICATIONS_SUB = `/subscriptions/${SUB}/providers/Microsoft.Solutions/applications`;
const DEFINITIONS_RG = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Solutions/applicationDefinitions`;
const DEFINITION_ONE = `${DEFINITIONS_RG}/{applicationDefinitionName}`;
const APPLICATIONS_RG = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Solutions/applications`;
const APPLICATION_ONE = `${APPLICATIONS_RG}/{applicationName}`;
const APPLICATION_ID = "/{applicationId}";
const DEFINITION_ID = "/{applicationDefinitionId}?disambiguation_dummy";

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ManagedApplicationsClient): readonly McpTool[] {
  return [
    {
      name: "applications_list_by_subscription",
      description: "Gets all the applications within a subscription.",
      method: "GET",
      path: APPLICATIONS_SUB,
      operationId: "Applications_ListBySubscription",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(
          subscriptionOnlySchema,
          input,
          async (parsed): Promise<ApplicationListResult> =>
            client.listApplicationsBySubscription(parsed.subscriptionId)
        ),
    },
    {
      name: "application_definitions_list_by_resource_group",
      description: "Lists the managed application definitions in a resource group.",
      method: "GET",
      path: DEFINITIONS_RG,
      operationId: "ApplicationDefinitions_ListByResourceGroup",
      inputSchema: byResourceGroupSchema,
      handler: (input) =>
        run(
          byResourceGroupSchema,
          input,
          async (parsed): Promise<ApplicationDefinitionListResult> =>
            client.listApplicationDefinitionsByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "application_definitions_delete",
      description: "Deletes the managed application definition.",
      method: "DELETE",
      path: DEFINITION_ONE,
      operationId: "ApplicationDefinitions_Delete",
      inputSchema: definitionKeySchema,
      handler: (input) =>
        run(definitionKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteApplicationDefinition(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.applicationDefinitionName
          );
          return null;
        }),
    },
    {
      name: "application_definitions_get",
      description: "Gets the managed application definition.",
      method: "GET",
      path: DEFINITION_ONE,
      operationId: "ApplicationDefinitions_Get",
      inputSchema: definitionKeySchema,
      handler: (input) =>
        run(
          definitionKeySchema,
          input,
          async (parsed): Promise<ApplicationDefinition> =>
            client.getApplicationDefinition(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.applicationDefinitionName
            )
        ),
    },
    {
      name: "application_definitions_create_or_update",
      description: "Creates a new managed application definition.",
      method: "PUT",
      path: DEFINITION_ONE,
      operationId: "ApplicationDefinitions_CreateOrUpdate",
      inputSchema: definitionCreateSchema,
      handler: (input) =>
        run(
          definitionCreateSchema,
          input,
          async (parsed): Promise<ApplicationDefinition> =>
            client.createOrUpdateApplicationDefinition(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.applicationDefinitionName,
              parsed.body
            )
        ),
    },
    {
      name: "applications_list_by_resource_group",
      description: "Gets all the applications within a resource group.",
      method: "GET",
      path: APPLICATIONS_RG,
      operationId: "Applications_ListByResourceGroup",
      inputSchema: byResourceGroupSchema,
      handler: (input) =>
        run(
          byResourceGroupSchema,
          input,
          async (parsed): Promise<ApplicationListResult> =>
            client.listApplicationsByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "applications_delete",
      description: "Deletes the managed application.",
      method: "DELETE",
      path: APPLICATION_ONE,
      operationId: "Applications_Delete",
      inputSchema: applicationKeySchema,
      handler: (input) =>
        run(applicationKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteApplication(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.applicationName
          );
          return null;
        }),
    },
    {
      name: "applications_get",
      description: "Gets the managed application.",
      method: "GET",
      path: APPLICATION_ONE,
      operationId: "Applications_Get",
      inputSchema: applicationKeySchema,
      handler: (input) =>
        run(
          applicationKeySchema,
          input,
          async (parsed): Promise<Application> =>
            client.getApplication(parsed.subscriptionId, parsed.resourceGroupName, parsed.applicationName)
        ),
    },
    {
      name: "applications_update",
      description:
        "Updates an existing managed application. The only value that can be updated via PATCH currently is the tags.",
      method: "PATCH",
      path: APPLICATION_ONE,
      operationId: "Applications_Update",
      inputSchema: applicationUpdateSchema,
      handler: (input) =>
        run(
          applicationUpdateSchema,
          input,
          async (parsed): Promise<Application> =>
            client.updateApplication(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.applicationName,
              parsed.body
            )
        ),
    },
    {
      name: "applications_create_or_update",
      description: "Creates a new managed application.",
      method: "PUT",
      path: APPLICATION_ONE,
      operationId: "Applications_CreateOrUpdate",
      inputSchema: applicationCreateSchema,
      handler: (input) =>
        run(
          applicationCreateSchema,
          input,
          async (parsed): Promise<Application> =>
            client.createOrUpdateApplication(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.applicationName,
              parsed.body
            )
        ),
    },
    {
      name: "applications_delete_by_id",
      description: "Deletes the managed application by its fully qualified resource ID.",
      method: "DELETE",
      path: APPLICATION_ID,
      operationId: "Applications_DeleteById",
      inputSchema: applicationByIdSchema,
      handler: (input) =>
        run(applicationByIdSchema, input, async (parsed): Promise<null> => {
          await client.deleteApplicationById(parsed.applicationId);
          return null;
        }),
    },
    {
      name: "applications_get_by_id",
      description: "Gets the managed application by its fully qualified resource ID.",
      method: "GET",
      path: APPLICATION_ID,
      operationId: "Applications_GetById",
      inputSchema: applicationByIdSchema,
      handler: (input) =>
        run(
          applicationByIdSchema,
          input,
          async (parsed): Promise<Application> => client.getApplicationById(parsed.applicationId)
        ),
    },
    {
      name: "applications_update_by_id",
      description: "Updates an existing managed application by its fully qualified resource ID.",
      method: "PATCH",
      path: APPLICATION_ID,
      operationId: "Applications_UpdateById",
      inputSchema: applicationByIdUpdateSchema,
      handler: (input) =>
        run(
          applicationByIdUpdateSchema,
          input,
          async (parsed): Promise<Application> =>
            client.updateApplicationById(parsed.applicationId, parsed.body)
        ),
    },
    {
      name: "applications_create_or_update_by_id",
      description: "Creates a new managed application by its fully qualified resource ID.",
      method: "PUT",
      path: APPLICATION_ID,
      operationId: "Applications_CreateOrUpdateById",
      inputSchema: applicationByIdCreateSchema,
      handler: (input) =>
        run(
          applicationByIdCreateSchema,
          input,
          async (parsed): Promise<Application> =>
            client.createOrUpdateApplicationById(parsed.applicationId, parsed.body)
        ),
    },
    {
      name: "application_definitions_delete_by_id",
      description: "Deletes the managed application definition by its fully qualified resource ID.",
      method: "DELETE",
      path: DEFINITION_ID,
      operationId: "ApplicationDefinitions_DeleteById",
      inputSchema: definitionByIdSchema,
      handler: (input) =>
        run(definitionByIdSchema, input, async (parsed): Promise<null> => {
          await client.deleteApplicationDefinitionById(parsed.applicationDefinitionId);
          return null;
        }),
    },
    {
      name: "application_definitions_get_by_id",
      description: "Gets the managed application definition by its fully qualified resource ID.",
      method: "GET",
      path: DEFINITION_ID,
      operationId: "ApplicationDefinitions_GetById",
      inputSchema: definitionByIdSchema,
      handler: (input) =>
        run(
          definitionByIdSchema,
          input,
          async (parsed): Promise<ApplicationDefinition> =>
            client.getApplicationDefinitionById(parsed.applicationDefinitionId)
        ),
    },
    {
      name: "application_definitions_create_or_update_by_id",
      description: "Creates a new managed application definition by its fully qualified resource ID.",
      method: "PUT",
      path: DEFINITION_ID,
      operationId: "ApplicationDefinitions_CreateOrUpdateById",
      inputSchema: definitionByIdCreateSchema,
      handler: (input) =>
        run(
          definitionByIdCreateSchema,
          input,
          async (parsed): Promise<ApplicationDefinition> =>
            client.createOrUpdateApplicationDefinitionById(parsed.applicationDefinitionId, parsed.body)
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
