import { z } from "zod";
import {
  ApiError,
  VisualStudioClient,
  type AccountResource,
  type AccountResourceListResult,
  type AccountResourceRequest,
  type AccountTagRequest,
  type CheckNameAvailabilityParameter,
  type CheckNameAvailabilityResult,
  type ExtensionResource,
  type ExtensionResourceListResult,
  type ExtensionResourceRequest,
  type OperationListResult,
  type ProjectResource,
  type ProjectResourceListResult,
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

/** Semantic MCP server exposing every operation of the Visual Studio CSM API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-visualstudio-csm-2014-04-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription identifier.");
const resourceGroupNameSchema = z.string().min(1).describe("Name of the resource group within the Azure subscription.");
const rootResourceNameSchema = z.string().min(1).describe("Name of the Team Services account.");
const projectResourceNameSchema = z.string().min(1).describe("Name of the Team Services project.");
const subContainerNameSchema = z
  .string()
  .min(1)
  .describe("The project container name. This parameter should be set to the project resource name.");
const operationSchema = z.string().min(1).describe("The operation type. The only supported value is 'put'.");
const jobIdSchema = z.string().optional().describe("The job identifier (UUID) of the project creation job.");
const accountResourceNameSchema = z
  .string()
  .min(1)
  .describe("The name of the Visual Studio Team Services account resource.");
const extensionResourceNameSchema = z.string().min(1).describe("The name of the extension, for example ms.example.");
const accountResourceSchema = z.string().min(1).describe("Name of the Visual Studio Team Services account resource.");
const validatingSchema = z
  .string()
  .optional()
  .describe("This parameter is ignored and should be set to an empty string.");

const stringMapSchema = z.record(z.string()).describe("String key/value pairs.");

const checkNameAvailabilityParameterSchema: z.ZodType<CheckNameAvailabilityParameter> = z
  .object({
    resourceName: z.string().optional().describe("The name of the resource to check availability for."),
    resourceType: z.string().optional().describe("The type of resource to check availability for."),
  })
  .strict();

const projectResourceSchema: z.ZodType<ProjectResource> = z
  .object({
    id: z.string().optional().describe("Unique identifier of the resource."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    tags: stringMapSchema.optional().describe("Resource tags."),
    type: z.string().optional().describe("Resource type."),
    properties: stringMapSchema.optional().describe("Key/value pair of project resource properties."),
  })
  .strict();

const extensionResourcePlanSchema = z
  .object({
    name: z.string().optional().describe("Name of the plan."),
    product: z.string().optional().describe("Product name."),
    promotionCode: z.string().optional().describe("Optional promotion code associated with the plan."),
    publisher: z.string().optional().describe("Name of the extension publisher."),
    version: z.string().optional().describe("A string that uniquely identifies the plan version."),
  })
  .strict();

const extensionResourceRequestSchema: z.ZodType<ExtensionResourceRequest> = z
  .object({
    location: z.string().optional().describe("The Azure region of the Visual Studio account."),
    plan: extensionResourcePlanSchema.optional().describe("Plan data for the extension resource."),
    properties: stringMapSchema.optional().describe("A dictionary of extended properties."),
    tags: stringMapSchema.optional().describe("A dictionary of user-defined tags."),
  })
  .strict();

const accountTagRequestSchema: z.ZodType<AccountTagRequest> = z
  .object({
    tags: stringMapSchema.optional().describe("The custom tags of the resource."),
  })
  .strict();

const accountResourceRequestSchema: z.ZodType<AccountResourceRequest> = z
  .object({
    accountName: z.string().optional().describe("The account name."),
    location: z.string().optional().describe("The Azure instance location."),
    operationType: z
      .enum(["unknown", "create", "update", "link"])
      .optional()
      .describe("The type of the operation."),
    properties: stringMapSchema.optional().describe("The custom properties of the resource."),
    tags: stringMapSchema.optional().describe("The custom tags of the resource."),
  })
  .strict();

const operationsListSchema = z.object({}).strict();

const checkNameAvailabilitySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    body: checkNameAvailabilityParameterSchema.describe("Parameters describing the name to check availability for."),
  })
  .strict();

const projectsListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    rootResourceName: rootResourceNameSchema,
  })
  .strict();

const projectKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    rootResourceName: rootResourceNameSchema,
    resourceName: projectResourceNameSchema,
  })
  .strict();

const projectBodySchema = projectKeySchema
  .extend({ body: projectResourceSchema.describe("The request data.") })
  .strict();

const projectCreateSchema = projectKeySchema
  .extend({
    body: projectResourceSchema.describe("The request data."),
    validating: validatingSchema,
  })
  .strict();

const projectJobStatusSchema = projectKeySchema
  .extend({
    subContainerName: subContainerNameSchema,
    operation: operationSchema,
    jobId: jobIdSchema,
  })
  .strict();

const accountsListSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const extensionsListSchema = accountsListSchema.extend({ accountResourceName: accountResourceNameSchema }).strict();

const extensionKeySchema = extensionsListSchema.extend({ extensionResourceName: extensionResourceNameSchema }).strict();

const extensionBodySchema = extensionKeySchema
  .extend({
    body: extensionResourceRequestSchema.describe("An object containing additional information related to the request."),
  })
  .strict();

const accountKeySchema = accountsListSchema.extend({ resourceName: accountResourceSchema }).strict();

const accountTagBodySchema = accountKeySchema
  .extend({ body: accountTagRequestSchema.describe("The request data.") })
  .strict();

const accountBodySchema = accountKeySchema
  .extend({ body: accountResourceRequestSchema.describe("The request data.") })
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: VisualStudioClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Gets the details of all operations possible on the Microsoft.VisualStudio resource provider.",
      method: "GET",
      path: "/providers/microsoft.visualstudio/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(
          operationsListSchema,
          input,
          async (): Promise<OperationListResult> => client.listOperations()
        ),
    },
    {
      name: "accounts_check_name_availability",
      description: "Checks if the specified Visual Studio Team Services account name is available.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/microsoft.visualstudio/checkNameAvailability",
      operationId: "Accounts_CheckNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(
          checkNameAvailabilitySchema,
          input,
          async (parsed): Promise<CheckNameAvailabilityResult> =>
            client.checkNameAvailability(parsed.subscriptionId, parsed.body)
        ),
    },
    {
      name: "projects_list_by_resource_group",
      description: "Gets all Visual Studio Team Services project resources created in the specified account.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project",
      operationId: "Projects_ListByResourceGroup",
      inputSchema: projectsListSchema,
      handler: (input) =>
        run(
          projectsListSchema,
          input,
          async (parsed): Promise<ProjectResourceListResult> =>
            client.listProjects(parsed.subscriptionId, parsed.resourceGroupName, parsed.rootResourceName)
        ),
    },
    {
      name: "projects_get",
      description: "Gets the details of a Team Services project resource.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project/{resourceName}",
      operationId: "Projects_Get",
      inputSchema: projectKeySchema,
      handler: (input) =>
        run(
          projectKeySchema,
          input,
          async (parsed): Promise<ProjectResource> =>
            client.getProject(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.rootResourceName,
              parsed.resourceName
            )
        ),
    },
    {
      name: "projects_update",
      description: "Updates the tags of the specified Team Services project.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project/{resourceName}",
      operationId: "Projects_Update",
      inputSchema: projectBodySchema,
      handler: (input) =>
        run(
          projectBodySchema,
          input,
          async (parsed): Promise<ProjectResource> =>
            client.updateProject(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.rootResourceName,
              parsed.resourceName,
              parsed.body
            )
        ),
    },
    {
      name: "projects_create",
      description: "Creates a Team Services project in the collection with the specified name.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project/{resourceName}",
      operationId: "Projects_Create",
      inputSchema: projectCreateSchema,
      handler: (input) =>
        run(
          projectCreateSchema,
          input,
          async (parsed): Promise<ProjectResource> =>
            client.createProject(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.rootResourceName,
              parsed.resourceName,
              parsed.body,
              { validating: parsed.validating }
            )
        ),
    },
    {
      name: "projects_get_job_status",
      description: "Gets the status of the project resource creation job.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project/{resourceName}/subContainers/{subContainerName}/status",
      operationId: "Projects_GetJobStatus",
      inputSchema: projectJobStatusSchema,
      handler: (input) =>
        run(
          projectJobStatusSchema,
          input,
          async (parsed): Promise<ProjectResource> =>
            client.getProjectJobStatus(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.rootResourceName,
              parsed.resourceName,
              parsed.subContainerName,
              { operation: parsed.operation, jobId: parsed.jobId }
            )
        ),
    },
    {
      name: "accounts_list_by_resource_group",
      description: "Gets all account resources under the resource group linked to the specified subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account",
      operationId: "Accounts_ListByResourceGroup",
      inputSchema: accountsListSchema,
      handler: (input) =>
        run(
          accountsListSchema,
          input,
          async (parsed): Promise<AccountResourceListResult> =>
            client.listAccountsByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "extensions_list_by_account",
      description: "Gets the details of the extension resources created within the resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension",
      operationId: "Extensions_ListByAccount",
      inputSchema: extensionsListSchema,
      handler: (input) =>
        run(
          extensionsListSchema,
          input,
          async (parsed): Promise<ExtensionResourceListResult> =>
            client.listExtensions(parsed.subscriptionId, parsed.resourceGroupName, parsed.accountResourceName)
        ),
    },
    {
      name: "extensions_delete",
      description: "Removes an extension resource registration for a Visual Studio Team Services account.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension/{extensionResourceName}",
      operationId: "Extensions_Delete",
      inputSchema: extensionKeySchema,
      handler: (input) =>
        run(extensionKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteExtension(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.accountResourceName,
            parsed.extensionResourceName
          );
          return null;
        }),
    },
    {
      name: "extensions_get",
      description: "Gets the details of an extension associated with a Visual Studio Team Services account resource.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension/{extensionResourceName}",
      operationId: "Extensions_Get",
      inputSchema: extensionKeySchema,
      handler: (input) =>
        run(
          extensionKeySchema,
          input,
          async (parsed): Promise<ExtensionResource> =>
            client.getExtension(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.accountResourceName,
              parsed.extensionResourceName
            )
        ),
    },
    {
      name: "extensions_update",
      description: "Updates an existing extension registration for the Visual Studio Team Services account.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension/{extensionResourceName}",
      operationId: "Extensions_Update",
      inputSchema: extensionBodySchema,
      handler: (input) =>
        run(
          extensionBodySchema,
          input,
          async (parsed): Promise<ExtensionResource> =>
            client.updateExtension(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.accountResourceName,
              parsed.extensionResourceName,
              parsed.body
            )
        ),
    },
    {
      name: "extensions_create",
      description: "Registers the extension with a Visual Studio Team Services account.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension/{extensionResourceName}",
      operationId: "Extensions_Create",
      inputSchema: extensionBodySchema,
      handler: (input) =>
        run(
          extensionBodySchema,
          input,
          async (parsed): Promise<ExtensionResource> =>
            client.createExtension(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.accountResourceName,
              parsed.extensionResourceName,
              parsed.body
            )
        ),
    },
    {
      name: "accounts_delete",
      description: "Deletes a Visual Studio Team Services account resource.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{resourceName}",
      operationId: "Accounts_Delete",
      inputSchema: accountKeySchema,
      handler: (input) =>
        run(accountKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteAccount(parsed.subscriptionId, parsed.resourceGroupName, parsed.resourceName);
          return null;
        }),
    },
    {
      name: "accounts_get",
      description: "Gets the Visual Studio Team Services account resource details.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{resourceName}",
      operationId: "Accounts_Get",
      inputSchema: accountKeySchema,
      handler: (input) =>
        run(
          accountKeySchema,
          input,
          async (parsed): Promise<AccountResource> =>
            client.getAccount(parsed.subscriptionId, parsed.resourceGroupName, parsed.resourceName)
        ),
    },
    {
      name: "accounts_update",
      description: "Updates tags for Visual Studio Team Services account resource.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{resourceName}",
      operationId: "Accounts_Update",
      inputSchema: accountTagBodySchema,
      handler: (input) =>
        run(
          accountTagBodySchema,
          input,
          async (parsed): Promise<AccountResource> =>
            client.updateAccount(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.resourceName,
              parsed.body
            )
        ),
    },
    {
      name: "accounts_create_or_update",
      description: "Creates or updates a Visual Studio Team Services account resource.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{resourceName}",
      operationId: "Accounts_CreateOrUpdate",
      inputSchema: accountBodySchema,
      handler: (input) =>
        run(
          accountBodySchema,
          input,
          async (parsed): Promise<AccountResource> =>
            client.createOrUpdateAccount(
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
export function createMcpServer(client: VisualStudioClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new VisualStudioClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new VisualStudioClient());
