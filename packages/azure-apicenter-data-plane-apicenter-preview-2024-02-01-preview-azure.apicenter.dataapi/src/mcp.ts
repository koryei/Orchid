import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Api,
  type ApiDefinition,
  type ApiDeployment,
  type ApiVersion,
  type Environment,
  type OperationStatus,
  type PagedApi,
  type PagedApiAll,
  type PagedApiDefinition,
  type PagedApiDeployment,
  type PagedApiVersion,
  type PagedEnvironment,
  type PagedEnvironmentAll,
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

/** Semantic MCP server exposing every operation of the Data API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apicenter-data-plane-apicenter-preview-2024-02-01-preview-azure.apicenter.dataapi";
const SERVER_VERSION = "2024-02-01-preview";

const identifier = (label: string) =>
  z.string().min(1).max(50).describe(`Workspace-scoped ${label} identifier (max 50 characters)`);

const workspaceNameSchema = identifier("workspace");
const apiNameSchema = identifier("API");
const versionNameSchema = identifier("API version");
const definitionNameSchema = identifier("API definition");
const deploymentNameSchema = identifier("deployment");
const environmentNameSchema = identifier("environment");
const operationIdSchema = z.string().min(1).describe("The unique ID of the long-running operation");

const topSchema = z.number().int().optional().describe("The number of result items to return");
const skipSchema = z.number().int().optional().describe("The number of result items to skip");
const maxPageSizeSchema = z
  .number()
  .int()
  .optional()
  .describe("The maximum number of result items per page");

const pageSchema = {
  top: topSchema,
  skip: skipSchema,
  maxPageSize: maxPageSizeSchema,
};

const workspaceScoped = z.object({ workspaceName: workspaceNameSchema }).strict();
const apiScoped = z
  .object({ workspaceName: workspaceNameSchema, apiName: apiNameSchema })
  .strict();
const versionScoped = z
  .object({
    workspaceName: workspaceNameSchema,
    apiName: apiNameSchema,
    versionName: versionNameSchema,
  })
  .strict();
const definitionScoped = z
  .object({
    workspaceName: workspaceNameSchema,
    apiName: apiNameSchema,
    versionName: versionNameSchema,
    definitionName: definitionNameSchema,
  })
  .strict();

const listAllApisSchema = z.object(pageSchema).strict();
const listAllEnvironmentsSchema = z.object(pageSchema).strict();
const listApisSchema = z.object({ workspaceName: workspaceNameSchema, ...pageSchema }).strict();
const getApiSchema = apiScoped;
const listDeploymentsSchema = z.object({ workspaceName: workspaceNameSchema, apiName: apiNameSchema, ...pageSchema }).strict();
const getDeploymentSchema = z
  .object({
    workspaceName: workspaceNameSchema,
    apiName: apiNameSchema,
    deploymentName: deploymentNameSchema,
  })
  .strict();
const listVersionsSchema = z.object({ workspaceName: workspaceNameSchema, apiName: apiNameSchema, ...pageSchema }).strict();
const getVersionSchema = versionScoped;
const listDefinitionsSchema = z
  .object({
    workspaceName: workspaceNameSchema,
    apiName: apiNameSchema,
    versionName: versionNameSchema,
    ...pageSchema,
  })
  .strict();
const getDefinitionSchema = definitionScoped;
const exportSpecificationSchema = definitionScoped;
const getExportOperationSchema = z
  .object({
    workspaceName: workspaceNameSchema,
    apiName: apiNameSchema,
    versionName: versionNameSchema,
    definitionName: definitionNameSchema,
    operationId: operationIdSchema,
  })
  .strict();
const listEnvironmentsSchema = z.object({ workspaceName: workspaceNameSchema, ...pageSchema }).strict();
const getEnvironmentSchema = z
  .object({ workspaceName: workspaceNameSchema, environmentName: environmentNameSchema })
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
      name: "apis_list_all",
      description:
        "List a collection of APIs across every workspace in the API Center service (GET /apis).",
      method: "GET",
      path: "/apis",
      operationId: "Apis_ListAll",
      inputSchema: listAllApisSchema,
      handler: (input) =>
        run(listAllApisSchema, input, async (parsed): Promise<PagedApiAll> =>
          client.listApisAcrossWorkspaces(parsed)
        ),
    },
    {
      name: "environments_list_all",
      description:
        "List a collection of environments across every workspace in the API Center service (GET /environments).",
      method: "GET",
      path: "/environments",
      operationId: "Environments_ListAll",
      inputSchema: listAllEnvironmentsSchema,
      handler: (input) =>
        run(listAllEnvironmentsSchema, input, async (parsed): Promise<PagedEnvironmentAll> =>
          client.listEnvironmentsAcrossWorkspaces(parsed)
        ),
    },
    {
      name: "apis_list",
      description: "List a collection of APIs inside one workspace (GET /workspaces/{workspaceName}/apis).",
      method: "GET",
      path: "/workspaces/{workspaceName}/apis",
      operationId: "Apis_List",
      inputSchema: listApisSchema,
      handler: (input) =>
        run(listApisSchema, input, async (parsed): Promise<PagedApi> =>
          client.listApis(parsed.workspaceName, parsed)
        ),
    },
    {
      name: "apis_get",
      description: "Get one API from a workspace (GET /workspaces/{workspaceName}/apis/{apiName}).",
      method: "GET",
      path: "/workspaces/{workspaceName}/apis/{apiName}",
      operationId: "Apis_Get",
      inputSchema: getApiSchema,
      handler: (input) =>
        run(getApiSchema, input, async (parsed): Promise<Api> =>
          client.getApi(parsed.workspaceName, parsed.apiName)
        ),
    },
    {
      name: "api_deployments_list",
      description:
        "List a collection of API deployments for one API (GET /workspaces/{workspaceName}/apis/{apiName}/deployments).",
      method: "GET",
      path: "/workspaces/{workspaceName}/apis/{apiName}/deployments",
      operationId: "ApiDeployments_ListDeployments",
      inputSchema: listDeploymentsSchema,
      handler: (input) =>
        run(listDeploymentsSchema, input, async (parsed): Promise<PagedApiDeployment> =>
          client.listApiDeployments(parsed.workspaceName, parsed.apiName, parsed)
        ),
    },
    {
      name: "api_deployments_get",
      description:
        "Get one API deployment (GET /workspaces/{workspaceName}/apis/{apiName}/deployments/{deploymentName}).",
      method: "GET",
      path: "/workspaces/{workspaceName}/apis/{apiName}/deployments/{deploymentName}",
      operationId: "ApiDeployments_GetDeployment",
      inputSchema: getDeploymentSchema,
      handler: (input) =>
        run(getDeploymentSchema, input, async (parsed): Promise<ApiDeployment> =>
          client.getApiDeployment(parsed.workspaceName, parsed.apiName, parsed.deploymentName)
        ),
    },
    {
      name: "api_versions_list",
      description:
        "List a collection of API versions for one API (GET /workspaces/{workspaceName}/apis/{apiName}/versions).",
      method: "GET",
      path: "/workspaces/{workspaceName}/apis/{apiName}/versions",
      operationId: "ApiVersions_ListVersions",
      inputSchema: listVersionsSchema,
      handler: (input) =>
        run(listVersionsSchema, input, async (parsed): Promise<PagedApiVersion> =>
          client.listApiVersions(parsed.workspaceName, parsed.apiName, parsed)
        ),
    },
    {
      name: "api_versions_get",
      description:
        "Get one API version (GET /workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}).",
      method: "GET",
      path: "/workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}",
      operationId: "ApiVersions_GetVersion",
      inputSchema: getVersionSchema,
      handler: (input) =>
        run(getVersionSchema, input, async (parsed): Promise<ApiVersion> =>
          client.getApiVersion(parsed.workspaceName, parsed.apiName, parsed.versionName)
        ),
    },
    {
      name: "api_definitions_list",
      description:
        "List a collection of API definitions for one version (GET /workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}/definitions).",
      method: "GET",
      path: "/workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}/definitions",
      operationId: "ApiDefinitions_ListDefinitions",
      inputSchema: listDefinitionsSchema,
      handler: (input) =>
        run(listDefinitionsSchema, input, async (parsed): Promise<PagedApiDefinition> =>
          client.listApiDefinitions(parsed.workspaceName, parsed.apiName, parsed.versionName, parsed)
        ),
    },
    {
      name: "api_definitions_get",
      description:
        "Get one API definition (GET /workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}/definitions/{definitionName}).",
      method: "GET",
      path: "/workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}/definitions/{definitionName}",
      operationId: "ApiDefinitions_GetDefinition",
      inputSchema: getDefinitionSchema,
      handler: (input) =>
        run(getDefinitionSchema, input, async (parsed): Promise<ApiDefinition> =>
          client.getApiDefinition(
            parsed.workspaceName,
            parsed.apiName,
            parsed.versionName,
            parsed.definitionName
          )
        ),
    },
    {
      name: "api_definitions_export_specification",
      description:
        "Export an API specification asynchronously; returns the long-running operation status including the operation id (POST /workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}/definitions/{definitionName}:exportSpecification).",
      method: "POST",
      path: "/workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}/definitions/{definitionName}:exportSpecification",
      operationId: "ApiDefinitions_ExportSpecification",
      inputSchema: exportSpecificationSchema,
      handler: (input) =>
        run(exportSpecificationSchema, input, async (parsed): Promise<OperationStatus> =>
          client.exportApiSpecification(
            parsed.workspaceName,
            parsed.apiName,
            parsed.versionName,
            parsed.definitionName
          )
        ),
    },
    {
      name: "api_definitions_get_export_operation",
      description:
        "Get the status of an API specification export operation (GET /workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}/definitions/{definitionName}/operations/{operationId}).",
      method: "GET",
      path: "/workspaces/{workspaceName}/apis/{apiName}/versions/{versionName}/definitions/{definitionName}/operations/{operationId}",
      operationId: "ApiDefinitions_GetExportSpecificationOperationStatus",
      inputSchema: getExportOperationSchema,
      handler: (input) =>
        run(getExportOperationSchema, input, async (parsed): Promise<OperationStatus> =>
          client.getExportSpecificationOperation(
            parsed.workspaceName,
            parsed.apiName,
            parsed.versionName,
            parsed.definitionName,
            parsed.operationId
          )
        ),
    },
    {
      name: "environments_list",
      description:
        "List a collection of environments inside one workspace (GET /workspaces/{workspaceName}/environments).",
      method: "GET",
      path: "/workspaces/{workspaceName}/environments",
      operationId: "Environments_List",
      inputSchema: listEnvironmentsSchema,
      handler: (input) =>
        run(listEnvironmentsSchema, input, async (parsed): Promise<PagedEnvironment> =>
          client.listEnvironments(parsed.workspaceName, parsed)
        ),
    },
    {
      name: "environments_get",
      description:
        "Get one environment (GET /workspaces/{workspaceName}/environments/{environmentName}).",
      method: "GET",
      path: "/workspaces/{workspaceName}/environments/{environmentName}",
      operationId: "Environments_Get",
      inputSchema: getEnvironmentSchema,
      handler: (input) =>
        run(getEnvironmentSchema, input, async (parsed): Promise<Environment> =>
          client.getEnvironment(parsed.workspaceName, parsed.environmentName)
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

export type { Api, ApiDefinition, ApiDeployment, ApiVersion, Environment, OperationStatus };
