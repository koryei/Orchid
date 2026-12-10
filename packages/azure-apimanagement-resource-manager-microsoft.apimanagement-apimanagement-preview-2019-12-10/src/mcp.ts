import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Logger API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2019-12-10";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const serviceName = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service.");
const loggerId = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Logger identifier. Must be unique in the API Management service instance.");
const ifMatch = z
  .string()
  .min(1)
  .describe("ETag of the entity, or * for an unconditional operation.");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request.");

const loggerType = z
  .enum(["azureEventHub", "applicationInsights"])
  .describe("Logger type: Azure Event Hub or Azure Application Insights.");
const credentials = z
  .record(z.string())
  .describe(
    "The name and SendRule connection string of the event hub for azureEventHub logger, or the instrumentation key for applicationInsights logger."
  );

const loggerProperties = z
  .object({
    credentials,
    description: z.string().max(256).optional().describe("Logger description."),
    isBuffered: z
      .boolean()
      .optional()
      .describe("Whether records are buffered in the logger before publishing."),
    loggerType,
    resourceId: z
      .string()
      .optional()
      .describe("Azure Resource Id of the log target (Event Hub or Application Insights resource)."),
  })
  .strict();

const listSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceName,
    filter: z.string().optional().describe("OData filter expression over the Logger collection."),
    top: z.number().int().min(1).optional().describe("Number of records to return."),
    skip: z.number().int().min(0).optional().describe("Number of records to skip."),
    apiVersion,
  })
  .strict();

const getSchema = z.object({ subscriptionId, resourceGroupName, serviceName, loggerId, apiVersion }).strict();

const deleteSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceName,
    loggerId,
    ifMatch,
    force: z.boolean().optional().describe("Force deletion even if a diagnostic is attached."),
    apiVersion,
  })
  .strict();

const updateSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceName,
    loggerId,
    ifMatch,
    body: z
      .object({
        properties: loggerProperties
          .partial()
          .optional()
          .describe("Parameters supplied to the Update Logger operation."),
      })
      .strict()
      .describe("Update parameters."),
    apiVersion,
  })
  .strict();

const createSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceName,
    loggerId,
    ifMatch: ifMatch.optional(),
    body: z
      .object({
        id: z.string().optional().describe("Resource ID."),
        name: z.string().optional().describe("Resource name."),
        type: z.string().optional().describe("Resource type for API Management resource."),
        properties: loggerProperties.optional().describe("Properties of the Logger contract."),
      })
      .strict()
      .describe("Create parameters."),
    apiVersion,
  })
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

function endpoint(operationId: string): { method: string; path: string } {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return { method: found.method, path: found.path };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "api_management_list_loggers",
      description: "Lists a collection of loggers in the specified API Management service instance.",
      ...endpoint("Logger_ListByService"),
      operationId: "Logger_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          client.listLoggers(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_delete_logger",
      description: "Deletes the specified logger.",
      ...endpoint("Logger_Delete"),
      operationId: "Logger_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) =>
          client.deleteLogger(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              loggerId: parsed.loggerId,
              ifMatch: parsed.ifMatch,
              force: parsed.force,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_get_logger",
      description: "Gets the details of the logger specified by its identifier.",
      ...endpoint("Logger_Get"),
      operationId: "Logger_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed) =>
          client.getLogger(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              loggerId: parsed.loggerId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_get_logger_entity_tag",
      description: "Gets the entity state (ETag) version of the logger specified by its identifier.",
      ...endpoint("Logger_GetEntityTag"),
      operationId: "Logger_GetEntityTag",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed) =>
          client.getLoggerEntityTag(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              loggerId: parsed.loggerId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_update_logger",
      description: "Updates an existing logger.",
      ...endpoint("Logger_Update"),
      operationId: "Logger_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed) =>
          client.updateLogger(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              loggerId: parsed.loggerId,
              ifMatch: parsed.ifMatch,
              body: parsed.body,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_create_or_update_logger",
      description: "Creates or updates a logger.",
      ...endpoint("Logger_CreateOrUpdate"),
      operationId: "Logger_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed) =>
          client.createOrUpdateLogger(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              loggerId: parsed.loggerId,
              ifMatch: parsed.ifMatch,
              body: parsed.body,
            },
            { apiVersion: parsed.apiVersion }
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
