import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Visual Studio provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-visualstudio-csm-2017-11-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("The Azure subscription identifier (defaults to the client subscription)");
const apiVersion = z.string().min(1).optional().describe("The api-version query value");

const tags = z.record(z.string()).optional().describe("Resource tags");
const stringMap = z.record(z.string()).optional().describe("String key/value properties");

const planSchema = z
  .object({
    name: z.string().optional(),
    product: z.string().optional(),
    promotionCode: z.string().optional(),
    publisher: z.string().optional(),
    version: z.string().optional(),
  })
  .strict();

const checkNameAvailabilityParameter = z
  .object({
    resourceName: z.string().optional().describe("The name of the resource to check availability for"),
    resourceType: z.string().optional().describe("The type of resource to check availability for"),
  })
  .strict();

const accountResourceRequest = z
  .object({
    accountName: z.string().optional(),
    location: z.string().optional(),
    operationType: z.enum(["unknown", "create", "update", "link"]).optional(),
    properties: stringMap,
    tags,
  })
  .strict();

const extensionResourceRequest = z
  .object({
    location: z.string().optional(),
    plan: planSchema.optional(),
    properties: stringMap,
    tags,
  })
  .strict();

const targetResourceSchema = z
  .object({
    authorizationReference: z.string().optional(),
    id: z.string(),
    role: z.string(),
  })
  .strict();

const applicationTargetSchema = z
  .object({
    resources: z.array(targetResourceSchema),
    targetType: z.literal("WindowsAppService"),
  })
  .strict();

const applicationSourceSchema = z
  .object({
    applicationConfiguration: z.record(z.string()).optional(),
    applicationType: z.enum(["AspDotNet", "AspDotNetCore", "NodeJs"]),
    sourceType: z.enum(["CodeTemplate", "CodeRepository"]),
  })
  .strict();

const authorizationSchema = z
  .object({
    authorizationType: z.enum(["authorizationToken", "personalAccessToken"]),
    parameters: z.record(z.string()).optional(),
  })
  .strict();

const pipelineTemplateSchema = z
  .object({
    applicationSource: applicationSourceSchema,
    applicationTarget: applicationTargetSchema,
    authorizationDetails: z.record(authorizationSchema),
  })
  .strict();

const projectResourcePropertiesSchema = z
  .object({
    bootstrapPipelineTemplate: pipelineTemplateSchema.optional(),
    ownerUpn: z.string().optional(),
    processTemplateId: z.enum(["Scrum", "Agile", "Cmmi"]).optional(),
    tfsUniqueIdentifier: z.string().optional(),
    versionControlOption: z.enum(["Git", "Tfvc"]).optional(),
  })
  .strict();

const projectResource = z
  .object({
    id: z.string().optional(),
    kind: z.enum(["project", "bootstrappedProject"]).optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    properties: projectResourcePropertiesSchema.optional(),
    tags,
    type: z.string().optional(),
  })
  .strict();

