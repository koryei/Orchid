import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Application,
  type ApplicationDefinition,
  type ApplicationDefinitionListResult,
  type ApplicationListResult,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Managed Applications RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-resources-managedapplications-2017-09-01-swagger";
const SERVER_VERSION = "0.0.1";

const APPLICATIONS_BY_SUBSCRIPTION =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Solutions/applications";
const APPLICATIONS_BY_RESOURCE_GROUP =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applications";
const APPLICATION_BY_NAME = `${APPLICATIONS_BY_RESOURCE_GROUP}/{applicationName}`;
const APPLICATION_DEFINITIONS_BY_RESOURCE_GROUP =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Solutions/applicationDefinitions";
const APPLICATION_DEFINITION_BY_NAME = `${APPLICATION_DEFINITIONS_BY_RESOURCE_GROUP}/{applicationDefinitionName}`;
const APPLICATION_BY_ID = "/{applicationId}";
const APPLICATION_DEFINITION_BY_ID = "/{applicationDefinitionId}";

const provisioningStateSchema = z.enum([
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
]);

const lockLevelSchema = z.enum(["CanNotDelete", "ReadOnly", "None"]);

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The API version to use for this operation, e.g. 2017-09-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The ID of the target subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .describe("The name of the resource group. The name is case insensitive");

const applicationNameSchema = z
  .string()
  .min(3)
  .max(64)
  .describe("The name of the managed application");

const applicationDefinitionNameSchema = z
  .string()
  .min(3)
  .max(64)
  .describe("The name of the managed application definition");

const applicationIdSchema = z
  .string()
  .min(1)
  .describe(
    "The fully qualified ID of the managed application, e.g. /subscriptions/{guid}/resourceGroups/{resource-group-name}/Microsoft.Solutions/applications/{application-name}"
  );

const applicationDefinitionIdSchema = z
  .string()
  .min(1)
  .describe(
    "The fully qualified ID of the managed application definition, e.g. /subscriptions/{guid}/resourceGroups/{resource-group-name}/Microsoft.Solutions/applicationDefinitions/{applicationDefinition-name}"
  );

const planSchema = z
  .object({
    name: z.string().describe("The plan name"),
    publisher: z.string().describe("The publisher ID"),
    product: z.string().describe("The product code"),
    version: z.string().describe("The plan's version"),
    promotionCode: z.string().optional().describe("The promotion code"),
  })
  .strict();

const planPatchableSchema = z
  .object({
    name: z.string().optional(),
    publisher: z.string().optional(),
    product: z.string().optional(),
    version: z.string().optional(),
    promotionCode: z.string().optional(),
  })
  .strict();

const identitySchema = z
  .object({
    type: z.enum(["SystemAssigned"]).optional().describe("The identity type"),
  })
  .strict();

const skuSchema = z
  .object({
    name: z.string().describe("The SKU name"),
    capacity: z.number().int().optional().describe("The SKU capacity"),
    family: z.string().optional().describe("The SKU family"),
    model: z.string().optional().describe("The SKU model"),
    size: z.string().optional().describe("The SKU size"),
    tier: z.string().optional().describe("The SKU tier"),
  })
  .strict();

const applicationPropertiesSchema = z
  .object({
    applicationDefinitionId: z.string().optional().describe("The fully qualified path of managed application definition Id"),
    managedResourceGroupId: z.string().optional().describe("The managed resource group Id"),
    outputs: z.record(z.unknown()).optional().describe("Name and value pairs that define the managed application outputs"),
    parameters: z.record(z.unknown()).optional().describe("Name and value pairs that define the managed application parameters"),
    provisioningState: provisioningStateSchema.optional(),
    uiDefinitionUri: z.string().optional().describe("The blob URI where the UI definition file is located"),
  })
  .strict();

