import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Account,
  type AccountListResult,
  type AccountUpdateParameters,
  type ClientOptions,
  type OperationListResult,
  type Project,
  type ProjectListResult,
  type ProjectUpdateParameters,
  type Workspace,
  type WorkspaceListResult,
  type WorkspaceUpdateParameters,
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

/** Semantic MCP server exposing every operation of the Azure ML Team Account Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "apisguru-apis-azure.com-machinelearningexperimentation-machinelearningexperimentation-2017";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.MachineLearningExperimentation/operations";
const ACCOUNTS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningExperimentation/accounts";
const RG_ACCOUNTS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningExperimentation/accounts";
const ACCOUNT_PATH = `${RG_ACCOUNTS_PATH}/{accountName}`;
const WORKSPACES_PATH = `${ACCOUNT_PATH}/workspaces`;
const WORKSPACE_PATH = `${WORKSPACES_PATH}/{workspaceName}`;
const PROJECTS_PATH = `${WORKSPACE_PATH}/projects`;
const PROJECT_PATH = `${PROJECTS_PATH}/{projectName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The Microsoft Azure subscription ID");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2017-05-01-preview)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group to which the machine learning team account belongs");

const accountNameSchema = z
  .string()
  .min(5)
  .max(50)
  .regex(/^[a-zA-Z0-9]*$/)
  .describe("The name of the machine learning team account");

const workspaceNameSchema = z
  .string()
  .min(5)
  .max(50)
  .regex(/^[a-zA-Z0-9]*$/)
  .describe("The name of the machine learning team account workspace");

const projectNameSchema = z
  .string()
  .min(5)
  .max(50)
  .regex(/^[a-zA-Z0-9]*$/)
  .describe("The name of the machine learning project under a team account workspace");

const tagsSchema = z.record(z.string()).optional().describe("The resource tags");

const provisioningStateSchema = z
  .enum(["Creating", "Succeeded", "Updating", "Deleting", "Failed"])
  .optional()
  .describe("The current deployment state of the resource (read-only)");

const resourceFields = {
  id: z.string().optional().describe("The resource ID (read-only)"),
  location: z.string().min(1).describe("The location of the resource"),
  name: z.string().optional().describe("The name of the resource (read-only)"),
  tags: tagsSchema,
  type: z.string().optional().describe("The type of the resource (read-only)"),
};

const storageAccountSchema = z
  .object({
    storageAccountId: z.string().min(1).describe("The fully qualified arm Id of the storage account"),
    accessKey: z.string().min(1).describe("The access key to the storage account"),
  })
  .strict();

const accountPropertiesSchema = z
  .object({
    accountId: z.string().optional().describe("The immutable id associated with this team account (read-only)"),
    creationDate: z.string().optional().describe("The creation date in ISO8601 format (read-only)"),
    description: z.string().optional().describe("The description of this team account"),
    discoveryUri: z.string().optional().describe("The uri for this team account (read-only)"),
    friendlyName: z
      .string()
      .optional()
      .describe("The friendly name for this team account, used as the workspace name in the ARM id"),
    keyVaultId: z.string().min(1).describe("The fully qualified arm id of the user key vault"),
    provisioningState: provisioningStateSchema,
    seats: z.string().optional().describe("The number of users/seats who can access this team account"),
    storageAccount: storageAccountSchema,
    vsoAccountId: z.string().min(1).describe("The fully qualified arm id of the vso account"),
  })
  .strict();

const accountSchema = z
  .object({
    ...resourceFields,
    properties: accountPropertiesSchema.optional(),
  })
  .strict();

const accountPropertiesUpdateSchema = z
  .object({
    description: z.string().optional(),
    friendlyName: z.string().optional(),
    seats: z.string().optional(),
    storageAccountKey: z.string().optional().describe("The key for storage account associated with this team account"),
  })
  .strict();

const accountUpdateSchema = z
  .object({
    properties: accountPropertiesUpdateSchema.optional(),
    tags: tagsSchema,
  })
  .strict();

const workspacePropertiesSchema = z
  .object({
    accountId: z.string().optional().describe("The immutable id of the team account (read-only)"),
    creationDate: z.string().optional().describe("The creation date in ISO8601 format (read-only)"),
    description: z.string().optional(),
    friendlyName: z.string().min(1).describe("The friendly name for this workspace"),
    provisioningState: provisioningStateSchema,
    workspaceId: z.string().optional().describe("The immutable id of this workspace (read-only)"),
  })
  .strict();

const workspaceSchema = z
  .object({
    ...resourceFields,
    properties: workspacePropertiesSchema.optional(),
  })
  .strict();

const workspacePropertiesUpdateSchema = z
  .object({
    description: z.string().optional(),
    friendlyName: z.string().optional(),
  })
  .strict();

const workspaceUpdateSchema = z
  .object({
    properties: workspacePropertiesUpdateSchema.optional(),
    tags: tagsSchema,
  })
  .strict();

const projectPropertiesSchema = z
  .object({
    accountId: z.string().optional().describe("The immutable id of the team account (read-only)"),
    creationDate: z.string().optional().describe("The creation date in ISO8601 format (read-only)"),
    description: z.string().optional(),
    friendlyName: z.string().min(1).describe("The friendly name for this project"),
    gitrepo: z.string().optional().describe("The reference to git repo for this project"),
    projectId: z.string().optional().describe("The immutable id of this project (read-only)"),
    provisioningState: provisioningStateSchema,
    workspaceId: z.string().optional().describe("The immutable id of the workspace (read-only)"),
  })
  .strict();

const projectSchema = z
  .object({
    ...resourceFields,
    properties: projectPropertiesSchema.optional(),
  })
  .strict();

const projectPropertiesUpdateSchema = z
  .object({
    description: z.string().optional(),
    friendlyName: z.string().optional(),
    gitrepo: z.string().optional(),
  })
  .strict();

const projectUpdateSchema = z
  .object({
    properties: projectPropertiesUpdateSchema.optional(),
    tags: tagsSchema,
  })
  .strict();

const operationsSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const accountSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createAccountSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    account: accountSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateAccountSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    parameters: accountUpdateSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const workspaceSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    workspaceName: workspaceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createWorkspaceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    workspaceName: workspaceNameSchema,
    workspace: workspaceSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateWorkspaceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    workspaceName: workspaceNameSchema,
    parameters: workspaceUpdateSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const projectSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    workspaceName: workspaceNameSchema,
    projectName: projectNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createProjectSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    workspaceName: workspaceNameSchema,
    projectName: projectNameSchema,
    project: projectSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateProjectSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    workspaceName: workspaceNameSchema,
    projectName: projectNameSchema,
    parameters: projectUpdateSchema,
    apiVersion: apiVersionSchema,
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

interface AccountScope {
  readonly resourceGroupName: string;
  readonly accountName: string;
}

interface WorkspaceScope extends AccountScope {
  readonly workspaceName: string;
}

interface ProjectScope extends WorkspaceScope {
  readonly projectName: string;
}

function accountScope(scope: AccountScope): AccountScope {
  return { resourceGroupName: scope.resourceGroupName, accountName: scope.accountName };
}

function workspaceScope(scope: WorkspaceScope): WorkspaceScope {
  return { ...accountScope(scope), workspaceName: scope.workspaceName };
}

function projectScope(scope: ProjectScope): ProjectScope {
  return { ...workspaceScope(scope), projectName: scope.projectName };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all of the available Azure Machine Learning Team Accounts REST API operations.",
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsSchema,
      handler: (input) =>
        run(operationsSchema, input, async (parsed): Promise<OperationListResult> =>
          client.listOperations({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "accounts_list",
      description: "Lists all the available machine learning team accounts under the specified subscription.",
      method: "GET",
      path: ACCOUNTS_PATH,
      operationId: "Accounts_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<AccountListResult> =>
          client.listAccounts({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "accounts_list_by_resource_group",
      description: "Lists all the available machine learning team accounts under the specified resource group.",
      method: "GET",
      path: RG_ACCOUNTS_PATH,
      operationId: "Accounts_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<AccountListResult> =>
          client.listAccountsByResourceGroup(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "accounts_delete",
      description: "Deletes a machine learning team account.",
      method: "DELETE",
      path: ACCOUNT_PATH,
      operationId: "Accounts_Delete",
      inputSchema: accountSchemaInput,
      handler: (input) =>
        run(accountSchemaInput, input, async (parsed): Promise<null> => {
          await client.deleteAccount(accountScope(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "accounts_get",
      description: "Gets the properties of the specified machine learning team account.",
      method: "GET",
      path: ACCOUNT_PATH,
      operationId: "Accounts_Get",
      inputSchema: accountSchemaInput,
      handler: (input) =>
        run(accountSchemaInput, input, async (parsed): Promise<Account> =>
          client.getAccount(accountScope(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "accounts_update",
      description: "Updates a machine learning team account with the specified parameters.",
      method: "PATCH",
      path: ACCOUNT_PATH,
      operationId: "Accounts_Update",
      inputSchema: updateAccountSchema,
      handler: (input) =>
        run(updateAccountSchema, input, async (parsed): Promise<Account> => {
          const parameters: AccountUpdateParameters = parsed.parameters;
          return client.updateAccount(accountScope(parsed), parameters, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "accounts_create_or_update",
      description: "Creates or updates a team account with the specified parameters.",
      method: "PUT",
      path: ACCOUNT_PATH,
      operationId: "Accounts_CreateOrUpdate",
      inputSchema: createAccountSchema,
      handler: (input) =>
        run(createAccountSchema, input, async (parsed): Promise<Account> =>
          client.createOrUpdateAccount(accountScope(parsed), parsed.account, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "workspaces_list_by_accounts",
      description: "Lists all the available machine learning workspaces under the specified team account.",
      method: "GET",
      path: WORKSPACES_PATH,
      operationId: "Workspaces_ListByAccounts",
      inputSchema: accountSchemaInput,
      handler: (input) =>
        run(accountSchemaInput, input, async (parsed): Promise<WorkspaceListResult> =>
          client.listWorkspaces(accountScope(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "workspaces_delete",
      description: "Deletes a machine learning workspace.",
      method: "DELETE",
      path: WORKSPACE_PATH,
      operationId: "Workspaces_Delete",
      inputSchema: workspaceSchemaInput,
      handler: (input) =>
        run(workspaceSchemaInput, input, async (parsed): Promise<null> => {
          await client.deleteWorkspace(workspaceScope(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "workspaces_get",
      description: "Gets the properties of the specified machine learning workspace.",
      method: "GET",
      path: WORKSPACE_PATH,
      operationId: "Workspaces_Get",
      inputSchema: workspaceSchemaInput,
      handler: (input) =>
        run(workspaceSchemaInput, input, async (parsed): Promise<Workspace> =>
          client.getWorkspace(workspaceScope(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "workspaces_update",
      description: "Updates a machine learning workspace with the specified parameters.",
      method: "PATCH",
      path: WORKSPACE_PATH,
      operationId: "Workspaces_Update",
      inputSchema: updateWorkspaceSchema,
      handler: (input) =>
        run(updateWorkspaceSchema, input, async (parsed): Promise<Workspace> => {
          const parameters: WorkspaceUpdateParameters = parsed.parameters;
          return client.updateWorkspace(workspaceScope(parsed), parameters, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "workspaces_create_or_update",
      description: "Creates or updates a machine learning workspace with the specified parameters.",
      method: "PUT",
      path: WORKSPACE_PATH,
      operationId: "Workspaces_CreateOrUpdate",
      inputSchema: createWorkspaceSchema,
      handler: (input) =>
        run(createWorkspaceSchema, input, async (parsed): Promise<Workspace> =>
          client.createOrUpdateWorkspace(workspaceScope(parsed), parsed.workspace, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "projects_list_by_workspace",
      description: "Lists all the available machine learning projects under the specified workspace.",
      method: "GET",
      path: `${WORKSPACES_PATH}{workspaceName}/projects`,
      operationId: "Projects_ListByWorkspace",
      inputSchema: workspaceSchemaInput,
      handler: (input) =>
        run(workspaceSchemaInput, input, async (parsed): Promise<ProjectListResult> =>
          client.listProjects(workspaceScope(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "projects_delete",
      description: "Deletes a project.",
      method: "DELETE",
      path: PROJECT_PATH,
      operationId: "Projects_Delete",
      inputSchema: projectSchemaInput,
      handler: (input) =>
        run(projectSchemaInput, input, async (parsed): Promise<null> => {
          await client.deleteProject(projectScope(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "projects_get",
      description: "Gets the properties of the specified machine learning project.",
      method: "GET",
      path: PROJECT_PATH,
      operationId: "Projects_Get",
      inputSchema: projectSchemaInput,
      handler: (input) =>
        run(projectSchemaInput, input, async (parsed): Promise<Project> =>
          client.getProject(projectScope(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "projects_update",
      description: "Updates a project with the specified parameters.",
      method: "PATCH",
      path: PROJECT_PATH,
      operationId: "Projects_Update",
      inputSchema: updateProjectSchema,
      handler: (input) =>
        run(updateProjectSchema, input, async (parsed): Promise<Project> => {
          const parameters: ProjectUpdateParameters = parsed.parameters;
          return client.updateProject(projectScope(parsed), parameters, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "projects_create_or_update",
      description: "Creates or updates a project with the specified parameters.",
      method: "PUT",
      path: PROJECT_PATH,
      operationId: "Projects_CreateOrUpdate",
      inputSchema: createProjectSchema,
      handler: (input) =>
        run(createProjectSchema, input, async (parsed): Promise<Project> =>
          client.createOrUpdateProject(projectScope(parsed), parsed.project, { apiVersion: parsed.apiVersion })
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

export type { ClientOptions };