const projectResourceUpdateParameters = z
  .object({
    tags,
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

function pathParams(parsed: { subscriptionId?: string }, extra: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = { ...extra };
  if (parsed.subscriptionId !== undefined) {
    out.subscriptionId = parsed.subscriptionId;
  }
  return out;
}

const operationsSchema = z.object({ apiVersion }).strict();

const checkNameAvailabilitySchema = z
  .object({
    subscriptionId,
    apiVersion,
    body: checkNameAvailabilityParameter,
  })
  .strict();

const projectListSchema = z
  .object({
    resourceGroupName: z.string().min(1),
    rootResourceName: z.string().min(1),
    subscriptionId,
    apiVersion,
  })
  .strict();

const projectItemSchema = z
  .object({
    resourceGroupName: z.string().min(1),
    rootResourceName: z.string().min(1),
    resourceName: z.string().min(1),
    subscriptionId,
    apiVersion,
  })
  .strict();

const projectUpdateSchema = z
  .object({
    resourceGroupName: z.string().min(1),
    rootResourceName: z.string().min(1),
    resourceName: z.string().min(1),
    subscriptionId,
    apiVersion,
    body: projectResourceUpdateParameters,
  })
  .strict();

const projectCreateSchema = z
  .object({
    resourceGroupName: z.string().min(1),
    rootResourceName: z.string().min(1),
    resourceName: z.string().min(1),
    subscriptionId,
    apiVersion,
    validating: z.string().optional().describe("Ignored by the service; send an empty string"),
    body: projectResource,
  })
  .strict();

const accountsListSchema = z
  .object({
    resourceGroupName: z.string().min(1),
    subscriptionId,
    apiVersion,
  })
  .strict();

const extensionListSchema = z
  .object({
    resourceGroupName: z.string().min(1),
    accountResourceName: z.string().min(1),
    subscriptionId,
    apiVersion,
  })
  .strict();

const extensionItemSchema = z
  .object({
    resourceGroupName: z.string().min(1),
    accountResourceName: z.string().min(1),
    extensionResourceName: z.string().min(1),
    subscriptionId,
    apiVersion,
  })
  .strict();

const extensionWriteSchema = z
  .object({
    resourceGroupName: z.string().min(1),
    accountResourceName: z.string().min(1),
    extensionResourceName: z.string().min(1),
    subscriptionId,
    apiVersion,
    body: extensionResourceRequest,
  })
  .strict();

const accountItemSchema = z
  .object({
    resourceGroupName: z.string().min(1),
    resourceName: z.string().min(1),
    subscriptionId,
    apiVersion,
  })
  .strict();

const accountWriteSchema = z
  .object({
    resourceGroupName: z.string().min(1),
    resourceName: z.string().min(1),
    subscriptionId,
    apiVersion,
    body: accountResourceRequest,
  })
  .strict();

const PROJECT_ITEM_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project/{resourceName}";
const EXTENSION_ITEM_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension/{extensionResourceName}";
const ACCOUNT_ITEM_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{resourceName}";

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description:
        "Gets the details of all operations possible on the Microsoft.VisualStudio resource provider (GET /providers/microsoft.visualstudio/operations).",
      method: "GET",
      path: "/providers/microsoft.visualstudio/operations",
      operationId: "Operations_List",
      inputSchema: operationsSchema,
      handler: (input) =>
        run(operationsSchema, input, async (parsed) =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "accounts_check_name_availability",
      description:
        "Checks if the specified Visual Studio Team Services account name is available (POST /subscriptions/{subscriptionId}/providers/microsoft.visualstudio/checkNameAvailability).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/microsoft.visualstudio/checkNameAvailability",
      operationId: "Accounts_CheckNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(checkNameAvailabilitySchema, input, async (parsed) =>
          client.accountsCheckNameAvailability(parsed.body, {
            pathParams: pathParams(parsed, {}),
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "projects_list_by_account_resource",
      description:
        "Gets all Visual Studio Team Services project resources created in the specified Team Services account (GET .../account/{rootResourceName}/project).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project",
      operationId: "Project_ListByAccountResource",
      inputSchema: projectListSchema,
      handler: (input) =>
        run(projectListSchema, input, async (parsed) =>
          client.projectListByAccountResource(parsed.resourceGroupName, parsed.rootResourceName, {
            pathParams: pathParams(parsed, {}),
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "projects_get",
      description: "Gets the details of a Team Services project resource (GET .../project/{resourceName}).",
      method: "GET",
      path: PROJECT_ITEM_PATH,
      operationId: "Projects_Get",
      inputSchema: projectItemSchema,
      handler: (input) =>
        run(projectItemSchema, input, async (parsed) =>
          client.projectsGet(parsed.resourceGroupName, parsed.rootResourceName, parsed.resourceName, {
            pathParams: pathParams(parsed, {}),
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "projects_update",
      description: "Updates the tags of the specified Team Services project (PATCH .../project/{resourceName}).",
      method: "PATCH",
      path: PROJECT_ITEM_PATH,
      operationId: "Projects_Update",
      inputSchema: projectUpdateSchema,
      handler: (input) =>
        run(projectUpdateSchema, input, async (parsed) =>
          client.projectsUpdate(
            parsed.resourceGroupName,
            parsed.rootResourceName,
            parsed.resourceName,
            parsed.body,
            { pathParams: pathParams(parsed, {}), apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "projects_create",
      description:
        "Creates a Team Services project in the collection with the specified name (PUT .../project/{resourceName}).",
      method: "PUT",
      path: PROJECT_ITEM_PATH,
      operationId: "Projects_Create",
      inputSchema: projectCreateSchema,
      handler: (input) =>
        run(projectCreateSchema, input, async (parsed) =>
          client.projectsCreate(
            parsed.resourceGroupName,
            parsed.rootResourceName,
            parsed.resourceName,
            parsed.body,
            {
              pathParams: pathParams(parsed, {}),
              apiVersion: parsed.apiVersion,
              query: parsed.validating === undefined ? {} : { validating: parsed.validating },
            }
          )
        ),
    },
    {
      name: "accounts_list_by_resource_group",
      description:
        "Gets all Visual Studio Team Services account resources under the resource group linked to the specified Azure subscription (GET .../account).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account",
      operationId: "Accounts_ListByResourceGroup",
      inputSchema: accountsListSchema,
      handler: (input) =>
        run(accountsListSchema, input, async (parsed) =>
          client.accountsListByResourceGroup(parsed.resourceGroupName, {
            pathParams: pathParams(parsed, {}),
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "extensions_list_by_account",
      description:
        "Gets the details of the extension resources created within the resource group (GET .../account/{accountResourceName}/extension).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension",
      operationId: "Extensions_ListByAccount",
      inputSchema: extensionListSchema,
      handler: (input) =>
        run(extensionListSchema, input, async (parsed) =>
          client.extensionsListByAccount(parsed.resourceGroupName, parsed.accountResourceName, {
            pathParams: pathParams(parsed, {}),
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "extensions_delete",
      description:
        "Removes an extension resource registration for a Visual Studio Team Services account (DELETE .../extension/{extensionResourceName}).",
      method: "DELETE",
      path: EXTENSION_ITEM_PATH,
      operationId: "Extensions_Delete",
      inputSchema: extensionItemSchema,
      handler: (input) =>
        run(extensionItemSchema, input, async (parsed) => {
          await client.extensionsDelete(
            parsed.resourceGroupName,
            parsed.accountResourceName,
            parsed.extensionResourceName,
            { pathParams: pathParams(parsed, {}), apiVersion: parsed.apiVersion }
          );
          return { deleted: true };
        }),
    },
    {
      name: "extensions_get",
      description:
        "Gets the details of an extension associated with a Visual Studio Team Services account resource (GET .../extension/{extensionResourceName}).",
      method: "GET",
      path: EXTENSION_ITEM_PATH,
      operationId: "Extensions_Get",
      inputSchema: extensionItemSchema,
      handler: (input) =>
        run(extensionItemSchema, input, async (parsed) =>
          client.extensionsGet(
            parsed.resourceGroupName,
            parsed.accountResourceName,
            parsed.extensionResourceName,
            { pathParams: pathParams(parsed, {}), apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "extensions_update",
      description:
        "Updates an existing extension registration for the Visual Studio Team Services account (PATCH .../extension/{extensionResourceName}).",
      method: "PATCH",
      path: EXTENSION_ITEM_PATH,
      operationId: "Extensions_Update",
      inputSchema: extensionWriteSchema,
      handler: (input) =>
        run(extensionWriteSchema, input, async (parsed) =>
          client.extensionsUpdate(
            parsed.resourceGroupName,
            parsed.accountResourceName,
            parsed.extensionResourceName,
            parsed.body,
            { pathParams: pathParams(parsed, {}), apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "extensions_create",
      description:
        "Registers the extension with a Visual Studio Team Services account (PUT .../extension/{extensionResourceName}).",
      method: "PUT",
      path: EXTENSION_ITEM_PATH,
      operationId: "Extensions_Create",
      inputSchema: extensionWriteSchema,
      handler: (input) =>
        run(extensionWriteSchema, input, async (parsed) =>
          client.extensionsCreate(
            parsed.resourceGroupName,
            parsed.accountResourceName,
            parsed.extensionResourceName,
            parsed.body,
            { pathParams: pathParams(parsed, {}), apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "accounts_delete",
      description: "Deletes a Visual Studio Team Services account resource (DELETE .../account/{resourceName}).",
      method: "DELETE",
      path: ACCOUNT_ITEM_PATH,
      operationId: "Accounts_Delete",
      inputSchema: accountItemSchema,
      handler: (input) =>
        run(accountItemSchema, input, async (parsed) => {
          await client.accountsDelete(parsed.resourceGroupName, parsed.resourceName, {
            pathParams: pathParams(parsed, {}),
            apiVersion: parsed.apiVersion,
          });
          return { deleted: true };
        }),
    },
    {
      name: "accounts_get",
      description:
        "Gets the Visual Studio Team Services account resource details (GET .../account/{resourceName}).",
      method: "GET",
      path: ACCOUNT_ITEM_PATH,
      operationId: "Accounts_Get",
      inputSchema: accountItemSchema,
      handler: (input) =>
        run(accountItemSchema, input, async (parsed) =>
          client.accountsGet(parsed.resourceGroupName, parsed.resourceName, {
            pathParams: pathParams(parsed, {}),
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "accounts_create_or_update",
      description:
        "Creates or updates a Visual Studio Team Services account resource (PUT .../account/{resourceName}).",
      method: "PUT",
      path: ACCOUNT_ITEM_PATH,
      operationId: "Accounts_CreateOrUpdate",
      inputSchema: accountWriteSchema,
      handler: (input) =>
        run(accountWriteSchema, input, async (parsed) =>
          client.accountsCreateOrUpdate(
            parsed.resourceGroupName,
            parsed.resourceName,
            parsed.body,
            { pathParams: pathParams(parsed, {}), apiVersion: parsed.apiVersion }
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
