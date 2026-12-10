import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type HeadResult,
  type OperationRequest,
} from "./client";
import { PARAM_DESCRIPTIONS, PATHS } from "./types";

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

/** Semantic MCP server exposing every operation of Azure API Center. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apicenter-resource-manager-microsoft.apicenter-apicenter-preview-2024-03-15-preview";
const SERVER_VERSION = "0.0.1";

/** Derive the snake_case MCP tool name from an operation id. */
export function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

const param = (name: string): z.ZodString =>
  z.string().min(1).describe(PARAM_DESCRIPTIONS[name] ?? name);

const apiVersionSchema = z
  .string()
  .optional()
  .describe("The API version to use with the HTTP request, defaults to 2024-03-15-preview");

const filterSchema = z
  .string()
  .optional()
  .describe("OData filter parameter ($filter) applied to the collection");

const ifMatchSchema = z
  .string()
  .optional()
  .describe("If-Match header: perform the operation only if the resource ETag matches");

const ifNoneMatchSchema = z
  .string()
  .optional()
  .describe("If-None-Match header: perform the operation only if the resource ETag differs");

const tagsSchema = z.record(z.string()).describe("Resource tags");

const propertiesSchema = z
  .record(z.unknown())
  .describe("Resource-specific properties object");

const resourceBodySchema = z
  .object({
    properties: propertiesSchema.optional(),
    location: z.string().optional().describe("The geo-location where the resource lives"),
    tags: tagsSchema.optional(),
    identity: z.record(z.unknown()).optional().describe("Managed service identity"),
    systemData: z.record(z.unknown()).optional(),
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
  })
  .describe("The resource payload to create or update");

const metadataSchemaExportBody = z
  .object({
    assignedTo: z
      .string()
      .optional()
      .describe("The entity type the exported schema is assigned to (api, environment, deployment)"),
  })
  .describe("The metadata schema export request");

const specImportBody = z
  .object({
    value: z.string().optional().describe("Value of the API specification source"),
    format: z.string().optional().describe("Source format: inline or link"),
    specification: z
      .object({ name: z.string().optional(), version: z.string().optional() })
      .optional()
      .describe("API specification details"),
  })
  .describe("The API specification import request");

type ScopeShape = Record<string, z.ZodString>;

function scopeOf(names: readonly string[]): ScopeShape {
  const shape: ScopeShape = {};
  for (const name of names) {
    shape[name] = param(name);
  }
  return shape;
}

const SUB = ["subscriptionId"] as const;
const RG = [...SUB, "resourceGroupName"] as const;
const SVC = [...RG, "serviceName"] as const;
const DS = [...RG, "deletedServiceName"] as const;
const MS = [...SVC, "metadataSchemaName"] as const;
const WS = [...SVC, "workspaceName"] as const;
const API = [...WS, "apiName"] as const;
const DEP = [...API, "deploymentName"] as const;
const VER = [...API, "versionName"] as const;
const DEF = [...VER, "definitionName"] as const;
const ENV = [...WS, "environmentName"] as const;

const listSchema = (scope: readonly string[]) =>
  z.object({ ...scopeOf(scope), filter: filterSchema, apiVersion: apiVersionSchema }).strict();

const readSchema = (scope: readonly string[]) =>
  z
    .object({
      ...scopeOf(scope),
      ifMatch: ifMatchSchema,
      ifNoneMatch: ifNoneMatchSchema,
      apiVersion: apiVersionSchema,
    })
    .strict();

const writeSchema = (scope: readonly string[], body: z.ZodTypeAny) =>
  z
    .object({
      ...scopeOf(scope),
      ifMatch: ifMatchSchema,
      ifNoneMatch: ifNoneMatchSchema,
      apiVersion: apiVersionSchema,
      body,
    })
    .strict();

const actionSchema = (scope: readonly string[], body: z.ZodTypeAny) =>
  z.object({ ...scopeOf(scope), apiVersion: apiVersionSchema, body }).strict();