const applicationBodySchema = z
  .object({
    location: z.string().optional().describe("Resource location"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    kind: z.string().optional().describe("The kind of the managed application"),
    managedBy: z.string().optional().describe("ID of the resource that manages this resource"),
    plan: planSchema.optional(),
    identity: identitySchema.optional(),
    sku: skuSchema.optional(),
    properties: applicationPropertiesSchema.optional(),
  })
  .strict()
  .describe("Managed application payload");

const applicationPatchBodySchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags"),
    managedBy: z.string().optional(),
    plan: planPatchableSchema.optional(),
    identity: identitySchema.optional(),
    sku: skuSchema.optional(),
    properties: applicationPropertiesSchema.optional(),
  })
  .strict()
  .describe("Managed application payload for PATCH (only tags are honoured by the service)");

const applicationDefinitionPropertiesSchema = z
  .object({
    artifacts: z
      .array(
        z
          .object({
            name: z.string().optional(),
            type: z.enum(["Template", "Custom"]).optional(),
            uri: z.string().optional(),
          })
          .strict()
      )
      .optional()
      .describe("The collection of managed application artifacts"),
    authorizations: z
      .array(
        z
          .object({
            principalId: z.string().describe("The provider's principal identifier"),
            roleDefinitionId: z.string().describe("The provider's role definition identifier"),
          })
          .strict()
      )
      .optional()
      .describe("The managed application provider authorizations"),
    createUiDefinition: z.record(z.unknown()).optional().describe("The createUiDefinition json"),
    description: z.string().optional().describe("The managed application definition description"),
    displayName: z.string().optional().describe("The managed application definition display name"),
    isEnabled: z.string().optional().describe("A value indicating whether the package is enabled or not"),
    lockLevel: lockLevelSchema.optional(),
    mainTemplate: z.record(z.unknown()).optional().describe("The inline main template json"),
    packageFileUri: z.string().optional().describe("The managed application definition package file Uri"),
  })
  .strict();

