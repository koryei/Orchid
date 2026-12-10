/**
 * Semantic MCP (Model Context Protocol) server surface for the Azure API
 * Management resource manager API (2022-04-01-preview, logger operations).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link ApiManagementClient}.
 */
import { z } from "zod";
import { ApiManagementClient } from "./client";

/** A single MCP tool exposing one management-plane operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: ApiManagementClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: ApiManagementClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: ApiManagementClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const subscriptionId = z.string().min(1).describe("Azure subscription identifier");
const resourceGroupName = z.string().min(1).describe("Azure resource group name");
const serviceName = z.string().min(1).describe("Azure API Management service name");
const loggerId = z.string().min(1).describe("Logger identifier unique within the service");

const scopeShape = {
  subscriptionId,
  resourceGroupName,
  serviceName,
};

const loggerIdShape = {
  ...scopeShape,
  loggerId,
};

const loggerType = z.enum(["azureEventHub", "applicationInsights"]).describe("Logger sink type");

const loggerProperties = z
  .object({
    loggerType,
    description: z.string().optional().describe("Friendly logger description"),
    credentials: z
      .record(z.string(), z.string())
      .describe("Logger credentials, e.g. name and connectionString for Event Hub"),
    isBuffered: z.boolean().optional().describe("Buffer events before publishing"),
    resourceId: z.string().optional().describe("Azure resource id of the logging target"),
  })
  .strict();

const loggerUpdateProperties = z
  .object({
    loggerType: loggerType.optional(),
    description: z.string().optional(),
    credentials: z.record(z.string(), z.string()).optional(),
    isBuffered: z.boolean().optional(),
  })
  .strict();

const loggerContractSchema = z.object({ properties: loggerProperties.optional() }).strict();

const loggerUpdateContractSchema = z.object({ properties: loggerUpdateProperties.optional() }).strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "logger_list_by_service",
    description: "Lists a collection of loggers in the specified API Management service instance.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/loggers",
    inputSchema: z
      .object({
        ...scopeShape,
        filter: z.string().optional().describe("OData filter, e.g. name eq 'my-logger'"),
        top: z.number().int().positive().optional().describe("Maximum number of records to return"),
        skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
      })
      .strict(),
    handler: (input, client) =>
      client.listLoggers(input.subscriptionId, input.resourceGroupName, input.serviceName, {
        filter: input.filter,
        top: input.top,
        skip: input.skip,
      }),
  }),
  defineTool({
    name: "logger_get_entity_tag",
    description: "Gets the entity state (Etag) version of the logger specified by its identifier.",
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/loggers/{loggerId}",
    inputSchema: z.object({ ...loggerIdShape }).strict(),
    handler: (input, client) =>
      client.getLoggerEntityTag(input.subscriptionId, input.resourceGroupName, input.serviceName, input.loggerId),
  }),
  defineTool({
    name: "logger_get",
    description: "Gets the details of the logger specified by its identifier.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/loggers/{loggerId}",
    inputSchema: z.object({ ...loggerIdShape }).strict(),
    handler: (input, client) =>
      client.getLogger(input.subscriptionId, input.resourceGroupName, input.serviceName, input.loggerId),
  }),
  defineTool({
    name: "logger_create_or_update",
    description: "Creates or updates a logger on an API Management service.",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/loggers/{loggerId}",
    inputSchema: z.object({ ...loggerIdShape, body: loggerContractSchema, ifMatch: z.string().optional() }).strict(),
    handler: (input, client) =>
      client.createOrUpdateLogger(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.loggerId,
        input.body,
        { ifMatch: input.ifMatch }
      ),
  }),
  defineTool({
    name: "logger_update",
    description: "Updates an existing logger on an API Management service.",
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/loggers/{loggerId}",
    inputSchema: z
      .object({ ...loggerIdShape, body: loggerUpdateContractSchema, ifMatch: z.string().optional() })
      .strict(),
    handler: (input, client) =>
      client.updateLogger(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.loggerId,
        input.body,
        { ifMatch: input.ifMatch }
      ),
  }),
  defineTool({
    name: "logger_delete",
    description: "Deletes the specified logger from an API Management service.",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/loggers/{loggerId}",
    inputSchema: z.object({ ...loggerIdShape, ifMatch: z.string().optional() }).strict(),
    handler: (input, client) =>
      client.deleteLogger(input.subscriptionId, input.resourceGroupName, input.serviceName, input.loggerId, {
        ifMatch: input.ifMatch,
      }),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(
  MCP_TOOLS.map((tool) => [tool.name, tool])
);

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(
  name: string,
  args: unknown,
  client: ApiManagementClient
): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