const callSchema = (scope: readonly string[]) =>
  z.object({ ...scopeOf(scope), apiVersion: apiVersionSchema }).strict();

type Params = Record<string, unknown>;

function pathOf(input: Params, names: readonly string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const name of names) {
    const value = input[name];
    if (typeof value === "string") {
      out[name] = value;
    }
  }
  return out;
}

function queryOf(input: Params, withFilter = false): Record<string, string | undefined> {
  const apiVersion = typeof input["apiVersion"] === "string" ? input["apiVersion"] : undefined;
  const filter = withFilter && typeof input["filter"] === "string" ? input["filter"] : undefined;
  return { "api-version": apiVersion, $filter: filter };
}

function headersOf(input: Params): Record<string, string | undefined> {
  const ifMatch = typeof input["ifMatch"] === "string" ? input["ifMatch"] : undefined;
  const ifNoneMatch = typeof input["ifNoneMatch"] === "string" ? input["ifNoneMatch"] : undefined;
  return { "If-Match": ifMatch, "If-None-Match": ifNoneMatch };
}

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
    return {
      content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }],
      isError: true,
    };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

interface ToolConfig<Schema extends z.ZodTypeAny> {
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly toRequest: (input: z.infer<Schema>) => OperationRequest;
}

function defineTool<Schema extends z.ZodTypeAny>(
  client: OrchidClient,
  config: ToolConfig<Schema>
): McpTool<Schema> {
  return {
    name: toolName(config.operationId),
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      let parsed: z.infer<Schema>;
      try {
        parsed = config.inputSchema.parse(input);
      } catch (error) {
        return errorResult(error);
      }
      try {
        const result = await client.execute(
          config.method,
          config.path,
          config.toRequest(parsed)
        );
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/**
 * Build the MCP tool catalogue bound to a specific SDK client.
 *
 * Every tool mirrors exactly one `(METHOD, path)` pair of the OpenAPI document.
 */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool(client, {
      operationId: "Operations_List",
      description: "List the operations for the provider.",
      method: "GET",
      path: PATHS.operations,
      inputSchema: listSchema([]),
      toRequest: (input) => ({ query: queryOf(input, true) }),
    }),
    defineTool(client, {
      operationId: "DeletedServices_ListBySubscription",
      description: "Lists services within an Azure subscription.",
      method: "GET",
      path: PATHS.deletedBySubscription,
      inputSchema: listSchema(SUB),
      toRequest: (input) => ({ pathParams: pathOf(input, SUB), query: queryOf(input, true) }),
    }),
    defineTool(client, {
      operationId: "Services_ListBySubscription",
      description: "Lists services within an Azure subscription.",
      method: "GET",
      path: PATHS.servicesBySubscription,
      inputSchema: listSchema(SUB),
      toRequest: (input) => ({ pathParams: pathOf(input, SUB), query: queryOf(input, true) }),
    }),
    defineTool(client, {
      operationId: "DeletedServices_List",
      description: "Lists soft-deleted services.",
      method: "GET",
      path: PATHS.deletedByGroup,
      inputSchema: listSchema(RG),
      toRequest: (input) => ({ pathParams: pathOf(input, RG), query: queryOf(input, true) }),
    }),
    defineTool(client, {
      operationId: "DeletedServices_Get",
      description: "Returns details of the soft-deleted service.",
      method: "GET",
      path: PATHS.deletedItem,
      inputSchema: readSchema(DS),
      toRequest: (input) => ({
        pathParams: pathOf(input, DS),
        query: queryOf(input),
        headers: headersOf(input),
      }),
    }),
    defineTool(client, {
      operationId: "DeletedServices_Delete",
      description: "Permanently deletes specified service.",
      method: "DELETE",
      path: PATHS.deletedItem,
      inputSchema: callSchema(DS),
      toRequest: (input) => ({ pathParams: pathOf(input, DS), query: queryOf(input) }),
    }),
    defineTool(client, {
      operationId: "Services_ListByResourceGroup",
      description: "Returns a collection of services within the resource group.",
      method: "GET",
      path: PATHS.servicesByGroup,
      inputSchema: listSchema(RG),
      toRequest: (input) => ({ pathParams: pathOf(input, RG), query: queryOf(input, true) }),
    }),
    defineTool(client, {
      operationId: "Services_Get",
      description: "Returns details of the service.",
      method: "GET",
      path: PATHS.serviceItem,
      inputSchema: readSchema(SVC),
      toRequest: (input) => ({
        pathParams: pathOf(input, SVC),
        query: queryOf(input),
        headers: headersOf(input),
      }),
    }),
    defineTool(client, {
      operationId: "Services_CreateOrUpdate",
      description: "Creates new or updates existing API Center service.",
      method: "PUT",
      path: PATHS.serviceItem,
      inputSchema: writeSchema(SVC, resourceBodySchema),
      toRequest: (input) => ({
        pathParams: pathOf(input, SVC),
        query: queryOf(input),
        headers: headersOf(input),
        body: input.body,
      }),
    }),
    defineTool(client, {
      operationId: "Services_Update",
      description: "Updates existing service.",
      method: "PATCH",
      path: PATHS.serviceItem,
      inputSchema: writeSchema(SVC, resourceBodySchema),
      toRequest: (input) => ({
        pathParams: pathOf(input, SVC),
        query: queryOf(input),
        headers: headersOf(input),
        body: input.body,
      }),
    }),
    defineTool(client, {
      operationId: "Services_Delete",
      description: "Deletes specified service.",
      method: "DELETE",
      path: PATHS.serviceItem,
      inputSchema: callSchema(SVC),
      toRequest: (input) => ({ pathParams: pathOf(input, SVC), query: queryOf(input) }),
    }),
    defineTool(client, {
      operationId: "Services_ExportMetadataSchema",
      description: "Exports the effective metadata schema.",
      method: "POST",
      path: PATHS.exportSchema,
      inputSchema: actionSchema(SVC, metadataSchemaExportBody),
      toRequest: (input) => ({
        pathParams: pathOf(input, SVC),
        query: queryOf(input),
        body: input.body,
      }),
    }),
    defineTool(client, {
      operationId: "MetadataSchemas_List",
      description: "Returns a collection of metadata schemas.",
      method: "GET",
      path: PATHS.schemas,
      inputSchema: listSchema(SVC),
      toRequest: (input) => ({ pathParams: pathOf(input, SVC), query: queryOf(input, true) }),
    }),
    defineTool(client, {
      operationId: "MetadataSchemas_Get",
      description: "Returns details of the metadata schema.",
      method: "GET",
      path: PATHS.schemaItem,
      inputSchema: readSchema(MS),
      toRequest: (input) => ({
        pathParams: pathOf(input, MS),
        query: queryOf(input),
        headers: headersOf(input),
      }),
    }),
    defineTool(client, {
      operationId: "MetadataSchemas_CreateOrUpdate",
      description: "Creates new or updates existing metadata schema.",
      method: "PUT",
      path: PATHS.schemaItem,
      inputSchema: writeSchema(MS, resourceBodySchema),
      toRequest: (input) => ({
        pathParams: pathOf(input, MS),
        query: queryOf(input),
        headers: headersOf(input),
        body: input.body,
      }),
    }),
    defineTool(client, {
      operationId: "MetadataSchemas_Delete",
      description: "Deletes specified metadata schema.",
      method: "DELETE",
      path: PATHS.schemaItem,
      inputSchema: callSchema(MS),
      toRequest: (input) => ({ pathParams: pathOf(input, MS), query: queryOf(input) }),
    }),
    defineTool(client, {
      operationId: "MetadataSchemas_Head",
      description: "Checks if specified metadata schema exists.",
      method: "HEAD",
      path: PATHS.schemaItem,
      inputSchema: callSchema(MS),
      toRequest: (input) => ({ pathParams: pathOf(input, MS), query: queryOf(input) }),
    }),
    defineTool(client, {
      operationId: "Workspaces_List",
      description: "Returns a collection of workspaces.",
      method: "GET",
      path: PATHS.workspaces,
      inputSchema: listSchema(SVC),
      toRequest: (input) => ({ pathParams: pathOf(input, SVC), query: queryOf(input, true) }),
    }),
    defineTool(client, {
      operationId: "Workspaces_Get",
      description: "Returns details of the workspace.",
      method: "GET",
      path: PATHS.workspaceItem,
      inputSchema: readSchema(WS),
      toRequest: (input) => ({
        pathParams: pathOf(input, WS),
        query: queryOf(input),
        headers: headersOf(input),
      }),
    }),
    defineTool(client, {
      operationId: "Workspaces_CreateOrUpdate",
      description: "Creates new or updates existing workspace.",
      method: "PUT",
      path: PATHS.workspaceItem,
      inputSchema: writeSchema(WS, resourceBodySchema),
      toRequest: (input) => ({
        pathParams: pathOf(input, WS),
        query: queryOf(input),
        headers: headersOf(input),
        body: input.body,
      }),
    }),
    defineTool(client, {
      operationId: "Workspaces_Delete",
      description: "Deletes specified workspace.",
      method: "DELETE",
      path: PATHS.workspaceItem,
      inputSchema: callSchema(WS),
      toRequest: (input) => ({ pathParams: pathOf(input, WS), query: queryOf(input) }),
    }),
    defineTool(client, {
      operationId: "Workspaces_Head",
      description: "Checks if specified workspace exists.",
      method: "HEAD",
      path: PATHS.workspaceItem,
      inputSchema: callSchema(WS),
      toRequest: (input) => ({ pathParams: pathOf(input, WS), query: queryOf(input) }),
    }),
    defineTool(client, {
      operationId: "Apis_List",
      description: "Returns a collection of APIs.",
      method: "GET",
      path: PATHS.apis,
      inputSchema: listSchema(WS),
      toRequest: (input) => ({ pathParams: pathOf(input, WS), query: queryOf(input, true) }),
    }),
    defineTool(client, {
      operationId: "Apis_Get",
      description: "Returns details of the API.",
      method: "GET",
      path: PATHS.apiItem,
      inputSchema: readSchema(API),
      toRequest: (input) => ({
        pathParams: pathOf(input, API),
        query: queryOf(input),
        headers: headersOf(input),
      }),
    }),
    defineTool(client, {
      operationId: "Apis_CreateOrUpdate",
      description: "Creates new or updates existing API.",
      method: "PUT",
      path: PATHS.apiItem,
      inputSchema: writeSchema(API, resourceBodySchema),
      toRequest: (input) => ({
        pathParams: pathOf(input, API),
        query: queryOf(input),
        headers: headersOf(input),
        body: input.body,
      }),
    }),
    defineTool(client, {
      operationId: "Apis_Delete",
      description: "Deletes specified API.",
      method: "DELETE",
      path: PATHS.apiItem,
      inputSchema: callSchema(API),
      toRequest: (input) => ({ pathParams: pathOf(input, API), query: queryOf(input) }),
    }),
    defineTool(client, {
      operationId: "Apis_Head",
      description: "Checks if specified API exists.",
      method: "HEAD",
      path: PATHS.apiItem,
      inputSchema: callSchema(API),
      toRequest: (input) => ({ pathParams: pathOf(input, API), query: queryOf(input) }),
    }),
    defineTool(client, {
      operationId: "Deployments_List",
      description: "Returns a collection of API deployments.",
      method: "GET",
      path: PATHS.deployments,
      inputSchema: listSchema(API),
      toRequest: (input) => ({ pathParams: pathOf(input, API), query: queryOf(input, true) }),
    }),
    defineTool(client, {
      operationId: "Deployments_Get",
      description: "Returns details of the API deployment.",
      method: "GET",
      path: PATHS.deploymentItem,
      inputSchema: readSchema(DEP),
      toRequest: (input) => ({
        pathParams: pathOf(input, DEP),
        query: queryOf(input),
        headers: headersOf(input),
      }),
    }),
    defineTool(client, {
      operationId: "Deployments_CreateOrUpdate",
      description: "Creates new or updates existing API deployment.",
      method: "PUT",
      path: PATHS.deploymentItem,
      inputSchema: writeSchema(DEP, resourceBodySchema),
      toRequest: (input) => ({
        pathParams: pathOf(input, DEP),
        query: queryOf(input),
        headers: headersOf(input),
        body: input.body,
      }),
    }),
    defineTool(client, {
      operationId: "Deployments_Delete",
      description: "Deletes API deployment.",
      method: "DELETE",
      path: PATHS.deploymentItem,
      inputSchema: callSchema(DEP),
      toRequest: (input) => ({ pathParams: pathOf(input, DEP), query: queryOf(input) }),
    }),
    defineTool(client, {
      operationId: "Deployments_Head",
      description: "Checks if specified API deployment exists.",
      method: "HEAD",
      path: PATHS.deploymentItem,
      inputSchema: callSchema(DEP),
      toRequest: (input) => ({ pathParams: pathOf(input, DEP), query: queryOf(input) }),
    }),
    defineTool(client, {
      operationId: "ApiVersions_List",
      description: "Returns a collection of API versions.",
      method: "GET",
      path: PATHS.versions,
      inputSchema: listSchema(API),
      toRequest: (input) => ({ pathParams: pathOf(input, API), query: queryOf(input, true) }),
    }),
    defineTool(client, {
      operationId: "ApiVersions_Get",
      description: "Returns details of the API version.",
      method: "GET",
      path: PATHS.versionItem,
      inputSchema: readSchema(VER),
      toRequest: (input) => ({
        pathParams: pathOf(input, VER),
        query: queryOf(input),
        headers: headersOf(input),
      }),
    }),
    defineTool(client, {
      operationId: "ApiVersions_CreateOrUpdate",
      description: "Creates new or updates existing API version.",
      method: "PUT",
      path: PATHS.versionItem,
      inputSchema: writeSchema(VER, resourceBodySchema),
      toRequest: (input) => ({
        pathParams: pathOf(input, VER),
        query: queryOf(input),
        headers: headersOf(input),
        body: input.body,
      }),
    }),
    defineTool(client, {
      operationId: "ApiVersions_Delete",
      description: "Deletes specified API version.",
      method: "DELETE",
      path: PATHS.versionItem,
      inputSchema: callSchema(VER),
      toRequest: (input) => ({ pathParams: pathOf(input, VER), query: queryOf(input) }),
    }),
    defineTool(client, {
      operationId: "ApiVersions_Head",
      description: "Checks if specified API version exists.",
      method: "HEAD",
      path: PATHS.versionItem,
      inputSchema: callSchema(VER),
      toRequest: (input) => ({ pathParams: pathOf(input, VER), query: queryOf(input) }),
    }),
    defineTool(client, {
      operationId: "ApiDefinitions_List",
      description: "Returns a collection of API definitions.",
      method: "GET",
      path: PATHS.definitions,
      inputSchema: listSchema(VER),
      toRequest: (input) => ({ pathParams: pathOf(input, VER), query: queryOf(input, true) }),
    }),
    defineTool(client, {
      operationId: "ApiDefinitions_Get",
      description: "Returns details of the API definition.",
      method: "GET",
      path: PATHS.definitionItem,
      inputSchema: readSchema(DEF),
      toRequest: (input) => ({
        pathParams: pathOf(input, DEF),
        query: queryOf(input),
        headers: headersOf(input),
      }),
    }),
    defineTool(client, {
      operationId: "ApiDefinitions_CreateOrUpdate",
      description: "Creates new or updates existing API definition.",
      method: "PUT",
      path: PATHS.definitionItem,
      inputSchema: writeSchema(DEF, resourceBodySchema),
      toRequest: (input) => ({
        pathParams: pathOf(input, DEF),
        query: queryOf(input),
        headers: headersOf(input),
        body: input.body,
      }),
    }),
    defineTool(client, {
      operationId: "ApiDefinitions_Delete",
      description: "Deletes specified API definition.",
      method: "DELETE",
      path: PATHS.definitionItem,
      inputSchema: callSchema(DEF),
      toRequest: (input) => ({ pathParams: pathOf(input, DEF), query: queryOf(input) }),
    }),
    defineTool(client, {
      operationId: "ApiDefinitions_Head",
      description: "Checks if specified API definition exists.",
      method: "HEAD",
      path: PATHS.definitionItem,
      inputSchema: callSchema(DEF),
      toRequest: (input) => ({ pathParams: pathOf(input, DEF), query: queryOf(input) }),
    }),
    defineTool(client, {
      operationId: "ApiDefinitions_ExportSpecification",
      description: "Exports the API specification.",
      method: "POST",
      path: PATHS.exportSpecification,
      inputSchema: callSchema(DEF),
      toRequest: (input) => ({ pathParams: pathOf(input, DEF), query: queryOf(input) }),
    }),
    defineTool(client, {
      operationId: "ApiDefinitions_ImportSpecification",
      description: "Imports the API specification.",
      method: "POST",
      path: PATHS.importSpecification,
      inputSchema: actionSchema(DEF, specImportBody),
      toRequest: (input) => ({
        pathParams: pathOf(input, DEF),
        query: queryOf(input),
        body: input.body,
      }),
    }),
    defineTool(client, {
      operationId: "Environments_List",
      description: "Returns a collection of environments.",
      method: "GET",
      path: PATHS.environments,
      inputSchema: listSchema(WS),
      toRequest: (input) => ({ pathParams: pathOf(input, WS), query: queryOf(input, true) }),
    }),
    defineTool(client, {
      operationId: "Environments_Get",
      description: "Returns details of the environment.",
      method: "GET",
      path: PATHS.environmentItem,
      inputSchema: readSchema(ENV),
      toRequest: (input) => ({
        pathParams: pathOf(input, ENV),
        query: queryOf(input),
        headers: headersOf(input),
      }),
    }),
    defineTool(client, {
      operationId: "Environments_CreateOrUpdate",
      description: "Creates new or updates existing environment.",
      method: "PUT",
      path: PATHS.environmentItem,
      inputSchema: writeSchema(ENV, resourceBodySchema),
      toRequest: (input) => ({
        pathParams: pathOf(input, ENV),
        query: queryOf(input),
        headers: headersOf(input),
        body: input.body,
      }),
    }),
    defineTool(client, {
      operationId: "Environments_Delete",
      description: "Deletes the environment.",
      method: "DELETE",
      path: PATHS.environmentItem,
      inputSchema: callSchema(ENV),
      toRequest: (input) => ({ pathParams: pathOf(input, ENV), query: queryOf(input) }),
    }),
    defineTool(client, {
      operationId: "Environments_Head",
      description: "Checks if specified environment exists.",
      method: "HEAD",
      path: PATHS.environmentItem,
      inputSchema: callSchema(ENV),
      toRequest: (input) => ({ pathParams: pathOf(input, ENV), query: queryOf(input) }),
    }),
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

/** Status and headers returned by a HEAD operation, re-exported for tool consumers. */
export type { HeadResult };