const applicationDefinitionBodySchema = z
  .object({
    location: z.string().optional().describe("Resource location"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    managedBy: z.string().optional(),
    identity: identitySchema.optional(),
    sku: skuSchema.optional(),
    properties: applicationDefinitionPropertiesSchema
      .optional()
      .describe("The managed application definition properties"),
  })
  .strict()
  .describe("Managed application definition payload");

const subscriptionScopeSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const applicationScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    applicationName: applicationNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const applicationDefinitionScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    applicationDefinitionName: applicationDefinitionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const applicationIdScopeSchema = z
  .object({ applicationId: applicationIdSchema, apiVersion: apiVersionSchema })
  .strict();

const applicationDefinitionIdScopeSchema = z
  .object({ applicationDefinitionId: applicationDefinitionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const applicationWithBodySchema = applicationScopeSchema.extend({ body: applicationBodySchema }).strict();
const applicationPatchWithBodySchema = applicationScopeSchema
  .extend({ body: applicationPatchBodySchema })
  .strict();
const applicationDefinitionWithBodySchema = applicationDefinitionScopeSchema
  .extend({ body: applicationDefinitionBodySchema })
  .strict();
const applicationByIdWithBodySchema = applicationIdScopeSchema.extend({ body: applicationBodySchema }).strict();
const applicationByIdPatchSchema = applicationIdScopeSchema
  .extend({ body: applicationPatchBodySchema })
  .strict();
const applicationDefinitionByIdWithBodySchema = applicationDefinitionIdScopeSchema
  .extend({ body: applicationDefinitionBodySchema })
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
      name: "applications_list_by_subscription",
      description: `Gets all the applications within a subscription from GET ${APPLICATIONS_BY_SUBSCRIPTION}.`,
      method: "GET",
      path: APPLICATIONS_BY_SUBSCRIPTION,
      operationId: "Applications_ListBySubscription",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(subscriptionScopeSchema, input, async (parsed): Promise<ApplicationListResult> =>
          client.listApplicationsBySubscription({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "application_definitions_list_by_resource_group",
      description: `Lists the managed application definitions in a resource group from GET ${APPLICATION_DEFINITIONS_BY_RESOURCE_GROUP}.`,
      method: "GET",
      path: APPLICATION_DEFINITIONS_BY_RESOURCE_GROUP,
      operationId: "ApplicationDefinitions_ListByResourceGroup",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(resourceGroupScopeSchema, input, async (parsed): Promise<ApplicationDefinitionListResult> =>
          client.listApplicationDefinitionsByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "application_definitions_delete",
      description: `Deletes the managed application definition from DELETE ${APPLICATION_DEFINITION_BY_NAME}.`,
      method: "DELETE",
      path: APPLICATION_DEFINITION_BY_NAME,
      operationId: "ApplicationDefinitions_Delete",
      inputSchema: applicationDefinitionScopeSchema,
      handler: (input) =>
        run(applicationDefinitionScopeSchema, input, async (parsed): Promise<void> =>
          client.deleteApplicationDefinition({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            applicationDefinitionName: parsed.applicationDefinitionName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "application_definitions_get",
      description: `Gets the managed application definition from GET ${APPLICATION_DEFINITION_BY_NAME}.`,
      method: "GET",
      path: APPLICATION_DEFINITION_BY_NAME,
      operationId: "ApplicationDefinitions_Get",
      inputSchema: applicationDefinitionScopeSchema,
      handler: (input) =>
        run(applicationDefinitionScopeSchema, input, async (parsed): Promise<ApplicationDefinition> =>
          client.getApplicationDefinition({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            applicationDefinitionName: parsed.applicationDefinitionName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "application_definitions_create_or_update",
      description: `Creates a new managed application definition with PUT ${APPLICATION_DEFINITION_BY_NAME}.`,
      method: "PUT",
      path: APPLICATION_DEFINITION_BY_NAME,
      operationId: "ApplicationDefinitions_CreateOrUpdate",
      inputSchema: applicationDefinitionWithBodySchema,
      handler: (input) =>
        run(applicationDefinitionWithBodySchema, input, async (parsed): Promise<ApplicationDefinition> =>
          client.createOrUpdateApplicationDefinition(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              applicationDefinitionName: parsed.applicationDefinitionName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as ApplicationDefinition
          )
        ),
    },
    {
      name: "applications_list_by_resource_group",
      description: `Gets all the applications within a resource group from GET ${APPLICATIONS_BY_RESOURCE_GROUP}.`,
      method: "GET",
      path: APPLICATIONS_BY_RESOURCE_GROUP,
      operationId: "Applications_ListByResourceGroup",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(resourceGroupScopeSchema, input, async (parsed): Promise<ApplicationListResult> =>
          client.listApplicationsByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "applications_delete",
      description: `Deletes the managed application from DELETE ${APPLICATION_BY_NAME}.`,
      method: "DELETE",
      path: APPLICATION_BY_NAME,
      operationId: "Applications_Delete",
      inputSchema: applicationScopeSchema,
      handler: (input) =>
        run(applicationScopeSchema, input, async (parsed): Promise<void> =>
          client.deleteApplication({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            applicationName: parsed.applicationName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "applications_get",
      description: `Gets the managed application from GET ${APPLICATION_BY_NAME}.`,
      method: "GET",
      path: APPLICATION_BY_NAME,
      operationId: "Applications_Get",
      inputSchema: applicationScopeSchema,
      handler: (input) =>
        run(applicationScopeSchema, input, async (parsed): Promise<Application> =>
          client.getApplication({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            applicationName: parsed.applicationName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "applications_update",
      description: `Updates an existing managed application (tags only) with PATCH ${APPLICATION_BY_NAME}.`,
      method: "PATCH",
      path: APPLICATION_BY_NAME,
      operationId: "Applications_Update",
      inputSchema: applicationPatchWithBodySchema,
      handler: (input) =>
        run(applicationPatchWithBodySchema, input, async (parsed): Promise<Application> =>
          client.updateApplication(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              applicationName: parsed.applicationName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as Application
          )
        ),
    },
    {
      name: "applications_create_or_update",
      description: `Creates a new managed application with PUT ${APPLICATION_BY_NAME}.`,
      method: "PUT",
      path: APPLICATION_BY_NAME,
      operationId: "Applications_CreateOrUpdate",
      inputSchema: applicationWithBodySchema,
      handler: (input) =>
        run(applicationWithBodySchema, input, async (parsed): Promise<Application> =>
          client.createOrUpdateApplication(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              applicationName: parsed.applicationName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as Application
          )
        ),
    },
    {
      name: "application_definitions_delete_by_id",
      description: `Deletes the managed application definition by ARM id from DELETE ${APPLICATION_DEFINITION_BY_ID}.`,
      method: "DELETE",
      path: APPLICATION_DEFINITION_BY_ID,
      operationId: "ApplicationDefinitions_DeleteById",
      inputSchema: applicationDefinitionIdScopeSchema,
      handler: (input) =>
        run(applicationDefinitionIdScopeSchema, input, async (parsed): Promise<void> =>
          client.deleteApplicationDefinitionById({
            applicationDefinitionId: parsed.applicationDefinitionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "application_definitions_get_by_id",
      description: `Gets the managed application definition by ARM id from GET ${APPLICATION_DEFINITION_BY_ID}.`,
      method: "GET",
      path: APPLICATION_DEFINITION_BY_ID,
      operationId: "ApplicationDefinitions_GetById",
      inputSchema: applicationDefinitionIdScopeSchema,
      handler: (input) =>
        run(applicationDefinitionIdScopeSchema, input, async (parsed): Promise<ApplicationDefinition> =>
          client.getApplicationDefinitionById({
            applicationDefinitionId: parsed.applicationDefinitionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "application_definitions_create_or_update_by_id",
      description: `Creates or updates a managed application definition by ARM id with PUT ${APPLICATION_DEFINITION_BY_ID}.`,
      method: "PUT",
      path: APPLICATION_DEFINITION_BY_ID,
      operationId: "ApplicationDefinitions_CreateOrUpdateById",
      inputSchema: applicationDefinitionByIdWithBodySchema,
      handler: (input) =>
        run(applicationDefinitionByIdWithBodySchema, input, async (parsed): Promise<ApplicationDefinition> =>
          client.createOrUpdateApplicationDefinitionById(
            { applicationDefinitionId: parsed.applicationDefinitionId, apiVersion: parsed.apiVersion },
            parsed.body as ApplicationDefinition
          )
        ),
    },
    {
      name: "applications_delete_by_id",
      description: `Deletes the managed application by ARM id from DELETE ${APPLICATION_BY_ID}.`,
      method: "DELETE",
      path: APPLICATION_BY_ID,
      operationId: "Applications_DeleteById",
      inputSchema: applicationIdScopeSchema,
      handler: (input) =>
        run(applicationIdScopeSchema, input, async (parsed): Promise<void> =>
          client.deleteApplicationById({
            applicationId: parsed.applicationId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "applications_get_by_id",
      description: `Gets the managed application by ARM id from GET ${APPLICATION_BY_ID}.`,
      method: "GET",
      path: APPLICATION_BY_ID,
      operationId: "Applications_GetById",
      inputSchema: applicationIdScopeSchema,
      handler: (input) =>
        run(applicationIdScopeSchema, input, async (parsed): Promise<Application> =>
          client.getApplicationById({
            applicationId: parsed.applicationId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "applications_update_by_id",
      description: `Updates an existing managed application by ARM id (tags only) with PATCH ${APPLICATION_BY_ID}.`,
      method: "PATCH",
      path: APPLICATION_BY_ID,
      operationId: "Applications_UpdateById",
      inputSchema: applicationByIdPatchSchema,
      handler: (input) =>
        run(applicationByIdPatchSchema, input, async (parsed): Promise<Application> =>
          client.updateApplicationById(
            { applicationId: parsed.applicationId, apiVersion: parsed.apiVersion },
            parsed.body as Application
          )
        ),
    },
    {
      name: "applications_create_or_update_by_id",
      description: `Creates a new managed application by ARM id with PUT ${APPLICATION_BY_ID}.`,
      method: "PUT",
      path: APPLICATION_BY_ID,
      operationId: "Applications_CreateOrUpdateById",
      inputSchema: applicationByIdWithBodySchema,
      handler: (input) =>
        run(applicationByIdWithBodySchema, input, async (parsed): Promise<Application> =>
          client.createOrUpdateApplicationById(
            { applicationId: parsed.applicationId, apiVersion: parsed.apiVersion },
            parsed.body as Application
          )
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
