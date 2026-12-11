/**
 * Semantic MCP server exposing the Azure API Management workspace logger
 * surface as strict Zod-validated tools wired to the SDK client.
 */
import { z } from "zod";
import {
  ApiManagementClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type LoggerContract,
  type LoggerUpdateContract,
  type ScopeOptions
} from "./client";

const LOGGERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/workspaces/{workspaceId}/loggers";
const LOGGER_PATH = `${LOGGERS_PATH}/{loggerId}`;

const connectionShape = {
  baseUrl: z.string().url().optional().describe("Management endpoint, defaults to https://management.azure.com"),
  subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
  token: z.string().min(1).optional().describe("Bearer access token for Azure Resource Manager")
};

const scopeShape = {
  resourceGroupName: z.string().min(1).describe("Resource group containing the service"),
  serviceName: z.string().min(1).describe("API Management service name"),
  workspaceId: z.string().min(1).describe("Workspace identifier")
};

const loggerScopeShape = {
  ...scopeShape,
  loggerId: z.string().min(1).describe("Logger identifier")
};

const credentialsSchema = z.record(z.string());

const loggerContractSchema = z.object({
  properties: z
    .object({
      loggerType: z.string().optional(),
      description: z.string().optional(),
      credentials: credentialsSchema.optional(),
      isBuffered: z.boolean().optional(),
      resourceId: z.string().optional()
    })
    .optional()
});

const loggerUpdateSchema = z.object({
  properties: z
    .object({
      loggerType: z.string().optional(),
      description: z.string().optional(),
      credentials: credentialsSchema.optional(),
      isBuffered: z.boolean().optional()
    })
    .optional()
});

const listSchema = z.object({
  ...connectionShape,
  ...scopeShape,
  filter: z.string().optional().describe("OData filter expression"),
  top: z.number().int().positive().optional().describe("Maximum number of records to return"),
  skip: z.number().int().nonnegative().optional().describe("Number of records to skip")
});

const loggerScopeSchema = z.object({ ...connectionShape, ...loggerScopeShape });

const createSchema = z.object({
  ...connectionShape,
  ...loggerScopeShape,
  ifMatch: z.string().optional().describe("ETag for optimistic concurrency"),
  logger: loggerContractSchema.describe("Logger create parameters")
});

const updateSchema = z.object({
  ...connectionShape,
  ...loggerScopeShape,
  ifMatch: z.string().min(1).describe("ETag of the current logger entity"),
  logger: loggerUpdateSchema.describe("Logger update parameters")
});

const deleteSchema = z.object({
  ...connectionShape,
  ...loggerScopeShape,
  ifMatch: z.string().min(1).describe("ETag of the current logger entity")
});

function clientFrom(args: { baseUrl?: string; subscriptionId: string; token?: string }): ApiManagementClient {
  const options: ClientOptions = { subscriptionId: args.subscriptionId };
  if (args.baseUrl) options.baseUrl = args.baseUrl;
  if (args.token) options.token = args.token;
  return new ApiManagementClient(options);
}

function scopeFrom(args: {
  resourceGroupName: string;
  serviceName: string;
  workspaceId: string;
  loggerId?: string;
}): ScopeOptions {
  const scope: ScopeOptions = {
    resourceGroupName: args.resourceGroupName,
    serviceName: args.serviceName,
    workspaceId: args.workspaceId
  };
  if (args.loggerId) scope.loggerId = args.loggerId;
  return scope;
}

export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodObject<z.ZodRawShape>;
  handler: (args: Record<string, unknown>) => Promise<unknown>;
}

const listTool: McpTool = {
  name: "workspace_logger_list",
  description: "Lists a collection of loggers in the specified workspace.",
  method: "GET",
  path: LOGGERS_PATH,
  operationId: "WorkspaceLogger_ListByWorkspace",
  inputSchema: listSchema,
  handler: async (raw) => {
    const args = listSchema.parse(raw);
    const client = clientFrom(args);
    const response = await client.listByWorkspace(scopeFrom(args), {
      filter: args.filter,
      top: args.top,
      skip: args.skip
    });
    return response.data;
  }
};

const getEntityTagTool: McpTool = {
  name: "workspace_logger_get_entity_tag",
  description: "Gets the entity state (Etag) version of the logger specified by its identifier.",
  method: "HEAD",
  path: LOGGER_PATH,
  operationId: "WorkspaceLogger_GetEntityTag",
  inputSchema: loggerScopeSchema,
  handler: async (raw) => {
    const args = loggerScopeSchema.parse(raw);
    const client = clientFrom(args);
    const response = await client.getEntityTag(scopeFrom(args));
    return { status: response.status, etag: response.etag ?? null };
  }
};

const getTool: McpTool = {
  name: "workspace_logger_get",
  description: "Gets the details of the logger specified by its identifier.",
  method: "GET",
  path: LOGGER_PATH,
  operationId: "WorkspaceLogger_Get",
  inputSchema: loggerScopeSchema,
  handler: async (raw) => {
    const args = loggerScopeSchema.parse(raw);
    const client = clientFrom(args);
    const response = await client.get(scopeFrom(args));
    return response.data;
  }
};

const createOrUpdateTool: McpTool = {
  name: "workspace_logger_create_or_update",
  description: "Creates or updates a logger in the workspace.",
  method: "PUT",
  path: LOGGER_PATH,
  operationId: "WorkspaceLogger_CreateOrUpdate",
  inputSchema: createSchema,
  handler: async (raw) => {
    const args = createSchema.parse(raw);
    const client = clientFrom(args);
    const body = args.logger as LoggerContract;
    const response = await client.createOrUpdate(scopeFrom(args), body, args.ifMatch);
    return response.data;
  }
};

const updateTool: McpTool = {
  name: "workspace_logger_update",
  description: "Updates an existing logger in the workspace.",
  method: "PATCH",
  path: LOGGER_PATH,
  operationId: "WorkspaceLogger_Update",
  inputSchema: updateSchema,
  handler: async (raw) => {
    const args = updateSchema.parse(raw);
    const client = clientFrom(args);
    const body = args.logger as LoggerUpdateContract;
    const response = await client.update(scopeFrom(args), body, args.ifMatch);
    return response.data;
  }
};

const deleteTool: McpTool = {
  name: "workspace_logger_delete",
  description: "Deletes the specified logger from the workspace.",
  method: "DELETE",
  path: LOGGER_PATH,
  operationId: "WorkspaceLogger_Delete",
  inputSchema: deleteSchema,
  handler: async (raw) => {
    const args = deleteSchema.parse(raw);
    const client = clientFrom(args);
    const response = await client.delete(scopeFrom(args), args.ifMatch);
    return { status: response.status, deleted: true };
  }
};

export const MCP_TOOLS: McpTool[] = [
  listTool,
  getEntityTagTool,
  getTool,
  createOrUpdateTool,
  updateTool,
  deleteTool
];

export const MCP_ENDPOINTS: Array<{ method: string; path: string; operationId: string }> = SDK_ENDPOINTS;

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export async function callTool(name: string, input: unknown): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  const parsed = tool.inputSchema.safeParse(input);
  if (!parsed.success) throw new Error(`Invalid input for ${name}: ${parsed.error.message}`);
  return tool.handler(parsed.data as Record<string, unknown>);
}
