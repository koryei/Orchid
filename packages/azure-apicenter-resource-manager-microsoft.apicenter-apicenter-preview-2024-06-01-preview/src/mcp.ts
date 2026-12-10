import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type JsonObject,
  type ListParams,
  type ResourceScope,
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

/** Semantic MCP server exposing every operation of the Azure API Center provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apicenter-resource-manager-microsoft.apicenter-apicenter-preview-2024-06-01-preview";
const SERVER_VERSION = "2024-06-01-preview";
const PATH_PARAM = /\{([A-Za-z0-9_]+)\}/g;
const NAME_PATTERN = /^[a-zA-Z0-9-]{3,90}$/;

const bodySchema = z.record(z.unknown());
const nameSchema = z.string().regex(NAME_PATTERN, "must match ^[a-zA-Z0-9-]{3,90}$");
const subscriptionSchema = z.string().min(1);

type ToolInput = Record<string, unknown>;

interface SchemaOptions {
  query?: boolean;
  body?: boolean;
}

function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(PATH_PARAM)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

function schemaFor(path: string, options: SchemaOptions): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParamNames(path)) {
    shape[name] = name === "subscriptionId" ? subscriptionSchema : nameSchema;
  }
  shape.apiVersion = z.string().min(1).optional();
  if (options.query === true) {
    shape.filter = z.string().min(1).optional();
  }
  if (options.body === true) {
    shape.body = bodySchema;
  }
  return z.object(shape).strict();
}

function str(input: ToolInput, key: string): string {
  const value = input[key];
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return value;
}

function optStr(input: ToolInput, key: string): string | undefined {
  const value = input[key];
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function obj(input: ToolInput): JsonObject {
  return bodySchema.parse(input.body);
}

function listParams(input: ToolInput): ListParams {
  return { filter: optStr(input, "filter"), apiVersion: optStr(input, "apiVersion") };
}

type Scope<K extends keyof ResourceScope> = Required<Pick<ResourceScope, K>>;

function subscriptionScope(input: ToolInput): Scope<"subscriptionId"> {
  return { subscriptionId: str(input, "subscriptionId") };
}

function resourceGroupScope(input: ToolInput): Scope<"subscriptionId" | "resourceGroupName"> {
  return { ...subscriptionScope(input), resourceGroupName: str(input, "resourceGroupName") };
}

function serviceScope(input: ToolInput): Scope<"subscriptionId" | "resourceGroupName" | "serviceName"> {
  return { ...resourceGroupScope(input), serviceName: str(input, "serviceName") };
}

function workspaceScope(
  input: ToolInput
): Scope<"subscriptionId" | "resourceGroupName" | "serviceName" | "workspaceName"> {
  return { ...serviceScope(input), workspaceName: str(input, "workspaceName") };
}

function apiScope(
  input: ToolInput
): Scope<"subscriptionId" | "resourceGroupName" | "serviceName" | "workspaceName" | "apiName"> {
  return { ...workspaceScope(input), apiName: str(input, "apiName") };
}

function versionScope(
  input: ToolInput
): Scope<"subscriptionId" | "resourceGroupName" | "serviceName" | "workspaceName" | "apiName" | "versionName"> {
  return { ...apiScope(input), versionName: str(input, "versionName") };
}

function definitionScope(
  input: ToolInput
): Scope<
  | "subscriptionId"
  | "resourceGroupName"
  | "serviceName"
  | "workspaceName"
  | "apiName"
  | "versionName"
  | "definitionName"
> {
  return { ...versionScope(input), definitionName: str(input, "definitionName") };
}

function metadataSchemaScope(
  input: ToolInput
): Scope<"subscriptionId" | "resourceGroupName" | "serviceName" | "metadataSchemaName"> {
  return { ...serviceScope(input), metadataSchemaName: str(input, "metadataSchemaName") };
}

function deletedServiceScope(
  input: ToolInput
): Scope<"subscriptionId" | "resourceGroupName" | "deletedServiceName"> {
  return { ...resourceGroupScope(input), deletedServiceName: str(input, "deletedServiceName") };
}

function apiSourceScope(
  input: ToolInput
): Scope<"subscriptionId" | "resourceGroupName" | "serviceName" | "workspaceName" | "apiSourceName"> {
  return { ...workspaceScope(input), apiSourceName: str(input, "apiSourceName") };
}

function deploymentScope(
  input: ToolInput
): Scope<"subscriptionId" | "resourceGroupName" | "serviceName" | "workspaceName" | "apiName" | "deploymentName"> {
  return { ...apiScope(input), deploymentName: str(input, "deploymentName") };
}

function environmentScope(
  input: ToolInput
): Scope<"subscriptionId" | "resourceGroupName" | "serviceName" | "workspaceName" | "environmentName"> {
  return { ...workspaceScope(input), environmentName: str(input, "environmentName") };
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

class InputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InputError";
  }
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run(
  schema: z.ZodTypeAny,
  input: unknown,
  execute: (parsed: ToolInput) => Promise<unknown>
): Promise<McpToolResult> {
  let parsed: ToolInput;
  try {
    parsed = schema.parse(input) as ToolInput;
  } catch (error) {
    const message =
      error instanceof z.ZodError ? error.issues.map((issue) => issue.message).join("; ") : "Invalid input";
    return errorResult(new InputError(message));
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

interface ToolDefinition {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  query?: boolean;
  body?: boolean;
  call: (client: OrchidClient, input: ToolInput) => Promise<unknown>;
}

const GROUP = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter";
const SERVICES = `${GROUP}/services`;
const SERVICE = `${SERVICES}/{serviceName}`;
const WORKSPACE = `${SERVICE}/workspaces/{workspaceName}`;
const API = `${WORKSPACE}/apis/{apiName}`;
const VERSION = `${API}/versions/{versionName}`;
const DEFINITION = `${VERSION}/definitions/{definitionName}`;

const TOOL_DEFINITIONS: readonly ToolDefinition[] = [
  {
    name: "operations_list",
    description: "List the operations for the provider.",
    method: "GET",
    path: "/providers/Microsoft.ApiCenter/operations",
    operationId: "Operations_List",
    call: (client, input) => client.operationsList(listParams(input)),
  },
  {
    name: "deleted_services_list_by_subscription",
    description: "Lists services within an Azure subscription.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiCenter/deletedServices",
    operationId: "DeletedServices_ListBySubscription",
    call: (client, input) => client.deletedServicesListBySubscription(subscriptionScope(input), listParams(input)),
  },
  {
    name: "services_list_by_subscription",
    description: "Lists services within an Azure subscription.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiCenter/services",
    operationId: "Services_ListBySubscription",
    call: (client, input) => client.servicesListBySubscription(subscriptionScope(input), listParams(input)),
  },
  {
    name: "deleted_services_list",
    description: "Lists soft-deleted services.",
    method: "GET",
    path: `${GROUP}/deletedServices`,
    operationId: "DeletedServices_List",
    query: true,
    call: (client, input) => client.deletedServicesList(resourceGroupScope(input), listParams(input)),
  },
  {
    name: "deleted_services_get",
    description: "Returns details of the soft-deleted service.",
    method: "GET",
    path: `${GROUP}/deletedServices/{deletedServiceName}`,
    operationId: "DeletedServices_Get",
    call: (client, input) => client.deletedServicesGet(deletedServiceScope(input)),
  },
  {
    name: "deleted_services_delete",
    description: "Permanently deletes specified service.",
    method: "DELETE",
    path: `${GROUP}/deletedServices/{deletedServiceName}`,
    operationId: "DeletedServices_Delete",
    call: (client, input) => client.deletedServicesDelete(deletedServiceScope(input)),
  },
  {
    name: "services_list_by_resource_group",
    description: "Returns a collection of services within the resource group.",
    method: "GET",
    path: SERVICES,
    operationId: "Services_ListByResourceGroup",
    call: (client, input) => client.servicesListByResourceGroup(resourceGroupScope(input), listParams(input)),
  },
  {
    name: "services_get",
    description: "Returns details of the service.",
    method: "GET",
    path: SERVICE,
    operationId: "Services_Get",
    call: (client, input) => client.servicesGet(serviceScope(input)),
  },
  {
    name: "services_create_or_update",
    description: "Creates new or updates existing API Center service.",
    method: "PUT",
    path: SERVICE,
    operationId: "Services_CreateOrUpdate",
    body: true,
    call: (client, input) => client.servicesCreateOrUpdate(serviceScope(input), obj(input)),
  },
  {
    name: "services_update",
    description: "Updates existing service.",
    method: "PATCH",
    path: SERVICE,
    operationId: "Services_Update",
    body: true,
    call: (client, input) => client.servicesUpdate(serviceScope(input), obj(input)),
  },
  {
    name: "services_delete",
    description: "Deletes specified service.",
    method: "DELETE",
    path: SERVICE,
    operationId: "Services_Delete",
    call: (client, input) => client.servicesDelete(serviceScope(input)),
  },
  {
    name: "services_export_metadata_schema",
    description: "Exports the effective metadata schema.",
    method: "POST",
    path: `${SERVICE}/exportMetadataSchema`,
    operationId: "Services_ExportMetadataSchema",
    body: true,
    call: (client, input) => client.servicesExportMetadataSchema(serviceScope(input), obj(input)),
  },
  {
    name: "metadata_schemas_list",
    description: "Returns a collection of metadata schemas.",
    method: "GET",
    path: `${SERVICE}/metadataSchemas`,
    operationId: "MetadataSchemas_List",
    query: true,
    call: (client, input) => client.metadataSchemasList(serviceScope(input), listParams(input)),
  },
  {
    name: "metadata_schemas_get",
    description: "Returns details of the metadata schema.",
    method: "GET",
    path: `${SERVICE}/metadataSchemas/{metadataSchemaName}`,
    operationId: "MetadataSchemas_Get",
    call: (client, input) => client.metadataSchemasGet(metadataSchemaScope(input)),
  },
  {
    name: "metadata_schemas_create_or_update",
    description: "Creates new or updates existing metadata schema.",
    method: "PUT",
    path: `${SERVICE}/metadataSchemas/{metadataSchemaName}`,
    operationId: "MetadataSchemas_CreateOrUpdate",
    body: true,
    call: (client, input) => client.metadataSchemasCreateOrUpdate(metadataSchemaScope(input), obj(input)),
  },
  {
    name: "metadata_schemas_delete",
    description: "Deletes specified metadata schema.",
    method: "DELETE",
    path: `${SERVICE}/metadataSchemas/{metadataSchemaName}`,
    operationId: "MetadataSchemas_Delete",
    call: (client, input) => client.metadataSchemasDelete(metadataSchemaScope(input)),
  },
  {
    name: "metadata_schemas_head",
    description: "Checks if specified metadata schema exists.",
    method: "HEAD",
    path: `${SERVICE}/metadataSchemas/{metadataSchemaName}`,
    operationId: "MetadataSchemas_Head",
    call: (client, input) => client.metadataSchemasHead(metadataSchemaScope(input)),
  },
  {
    name: "workspaces_list",
    description: "Returns a collection of workspaces.",
    method: "GET",
    path: `${SERVICE}/workspaces`,
    operationId: "Workspaces_List",
    query: true,
    call: (client, input) => client.workspacesList(serviceScope(input), listParams(input)),
  },
  {
    name: "workspaces_get",
    description: "Returns details of the workspace.",
    method: "GET",
    path: WORKSPACE,
    operationId: "Workspaces_Get",
    call: (client, input) => client.workspacesGet(workspaceScope(input)),
  },
  {
    name: "workspaces_create_or_update",
    description: "Creates new or updates existing workspace.",
    method: "PUT",
    path: WORKSPACE,
    operationId: "Workspaces_CreateOrUpdate",
    body: true,
    call: (client, input) => client.workspacesCreateOrUpdate(workspaceScope(input), obj(input)),
  },
  {
    name: "workspaces_delete",
    description: "Deletes specified workspace.",
    method: "DELETE",
    path: WORKSPACE,
    operationId: "Workspaces_Delete",
    call: (client, input) => client.workspacesDelete(workspaceScope(input)),
  },
  {
    name: "workspaces_head",
    description: "Checks if specified workspace exists.",
    method: "HEAD",
    path: WORKSPACE,
    operationId: "Workspaces_Head",
    call: (client, input) => client.workspacesHead(workspaceScope(input)),
  },
  {
    name: "api_sources_list",
    description: "Returns a collection of API sources.",
    method: "GET",
    path: `${WORKSPACE}/apiSources`,
    operationId: "ApiSources_List",
    query: true,
    call: (client, input) => client.apiSourcesList(workspaceScope(input), listParams(input)),
  },
  {
    name: "api_sources_get",
    description: "Returns details of the API source.",
    method: "GET",
    path: `${WORKSPACE}/apiSources/{apiSourceName}`,
    operationId: "ApiSources_Get",
    call: (client, input) => client.apiSourcesGet(apiSourceScope(input)),
  },
  {
    name: "api_sources_create_or_update",
    description: "Creates new or updates existing API source.",
    method: "PUT",
    path: `${WORKSPACE}/apiSources/{apiSourceName}`,
    operationId: "ApiSources_CreateOrUpdate",
    body: true,
    call: (client, input) => client.apiSourcesCreateOrUpdate(apiSourceScope(input), obj(input)),
  },
  {
    name: "api_sources_delete",
    description: "Deletes specified API source.",
    method: "DELETE",
    path: `${WORKSPACE}/apiSources/{apiSourceName}`,
    operationId: "ApiSources_Delete",
    call: (client, input) => client.apiSourcesDelete(apiSourceScope(input)),
  },
  {
    name: "api_sources_head",
    description: "Checks if specified API source exists.",
    method: "HEAD",
    path: `${WORKSPACE}/apiSources/{apiSourceName}`,
    operationId: "ApiSources_Head",
    call: (client, input) => client.apiSourcesHead(apiSourceScope(input)),
  },
  {
    name: "apis_list",
    description: "Returns a collection of APIs.",
    method: "GET",
    path: `${WORKSPACE}/apis`,
    operationId: "Apis_List",
    query: true,
    call: (client, input) => client.apisList(workspaceScope(input), listParams(input)),
  },
  {
    name: "apis_get",
    description: "Returns details of the API.",
    method: "GET",
    path: API,
    operationId: "Apis_Get",
    call: (client, input) => client.apisGet(apiScope(input)),
  },
  {
    name: "apis_create_or_update",
    description: "Creates new or updates existing API.",
    method: "PUT",
    path: API,
    operationId: "Apis_CreateOrUpdate",
    body: true,
    call: (client, input) => client.apisCreateOrUpdate(apiScope(input), obj(input)),
  },
  {
    name: "apis_delete",
    description: "Deletes specified API.",
    method: "DELETE",
    path: API,
    operationId: "Apis_Delete",
    call: (client, input) => client.apisDelete(apiScope(input)),
  },
  {
    name: "apis_head",
    description: "Checks if specified API exists.",
    method: "HEAD",
    path: API,
    operationId: "Apis_Head",
    call: (client, input) => client.apisHead(apiScope(input)),
  },
  {
    name: "deployments_list",
    description: "Returns a collection of API deployments.",
    method: "GET",
    path: `${API}/deployments`,
    operationId: "Deployments_List",
    query: true,
    call: (client, input) => client.deploymentsList(apiScope(input), listParams(input)),
  },
  {
    name: "deployments_get",
    description: "Returns details of the API deployment.",
    method: "GET",
    path: `${API}/deployments/{deploymentName}`,
    operationId: "Deployments_Get",
    call: (client, input) => client.deploymentsGet(deploymentScope(input)),
  },
  {
    name: "deployments_create_or_update",
    description: "Creates new or updates existing API deployment.",
    method: "PUT",
    path: `${API}/deployments/{deploymentName}`,
    operationId: "Deployments_CreateOrUpdate",
    body: true,
    call: (client, input) => client.deploymentsCreateOrUpdate(deploymentScope(input), obj(input)),
  },
  {
    name: "deployments_delete",
    description: "Deletes API deployment.",
    method: "DELETE",
    path: `${API}/deployments/{deploymentName}`,
    operationId: "Deployments_Delete",
    call: (client, input) => client.deploymentsDelete(deploymentScope(input)),
  },
  {
    name: "deployments_head",
    description: "Checks if specified API deployment exists.",
    method: "HEAD",
    path: `${API}/deployments/{deploymentName}`,
    operationId: "Deployments_Head",
    call: (client, input) => client.deploymentsHead(deploymentScope(input)),
  },
  {
    name: "api_versions_list",
    description: "Returns a collection of API versions.",
    method: "GET",
    path: `${API}/versions`,
    operationId: "ApiVersions_List",
    query: true,
    call: (client, input) => client.apiVersionsList(apiScope(input), listParams(input)),
  },
  {
    name: "api_versions_get",
    description: "Returns details of the API version.",
    method: "GET",
    path: VERSION,
    operationId: "ApiVersions_Get",
    call: (client, input) => client.apiVersionsGet(versionScope(input)),
  },
  {
    name: "api_versions_create_or_update",
    description: "Creates new or updates existing API version.",
    method: "PUT",
    path: VERSION,
    operationId: "ApiVersions_CreateOrUpdate",
    body: true,
    call: (client, input) => client.apiVersionsCreateOrUpdate(versionScope(input), obj(input)),
  },
  {
    name: "api_versions_delete",
    description: "Deletes specified API version.",
    method: "DELETE",
    path: VERSION,
    operationId: "ApiVersions_Delete",
    call: (client, input) => client.apiVersionsDelete(versionScope(input)),
  },
  {
    name: "api_versions_head",
    description: "Checks if specified API version exists.",
    method: "HEAD",
    path: VERSION,
    operationId: "ApiVersions_Head",
    call: (client, input) => client.apiVersionsHead(versionScope(input)),
  },
  {
    name: "api_definitions_list",
    description: "Returns a collection of API definitions.",
    method: "GET",
    path: `${VERSION}/definitions`,
    operationId: "ApiDefinitions_List",
    query: true,
    call: (client, input) => client.apiDefinitionsList(versionScope(input), listParams(input)),
  },
  {
    name: "api_definitions_get",
    description: "Returns details of the API definition.",
    method: "GET",
    path: DEFINITION,
    operationId: "ApiDefinitions_Get",
    call: (client, input) => client.apiDefinitionsGet(definitionScope(input)),
  },
  {
    name: "api_definitions_create_or_update",
    description: "Creates new or updates existing API definition.",
    method: "PUT",
    path: DEFINITION,
    operationId: "ApiDefinitions_CreateOrUpdate",
    body: true,
    call: (client, input) => client.apiDefinitionsCreateOrUpdate(definitionScope(input), obj(input)),
  },
  {
    name: "api_definitions_delete",
    description: "Deletes specified API definition.",
    method: "DELETE",
    path: DEFINITION,
    operationId: "ApiDefinitions_Delete",
    call: (client, input) => client.apiDefinitionsDelete(definitionScope(input)),
  },
  {
    name: "api_definitions_head",
    description: "Checks if specified API definition exists.",
    method: "HEAD",
    path: DEFINITION,
    operationId: "ApiDefinitions_Head",
    call: (client, input) => client.apiDefinitionsHead(definitionScope(input)),
  },
  {
    name: "api_definitions_export_specification",
    description: "Exports the API specification.",
    method: "POST",
    path: `${DEFINITION}/exportSpecification`,
    operationId: "ApiDefinitions_ExportSpecification",
    call: (client, input) => client.apiDefinitionsExportSpecification(definitionScope(input)),
  },
  {
    name: "api_definitions_import_specification",
    description: "Imports the API specification.",
    method: "POST",
    path: `${DEFINITION}/importSpecification`,
    operationId: "ApiDefinitions_ImportSpecification",
    body: true,
    call: (client, input) => client.apiDefinitionsImportSpecification(definitionScope(input), obj(input)),
  },
  {
    name: "environments_list",
    description: "Returns a collection of environments.",
    method: "GET",
    path: `${WORKSPACE}/environments`,
    operationId: "Environments_List",
    query: true,
    call: (client, input) => client.environmentsList(workspaceScope(input), listParams(input)),
  },
  {
    name: "environments_get",
    description: "Returns details of the environment.",
    method: "GET",
    path: `${WORKSPACE}/environments/{environmentName}`,
    operationId: "Environments_Get",
    call: (client, input) => client.environmentsGet(environmentScope(input)),
  },
  {
    name: "environments_create_or_update",
    description: "Creates new or updates existing environment.",
    method: "PUT",
    path: `${WORKSPACE}/environments/{environmentName}`,
    operationId: "Environments_CreateOrUpdate",
    body: true,
    call: (client, input) => client.environmentsCreateOrUpdate(environmentScope(input), obj(input)),
  },
  {
    name: "environments_delete",
    description: "Deletes the environment.",
    method: "DELETE",
    path: `${WORKSPACE}/environments/{environmentName}`,
    operationId: "Environments_Delete",
    call: (client, input) => client.environmentsDelete(environmentScope(input)),
  },
  {
    name: "environments_head",
    description: "Checks if specified environment exists.",
    method: "HEAD",
    path: `${WORKSPACE}/environments/{environmentName}`,
    operationId: "Environments_Head",
    call: (client, input) => client.environmentsHead(environmentScope(input)),
  },
];

function defineTool(client: OrchidClient, definition: ToolDefinition): McpTool {
  const schema = schemaFor(definition.path, { query: definition.query === true, body: definition.body === true });
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: schema,
    handler: (input: unknown) => run(schema, input, (parsed) => definition.call(client, parsed)),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_DEFINITIONS.map((definition) => defineTool(client, definition));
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
